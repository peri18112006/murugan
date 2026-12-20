"""Backend handlers and reference catalogs for Setting / Auto Number Configuration."""

from __future__ import annotations

import json
from datetime import date, datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import HTTPException
from sqlalchemy import text
from sqlalchemy.orm import Session

from .models import AuditLog, Customer, Invoice, Product, QuantoRecord, Supplier
from .transport_workflow import get_active_cursor


# Exact 79-item NumberType list from original Quanto NumberConfigurationController
QUANTO_NUMBER_TYPES: List[Dict[str, str]] = [
    {"id": "lrinvoicereturn.returnno", "name": "Debit Note"},
    {"id": "bill.billno", "name": "Bill No"},
    {"id": "gstbill.billno", "name": "GST - Bill No"},
    {"id": "bill.deliveryno", "name": "Delivery No"},
    {"id": "delivery.altationno", "name": "Altation No"},
    {"id": "lrreceived.receiptno", "name": "LR Received Receipt No"},
    {"id": "billreturn.billno", "name": "Return Bill"},
    {"id": "lrissue.issueno", "name": "LR Issue"},
    {"id": "employee.employeecode", "name": "Employee Code"},
    {"id": "billsettlementmaster.code", "name": "Settlement Master Code"},
    {"id": "bundles.code", "name": "Bundle Code"},
    {"id": "bundletransfer.entryno", "name": "Bundle Transfer Entry No"},
    {"id": "lrinvoice.invoiceentryno", "name": "LR Invoice Entry No"},
    {"id": "lrentry.lrentryno", "name": "LR Entry No"},
    {"id": "lrentry.lrexpenseno", "name": "LR Expense No"},
    {"id": "lrentry.lrintertransfer", "name": "LR Intertransfer No"},
    {"id": "lrinvoicereturn.excessnote", "name": "Supplier Excess Note"},
    {"id": "lrinvoicereturn.creditnote", "name": "Supplier Credit Note"},
    {"id": "lrinvoicereturn.advancenote", "name": "Supplier Advance Note"},
    {"id": "lrinvoicereturn.draft", "name": "Supplier Dr/Cr Draft"},
    {"id": "bommaster.bommastercode", "name": "BOM Master Code"},
    {"id": "invoice.invoiceentryno", "name": "BOM Invoice No"},
    {"id": "agentpayment.receiptno", "name": "Agent Payment Receipt No"},
    {"id": "lrinvoice.designid", "name": "Design ID"},
    {"id": "tailoringorder.orderno", "name": "Tailoring Order No"},
    {"id": "tailoringorder.outwardno", "name": "Tailoring Outward No"},
    {"id": "tailoringorder.inwardno", "name": "Tailoring Inward No"},
    {"id": "tailoringpayment.paymentcode", "name": "Tailoring Payment Code"},
    {"id": "jobworkbill.invoiceno", "name": "Job Work Order No"},
    {"id": "jobworkbillgrn.entryno", "name": "Job Work GRN No"},
    {"id": "mfgsampleorder.entryno", "name": "MFG - Sample Order No"},
    {"id": "mfgworkorder.workorderno", "name": "MFG - Job Work Order No"},
    {"id": "mfgjoborder.joborderno", "name": "MFG - Job Work Order No"},
    {"id": "mfgworkordergrn.entryno", "name": "MFG - Job Work Order GRN No"},
    {"id": "bominvoiceitem.bominwardcode", "name": "BOM Inward Barcode"},
    {"id": "voucher.voucherno", "name": "Voucher No"},
    {"id": "bulkbill.billno", "name": "Bulk Bill No"},
    {"id": "bulkbill.ebillno", "name": "Estimate Bill No"},
    {"id": "splitbarcode.code", "name": "Split Barcode Bundle Code"},
    {"id": "stock.packserial", "name": "Barcode PACK/SERIAL"},
    {"id": "stock.barcode62", "name": "Barcode Alphanumeric"},
    {"id": "billmaster.code", "name": "Bill Master Code"},
    {"id": "customer.code", "name": "Customer Code"},
    {"id": "customer.loyeltyno", "name": "Customer Loyelty Card No"},
    {"id": "giftvoucherseq.code", "name": "Gift Voucher SeqNo"},
    {"id": "customerorder.customerorderno", "name": "Customer Order No"},
    {"id": "products.code", "name": "Product Code"},
    {"id": "stock.barcode36", "name": "Barcode Number & Letter"},
    {"id": "stock.pack10", "name": "Pack Barcode"},
    {"id": "brand.code", "name": "Brand Code"},
    {"id": "STATE.code", "name": "State Code"},
    {"id": "COLOUR.code", "name": "Colour Code"},
    {"id": "STYLE.code", "name": "Style Code"},
    {"id": "CITY.code", "name": "City Code"},
    {"id": "PATTERN.code", "name": "Pattern Code"},
    {"id": "DIVISION.code", "name": "Section Code"},
    {"id": "TYPE.code", "name": "Type Code"},
    {"id": "SIZE.code", "name": "Size Code"},
    {"id": "MATERIAL.code", "name": "Material Code"},
    {"id": "UAN.code", "name": "UAN/G1 Code"},
    {"id": "Mfgbinstorage.UniqueCode", "name": "Bin Number"},
    {"id": "purchaseorder.pono", "name": "Purchase Order Number"},
    {"id": "salesorder.sono", "name": "Sales Order Number"},
    {"id": "supplier.code", "name": "Supplier Code"},
    {"id": "stock.barcode10", "name": "Barcode - Numbers"},
    {"id": "sample.receiptno", "name": "Samples - No"},
    {"id": "folder.receiptno", "name": "Folder - No"},
    {"id": "packingslip.packingno", "name": "Packing Slip - No"},
    {"id": "componentpo.pono", "name": "Component PO Number"},
    {"id": "mfgdesign.designcode", "name": "Mfg - Design code"},
    {"id": "mfgdesign.designitemcode", "name": "Mfg - Design item code"},
    {"id": "items.businesscode", "name": "Item Business Code"},
    {"id": "mfgdesign.uid", "name": "Mfg - UAN sequence"},
    {"id": "mfgdesign.autonumber", "name": "Mfg - Colour/UAN Auto Number"},
    {"id": "billcreditnote.creditnoteno", "name": "Customer Credit Note No"},
    {"id": "supplierpayment.receiptno", "name": "Supplier Payment Receipt No"},
    {"id": "transportpayment.receiptno", "name": "Transport Payment Receipt No"},
    {"id": "SupplierTradeAgreement.itemcode", "name": "Vendor Agreement Code"},
    {"id": "stockdumping.dumpcode", "name": "Stock Dumping Code"},
]

QUANTO_NUMBER_TYPE_MAP: Dict[str, str] = {x["id"]: x["name"] for x in QUANTO_NUMBER_TYPES}

FLOOR_CATALOG: List[Dict[str, Any]] = [
    {"id": 1, "name": "Ground Floor", "locationid": 1},
    {"id": 2, "name": "First Floor", "locationid": 1},
    {"id": 3, "name": "Second Floor", "locationid": 1},
    {"id": 4, "name": "Receiving Bay Floor", "locationid": 2},
    {"id": 5, "name": "Bulk Storage Floor", "locationid": 2},
    {"id": 6, "name": "Bridal Annex Ground Floor", "locationid": 3},
    {"id": 7, "name": "Silk Annex First Floor", "locationid": 3},
]


def _parse_date_iso(val: Any) -> Optional[date]:
    s = str(val or "").strip()
    if not s:
        return None
    for fmt in ("%Y-%m-%d", "%d-%m-%Y", "%Y/%m/%d", "%d/%m/%Y"):
        try:
            return datetime.strptime(s[:10], fmt).date()
        except Exception:
            continue
    return None


def _is_within_window(expiry_enabled: bool, valid_from: Any, expiry_on: Any, ref_date: Optional[date] = None) -> bool:
    if not expiry_enabled:
        return True
    d = ref_date or datetime.now(timezone.utc).date()
    f_dt = _parse_date_iso(valid_from)
    t_dt = _parse_date_iso(expiry_on)
    if f_dt and d < f_dt:
        return False
    if t_dt and d > t_dt:
        return False
    return True


BARCODE_NO_PAD_TYPES = {
    "stock.barcode10",
    "stock.barcode36",
    "stock.barcode62",
    "stock.packserial",
    "stock.pack10",
}


def format_autonumber_preview(cfg: Dict[str, Any], increment: int = 0, ref_date: Optional[date] = None) -> str:
    """Format a preview string honoring Prefix/Suffix expiry windows, Filler, and Length.

    For barcode number types, leading zero-padding is disabled so sequences format as
    <prefix><seq><suffix> (e.g. A1, A2, ..., A10, A11) while other number types retain
    their configured Filler/Length padding.
    """
    raw_prefix = str(cfg.get("prefix") or "")
    raw_suffix = str(cfg.get("suffix") or "")
    prefix_ok = _is_within_window(bool(cfg.get("prefixexpiry")), cfg.get("prefixvalidfrom"), cfg.get("prefixexpiryon"), ref_date)
    suffix_ok = _is_within_window(bool(cfg.get("suffixexpiry")), cfg.get("suffixvalidfrom"), cfg.get("suffixexpiryon"), ref_date)
    active_prefix = raw_prefix if prefix_ok else ""
    active_suffix = raw_suffix if suffix_ok else ""
    seq_val = max(0, int(float(cfg.get("currentidentity") or 0))) + increment
    cfg_type = str(cfg.get("type") or "").strip().lower()
    if cfg_type in BARCODE_NO_PAD_TYPES:
        num_part = str(seq_val)
    else:
        nolength = max(1, int(float(cfg.get("nolength") or 6)))
        raw_filler = str(cfg.get("filler") or "")
        if raw_filler:
            num_part = str(seq_val).rjust(nolength, raw_filler[0])
        else:
            num_part = str(seq_val)
    return f"{active_prefix}{num_part}{active_suffix}"


def acquire_sqlite_write_lock(db: Session) -> None:
    """Acquire an immediate write lock on SQLite so concurrent sequence allocations serialize."""
    try:
        bind = db.get_bind()
        if bind is None or bind.dialect.name != "sqlite":
            return
        if not db.in_transaction():
            db.execute(text("BEGIN IMMEDIATE"))
            return
        # If SQLAlchemy already started a deferred read txn with no writes yet,
        # upgrade only when safe by ending the read-only snapshot first.
        if not db.new and not db.dirty and not db.deleted:
            db.rollback()
            db.execute(text("BEGIN IMMEDIATE"))
    except Exception:
        # Proceed safely if lock upgrade isn't permitted by driver state
        pass


def collect_existing_barcodes(db: Session) -> set[str]:
    """Collect all existing barcodes (lowercased) across invoices and products to prevent duplicates."""
    seen: set[str] = set()
    for (pjson,) in db.query(QuantoRecord.payload_json).filter(QuantoRecord.service == "LrinvoiceService").all():
        try:
            d = json.loads(pjson or "{}")
        except Exception:
            continue
        for li in d.get("Lrinvoiceitems") or []:
            bc = str(li.get("barcode") or "").strip()
            if bc:
                seen.add(bc.lower())
    for (bc,) in db.query(Product.barcode).all():
        s = str(bc or "").strip()
        if s:
            seen.add(s.lower())
    for (pjson,) in (
        db.query(QuantoRecord.payload_json)
        .filter(QuantoRecord.service.in_(["PackbarcodeService", "SplitbarcodehistoryService"]))
        .all()
    ):
        try:
            d = json.loads(pjson or "{}")
        except Exception:
            continue
        for k in ("barcode", "packcode", "code"):
            s = str(d.get(k) or "").strip()
            if s:
                seen.add(s.lower())
    return seen


def _barcode_types_for_mode(barcodemode: Optional[int]) -> List[str]:
    """Map Product barcodemode to preferred Auto Number Configuration types."""
    mode = _to_int(barcodemode, 2) if barcodemode is not None else 2
    if mode == 1:
        return ["stock.barcode36", "stock.barcode10", "stock.barcode62"]
    if mode == 4:
        return ["stock.packserial", "stock.barcode10", "stock.barcode36"]
    if mode == 0:
        return ["stock.barcode10", "stock.barcode36", "stock.barcode62"]
    return ["stock.barcode10", "stock.barcode36", "stock.barcode62", "stock.packserial"]


def resolve_barcode_autonumber_record(
    db: Session,
    companyid: int = 12,
    locationid: Optional[int] = None,
    floorid: Optional[int] = None,
    barcodemode: Optional[int] = None,
) -> Optional[QuantoRecord]:
    """Find the most specific matching active Auto Number Configuration record for barcode generation."""
    seed_default_autonumbers(db)
    preferred_types = _barcode_types_for_mode(barcodemode)
    all_bc_recs = (
        db.query(QuantoRecord)
        .filter(
            QuantoRecord.service.ilike("AutonumberService"),
            QuantoRecord.doc_no.in_(["stock.barcode10", "stock.barcode36", "stock.barcode62", "stock.packserial", "stock.pack10"]),
        )
        .order_by(QuantoRecord.id.asc())
        .all()
    )
    if not all_bc_recs:
        return None

    parsed: List[tuple[QuantoRecord, Dict[str, Any]]] = []
    for r in all_bc_recs:
        try:
            d = json.loads(r.payload_json or "{}")
        except Exception:
            continue
        if d.get("isactive") is False:
            continue
        parsed.append((r, d))

    if not parsed:
        return None

    c_id = _to_int(companyid, 0)
    l_id = _to_int(locationid, 0) if locationid not in (None, "", 0, "0") else 0
    f_id = _to_int(floorid, 0) if floorid not in (None, "", 0, "0") else 0

    for tname in preferred_types:
        cands = [(r, d) for r, d in parsed if str(d.get("type") or r.doc_no) == tname]
        if not cands:
            continue
        if c_id > 0 and l_id > 0 and f_id > 0:
            for r, d in cands:
                if _to_int(d.get("companyid"), 0) == c_id and _to_int(d.get("locationid"), 0) == l_id and _to_int(d.get("floorid"), 0) == f_id:
                    return r
        if c_id > 0 and l_id > 0:
            for r, d in cands:
                if _to_int(d.get("companyid"), 0) == c_id and _to_int(d.get("locationid"), 0) == l_id:
                    return r
        if c_id > 0:
            for r, d in cands:
                if _to_int(d.get("companyid"), 0) == c_id:
                    return r
        return cands[0][0]
    return parsed[0][0]


def allocate_next_barcodes(
    db: Session,
    count: int,
    companyid: int = 12,
    locationid: Optional[int] = None,
    floorid: Optional[int] = None,
    barcodemode: Optional[int] = None,
    existing_barcodes: Optional[set[str]] = None,
) -> tuple[List[str], Dict[str, Any]]:
    """Atomically allocate `count` continuous unique barcodes from Auto Number Configuration.

    Does NOT commit; caller must commit both the invoice/line updates and this sequence
    update in the same database transaction so failures roll back cleanly.
    """
    if count <= 0:
        return [], {}
    chosen = resolve_barcode_autonumber_record(
        db,
        companyid=companyid,
        locationid=locationid,
        floorid=floorid,
        barcodemode=barcodemode,
    )
    if chosen is None:
        raise HTTPException(
            status_code=400,
            detail="No active Barcode Auto Number Configuration found. Configure 'Barcode - Numbers' in Setting / Auto Number Configuration first.",
        )
    try:
        data = json.loads(chosen.payload_json or "{}")
    except Exception:
        raise HTTPException(status_code=500, detail="Invalid Barcode Auto Number Configuration payload.")

    seen = existing_barcodes if existing_barcodes is not None else collect_existing_barcodes(db)
    seq_val = max(0, _to_int(data.get("currentidentity"), 0))
    allocated: List[str] = []

    for _ in range(count):
        attempts = 0
        while True:
            seq_val += 1
            attempts += 1
            if attempts > 100000:
                raise HTTPException(status_code=500, detail="Unable to allocate a unique barcode sequence number.")
            candidate = format_autonumber_preview({**data, "currentidentity": seq_val}, increment=0)
            if not candidate or candidate.lower() in seen:
                continue
            seen.add(candidate.lower())
            allocated.append(candidate)
            break

    data["currentidentity"] = seq_val
    data["formatted_sample"] = format_autonumber_preview(data, increment=1)
    data["modifiedon"] = datetime.now(timezone.utc).isoformat()
    chosen.payload_json = json.dumps(data)
    chosen.updated_at = datetime.now(timezone.utc)
    db.flush()

    meta = {
        "autonumber_id": chosen.id,
        "autonumber_type": str(data.get("type") or chosen.doc_no),
        "prefix": str(data.get("prefix") or ""),
        "suffix": str(data.get("suffix") or ""),
        "nolength": _to_int(data.get("nolength"), 6),
        "filler": str(data.get("filler") or ""),
        "currentidentity": seq_val,
    }
    return allocated, meta


def filter_locations_for_company(
    locations: List[Dict[str, Any]],
    companyid: Optional[int],
) -> List[Dict[str, Any]]:
    """Filter Location dropdown options based on selected Company ID."""
    if companyid is None:
        return locations
    if companyid <= 0:
        return []
    matched = [loc for loc in locations if int(loc.get("companyid") or 12) == int(companyid)]
    if matched:
        return matched
    return locations


def filter_floors_for_location(
    floors: List[Dict[str, Any]],
    locationid: Optional[int],
) -> List[Dict[str, Any]]:
    """Filter Floor dropdown options based on selected Location ID."""
    if locationid is None:
        return floors
    if locationid <= 0:
        return []
    return [fl for fl in floors if int(fl.get("locationid") or 0) == int(locationid)]


def _to_int(val: Any, default: int = 0) -> int:
    try:
        if val in (None, "", "null", "undefined"):
            return default
        return int(float(val))
    except Exception:
        return default


def seed_default_autonumbers(db: Session) -> None:
    """Seed initial Auto Number Configuration rows once from live DB entity counts."""
    marker = (
        db.query(QuantoRecord)
        .filter(QuantoRecord.service == "AutonumberSeedMarker", QuantoRecord.doc_no == "INITIALIZED")
        .first()
    )
    if marker:
        return
    if db.query(QuantoRecord).filter(QuantoRecord.service.ilike("AutonumberService")).count() > 0:
        db.add(QuantoRecord(service="AutonumberSeedMarker", doc_no="INITIALIZED", status="Active", payload_json="{}"))
        db.commit()
        return

    inv_cnt = db.query(Invoice).count()
    prod_cnt = db.query(Product).count()
    cust_cnt = db.query(Customer).count()
    sup_cnt = db.query(Supplier).count()
    lr_cnt = db.query(QuantoRecord).filter(QuantoRecord.service.ilike("LrentryService")).count()
    lri_cnt = db.query(QuantoRecord).filter(QuantoRecord.service.ilike("LrinvoiceService")).count()
    iss_cnt = db.query(QuantoRecord).filter(QuantoRecord.service.in_(["LrissueService", "IssuelrService"])).count()
    out_cnt = db.query(QuantoRecord).filter(QuantoRecord.service.ilike("OutwardService")).count()
    ret_cnt = db.query(QuantoRecord).filter(QuantoRecord.service.ilike("LrinvoicereturnService")).count()

    now_iso = datetime.now(timezone.utc).isoformat()
    initial_configs = [
        {"type": "lrinvoicereturn.returnno", "locationid": 2, "floorid": 4, "prefix": "DN-2627-", "suffix": "", "currentidentity": ret_cnt, "nolength": 4, "filler": "0"},
        {"type": "products.code", "locationid": 1, "floorid": 1, "prefix": "PRD-", "suffix": "", "currentidentity": prod_cnt, "nolength": 4, "filler": "0"},
        {"type": "employee.employeecode", "locationid": 1, "floorid": 1, "prefix": "EMP-", "suffix": "", "currentidentity": 22, "nolength": 4, "filler": "0"},
        {"type": "customer.code", "locationid": 1, "floorid": 1, "prefix": "C-", "suffix": "", "currentidentity": 10100 + cust_cnt, "nolength": 5, "filler": "0"},
        {"type": "lrentry.lrentryno", "locationid": 2, "floorid": 4, "prefix": "LR-2627-", "suffix": "", "currentidentity": lr_cnt, "nolength": 4, "filler": "0"},
        {"type": "lrinvoice.invoiceentryno", "locationid": 2, "floorid": 4, "prefix": "INV-2627-", "suffix": "", "currentidentity": lri_cnt, "nolength": 4, "filler": "0"},
        {"type": "supplier.code", "locationid": 1, "floorid": 1, "prefix": "SUP-", "suffix": "", "currentidentity": 100 + sup_cnt, "nolength": 4, "filler": "0"},
        {"type": "lrissue.issueno", "locationid": 2, "floorid": 4, "prefix": "ISS-2627-", "suffix": "", "currentidentity": iss_cnt, "nolength": 4, "filler": "0"},
        {"type": "billmaster.code", "locationid": 1, "floorid": 1, "prefix": "BM-", "suffix": "", "currentidentity": inv_cnt, "nolength": 5, "filler": "0"},
        {"type": "splitbarcode.code", "locationid": 2, "floorid": 4, "prefix": "SB-", "suffix": "", "currentidentity": 0, "nolength": 5, "filler": "0"},
        {"type": "bill.billno", "locationid": 1, "floorid": 1, "prefix": "SVS-2627-", "suffix": "", "currentidentity": inv_cnt, "nolength": 4, "filler": "0"},
        {"type": "billsettlementmaster.code", "locationid": 1, "floorid": 1, "prefix": "SM-", "suffix": "", "currentidentity": inv_cnt, "nolength": 5, "filler": "0"},
        {"type": "billreturn.billno", "locationid": 1, "floorid": 1, "prefix": "SR-2627-", "suffix": "", "currentidentity": 0, "nolength": 4, "filler": "0"},
        {"type": "bundles.code", "locationid": 2, "floorid": 4, "prefix": "BND-", "suffix": "", "currentidentity": out_cnt, "nolength": 4, "filler": "0"},
        {"type": "lrreceived.receiptno", "locationid": 2, "floorid": 4, "prefix": "LRR-2627-", "suffix": "", "currentidentity": 0, "nolength": 4, "filler": "0"},
        {"type": "stock.barcode10", "locationid": 2, "floorid": 4, "prefix": "8904", "suffix": "", "currentidentity": 10010, "nolength": 7, "filler": "0"},
    ]
    for cfg in initial_configs:
        num_type = cfg["type"]
        desc = QUANTO_NUMBER_TYPE_MAP.get(num_type, num_type)
        loc_name = "Central Warehouse - Avaniyapuram" if cfg["locationid"] == 2 else "Main Showroom - Madurai"
        item = {
            "isactive": True,
            "createdby": 1,
            "modifiedby": 1,
            "version": 1,
            "type": num_type,
            "description": desc,
            "name": f"{desc} - {loc_name}",
            "companyid": 12,
            "locationid": cfg["locationid"],
            "floorid": cfg["floorid"],
            "prefix": cfg["prefix"],
            "prefixexpiry": False,
            "prefixvalidfrom": "",
            "prefixexpiryon": "",
            "suffix": cfg["suffix"],
            "suffixexpiry": False,
            "suffixvalidfrom": "",
            "suffixexpiryon": "",
            "currentidentity": cfg["currentidentity"],
            "nolength": cfg["nolength"],
            "filler": cfg["filler"],
            "createdon": now_iso,
            "modifiedon": now_iso,
        }
        item["formatted_sample"] = format_autonumber_preview(item, increment=1)
        db.add(QuantoRecord(service="AutonumberService", doc_no=num_type, status="Active", payload_json=json.dumps(item)))
    db.add(QuantoRecord(service="AutonumberSeedMarker", doc_no="INITIALIZED", status="Active", payload_json="{}"))
    db.commit()


def consume_next_autonumber(
    db: Session,
    num_type: str,
    companyid: int = 12,
    locationid: Optional[int] = None,
) -> Optional[str]:
    """Increment and return next formatted auto-number if a configuration exists for num_type."""
    seed_default_autonumbers(db)
    recs = (
        db.query(QuantoRecord)
        .filter(QuantoRecord.service.ilike("AutonumberService"), QuantoRecord.doc_no == num_type)
        .order_by(QuantoRecord.id.asc())
        .all()
    )
    if not recs:
        return None
    chosen = None
    for r in recs:
        try:
            d = json.loads(r.payload_json or "{}")
        except Exception:
            continue
        if _to_int(d.get("companyid"), 0) == _to_int(companyid, 12) and (
            locationid is None or _to_int(d.get("locationid"), 0) == _to_int(locationid, 0)
        ):
            chosen = r
            break
    if chosen is None:
        chosen = recs[0]
    try:
        data = json.loads(chosen.payload_json or "{}")
    except Exception:
        return None
    next_seq = max(0, _to_int(data.get("currentidentity"), 0)) + 1
    data["currentidentity"] = next_seq
    data["modifiedon"] = datetime.now(timezone.utc).isoformat()
    chosen.payload_json = json.dumps(data)
    chosen.updated_at = datetime.now(timezone.utc)
    db.flush()
    return format_autonumber_preview(data, increment=0)


def handle_autonumber_action(
    act: str,
    payload: Dict[str, Any],
    db: Session,
    location_list: List[Dict[str, Any]],
) -> Optional[Dict[str, Any] | List[Dict[str, Any]]]:
    """Handle AutonumberService/Search, Get, Save, Delete, and Preview actions."""
    seed_default_autonumbers(db)
    act_l = act.lower().strip()

    if act_l in ("get", "getbyid"):
        rec_id = _to_int(payload.get("id") or (payload.get("Item") or {}).get("id"), 0)
        if rec_id <= 0:
            raise HTTPException(status_code=400, detail="Valid Auto Number ID is required")
        rec = (
            db.query(QuantoRecord)
            .filter(QuantoRecord.service.ilike("AutonumberService"), QuantoRecord.id == rec_id)
            .first()
        )
        if not rec:
            raise HTTPException(status_code=404, detail=f"Auto Number Configuration #{rec_id} not found.")
        try:
            data = json.loads(rec.payload_json or "{}")
        except Exception:
            data = {}
        data["id"] = rec.id
        data["formatted_sample"] = format_autonumber_preview(data, increment=1)
        return {"success": True, "Item": data}

    if act_l == "delete":
        raw_ids = payload.get("ids") or []
        if not isinstance(raw_ids, list):
            raw_ids = [raw_ids]
        single_id = payload.get("id") or (payload.get("Item") or {}).get("id")
        if single_id not in (None, ""):
            raw_ids = [single_id]
        id_ints = [_to_int(x, 0) for x in raw_ids if _to_int(x, 0) > 0]
        if not id_ints:
            raise HTTPException(status_code=400, detail="Select a valid Auto Number Configuration record to delete.")
        targets = (
            db.query(QuantoRecord)
            .filter(QuantoRecord.service.ilike("AutonumberService"), QuantoRecord.id.in_(id_ints))
            .all()
        )
        if not targets:
            raise HTTPException(status_code=404, detail="Auto Number Configuration record not found or already deleted.")
        cur_wf = get_active_cursor(db)
        has_active_lr = bool(cur_wf.get("active_lr_id"))
        for t in targets:
            try:
                td = json.loads(t.payload_json or "{}")
            except Exception:
                td = {}
            if has_active_lr and td.get("type") == "lrentry.lrentryno":
                raise HTTPException(
                    status_code=400,
                    detail="Cannot delete LR Entry No sequence while an active Transport Entry workflow is in progress.",
                )
        for t in targets:
            db.delete(t)
        db.add(
            AuditLog(
                actor="admin",
                action="autonumber_delete",
                entity="AutonumberService",
                entity_id=",".join(str(x) for x in id_ints),
                detail=json.dumps({"deleted_ids": id_ints}),
            )
        )
        db.commit()
        return {"success": True, "deleted_ids": id_ints}

    if act_l == "search":
        flt = dict(payload.get("Item") or payload.get("item") or payload or {})
        q_type = str(flt.get("type") or "").strip()
        q_company = _to_int(flt.get("companyid"), 0)
        q_location = _to_int(flt.get("locationid"), 0)
        q_floor = _to_int(flt.get("floorid"), 0)

        recs = (
            db.query(QuantoRecord)
            .filter(QuantoRecord.service.ilike("AutonumberService"))
            .order_by(QuantoRecord.id.desc())
            .all()
        )
        out: List[Dict[str, Any]] = []
        for r in recs:
            try:
                data = json.loads(r.payload_json or "{}")
            except Exception:
                continue
            data["id"] = r.id
            if q_type and str(data.get("type") or "") != q_type:
                continue
            if q_company > 0 and _to_int(data.get("companyid"), 0) != q_company:
                continue
            if q_location > 0 and _to_int(data.get("locationid"), 0) != q_location:
                continue
            if q_floor > 0 and _to_int(data.get("floorid"), 0) != q_floor:
                continue
            data["formatted_sample"] = format_autonumber_preview(data, increment=1)
            out.append(data)
        return out

    if act_l in ("save", "create", "update"):
        entity = dict(payload.get("Item") or payload.get("Entity") or payload or {})
        num_type = str(entity.get("type") or "").strip()
        if not num_type:
            raise HTTPException(status_code=400, detail="Please Select Number Type")

        company_id = _to_int(entity.get("companyid"), 0)
        if company_id <= 0:
            raise HTTPException(status_code=400, detail="Please Select the Company")

        location_id = _to_int(entity.get("locationid"), 0)
        if location_id <= 0:
            raise HTTPException(status_code=400, detail="Please Select the Location")

        floor_raw = entity.get("floorid")
        is_voucher = num_type == "voucher.voucherno"
        if floor_raw in (None, "", "null", "undefined") or (not is_voucher and _to_int(floor_raw, 0) <= 0):
            label = "Voucher Type" if is_voucher else "Floor"
            raise HTTPException(status_code=400, detail=f"Please Select the {label}")
        floor_id = _to_int(floor_raw, 0)

        prefix_exp = bool(entity.get("prefixexpiry"))
        prefix_from = str(entity.get("prefixvalidfrom") or "").strip()
        prefix_to = str(entity.get("prefixexpiryon") or "").strip()
        if prefix_exp:
            pf = _parse_date_iso(prefix_from)
            pt = _parse_date_iso(prefix_to)
            if not pf or not pt:
                raise HTTPException(status_code=400, detail="Please select valid Prefix Expiry From and To dates.")
            if pf > pt:
                raise HTTPException(status_code=400, detail="Prefix Expiry From date must be on or before Expiry To date.")

        suffix_exp = bool(entity.get("suffixexpiry"))
        suffix_from = str(entity.get("suffixvalidfrom") or "").strip()
        suffix_to = str(entity.get("suffixexpiryon") or "").strip()
        if suffix_exp:
            sf = _parse_date_iso(suffix_from)
            st = _parse_date_iso(suffix_to)
            if not sf or not st:
                raise HTTPException(status_code=400, detail="Please select valid Suffix Expiry From and To dates.")
            if sf > st:
                raise HTTPException(status_code=400, detail="Suffix Expiry From date must be on or before Expiry To date.")

        current_identity = _to_int(entity.get("currentidentity"), 0)
        if current_identity < 0:
            raise HTTPException(status_code=400, detail="Current No must be 0 or greater.")
        no_length = _to_int(entity.get("nolength"), 6)
        if no_length < 1 or no_length > 20:
            raise HTTPException(status_code=400, detail="Length must be between 1 and 20.")

        rec_id = _to_int(entity.get("id"), 0)
        existing_rows = (
            db.query(QuantoRecord)
            .filter(QuantoRecord.service.ilike("AutonumberService"))
            .all()
        )
        for ex in existing_rows:
            if rec_id > 0 and ex.id == rec_id:
                continue
            try:
                ex_d = json.loads(ex.payload_json or "{}")
            except Exception:
                continue
            if (
                str(ex_d.get("type") or "") == num_type
                and _to_int(ex_d.get("companyid"), 0) == company_id
                and _to_int(ex_d.get("locationid"), 0) == location_id
                and _to_int(ex_d.get("floorid"), 0) == floor_id
            ):
                raise HTTPException(
                    status_code=400,
                    detail="Auto Number Configuration already exists for this Number Type, Company, Location, and Floor.",
                )

        desc = str(entity.get("description") or QUANTO_NUMBER_TYPE_MAP.get(num_type) or num_type)
        loc_name = next((str(l.get("name") or "") for l in location_list if int(l.get("id") or 0) == location_id), "")
        now_iso = datetime.now(timezone.utc).isoformat()
        clean_entity: Dict[str, Any] = {
            **entity,
            "isactive": bool(entity.get("isactive", True)),
            "type": num_type,
            "description": desc,
            "name": f"{desc} - {loc_name}" if loc_name else desc,
            "companyid": company_id,
            "locationid": location_id,
            "floorid": floor_id,
            "prefix": str(entity.get("prefix") or ""),
            "prefixexpiry": prefix_exp,
            "prefixvalidfrom": prefix_from if prefix_exp else "",
            "prefixexpiryon": prefix_to if prefix_exp else "",
            "suffix": str(entity.get("suffix") or ""),
            "suffixexpiry": suffix_exp,
            "suffixvalidfrom": suffix_from if suffix_exp else "",
            "suffixexpiryon": suffix_to if suffix_exp else "",
            "currentidentity": current_identity,
            "nolength": no_length,
            "filler": str(entity.get("filler") or ""),
            "modifiedon": now_iso,
        }
        clean_entity["formatted_sample"] = format_autonumber_preview(clean_entity, increment=1)

        saved_rec = db.query(QuantoRecord).filter(QuantoRecord.id == rec_id).first() if rec_id > 0 else None
        if saved_rec:
            saved_rec.doc_no = num_type
            saved_rec.status = "Active"
            saved_rec.payload_json = json.dumps(clean_entity)
            saved_rec.updated_at = datetime.now(timezone.utc)
        else:
            clean_entity["createdon"] = now_iso
            saved_rec = QuantoRecord(
                service="AutonumberService",
                doc_no=num_type,
                status="Active",
                payload_json=json.dumps(clean_entity),
            )
            db.add(saved_rec)
        db.commit()
        db.refresh(saved_rec)
        clean_entity["id"] = saved_rec.id
        db.add(
            AuditLog(
                actor="admin",
                action="autonumber_save",
                entity="AutonumberService",
                entity_id=str(saved_rec.id),
                detail=json.dumps({"type": num_type, "companyid": company_id, "locationid": location_id, "floorid": floor_id}),
            )
        )
        db.commit()
        return {"success": True, "Item": clean_entity, "id": saved_rec.id}

    if act_l == "preview":
        cfg = dict(payload.get("Item") or payload or {})
        return {"preview": format_autonumber_preview(cfg, increment=1)}

    return None
