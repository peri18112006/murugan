"""Backend handlers and permission catalogs for Setting / User (UserController)."""

from __future__ import annotations

import json
import secrets
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

from .auth import hash_password
from .models import AuditLog, User, UserPermissionProfile

ROLE_LIST: List[Dict[str, Any]] = [
    {"id": 1, "code": "ADMIN", "name": "ADMIN", "app_role": "owner"},
    {"id": 2, "code": "BILLER", "name": "BILLER", "app_role": "staff"},
    {"id": 3, "code": "CASHIER", "name": "CASHIER", "app_role": "staff"},
    {"id": 4, "code": "SALES MANAGER", "name": "SALES MANAGER", "app_role": "accountant"},
    {"id": 5, "code": "SALES ASSIST", "name": "SALES ASSIST", "app_role": "staff"},
    {"id": 6, "code": "WH MANAGER", "name": "WH MANAGER", "app_role": "accountant"},
    {"id": 7, "code": "WH ASSIST", "name": "WH ASSIST", "app_role": "staff"},
    {"id": 8, "code": "HR MANAGER", "name": "HR MANAGER", "app_role": "accountant"},
    {"id": 9, "code": "HR ASSIST", "name": "HR ASSIST", "app_role": "staff"},
    {"id": 10, "code": "STORE KEEPER", "name": "STORE KEEPER", "app_role": "staff"},
    {"id": 11, "code": "ACCOUNTANT", "name": "ACCOUNTANT", "app_role": "accountant"},
]

ROLE_BY_ID: Dict[int, Dict[str, Any]] = {r["id"]: r for r in ROLE_LIST}
ROLE_BY_CODE: Dict[str, Dict[str, Any]] = {r["code"]: r for r in ROLE_LIST}

USER_ROLE_PROFILES: List[Dict[str, Any]] = [
    {"id": 1, "code": "ADMIN", "name": "Administrator"},
    {"id": 2, "code": "BILLER", "name": "POS Biller"},
    {"id": 3, "code": "CASHIER", "name": "Cashier"},
    {"id": 4, "code": "SALES MANAGER", "name": "Sales Manager"},
    {"id": 5, "code": "SALES ASSIST", "name": "Sales Assistant"},
    {"id": 6, "code": "WH MANAGER", "name": "Warehouse Manager"},
    {"id": 7, "code": "WH ASSIST", "name": "Warehouse Assistant"},
    {"id": 8, "code": "STORE KEEPER", "name": "Store Keeper"},
    {"id": 9, "code": "ACCOUNTANT", "name": "Accountant"},
]

# Authentic QUANTO module & child permission hierarchy sourced from views/menu.html (UserInfo.p_*.view)
PERMISSION_MODULES: List[Dict[str, Any]] = [
    {
        "id": 100,
        "code": "MOD_WAREHOUSE",
        "name": "Warehouse",
        "list": [
            {"id": 101, "code": "p_INBOX", "name": "LR Inbox"},
            {"id": 102, "code": "p_COURIER", "name": "Courier"},
            {"id": 103, "code": "p_LRENTRY", "name": "LR Entry"},
            {"id": 104, "code": "p_LRINVOICE", "name": "LR Invoice"},
            {"id": 105, "code": "p_LRPRODUCT", "name": "Inventory Entry"},
            {"id": 106, "code": "p_DIRECTPURCHASE", "name": "Direct Purchase"},
            {"id": 107, "code": "p_POINBOX", "name": "PO Inbox"},
            {"id": 108, "code": "p_POGRN", "name": "PO -> GRN"},
            {"id": 109, "code": "p_BARCODEGEN", "name": "Barcode Generation"},
            {"id": 110, "code": "p_LRISSUE", "name": "Transport Issue"},
            {"id": 111, "code": "p_LRRECEIPT", "name": "Goods Receipt"},
            {"id": 112, "code": "p_RECEIVEGOODS", "name": "Receive Goods"},
            {"id": 113, "code": "p_OUTWARD", "name": "Stock Outward"},
            {"id": 114, "code": "p_PORETURN", "name": "Purchase Return"},
            {"id": 115, "code": "p_SEARCHITEM", "name": "Item Search"},
            {"id": 116, "code": "p_BINMANAGER", "name": "Bin Manager"},
            {"id": 117, "code": "p_BINSTORAGE", "name": "Bin Storage"},
            {"id": 118, "code": "p_GATEPASS", "name": "Gate Pass"},
            {"id": 119, "code": "p_RPTWAREHOUSE", "name": "Warehouse Reports"},
        ],
    },
    {
        "id": 200,
        "code": "MOD_CRM",
        "name": "CRM",
        "list": [
            {"id": 201, "code": "p_CUSTOMERMASTER", "name": "Customer"},
            {"id": 202, "code": "p_CUSTOMERLOYALTYMGMT", "name": "Customer Loyalty"},
            {"id": 203, "code": "p_CUSTOMERORDERS", "name": "Customer Orders"},
            {"id": 204, "code": "p_LEADMANAGEMENT", "name": "Lead Management"},
            {"id": 205, "code": "p_GIFTVOUCHER", "name": "Gift Voucher"},
            {"id": 206, "code": "p_COUPONS", "name": "Coupons"},
            {"id": 207, "code": "p_FBDASHBOARD", "name": "Feedback Dashboard"},
            {"id": 208, "code": "p_FBQUESTION", "name": "Feedback Questions"},
            {"id": 209, "code": "p_FBREPORT", "name": "Feedback Report"},
            {"id": 210, "code": "p_FBCONFIG", "name": "Feedback Form Config"},
            {"id": 211, "code": "p_CUSTOMERREPORTS", "name": "Customer Reports"},
            {"id": 212, "code": "p_CRMCONFIGURATION", "name": "CRM Configuration"},
        ],
    },
    {
        "id": 300,
        "code": "MOD_SALES",
        "name": "Sales",
        "list": [
            {"id": 301, "code": "p_SALES", "name": "POS Sales"},
            {"id": 302, "code": "p_TOUCHSALES", "name": "Touch Sales"},
            {"id": 303, "code": "p_POSINVOICE", "name": "Dealer Sales"},
            {"id": 304, "code": "p_BULKSALES", "name": "Sales on Approval"},
            {"id": 305, "code": "p_ESTIMATESALE", "name": "Estimate Sale"},
            {"id": 306, "code": "p_SALERETURN", "name": "Sales Return"},
            {"id": 307, "code": "p_SOINBOX", "name": "Sales Order Inbox"},
            {"id": 308, "code": "p_B2BINBOX", "name": "B2B Inbox"},
            {"id": 309, "code": "p_SETTLEMENT", "name": "Settlement"},
            {"id": 310, "code": "p_DELIVERY", "name": "Delivery"},
            {"id": 311, "code": "p_ALTERATION", "name": "Alteration"},
            {"id": 312, "code": "p_GIFTDELIVERY", "name": "Gift Delivery"},
            {"id": 313, "code": "p_GIFTDELIVERYISSUE", "name": "Gift Delivery Issue"},
            {"id": 314, "code": "p_GIFTCOUPONISSUE", "name": "Gift Coupon Issue"},
            {"id": 315, "code": "p_BILLPRINT", "name": "Bill Print"},
            {"id": 316, "code": "p_CASHOPENING", "name": "Cash Opening"},
            {"id": 317, "code": "p_CASHCLOSING", "name": "Cash Closing"},
            {"id": 318, "code": "p_TARGETMGMT", "name": "Target Management"},
            {"id": 319, "code": "p_RPTRETAIL", "name": "Retail Reports"},
        ],
    },
    {
        "id": 400,
        "code": "MOD_FINANCE",
        "name": "Finance",
        "list": [
            {"id": 401, "code": "p_SUPPLIERPAYMENT", "name": "Supplier Payment"},
            {"id": 402, "code": "p_TRANSPORTPAYMENT", "name": "Transport Payment"},
            {"id": 403, "code": "p_CUSTOMERPAYMENT", "name": "Credit Sale Collection"},
            {"id": 404, "code": "p_GSTINBOX", "name": "GST Inbox"},
            {"id": 405, "code": "p_MANAGELEDGER", "name": "Manage Ledger"},
            {"id": 406, "code": "p_VOUCHERENTRY", "name": "Voucher Entry"},
            {"id": 407, "code": "p_PETTYCASH", "name": "Petty Cash"},
            {"id": 408, "code": "p_CHEQUEBOOK", "name": "Cheque Book"},
            {"id": 409, "code": "p_DAYBOOK", "name": "Daybook"},
            {"id": 410, "code": "p_LEDGERPAYABLE", "name": "Payable"},
            {"id": 411, "code": "p_LEDGERRECEIVABLE", "name": "Receivable"},
            {"id": 412, "code": "p_TRAILBALANCE", "name": "Trial Balance"},
            {"id": 413, "code": "p_TRADINGACCOUNT", "name": "Trading Account"},
            {"id": 414, "code": "p_PROFITANDLOSS", "name": "Profit & Loss Account"},
            {"id": 415, "code": "p_BALANCESHEET", "name": "Balance Sheet"},
            {"id": 416, "code": "p_INCENTIVEREPORT", "name": "Incentive Report"},
            {"id": 417, "code": "p_TALLYINTEGRATION", "name": "Tally Integration"},
        ],
    },
    {
        "id": 500,
        "code": "MOD_STORE",
        "name": "Store",
        "list": [
            {"id": 501, "code": "p_INWARD", "name": "Stock Inward"},
            {"id": 502, "code": "p_TRANSFERGOODS", "name": "Transfer Goods"},
            {"id": 503, "code": "p_BILLEDIT", "name": "Bill Edit"},
            {"id": 504, "code": "p_STORETAILORINGORDER", "name": "Tailoring Order"},
            {"id": 505, "code": "p_SPLITBARCODE", "name": "Split Barcode"},
            {"id": 506, "code": "p_GIFTPACK", "name": "Gift Pack Creation"},
            {"id": 507, "code": "p_LASTBIT", "name": "Last Bit Conversion"},
            {"id": 508, "code": "p_PRICECHANGER", "name": "Price Changer"},
            {"id": 509, "code": "p_STOCKMARKER", "name": "Stock Marker"},
            {"id": 510, "code": "p_STOCKENTRY", "name": "Direct Stock Entry"},
            {"id": 511, "code": "p_STOCKADJUSTMENT", "name": "Physical Stock Audit"},
            {"id": 512, "code": "p_SALEPROMOTION", "name": "Sale Promotion Scheme"},
            {"id": 513, "code": "p_POREQUESTFORM", "name": "Purchase Request"},
            {"id": 514, "code": "p_POREQUESTQUEUE", "name": "Purchase Request Queue"},
            {"id": 515, "code": "p_PURCHASEORDER", "name": "Purchase Order"},
            {"id": 516, "code": "p_STORETRANSACTION", "name": "Store Transaction"},
            {"id": 517, "code": "p_DUMPING", "name": "Dumping"},
            {"id": 518, "code": "p_DAILYPRICE", "name": "Daily Price"},
        ],
    },
    {
        "id": 600,
        "code": "MOD_ANALYTICAL",
        "name": "Analytical",
        "list": [
            {"id": 601, "code": "p_STOCKANALYSER", "name": "360° Stock Analyzer"},
            {"id": 602, "code": "p_PURCHASEANALYSER", "name": "360° Purchase Analyzer"},
            {"id": 603, "code": "p_PRANALYSER", "name": "360° Purchase Return"},
            {"id": 604, "code": "p_SALESANALYSER", "name": "360° Sales Analyzer"},
            {"id": 605, "code": "p_SALESCOMPARER", "name": "Sales Comparer"},
            {"id": 606, "code": "p_SALESVSPURCHASE", "name": "Sales Vs Purchase"},
            {"id": 607, "code": "p_SALESVSSTOCK", "name": "Sales Vs Stock"},
            {"id": 608, "code": "p_SMANALYSER", "name": "Stock Marker Analyzer"},
            {"id": 609, "code": "p_REORDER", "name": "Reorder Status"},
            {"id": 610, "code": "p_REPORTBUILDER", "name": "Report Builder"},
            {"id": 611, "code": "p_PURCHASEBUDGET", "name": "Purchase Budget"},
            {"id": 612, "code": "p_PURCHASEPLANNER", "name": "Purchase Planner"},
            {"id": 613, "code": "p_REVENUEGENERATION", "name": "Revenue Generation"},
        ],
    },
    {
        "id": 700,
        "code": "MOD_MASTERS",
        "name": "Masters",
        "list": [
            {"id": 701, "code": "p_PRODUCTMASTER", "name": "Product"},
            {"id": 702, "code": "p_BRANDMASTER", "name": "Brand"},
            {"id": 703, "code": "p_TAXMASTER", "name": "Tax"},
            {"id": 704, "code": "p_ITEMMASTER", "name": "Item / Global Code"},
            {"id": 705, "code": "p_SUPPLIERMASTER", "name": "Supplier"},
            {"id": 706, "code": "p_SUPPLIERPRODUCTGROUPS", "name": "Trade Agreement"},
            {"id": 707, "code": "p_AGENTMASTER", "name": "Agent"},
            {"id": 708, "code": "p_TAILORMASTER", "name": "Tailor"},
            {"id": 709, "code": "p_TRANSPORTMASTER", "name": "Transport"},
            {"id": 710, "code": "p_REFERENCEMASTER", "name": "Configuration (Attributes)"},
            {"id": 711, "code": "p_EMPLOYEE", "name": "Employee"},
            {"id": 712, "code": "p_EMPLOYEEINCHARGE", "name": "Employee Incharge"},
            {"id": 713, "code": "p_SALARYMGMT", "name": "Salary Management"},
            {"id": 714, "code": "p_EMPLOYEEINOUT", "name": "Employee In/Out"},
        ],
    },
    {
        "id": 800,
        "code": "MOD_SETTINGS",
        "name": "Settings",
        "list": [
            {"id": 801, "code": "p_COMPANYMASTER", "name": "Company"},
            {"id": 802, "code": "p_INCENTIVESTATUS", "name": "Incentive Configuration"},
            {"id": 803, "code": "p_USERMASTER", "name": "User Management"},
            {"id": 804, "code": "p_NUMBERCONFIG", "name": "Number Configuration"},
            {"id": 805, "code": "p_APPLICATIONSETTING", "name": "Application Settings"},
            {"id": 806, "code": "p_RPTCONFIGURATION", "name": "Printing Configuration"},
            {"id": 807, "code": "p_PRICINGMASTER", "name": "Margin Controller"},
            {"id": 808, "code": "p_REORDER", "name": "Reorder Configuration"},
            {"id": 809, "code": "p_SCHEDULAR", "name": "Scheduler"},
            {"id": 810, "code": "p_SYSTEMCOMMANDS", "name": "System Command"},
        ],
    },
]

SPECIAL_PERMISSIONS: List[Dict[str, Any]] = [
    {"id": 1, "code": "ENABLEDISCOUNTONBILLING", "name": "Enable Discount On Billing"},
    {"id": 2, "code": "ENABLEBILLEDIT", "name": "Enable Bill Edit"},
    {"id": 3, "code": "ENABLECREDITONBILLING", "name": "Enable Credit On Billing"},
    {"id": 4, "code": "ENABLECREDITONSETTLEMENT", "name": "Enable Credit On Settlement"},
    {"id": 5, "code": "ENABLECREDITNOTEONSETTLEMENT", "name": "Enable Credit Note On Settlement"},
    {"id": 6, "code": "ENABLEDISCOUNTONCASHIER", "name": "Enable Discount On Cashier"},
    {"id": 7, "code": "ENABLEPRICEEDITONSO", "name": "Enable Price Edit On So"},
    {"id": 8, "code": "ENABLESOSTATUSCHANGE", "name": "Enable So Status Change"},
    {"id": 9, "code": "ENABLEPRICEEDITONB2BPOS", "name": "Enable Price Edit On B2B Pos"},
    {"id": 10, "code": "ENABLEREFUNDONPOS", "name": "Enable Refund On Pos"},
    {"id": 11, "code": "ENABLECOREWIPBOOKING", "name": "Enable Core Wip Booking"},
    {"id": 12, "code": "ENABLENONCOREWIPBOOKING", "name": "Enable Non Core Wip Booking"},
    {"id": 13, "code": "MANAGEFOODOUTOFSTOCK", "name": "Manage Food Out Of Stock"},
    {"id": 14, "code": "CANPOSTDAYCLOSETOFINANCE", "name": "Can Post Day Close To Finance"},
    {"id": 15, "code": "CANAPPROVEDISCOUNT", "name": "Can Approve Discount"},
    {"id": 16, "code": "CANDISCOUNTONDISCOUNT", "name": "Can Discount On Discount"},
    {"id": 17, "code": "CANAPPROVECREDIT", "name": "Can Approve Credit"},
    {"id": 18, "code": "CANAPPROVEPURCHASE", "name": "Can Approve Purchase"},
    {"id": 19, "code": "CANAPPROVESUPPLIERPAYMENT", "name": "Can Approve Supplier Payment"},
    {"id": 20, "code": "CANCHANGEPRICEONBARCODE", "name": "Can Change Price On Barcode"},
    {"id": 21, "code": "CANCHANGEPRODUCTATTRIBUTE", "name": "Can Change Product Attribute"},
    {"id": 22, "code": "CANCHANGEDATE", "name": "Can Change Date"},
    {"id": 23, "code": "ENABLEDASHBOARD", "name": "Enable Dashboard"},
    {"id": 24, "code": "ENABLEUSERDASHBOARD", "name": "Enable User Dashboard"},
    {"id": 25, "code": "CANLOCKDATEHR", "name": "Can Lock Date - Hr"},
    {"id": 26, "code": "RESETOPTIMEBARCODE", "name": "Reset Optime Barcode"},
    {"id": 27, "code": "GLOBALUSER", "name": "Global User"},
    {"id": 28, "code": "TRACE", "name": "Trace"},
    {"id": 29, "code": "SYSTEMCOMMANDS", "name": "System Commands"},
]

DATA_PERMISSIONS: List[Dict[str, Any]] = [
    {"id": 1, "code": "HIDECUSTOMERCATEGORY", "name": "Hide Customer Category"},
    {"id": 2, "code": "RESTRICTEDCUSTOMER", "name": "Restricted Customer"},
    {"id": 3, "code": "HIDEWAREHOUSEDATA", "name": "Hide Warehouse Data"},
    {"id": 4, "code": "HIDECOSTPRICE", "name": "Hide Cost Price"},
    {"id": 5, "code": "HIDESELLINGPRICE", "name": "Hide Selling Price"},
    {"id": 6, "code": "HIDESUPPLIER", "name": "Hide Supplier"},
    {"id": 7, "code": "HIDEDASHBOARDSTOCK", "name": "Hide Dashboard Stock"},
    {"id": 8, "code": "SHOWROOMPURCHASEONLY", "name": "Showroom Purchase Only"},
    {"id": 9, "code": "HIDETOTALCOST", "name": "Hide Total Cost"},
    {"id": 10, "code": "BILLLOG", "name": "Bill Log"},
    {"id": 11, "code": "ADVANCEFINANCE", "name": "Advance Finance"},
    {"id": 12, "code": "EXTERNALAPIACCESS", "name": "External Api Access"},
    {"id": 13, "code": "HIDECASHCOLLECTION", "name": "Hide Cash Collection"},
    {"id": 14, "code": "ALWAYSBARCODEPRICEONPOS", "name": "Always Barcode Price On Pos"},
    {"id": 15, "code": "SECURITY_TIME", "name": "Time Restriction"},
    {"id": 16, "code": "IPRESTRICTION", "name": "Ip Restriction"},
    {"id": 17, "code": "LOCATIONRESTRICTION", "name": "Location Restriction"},
    {"id": 18, "code": "BIOMETRICRESTRICTION", "name": "Biometric Restriction"},
]


def _default_module_perms_for_role(role_id: int) -> List[Dict[str, Any]]:
    full = role_id == 1
    acct = role_id == 11
    out: List[Dict[str, Any]] = []
    for mod in PERMISSION_MODULES:
        m_code = mod["code"]
        children = []
        for ch in mod["list"]:
            allow = full
            if acct and m_code in ("MOD_FINANCE", "MOD_ANALYTICAL", "MOD_SALES", "MOD_CRM"):
                allow = ch["code"] not in ("p_USERMASTER", "p_SYSTEMCOMMANDS")
            elif role_id in (2, 3, 5) and m_code in ("MOD_SALES", "MOD_CRM"):
                allow = ch["code"] in ("p_SALES", "p_TOUCHSALES", "p_SALERETURN", "p_CUSTOMERMASTER", "p_DELIVERY", "p_SETTLEMENT")
            elif role_id in (6, 7) and m_code == "MOD_WAREHOUSE":
                allow = True
            elif role_id == 10 and m_code == "MOD_STORE":
                allow = True
            children.append(
                {
                    "code": ch["code"],
                    "view": allow,
                    "create": full or (allow and role_id != 3),
                    "modify": full,
                    "delete": full,
                    "print": full or allow,
                }
            )
        p_view = any(c["view"] for c in children)
        p_create = any(c["create"] for c in children)
        p_modify = any(c["modify"] for c in children)
        p_delete = any(c["delete"] for c in children)
        p_print = any(c["print"] for c in children)
        out.append(
            {
                "code": m_code,
                "view": p_view,
                "create": p_create,
                "modify": p_modify,
                "delete": p_delete,
                "print": p_print,
                "list": children,
            }
        )
    return out


def ensure_user_profiles_seeded(
    db: Session,
    static_ref_lists: Dict[str, List[Dict[str, Any]]],
) -> None:
    users = db.query(User).order_by(User.id.asc()).all()
    if not users:
        return
    all_loc_ids = [int(x["id"]) for x in static_ref_lists.get("ALLLOCATION", [])]
    all_comp_ids = [int(x["id"]) for x in static_ref_lists.get("COMPANY", [])]
    all_sec_ids = [int(x["id"]) for x in static_ref_lists.get("DIVISION", [])]
    all_spl = [s["code"] for s in SPECIAL_PERMISSIONS]

    changed = False
    for u in users:
        prof = db.query(UserPermissionProfile).filter(UserPermissionProfile.user_id == u.id).first()
        if prof:
            continue
        if u.role == "owner":
            r_id, r_code, emp_id, landing = 1, "ADMIN", 1, "Dashboard"
            locs, comps, secs, spl = all_loc_ids, all_comp_ids, all_sec_ids, all_spl
        elif u.role == "accountant":
            r_id, r_code, emp_id, landing = 11, "ACCOUNTANT", 4, "Settlement"
            locs, comps, secs, spl = all_loc_ids[:2], all_comp_ids, all_sec_ids, ["CANAPPROVEDISCOUNT", "CANPOSTDAYCLOSETOFINANCE"]
        else:
            r_id, r_code, emp_id, landing = 2, "BILLER", 2, "Sales"
            locs, comps, secs, spl = all_loc_ids[:1], all_comp_ids, all_sec_ids[:2], ["ENABLEDISCOUNTONBILLING"]

        prof = UserPermissionProfile(
            user_id=u.id,
            employee_id=emp_id,
            role_id=r_id,
            role_profile_code=r_code,
            landing_screen=landing,
            access_key="",
            default_location_id=locs[0] if locs else 1,
            default_counter_id=1,
            allowed_discount=15.0 if u.role == "owner" else 5.0,
            allowed_credit=50000.0 if u.role == "owner" else 0.0,
            is_global_user=(u.role == "owner"),
            module_permissions_json=json.dumps(_default_module_perms_for_role(r_id)),
            location_ids_json=json.dumps(locs),
            company_ids_json=json.dumps(comps),
            section_ids_json=json.dumps(secs),
            special_permissions_json=json.dumps(spl),
            data_permissions_json=json.dumps([]),
            restricted_customer_ids_json=json.dumps([]),
        )
        db.add(prof)
        changed = True
    if changed:
        db.commit()


def _safe_json_list(raw: Optional[str]) -> List[Any]:
    try:
        parsed = json.loads(raw or "[]")
        return parsed if isinstance(parsed, list) else []
    except Exception:
        return []


def _serialize_user_record(u: User, prof: Optional[UserPermissionProfile]) -> Dict[str, Any]:
    r_id = prof.role_id if prof else (1 if u.role == "owner" else 11 if u.role == "accountant" else 2)
    r_meta = ROLE_BY_ID.get(r_id, ROLE_BY_ID[2])
    return {
        "id": u.id,
        "username": u.username,
        "fullname": u.full_name,
        "employeeid": prof.employee_id if prof and prof.employee_id is not None else "",
        "role": r_id,
        "roleid": r_id,
        "rolename": r_meta["name"],
        "roleprofileid": prof.role_profile_code if prof else r_meta["code"],
        "landingscreen": prof.landing_screen if prof else "Dashboard",
        "accesskey": prof.access_key if prof else "",
        "isactive": bool(u.is_active),
        "changepassword": False,
        "haspassword": bool(u.password_hash),
        # Never return password hash or plaintext password
        "password": "",
        "confirmpassword": "",
        "alloweddiscount": float(prof.allowed_discount or 0) if prof else 0,
        "allowedcredit": float(prof.allowed_credit or 0) if prof else 0,
        "isglobal": bool(prof.is_global_user) if prof else False,
        "security": {
            "locationid": prof.default_location_id if prof and prof.default_location_id else "",
            "counterid": prof.default_counter_id if prof and prof.default_counter_id else "",
            "from": prof.security_from if prof else "",
            "to": prof.security_to if prof else "",
        },
        "permissionlist": _safe_json_list(prof.module_permissions_json) if prof else [],
        "locationids": _safe_json_list(prof.location_ids_json) if prof else [],
        "companyids": _safe_json_list(prof.company_ids_json) if prof else [],
        "sectionids": _safe_json_list(prof.section_ids_json) if prof else [],
        "specialpermissions": _safe_json_list(prof.special_permissions_json) if prof else [],
        "datapermissions": _safe_json_list(prof.data_permissions_json) if prof else [],
        "accessiblecustomer": _safe_json_list(prof.restricted_customer_ids_json) if prof else [],
    }


def _log_user_audit(db: Session, action: str, user_id: int, details: Dict[str, Any]) -> None:
    db.add(
        AuditLog(
            actor="admin",
            action=action,
            entity="User",
            entity_id=str(user_id),
            detail=json.dumps(details),
        )
    )


def handle_users_service_action(
    svc: str,
    act: str,
    payload: Dict[str, Any],
    db: Session,
    static_ref_lists: Dict[str, List[Dict[str, Any]]],
) -> Optional[Any]:
    svc_l = svc.lower().strip()
    act_l = act.lower().strip()
    ensure_user_profiles_seeded(db, static_ref_lists)

    if svc_l == "usersessionservice" and act_l == "killuser":
        return {"killed": True}

    if svc_l not in ("userservice", "usersservice"):
        return None

    if act_l == "search":
        sc = payload.get("SearchCondition") or payload.get("Item") or payload
        if not isinstance(sc, dict):
            sc = {}
        emp_id = sc.get("employeeid")
        q_user = str(sc.get("username") or "").strip().lower()
        q_role = sc.get("role")
        include_inactive = bool(sc.get("inactive"))

        users = db.query(User).order_by(User.id.asc()).all()
        profiles = {
            p.user_id: p
            for p in db.query(UserPermissionProfile).all()
        }
        out: List[Dict[str, Any]] = []
        for u in users:
            prof = profiles.get(u.id)
            if not include_inactive and not u.is_active:
                continue
            item = _serialize_user_record(u, prof)
            if emp_id not in (None, "", 0, "0") and str(item["employeeid"]) != str(emp_id):
                continue
            if q_user and q_user not in item["username"].lower() and q_user not in str(item["fullname"]).lower():
                continue
            if q_role not in (None, "", 0, "0") and str(item["role"]) != str(q_role):
                continue
            out.append(item)
        return out

    if act_l == "save":
        item = payload.get("Item") or payload.get("item") or payload
        if not isinstance(item, dict):
            raise HTTPException(status_code=400, detail="Invalid User payload.")
        uid = int(item.get("id") or 0)
        username = str(item.get("username") or "").strip()
        if not username:
            raise HTTPException(status_code=400, detail="User Name is required.")

        password = str(item.get("password") or "")
        confirm_pw = str(item.get("confirmpassword") or "")
        change_pw = bool(item.get("changepassword"))

        if uid <= 0:
            if not password:
                raise HTTPException(status_code=400, detail="Password is required for new users.")
            if password != confirm_pw:
                raise HTTPException(status_code=400, detail="Password and Re-Confirm Password must match.")
        elif change_pw:
            if not password:
                raise HTTPException(status_code=400, detail="Enter new password when Change Password is checked.")
            if password != confirm_pw:
                raise HTTPException(status_code=400, detail="Password and Re-Confirm Password must match.")

        dup_q = db.query(User).filter(func.lower(User.username) == username.lower())
        if uid > 0:
            dup_q = dup_q.filter(User.id != uid)
        if dup_q.first():
            raise HTTPException(status_code=400, detail=f"User Name '{username}' already exists.")

        raw_role = item.get("role")
        role_id = int(raw_role) if str(raw_role or "").isdigit() and int(raw_role) > 0 else 2
        role_profile_code = str(item.get("roleprofileid") or "").strip().upper()
        if not role_profile_code:
            role_profile_code = ROLE_BY_ID.get(role_id, ROLE_BY_ID[2])["code"]
        r_meta = ROLE_BY_ID.get(role_id) or ROLE_BY_CODE.get(role_profile_code) or ROLE_BY_ID[2]
        app_role = r_meta["app_role"]

        emp_raw = item.get("employeeid")
        emp_id = int(emp_raw) if str(emp_raw or "").isdigit() and int(emp_raw) > 0 else None
        full_name = str(item.get("fullname") or username)
        if emp_id:
            emp_row = next((e for e in static_ref_lists.get("EMPLOY", []) if int(e["id"]) == emp_id), None)
            if emp_row:
                full_name = str(emp_row.get("name") or emp_row.get("code") or full_name)

        if uid > 0:
            u = db.query(User).filter(User.id == uid).first()
            if not u:
                raise HTTPException(status_code=404, detail="User not found.")
            u.username = username
            u.full_name = full_name
            u.role = app_role
            u.is_active = bool(item.get("isactive", True))
            if change_pw and password:
                u.password_hash = hash_password(password)
        else:
            u = User(
                username=username,
                full_name=full_name,
                password_hash=hash_password(password),
                role=app_role,
                is_active=bool(item.get("isactive", True)),
            )
            db.add(u)
            db.flush()

        prof = db.query(UserPermissionProfile).filter(UserPermissionProfile.user_id == u.id).first()
        if not prof:
            prof = UserPermissionProfile(user_id=u.id)
            db.add(prof)

        sec = item.get("security") if isinstance(item.get("security"), dict) else {}
        prof.employee_id = emp_id
        prof.role_id = role_id
        prof.role_profile_code = role_profile_code
        prof.landing_screen = str(item.get("landingscreen") or "Dashboard")
        prof.access_key = str(item.get("accesskey") or prof.access_key or "")
        prof.default_location_id = int(sec.get("locationid") or 0) or None
        prof.default_counter_id = int(sec.get("counterid") or 0) or None
        prof.allowed_discount = float(item.get("alloweddiscount") or 0)
        prof.allowed_credit = float(item.get("allowedcredit") or 0)
        prof.security_from = str(sec.get("from") or "")
        prof.security_to = str(sec.get("to") or "")
        prof.is_global_user = bool(item.get("isglobal", prof.is_global_user))
        prof.module_permissions_json = json.dumps(item.get("permissionlist") or [])
        prof.location_ids_json = json.dumps(item.get("locationids") or [])
        prof.company_ids_json = json.dumps(item.get("companyids") or [])
        prof.section_ids_json = json.dumps(item.get("sectionids") or [])
        prof.special_permissions_json = json.dumps(item.get("specialpermissions") or [])
        prof.data_permissions_json = json.dumps(item.get("datapermissions") or [])
        if "accessiblecustomer" in item:
            prof.restricted_customer_ids_json = json.dumps(item.get("accessiblecustomer") or [])
        prof.updated_at = datetime.now(timezone.utc)

        _log_user_audit(
            db,
            "user_update" if uid > 0 else "user_create",
            u.id,
            {"username": u.username, "role_id": role_id, "isactive": u.is_active},
        )
        db.commit()
        db.refresh(u)
        db.refresh(prof)
        return _serialize_user_record(u, prof)

    if act_l in ("delete", "deletebyid"):
        item = payload.get("Item") or payload.get("item") or payload
        uid = int((item.get("id") if isinstance(item, dict) else 0) or payload.get("id") or 0)
        if uid <= 0:
            raise HTTPException(status_code=400, detail="User ID is required for deletion.")
        u = db.query(User).filter(User.id == uid).first()
        if not u:
            raise HTTPException(status_code=404, detail="User not found.")
        if u.username.lower() == "admin@svs":
            raise HTTPException(status_code=400, detail="Primary administrator 'admin@svs' cannot be deleted.")
        if u.role == "owner" and db.query(User).filter(User.role == "owner", User.is_active == True).count() <= 1:  # noqa: E712
            raise HTTPException(status_code=400, detail="Cannot delete the last active owner account.")
        _log_user_audit(db, "user_delete", u.id, {"username": u.username})
        db.query(UserPermissionProfile).filter(UserPermissionProfile.user_id == u.id).delete(synchronize_session=False)
        db.delete(u)
        db.commit()
        return {"deleted": True, "id": 0}

    if act_l == "generateaccesskey":
        item = payload.get("Item") or payload.get("item") or payload
        uid = int((item.get("id") if isinstance(item, dict) else 0) or payload.get("id") or 0)
        if uid <= 0:
            raise HTTPException(status_code=400, detail="Save the user first before generating an Access Key.")
        prof = db.query(UserPermissionProfile).filter(UserPermissionProfile.user_id == uid).first()
        if not prof:
            raise HTTPException(status_code=404, detail="User profile not found.")
        key_val = f"QTK-{secrets.token_hex(12).upper()}"
        prof.access_key = key_val
        prof.updated_at = datetime.now(timezone.utc)
        _log_user_audit(db, "user_generate_accesskey", uid, {"generated": True})
        db.commit()
        return {"accesskey": key_val, "id": uid}

    if act_l == "mycustomer":
        uid = int(payload.get("userid") or payload.get("id") or 0)
        if uid <= 0:
            raise HTTPException(status_code=400, detail="User ID is required.")
        prof = db.query(UserPermissionProfile).filter(UserPermissionProfile.user_id == uid).first()
        if not prof:
            raise HTTPException(status_code=404, detail="User profile not found.")
        if "customers" in payload or "accessiblecustomer" in payload:
            c_list = payload.get("customers") if "customers" in payload else payload.get("accessiblecustomer")
            c_ids = [int(x) for x in (c_list or []) if str(x).isdigit()]
            prof.restricted_customer_ids_json = json.dumps(c_ids)
            prof.updated_at = datetime.now(timezone.utc)
            db.commit()
            return {"userid": uid, "customers": c_ids, "saved": True}
        return _safe_json_list(prof.restricted_customer_ids_json)

    if act_l == "setglobalpermission":
        ids = [int(x) for x in (payload.get("ids") or []) if str(x).isdigit()]
        flag = bool(payload.get("isglobal", True))
        if not ids:
            raise HTTPException(status_code=400, detail="Select one or more users.")
        profs = db.query(UserPermissionProfile).filter(UserPermissionProfile.user_id.in_(ids)).all()
        for prof in profs:
            prof.is_global_user = flag
            spl = _safe_json_list(prof.special_permissions_json)
            if flag and "GLOBALUSER" not in spl:
                spl.append("GLOBALUSER")
            elif not flag and "GLOBALUSER" in spl:
                spl = [s for s in spl if s != "GLOBALUSER"]
            prof.special_permissions_json = json.dumps(spl)
            prof.updated_at = datetime.now(timezone.utc)
        _log_user_audit(db, "user_set_global", ids[0], {"ids": ids, "isglobal": flag})
        db.commit()
        return {"updated": len(profs), "isglobal": flag}

    return None
