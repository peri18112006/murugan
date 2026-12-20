import json
from datetime import date, datetime, timezone
from typing import Any, Dict, List

from fastapi import APIRouter, Body, Depends, Header, HTTPException
from fastapi.responses import FileResponse, Response
from sqlalchemy.orm import Session

from .billing import build_invoice
from .database import get_db
from .gst_validation import lookup_gstin_in_local_records, normalize_gstin, validate_gstin_or_raise
from .models import AuditLog, Customer, Invoice, Product, PurchaseOrder, QuantoRecord, StockMovement, Supplier
from .schemas import InvoiceCreate, InvoiceItemCreate
from .sreports_service import handle_sreport_service
from .customer_payment_handlers import handle_customer_invoice_search, handle_customer_payment_action
from .supplier_payment_handlers import CITY_NAME_TO_ID, handle_supplier_payment_action
from .transport_payment_handlers import handle_transport_payment_action
from .voucher_handlers import _build_all_ledgers, get_daybook_ledger_headers, get_ledgers_by_typeids, handle_ledger_action, handle_voucher_action
from .cheque_box_handlers import handle_cheque_box_action
from .tally_handlers import _ensure_default_company, handle_company_action, handle_opening_balances_action, handle_tally_action
from .store_handlers import handle_store_action
from .analytical_handlers import handle_analytical_action, handle_analytical_direct_ref
from .autonumber_handlers import (
    FLOOR_CATALOG,
    QUANTO_NUMBER_TYPES,
    acquire_sqlite_write_lock,
    allocate_next_barcodes,
    collect_existing_barcodes,
    consume_next_autonumber,
    filter_floors_for_location,
    filter_locations_for_company,
    handle_autonumber_action,
    seed_default_autonumbers,
)
from .referencelist_handlers import get_config_type_catalog, get_live_reference_rows, get_reference_type_catalog, handle_referencelist_action
from .user_handlers import (
    DATA_PERMISSIONS,
    PERMISSION_MODULES,
    SPECIAL_PERMISSIONS,
    USER_ROLE_PROFILES,
    handle_users_service_action,
)
from .system_commands_handlers import (
    assert_system_command_authorized,
    generate_file_download,
    generate_schema_difference,
    handle_system_command_service,
)
from .transport_workflow import (
    _find_linked_invoice,
    _hydrate_lr_summary,
    _safe_json,
    evaluate_transport_workflow,
    get_active_cursor,
    is_invoice_complete,
    is_lr_entry_complete,
    is_products_complete,
    set_active_cursor,
    sync_lr_record_workflow_meta,
    validate_lr_entry_strict,
)
from .supplier_handlers import (
    handle_supplier_service_action,
    resolve_uploaded_file_path,
    store_data_url_if_needed,
    store_file_bytes,
)

router = APIRouter(prefix="/quanto", tags=["quanto-compat"])


@router.get("/workflow/transport")
def get_transport_workflow(
    step: int | None = None,
    lr_id: int | None = None,
    invoice_id: int | None = None,
    db: Session = Depends(get_db),
):
    return evaluate_transport_workflow(db, requested_step=step, lr_id=lr_id, invoice_id=invoice_id)


@router.post("/workflow/transport/reset")
def reset_transport_workflow(db: Session = Depends(get_db)):
    set_active_cursor(db, None, None)
    return evaluate_transport_workflow(db, requested_step=1)


@router.post("/workflow/transport/select")
def select_transport_workflow(
    payload: dict[str, Any] = Body(default={}),
    db: Session = Depends(get_db),
):
    raw_lr_id = payload.get("lr_id") or payload.get("lrid")
    raw_inv_id = payload.get("invoice_id") or payload.get("invoiceid")
    lr_id = int(raw_lr_id) if raw_lr_id not in (None, "", 0, "0") else None
    inv_id = int(raw_inv_id) if raw_inv_id not in (None, "", 0, "0") else None

    if inv_id and not lr_id:
        inv_rec = db.query(QuantoRecord).filter(QuantoRecord.service == "LrinvoiceService", QuantoRecord.id == inv_id).first()
        if not inv_rec:
            raise HTTPException(status_code=404, detail="Invoice record not found")
        inv_d = _safe_json(inv_rec.payload_json)
        if inv_d.get("lrid"):
            lr_id = int(inv_d["lrid"])

    if not lr_id:
        raise HTTPException(status_code=400, detail="Valid Transport Entry (lr_id) is required to open workflow")

    lr_rec = db.query(QuantoRecord).filter(QuantoRecord.service == "LrentryService", QuantoRecord.id == lr_id).first()
    if not lr_rec:
        raise HTTPException(status_code=404, detail="Transport Entry record not found")

    lr_d = _safe_json(lr_rec.payload_json)
    linked_inv = _find_linked_invoice(
        db,
        lr_rec.id,
        lr_entry_no=str(lr_d.get("lrentryno") or lr_rec.doc_no or ""),
        preferred_invoice_id=inv_id,
    )
    set_active_cursor(db, lr_rec.id, linked_inv.id if linked_inv else None)
    return evaluate_transport_workflow(db, lr_id=lr_rec.id, invoice_id=linked_inv.id if linked_inv else None)


def _now_str() -> str:
    return datetime.now(timezone.utc).strftime("%d-%m-%Y")


# Static Quanto Reference Lists matching ReferencelistService/* across controllers_min.js
STATIC_REF_LISTS: dict[str, list[dict[str, Any]]] = {
    "COMPANY": [{"id": 1, "name": "SRI MURUGAN SILKS", "gstno": "33AABCS1429B1Z5"}],
    "BUYINGCOMPANY": [{"id": 1, "name": "SRI MURUGAN SILKS", "gstno": "33AABCS1429B1Z5"}],
    "FULLCOMPANY": [{"id": 1, "name": "SRI MURUGAN SILKS", "gstno": "33AABCS1429B1Z5", "tinanddate": "33AABCS1429B1Z5"}],
    "LOCATION": [
        {"id": 1, "name": "Main Showroom - Madurai", "companyid": 12},
        {"id": 2, "name": "Central Warehouse - Avaniyapuram", "companyid": 12},
        {"id": 3, "name": "Silk Annex - Vilakkuthoon", "companyid": 12},
    ],
    "RETAILLOCATION": [
        {"id": 1, "name": "Main Showroom - Madurai"},
        {"id": 2, "name": "Central Warehouse - Avaniyapuram"},
        {"id": 3, "name": "Silk Annex - Vilakkuthoon"},
    ],
    "ALLLOCATION": [
        {"id": 1, "name": "Main Showroom - Madurai"},
        {"id": 2, "name": "Central Warehouse - Avaniyapuram"},
        {"id": 3, "name": "Silk Annex - Vilakkuthoon"},
    ],
    "DELIVERYLOCATION": [
        {"id": 1, "name": "Main Showroom - Madurai"},
        {"id": 2, "name": "Central Warehouse - Avaniyapuram"},
    ],
    "COUNTER": [
        {"id": 1, "name": "Counter-01 (Silk Ground Floor)"},
        {"id": 2, "name": "Counter-02 (Mens & Kids)"},
        {"id": 3, "name": "Counter-03 (Bridal Floor)"},
    ],
    "TRANSPORT": [
        {"id": 1, "name": "MSS Parcel Service"},
        {"id": 2, "name": "KPN Speed Parcel"},
        {"id": 3, "name": "Professional Couriers"},
        {"id": 4, "name": "ABT Parcel Service"},
        {"id": 5, "name": "ST Courier"},
    ],
    "TRANSPORTWITHCHARGE": [
        {"id": 1, "name": "MSS Parcel Service", "vehicles": "TN-59-AB-1024"},
        {"id": 2, "name": "KPN Speed Parcel", "vehicles": "TN-59-CD-2048"},
        {"id": 3, "name": "Professional Couriers", "vehicles": "TN-59-EF-3096"},
        {"id": 4, "name": "ABT Parcel Service", "vehicles": "TN-59-GH-4112"},
    ],
    "PERSONS": [
        {"id": 1, "name": "Ramesh (Lorry Pickup)"},
        {"id": 2, "name": "Suresh (Courier Pickup)"},
        {"id": 3, "name": "Karthik (Dispatch)"},
    ],
    "COURIERONLY": [
        {"id": 3, "name": "Professional Couriers"},
        {"id": 5, "name": "ST Courier"},
        {"id": 6, "name": "DTDC Express"},
    ],
    "FULL-COURIERTYPE": [
        {"id": 1, "name": "Supplier Inward"},
        {"id": 2, "name": "Supplier Outward"},
        {"id": 3, "name": "General Inward"},
        {"id": 4, "name": "General Outward"},
        {"id": 5, "name": "Customer Outward"},
        {"id": 6, "name": "B2B Customer Outward"},
    ],
    "COURIERTYPE": [
        {"id": 1, "name": "Supplier Inward"},
        {"id": 2, "name": "Supplier Outward"},
        {"id": 3, "name": "General Inward"},
        {"id": 4, "name": "General Outward"},
        {"id": 5, "name": "Customer Outward"},
        {"id": 6, "name": "B2B Customer Outward"},
    ],
    "WHLOCATION": [
        {"id": 2, "name": "Central Warehouse - Avaniyapuram"},
        {"id": 1, "name": "Main Showroom - Madurai"},
        {"id": 3, "name": "Silk Annex - Vilakkuthoon"},
    ],
    "FULL-LOCATION": [
        {"id": 1, "name": "Main Showroom - Madurai"},
        {"id": 2, "name": "Central Warehouse - Avaniyapuram"},
        {"id": 3, "name": "Silk Annex - Vilakkuthoon"},
    ],
    "MYRETAILLOCATION": [
        {"id": 1, "name": "Main Showroom - Madurai"},
        {"id": 2, "name": "Central Warehouse - Avaniyapuram"},
        {"id": 3, "name": "Silk Annex - Vilakkuthoon"},
    ],
    "DEBITNOTEREASON": [
        {"id": 1, "name": "Damaged / Defective Stock"},
        {"id": 2, "name": "Excess / Unordered Supply"},
        {"id": 3, "name": "Rate / Price Difference"},
        {"id": 4, "name": "Shortage / Quality Issue"},
    ],
    "BUNDLERACK": [
        {"id": 1, "name": "Rack A1 - Silk Sarees"},
        {"id": 2, "name": "Rack B2 - Soft Silk"},
        {"id": 3, "name": "Rack C1 - Cotton & Linen"},
        {"id": 4, "name": "Rack D1 - Readymades"},
    ],
    "DIVISION": [
        {"id": 1, "name": "Pattu / Silk"},
        {"id": 2, "name": "Fancy Sarees"},
        {"id": 3, "name": "Menswear"},
        {"id": 4, "name": "Kids & Ladies"},
    ],
    "PURCHASEMANAGER": [
        {"id": 1, "name": "SM-01 Aravind (Manager)"},
        {"id": 2, "name": "SM-02 Karthik (Floor Lead)"},
        {"id": 5, "name": "WH-01 Murugan (Warehouse)"},
    ],
    "BILLIMPORT": [
        {"id": 1, "name": "Standard Excel Purchase Bill"},
        {"id": 2, "name": "Tally XML / CSV Bill"},
        {"id": -2, "name": "Legacy Migration Sheet"},
    ],
    "FRIGHTCHARGE": [
        {"id": 1, "name": "No Charge"},
        {"id": 2, "name": "To Pay"},
        {"id": 3, "name": "Paid by Party"},
    ],
    "AGENT": [],
    "EMPLOY": [
        {"id": 1, "code": "TEST", "name": "TEST"},
        {"id": 2, "code": "BILL-1", "name": "BILL-1"},
        {"id": 3, "code": "BILL-2", "name": "BILL-2"},
        {"id": 4, "code": "CASH-1", "name": "CASH-1"},
        {"id": 5, "code": "SHOW LEFT EMPLYEE", "name": "SHOW LEFT EMPLYEE"},
    ],
    "EMPLOYONLY": [
        {"id": 1, "name": "Aravind"},
        {"id": 2, "name": "Karthik"},
        {"id": 3, "name": "Selvam"},
        {"id": 4, "name": "Kavitha"},
        {"id": 5, "name": "Murugan"},
    ],
    "BRAND": [
        {"id": 1, "name": "Murugan Heritage"},
        {"id": 2, "name": "Kashi Looms"},
        {"id": 3, "name": "Ramraj Royal"},
        {"id": 4, "name": "Little Pattu"},
        {"id": 5, "name": "Karaikudi Loom"},
        {"id": 6, "name": "Linen Club"},
    ],
    "TAX": [
        {"id": 1, "name": "GST 5%", "percentage": 5, "cgst": 2.5, "sgst": 2.5, "taxsplit": {"items": [{"fromamount": 0, "toamount": 9999999, "cgst": 2.5, "sgst": 2.5}]}},
        {"id": 2, "name": "GST 12%", "percentage": 12, "cgst": 6, "sgst": 6, "taxsplit": {"items": [{"fromamount": 0, "toamount": 9999999, "cgst": 6, "sgst": 6}]}},
        {"id": 3, "name": "GST 18%", "percentage": 18, "cgst": 9, "sgst": 9, "taxsplit": {"items": [{"fromamount": 0, "toamount": 9999999, "cgst": 9, "sgst": 9}]}},
        {"id": 4, "name": "GST 0% (Exempt)", "percentage": 0, "cgst": 0, "sgst": 0, "taxsplit": {"items": [{"fromamount": 0, "toamount": 9999999, "cgst": 0, "sgst": 0}]}},
    ],
    "PURCHASETAX": [
        {"id": 1, "code": 1, "name": "Purchase GST 5%", "percentage": 5, "taxpercentage": 5, "taxsplit": {"items": [{"fromamount": 0, "toamount": 9999999, "cgst": 2.5, "sgst": 2.5}]}},
        {"id": 2, "code": 2, "name": "Purchase GST 12%", "percentage": 12, "taxpercentage": 12, "taxsplit": {"items": [{"fromamount": 0, "toamount": 9999999, "cgst": 6, "sgst": 6}]}},
        {"id": 3, "code": 3, "name": "Purchase GST 18%", "percentage": 18, "taxpercentage": 18, "taxsplit": {"items": [{"fromamount": 0, "toamount": 9999999, "cgst": 9, "sgst": 9}]}},
        {"id": 4, "code": 4, "name": "Purchase GST 0% (Exempt)", "percentage": 0, "taxpercentage": 0, "taxsplit": {"items": [{"fromamount": 0, "toamount": 9999999, "cgst": 0, "sgst": 0}]}},
    ],
    "SALESTAX": [
        {"id": 1, "name": "Sales GST 5%", "percentage": 5, "taxsplit": {"items": [{"fromamount": 0, "toamount": 9999999, "cgst": 2.5, "sgst": 2.5}]}},
        {"id": 2, "name": "Sales GST 12%", "percentage": 12, "taxsplit": {"items": [{"fromamount": 0, "toamount": 9999999, "cgst": 6, "sgst": 6}]}},
        {"id": 3, "name": "Sales GST 18%", "percentage": 18, "taxsplit": {"items": [{"fromamount": 0, "toamount": 9999999, "cgst": 9, "sgst": 9}]}},
        {"id": 4, "name": "Sales GST 0% (Exempt)", "percentage": 0, "taxsplit": {"items": [{"fromamount": 0, "toamount": 9999999, "cgst": 0, "sgst": 0}]}},
    ],
    "ALLTAX": [
        {"id": 1, "name": "GST 5%", "percentage": 5, "taxsplit": {"items": [{"fromamount": 0, "toamount": 9999999, "cgst": 2.5, "sgst": 2.5}]}},
        {"id": 2, "name": "GST 12%", "percentage": 12, "taxsplit": {"items": [{"fromamount": 0, "toamount": 9999999, "cgst": 6, "sgst": 6}]}},
        {"id": 3, "name": "GST 18%", "percentage": 18, "taxsplit": {"items": [{"fromamount": 0, "toamount": 9999999, "cgst": 9, "sgst": 9}]}},
        {"id": 4, "name": "GST 0% (Exempt)", "percentage": 0, "taxsplit": {"items": [{"fromamount": 0, "toamount": 9999999, "cgst": 0, "sgst": 0}]}},
    ],
    "SLEEVE": [
        {"id": 1, "name": "Full Sleeve"},
        {"id": 2, "name": "Half Sleeve"},
        {"id": 3, "name": "Sleeveless"},
        {"id": 4, "name": "3/4th Sleeve"},
        {"id": 5, "name": "Unstitched / Standard"},
    ],
    "FIT": [
        {"id": 1, "name": "Regular Fit"},
        {"id": 2, "name": "Slim Fit"},
        {"id": 3, "name": "Comfort Fit"},
        {"id": 4, "name": "Tailored Fit"},
        {"id": 5, "name": "Free / Standard"},
    ],
    "SIZEGROUP": [
        {"id": 1, "name": "S - XL"},
        {"id": 2, "name": "M - XXL"},
        {"id": 3, "name": "Free Size"},
        {"id": 4, "name": "Kids (20-34)"},
    ],
    "PRICETAGS": [
        {"id": 1, "name": "Regular", "additionalinfo": {"billdiscountinclude": False}},
        {"id": 2, "name": "Fresh Arrival", "additionalinfo": {"billdiscountinclude": False}},
        {"id": 3, "name": "Festival Special", "additionalinfo": {"billdiscountinclude": False}},
    ],
    "SIZE": [
        {"id": 1, "name": "Free Size / 6.2m"},
        {"id": 2, "name": "S (38)"},
        {"id": 3, "name": "M (40)"},
        {"id": 4, "name": "L (42)"},
        {"id": 5, "name": "XL (44)"},
        {"id": 6, "name": "XXL (46)"},
    ],
    "COLOUR": [
        {"id": 1, "name": "Maroon Zari"},
        {"id": 2, "name": "Peacock Blue"},
        {"id": 3, "name": "Mustard Gold"},
        {"id": 4, "name": "Emerald Green"},
        {"id": 5, "name": "Ivory Cream"},
        {"id": 6, "name": "Crimson Red"},
    ],
    "STYLE": [
        {"id": 1, "name": "Traditional Muhurtham"},
        {"id": 2, "name": "Soft Silk Pastel"},
        {"id": 3, "name": "Formal Slim Fit"},
        {"id": 4, "name": "Temple Border"},
    ],
    "PATTERN": [
        {"id": 1, "name": "Korvai Zari"},
        {"id": 2, "name": "Jacquard Brocade"},
        {"id": 3, "name": "Checks & Stripes"},
        {"id": 4, "name": "Plain Solid"},
    ],
    "MATERIAL": [
        {"id": 1, "name": "Pure Mulberry Silk"},
        {"id": 2, "name": "Chettinad Cotton"},
        {"id": 3, "name": "Pure Linen"},
        {"id": 4, "name": "Art Silk Blend"},
    ],
    "TYPE": [
        {"id": 1, "name": "Textile"},
        {"id": 2, "name": "Non-Textile / Readymade"},
    ],
    "CITY": [
        {"id": 1, "name": "Madurai"},
        {"id": 2, "name": "Kanchipuram"},
        {"id": 3, "name": "Chennai"},
        {"id": 4, "name": "Coimbatore"},
        {"id": 5, "name": "Surat"},
        {"id": 6, "name": "Varanasi"},
    ],
    "STATE": [
        {"id": 33, "name": "Tamil Nadu (33)"},
        {"id": 29, "name": "Karnataka (29)"},
        {"id": 24, "name": "Gujarat (24)"},
        {"id": 27, "name": "Maharashtra (27)"},
    ],
    "COUNTRY": [{"id": 1, "name": "India"}],
    "FULL-COURIERTYPE": [
        {"id": 1, "name": "Supplier Inward"},
        {"id": 2, "name": "Supplier Outward"},
        {"id": 3, "name": "General Inward"},
        {"id": 4, "name": "General Outward"},
        {"id": 5, "name": "Customer Outward"},
        {"id": 6, "name": "B2B Customer Outward"},
    ],
    "FULL-POTYPE": [
        {"id": 0, "name": "Standard PO", "additionalinfo": {"isonline": True}},
        {"id": 1, "name": "Seasonal Silk PO", "additionalinfo": {"isonline": True}},
        {"id": -5, "name": "UAN / EAN PO", "additionalinfo": {"isonline": True}},
    ],
    "POTYPE": [
        {"id": 0, "name": "Textile"},
        {"id": 1, "name": "Seasonal Silk PO"},
        {"id": -1, "name": "UAN/GLN"},
        {"id": -2, "name": "Hypermarket"},
        {"id": -3, "name": "Vendor Agreement"},
        {"id": -4, "name": "Daily Trade"},
        {"id": -5, "name": "UAN PO Upload"},
        {"id": -9, "name": "Product Design"},
        {"id": -10, "name": "Global Code"},
    ],
    "SEASONS": [
        {"id": 1, "name": "Wedding / Muhurtham"},
        {"id": 2, "name": "Festive / Diwali"},
        {"id": 3, "name": "Spring / Summer"},
        {"id": 4, "name": "All Season"},
    ],
    "FULL-TDSLEDGERS": [
        {"id": 1, "name": "194C Contractor TDS", "displayname": "194C Contractor TDS (1%)"},
        {"id": 2, "name": "194H Commission TDS", "displayname": "194H Commission TDS (5%)"},
        {"id": 3, "name": "194J Professional TDS", "displayname": "194J Professional TDS (10%)"},
    ],
    "FULL-PRODUCTGROUPS": [
        {"id": 1, "name": "Silk Sarees"},
        {"id": 2, "name": "Cotton Sarees"},
        {"id": 3, "name": "Mens Ethnic"},
        {"id": 4, "name": "Mens Wear"},
        {"id": 5, "name": "Kids Wear"},
    ],
    "PRODUCTGROUP": [
        {"id": 1, "name": "Silk Sarees"},
        {"id": 2, "name": "Cotton Sarees"},
        {"id": 3, "name": "Mens Ethnic"},
        {"id": 4, "name": "Mens Wear"},
        {"id": 5, "name": "Kids Wear"},
    ],
    "CUSTOMERCATEGORY": [
        {"id": 1, "name": "Gold Silk Member"},
        {"id": 2, "name": "Walk-in Retail"},
        {"id": 3, "name": "Wholesale / Boutique"},
    ],
    "CUSTOMERGROUP": [
        {"id": 1, "name": "Retail"},
        {"id": 2, "name": "Wholesale"},
    ],
    "LEDGER": [
        {"id": 1, "name": "Cash in Hand", "displayname": "Cash in Hand (Cash-in-Hand)"},
        {"id": 2, "name": "HDFC Bank Current A/c", "displayname": "HDFC Bank Current A/c (Bank)"},
        {"id": 3, "name": "ICICI POS Settlement A/c", "displayname": "ICICI POS Settlement A/c (Bank)"},
        {"id": 4, "name": "Silk Purchases A/c", "displayname": "Silk Purchases A/c (Purchase)"},
        {"id": 5, "name": "Counter Sales A/c", "displayname": "Counter Sales A/c (Sales)"},
        {"id": 6, "name": "Output CGST 2.5% / 6%", "displayname": "Output CGST (Duties & Taxes)"},
        {"id": 7, "name": "Output SGST 2.5% / 6%", "displayname": "Output SGST (Duties & Taxes)"},
        {"id": 8, "name": "Showroom Electricity & Maintenance", "displayname": "Showroom Electricity (Indirect Expense)"},
    ],
    "VOUCHERTYPE": [
        {"id": 1, "name": "Payment"},
        {"id": 2, "name": "Receipt"},
        {"id": 3, "name": "Contra"},
        {"id": 4, "name": "Journal"},
        {"id": 5, "name": "Sales"},
        {"id": 6, "name": "Purchase"},
    ],
    "ADDITIONALCHARGES": [
        {"id": 1, "referenceid": 1, "name": "Packing & Forwarding"},
        {"id": 2, "referenceid": 2, "name": "Freight / LR Charges"},
        {"id": 3, "referenceid": 1, "name": "Insurance"},
    ],
    "PRODUCTGROUPS": [
        {"id": 1, "name": "Silk Sarees"},
        {"id": 2, "name": "Cotton Sarees"},
        {"id": 3, "name": "Mens Ethnic"},
        {"id": 4, "name": "Mens Wear"},
        {"id": 5, "name": "Kids Wear"},
    ],
    "MARKER": [
        {"id": 1, "name": "Fast Moving"},
        {"id": 2, "name": "Bridal Exclusive"},
        {"id": 3, "name": "Festive Offer"},
    ],
    "CARDTYPES": [
        {"id": 1, "name": "VISA"},
        {"id": 2, "name": "MASTERCARD"},
        {"id": 3, "name": "RUPAY"},
    ],
    "RETURNREASON": [
        {"id": 1, "name": "Size Exchange"},
        {"id": 2, "name": "Color Exchange"},
        {"id": 3, "name": "Damaged Piece"},
    ],
    "UPIPROVIDER": [
        {"id": 1, "name": "GPay / PhonePe UPI"},
        {"id": 2, "name": "Paytm QR"},
    ],
    "COUPONS": [
        {"id": 1, "name": "Festival Gift Voucher"},
        {"id": 2, "name": "Privilege Discount Coupon"},
    ],
    "AREA": [
        {"id": 1, "name": "Vilakkuthoon"},
        {"id": 2, "name": "Anna Nagar"},
        {"id": 3, "name": "KK Nagar"},
    ],
    "COUNTRY": [{"id": 1, "name": "India"}],
    "RELIGION": [
        {"id": 1, "name": "Hindu"},
        {"id": 2, "name": "Muslim"},
        {"id": 3, "name": "Christian"},
    ],
    "PROMOTIONS": [
        {"id": 1, "name": "Aadi Sale"},
        {"id": 2, "name": "Deepavali Bonus"},
        {"id": 3, "name": "Pongal Special"},
    ],
    "DESIGNATION": [
        {"id": 1, "name": "Salesman"},
        {"id": 2, "name": "Senior Salesman"},
        {"id": 3, "name": "Cashier"},
        {"id": 4, "name": "Floor Manager"},
    ],
    "SMSTEMPLATE": [
        {"id": 1, "name": "Birthday Wishes"},
        {"id": 2, "name": "Anniversary Wishes"},
        {"id": 3, "name": "Festival Greetings"},
    ],
    "PAYTYPE": [
        {"id": 1, "name": "Salary Advance"},
        {"id": 2, "name": "Festival Advance"},
    ],
    "SCHEDULETASK": [
        {"id": 1, "name": "Daily Birthday SMS"},
        {"id": 2, "name": "Daily Anniversary SMS"},
    ],
    "MYLOCATION": [
        {"id": 1, "name": "Main Showroom - Madurai"},
        {"id": 2, "name": "Central Warehouse - Avaniyapuram"},
        {"id": 3, "name": "Silk Annex - Vilakkuthoon"},
    ],
    "FLOOR": FLOOR_CATALOG,
    "NUMBERTYPE": QUANTO_NUMBER_TYPES,
    "STATE": [
        {"id": 33, "name": "Tamil Nadu"},
        {"id": 29, "name": "Karnataka"},
        {"id": 32, "name": "Kerala"},
    ],
    "BANK": [
        {"id": 1, "name": "HDFC Bank Current A/c"},
        {"id": 2, "name": "ICICI Bank Current A/c"},
        {"id": 3, "name": "SBI Cash Credit A/c"},
        {"id": 4, "name": "Axis Bank Current A/c"},
    ],
    "FULL-TAILORINGCHARGE": [
        {"id": 1, "name": "Saree Blouse Stitching", "price": 650, "additionalinfo": {"mfgconfig": {"charge": 650, "taxid": 1, "additionalchargeid": 0, "additionalchargeamount": 0, "measurement": "Length,Chest,Waist,Shoulder,Sleeve"}}},
        {"id": 2, "name": "Saree Fall & Pico", "price": 180, "additionalinfo": {"mfgconfig": {"charge": 180, "taxid": 1, "additionalchargeid": 0, "additionalchargeamount": 0, "measurement": "Saree Length"}}},
        {"id": 3, "name": "Churidar Alterations", "price": 250, "additionalinfo": {"mfgconfig": {"charge": 250, "taxid": 1, "additionalchargeid": 0, "additionalchargeamount": 0, "measurement": "Length,Chest,Waist,Hip"}}},
        {"id": 4, "name": "Mens Shirt / Trouser Fit", "price": 300, "additionalinfo": {"mfgconfig": {"charge": 300, "taxid": 1, "additionalchargeid": 0, "additionalchargeamount": 0, "measurement": "Length,Waist,Inseam"}}},
    ],
    "TAILORINGUNIT": [
        {"id": 1, "name": "Main Tailoring Unit - Madurai"},
        {"id": 2, "name": "Showroom Express Unit"},
    ],
    "TAILORS": [
        {"id": 1, "name": "Master Selvam"},
        {"id": 2, "name": "Master Sundar"},
        {"id": 3, "name": "Devi Embroidery"},
    ],
    "FULL-MARKER": [
        {"id": 1, "name": "Fast Moving"},
        {"id": 2, "name": "Festival Special"},
        {"id": 3, "name": "Clearance Stock"},
        {"id": 4, "name": "Dead / Slow Stock"},
    ],
    "BARCODEFILE": [
        {"id": 1, "name": "Floor Audit Sheet - Main Showroom"},
        {"id": 2, "name": "Floor Audit Sheet - Silk Annex"},
    ],
    "PRFRESON": [
        {"id": 1, "name": "Low Showroom Stock"},
        {"id": 2, "name": "Festival Demand"},
        {"id": 3, "name": "Customer Special Order"},
    ],
    "PRIORITY": [
        {"id": 1, "name": "High (Urgent)"},
        {"id": 2, "name": "Medium"},
        {"id": 3, "name": "Normal"},
    ],
    "DAILYPRICEGROUP": [
        {"id": 1, "name": "Pure Silk Sarees"},
        {"id": 2, "name": "Fancy & Designer"},
        {"id": 3, "name": "Daily Wear Cotton"},
    ],
    "AGREEMENTPO": [
        {"id": 1, "name": "Annual Silk Loom Agreement"},
        {"id": 2, "name": "Season Supply Agreement"},
    ],
    "DUMPINGGROUP": [
        {"id": 1, "name": "Damaged / Defective"},
        {"id": 2, "name": "Fade / Old Lot"},
        {"id": 3, "name": "Sample Write-off"},
    ],
    "ADDRESSTYPE": [
        {"id": 1, "name": "Head Office"},
        {"id": 2, "name": "Registered Office"},
        {"id": 3, "name": "Factory / Loom"},
        {"id": 4, "name": "Godown / Warehouse"},
        {"id": 5, "name": "Dispatch Office"},
    ],
    "DOCTYPE": [
        {"id": 1, "name": "GST Certificate"},
        {"id": 2, "name": "PAN Card"},
        {"id": 3, "name": "MSME / Udyam Certificate"},
        {"id": 4, "name": "Bank Cancelled Cheque"},
        {"id": 5, "name": "Agreement / Contract"},
        {"id": 6, "name": "Other Document"},
    ],
    "DISTRICT": [
        {"id": 1, "name": "Madurai"},
        {"id": 2, "name": "Kanchipuram"},
        {"id": 3, "name": "Chennai"},
        {"id": 4, "name": "Coimbatore"},
        {"id": 5, "name": "Surat"},
        {"id": 6, "name": "Varanasi"},
    ],
    "SUPPLIERGROUP": [
        {"id": 1, "name": "Silk Weavers"},
        {"id": 2, "name": "Wholesale Traders"},
        {"id": 3, "name": "Mill / Manufacturers"},
        {"id": 4, "name": "Readymade Apparel"},
    ],
    "BUYERSGROUP": [
        {"id": 1, "name": "SVS Main Buying"},
        {"id": 2, "name": "Festival Bulk Buying"},
        {"id": 3, "name": "Boutique / Exclusive"},
    ],
}


INBOX_TYPE_MAP: dict[int, str] = {
    1: "LR Entry",
    2: "Courier",
    3: "LR Issue",
    4: "LR Received",
    5: "Package",
    6: "Pending",
    7: "Hand Delivery",
    8: "Lorry Delivery",
    9: "Purchase Return",
}

INBOX_STATUS_MAP: dict[int, str] = {
    0: "Open",
    1: "Working",
    2: "Completed",
    3: "Cancelled",
    100: "Received",
    101: "Dispatched",
    102: "Send",
    103: "Sent",
    104: "Received HOLD",
    200: "New LR",
    201: "LR Issue",
    202: "LR Received",
    203: "Invoice Preparation",
    204: "Items Entering",
    205: "Barcode Generating",
    250: "Ready for Barcode",
}


def _parse_date_safe(val: Any) -> date | None:
    if not val:
        return None
    s = str(val).strip()[:10]
    for fmt in ("%Y-%m-%d", "%d-%m-%Y", "%d/%m/%Y"):
        try:
            return datetime.strptime(s, fmt).date()
        except ValueError:
            continue
    return None


def _format_ddmmyyyy(val: Any) -> str:
    d = _parse_date_safe(val)
    return d.strftime("%d-%m-%Y") if d else (str(val or "").strip())


def _normalize_inbox_payload(raw: dict[str, Any], db: Session, fallback_type_id: int = 1) -> dict[str, Any]:
    entity = dict(raw)
    type_id = int(entity.get("typeid") or fallback_type_id or 1)
    status_id_raw = entity.get("statusid")
    status_id = int(status_id_raw) if status_id_raw not in (None, "") else (100 if type_id == 2 else 200)

    supplier_id = entity.get("supplierid") or entity.get("suppliercompanyid")
    supplier_name = str(entity.get("suppliername") or "").strip()
    if not supplier_name and supplier_id not in (None, "", 0, "0"):
        sup = db.query(Supplier).filter(Supplier.id == int(supplier_id)).first()
        if sup:
            supplier_name = sup.name

    added_raw = entity.get("addedon") or entity.get("entrydate") or entity.get("receivedon") or entity.get("lrdate")
    added_date = _parse_date_safe(added_raw) or datetime.now(timezone.utc).date()
    lr_date = _parse_date_safe(entity.get("lrdate"))
    recd_date = _parse_date_safe(entity.get("receiveddate") or entity.get("receivedon"))
    inv_date = _parse_date_safe(entity.get("invoicedate"))

    days_val = entity.get("age")
    if days_val in (None, ""):
        ref_dt = lr_date or added_date
        days_val = max(0, (datetime.now(timezone.utc).date() - ref_dt).days)
    else:
        days_val = int(float(days_val))

    entity["typeid"] = type_id
    entity["typedisplay"] = entity.get("typedisplay") or INBOX_TYPE_MAP.get(type_id, "LR Entry")
    entity["statusid"] = status_id
    entity["statusname"] = entity.get("statusname") or INBOX_STATUS_MAP.get(status_id, "Open")
    entity["modeofdelivery"] = int(entity.get("modeofdelivery") if entity.get("modeofdelivery") not in (None, "") else (0 if type_id == 2 else 1))
    entity["addedon"] = _format_ddmmyyyy(added_date)
    entity["lrdate"] = _format_ddmmyyyy(lr_date) if lr_date else ""
    entity["receiveddate"] = _format_ddmmyyyy(recd_date) if recd_date else ""
    entity["invoicedate"] = _format_ddmmyyyy(inv_date) if inv_date else ""
    entity["lrentryno"] = str(entity.get("lrentryno") or entity.get("entryno") or entity.get("invoiceentryno") or "").strip()
    entity["lrentrydetail"] = str(entity.get("lrentrydetail") or entity.get("lrno") or entity.get("awbnumber") or "").strip()
    entity["invoiceno"] = str(entity.get("invoiceno") or "").strip()
    entity["age"] = days_val
    entity["supplierid"] = int(supplier_id) if supplier_id not in (None, "") else None
    entity["suppliername"] = supplier_name
    entity["sourcesupplierid"] = entity.get("sourcesupplierid") or None
    entity["cityid"] = entity.get("cityid") or entity.get("fromlocationid") or None
    entity["agentid"] = entity.get("agentid") or None
    return entity


COURIER_TYPE_MAP: dict[int, str] = {
    1: "Supplier Inward",
    2: "Supplier Outward",
    3: "General Inward",
    4: "General Outward",
    5: "Customer Outward",
    6: "B2B Customer Outward",
}


def _normalize_courier_payload(raw: dict[str, Any], db: Session) -> dict[str, Any]:
    entity = dict(raw)
    ctype = int(entity.get("type") or 1)
    mode_val = int(entity.get("mode") if entity.get("mode") not in (None, "") else (0 if ctype in (1, 3) else 1))
    mode_label = "Inward" if mode_val == 0 else "Outward"
    status_val = entity.get("status")
    status_id = int(status_val) if status_val not in (None, "") else (100 if mode_val == 0 else 102)
    status_label = INBOX_STATUS_MAP.get(status_id, str(status_val or "Received"))

    sup_id = entity.get("supplierid")
    sup_name = str(entity.get("suppliername") or "").strip()
    if not sup_name and sup_id not in (None, "", 0, "0"):
        sup = db.query(Supplier).filter(Supplier.id == int(sup_id)).first()
        if sup:
            sup_name = sup.name

    cust_id = entity.get("customerid")
    cust_name = ""
    if cust_id not in (None, "", 0, "0"):
        cust = db.query(Customer).filter(Customer.id == int(cust_id)).first()
        if cust:
            cust_name = cust.name

    party_name = str(entity.get("name") or "").strip() or sup_name or cust_name or ""

    rec_dt = _parse_date_safe(entity.get("receivedon"))
    sent_dt = _parse_date_safe(entity.get("senton"))
    pod_dt = _parse_date_safe(entity.get("poddate"))
    active_dt = (rec_dt if mode_val == 0 else sent_dt) or rec_dt or sent_dt or pod_dt or datetime.now(timezone.utc).date()

    rec_co_id = int(entity.get("receivingcompanyid") or 1)
    co_id = int(entity.get("companyid") or 0) or None

    company_name = next((c["name"] for c in STATIC_REF_LISTS["BUYINGCOMPANY"] if c["id"] == rec_co_id), "")
    courier_name = next((t["name"] for t in STATIC_REF_LISTS["TRANSPORT"] if t["id"] == co_id), "") if co_id else ""

    entity["type"] = ctype
    entity["typename"] = COURIER_TYPE_MAP.get(ctype, "Supplier Inward")
    entity["mode"] = mode_val
    entity["Mode"] = mode_label
    entity["status"] = status_id
    entity["statusname"] = status_label
    entity["receivingcompanyid"] = rec_co_id
    entity["companyname"] = company_name
    entity["companyid"] = co_id
    entity["couriername"] = courier_name
    entity["supplierid"] = int(sup_id) if sup_id not in (None, "", 0, "0") else None
    entity["suppliername"] = sup_name
    entity["name"] = party_name
    entity["receivedon"] = _format_ddmmyyyy(rec_dt) if rec_dt else ""
    entity["senton"] = _format_ddmmyyyy(sent_dt) if sent_dt else ""
    entity["poddate"] = _format_ddmmyyyy(pod_dt) if pod_dt else ""
    entity["Date"] = _format_ddmmyyyy(active_dt)
    entity["podlist"] = list(entity.get("podlist") or [])
    entity["attachment"] = list(entity.get("attachment") or [])
    return entity


def _normalize_lrentry_payload(raw: dict[str, Any], db: Session) -> dict[str, Any]:
    entity = dict(raw)
    sup_id = entity.get("supplierid")
    sup_name = str(entity.get("suppliername") or "").strip()
    if not sup_name and sup_id not in (None, "", 0, "0"):
        sup = db.query(Supplier).filter(Supplier.id == int(sup_id)).first()
        if sup:
            sup_name = sup.name

    tr_id = entity.get("transportid")
    tr_name = next((t["name"] for t in STATIC_REF_LISTS["TRANSPORT"] if str(t["id"]) == str(tr_id)), "")
    city_name = next((c["name"] for c in STATIC_REF_LISTS["CITY"] if str(c["id"]) == str(entity.get("fromlocationid"))), "")

    lrentry_dt = _parse_date_safe(entity.get("lrentrydate")) or datetime.now(timezone.utc).date()
    lr_dt = _parse_date_safe(entity.get("lrdate"))
    rec_dt = _parse_date_safe(entity.get("receiveddate"))
    inv_dt = _parse_date_safe(entity.get("invoicedate"))
    due_dt = _parse_date_safe(entity.get("duedate"))
    slip_dt = _parse_date_safe(entity.get("slipdate"))

    entity["supplierid"] = int(sup_id) if sup_id not in (None, "", 0, "0") else None
    entity["suppliername"] = sup_name
    entity["transportname"] = tr_name
    entity["fromcity"] = city_name
    entity["frightcharge"] = entity.get("freightcharge") if entity.get("freightcharge") not in (None, "") else (entity.get("frightcharge") or "")
    entity["freightcharge"] = entity["frightcharge"]
    entity["lrentrydate"] = _format_ddmmyyyy(lrentry_dt)
    entity["lrdate"] = _format_ddmmyyyy(lr_dt) if lr_dt else ""
    entity["receiveddate"] = _format_ddmmyyyy(rec_dt) if rec_dt else ""
    entity["invoicedate"] = _format_ddmmyyyy(inv_dt) if inv_dt else ""
    entity["duedate"] = _format_ddmmyyyy(due_dt) if due_dt else ""
    entity["slipdate"] = _format_ddmmyyyy(slip_dt) if slip_dt else ""
    entity["status"] = entity.get("status") or "Received"
    entity["statusname"] = entity.get("statusname") or "Received"
    clean_attachments = []
    for att in list(entity.get("attachment") or []):
        if isinstance(att, dict):
            clean_attachments.append({
                "id": att.get("id") or len(clean_attachments) + 1,
                "title": str(att.get("title") or "LR"),
                "image": str(att.get("image") or ""),
                "filename": str(att.get("filename") or ""),
                "isImage": bool(att.get("isImage")) if "isImage" in att else str(att.get("image") or "").startswith("data:image"),
            })
    entity["attachment"] = clean_attachments
    return entity


def _merge_lr_and_invoice_for_inbox(
    db: Session,
    lr_rec: QuantoRecord | None = None,
    inv_rec: QuantoRecord | None = None,
    existing_inbox_data: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Build a unified InboxService payload merging Transport Entry + linked Invoice + Product/Barcode status."""
    from .transport_workflow import (
        is_barcode_complete,
        is_invoice_complete,
        is_lr_entry_complete,
        is_products_complete,
    )

    lr_d = _safe_json(lr_rec.payload_json) if lr_rec else {}
    inv_d = _safe_json(inv_rec.payload_json) if inv_rec else {}
    old_ib = dict(existing_inbox_data or {})

    merged: dict[str, Any] = {**old_ib, **lr_d}
    if lr_rec:
        merged["lrid"] = lr_rec.id
        merged["referenceid"] = lr_rec.id
        merged["source_service"] = "LrentryService"
        merged["source_record_id"] = lr_rec.id
    elif inv_rec:
        merged["referenceid"] = inv_rec.id
        merged["source_service"] = "LrinvoiceService"
        merged["source_record_id"] = inv_rec.id

    if inv_rec:
        merged["invoiceid"] = inv_rec.id
        if inv_d.get("invoiceno"):
            merged["invoiceno"] = inv_d["invoiceno"]
        if inv_d.get("invoicedate"):
            merged["invoicedate"] = inv_d["invoicedate"]
        if inv_d.get("lrentryno"):
            merged["lrentryno"] = inv_d["lrentryno"]
        if inv_d.get("lrno") and not merged.get("lrno"):
            merged["lrno"] = inv_d["lrno"]
        if inv_d.get("companyid") and not merged.get("lrcompanyid"):
            merged["lrcompanyid"] = inv_d["companyid"]
        if inv_d.get("suppliercompanyid") and not merged.get("supplierid"):
            merged["supplierid"] = inv_d["suppliercompanyid"]
        if inv_d.get("suppliername") and not merged.get("suppliername"):
            merged["suppliername"] = inv_d["suppliername"]
        inv_items = list(inv_d.get("Lrinvoiceitems") or [])
        if len(inv_items) > 0:
            merged["noofpieces"] = sum(int(float(li.get("buyingqty") or 0)) for li in inv_items)
        elif inv_d.get("noofpieces") not in (None, "", 0, "0"):
            merged["noofpieces"] = inv_d["noofpieces"]
        if float(inv_d.get("totalamount") or 0) > 0:
            merged["totalamount"] = round(float(inv_d["totalamount"]), 2)
        if not merged.get("noofbundels") and inv_d.get("noofbundle") not in (None, "", 0, "0"):
            merged["noofbundels"] = inv_d["noofbundle"]

    # Compute accurate workflow stage for Dashboard Status column (unless explicitly Cancelled/Working)
    manual_status = old_ib.get("statusid")
    if manual_status in (1, 3):
        merged["statusid"] = int(manual_status)
        merged["statusname"] = old_ib.get("statusname") or INBOX_STATUS_MAP.get(int(manual_status), "Working")
    elif lr_rec and is_lr_entry_complete(lr_d):
        if inv_rec and is_barcode_complete(inv_d):
            merged["statusid"] = 2
            merged["statusname"] = "Completed"
        elif inv_rec and is_products_complete(inv_d):
            merged["statusid"] = 204
            merged["statusname"] = "Items Entering"
        elif inv_rec and is_invoice_complete(inv_d):
            merged["statusid"] = 203
            merged["statusname"] = "Invoice Preparation"
        else:
            mode = int(lr_d.get("modeofdelivery") or 1)
            merged["statusid"] = 200 if mode == 1 else 202
            merged["statusname"] = INBOX_STATUS_MAP.get(merged["statusid"], "New LR")
    elif inv_rec:
        if is_barcode_complete(inv_d):
            merged["statusid"] = 2
            merged["statusname"] = "Completed"
        elif is_products_complete(inv_d):
            merged["statusid"] = 204
            merged["statusname"] = "Items Entering"
        else:
            merged["statusid"] = 203
            merged["statusname"] = "Invoice Preparation"

    sec_id = merged.get("lrsectionid")
    if sec_id not in (None, "", 0, "0") and not merged.get("section"):
        merged["section"] = next(
            (d["name"] for d in STATIC_REF_LISTS["DIVISION"] if str(d["id"]) == str(sec_id)),
            "",
        )
    merged["createdusername"] = merged.get("createdusername") or "SVS Admin"
    merged = _normalize_inbox_payload(merged, db, fallback_type_id=1)
    merged["user_created"] = True
    return merged


def _sync_inbox_from_lr_and_invoice(
    db: Session,
    lr_rec: QuantoRecord | None = None,
    inv_rec: QuantoRecord | None = None,
) -> QuantoRecord | None:
    if not lr_rec and not inv_rec:
        return None
    lr_d = _safe_json(lr_rec.payload_json) if lr_rec else {}
    inv_d = _safe_json(inv_rec.payload_json) if inv_rec else {}
    doc_key = str(
        lr_d.get("lrentryno")
        or (lr_rec.doc_no if lr_rec else "")
        or inv_d.get("lrentryno")
        or inv_d.get("invoiceentryno")
        or inv_d.get("invoiceno")
        or (inv_rec.doc_no if inv_rec else "")
    ).strip()
    if not doc_key:
        return None

    existing_inbox = (
        db.query(QuantoRecord)
        .filter(QuantoRecord.service == "InboxService", QuantoRecord.doc_no == doc_key)
        .first()
    )
    if not existing_inbox and inv_rec and inv_rec.doc_no and str(inv_rec.doc_no) != doc_key:
        existing_inbox = (
            db.query(QuantoRecord)
            .filter(QuantoRecord.service == "InboxService", QuantoRecord.doc_no == str(inv_rec.doc_no))
            .first()
        )
    old_ib = _safe_json(existing_inbox.payload_json) if existing_inbox else None
    merged = _merge_lr_and_invoice_for_inbox(db, lr_rec=lr_rec, inv_rec=inv_rec, existing_inbox_data=old_ib)
    now = datetime.now(timezone.utc)
    if existing_inbox:
        existing_inbox.doc_no = doc_key
        existing_inbox.status = merged["statusname"]
        existing_inbox.payload_json = json.dumps(merged)
        existing_inbox.updated_at = now
        db.commit()
        db.refresh(existing_inbox)
        return existing_inbox
    created = QuantoRecord(
        service="InboxService",
        doc_no=doc_key,
        status=merged["statusname"],
        payload_json=json.dumps(merged),
    )
    db.add(created)
    db.commit()
    db.refresh(created)
    return created


def seed_quanto_records(db: Session) -> None:
    db.query(Product).filter(Product.brand == "Vannamayil Heritage").update({"brand": "Murugan Heritage"})
    # Remove any old seeded sample InboxService, CourierService & LrentryService rows
    old_seeded = (
        db.query(QuantoRecord)
        .filter(QuantoRecord.service.in_(["InboxService", "CourierService", "LrentryService"]))
        .all()
    )
    for row in old_seeded:
        try:
            payload = json.loads(row.payload_json or "{}")
            if row.service == "InboxService" and isinstance(payload.get("referenceid"), int) and 1001 <= payload["referenceid"] <= 1018 and not payload.get("user_created"):
                db.delete(row)
            elif row.service == "CourierService" and row.doc_no in ("CR-2627-0141", "CR-2627-0142") and not payload.get("user_created"):
                db.delete(row)
            elif row.service == "LrentryService" and row.doc_no == "LR-2627-0881" and not payload.get("user_created"):
                db.delete(row)
        except Exception:
            pass
    db.commit()

    if db.query(QuantoRecord).filter(~QuantoRecord.service.in_(["InboxService", "CourierService", "LrentryService"])).count() > 0:
        seed_default_autonumbers(db)
        return
    seeds = [
        ("LrinvoiceService", "INV-2627-0311", "Entered", {
            "invoiceentryno": "INV-2627-0311", "invoiceno": "KWC/26-27/1148",
            "entrydate": _now_str(), "invoicedate": _now_str(), "companyid": 1,
            "suppliercompanyid": 1, "suppliername": "Kanchipuram Weavers Co-op",
            "noofbundle": 4, "pieces": 65, "baseamount": 404761.90, "taxamount": 20238.10,
            "totalamount": 425000.00, "lrno": "MSS-44192", "status": "Entered"
        }),
        ("LedgerService", "LDG-001", "Active", {
            "name": "Cash in Hand", "groupname": "Cash-in-Hand", "openingbalance": 145000, "type": "Asset"
        }),
        ("LedgerService", "LDG-002", "Active", {
            "name": "HDFC Bank Current A/c", "groupname": "Bank Accounts", "openingbalance": 1842500, "type": "Asset"
        }),
        ("OutwardService", "OUT-2627-0054", "Dispatched", {
            "code": "OUT-2627-0054", "outwarddate": _now_str(), "fromlocation": "Central Warehouse - Avaniyapuram",
            "tolocation": "Main Showroom - Madurai", "qty": 38, "bundles": 2, "status": "Dispatched"
        }),
    ]
    for svc, doc_no, st, payload in seeds:
        db.add(QuantoRecord(service=svc, doc_no=doc_no, status=st, payload_json=json.dumps(payload)))
    db.commit()
    seed_default_autonumbers(db)


@router.get("/ref/{ref_name:path}")
def get_reference_list(
    ref_name: str,
    companyid: int | None = None,
    locationid: int | None = None,
    db: Session = Depends(get_db),
):
    key = ref_name.upper().strip()
    direct_res = handle_analytical_direct_ref(key, db)
    if direct_res is not None:
        return direct_res
    if key.startswith("LIST-"):
        key = key[5:]
    if key.startswith("SUPPLIER/"):
        key = "SUPPLIER"

    def _with_custom_attrs(attr_key: str, base_rows: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        return get_live_reference_rows(attr_key, db, base_rows)

    if key == "REFERENCETYPE":
        return get_reference_type_catalog(db)
    if key == "CONFIGREFERENCETYPE":
        return get_config_type_catalog(db)
    if key in ("SALESCOUNTER", "SALESCOUNTERS", "SECTION", "SECTIONS", "DIVISION", "DIVISIONS"):
        sec_rows = _with_custom_attrs("SECTION", [])
        if sec_rows:
            return sec_rows
        return _with_custom_attrs("DIVISION", STATIC_REF_LISTS["DIVISION"])
    if key == "CITYMAP":
        return _with_custom_attrs("CITY", STATIC_REF_LISTS["CITY"])
    if key == "TDSLEDGERS":
        return STATIC_REF_LISTS["FULL-TDSLEDGERS"]
    if key in ("FULL-LOCATION", "LOCATION", "LOCATIONS", "RETAILLOCATION", "ALLLOCATION", "MYRETAILLOCATION", "DELIVERYLOCATION"):
        live_locs = _with_custom_attrs("LOCATION", [])
        if companyid is not None:
            return filter_locations_for_company(live_locs, companyid)
        return live_locs
    if key == "FLOOR":
        base_floors = _with_custom_attrs("FLOOR", FLOOR_CATALOG)
        return filter_floors_for_location(base_floors, locationid)
    if key == "NUMBERTYPE":
        return QUANTO_NUMBER_TYPES
    if key == "FULL-VOUCHERTYPE":
        return []
    if key == "FULL-PURCHASETYPE":
        return [
            {"id": 1, "name": "Regular GST Purchase", "additionalinfo": {"voucherconfig": {"itemwise": False, "gstrcm": False}}},
            {"id": 2, "name": "Itemwise Purchase", "additionalinfo": {"voucherconfig": {"itemwise": True, "gstrcm": False}}},
            {"id": 3, "name": "RCM Freight / Service", "additionalinfo": {"voucherconfig": {"itemwise": False, "gstrcm": True}}},
        ]
    if key == "FULL-UPIPROVIDER":
        return STATIC_REF_LISTS["UPIPROVIDER"]
    if key == "LOANPROVIDER":
        return [{"id": 1, "name": "Bajaj Finserv"}, {"id": 2, "name": "HDFC Consumer Loan"}]
    if key == "PERMISSION":
        return PERMISSION_MODULES
    if key == "SPECIALPERMISSION":
        return SPECIAL_PERMISSIONS
    if key == "DATAPERMISSION":
        return DATA_PERMISSIONS
    if key == "USERROLE":
        return USER_ROLE_PROFILES

    if key in ("COMPANY", "BUYINGCOMPANY", "FULLCOMPANY"):
        comp_recs = _ensure_default_company(db)
        out_comps = []
        for cr in comp_recs:
            try:
                cd = json.loads(cr.payload_json or "{}")
            except Exception:
                cd = {}
            gst_val = normalize_gstin(cd.get("tinanddate") or cd.get("gstno"))
            out_comps.append({
                **cd,
                "id": int(cd.get("id") or cr.id),
                "name": str(cd.get("name") or cr.doc_no or "SRI MURUGAN SILKS"),
                "code": str(cd.get("code") or cr.doc_no or "SMS"),
                "gstno": gst_val,
                "tinanddate": gst_val,
            })
        return _with_custom_attrs(key, out_comps)

    if key == "BRAND":
        base_brands = _with_custom_attrs("BRAND", STATIC_REF_LISTS["BRAND"])
        seen_names = {str(b.get("name") or "").strip().upper() for b in base_brands}
        brand_recs = (
            db.query(QuantoRecord)
            .filter(QuantoRecord.service.ilike("BrandService"))
            .order_by(QuantoRecord.id.asc())
            .all()
        )
        for br in brand_recs:
            try:
                bd = json.loads(br.payload_json or "{}")
            except Exception:
                continue
            bname = str(bd.get("name") or "").strip()
            if not bname or bname.upper() in seen_names or bd.get("isactive") is False:
                continue
            seen_names.add(bname.upper())
            base_brands.append({**bd, "id": int(br.id), "name": bname, "code": bd.get("code") or br.doc_no})
        return base_brands

    if key in ("AGENT", "AGENTS"):
        removed_demo_agents = {
            "AGENT",
            "DIRECT LOOM",
            "SRI MURUGAN TEXTILES AGENCY",
            "KANCHI SILK BROKERS",
        }
        out_agents: List[Dict[str, Any]] = []
        seen_names: set[str] = set()
        agent_recs = (
            db.query(QuantoRecord)
            .filter(QuantoRecord.service.ilike("AgentService"))
            .order_by(QuantoRecord.id.asc())
            .all()
        )
        for ar in agent_recs:
            try:
                ad = json.loads(ar.payload_json or "{}")
            except Exception:
                continue
            aname = str(ad.get("name") or "").strip()
            if not aname or aname.upper() in seen_names or ad.get("isactive") is False:
                continue
            if aname.upper() in removed_demo_agents:
                continue
            seen_names.add(aname.upper())
            out_agents.append({
                **ad,
                "id": int(ar.id),
                "name": aname,
                "code": str(ad.get("code") or ar.doc_no or "").strip(),
            })
        for ca in _with_custom_attrs("AGENT", []):
            cname = str(ca.get("name") or "").strip()
            if not cname or cname.upper() in seen_names or cname.upper() in removed_demo_agents:
                continue
            seen_names.add(cname.upper())
            out_agents.append(ca)
        return out_agents

    if key in ("TRANSPORT", "TRANSPORTS", "TRANSPORTER"):
        out_transports: List[Dict[str, Any]] = []
        seen_names: set[str] = set()
        transport_recs = (
            db.query(QuantoRecord)
            .filter(QuantoRecord.service.ilike("TransportService"))
            .order_by(QuantoRecord.id.asc())
            .all()
        )
        for tr in transport_recs:
            try:
                td = json.loads(tr.payload_json or "{}")
            except Exception:
                continue
            tname = str(td.get("name") or "").strip()
            if not tname or tname.upper() in seen_names or td.get("isactive") is False:
                continue
            seen_names.add(tname.upper())
            out_transports.append({
                **td,
                "id": int(tr.id),
                "name": tname,
                "code": str(td.get("code") or tr.doc_no or "").strip(),
            })
        for ct in _with_custom_attrs("TRANSPORT", []):
            cname = str(ct.get("name") or "").strip()
            if not cname or cname.upper() in seen_names:
                continue
            seen_names.add(cname.upper())
            out_transports.append(ct)
        if out_transports:
            return out_transports
        return _with_custom_attrs("TRANSPORT", STATIC_REF_LISTS["TRANSPORT"])

    if key in STATIC_REF_LISTS:
        return _with_custom_attrs(key, STATIC_REF_LISTS[key])

    if key in ("SUPPLIER", "SUPPLIERCOMPANY", "SUPPLIERWITHCITY"):
        rows = db.query(Supplier).order_by(Supplier.id.asc()).all()
        return [
            {
                "id": r.id,
                "supplierid": r.id,
                "name": r.name,
                "code": r.code,
                "gstno": r.gstin,
                "gst": r.gstin,
                "city": r.city,
                "cityid": CITY_NAME_TO_ID.get((r.city or "").strip().lower(), 1),
                "soldpercentage": 0,
                "creditdays": 0,
                "mailid": getattr(r, "email", "") or "",
                "isinterstatesale": bool(r.gstin) and not str(r.gstin).startswith("33"),
            }
            for r in rows
        ]

    if key in ("PRODUCT", "PRODUCTS", "ALLPRODUCTS", "ITEMS", "ALLITEMS"):
        rows = db.query(Product).order_by(Product.id.asc()).all()
        prof_rows = db.query(QuantoRecord).filter(QuantoRecord.service == "ProductProfile").all()
        prof_by_pid: dict[str, dict[str, Any]] = {}
        for pr in prof_rows:
            try:
                prof_by_pid[str(pr.doc_no)] = json.loads(pr.payload_json or "{}")
            except Exception:
                pass
        tax_map = {5.0: 1, 12.0: 2, 18.0: 3, 0.0: 4}
        out_prods = []
        for r in rows:
            pd = prof_by_pid.get(str(r.id), {})
            base_attrs = {
                "serialno": False,
                "batchandexpiry": False,
                "item": False,
                "colouroption": False,
                "quality": False,
                "model": False,
                "warrenty": False,
                "multipleprice": False,
                "sno": True,
                "hsncode": True,
                "size": True,
                "colour": True,
            }
            if isinstance(pd.get("attributes"), dict):
                base_attrs.update(pd["attributes"])
            out_prods.append({
                **pd,
                "id": r.id,
                "name": r.name,
                "printingname": pd.get("printingname") or r.name,
                "code": r.code,
                "barcode": r.barcode,
                "hsn": r.hsn_code,
                "hsncode": r.hsn_code,
                "mrp": r.mrp,
                "price": r.selling_price,
                "cost": r.cost_price,
                "stock": r.stock_qty,
                "tax": r.gst_rate,
                "producttype": pd.get("producttype") if pd.get("producttype") is not None else 0,
                "attributefilter": bool(pd.get("attributefilter", False)),
                "barcodemode": pd.get("barcodemode") if pd.get("barcodemode") is not None else 0,
                "sellingmode": pd.get("sellingmode") if pd.get("sellingmode") is not None else 1,
                "pricingmode": pd.get("pricingmode") if pd.get("pricingmode") is not None else 0,
                "purchasetaxid": pd.get("purchasetaxid") or tax_map.get(float(r.gst_rate or 5.0), 1),
                "salestaxid": pd.get("salestaxid") or tax_map.get(float(r.gst_rate or 5.0), 1),
                "margin": round(((float(r.selling_price or 0) - float(r.cost_price or 0)) / float(r.cost_price or 1)) * 100, 2)
                if float(r.cost_price or 0) > 0
                else 25.0,
                "attributes": base_attrs,
            })
        return out_prods

    if "CUSTOMER" in key:
        rows = db.query(Customer).order_by(Customer.id.asc()).all()
        return [
            {
                "id": r.id,
                "name": r.name,
                "displayname": f"{r.name} ({r.phone})",
                "mobile": r.phone,
                "city": r.city,
                "creditbalance": r.credit_balance,
            }
            for r in rows
        ]

    if key.startswith("LEDGERS/"):
        return get_ledgers_by_typeids(key.split("/", 1)[1], db)

    if key == "LEDGERHEADERS":
        return get_daybook_ledger_headers()

    if "LEDGER" in key:
        return STATIC_REF_LISTS["LEDGER"]

    if key.startswith("TOUCHITEMS"):
        rows = db.query(Product).order_by(Product.id.asc()).all()
        tax_map = {5.0: 1, 12.0: 2, 18.0: 3, 0.0: 4}
        groups: dict[str, list[dict[str, Any]]] = {}
        for r in rows:
            grp = r.category or "General"
            groups.setdefault(grp, []).append(
                {
                    "id": r.id,
                    "productid": r.id,
                    "sellingname": r.name,
                    "productname": r.name,
                    "barcode": r.barcode,
                    "mrp": float(r.mrp or r.selling_price or 0),
                    "rate": float(r.selling_price or 0),
                    "sellingprice": float(r.selling_price or 0),
                    "price": float(r.selling_price or 0),
                    "taxid": tax_map.get(float(r.gst_rate or 5.0), 1),
                    "gst_rate": float(r.gst_rate or 5.0),
                    "sellingmode": 1,
                    "imageid": None,
                }
            )
        return [
            {
                "productgroup": grp,
                "productgroupid": idx + 1,
                "foodcounter": "Counter-01",
                "products": prods,
            }
            for idx, (grp, prods) in enumerate(groups.items())
        ]

    if "SWIPPINGMACINE" in key or "SWIPPINGMACHINE" in key:
        return [
            {
                "id": 1,
                "name": "UPI QR Counter-01",
                "code": "UPI01",
                "additionalinfo": {"locationid": 1, "parentid": 1},
            },
            {
                "id": 2,
                "name": "Card POS Counter-01",
                "code": "POS01",
                "additionalinfo": {"locationid": 1, "parentid": 1},
            },
        ]

    if key.startswith("FULL-"):
        return [
            {"id": 1, "name": "Standard"},
            {"id": 2, "name": "Priority"},
            {"id": 3, "name": "Express"},
        ]

    return [{"id": 1, "name": f"Default ({ref_name})"}, {"id": 2, "name": "SVS Standard"}]


@router.get("/service/SupplierService/GSTNo/{gstno}")
@router.post("/service/SupplierService/GSTNo/{gstno}")
def lookup_supplier_gstno(gstno: str, db: Session = Depends(get_db)):
    return lookup_gstin_in_local_records(gstno, db)


@router.post("/service/{service_name}/{action}")
def execute_quanto_service(
    service_name: str,
    action: str,
    payload: dict[str, Any] = Body(default={}),
    authorization: str | None = Header(default=None),
    db: Session = Depends(get_db),
):
    seed_quanto_records(db)
    svc = service_name.strip()
    act = action.lower().strip()

    srep_res = handle_sreport_service(svc, act, payload, db)
    if srep_res is not None:
        return srep_res

    if svc.lower() in ("supplierservice", "suppliersservice"):
        if act == "gstno":
            raw_g = (payload.get("Item") or payload).get("gstno") or (payload.get("Item") or payload).get("tinanddate") or ""
            return lookup_gstin_in_local_records(str(raw_g), db)
        sup_res = handle_supplier_service_action(act, payload, db, STATIC_REF_LISTS)
        if sup_res is not None:
            return sup_res

    # Bridge core domain reads cleanly from real Thari ERP tables
    if svc.lower() == "bundlesservice" and act == "search":
        flt = payload.get("Item") or payload
        q_code = str(flt.get("code") or "").strip().lower()
        q_fromco = flt.get("companyid")
        q_toco = flt.get("tocompanyid")
        q_fromloc = flt.get("fromlocationid")
        q_toloc = flt.get("tolocationid")
        q_status = flt.get("status")
        d_from = _parse_date_safe(flt.get("fromdate"))
        d_to = _parse_date_safe(flt.get("todate"))
        recs = (
            db.query(QuantoRecord)
            .filter(QuantoRecord.service.in_(["OutwardService", "BundlesService"]))
            .order_by(QuantoRecord.id.desc())
            .all()
        )
        out_list: list[dict[str, Any]] = []
        for r in recs:
            d = json.loads(r.payload_json or "{}")
            d["id"] = r.id
            d.setdefault("items", [])
            if q_code and q_code not in str(d.get("code") or "").lower():
                continue
            if q_fromco not in (None, "", 0, "0") and str(d.get("companyid")) != str(q_fromco):
                continue
            if q_toco not in (None, "", 0, "0") and str(d.get("tocompanyid")) != str(q_toco):
                continue
            if q_fromloc not in (None, "", 0, "0") and str(d.get("fromlocationid")) != str(q_fromloc):
                continue
            if q_toloc not in (None, "", 0, "0") and str(d.get("tolocationid")) != str(q_toloc):
                continue
            if q_status not in (None, "", -1, "-1") and str(d.get("status")) != str(q_status):
                continue
            p_dt = _parse_date_safe(d.get("packedon") or d.get("outwarddate"))
            if d_from and (not p_dt or p_dt < d_from):
                continue
            if d_to and (not p_dt or p_dt > d_to):
                continue
            out_list.append(d)
        return out_list

    if svc.lower() == "billservice" and act == "savetouchbill":
        item_obj = payload.get("Item") or payload
        raw_items = item_obj.get("Billitems") or item_obj.get("billItems") or []
        line_inputs: list[InvoiceItemCreate] = []
        for row in raw_items:
            pid = int(row.get("productid") or row.get("productId") or row.get("id") or 0)
            qty = max(1, int(round(float(row.get("qty") or 1))))
            if pid > 0:
                line_inputs.append(InvoiceItemCreate(product_id=pid, quantity=qty))
        if not line_inputs:
            return {"id": 0, "errormessage": "No valid bill items to save.", "Bills": []}
        pay_mode_raw = str(item_obj.get("paymentmode") or "cash").lower()
        pay_mode = pay_mode_raw if pay_mode_raw in ("cash", "card", "upi", "credit") else "cash"
        cust_id = item_obj.get("customerid") or None
        if not cust_id and item_obj.get("phoneno"):
            cust = db.query(Customer).filter(Customer.phone == str(item_obj.get("phoneno")).strip()).first()
            if cust:
                cust_id = cust.id
        inv = build_invoice(
            db,
            InvoiceCreate(
                customer_id=int(cust_id) if cust_id else None,
                items=line_inputs,
                discount=float(item_obj.get("discount") or 0),
                payment_mode=pay_mode,
            ),
            actor="touchsales",
        )
        return {
            "id": inv.id,
            "Bills": [
                {
                    "id": inv.id,
                    "billid": inv.id,
                    "billno": inv.bill_no,
                    "total": round(float(inv.total or 0), 2),
                    "receivable": round(float(inv.total or 0), 2),
                }
            ],
        }

    if svc.lower() == "storetransactionservice" and act == "searchoutofstock":
        rec = (
            db.query(QuantoRecord)
            .filter(QuantoRecord.service == "OutOfStockService")
            .order_by(QuantoRecord.id.desc())
            .first()
        )
        if rec:
            data = json.loads(rec.payload_json or "{}")
            return {"id": rec.id, "OutOfStocks": data.get("OutOfStocks") or []}
        return {"id": 0, "OutOfStocks": []}

    if svc.lower() == "storetransactionservice" and act == "saveoutofstock":
        item_obj = payload.get("Item") or payload
        ids = [int(x) for x in (item_obj.get("OutOfStocks") or []) if x is not None]
        rec = (
            db.query(QuantoRecord)
            .filter(QuantoRecord.service == "OutOfStockService")
            .order_by(QuantoRecord.id.desc())
            .first()
        )
        body = {"type": "OutOfStock", "OutOfStocks": ids, "actiondate": _now_str()}
        if rec:
            rec.payload_json = json.dumps(body)
            rec.updated_at = datetime.now(timezone.utc)
        else:
            rec = QuantoRecord(service="OutOfStockService", doc_no="OOS-1", status="Active", payload_json=json.dumps(body))
            db.add(rec)
        db.commit()
        db.refresh(rec)
        return {"success": True, "id": rec.id, "OutOfStocks": ids}

    if svc.lower() == "supplierpaymentservice":
        return handle_supplier_payment_action(act, payload, db)

    if svc.lower() == "transportpaymentservice":
        return handle_transport_payment_action(act, payload, db, STATIC_REF_LISTS["TRANSPORT"])

    if svc.lower() == "customerinvoiceservice" and act == "search":
        return handle_customer_invoice_search(payload, db)

    if svc.lower() == "customerpaymentservice":
        return handle_customer_payment_action(act, payload, db)

    if svc.lower() == "voucherservice":
        return handle_voucher_action(act, payload, db)

    if svc.lower() == "ledgerservice":
        return handle_ledger_action(act, payload, db)

    if svc.lower() == "bankchequetransactionservice":
        return handle_cheque_box_action(act, payload, db)

    if svc.lower() == "tallyservice":
        return handle_tally_action(act, payload, db, STATIC_REF_LISTS)

    if svc.lower() == "companyservice":
        return handle_company_action(act, payload, db)

    if svc.lower() == "openingbalancesservice":
        return handle_opening_balances_action(act, payload, db)

    if svc.lower() in (
        "billhistoryservice",
        "tailoringorderservice",
        "tailoringitemsservice",
        "splitbarcodehistoryservice",
        "packbarcodeservice",
        "salablegoodsservice",
        "warehousereportservice",
        "pricechangeservice",
        "stockmarkerservice",
        "fullstocksyncservice",
        "promotionsservice",
        "productrequestformservice",
        "productrequestformitemsservice",
        "purchaseorderitemsservice",
        "productdesignservice",
        "supplierproductgroupsservice",
        "suppliertradeagreementservice",
        "customerwalkinsservice",
        "stockdumpingservice",
        "dailypriceservice",
    ):
        return handle_store_action(svc, act, payload, db, STATIC_REF_LISTS)

    if svc.lower() == "lrinvoiceservice" and act in ("searchbarcode", "convertitemlist", "swapbarcode", "bulksplit"):
        return handle_store_action(svc, act, payload, db, STATIC_REF_LISTS)

    if svc.lower() == "storetransactionservice" and act not in ("searchoutofstock", "saveoutofstock"):
        return handle_store_action(svc, act, payload, db, STATIC_REF_LISTS)

    if svc.lower() in (
        "analyserservice",
        "reorderrulesservice",
        "purchasebudgetservice",
    ) or (svc.lower() == "referencelistservice" and act == "savedirect"):
        anal_res = handle_analytical_action(svc, act, payload, db, STATIC_REF_LISTS)
        if anal_res is not None:
            return anal_res

    if svc.lower() == "referencelistservice" and act != "manageattribute":
        if act == "delete":
            anal_res = handle_analytical_action(svc, act, payload, db, STATIC_REF_LISTS)
            if isinstance(anal_res, dict) and anal_res.get("deleted") is True:
                return anal_res
        ref_res = handle_referencelist_action(act, payload, db, STATIC_REF_LISTS)
        if ref_res is not None:
            return ref_res

    if svc.lower() in ("userservice", "usersservice", "usersessionservice"):
        usr_res = handle_users_service_action(svc, act, payload, db, STATIC_REF_LISTS)
        if usr_res is not None:
            return usr_res

    if svc.lower() == "systemcommandservice":
        assert_system_command_authorized(authorization, db)
        sys_res = handle_system_command_service(act, payload, db)
        if sys_res is not None:
            return sys_res

    if svc.lower() == "salesofferreturnservice":
        if act in ("search", "getall", "list"):
            filt = dict(payload.get("Item") or payload.get("item") or payload.get("Condition") or payload)
            q_bill = str(filt.get("billno") or filt.get("entryno") or filt.get("search") or filt.get("keyword") or "").strip().lower()
            q_cust = str(filt.get("customername") or filt.get("customer") or filt.get("phoneno") or "").strip().lower()
            q_bc = str(filt.get("barcode") or "").strip().lower()
            q_prod = str(filt.get("product") or filt.get("productname") or "").strip().lower()
            q_from = str(filt.get("fromdate") or filt.get("billdate") or "").strip()[:10]
            q_to = str(filt.get("todate") or "").strip()[:10]

            recs = (
                db.query(QuantoRecord)
                .filter(QuantoRecord.service == "SalesofferreturnService")
                .order_by(QuantoRecord.id.desc())
                .all()
            )
            results: List[Dict[str, Any]] = []
            for r in recs:
                try:
                    d = json.loads(r.payload_json or "{}")
                except Exception:
                    continue
                d["id"] = r.id
                ret_no = str(d.get("billno") or d.get("entryno") or f"SR-{r.id}").strip()
                ret_date = str(d.get("returndate") or d.get("billdate") or (r.created_at.isoformat() if r.created_at else "")).strip()[:10]
                cust_txt = f"{d.get('customername') or ''} {d.get('particulars') or ''} {d.get('phoneno') or ''}".lower()
                items_list = d.get("Billitems") or []

                if q_bill and q_bill not in ret_no.lower() and q_bill not in str(d.get("entryno") or "").lower():
                    continue
                if q_cust and q_cust not in cust_txt:
                    continue
                if q_from and ret_date and ret_date < q_from:
                    continue
                if q_to and ret_date and ret_date > q_to:
                    continue
                if q_bc and not any(q_bc in str(li.get("barcode") or "").lower() for li in items_list):
                    continue
                if q_prod and not any(q_prod in str(li.get("product") or li.get("productname") or "").lower() for li in items_list):
                    continue

                if not d.get("billno"):
                    d["billno"] = ret_no
                if not d.get("entryno"):
                    d["entryno"] = ret_no
                if not d.get("returndate") and ret_date:
                    d["returndate"] = ret_date
                if d.get("amount") in (None, "") and d.get("total") not in (None, ""):
                    d["amount"] = d["total"]
                if not d.get("status"):
                    d["status"] = "Returned"
                results.append(d)
            return results

        if act in ("get", "getbyid", "edit"):
            rec_id = payload.get("id") or (payload.get("Item") or {}).get("id")
            if rec_id not in (None, "", 0, "0"):
                r = (
                    db.query(QuantoRecord)
                    .filter(QuantoRecord.service == "SalesofferreturnService", QuantoRecord.id == int(rec_id))
                    .first()
                )
                if r:
                    d = json.loads(r.payload_json or "{}")
                    d["id"] = r.id
                    return d
            raise HTTPException(status_code=404, detail="Return bill not found")

        if act == "save":
            item_in = dict(payload.get("Item") or payload.get("item") or payload)
            rec_id = item_in.get("id")
            existing_rec = None
            if rec_id not in (None, "", 0, "0"):
                existing_rec = (
                    db.query(QuantoRecord)
                    .filter(QuantoRecord.service == "SalesofferreturnService", QuantoRecord.id == int(rec_id))
                    .first()
                )
            today_iso = date.today().isoformat()
            if not item_in.get("billno") and not item_in.get("entryno"):
                cnt = db.query(QuantoRecord).filter(QuantoRecord.service == "SalesofferreturnService").count()
                gen_no = f"SR-2627-{cnt + 1:04d}"
                item_in["entryno"] = gen_no
                item_in["billno"] = gen_no
            else:
                ret_no_norm = str(item_in.get("billno") or item_in.get("entryno")).strip()
                item_in.setdefault("billno", ret_no_norm)
                item_in.setdefault("entryno", ret_no_norm)
            item_in.setdefault("returndate", str(item_in.get("billdate") or today_iso)[:10])
            tot_val = float(item_in.get("total") or item_in.get("netamount") or item_in.get("amount") or 0)
            item_in["amount"] = round(tot_val, 2)
            item_in.setdefault("total", round(tot_val, 2))
            item_in.setdefault("status", "Returned")
            item_in.setdefault("particulars", str(item_in.get("customername") or "Sales Return").strip() or "Sales Return")

            if existing_rec:
                existing_rec.payload_json = json.dumps(item_in)
                existing_rec.updated_at = datetime.now(timezone.utc)
                target_rec = existing_rec
            else:
                target_rec = QuantoRecord(
                    service="SalesofferreturnService",
                    payload_json=json.dumps(item_in),
                )
                db.add(target_rec)
            db.flush()
            item_in["id"] = target_rec.id
            target_rec.payload_json = json.dumps(item_in)

            # Idempotently restock returned Billitems (prevent duplicate stock updates)
            ret_ref = str(item_in.get("billno") or item_in.get("entryno") or f"SR-{target_rec.id}").strip()
            for li in item_in.get("Billitems") or []:
                pid_raw = li.get("productId") or li.get("productid")
                if pid_raw in (None, "", 0, "0"):
                    continue
                try:
                    qty_int = int(round(float(li.get("qty") or 0)))
                except Exception:
                    qty_int = 0
                if qty_int <= 0:
                    continue
                prod = db.get(Product, int(float(pid_raw)))
                if not prod:
                    continue
                bc = str(li.get("barcode") or prod.barcode or "").strip()
                mv_ref = f"{ret_ref}:{bc}" if bc else ret_ref
                already = (
                    db.query(StockMovement.id)
                    .filter(
                        StockMovement.reason == "sales_return",
                        StockMovement.product_id == prod.id,
                        StockMovement.reference == mv_ref,
                    )
                    .first()
                )
                if not already:
                    prod.stock_qty = int(prod.stock_qty or 0) + qty_int
                    db.add(
                        StockMovement(
                            product_id=prod.id,
                            change_qty=qty_int,
                            reason="sales_return",
                            reference=mv_ref,
                        )
                    )
            db.commit()
            db.refresh(target_rec)
            return {"success": True, "id": target_rec.id, "Item": item_in}

    if svc.lower() == "autonumberservice":
        auto_res = handle_autonumber_action(act, payload, db, STATIC_REF_LISTS["LOCATION"])
        if auto_res is not None:
            return auto_res

    if svc.lower() == "configurationservice" and act == "search":
        return [{
            "appsettings": {
                "system_loansettlement": False,
                "system_swippingmachine": False,
                "system_salecollectcarddata": False,
                "int_finance": False,
            }
        }]

    if svc.lower() == "gst_inboxservice":
        item_g = dict(payload.get("Item") or payload.get("item") or payload or {})
        if act == "search":
            recs = (
                db.query(QuantoRecord)
                .filter(QuantoRecord.service.ilike("Gst_InboxService"))
                .order_by(QuantoRecord.id.desc())
                .all()
            )
            q_comp = str(item_g.get("companyid") or "").strip()
            q_type = str(item_g.get("returntype") or item_g.get("type") or "").strip().lower()
            out_g = []
            for r in recs:
                try:
                    d = json.loads(r.payload_json or "{}")
                except Exception:
                    continue
                d["id"] = int(r.id)
                if q_comp and q_comp not in ("0", "") and str(d.get("companyid") or "") != q_comp:
                    continue
                if q_type and q_type not in str(d.get("returntype") or d.get("type") or "").lower():
                    continue
                out_g.append(d)
            return out_g
        if act in ("save", "savegstconfiguration", "sync", "update"):
            cid_raw = item_g.get("companyid")
            cid_int = int(cid_raw) if cid_raw not in (None, "", 0, "0") else None
            raw_gst = item_g.get("gstno") or item_g.get("tinanddate") or item_g.get("gstin")
            validated_gst = validate_gstin_or_raise(
                raw_gst,
                db,
                required=True,
                check_portal_match=True,
                company_id=cid_int,
            )
            item_g["gstno"] = validated_gst
            item_g["tinanddate"] = validated_gst
            item_g["user_created"] = True
            gid = int(item_g.get("id") or 0)
            grec = None
            if gid > 0:
                grec = db.query(QuantoRecord).filter(
                    QuantoRecord.id == gid,
                    QuantoRecord.service.ilike("Gst_InboxService"),
                ).first()
            if grec:
                old_g = json.loads(grec.payload_json or "{}")
                merged_g = {**old_g, **item_g}
                grec.doc_no = validated_gst
                grec.payload_json = json.dumps(merged_g)
                grec.updated_at = datetime.now(timezone.utc)
            else:
                grec = QuantoRecord(
                    service="Gst_InboxService",
                    doc_no=validated_gst,
                    status="Active",
                    payload_json=json.dumps(item_g),
                )
                db.add(grec)
                merged_g = item_g
            db.commit()
            db.refresh(grec)
            merged_g["id"] = int(grec.id)
            return {"success": True, "Item": merged_g, "id": int(grec.id)}
        return []

    if svc.lower() == "customerservice" and act in ("save", "update"):
        item_c = dict(payload.get("Item") or payload.get("item") or payload)
        name_c = str(item_c.get("name") or "").strip()
        if not name_c:
            raise HTTPException(status_code=400, detail="Customer Name is required")
        raw_gst_c = item_c.get("gstno") or item_c.get("tinanddate") or item_c.get("gstin") or ""
        validated_gst_c = validate_gstin_or_raise(raw_gst_c, db, required=False)

        cid_c = int(item_c.get("id") or 0)
        cust_obj = db.query(Customer).filter(Customer.id == cid_c).first() if cid_c > 0 else None
        prof_rec = (
            db.query(QuantoRecord)
            .filter(QuantoRecord.service == "CustomerProfile", QuantoRecord.doc_no == str(cust_obj.id))
            .first()
            if cust_obj
            else None
        )
        old_prof = {}
        if prof_rec:
            try:
                old_prof = json.loads(prof_rec.payload_json or "{}")
            except Exception:
                old_prof = {}

        merged_c = {**old_prof, **item_c}
        city_val = str(merged_c.get("area") or merged_c.get("city") or (cust_obj.city if cust_obj else "Madurai"))
        phone_val = str(merged_c.get("mobileno") or merged_c.get("phone") or merged_c.get("contactno") or (cust_obj.phone if cust_obj else ""))
        email_val = str(merged_c.get("emailid") or merged_c.get("email") or (cust_obj.email if cust_obj else ""))
        cust_type = str(merged_c.get("type") or (cust_obj.customer_type if cust_obj else "Retail"))
        credit_lim = float(merged_c.get("creditlimit") or (cust_obj.credit_limit if cust_obj else 0.0) or 0.0)

        if cust_obj:
            cust_obj.name = name_c
            cust_obj.phone = phone_val
            cust_obj.email = email_val
            cust_obj.city = city_val
            cust_obj.gstin = validated_gst_c
            cust_obj.customer_type = cust_type
            cust_obj.credit_limit = credit_lim
            action_c = "update"
        else:
            existing_cnt = db.query(Customer).count()
            code_c = str(merged_c.get("code") or "").strip().upper() or f"CUST-{existing_cnt + 1:04d}"
            cust_obj = Customer(
                code=code_c,
                customer_type=cust_type,
                name=name_c,
                phone=phone_val,
                email=email_val,
                city=city_val,
                gstin=validated_gst_c,
                credit_limit=credit_lim,
            )
            db.add(cust_obj)
            db.flush()
            action_c = "create"

        merged_c["id"] = int(cust_obj.id)
        merged_c["code"] = cust_obj.code
        merged_c["name"] = cust_obj.name
        merged_c["mobileno"] = cust_obj.phone
        merged_c["emailid"] = cust_obj.email
        merged_c["area"] = cust_obj.city
        merged_c["city"] = cust_obj.city
        merged_c["gstno"] = validated_gst_c
        merged_c["tinanddate"] = validated_gst_c
        merged_c["type"] = cust_obj.customer_type
        merged_c["creditlimit"] = cust_obj.credit_limit
        merged_c["user_created"] = True

        if prof_rec:
            prof_rec.payload_json = json.dumps(merged_c)
            prof_rec.updated_at = datetime.now(timezone.utc)
        else:
            db.add(
                QuantoRecord(
                    service="CustomerProfile",
                    doc_no=str(cust_obj.id),
                    status="Active",
                    payload_json=json.dumps(merged_c),
                )
            )
        db.add(
            AuditLog(
                entity="customer",
                entity_id=str(cust_obj.id),
                action=action_c,
                actor="admin@svs",
                detail=f"{cust_obj.code} {cust_obj.name} gst={validated_gst_c}",
            )
        )
        db.commit()
        db.refresh(cust_obj)
        return merged_c

    if svc.lower() == "customerservice" and act == "delete":
        cid_d = int((payload.get("Item") or payload).get("id") or payload.get("id") or 0)
        if cid_d > 0:
            has_inv = db.query(Invoice).filter(Invoice.customer_id == cid_d).first()
            if has_inv:
                raise HTTPException(status_code=400, detail="Cannot delete customer with existing invoices")
            c_obj = db.query(Customer).filter(Customer.id == cid_d).first()
            if c_obj:
                db.query(QuantoRecord).filter(
                    QuantoRecord.service == "CustomerProfile",
                    QuantoRecord.doc_no == str(cid_d),
                ).delete(synchronize_session=False)
                db.delete(c_obj)
                db.commit()
                return {"success": True}
        return {"success": False}

    if svc.lower() == "customerservice" and act == "preparelist":
        cid_p = int((payload.get("Item") or payload).get("id") or payload.get("id") or 0)
        c_obj = db.query(Customer).filter(Customer.id == cid_p).first()
        if not c_obj:
            return None
        prof_rec = (
            db.query(QuantoRecord)
            .filter(QuantoRecord.service == "CustomerProfile", QuantoRecord.doc_no == str(c_obj.id))
            .first()
        )
        prof_data = json.loads(prof_rec.payload_json or "{}") if prof_rec else {}
        return {
            **prof_data,
            "id": c_obj.id,
            "code": c_obj.code,
            "type": c_obj.customer_type,
            "name": c_obj.name,
            "mobileno": c_obj.phone,
            "emailid": c_obj.email,
            "area": c_obj.city,
            "city": c_obj.city,
            "gstno": c_obj.gstin,
            "tinanddate": c_obj.gstin,
            "loyalty": c_obj.loyalty_points,
            "creditlimit": c_obj.credit_limit,
            "creditbalance": c_obj.credit_balance,
        }

    if svc.lower() == "billinboxservice":
        if act == "search":
            flt = payload.get("Item") or payload
            q_status = flt.get("status")
            q_billno = str(flt.get("billno") or "").strip().lower()
            q_handover = flt.get("handedtoid")
            d_from = _parse_date_safe(flt.get("addedfrom"))
            d_to = _parse_date_safe(flt.get("addedto"))
            recs = (
                db.query(QuantoRecord)
                .filter(QuantoRecord.service == "BillinboxService")
                .order_by(QuantoRecord.id.desc())
                .all()
            )
            out_rows: list[dict[str, Any]] = []
            for r in recs:
                d = json.loads(r.payload_json or "{}")
                d["id"] = r.id
                if q_status not in (None, "", -1, "-1") and str(d.get("status")) != str(q_status):
                    continue
                if q_billno and q_billno not in str(d.get("billno") or "").lower():
                    continue
                if q_handover not in (None, "", 0, "0") and str(d.get("handedtoid") or "") != str(q_handover):
                    continue
                b_dt = _parse_date_safe(d.get("billdate"))
                if d_from and b_dt and b_dt < d_from:
                    continue
                if d_to and b_dt and b_dt > d_to:
                    continue
                out_rows.append(d)
            return out_rows
        if act in ("save", "publish"):
            item_obj = dict(payload.get("Item") or payload)
            bno = str(item_obj.get("billno") or "").strip()
            inv = db.query(Invoice).filter(Invoice.bill_no == bno).first() if bno else None
            if inv and not item_obj.get("billid"):
                cust = db.get(Customer, inv.customer_id) if inv.customer_id else None
                item_obj.setdefault("billid", inv.id)
                item_obj.setdefault("billdate", inv.created_at.strftime("%Y-%m-%d"))
                item_obj.setdefault("billvalue", round(float(inv.total or 0), 2))
                item_obj.setdefault("billqty", sum(int(li.quantity or 0) for li in (inv.items or [])))
                item_obj.setdefault("customername", cust.name if cust else "Walk-in / B2B Party")
                item_obj.setdefault("billlocationid", 1)
                item_obj.setdefault("status", 0)
                item_obj.setdefault("noofbundles", 0)
                item_obj.setdefault("noofpieces", item_obj.get("billqty") or 0)
                item_obj.setdefault("lrno", "")
            rec_id = item_obj.get("id")
            if rec_id and isinstance(rec_id, int) and rec_id > 0:
                rec = db.query(QuantoRecord).filter(QuantoRecord.id == rec_id).first()
                if rec:
                    rec.payload_json = json.dumps(item_obj)
                    rec.status = str(item_obj.get("status") or 0)
                    rec.updated_at = datetime.now(timezone.utc)
                    db.commit()
                    db.refresh(rec)
                    item_obj["id"] = rec.id
                    return item_obj
            rec = QuantoRecord(
                service="BillinboxService",
                doc_no=bno or f"B2B-{int(datetime.now(timezone.utc).timestamp()) % 100000}",
                status=str(item_obj.get("status") or 0),
                payload_json=json.dumps(item_obj),
            )
            db.add(rec)
            db.commit()
            db.refresh(rec)
            item_obj["id"] = rec.id
            return item_obj
        if act == "updatestatus":
            items_in = payload.get("Items") or []
            for row in items_in:
                rid = row.get("id")
                if not rid:
                    continue
                rec = db.query(QuantoRecord).filter(QuantoRecord.id == int(rid)).first()
                if rec:
                    d = json.loads(rec.payload_json or "{}")
                    d["status"] = row.get("status", d.get("status", 0))
                    rec.status = str(d["status"])
                    rec.payload_json = json.dumps(d)
                    rec.updated_at = datetime.now(timezone.utc)
            db.commit()
            return {"success": True}
        if act == "savehandover":
            items_in = payload.get("Items") or []
            for row in items_in:
                rid = row.get("id")
                if not rid:
                    continue
                rec = db.query(QuantoRecord).filter(QuantoRecord.id == int(rid)).first()
                if rec:
                    d = json.loads(rec.payload_json or "{}")
                    d["handedtoid"] = row.get("handedtoid")
                    d["handedoveron"] = row.get("handedoveron") or _now_str()
                    d["status"] = 10
                    rec.status = "10"
                    rec.payload_json = json.dumps(d)
                    rec.updated_at = datetime.now(timezone.utc)
            db.commit()
            return {"success": True, "Items": items_in}

    if act in ("search", "searchmaster", "list", "searchbarcode"):
        if svc.lower() in ("productservice", "productsservice"):
            flt_p = payload.get("Item") or payload.get("item") or payload or {}
            q_code = str(flt_p.get("code") or "").strip().lower()
            q_name = str(flt_p.get("name") or "").strip().lower()
            q_inact = bool(flt_p.get("inactive"))
            q_daily = bool(flt_p.get("isdailyprice"))

            def _opt_int_filter(val: Any) -> int | None:
                if val in (None, "", "null", "undefined"):
                    return None
                try:
                    return int(float(val))
                except Exception:
                    return None

            q_salestaxid = _opt_int_filter(flt_p.get("salestaxid"))
            q_salescounterid = _opt_int_filter(flt_p.get("salescounterid"))
            q_sellingmode = _opt_int_filter(flt_p.get("sellingmode"))
            q_barcodemode = _opt_int_filter(flt_p.get("barcodemode"))
            q_producttype = _opt_int_filter(flt_p.get("producttype"))

            rows = db.query(Product).order_by(Product.id.desc()).all()
            prof_rows = db.query(QuantoRecord).filter(QuantoRecord.service == "ProductProfile").all()
            prof_by_pid: dict[str, dict[str, Any]] = {}
            for pr in prof_rows:
                try:
                    prof_by_pid[str(pr.doc_no)] = json.loads(pr.payload_json or "{}")
                except Exception:
                    pass
            def_comp_rec = db.query(QuantoRecord).filter(QuantoRecord.service == "CompanyService").order_by(QuantoRecord.id.asc()).first()
            def_comp_id = int(def_comp_rec.id) if def_comp_rec else None
            tax_map = {5.0: 1, 12.0: 2, 18.0: 3, 0.0: 4}
            out_p = []
            for r in rows:
                pd = prof_by_pid.get(str(r.id), {})
                if not pd.get("prodcompanyid") and def_comp_id is not None:
                    pd = {**pd, "prodcompanyid": def_comp_id}
                is_active = pd.get("isactive", True)
                if q_inact and is_active:
                    continue
                if q_code and q_code not in (r.code or "").lower():
                    continue
                if q_name and q_name not in (r.name or "").lower():
                    continue
                salestax_val = pd.get("salestaxid") or tax_map.get(float(r.gst_rate or 5.0), 1)
                purchasetax_val = pd.get("purchasetaxid") or tax_map.get(float(r.gst_rate or 5.0), 1)
                barcodemode_val = pd.get("barcodemode") if pd.get("barcodemode") is not None else 0
                sellingmode_val = pd.get("sellingmode") if pd.get("sellingmode") is not None else 1
                producttype_val = pd.get("producttype") if pd.get("producttype") is not None else 0
                salescounter_val = pd.get("salescounterid")
                isdaily_val = bool(pd.get("isdailyprice", False))

                if q_salestaxid is not None and q_salestaxid > 0 and int(salestax_val or 0) != q_salestaxid:
                    continue
                if q_salescounterid is not None and q_salescounterid > 0 and int(salescounter_val or 0) != q_salescounterid:
                    continue
                if q_sellingmode is not None and q_sellingmode > 0 and int(sellingmode_val or 0) != q_sellingmode:
                    continue
                if q_barcodemode is not None and int(barcodemode_val) != q_barcodemode:
                    continue
                if q_producttype is not None and int(producttype_val) != q_producttype:
                    continue
                if q_daily and not isdaily_val:
                    continue

                out_p.append({
                    **pd,
                    "id": r.id,
                    "code": r.code,
                    "barcode": r.barcode,
                    "name": r.name,
                    "productname": r.name,
                    "category": r.category,
                    "brand": r.brand,
                    "hsncode": r.hsn_code,
                    "gst_rate": r.gst_rate,
                    "salestaxid": salestax_val,
                    "purchasetaxid": purchasetax_val,
                    "barcodemode": barcodemode_val,
                    "sellingmode": sellingmode_val,
                    "producttype": producttype_val,
                    "basebuyingprice": r.cost_price,
                    "sellingprice": r.selling_price,
                    "mrp": r.mrp,
                    "stockqty": r.stock_qty,
                    "qty": r.stock_qty,
                    "isdailyprice": isdaily_val,
                    "isactive": is_active,
                })
            return out_p
        if svc.lower() == "customerservice":
            flt_c = payload.get("Item") or payload.get("item") or payload
            q_name = str(flt_c.get("name") or "").strip().lower()
            q_area = str(flt_c.get("area") or "").strip().lower()
            q_mob = str(flt_c.get("mobileno") or "").strip().lower()
            rows = db.query(Customer).order_by(Customer.id.desc()).all()
            prof_rows = db.query(QuantoRecord).filter(QuantoRecord.service == "CustomerProfile").all()
            prof_by_cid: dict[str, dict[str, Any]] = {}
            for pr in prof_rows:
                try:
                    prof_by_cid[str(pr.doc_no)] = json.loads(pr.payload_json or "{}")
                except Exception:
                    pass
            out_c = []
            for r in rows:
                if q_name and q_name not in (r.name or "").lower():
                    continue
                if q_area and q_area not in (r.city or "").lower():
                    continue
                if q_mob and q_mob not in (r.phone or "").lower():
                    continue
                pdata = prof_by_cid.get(str(r.id), {})
                out_c.append({
                    **pdata,
                    "id": r.id,
                    "code": r.code,
                    "type": r.customer_type,
                    "name": r.name,
                    "mobileno": r.phone,
                    "emailid": r.email or pdata.get("emailid", ""),
                    "area": r.city,
                    "city": r.city,
                    "gstno": r.gstin,
                    "tinanddate": r.gstin,
                    "loyalty": r.loyalty_points,
                    "creditlimit": r.credit_limit,
                    "creditbalance": r.credit_balance,
                })
            return out_c
        if svc.lower() in ("billservice", "salesofferservice", "salesservice"):
            flt = payload.get("Item") or payload
            q_billno = str(flt.get("billno") or "").strip().lower()
            q = db.query(Invoice)
            if q_billno:
                q = q.filter(Invoice.bill_no.ilike(f"%{q_billno}%"))
            rows = q.order_by(Invoice.id.desc()).limit(50).all()
            return [
                {
                    "id": r.id,
                    "billno": r.bill_no,
                    "billdate": r.created_at.strftime("%d-%m-%Y"),
                    "total": r.total,
                    "amount": r.total,
                    "tax": r.gst_amount,
                    "paymentmode": r.payment_mode,
                    "amountpaid": r.amount_paid,
                }
                for r in rows
            ]
        if svc.lower() == "purchaseorderservice":
            rows = db.query(PurchaseOrder).order_by(PurchaseOrder.id.desc()).all()
            return [
                {
                    "id": r.id,
                    "pono": r.po_no,
                    "podate": r.created_at.strftime("%d-%m-%Y"),
                    "supplierid": r.supplier_id,
                    "total": r.total_amount,
                    "status": r.status,
                }
                for r in rows
            ]

        if svc.lower() in ("lrissueservice", "issuelrservice"):
            recs = (
                db.query(QuantoRecord)
                .filter(QuantoRecord.service.in_(["LrissueService", "IssuelrService"]))
                .order_by(QuantoRecord.id.desc())
                .all()
            )
        else:
            recs = (
                db.query(QuantoRecord)
                .filter(QuantoRecord.service.ilike(svc))
                .order_by(QuantoRecord.id.desc())
                .all()
            )
        out = []
        filter_item = payload.get("Item") or payload
        if svc.lower() == "inboxservice":
            lr_all = db.query(QuantoRecord).filter(QuantoRecord.service == "LrentryService").order_by(QuantoRecord.id.desc()).all()
            for lr_r in lr_all:
                lr_d = _safe_json(lr_r.payload_json)
                linked_i = _find_linked_invoice(db, lr_r.id, lr_entry_no=str(lr_d.get("lrentryno") or lr_r.doc_no or ""))
                sync_lr_record_workflow_meta(db, lr_r, linked_i)
                _sync_inbox_from_lr_and_invoice(db, lr_rec=lr_r, inv_rec=linked_i)
            recs = db.query(QuantoRecord).filter(QuantoRecord.service == "InboxService").order_by(QuantoRecord.id.desc()).all()
        for r in recs:
            data = json.loads(r.payload_json or "{}")
            data["id"] = r.id
            if "doc_no" not in data and r.doc_no:
                data["doc_no"] = r.doc_no
            if svc.lower() == "inboxservice":
                src_svc = str(data.get("source_service") or "").lower()
                if src_svc == "lrentryservice" or data.get("typeid") == 1:
                    lr_lookup_id = data.get("lrid") or data.get("referenceid") or data.get("source_record_id")
                    lr_r = (
                        db.query(QuantoRecord).filter(QuantoRecord.service == "LrentryService", QuantoRecord.id == int(lr_lookup_id)).first()
                        if lr_lookup_id
                        else None
                    )
                    if not lr_r and (data.get("lrentryno") or r.doc_no):
                        lr_key = str(data.get("lrentryno") or r.doc_no)
                        lr_r = db.query(QuantoRecord).filter(QuantoRecord.service == "LrentryService", QuantoRecord.doc_no == lr_key).first()
                    if lr_r:
                        lr_d = _safe_json(lr_r.payload_json)
                        linked_i = _find_linked_invoice(db, lr_r.id, lr_entry_no=str(lr_d.get("lrentryno") or lr_r.doc_no or ""))
                        data = {**_merge_lr_and_invoice_for_inbox(db, lr_rec=lr_r, inv_rec=linked_i, existing_inbox_data=data), "id": r.id}
                tid = filter_item.get("typeid")
                if tid not in (None, "", 0, "0") and str(data.get("typeid")) != str(tid):
                    continue
                sid = filter_item.get("supplierid")
                if sid not in (None, "", 0, "0") and str(data.get("supplierid")) != str(sid):
                    continue
                stid = filter_item.get("statusid")
                if stid not in (None, "") and str(data.get("statusid")) != str(stid):
                    continue
                d_from = _parse_date_safe(filter_item.get("addedfrom"))
                d_to = _parse_date_safe(filter_item.get("addedto"))
                row_date = _parse_date_safe(data.get("addedon")) or _parse_date_safe(data.get("lrdate"))
                if d_from and (not row_date or row_date < d_from):
                    continue
                if d_to and (not row_date or row_date > d_to):
                    continue
            if svc.lower() == "courierservice":
                data = _normalize_courier_payload(data, db)
                data["id"] = r.id
                rcid = filter_item.get("receivingcompanyid")
                if rcid not in (None, "", 0, "0") and str(data.get("receivingcompanyid")) != str(rcid):
                    continue
                cid = filter_item.get("companyid")
                if cid not in (None, "", 0, "0") and str(data.get("companyid")) != str(cid):
                    continue
                ctype = filter_item.get("type")
                if ctype not in (None, "", 0, "0", -9, "-9") and str(data.get("type")) != str(ctype):
                    continue
                sid = filter_item.get("supplierid")
                if sid not in (None, "", 0, "0") and str(data.get("supplierid")) != str(sid):
                    continue
                aid = filter_item.get("agentid")
                if aid not in (None, "", 0, "0") and str(data.get("agentid")) != str(aid):
                    continue
                st = filter_item.get("status")
                if st not in (None, "", 0, "0"):
                    if str(data.get("status")) != str(st) and str(data.get("statusname", "")).lower() != str(st).lower():
                        continue
                ewb = str(filter_item.get("ewbno") or "").strip().lower()
                if ewb and ewb not in str(data.get("ewbno") or "").lower():
                    continue
                podn = str(filter_item.get("podnumber") or "").strip().lower()
                if podn and podn not in str(data.get("podnumber") or "").lower():
                    continue
                if filter_item.get("isbillcopy") is True and not data.get("isbillcopy"):
                    continue
                if filter_item.get("ishold") is True and not data.get("ishold"):
                    continue
                s_from = _parse_date_safe(filter_item.get("sentfromdate"))
                s_to = _parse_date_safe(filter_item.get("senttodate"))
                s_dt = _parse_date_safe(data.get("senton"))
                if s_from and (not s_dt or s_dt < s_from):
                    continue
                if s_to and (not s_dt or s_dt > s_to):
                    continue
                r_from = _parse_date_safe(filter_item.get("receivedfromdate"))
                r_to = _parse_date_safe(filter_item.get("receivedtodate"))
                r_dt = _parse_date_safe(data.get("receivedon"))
                if r_from and (not r_dt or r_dt < r_from):
                    continue
                if r_to and (not r_dt or r_dt > r_to):
                    continue
            if svc.lower() == "lrentryservice":
                f_id = filter_item.get("id")
                if f_id not in (None, "", 0, "0") and str(r.id) != str(f_id):
                    continue
                data = _normalize_lrentry_payload(data, db)
                data["id"] = r.id
                q_lr = str(filter_item.get("lrno") or "").strip().lower()
                if q_lr and q_lr not in str(data.get("lrno") or "").lower():
                    continue
                q_eno = str(filter_item.get("lrentryno") or "").strip().lower()
                if q_eno and q_eno not in str(data.get("lrentryno") or "").lower():
                    continue
                sid = filter_item.get("supplierid")
                if sid not in (None, "", 0, "0") and str(data.get("supplierid")) != str(sid):
                    continue
                mod = filter_item.get("modeofdelivery")
                if mod not in (None, "", 0, "0") and str(data.get("modeofdelivery")) != str(mod):
                    continue
                tid = filter_item.get("transportid")
                if tid not in (None, "", 0, "0") and str(data.get("transportid")) != str(tid):
                    continue
                flid = filter_item.get("fromlocationid")
                if flid not in (None, "", 0, "0") and str(data.get("fromlocationid")) != str(flid):
                    continue
                lr_from = _parse_date_safe(filter_item.get("fromdate"))
                lr_to = _parse_date_safe(filter_item.get("todate"))
                lr_dt = _parse_date_safe(data.get("lrdate"))
                if lr_from and (not lr_dt or lr_dt < lr_from):
                    continue
                if lr_to and (not lr_dt or lr_dt > lr_to):
                    continue
                en_from = _parse_date_safe(filter_item.get("entryfromdate"))
                en_to = _parse_date_safe(filter_item.get("entrytodate"))
                en_dt = _parse_date_safe(data.get("lrentrydate"))
                if en_from and (not en_dt or en_dt < en_from):
                    continue
                if en_to and (not en_dt or en_dt > en_to):
                    continue
            if svc.lower() == "lrinvoiceservice":
                f_id = filter_item.get("id")
                if f_id not in (None, "", 0, "0") and str(r.id) != str(f_id):
                    continue
                f_ids = filter_item.get("ids")
                if f_ids:
                    allowed_ids = {x.strip() for x in str(f_ids).split(",") if x.strip()}
                    if allowed_ids and str(r.id) not in allowed_ids:
                        continue
                f_lrid = filter_item.get("lrid")
                if f_lrid not in (None, "", 0, "0") and str(data.get("lrid") or "") != str(f_lrid):
                    continue
                cid = filter_item.get("companyid")
                if cid not in (None, "", 0, "0") and str(data.get("companyid")) != str(cid):
                    continue
                q_eno = str(filter_item.get("invoiceentryno") or "").strip().lower()
                if q_eno and q_eno not in str(data.get("invoiceentryno") or "").lower():
                    continue
                q_lr_e = str(filter_item.get("lrentryno") or "").strip().lower()
                if q_lr_e and q_lr_e not in str(data.get("lrentryno") or "").lower():
                    continue
                q_lr = str(filter_item.get("lrno") or "").strip().lower()
                if q_lr and q_lr not in str(data.get("lrno") or "").lower():
                    continue
                q_inv = str(filter_item.get("invoiceno") or "").strip().lower()
                if q_inv and q_inv not in str(data.get("invoiceno") or "").lower():
                    continue
                sid = filter_item.get("supplierid") or filter_item.get("suppliercompanyid")
                if sid not in (None, "", 0, "0") and str(data.get("suppliercompanyid") or data.get("supplierid")) != str(sid):
                    continue
                st_f = filter_item.get("statusid")
                if st_f not in (None, "", 0, "0") and str(data.get("statusid")) != str(st_f):
                    continue
                q_des = str(filter_item.get("designid") or "").strip().lower()
                if q_des:
                    items_list = data.get("Lrinvoiceitems") or []
                    if not any(q_des in str(li.get("designid") or "").lower() for li in items_list):
                        continue
                q_bc = str(filter_item.get("barcode") or "").strip().lower()
                if q_bc:
                    items_list = data.get("Lrinvoiceitems") or []
                    if not any(q_bc in str(li.get("barcode") or "").lower() for li in items_list):
                        continue
                i_from = _parse_date_safe(filter_item.get("fromdate"))
                i_to = _parse_date_safe(filter_item.get("todate"))
                i_dt = _parse_date_safe(data.get("invoicedate"))
                if i_from and (not i_dt or i_dt < i_from):
                    continue
                if i_to and (not i_dt or i_dt > i_to):
                    continue
                sup_id = data.get("suppliercompanyid") or data.get("supplierid")
                if sup_id not in (None, "", 0, "0"):
                    sup_obj = db.query(Supplier).filter(Supplier.id == int(sup_id)).first()
                    if sup_obj:
                        data.setdefault("suppliername", sup_obj.name)
                        data["suppliercompany"] = data.get("suppliercompany") or sup_obj.name
                        data["suppliercompanyname"] = data.get("suppliercompanyname") or sup_obj.name
                        data["suppliercityname"] = data.get("suppliercityname") or sup_obj.city or ""
                        data["suppliergstno"] = data.get("suppliergstno") or sup_obj.gstin or ""
                en_from = _parse_date_safe(filter_item.get("entryfromdate"))
                en_to = _parse_date_safe(filter_item.get("entrytodate"))
                en_dt = _parse_date_safe(data.get("entrydate"))
                if en_from and (not en_dt or en_dt < en_from):
                    continue
                if en_to and (not en_dt or en_dt > en_to):
                    continue
                data["suppliercompany"] = data.get("suppliercompany") or data.get("suppliercompanyname") or data.get("suppliername") or ""
                if not data.get("companyname"):
                    data["companyname"] = "SRI MURUGAN SILKS"
                data["lrentryno"] = data.get("lrentryno") or data.get("invoiceentryno") or ""
                data["noofbundels"] = data.get("noofbundels") if data.get("noofbundels") is not None else (data.get("noofbundle") or 0)
                data["taxamount"] = float(data.get("taxamount") or data.get("totaltax") or 0)
                data["discount"] = float(data.get("discount") or data.get("discountamount") or 0)
                data["baseamount"] = float(data.get("baseamount") or 0)
                data["totalamount"] = float(data.get("totalamount") or 0)
                inv_items = list(data.get("Lrinvoiceitems") or [])
                data["Lrinvoiceitems"] = inv_items
                data["Lrinvoicetaxitems"] = list(data.get("Lrinvoicetaxitems") or [])
                raw_hist = list(data.get("Items") or [])
                valid_hist = [
                    it for it in raw_hist
                    if isinstance(it, dict) and not (it.get("productid") and not it.get("invoiceno"))
                ]
                if not valid_hist and data.get("invoiceno"):
                    valid_hist = [{
                        "id": r.id,
                        "companyid": data.get("companyid") or 1,
                        "suppliercompanyid": data.get("suppliercompanyid") or data.get("supplierid") or 0,
                        "entrydate": data.get("entrydate") or "",
                        "invoicedate": data.get("invoicedate") or "",
                        "invoiceno": data.get("invoiceno") or "",
                        "noofpieces": data.get("noofpieces") or 0,
                        "noofbundle": data.get("noofbundle") or data.get("noofbundels") or 0,
                        "baseamount": float(data.get("baseamount") or 0),
                        "discount": float(data.get("discount") or 0),
                        "plessvalue": float(data.get("plessvalue") or 0),
                        "plessdiscount": float(data.get("plessdiscount") or 0),
                        "taxamount": float(data.get("taxamount") or 0),
                        "grossamount": float(data.get("grossamount") or 0),
                        "otheramount": float(data.get("otheramount") or 0),
                        "totalamount": float(data.get("totalamount") or 0),
                        "billvalue": float(data.get("billvalue") or data.get("totalamount") or 0),
                        "expensepercentage": float(data.get("expensepercentage") or 0),
                        "expenseperpiece": float(data.get("expenseperpiece") or 0),
                        "Lrinvoicetaxitems": list(data.get("Lrinvoicetaxitems") or []),
                    }]
                elif len(valid_hist) == 1 and isinstance(valid_hist[0], dict):
                    first_id = valid_hist[0].get("id")
                    if not first_id or (isinstance(first_id, (int, float)) and int(first_id) > 1_000_000_000):
                        valid_hist[0]["id"] = r.id
                data["Items"] = valid_hist
                gen_pcs = sum(int(float(li.get("sellableqty") or 0)) for li in inv_items if li.get("barcode"))
                tot_pcs = sum(int(float(li.get("buyingqty") or 0)) for li in inv_items) or int(float(data.get("noofpieces") or data.get("pieces") or 0))
                data["generatedpieces"] = gen_pcs
                data["noofpieces"] = tot_pcs
                data["PendingBarcodes"] = sum(1 for li in inv_items if not str(li.get("barcode") or "").strip())
                data["allowgenerte"] = True
                data["createduser"] = data.get("createduser") or "SVS Admin"
                data["createdon"] = data.get("createdon") or (r.created_at.strftime("%d-%m-%Y %H:%M") if r.created_at else "")
                data["modifieduser"] = data.get("modifieduser") or "SVS Admin"
                data["modifiedon"] = data.get("modifiedon") or (r.updated_at.strftime("%d-%m-%Y %H:%M") if r.updated_at else "")
            if svc.lower() in ("lrissueservice", "issuelrservice"):
                bo_f = filter_item.get("bookingofficeid")
                if bo_f not in (None, "", 0, "0") and str(data.get("bookingofficeid")) != str(bo_f):
                    continue
                q_iss = str(filter_item.get("issueno") or filter_item.get("issuenumber") or "").strip().lower()
                if q_iss and q_iss not in str(data.get("issueno") or "").lower():
                    continue
                fl_f = filter_item.get("fromlocationid")
                if fl_f not in (None, "", 0, "0") and str(data.get("fromlocationid")) != str(fl_f):
                    continue
                sid_f = filter_item.get("supplierid")
                if sid_f not in (None, "", 0, "0"):
                    items_l = data.get("lrissuelist") or []
                    if not any(str(li.get("supplierid")) == str(sid_f) for li in items_l):
                        continue
                is_from = _parse_date_safe(filter_item.get("fromdate"))
                is_to = _parse_date_safe(filter_item.get("todate"))
                is_dt = _parse_date_safe(data.get("issuedate"))
                if is_from and (not is_dt or is_dt < is_from):
                    continue
                if is_to and (not is_dt or is_dt > is_to):
                    continue
                data["lrissuelist"] = list(data.get("lrissuelist") or [])
            if svc.lower() == "lrinvoicereturnservice":
                cid_f = filter_item.get("companyid")
                if cid_f not in (None, "", 0, "0") and str(data.get("companyid")) != str(cid_f):
                    continue
                sid_f = filter_item.get("supplierid")
                if sid_f not in (None, "", 0, "0") and str(data.get("supplierid")) != str(sid_f):
                    grps = data.get("Lrinvoicereturngroups") or []
                    its = data.get("Lrinvoicereturnitems") or []
                    if not any(str(g.get("supplierid")) == str(sid_f) for g in grps) and not any(str(it.get("supplierid")) == str(sid_f) for it in its):
                        continue
                loc_f = filter_item.get("locationid")
                if loc_f not in (None, "", 0, "0") and str(data.get("locationid")) != str(loc_f):
                    continue
                rt_f = filter_item.get("returntype")
                if rt_f not in (None, "", -1, "-1") and str(data.get("returntype")) != str(rt_f):
                    continue
                q_ret = str(filter_item.get("returnno") or "").strip().lower()
                if q_ret and q_ret not in str(data.get("returnno") or "").lower():
                    continue
                q_lr = str(filter_item.get("lrentryno") or "").strip().lower()
                if q_lr and q_lr not in str(data.get("lrno") or "").lower() and not any(q_lr in str(li.get("lrentryno") or "").lower() for li in (data.get("Lrinvoicereturnitems") or [])):
                    continue
                q_inv = str(filter_item.get("invoiceno") or "").strip().lower()
                if q_inv and not any(q_inv in str(li.get("invoiceno") or "").lower() for li in (data.get("Lrinvoicereturnitems") or [])):
                    continue
                q_bc = str(filter_item.get("barcode") or "").strip().lower()
                if q_bc and not any(q_bc in str(li.get("displaycode") or li.get("barcode") or "").lower() for li in (data.get("Lrinvoicereturnitems") or [])):
                    continue
                r_from = _parse_date_safe(filter_item.get("fromreturndate") or filter_item.get("fromdate"))
                r_to = _parse_date_safe(filter_item.get("toreturndate") or filter_item.get("todate"))
                r_dt = _parse_date_safe(data.get("returndate"))
                if r_from and (not r_dt or r_dt < r_from):
                    continue
                if r_to and (not r_dt or r_dt > r_to):
                    continue
                data["Lrinvoicereturnitems"] = list(data.get("Lrinvoicereturnitems") or [])
                data["Lrinvoicereturngroups"] = list(data.get("Lrinvoicereturngroups") or [])
            out.append(data)
        return out

    if svc.lower() == "referencelistservice" and act == "manageattribute":
        item = payload.get("Item") or payload
        attr_type = str(item.get("type") or "").strip().upper()
        name = str(item.get("name") or "").strip()
        code = str(item.get("code") or "").strip()
        if not attr_type or not name:
            raise HTTPException(status_code=400, detail="Attribute type and Name are required")
        if attr_type == "PRODUCT":
            prod_code = code or f"PR-{int(datetime.now(timezone.utc).timestamp()) % 100000}"
            existing = db.query(Product).filter(Product.code == prod_code).first()
            if existing:
                prod_code = f"{prod_code}-{int(datetime.now(timezone.utc).timestamp()) % 1000}"
            new_prod = Product(
                code=prod_code,
                name=name,
                category="Textile",
                hsn_code="5007",
                cost_price=0.0,
                selling_price=0.0,
                mrp=0.0,
                gst_rate=5.0,
                stock_qty=0,
                barcode=prod_code,
            )
            db.add(new_prod)
            db.commit()
            db.refresh(new_prod)
            return {
                "id": new_prod.id,
                "type": "PRODUCT",
                "code": new_prod.code,
                "name": new_prod.name,
                "sellingmode": item.get("sellingmode") or 1,
                "barcodemode": item.get("barcodemode") or 0,
                "salestaxid": item.get("salestaxid") or 1,
                "purchasetaxid": item.get("purchasetaxid") or 1,
                "producttype": item.get("producttype") if item.get("producttype") is not None else 0,
            }
        if attr_type == "SUPPLIER":
            sup_code = code or f"SUP-{int(datetime.now(timezone.utc).timestamp()) % 100000}"
            new_sup = Supplier(name=name, code=sup_code, gstin="", city="Madurai", phone="")
            db.add(new_sup)
            db.commit()
            db.refresh(new_sup)
            return {"id": new_sup.id, "type": "SUPPLIER", "code": new_sup.code, "name": new_sup.name}
        rec = QuantoRecord(service="AttributeService", doc_no=code or name, status="Active", payload_json="{}")
        db.add(rec)
        db.commit()
        db.refresh(rec)
        new_id = 1000 + rec.id
        rec_payload = {"id": new_id, "type": attr_type, "code": code, "name": name}
        rec.payload_json = json.dumps(rec_payload)
        db.commit()
        return rec_payload

    if svc.lower() == "productsservice" and act.startswith("hsnlist"):
        rows = db.query(Product).order_by(Product.id.asc()).all()
        seen = []
        for r in rows:
            if r.hsn_code and r.hsn_code not in seen:
                seen.append(r.hsn_code)
        return [{"hsncode": h} for h in seen]

    if svc.lower() == "pricecontrolservice" and act == "search":
        filter_item = payload.get("Item") or payload
        pid = filter_item.get("productid")
        recs = db.query(QuantoRecord).filter(QuantoRecord.service == "LrinvoiceService").order_by(QuantoRecord.id.desc()).all()
        matched_items: List[Dict[str, Any]] = []
        for rec in recs:
            try:
                p = json.loads(rec.payload_json or "{}")
                for li in p.get("Lrinvoiceitems") or []:
                    if not pid or str(li.get("productid")) == str(pid):
                        matched_items.append(
                            {
                                "basebuyingprice": li.get("basebuyingprice", 0),
                                "sellingprice": li.get("sellingprice", 0),
                                "marginpercentage": li.get("marginpercentage", 0),
                                "mrp": li.get("mrp", 0),
                                "salediscountpercentage": li.get("salediscountpercentage", 0),
                                "createdon": p.get("modifiedon") or p.get("createdon") or (rec.created_at.strftime("%Y-%m-%d") if rec.created_at else ""),
                            }
                        )
            except Exception:
                pass
        return {
            "lastprice": matched_items[0] if matched_items else None,
            "items": matched_items[:20],
        }

    if svc.lower() == "purchaseorderservice" and act in ("search", "searchpo"):
        filter_item = payload.get("Item") or payload
        q_pono = str(filter_item.get("pono") or "").strip().lower()
        sid = filter_item.get("supplierid")
        rows = db.query(PurchaseOrder).order_by(PurchaseOrder.id.desc()).all()
        matched = []
        for r in rows:
            if q_pono and q_pono not in str(r.po_no or "").lower():
                continue
            if sid not in (None, "", 0, "0") and str(r.supplier_id) != str(sid):
                continue
            po_dt = r.created_at.strftime("%Y-%m-%d") if r.created_at else ""
            if r.items:
                for it in r.items:
                    matched.append(
                        {
                            "id": r.id,
                            "poitemid": it.id,
                            "productid": it.product_id,
                            "podate": po_dt,
                            "pono": r.po_no,
                            "companyid": 1,
                            "supplierid": r.supplier_id,
                            "transportid": 1,
                            "potypename": "Standard PO",
                            "description": it.product_name,
                            "price": it.unit_cost,
                            "designid": f"D-{it.id}",
                            "order": it.quantity,
                            "maxqty": it.quantity,
                            "balance": it.quantity,
                            "currentorderqty": 0,
                            "qty": 0,
                        }
                    )
            else:
                matched.append(
                    {
                        "id": r.id,
                        "podate": po_dt,
                        "pono": r.po_no,
                        "companyid": 1,
                        "supplierid": r.supplier_id,
                        "transportid": 1,
                        "potypename": "Standard PO",
                        "description": f"PO #{r.po_no}",
                        "price": r.total_amount,
                        "designid": "",
                        "order": 0,
                        "maxqty": 0,
                        "balance": 0,
                        "currentorderqty": 0,
                        "qty": 0,
                    }
                )
        return matched

    if svc.lower() == "lrinvoiceservice" and act.startswith("lastentry"):
        latest = db.query(QuantoRecord).filter(QuantoRecord.service == "LrinvoiceService").order_by(QuantoRecord.id.desc()).first()
        if not latest:
            return ""
        d = json.loads(latest.payload_json or "{}")
        return d.get("invoiceentryno") or latest.doc_no or ""

    if svc.lower() == "purchaseorderservice" and act == "searchmypendingpo":
        filter_item = payload.get("Item") or payload
        sid = filter_item.get("supplierid")
        q = db.query(PurchaseOrder).order_by(PurchaseOrder.id.desc())
        rows = q.all()
        return [
            {
                "id": r.id,
                "pono": r.po_no,
                "podate": r.created_at.strftime("%Y-%m-%d") if r.created_at else "",
                "tradeagreementcode": "STD",
                "qty": sum(int(it.quantity or 0) for it in (r.items or [])),
                "amount": r.total_amount,
                "supplierid": r.supplier_id,
                "total": r.total_amount,
                "status": r.status,
            }
            for r in rows
            if sid in (None, "", 0, "0") or str(r.supplier_id) == str(sid)
        ]

    if svc.lower() == "purchaseorderservice" and act in (
        "searchposummary",
        "searchpendingpo",
        "searchagreementposummary",
        "save",
        "saveuanpo",
        "publish",
        "updatestatus",
        "delete",
    ):
        return handle_store_action(svc, act, payload, db, STATIC_REF_LISTS)

    if svc.lower() == "lrentryservice" and act == "updatelrexpense":
        item = payload.get("Item") or payload
        lr_id = item.get("id")
        new_exp = float(item.get("lrexpense") or 0)
        if lr_id:
            rec = db.query(QuantoRecord).filter(QuantoRecord.id == int(lr_id)).first()
            if rec:
                d = json.loads(rec.payload_json or "{}")
                d["lrexpense"] = new_exp
                rec.payload_json = json.dumps(d)
                rec.updated_at = datetime.now(timezone.utc)
                db.commit()
        return {"success": True, "lrexpense": new_exp}

    if svc.lower() == "stockservice" and act in ("genaratebarcode", "generatebarcode", "genaratebarcodemultiple", "generatebarcodemultiple", "resetbarcodeprintcount"):
        acquire_sqlite_write_lock(db)
        try:
            inv_id = payload.get("invoiceid") or (payload.get("Invoice") or {}).get("id") or (payload.get("Item") or {}).get("invoiceid")
            target_item = payload.get("Item") or payload
            target_uid = target_item.get("uniqueid")
            target_sno = target_item.get("sno")
            recs = db.query(QuantoRecord).filter(QuantoRecord.service == "LrinvoiceService").order_by(QuantoRecord.id.desc()).all()

            target_rec = None
            if inv_id:
                target_rec = db.query(QuantoRecord).filter(QuantoRecord.service == "LrinvoiceService", QuantoRecord.id == int(inv_id)).first()
                if not target_rec:
                    raise HTTPException(status_code=404, detail=f"Invoice {inv_id} not found for barcode generation")
            if target_rec is None and target_uid is not None:
                for r in recs:
                    p = json.loads(r.payload_json or "{}")
                    if any(str(li.get("uniqueid")) == str(target_uid) for li in (p.get("Lrinvoiceitems") or [])):
                        target_rec = r
                        break
            if target_rec is None and not inv_id and recs:
                target_rec = recs[0]

            if not target_rec:
                raise HTTPException(status_code=404, detail="No invoice record found for barcode generation")

            inv_data = json.loads(target_rec.payload_json or "{}")
            items = list(inv_data.get("Lrinvoiceitems") or [])
            has_valid_item = any(
                int(float(it.get("productid") or 0)) > 0 and float(it.get("buyingqty") or 0) > 0
                for it in items
                if isinstance(it, dict)
            )
            if not is_products_complete(inv_data) and not (items and has_valid_item):
                raise HTTPException(
                    status_code=400,
                    detail="Complete Step 3 (Product Entry) with at least one valid product item before generating barcodes.",
                )
            if not inv_data.get("isdirectpurchase") and not inv_data.get("is_grn"):
                lr_id_val = inv_data.get("lrid")
                lr_rec_chk = (
                    db.query(QuantoRecord).filter(QuantoRecord.service == "LrentryService", QuantoRecord.id == int(lr_id_val)).first()
                    if lr_id_val
                    else None
                )
                if not lr_rec_chk or not is_lr_entry_complete(_safe_json(lr_rec_chk.payload_json)) or not is_invoice_complete(inv_data):
                    raise HTTPException(
                        status_code=400,
                        detail="Complete Transport Entry (Step 1), Invoice Details (Step 2), and Product Entry (Step 3) before generating barcodes.",
                    )

            # Resolve product barcodemode profiles and invoice company/location/floor context
            prod_modes: dict[str, int] = {}
            for pr in db.query(QuantoRecord).filter(QuantoRecord.service == "ProductProfile").all():
                try:
                    pd = json.loads(pr.payload_json or "{}")
                    if pd.get("barcodemode") is not None:
                        prod_modes[str(pr.doc_no)] = int(pd["barcodemode"])
                except Exception:
                    pass
            inv_company_id = int(inv_data.get("companyid") or 12)
            inv_location_id = int(inv_data["locationid"]) if inv_data.get("locationid") not in (None, "", 0, "0") else None
            inv_floor_id = int(inv_data["floorid"]) if inv_data.get("floorid") not in (None, "", 0, "0") else None
            existing_barcodes = collect_existing_barcodes(db)

            generated_count = 0
            skipped_count = 0
            failed_rows: List[Dict[str, Any]] = []
            allocated_barcodes: List[str] = []
            seq_meta: Dict[str, Any] = {}
            updated_item = None
            selected_only = bool(payload.get("selected_only"))
            incoming_selected = payload.get("Items")
            has_selected_list = isinstance(incoming_selected, list) and len(incoming_selected) > 0
            selected_count = 0

            def _row_matches_target(li: Dict[str, Any], target_obj: Dict[str, Any]) -> bool:
                t_uid = target_obj.get("uniqueid")
                t_sno = target_obj.get("sno")
                t_id = target_obj.get("id")
                if t_uid not in (None, "", 0, "0") and str(li.get("uniqueid") or "") == str(t_uid):
                    return True
                if t_uid in (None, "", 0, "0") and t_sno not in (None, ""):
                    if str(li.get("sno") or "") == str(t_sno):
                        t_pid = target_obj.get("productid") or (target_obj.get("Details") or {}).get("productid")
                        li_pid = li.get("productid") or (li.get("Details") or {}).get("productid")
                        if not t_pid or str(li_pid or "") == str(t_pid):
                            return True
                if t_uid in (None, "", 0, "0") and t_sno in (None, "") and t_id not in (None, "", 0, "0"):
                    return str(li.get("id") or "") == str(t_id)
                return False

            def _validate_barcode_row(li: Dict[str, Any]) -> str | None:
                p_id = li.get("productid") or (li.get("Details") or {}).get("productid")
                p_name = str(li.get("productname") or (li.get("Details") or {}).get("productname") or "").strip()
                if not p_id and not p_name:
                    return "Missing product"
                try:
                    qty_val = float(li.get("buyingqty") or 0)
                except Exception:
                    qty_val = 0.0
                if qty_val <= 0:
                    return "Quantity must be greater than 0"
                return None

            def _sync_barcode_inward_stock(li: Dict[str, Any], bc: str, qty_val: float) -> None:
                qty_int = int(round(float(qty_val or 0)))
                if qty_int <= 0 or not bc:
                    return
                det = li.get("Details") or {}
                pid_raw = li.get("productid") or det.get("productid")
                if pid_raw in (None, "", 0, "0"):
                    return
                try:
                    prod = db.get(Product, int(float(pid_raw)))
                except Exception:
                    prod = None
                if not prod:
                    return
                already = (
                    db.query(StockMovement.id)
                    .filter(
                        StockMovement.reason == "barcode_inward",
                        StockMovement.reference == bc,
                    )
                    .first()
                )
                if already:
                    return
                prod.stock_qty = int(prod.stock_qty or 0) + qty_int
                cost_val = float(li.get("basebuyingprice") or li.get("buyingprice") or 0)
                mrp_val = float(li.get("mrp") or 0)
                sell_val = float(li.get("finalprice") or li.get("sellingprice") or li.get("mrp") or 0)
                if float(prod.cost_price or 0) <= 0 and cost_val > 0:
                    prod.cost_price = cost_val
                if float(prod.mrp or 0) <= 0 and mrp_val > 0:
                    prod.mrp = mrp_val
                if float(prod.selling_price or 0) <= 0 and sell_val > 0:
                    prod.selling_price = sell_val
                db.add(
                    StockMovement(
                        product_id=prod.id,
                        change_qty=qty_int,
                        reason="barcode_inward",
                        reference=bc,
                    )
                )

            if act == "resetbarcodeprintcount":
                for li in items:
                    li["printcount"] = 0
            elif "multiple" in act and not selected_only:
                selected_count = len(items)
                for li in items:
                    if str(li.get("barcode") or "").strip():
                        skipped_count += 1
                        continue
                    err_msg = _validate_barcode_row(li)
                    if err_msg:
                        failed_rows.append({
                            "sno": li.get("sno"),
                            "productname": li.get("productname") or "",
                            "reason": err_msg,
                        })
                        continue
                    p_mode = prod_modes.get(str(li.get("productid") or (li.get("Details") or {}).get("productid") or ""))
                    codes, seq_meta = allocate_next_barcodes(
                        db,
                        count=1,
                        companyid=inv_company_id,
                        locationid=inv_location_id,
                        floorid=inv_floor_id,
                        barcodemode=p_mode,
                        existing_barcodes=existing_barcodes,
                    )
                    li["barcode"] = codes[0]
                    allocated_barcodes.append(codes[0])
                    qty = float(li.get("buyingqty") or 0)
                    li["sellableqty"] = qty
                    li["actualqty"] = qty
                    li["allowgenerte"] = False
                    _sync_barcode_inward_stock(li, codes[0], qty)
                    updated_item = li
                    generated_count += 1
            else:
                if selected_only and not has_selected_list:
                    raise HTTPException(
                        status_code=400,
                        detail="Please select at least one product row to generate barcodes.",
                    )
                targets: List[Dict[str, Any]] = (
                    [t for t in incoming_selected if isinstance(t, dict)]
                    if has_selected_list
                    else ([target_item] if isinstance(target_item, dict) else [])
                )
                matched_indices: set[int] = set()
                for t_obj in targets:
                    for idx, li in enumerate(items):
                        if idx in matched_indices:
                            continue
                        if _row_matches_target(li, t_obj):
                            matched_indices.add(idx)
                            break
                selected_count = len(matched_indices)
                if selected_count == 0:
                    raise HTTPException(
                        status_code=400,
                        detail="None of the selected product rows were found in this invoice.",
                    )
                for idx in sorted(matched_indices):
                    li = items[idx]
                    if str(li.get("barcode") or "").strip():
                        skipped_count += 1
                        updated_item = updated_item or li
                        continue
                    err_msg = _validate_barcode_row(li)
                    if err_msg:
                        failed_rows.append({
                            "sno": li.get("sno"),
                            "productname": li.get("productname") or "",
                            "reason": err_msg,
                        })
                        continue
                    p_mode = prod_modes.get(str(li.get("productid") or (li.get("Details") or {}).get("productid") or ""))
                    codes, seq_meta = allocate_next_barcodes(
                        db,
                        count=1,
                        companyid=inv_company_id,
                        locationid=inv_location_id,
                        floorid=inv_floor_id,
                        barcodemode=p_mode,
                        existing_barcodes=existing_barcodes,
                    )
                    li["barcode"] = codes[0]
                    allocated_barcodes.append(codes[0])
                    qty = float(li.get("buyingqty") or 0)
                    li["sellableqty"] = qty
                    li["actualqty"] = qty
                    li["allowgenerte"] = False
                    _sync_barcode_inward_stock(li, codes[0], qty)
                    updated_item = li
                    generated_count += 1

            inv_data["id"] = target_rec.id
            inv_data["Lrinvoiceitems"] = items
            inv_data["generatedpieces"] = sum(int(float(li.get("sellableqty") or 0)) for li in items if li.get("barcode"))
            inv_data["noofpieces"] = sum(int(float(li.get("buyingqty") or 0)) for li in items)
            inv_data["PendingBarcodes"] = sum(1 for li in items if not str(li.get("barcode") or "").strip())
            inv_data["isgenerated"] = inv_data["PendingBarcodes"] == 0 and len(items) > 0
            target_rec.payload_json = json.dumps(inv_data)
            target_rec.updated_at = datetime.now(timezone.utc)
            db.commit()
            db.refresh(target_rec)
        except Exception:
            db.rollback()
            raise

        wf_state = None
        if inv_data.get("lrid"):
            lr_rec_bc = db.query(QuantoRecord).filter(QuantoRecord.service == "LrentryService", QuantoRecord.id == int(inv_data["lrid"])).first()
            if lr_rec_bc:
                sync_lr_record_workflow_meta(db, lr_rec_bc, target_rec)
                _sync_inbox_from_lr_and_invoice(db, lr_rec=lr_rec_bc, inv_rec=target_rec)
                set_active_cursor(db, lr_rec_bc.id, target_rec.id)
                wf_state = evaluate_transport_workflow(db, lr_id=lr_rec_bc.id, invoice_id=target_rec.id)
        return {
            "success": True,
            "selected": selected_count,
            "generated": generated_count,
            "skipped": skipped_count,
            "failed": len(failed_rows),
            "failed_rows": failed_rows,
            "allocated_barcodes": allocated_barcodes,
            "autonumber": seq_meta,
            "Item": updated_item,
            "Invoice": {**inv_data, "id": target_rec.id},
            **({"workflow": wf_state} if wf_state else {}),
        }

    if svc.lower() == "stockservice" and act in ("missingstock", "createbarcode", "syncstock", "changestock", "changehsn", "changecompany", "itemhistory"):
        return handle_store_action(svc, act, payload, db, STATIC_REF_LISTS)

    if svc.lower() == "lrinvoiceitemsservice" and act in ("save", "savemultiple", "updateprice", "deletebarcode", "updateactualqty"):
        inv_id = payload.get("invoiceid")
        incoming_items = payload.get("Items") or ([payload.get("Item")] if payload.get("Item") else [])
        target_rec = None
        if inv_id:
            target_rec = db.query(QuantoRecord).filter(QuantoRecord.service == "LrinvoiceService", QuantoRecord.id == int(inv_id)).first()
        if not target_rec:
            raise HTTPException(status_code=404, detail="Parent invoice record not found")
        inv_data = json.loads(target_rec.payload_json or "{}")
        if not inv_data.get("isdirectpurchase") and not inv_data.get("is_grn"):
            lr_id_val = inv_data.get("lrid")
            lr_rec_chk = (
                db.query(QuantoRecord).filter(QuantoRecord.service == "LrentryService", QuantoRecord.id == int(lr_id_val)).first()
                if lr_id_val
                else None
            )
            if not lr_rec_chk or not is_lr_entry_complete(_safe_json(lr_rec_chk.payload_json)) or not is_invoice_complete(inv_data) or not is_products_complete(inv_data):
                raise HTTPException(
                    status_code=400,
                    detail="Complete previous workflow steps (Transport Entry, Invoice Details, Product Entry) before updating barcodes.",
                )
        items = list(inv_data.get("Lrinvoiceitems") or [])
        by_key = {str(it.get("uniqueid") if it.get("uniqueid") is not None else it.get("sno")): it for it in incoming_items if isinstance(it, dict)}
        for idx, li in enumerate(items):
            key = str(li.get("uniqueid") if li.get("uniqueid") is not None else li.get("sno"))
            inc = by_key.get(key)
            if not inc:
                continue
            if act == "deletebarcode":
                li["barcode"] = ""
                li["sellableqty"] = 0
                li["allowgenerte"] = True
            else:
                prev_barcode = str(li.get("barcode") or "").strip()
                for k, v in inc.items():
                    if k != "Details":
                        if k == "barcode" and prev_barcode and not str(v or "").strip():
                            continue
                        li[k] = v
                if isinstance(inc.get("Details"), dict):
                    li["Details"] = {**(li.get("Details") or {}), **inc["Details"]}
        inv_data["id"] = target_rec.id
        inv_data["Lrinvoiceitems"] = items
        inv_data["generatedpieces"] = sum(int(float(li.get("sellableqty") or 0)) for li in items if li.get("barcode"))
        inv_data["noofpieces"] = sum(int(float(li.get("buyingqty") or 0)) for li in items)
        inv_data["PendingBarcodes"] = sum(1 for li in items if not str(li.get("barcode") or "").strip())
        target_rec.payload_json = json.dumps(inv_data)
        target_rec.updated_at = datetime.now(timezone.utc)
        db.commit()
        if inv_data.get("lrid"):
            lr_rec_item = db.query(QuantoRecord).filter(QuantoRecord.service == "LrentryService", QuantoRecord.id == int(inv_data["lrid"])).first()
            if lr_rec_item:
                sync_lr_record_workflow_meta(db, lr_rec_item, target_rec)
                _sync_inbox_from_lr_and_invoice(db, lr_rec=lr_rec_item, inv_rec=target_rec)
        return {"success": True, "Invoice": {**inv_data, "id": target_rec.id}}

    if svc.lower() == "lrinvoiceservice" and act in ("changesettled", "changestatus"):
        item = payload.get("Item") or payload
        raw_ids = item.get("ids") if "ids" in item else payload.get("ids") or []
        if isinstance(raw_ids, str):
            ids = [int(x.strip()) for x in raw_ids.split(",") if x.strip()]
        else:
            ids = [int(x) for x in raw_ids if x is not None and str(x).strip() != ""]
        val = bool(
            item.get("changetosettled")
            if act == "changesettled" and "changetosettled" in item
            else item.get("hasapprove")
            if act == "changestatus" and "hasapprove" in item
            else payload.get("value", True)
        )
        for rid in ids:
            rec = db.query(QuantoRecord).filter(QuantoRecord.id == int(rid)).first()
            if rec:
                d = json.loads(rec.payload_json or "{}")
                if act == "changesettled":
                    d["issettled"] = val
                    d["settled"] = val
                else:
                    d["hasapprove"] = val
                    d["status"] = "Approved" if val else "Rejected"
                    rec.status = d["status"]
                rec.payload_json = json.dumps(d)
        db.commit()
        return {"success": True, "updated": ids}

    if svc.lower() == "lrinvoicereturnservice" and act == "searchitems":
        flt = payload.get("Item") or payload
        q_bc = str(flt.get("barcode") or flt.get("displaycode") or "").strip().lower()
        q_inv = str(flt.get("invoiceno") or "").strip().lower()
        q_lr = str(flt.get("lrentryno") or "").strip().lower()
        q_sup = flt.get("supplierid") or flt.get("suppliercompanyid")
        req_qty = float(flt.get("returnqty") or 0)

        sup_objs = {s.id: s for s in db.query(Supplier).all()}
        prods_by_id = {p.id: p for p in db.query(Product).all()}
        matched_items: list[dict[str, Any]] = []
        seen_keys: set[str] = set()

        inv_recs = db.query(QuantoRecord).filter(QuantoRecord.service == "LrinvoiceService").order_by(QuantoRecord.id.desc()).all()
        for rec in inv_recs:
            idata = json.loads(rec.payload_json or "{}")
            sup_id = int(idata.get("suppliercompanyid") or idata.get("supplierid") or 0)
            sup_obj = sup_objs.get(sup_id)
            sup_name = str(idata.get("suppliercompanyname") or idata.get("suppliercompany") or (sup_obj.name if sup_obj else "") or "Kanchi Weaver Co-op")
            gst_str = str(idata.get("suppliergstno") or (sup_obj.gstin if sup_obj else "") or "33")
            is_inter = bool(gst_str) and not gst_str.startswith("33")
            inv_no = str(idata.get("invoiceno") or idata.get("invoiceentryno") or rec.doc_no or "")
            lr_no = str(idata.get("lrentryno") or "")
            if q_sup not in (None, "", 0, "0") and str(sup_id) != str(q_sup):
                continue
            if q_inv and q_inv not in inv_no.lower():
                continue
            if q_lr and q_lr not in lr_no.lower():
                continue
            for idx, li in enumerate(list(idata.get("Lrinvoiceitems") or [])):
                bc = str(li.get("barcode") or li.get("displaycode") or "").strip()
                if q_bc:
                    if not bc or (q_bc != bc.lower() and q_bc not in bc.lower()):
                        continue
                elif not q_inv and not q_lr:
                    continue
                if not bc:
                    bc = str(li.get("serialno") or f"INV-{rec.id}-{idx+1}")
                qty_val = req_qty if req_qty > 0 else float(li.get("buyingqty") or li.get("qty") or 1)
                if qty_val <= 0:
                    qty_val = 1
                rate_val = float(li.get("basebuyingprice") or li.get("buyingprice") or li.get("rate") or 0)
                disc_pct = float(li.get("purchasediscountpercentage") or li.get("discountpercentage") or 0)
                tax_pct = float(li.get("purchasetaxpercentage") or li.get("taxpercentage") or 5)
                line_base = round(qty_val * rate_val, 2)
                line_disc = round((line_base * disc_pct) / 100, 2)
                taxable = round(line_base - line_disc, 2)
                line_tax = round((taxable * tax_pct) / 100, 2)
                line_amt = round(taxable + line_tax, 2)
                prod_id = int(li.get("productid") or 0)
                prod_name = str(li.get("productname") or (prods_by_id.get(prod_id).name if prods_by_id.get(prod_id) else "") or "Product")
                uniq = f"{bc}::{inv_no}"
                if uniq in seen_keys:
                    continue
                seen_keys.add(uniq)
                matched_items.append({
                    "id": li.get("uniqueid") or li.get("id") or f"PR-INV-{rec.id}-{idx+1}",
                    "displaycode": bc,
                    "barcode": bc,
                    "invoiceno": inv_no,
                    "lrentryno": lr_no,
                    "productid": prod_id,
                    "productname": prod_name,
                    "designid": str(li.get("designid") or ""),
                    "supplierid": sup_id,
                    "suppliername": sup_name,
                    "isinterstatesale": is_inter,
                    "qty": qty_val,
                    "rate": round(rate_val, 2),
                    "discountpercentage": disc_pct,
                    "taxpercentage": tax_pct,
                    "tax": line_tax,
                    "discount": line_disc,
                    "amount": line_amt,
                })

        if q_bc:
            for p in db.query(Product).order_by(Product.id.asc()).all():
                p_bc = str(p.barcode or "").strip()
                if not p_bc or (q_bc != p_bc.lower() and q_bc not in p_bc.lower()):
                    continue
                if any(m["displaycode"].lower() == p_bc.lower() for m in matched_items):
                    continue
                qty_val = req_qty if req_qty > 0 else 1.0
                rate_val = float(p.cost_price or 0)
                tax_pct = float(p.gst_rate or 5)
                line_base = round(qty_val * rate_val, 2)
                line_tax = round((line_base * tax_pct) / 100, 2)
                line_amt = round(line_base + line_tax, 2)
                sup_obj = sup_objs.get(1)
                matched_items.append({
                    "id": f"PR-PRD-{p.id}",
                    "displaycode": p_bc,
                    "barcode": p_bc,
                    "invoiceno": p.code or f"PRD-{p.id}",
                    "lrentryno": "",
                    "productid": int(p.id),
                    "productname": p.name,
                    "designid": str(p.code or ""),
                    "supplierid": 1,
                    "suppliername": sup_obj.name if sup_obj else "Kanchi Weaver Co-op",
                    "isinterstatesale": False,
                    "qty": qty_val,
                    "rate": round(rate_val, 2),
                    "discountpercentage": 0.0,
                    "taxpercentage": tax_pct,
                    "tax": line_tax,
                    "discount": 0.0,
                    "amount": line_amt,
                })

        return {"success": True, "Items": matched_items, "Item": matched_items[0] if matched_items else None}

    if svc.lower() == "lrinvoicereturnservice" and act in ("changestatus", "updatelrinfo"):
        item = payload.get("Item") or payload
        if act == "updatelrinfo" and item.get("id"):
            rec = db.query(QuantoRecord).filter(QuantoRecord.id == int(item["id"])).first()
            if rec:
                d = json.loads(rec.payload_json or "{}")
                for fld in ("lrno", "lrdate", "transportid", "tolocationid", "packedby", "vehicleno", "modeofdelivery", "distance", "remarks", "einvoice", "eway"):
                    if fld in item:
                        d[fld] = item[fld]
                rec.payload_json = json.dumps(d)
                rec.updated_at = datetime.now(timezone.utc)
                db.commit()
                return {"success": True, "Item": {**d, "id": rec.id}}
        raw_ids = item.get("ids") if "ids" in item else payload.get("ids") or []
        ids = [int(x) for x in raw_ids if x is not None and str(x).strip() != ""]
        approved = bool(item.get("hasapprove") if "hasapprove" in item else payload.get("value", True))
        for rid in ids:
            rec = db.query(QuantoRecord).filter(QuantoRecord.id == int(rid)).first()
            if rec:
                d = json.loads(rec.payload_json or "{}")
                d["status"] = 1 if approved else 9
                d["statusdisplay"] = "Approved" if approved else "Rejected"
                rec.status = d["statusdisplay"]
                rec.payload_json = json.dumps(d)
        db.commit()
        return {"success": True, "updated": ids}

    if svc.lower() == "bundlesservice" and act == "searchstock":
        flt = payload.get("Item") or payload
        q_barcode = str(flt.get("directbarcode") or flt.get("barcode") or "").strip().lower()
        q_sup_id = flt.get("supplierid")
        q_stype = str(flt.get("searchtype") or "").strip()
        q_brand = flt.get("brandid")
        q_prod = flt.get("productid")
        q_design = str(flt.get("designcode") or "").strip().lower()
        q_lrentry = str(flt.get("lrentryno") or "").strip().lower()
        d_from = _parse_date_safe(flt.get("addedfrom"))
        d_to = _parse_date_safe(flt.get("addedto"))
        d_exact = _parse_date_safe(flt.get("date")) if q_stype == "3" else None

        size_map = {str(s["id"]): s["name"] for s in STATIC_REF_LISTS.get("SIZE", [])}
        sup_map = {s.id: s.name for s in db.query(Supplier).all()}

        candidates: list[dict[str, Any]] = []
        seen_barcodes: set[str] = set()

        inv_recs = db.query(QuantoRecord).filter(QuantoRecord.service == "LrinvoiceService").order_by(QuantoRecord.id.desc()).all()
        for rec in inv_recs:
            idata = json.loads(rec.payload_json or "{}")
            sup_id = idata.get("suppliercompanyid") or idata.get("supplierid") or 0
            sup_name = str(idata.get("suppliercompanyname") or idata.get("suppliercompany") or sup_map.get(sup_id, "") or "")
            lr_ref = str(idata.get("lrentryno") or idata.get("invoiceno") or idata.get("invoiceentryno") or rec.doc_no or "")
            inv_dt_str = str(idata.get("entrydate") or idata.get("invoicedate") or "")
            for li in list(idata.get("Lrinvoiceitems") or []):
                bc = str(li.get("barcode") or "").strip()
                if not bc:
                    continue
                qty_val = float(li.get("sellableqty") or li.get("buyingqty") or li.get("qty") or 0)
                if qty_val <= 0:
                    continue
                sz_name = str(li.get("sizename") or size_map.get(str(li.get("sizeid") or ""), "") or "Free")
                row_obj = {
                    "id": li.get("uniqueid") or li.get("id") or f"INV-{rec.id}-{li.get('sno') or bc}",
                    "uniqueid": str(li.get("uniqueid") or f"{rec.id}-{bc}"),
                    "barcode": bc,
                    "productid": int(li.get("productid") or 0),
                    "printingname": str(li.get("productname") or li.get("printingname") or ""),
                    "sizename": sz_name,
                    "supplierid": int(sup_id or 0),
                    "suppliername": sup_name,
                    "lrreference": lr_ref,
                    "lrentryno": lr_ref,
                    "brandid": int(li.get("brandid") or 0),
                    "designid": str(li.get("designid") or ""),
                    "buyingprice": round(float(li.get("basebuyingprice") or li.get("buyingprice") or 0), 2),
                    "qty": qty_val,
                    "iqty": qty_val,
                    "addeddate": inv_dt_str,
                }
                candidates.append(row_obj)
                seen_barcodes.add(bc.lower())

        for p in db.query(Product).order_by(Product.id.asc()).all():
            bc = str(p.barcode or "").strip()
            if not bc or bc.lower() in seen_barcodes:
                continue
            qty_val = float(p.stock_qty or 0)
            if qty_val <= 0:
                continue
            candidates.append({
                "id": f"PRD-{p.id}",
                "uniqueid": f"PRD-{p.id}-{bc}",
                "barcode": bc,
                "productid": int(p.id),
                "printingname": p.name,
                "sizename": "Free",
                "supplierid": 1,
                "suppliername": sup_map.get(1, "Kanchi Weaver Co-op"),
                "lrreference": p.code or f"PRD-{p.id}",
                "lrentryno": p.code or "",
                "brandid": 1,
                "designid": p.code or "",
                "buyingprice": round(float(p.cost_price or 0), 2),
                "qty": qty_val,
                "iqty": qty_val,
                "addeddate": p.created_at.strftime("%d-%m-%Y") if getattr(p, "created_at", None) else "",
            })

        matched: list[dict[str, Any]] = []
        for item in candidates:
            if q_barcode:
                if q_barcode not in str(item.get("barcode") or "").lower():
                    continue
            else:
                if q_sup_id not in (None, "", 0, "0") and str(item.get("supplierid")) != str(q_sup_id):
                    continue
                if q_stype == "1" and q_brand not in (None, "", 0, "0") and str(item.get("brandid")) != str(q_brand):
                    continue
                if q_stype == "2" and q_prod not in (None, "", 0, "0") and str(item.get("productid")) != str(q_prod):
                    continue
                if q_stype == "9" and q_design and q_design not in str(item.get("designid") or "").lower():
                    continue
                if q_stype == "6" and q_lrentry and q_lrentry not in str(item.get("lrreference") or "").lower() and q_lrentry not in str(item.get("lrentryno") or "").lower():
                    continue
                if d_from or d_to or d_exact:
                    idt = _parse_date_safe(item.get("addeddate"))
                    if d_from and (not idt or idt < d_from):
                        continue
                    if d_to and (not idt or idt > d_to):
                        continue
                    if d_exact and (not idt or idt != d_exact):
                        continue
            matched.append(item)
        return matched

    if svc.lower() == "bundlesservice" and act == "lastsaved":
        rec = (
            db.query(QuantoRecord)
            .filter(QuantoRecord.service.in_(["OutwardService", "BundlesService"]))
            .order_by(QuantoRecord.id.desc())
            .first()
        )
        if not rec:
            return {"success": False, "detail": "No saved Stock Outward found"}
        data = json.loads(rec.payload_json or "{}")
        data["id"] = rec.id
        data.setdefault("items", [])
        return {"success": True, "Item": data, "OutWards": data}

    if svc.lower() == "bundlesservice" and act in ("outward", "save"):
        entity = dict(payload.get("Item") or payload.get("OutWards") or payload)
        if entity.get("companyid") in (None, "", 0, "0"):
            raise HTTPException(status_code=400, detail="From Company is required")
        if entity.get("packedby") in (None, "", 0, "0"):
            raise HTTPException(status_code=400, detail="Packed By is required")
        if entity.get("fromlocationid") in (None, "", 0, "0"):
            raise HTTPException(status_code=400, detail="From Location is required")
        if entity.get("tolocationid") in (None, "", 0, "0"):
            raise HTTPException(status_code=400, detail="To Location is required")
        items = list(entity.get("items") or [])
        if len(items) == 0:
            raise HTTPException(status_code=400, detail="Add at least one outward stock item before saving")

        if not str(entity.get("code") or "").strip():
            cnt = db.query(QuantoRecord).filter(QuantoRecord.service.in_(["OutwardService", "BundlesService"])).count()
            entity["code"] = f"OUT-2627-{cnt + 1:04d}"
        p_dt = _parse_date_safe(entity.get("packedon")) or datetime.now(timezone.utc).date()
        entity["packedon"] = _format_ddmmyyyy(p_dt)
        emp_map = {str(e["id"]): e.get("code") or e.get("name") for e in STATIC_REF_LISTS.get("EMPLOY", [])}
        entity["packedbyemployee"] = emp_map.get(str(entity.get("packedby")), "")
        entity["createdbyemployee"] = entity.get("createdbyemployee") or "SVS Admin"
        entity["qty"] = round(sum(float(x.get("iqty") or x.get("qty") or 0) for x in items), 2)
        entity["items"] = items
        entity["status"] = int(entity.get("status") if entity.get("status") not in (None, "") else 0)
        entity["statusdisplay"] = entity.get("statusdisplay") or "New Bundle"
        entity["cansave"] = True
        entity["candelete"] = True
        entity["user_created"] = True

        if svc.lower() in ("productservice", "productsservice"):
            pname = str(entity.get("name") or "").strip()
            if not pname:
                raise HTTPException(status_code=400, detail="Product Name is required")
            raw_pcode = str(entity.get("code") or "").strip().upper()
            if raw_pcode:
                pcode = raw_pcode
            else:
                auto_pcode = consume_next_autonumber(
                    db,
                    "products.code",
                    companyid=int(entity.get("prodcompanyid") or 12),
                )
                pcode = auto_pcode or f"PRD-{int(datetime.now(timezone.utc).timestamp()) % 100000}"

            tax_pct_by_id: dict[int, float] = {
                int(t["id"]): float(t.get("percentage") or 0)
                for t in STATIC_REF_LISTS.get("SALESTAX", [])
                if t.get("id") is not None
            }
            for tr in db.query(QuantoRecord).filter(QuantoRecord.service.ilike("TaxService")).all():
                try:
                    td = json.loads(tr.payload_json or "{}")
                    tid = int(td.get("id") or 0)
                    if tid > 0 and td.get("taxpercentage") is not None:
                        tax_pct_by_id[tid] = float(td["taxpercentage"])
                except Exception:
                    pass
            stax_id = int(entity.get("salestaxid") or 1)
            gst_val = float(
                tax_pct_by_id[stax_id]
                if stax_id in tax_pct_by_id
                else (entity.get("gst_rate") if entity.get("gst_rate") not in (None, "") else 5.0)
            )
            hsn_val = str(entity.get("hsncode") or entity.get("hsn") or "5007").strip()
            pid = int(entity.get("id") or 0)
            prod_obj = db.query(Product).filter(Product.id == pid).first() if pid > 0 else None
            if not prod_obj:
                existing_code = db.query(Product).filter(Product.code == pcode).first()
                if existing_code:
                    pcode = f"{pcode}-{int(datetime.now(timezone.utc).timestamp()) % 1000}"
                prod_obj = Product(
                    code=pcode,
                    name=pname,
                    category="Textile",
                    hsn_code=hsn_val,
                    cost_price=float(entity.get("basebuyingprice") or 0),
                    selling_price=float(entity.get("sellingprice") or 0),
                    mrp=float(entity.get("mrp") or 0),
                    gst_rate=gst_val,
                    stock_qty=int(entity.get("stockqty") or 0),
                    barcode=str(entity.get("barcode") or pcode),
                )
                db.add(prod_obj)
                db.flush()
            else:
                prod_obj.code = pcode
                prod_obj.name = pname
                prod_obj.hsn_code = hsn_val
                prod_obj.gst_rate = gst_val
                if entity.get("basebuyingprice") not in (None, ""):
                    prod_obj.cost_price = float(entity.get("basebuyingprice"))
                if entity.get("sellingprice") not in (None, ""):
                    prod_obj.selling_price = float(entity.get("sellingprice"))
                if entity.get("mrp") not in (None, ""):
                    prod_obj.mrp = float(entity.get("mrp"))
                if entity.get("barcode") not in (None, ""):
                    prod_obj.barcode = str(entity.get("barcode")).strip()
            prof_rec = (
                db.query(QuantoRecord)
                .filter(QuantoRecord.service == "ProductProfile", QuantoRecord.doc_no == str(prod_obj.id))
                .first()
            )
            old_prof = {}
            if prof_rec:
                try:
                    old_prof = json.loads(prof_rec.payload_json or "{}")
                except Exception:
                    old_prof = {}
            merged_p = {
                **old_prof,
                **entity,
                "id": int(prod_obj.id),
                "code": prod_obj.code,
                "name": prod_obj.name,
                "hsncode": prod_obj.hsn_code,
                "salestaxid": stax_id,
                "purchasetaxid": int(entity.get("purchasetaxid") or old_prof.get("purchasetaxid") or stax_id),
                "gst_rate": prod_obj.gst_rate,
                "user_created": True,
            }
            if prof_rec:
                prof_rec.payload_json = json.dumps(merged_p)
                prof_rec.updated_at = datetime.now(timezone.utc)
            else:
                db.add(
                    QuantoRecord(
                        service="ProductProfile",
                        doc_no=str(prod_obj.id),
                        status="Active",
                        payload_json=json.dumps(merged_p),
                    )
                )
            db.commit()
            db.refresh(prod_obj)
            return {"success": True, "Item": merged_p, "id": prod_obj.id}

        if svc.lower() in ("brandservice", "taxservice"):
            mname = str(entity.get("name") or "").strip()
            if not mname:
                raise HTTPException(status_code=400, detail="Name is required")

        rec_id = entity.get("id")
        saved_rec = None
        if rec_id and str(rec_id).isdigit() and int(rec_id) > 0:
            saved_rec = db.query(QuantoRecord).filter(QuantoRecord.id == int(rec_id)).first()
            if saved_rec:
                saved_rec.doc_no = str(entity["code"])
                saved_rec.status = str(entity["statusdisplay"])
                saved_rec.payload_json = json.dumps(entity)
                saved_rec.updated_at = datetime.now(timezone.utc)
                db.commit()
                db.refresh(saved_rec)
        if not saved_rec:
            saved_rec = QuantoRecord(
                service="OutwardService",
                doc_no=str(entity["code"]),
                status=str(entity["statusdisplay"]),
                payload_json=json.dumps(entity),
            )
            db.add(saved_rec)
            db.commit()
            db.refresh(saved_rec)
        entity["id"] = saved_rec.id
        return {"success": True, "Item": entity, "OutWards": entity}

    if svc.lower() == "bundlesservice" and act == "reject":
        rid = payload.get("id") or (payload.get("Item") or {}).get("id")
        if rid:
            rec = db.query(QuantoRecord).filter(QuantoRecord.id == int(rid)).first()
            if rec:
                d = json.loads(rec.payload_json or "{}")
                d["status"] = 9
                d["statusdisplay"] = "Rejected Bundle"
                d["cansave"] = False
                rec.status = "Rejected Bundle"
                rec.payload_json = json.dumps(d)
                rec.updated_at = datetime.now(timezone.utc)
                db.commit()
                return {"success": True, "Item": {**d, "id": rec.id}}
        return {"success": False}

    if svc.lower() == "bundlesservice" and act in (
        "inward",
        "inwardgoods",
        "outwardgoods",
        "rejectgoods",
        "searchgoods",
        "searchgoodsstock",
        "searchdesignstock",
        "findprice",
        "updatepackingslip",
        "updateuanstock",
        "print",
        "printcoverlabel",
    ):
        return handle_store_action(svc, act, payload, db, STATIC_REF_LISTS)

    if svc.lower() == "inboxservice" and act == "updatestatus":
        ids = payload.get("ids") or []
        new_status = str(payload.get("status") or "Working")
        status_code_map = {"Cancel": 3, "Cancelled": 3, "Working": 1, "Completed": 2}
        code = status_code_map.get(new_status, 1)
        label = "Cancelled" if new_status == "Cancel" else new_status
        updated = []
        for rid in ids:
            rec = db.query(QuantoRecord).filter(QuantoRecord.id == int(rid)).first()
            if rec:
                data = json.loads(rec.payload_json or "{}")
                data["statusname"] = label
                data["statusid"] = code
                rec.status = label
                rec.payload_json = json.dumps(data)
                updated.append(rec.id)
        db.commit()
        return {"success": True, "updated": updated, "statusname": label, "statusid": code}

    if act in ("save", "create", "saveinvoiceitems", "update"):
        entity = dict(payload.get("Item") or payload.get("Entity") or payload)
        if svc.lower() == "inboxservice":
            if not str(entity.get("lrentryno") or entity.get("entryno") or "").strip() and not str(entity.get("lrentrydetail") or entity.get("lrno") or "").strip():
                raise HTTPException(status_code=400, detail="Entry No or LR No is required")
            if not entity.get("supplierid") and not str(entity.get("suppliername") or "").strip():
                raise HTTPException(status_code=400, detail="Supplier is required")
            entity = _normalize_inbox_payload(entity, db, fallback_type_id=1)
            entity["user_created"] = True

        if svc.lower() == "courierservice":
            if entity.get("type") in (None, "", 0, "0"):
                raise HTTPException(status_code=400, detail="Type of Courier is required")
            if entity.get("receivingcompanyid") in (None, "", 0, "0"):
                raise HTTPException(status_code=400, detail="Company is required")
            if entity.get("companyid") in (None, "", 0, "0"):
                raise HTTPException(status_code=400, detail="Courier Company is required")
            if not str(entity.get("entryno") or "").strip():
                existing_count = db.query(QuantoRecord).filter(QuantoRecord.service == "CourierService").count()
                entity["entryno"] = f"CR-2627-{existing_count + 1:04d}"
            entity = _normalize_courier_payload(entity, db)
            entity["user_created"] = True

        if svc.lower() == "lrentryservice":
            req_cid = str(entity.get("client_request_id") or "").strip()
            existing_lr_rows = db.query(QuantoRecord).filter(QuantoRecord.service == "LrentryService").all()
            if req_cid and not entity.get("id"):
                for er in existing_lr_rows:
                    ed = _safe_json(er.payload_json)
                    if str(ed.get("client_request_id") or "") == req_cid:
                        ed["id"] = er.id
                        linked_inv = _find_linked_invoice(db, er.id, lr_entry_no=str(ed.get("lrentryno") or er.doc_no or ""))
                        set_active_cursor(db, er.id, linked_inv.id if linked_inv else None)
                        return {
                            "success": True,
                            "Item": ed,
                            "id": er.id,
                            "workflow": evaluate_transport_workflow(db, lr_id=er.id, invoice_id=linked_inv.id if linked_inv else None),
                        }
            if entity.get("workflow_validate"):
                validate_lr_entry_strict(entity)
            else:
                if entity.get("lrcompanyid") in (None, "", 0, "0"):
                    raise HTTPException(status_code=400, detail="Company is required")
                if entity.get("modeofdelivery") in (None, "", 0, "0"):
                    raise HTTPException(status_code=400, detail="LR Mode is required")
                if not str(entity.get("lrno") or "").strip():
                    raise HTTPException(status_code=400, detail="LR No is required")
                if entity.get("supplierid") in (None, "", 0, "0"):
                    raise HTTPException(status_code=400, detail="Supplier is required")
            if not entity.get("id"):
                lrno_norm = str(entity.get("lrno") or "").strip().lower()
                for er in existing_lr_rows:
                    ed = _safe_json(er.payload_json)
                    if (
                        str(ed.get("lrno") or "").strip().lower() == lrno_norm
                        and str(ed.get("supplierid") or "") == str(entity.get("supplierid") or "")
                        and str(ed.get("lrcompanyid") or "") == str(entity.get("lrcompanyid") or "")
                    ):
                        raise HTTPException(
                            status_code=400,
                            detail=f"Duplicate LR No '{entity.get('lrno')}' already exists for this Supplier and Company.",
                        )
            if not str(entity.get("lrentryno") or "").strip():
                next_auto_lr = consume_next_autonumber(
                    db,
                    "lrentry.lrentryno",
                    companyid=int(entity.get("lrcompanyid") or 12),
                )
                existing_count = len(existing_lr_rows)
                entity["lrentryno"] = next_auto_lr or f"LR-2627-{existing_count + 1:04d}"
            entity = _normalize_lrentry_payload(entity, db)
            entity["lrexpense"] = round(float(entity.get("freightcharge") or 0) + float(entity.get("loadingcharge") or 0), 2)
            entity["user_created"] = True

        if svc.lower() == "lrinvoiceservice":
            is_items_save = act == "saveinvoiceitems"
            is_dp = bool(entity.get("isdirectpurchase"))
            is_grn = bool(entity.get("is_grn") or entity.get("pono") or entity.get("purchaseorderid"))
            is_clone = bool(entity.get("is_clone"))
            req_cid = str(entity.get("client_request_id") or "").strip()
            existing_inv_rows = db.query(QuantoRecord).filter(QuantoRecord.service == "LrinvoiceService").order_by(QuantoRecord.id.desc()).all()
            if req_cid and not entity.get("id"):
                for er in existing_inv_rows:
                    ed = _safe_json(er.payload_json)
                    if str(ed.get("client_request_id") or "") == req_cid:
                        ed["id"] = er.id
                        wf_cur = None
                        if ed.get("lrid"):
                            set_active_cursor(db, int(ed["lrid"]), er.id)
                            wf_cur = evaluate_transport_workflow(db, lr_id=int(ed["lrid"]), invoice_id=er.id)
                        return {"success": True, "Item": ed, "id": er.id, **({"workflow": wf_cur} if wf_cur else {})}

            # Match existing LrinvoiceService record cleanly even if frontend held a timestamp id
            matched_inv_rec = None
            raw_id_val = entity.get("id") or entity.get("invoiceid")
            try:
                parsed_inv_id = int(float(raw_id_val)) if raw_id_val not in (None, "", 0, "0") else 0
            except Exception:
                parsed_inv_id = 0
            if parsed_inv_id > 0:
                matched_inv_rec = db.query(QuantoRecord).filter(
                    QuantoRecord.service == "LrinvoiceService",
                    QuantoRecord.id == parsed_inv_id,
                ).first()
            if not matched_inv_rec and not is_clone and not is_dp and not is_grn:
                lr_match_id = entity.get("lrid")
                invno_norm_m = str(entity.get("invoiceno") or "").strip().lower()
                invent_norm_m = str(entity.get("invoiceentryno") or "").strip().lower()
                for er in existing_inv_rows:
                    ed = _safe_json(er.payload_json)
                    if lr_match_id and str(ed.get("lrid") or "") == str(lr_match_id):
                        if (invent_norm_m and str(ed.get("invoiceentryno") or "").strip().lower() == invent_norm_m) or (
                            invno_norm_m and str(ed.get("invoiceno") or "").strip().lower() == invno_norm_m
                        ) or (parsed_inv_id > 1_000_000_000 and str(ed.get("id") or "") == str(parsed_inv_id)):
                            matched_inv_rec = er
                            entity["id"] = er.id
                            break
            old_inv_d = _safe_json(matched_inv_rec.payload_json) if matched_inv_rec else {}

            if is_items_save:
                if not isinstance(entity.get("Lrinvoiceitems"), list) or len(entity.get("Lrinvoiceitems")) == 0:
                    raise HTTPException(status_code=400, detail="Add at least one inventory item before saving")
                if not is_dp and not is_grn:
                    parent_inv_rec = matched_inv_rec
                    if not parent_inv_rec:
                        raise HTTPException(
                            status_code=400,
                            detail="Complete Step 2 (Invoice Details) and save the Invoice before saving Product Entry.",
                        )
                    parent_d = old_inv_d or _safe_json(parent_inv_rec.payload_json)
                    parent_lr_id = entity.get("lrid") or parent_d.get("lrid")
                    parent_lr_rec = (
                        db.query(QuantoRecord)
                        .filter(QuantoRecord.service == "LrentryService", QuantoRecord.id == int(parent_lr_id))
                        .first()
                        if parent_lr_id
                        else None
                    )
                    if not parent_lr_rec or not is_lr_entry_complete(_safe_json(parent_lr_rec.payload_json)) or not is_invoice_complete(parent_d):
                        raise HTTPException(
                            status_code=400,
                            detail="Complete Transport Entry (Step 1) and Invoice Details (Step 2) before saving Product Entry.",
                        )
                    entity["id"] = parent_inv_rec.id
                    entity["lrid"] = parent_lr_rec.id
                    entity["lrentryno"] = entity.get("lrentryno") or parent_d.get("lrentryno") or parent_lr_rec.doc_no
                    entity["lrno"] = entity.get("lrno") or parent_d.get("lrno") or _safe_json(parent_lr_rec.payload_json).get("lrno") or ""
                    entity["lrnoInfo"] = entity.get("lrnoInfo") or entity["lrno"]
                    entity["lrexpense"] = entity.get("lrexpense") if entity.get("lrexpense") is not None else parent_d.get("lrexpense", 0)
                    entity["workflow_source"] = "lr_workflow"
                    entity["statusid"] = 2
                if entity.get("companyid") in (None, "", 0, "0"):
                    entity["companyid"] = old_inv_d.get("companyid") or 1
                if not str(entity.get("invoiceno") or "").strip():
                    entity["invoiceno"] = old_inv_d.get("invoiceno") or f"GRN/26-27/{len(existing_inv_rows) + 1:04d}"
            else:
                if not is_dp and not is_grn and not is_clone:
                    parent_lr_id = entity.get("lrid")
                    parent_lr_rec = (
                        db.query(QuantoRecord)
                        .filter(QuantoRecord.service == "LrentryService", QuantoRecord.id == int(parent_lr_id))
                        .first()
                        if parent_lr_id
                        else None
                    )
                    if not parent_lr_rec or not is_lr_entry_complete(_safe_json(parent_lr_rec.payload_json)):
                        raise HTTPException(
                            status_code=400,
                            detail="Complete Step 1 (Transport Entry) before saving Invoice Details.",
                        )
                    lr_d = _safe_json(parent_lr_rec.payload_json)
                    entity["lrid"] = parent_lr_rec.id
                    entity["lrentryno"] = entity.get("lrentryno") or lr_d.get("lrentryno") or parent_lr_rec.doc_no
                    entity["lrno"] = entity.get("lrno") or entity.get("lrnoInfo") or lr_d.get("lrno") or ""
                    entity["lrnoInfo"] = entity.get("lrnoInfo") or entity["lrno"]
                    if entity.get("lrexpense") in (None, "", 0, "0"):
                        entity["lrexpense"] = round(float(lr_d.get("freightcharge") or 0) + float(lr_d.get("loadingcharge") or 0), 2)
                    entity["workflow_source"] = "lr_workflow"
                    entity["statusid"] = 2
                    if entity.get("companyid") in (None, "", 0, "0"):
                        raise HTTPException(status_code=400, detail="Company is required")
                    ent_chk = _parse_date_safe(entity.get("entrydate"))
                    inv_chk = _parse_date_safe(entity.get("invoicedate"))
                    if not inv_chk:
                        raise HTTPException(status_code=400, detail="Invoice Date is required")
                    if not ent_chk:
                        raise HTTPException(status_code=400, detail="Entry Date is required")
                    if ent_chk < inv_chk:
                        raise HTTPException(status_code=400, detail="Entry Date must be greater than or equal to Invoice Date")
                    if float(entity.get("totalamount") or 0) <= 0 and float(entity.get("baseamount") or 0) <= 0 and len(list(entity.get("Lrinvoicetaxitems") or [])) == 0 and len(list(entity.get("Items") or [])) == 0:
                        raise HTTPException(status_code=400, detail="Add invoice amount/tax items before saving Invoice Details")
                    if not entity.get("id"):
                        invno_norm = str(entity.get("invoiceno") or "").strip().lower()
                        for er in existing_inv_rows:
                            ed = _safe_json(er.payload_json)
                            if str(ed.get("lrid") or "") == str(parent_lr_rec.id) and str(ed.get("invoiceno") or "").strip().lower() == invno_norm:
                                raise HTTPException(
                                    status_code=400,
                                    detail=f"Invoice No '{entity.get('invoiceno')}' already exists for this Transport Entry.",
                                )
                if entity.get("companyid") in (None, "", 0, "0"):
                    raise HTTPException(status_code=400, detail="Company is required")
                if entity.get("suppliercompanyid") in (None, "", 0, "0") and entity.get("supplierid") in (None, "", 0, "0"):
                    raise HTTPException(status_code=400, detail="Supplier is required")
                if not str(entity.get("invoiceno") or "").strip():
                    raise HTTPException(status_code=400, detail="Invoice No is required")
            if not str(entity.get("invoiceentryno") or "").strip():
                existing_count = db.query(QuantoRecord).filter(QuantoRecord.service == "LrinvoiceService").count()
                entity["invoiceentryno"] = f"INV-2627-{existing_count + 1:04d}"
            sup_id = entity.get("suppliercompanyid") or entity.get("supplierid")
            entity["suppliercompanyid"] = int(sup_id) if sup_id not in (None, "", 0, "0") else None
            entity["supplierid"] = entity["suppliercompanyid"]
            if entity["suppliercompanyid"]:
                sup = db.query(Supplier).filter(Supplier.id == int(entity["suppliercompanyid"])).first()
                if sup:
                    if not str(entity.get("suppliername") or "").strip():
                        entity["suppliername"] = sup.name
                    if not str(entity.get("suppliercompany") or "").strip():
                        entity["suppliercompany"] = sup.name
                    if not str(entity.get("suppliercompanyname") or "").strip():
                        entity["suppliercompanyname"] = sup.name
                    if not str(entity.get("suppliercityname") or "").strip():
                        entity["suppliercityname"] = sup.city or ""
                    if not str(entity.get("suppliergstno") or "").strip():
                        entity["suppliergstno"] = sup.gstin
            ent_dt = _parse_date_safe(entity.get("entrydate")) or datetime.now(timezone.utc).date()
            inv_dt = _parse_date_safe(entity.get("invoicedate")) or datetime.now(timezone.utc).date()
            entity["entrydate"] = _format_ddmmyyyy(ent_dt)
            entity["invoicedate"] = _format_ddmmyyyy(inv_dt)
            entity["Lrinvoicetaxitems"] = list(entity.get("Lrinvoicetaxitems") or old_inv_d.get("Lrinvoicetaxitems") or [])
            if is_items_save:
                line_items = list(entity.get("Lrinvoiceitems") or [])
                entity["Lrinvoiceitems"] = line_items
                # Preserve Step 2 Invoice Details history array (never overwrite Items with product rows)
                old_hist = [
                    it for it in list(old_inv_d.get("Items") or [])
                    if isinstance(it, dict) and not (it.get("productid") and not it.get("invoiceno"))
                ]
                entity["Items"] = old_hist if old_hist else [
                    it for it in list(entity.get("Items") or [])
                    if isinstance(it, dict) and not (it.get("productid") and not it.get("invoiceno"))
                ]
                sum_base = sum(float(li.get("amount") or 0) for li in line_items)
                sum_disc = sum(float(li.get("purchasetotaldiscount") or 0) for li in line_items)
                sum_tax = sum(float(li.get("purchasetax") or 0) for li in line_items)
                sum_qty = sum(float(li.get("buyingqty") or 0) for li in line_items)
                entity["baseamount"] = round(sum_base, 2)
                entity["discount"] = round(sum_disc, 2)
                entity["taxamount"] = round(sum_tax, 2)
                entity["noofpieces"] = int(round(sum_qty))
                if entity.get("bundles") not in (None, "", 0, "0"):
                    entity["noofbundle"] = entity["bundles"]
                    entity["noofbundels"] = entity["bundles"]
                elif entity.get("noofbundle") not in (None, "", 0, "0"):
                    entity["noofbundels"] = entity["noofbundle"]
                    entity["bundles"] = entity["noofbundle"]
                entity["totalamount"] = round(
                    sum_base - (sum_disc if entity.get("isinclusivediscount") else 0) + sum_tax + float(entity.get("otheramount") or 0) + float(entity.get("additionalamount") or 0) + float(entity.get("additionaltax") or 0),
                    2,
                )
                entity["modifiedon"] = datetime.now(timezone.utc).strftime("%d-%m-%Y %H:%M")
                entity["modifieduser"] = "SVS Admin"
            else:
                incoming_hist = list(entity.get("Items") or [])
                entity["Items"] = incoming_hist if incoming_hist else list(old_inv_d.get("Items") or [])
                incoming_line_items = entity.get("Lrinvoiceitems")
                if isinstance(incoming_line_items, list) and len(incoming_line_items) > 0:
                    entity["Lrinvoiceitems"] = list(incoming_line_items)
                else:
                    # Preserve previously saved Product Entry rows when Step 2 Invoice Details is edited
                    entity["Lrinvoiceitems"] = list(old_inv_d.get("Lrinvoiceitems") or [])
            entity["status"] = entity.get("status") or "Entered"
            entity["statusname"] = entity.get("statusname") or "Entered"
            entity["user_created"] = True

        if svc.lower() == "lrinvoicereturnservice":
            if entity.get("companyid") in (None, "", 0, "0"):
                raise HTTPException(status_code=400, detail="Company is required")
            if entity.get("locationid") in (None, "", 0, "0"):
                raise HTTPException(status_code=400, detail="Stock Location is required")
            ret_items = list(entity.get("Lrinvoicereturnitems") or [])
            if len(ret_items) == 0:
                raise HTTPException(status_code=400, detail="Add at least one return item before saving")
            if not str(entity.get("returnno") or "").strip():
                cnt = db.query(QuantoRecord).filter(QuantoRecord.service == "LrinvoicereturnService").count()
                entity["returnno"] = f"DN-2627-{cnt + 1:04d}"
            r_dt = _parse_date_safe(entity.get("returndate") or entity.get("ReturnDate")) or datetime.now(timezone.utc).date()
            entity["returndate"] = _format_ddmmyyyy(r_dt)
            if entity.get("lrdate"):
                l_dt = _parse_date_safe(entity.get("lrdate"))
                if l_dt:
                    entity["lrdate"] = _format_ddmmyyyy(l_dt)

            sum_amt = 0.0
            sum_disc = 0.0
            sum_tax = 0.0
            sum_qty = 0.0
            grp_map: dict[str, dict[str, Any]] = {}
            for idx, it in enumerate(ret_items):
                q = float(it.get("qty") or 0)
                rt = float(it.get("rate") or 0)
                base = round(q * rt, 2)
                dp = float(it.get("discountpercentage") or 0)
                disc = float(it.get("discount")) if it.get("discount") not in (None, "") else round((base * dp) / 100, 2)
                tp = float(it.get("taxpercentage") or 0)
                taxable = max(0.0, round(base - disc, 2))
                tax_v = round((taxable * tp) / 100, 2)
                net = round(taxable + tax_v, 2)
                it["sno"] = idx + 1
                it["tax"] = tax_v
                it["discount"] = round(disc, 2)
                it["amount"] = net
                sum_amt += base
                sum_disc += disc
                sum_tax += tax_v
                sum_qty += q
                sname = str(it.get("suppliername") or "Supplier")
                if sname not in grp_map:
                    grp_map[sname] = {
                        "supplierid": it.get("supplierid") or 0,
                        "suppliername": sname,
                        "isinterstatesale": bool(it.get("isinterstatesale")),
                        "qty": 0.0,
                    }
                grp_map[sname]["qty"] = round(grp_map[sname]["qty"] + q, 2)

            tax_rate_map = {str(t["id"]): float(t.get("percentage") or 0) for t in STATIC_REF_LISTS.get("PURCHASETAX", [])}
            fr_amt = float(entity.get("freightamt") or 0)
            fr_pct = tax_rate_map.get(str(entity.get("freighttaxid") or ""), 0.0)
            fr_tax = round((fr_amt * fr_pct) / 100, 2)
            pack_chg = float(entity.get("packingcharge") or 0)
            entity["amount"] = round(sum_amt, 2)
            entity["discount"] = round(sum_disc, 2)
            entity["tax"] = round(sum_tax, 2)
            entity["freighttaxamt"] = fr_tax
            entity["qty"] = round(sum_qty, 2)
            entity["piece"] = round(sum_qty, 2)
            entity["total"] = round((sum_amt - sum_disc) + sum_tax + fr_amt + fr_tax + pack_chg, 2)
            entity["Lrinvoicereturnitems"] = ret_items
            entity["Lrinvoicereturngroups"] = list(grp_map.values())
            entity["createdusername"] = entity.get("createdusername") or "SVS Admin"
            entity["status"] = entity.get("status") if entity.get("status") is not None else 0
            entity["statusname"] = entity.get("statusname") or "Entered"
            entity["user_created"] = True

        if svc.lower() in ("lrissueservice", "issuelrservice"):
            if entity.get("collectingby") in (None, "", 0, "0"):
                raise HTTPException(status_code=400, detail="Collected By is required")
            lr_list = list(entity.get("lrissuelist") or [])
            if len(lr_list) == 0:
                raise HTTPException(status_code=400, detail="Add at least one LR / Entry item before saving")
            if not str(entity.get("issueno") or "").strip():
                next_auto_iss = consume_next_autonumber(
                    db,
                    "lrissue.issueno",
                    companyid=int(entity.get("companyid") or 12),
                )
                existing_count = (
                    db.query(QuantoRecord)
                    .filter(QuantoRecord.service.in_(["LrissueService", "IssuelrService"]))
                    .count()
                )
                entity["issueno"] = next_auto_iss or f"ISS-2627-{existing_count + 1:04d}"
            is_dt = _parse_date_safe(entity.get("issuedate")) or datetime.now(timezone.utc).date()
            entity["issuedate"] = _format_ddmmyyyy(is_dt)
            entity["lrissuelist"] = lr_list
            entity["noofbundels"] = round(sum(float(x.get("noofbundels") or 0) for x in lr_list), 2)
            entity["noofboxes"] = round(sum(float(x.get("noofboxes") or 0) for x in lr_list), 2)
            entity["noofpieces"] = round(sum(float(x.get("noofpieces") or 0) for x in lr_list), 2)
            entity["weight"] = round(sum(float(x.get("weight") or 0) for x in lr_list), 2)
            entity["frieghtcharges"] = round(sum(float(x.get("totalamount") or 0) for x in lr_list), 2)
            entity["status"] = entity.get("status") or "Issued"
            entity["statusname"] = entity.get("statusname") or "Issued"
            entity["user_created"] = True

        if svc.lower() == "agentservice":
            raw_ag_gst = entity.get("gstno") or entity.get("tinanddate") or entity.get("gstin") or ""
            if str(raw_ag_gst).strip():
                validated_ag_gst = validate_gstin_or_raise(raw_ag_gst, db, required=False)
                entity["gstno"] = validated_ag_gst
                entity["tinanddate"] = validated_ag_gst

        if svc.lower() in ("productservice", "productsservice"):
            pname = str(entity.get("name") or "").strip()
            if not pname:
                raise HTTPException(status_code=400, detail="Product Name is required")
            raw_pcode = str(entity.get("code") or "").strip().upper()
            if raw_pcode:
                pcode = raw_pcode
            else:
                auto_pcode = consume_next_autonumber(
                    db,
                    "products.code",
                    companyid=int(entity.get("prodcompanyid") or 12),
                )
                pcode = auto_pcode or f"PRD-{int(datetime.now(timezone.utc).timestamp()) % 100000}"

            tax_pct_by_id: dict[int, float] = {
                int(t["id"]): float(t.get("percentage") or 0)
                for t in STATIC_REF_LISTS.get("SALESTAX", [])
                if t.get("id") is not None
            }
            for tr in db.query(QuantoRecord).filter(QuantoRecord.service.ilike("TaxService")).all():
                try:
                    td = json.loads(tr.payload_json or "{}")
                    tid = int(td.get("id") or 0)
                    if tid > 0 and td.get("taxpercentage") is not None:
                        tax_pct_by_id[tid] = float(td["taxpercentage"])
                except Exception:
                    pass
            stax_id = int(entity.get("salestaxid") or 1)
            gst_val = float(
                tax_pct_by_id[stax_id]
                if stax_id in tax_pct_by_id
                else (entity.get("gst_rate") if entity.get("gst_rate") not in (None, "") else 5.0)
            )
            hsn_val = str(entity.get("hsncode") or entity.get("hsn") or "5007").strip()
            pid = int(entity.get("id") or 0)
            prod_obj = db.query(Product).filter(Product.id == pid).first() if pid > 0 else None
            if not prod_obj:
                existing_code = db.query(Product).filter(Product.code == pcode).first()
                if existing_code:
                    pcode = f"{pcode}-{int(datetime.now(timezone.utc).timestamp()) % 1000}"
                prod_obj = Product(
                    code=pcode,
                    name=pname,
                    category="Textile",
                    hsn_code=hsn_val,
                    cost_price=float(entity.get("basebuyingprice") or 0),
                    selling_price=float(entity.get("sellingprice") or 0),
                    mrp=float(entity.get("mrp") or 0),
                    gst_rate=gst_val,
                    stock_qty=int(entity.get("stockqty") or 0),
                    barcode=str(entity.get("barcode") or pcode),
                )
                db.add(prod_obj)
                db.flush()
            else:
                prod_obj.code = pcode
                prod_obj.name = pname
                prod_obj.hsn_code = hsn_val
                prod_obj.gst_rate = gst_val
                if entity.get("basebuyingprice") not in (None, ""):
                    prod_obj.cost_price = float(entity.get("basebuyingprice"))
                if entity.get("sellingprice") not in (None, ""):
                    prod_obj.selling_price = float(entity.get("sellingprice"))
                if entity.get("mrp") not in (None, ""):
                    prod_obj.mrp = float(entity.get("mrp"))
                if entity.get("barcode") not in (None, ""):
                    prod_obj.barcode = str(entity.get("barcode")).strip()
            prof_rec = (
                db.query(QuantoRecord)
                .filter(QuantoRecord.service == "ProductProfile", QuantoRecord.doc_no == str(prod_obj.id))
                .first()
            )
            old_prof = {}
            if prof_rec:
                try:
                    old_prof = json.loads(prof_rec.payload_json or "{}")
                except Exception:
                    old_prof = {}
            merged_p = {
                **old_prof,
                **entity,
                "id": int(prod_obj.id),
                "code": prod_obj.code,
                "name": prod_obj.name,
                "hsncode": prod_obj.hsn_code,
                "salestaxid": stax_id,
                "purchasetaxid": int(entity.get("purchasetaxid") or old_prof.get("purchasetaxid") or stax_id),
                "gst_rate": prod_obj.gst_rate,
                "user_created": True,
            }
            if prof_rec:
                prof_rec.payload_json = json.dumps(merged_p)
                prof_rec.updated_at = datetime.now(timezone.utc)
            else:
                db.add(
                    QuantoRecord(
                        service="ProductProfile",
                        doc_no=str(prod_obj.id),
                        status="Active",
                        payload_json=json.dumps(merged_p),
                    )
                )
            db.commit()
            db.refresh(prod_obj)
            return {"success": True, "Item": merged_p, "id": prod_obj.id}

        if svc.lower() in ("brandservice", "taxservice"):
            mname = str(entity.get("name") or "").strip()
            if not mname:
                raise HTTPException(status_code=400, detail="Name is required")

        raw_rec_id = entity.get("id")
        try:
            rec_id = int(float(raw_rec_id)) if raw_rec_id not in (None, "", 0, "0") else 0
        except Exception:
            rec_id = 0
        doc_no = (
            entity.get("returnno")
            or entity.get("issueno")
            or entity.get("lrentryno")
            or entity.get("entryno")
            or entity.get("invoiceno")
            or entity.get("voucherno")
            or entity.get("pono")
            or entity.get("lrno")
            or entity.get("code")
            or entity.get("name")
            or f"QT-{int(datetime.now(timezone.utc).timestamp()) % 100000}"
        )
        saved_rec = None
        if rec_id > 0:
            rec = db.query(QuantoRecord).filter(QuantoRecord.id == rec_id).first()
            if rec:
                try:
                    old_ent = json.loads(rec.payload_json or "{}")
                    if svc.lower() == "lrentryservice" and old_ent.get("workflow") and not entity.get("workflow"):
                        entity["workflow"] = old_ent["workflow"]
                    entity = {**old_ent, **entity}
                except Exception:
                    pass
                entity["id"] = rec.id
                rec.doc_no = str(doc_no)
                rec.status = str(entity.get("statusname") or entity.get("status") or "Saved")
                rec.payload_json = json.dumps(entity)
                rec.updated_at = datetime.now(timezone.utc)
                db.commit()
                db.refresh(rec)
                saved_rec = rec

        if saved_rec is None:
            saved_rec = QuantoRecord(
                service=svc,
                doc_no=str(doc_no),
                status=str(entity.get("statusname") or entity.get("status") or "Saved"),
                payload_json=json.dumps(entity),
            )
            db.add(saved_rec)
            db.commit()
            db.refresh(saved_rec)
            entity["id"] = saved_rec.id
            if svc.lower() == "lrinvoiceservice" and isinstance(entity.get("Items"), list) and len(entity["Items"]) == 1 and isinstance(entity["Items"][0], dict):
                first_id = entity["Items"][0].get("id")
                if not first_id or (isinstance(first_id, (int, float)) and int(first_id) > 1_000_000_000):
                    entity["Items"][0]["id"] = saved_rec.id
            saved_rec.payload_json = json.dumps(entity)
            db.commit()
            db.refresh(saved_rec)

        wf_state = None
        if svc.lower() == "lrentryservice":
            lr_d_saved = _safe_json(saved_rec.payload_json)
            linked_inv = _find_linked_invoice(db, saved_rec.id, lr_entry_no=str(lr_d_saved.get("lrentryno") or saved_rec.doc_no or ""))
            sync_lr_record_workflow_meta(db, saved_rec, linked_inv)
            _sync_inbox_from_lr_and_invoice(db, lr_rec=saved_rec, inv_rec=linked_inv)
            set_active_cursor(db, saved_rec.id, linked_inv.id if linked_inv else None)
            wf_state = evaluate_transport_workflow(db, lr_id=saved_rec.id, invoice_id=linked_inv.id if linked_inv else None)
        elif svc.lower() == "lrinvoiceservice":
            if entity.get("lrid") and not entity.get("isdirectpurchase") and not entity.get("is_grn"):
                lr_rec_parent = db.query(QuantoRecord).filter(QuantoRecord.service == "LrentryService", QuantoRecord.id == int(entity["lrid"])).first()
                if lr_rec_parent:
                    sync_lr_record_workflow_meta(db, lr_rec_parent, saved_rec)
                    _sync_inbox_from_lr_and_invoice(db, lr_rec=lr_rec_parent, inv_rec=saved_rec)
                    set_active_cursor(db, lr_rec_parent.id, saved_rec.id)
                    wf_state = evaluate_transport_workflow(db, lr_id=lr_rec_parent.id, invoice_id=saved_rec.id)
                else:
                    _sync_inbox_from_lr_and_invoice(db, lr_rec=None, inv_rec=saved_rec)
            else:
                _sync_inbox_from_lr_and_invoice(db, lr_rec=None, inv_rec=saved_rec)
        elif svc.lower() in ("courierservice", "issuelrservice", "lrissueservice", "receiptlrservice"):
            fb_type = {"courierservice": 2, "issuelrservice": 3, "lrissueservice": 3, "receiptlrservice": 4}.get(svc.lower(), 1)
            inbox_item = _normalize_inbox_payload(entity, db, fallback_type_id=fb_type)
            inbox_item["user_created"] = True
            inbox_item["source_service"] = svc
            inbox_item["source_record_id"] = saved_rec.id
            inbox_item["referenceid"] = saved_rec.id
            if not inbox_item.get("lrentryno"):
                inbox_item["lrentryno"] = str(doc_no)
            existing_inbox = (
                db.query(QuantoRecord)
                .filter(QuantoRecord.service == "InboxService", QuantoRecord.doc_no == str(doc_no))
                .first()
            )
            if existing_inbox:
                existing_inbox.status = inbox_item["statusname"]
                existing_inbox.payload_json = json.dumps(inbox_item)
                existing_inbox.updated_at = datetime.now(timezone.utc)
            else:
                db.add(
                    QuantoRecord(
                        service="InboxService",
                        doc_no=str(doc_no),
                        status=inbox_item["statusname"],
                        payload_json=json.dumps(inbox_item),
                    )
                )
            db.commit()

        res = dict(entity)
        res["id"] = saved_rec.id
        return {"success": True, "Item": res, "id": saved_rec.id, **({"workflow": wf_state} if wf_state else {})}

    if act == "delete":
        raw_ids = payload.get("ids") or []
        if not isinstance(raw_ids, list):
            raw_ids = [raw_ids]
        rec_id = payload.get("id") or (payload.get("Item") or {}).get("id")
        if rec_id is not None and str(rec_id).strip() != "":
            raw_ids = [rec_id]
        id_ints = [int(x) for x in raw_ids if x is not None and str(x).strip() != ""]
        if svc.lower() in ("productservice", "productsservice") and id_ints:
            from .models import InvoiceItem
            for pid_d in id_ints:
                used = (
                    db.query(InvoiceItem).filter(InvoiceItem.product_id == pid_d).first()
                    or db.query(StockMovement).filter(StockMovement.product_id == pid_d).first()
                )
                if used:
                    raise HTTPException(status_code=400, detail="Cannot delete product with existing transactions")
                db.query(QuantoRecord).filter(
                    QuantoRecord.service == "ProductProfile",
                    QuantoRecord.doc_no == str(pid_d),
                ).delete(synchronize_session=False)
                db.query(Product).filter(Product.id == pid_d).delete(synchronize_session=False)
            db.commit()
            return {"success": True}
        if id_ints:
            db.query(QuantoRecord).filter(QuantoRecord.id.in_(id_ints)).delete(synchronize_session=False)
            if svc.lower() in ("courierservice", "lrentryservice", "lrinvoiceservice", "issuelrservice", "lrissueservice"):
                inbox_rows = db.query(QuantoRecord).filter(QuantoRecord.service == "InboxService").all()
                for ir in inbox_rows:
                    try:
                        ip = json.loads(ir.payload_json or "{}")
                        if str(ip.get("source_service") or "").lower() == svc.lower() and ip.get("source_record_id") in id_ints:
                            db.delete(ir)
                        elif svc.lower() == "lrinvoiceservice" and ip.get("invoiceid") in id_ints and ip.get("lrid"):
                            lr_r = db.query(QuantoRecord).filter(QuantoRecord.service == "LrentryService", QuantoRecord.id == int(ip["lrid"])).first()
                            if lr_r:
                                sync_lr_record_workflow_meta(db, lr_r, None)
                                _sync_inbox_from_lr_and_invoice(db, lr_rec=lr_r, inv_rec=None)
                    except Exception:
                        pass
            if svc.lower() == "lrentryservice":
                cur_wf = get_active_cursor(db)
                if cur_wf["active_lr_id"] in id_ints:
                    set_active_cursor(db, None, None)
            elif svc.lower() == "lrinvoiceservice":
                cur_wf = get_active_cursor(db)
                if cur_wf["active_invoice_id"] in id_ints:
                    set_active_cursor(db, cur_wf["active_lr_id"], None)
            db.commit()
        return {"success": True}

    return {"success": True, "service": svc, "action": action, "data": []}


@router.post("/file/upload-dataurl")
def upload_quanto_file_dataurl(
    payload: dict[str, Any] = Body(default={}),
    db: Session = Depends(get_db),
):
    fname = str(payload.get("filename") or "attachment.png")
    data_url = str(payload.get("dataUrl") or "")
    fkey = store_data_url_if_needed(db, data_url, fallback_name=fname)
    if not fkey:
        raise HTTPException(status_code=400, detail="File payload is required")
    return {
        "success": True,
        "fileKey": fkey,
        "filename": fname,
        "contentType": payload.get("contentType") or "image/png",
        "showUrl": f"/api/quanto/file/Show/1/{fkey}",
        "thumbnailUrl": f"/api/quanto/file/Thumbnail/1/{fkey}",
    }


@router.get("/file/Show/{org_id}/{file_key}")
def show_quanto_file(org_id: int, file_key: str, db: Session = Depends(get_db)):
    path, ctype, orig_name = resolve_uploaded_file_path(db, file_key)
    return FileResponse(path, media_type=ctype, filename=orig_name)


@router.get("/file/Thumbnail/{org_id}/{file_key}")
def thumb_quanto_file(org_id: int, file_key: str, db: Session = Depends(get_db)):
    from fastapi.responses import Response
    path, ctype, orig_name = resolve_uploaded_file_path(db, file_key)
    if str(ctype).startswith("image/"):
        return FileResponse(path, media_type=ctype, filename=orig_name)
    ext = path.suffix.upper().lstrip(".") or "FILE"
    svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="60" height="60" viewBox="0 0 60 60">'
        f'<rect width="60" height="60" rx="4" fill="#eef2f7" stroke="#cbd5e1"/>'
        f'<text x="30" y="34" font-family="Arial,sans-serif" font-size="12" font-weight="bold" '
        f'text-anchor="middle" fill="#004456">{ext[:5]}</text></svg>'
    )
    return Response(content=svg, media_type="image/svg+xml")


@router.get("/service/RetailReportService/Cashierstatus/{location_id}/{counter_id}")
def get_cashier_status(location_id: int, counter_id: int):
    return {"valid": True, "locationid": location_id, "counterid": counter_id, "message": "Counter open"}


@router.get("/service/AnalyserService/ImagePDFGeneration/{pdf_id}")
def get_analytical_pdf(pdf_id: str):
    from fastapi.responses import Response
    pdf_bytes = (
        b"%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n"
        b"2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n"
        b"3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] >> endobj\n"
        b"xref\n0 4\n0000000000 65535 f \ntrailer << /Size 4 /Root 1 0 R >>\nstartxref\n0\n%%EOF\n"
    )
    return Response(content=pdf_bytes, media_type="application/pdf", headers={"Content-Disposition": f"attachment; filename=images_{pdf_id}.pdf"})


def _build_sys_cmd_download_response(cmd_key: str, org_id: int, authorization: str | None, db: Session) -> Response:
    assert_system_command_authorized(authorization, db)
    data_bytes, filename, mime_type = generate_file_download(cmd_key, org_id, db)
    return Response(
        content=data_bytes,
        media_type=mime_type,
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Access-Control-Expose-Headers": "Content-Disposition",
        },
    )


@router.post("/file/UploadSchema/{org_id}")
def upload_schema_file(
    org_id: int,
    payload: dict[str, Any] = Body(default={}),
    authorization: str | None = Header(default=None),
    db: Session = Depends(get_db),
):
    import base64
    assert_system_command_authorized(authorization, db)
    fname = str(payload.get("filename") or "schema.json")
    data_url = str(payload.get("dataUrl") or "")
    if not data_url:
        raise HTTPException(status_code=400, detail="Schema file payload is required")
    try:
        header, b64_part = data_url.split(",", 1)
        ctype = header.split(";")[0].replace("data:", "").strip() or "text/plain"
        raw_bytes = base64.b64decode(b64_part)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Invalid schema file payload: {exc}") from exc
    rec = store_file_bytes(
        db,
        fname,
        raw_bytes,
        content_type=ctype,
        org_id=org_id,
        allowed_exts={".json", ".sql", ".txt"},
    )
    return {
        "success": True,
        "fileKey": rec.file_key,
        "filename": rec.original_name,
        "contentType": rec.content_type,
    }


@router.get("/file/DownloadSchema/{org_id}")
def download_schema_file(org_id: int, authorization: str | None = Header(default=None), db: Session = Depends(get_db)):
    return _build_sys_cmd_download_response("DownloadSchema", org_id, authorization, db)


@router.get("/file/UpgradeSchema/{org_id}/{file_key}")
def upgrade_schema_difference_file(
    org_id: int,
    file_key: str,
    authorization: str | None = Header(default=None),
    db: Session = Depends(get_db),
):
    assert_system_command_authorized(authorization, db)
    path, _ctype, orig_name = resolve_uploaded_file_path(db, file_key)
    data_bytes, filename, mime_type = generate_schema_difference(org_id, str(path), orig_name, db)
    return Response(
        content=data_bytes,
        media_type=mime_type,
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Access-Control-Expose-Headers": "Content-Disposition",
        },
    )


@router.get("/file/RangeTaxSalesLossList/{org_id}")
def download_range_sales_loss(org_id: int, authorization: str | None = Header(default=None), db: Session = Depends(get_db)):
    return _build_sys_cmd_download_response("RangeTaxSalesLossList", org_id, authorization, db)


@router.get("/file/CSV/{org_id}/CuttingBarcode")
def download_cutting_barcode(org_id: int, authorization: str | None = Header(default=None), db: Session = Depends(get_db)):
    return _build_sys_cmd_download_response("CuttingBarcode", org_id, authorization, db)


@router.get("/file/RunningSQL/{org_id}")
def download_running_sql(org_id: int, authorization: str | None = Header(default=None), db: Session = Depends(get_db)):
    return _build_sys_cmd_download_response("RunningSQL", org_id, authorization, db)


@router.get("/file/UANSyncNegativeStock/{org_id}")
def download_uan_sync_negative_stock(org_id: int, authorization: str | None = Header(default=None), db: Session = Depends(get_db)):
    return _build_sys_cmd_download_response("UANSyncNegativeStock", org_id, authorization, db)


@router.get("/file/DownloadOnlineCatelog/{org_id}")
def download_qt_kart_master(org_id: int, authorization: str | None = Header(default=None), db: Session = Depends(get_db)):
    return _build_sys_cmd_download_response("DownloadOnlineCatelog", org_id, authorization, db)


@router.get("/file/TriggerSchedule/{org_id}")
def download_trigger_schedule(org_id: int, authorization: str | None = Header(default=None), db: Session = Depends(get_db)):
    return _build_sys_cmd_download_response("TriggerSchedule", org_id, authorization, db)


@router.get("/file/TriggerDayend/{org_id}")
def download_trigger_dayend(org_id: int, authorization: str | None = Header(default=None), db: Session = Depends(get_db)):
    return _build_sys_cmd_download_response("TriggerDayend", org_id, authorization, db)


@router.get("/file/OnlineStockSync/{org_id}")
def download_online_stock_sync(org_id: int, authorization: str | None = Header(default=None), db: Session = Depends(get_db)):
    return _build_sys_cmd_download_response("OnlineStockSync", org_id, authorization, db)


@router.get("/file/SyncB2BDesign/{org_id}")
def download_sync_b2b_design(org_id: int, authorization: str | None = Header(default=None), db: Session = Depends(get_db)):
    return _build_sys_cmd_download_response("SyncB2BDesign", org_id, authorization, db)

