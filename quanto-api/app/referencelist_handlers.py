"""Backend handlers for Master / Configuration (Attributes) (ReferencelistController)."""

from __future__ import annotations

import json
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

from .models import AttributeItem, AuditLog, Product, QuantoRecord, SupplierBrandLink


# Exact 25 original Select Type dropdown values in exact order
REFERENCE_TYPE_CATALOG: List[Dict[str, str]] = [
    {"code": "SIZE", "name": "SIZE"},
    {"code": "FIT", "name": "FIT"},
    {"code": "PATTERN", "name": "PATTERN"},
    {"code": "STYLE", "name": "STYLE"},
    {"code": "TYPE", "name": "TYPE"},
    {"code": "COLOUR", "name": "COLOUR"},
    {"code": "MATERIAL", "name": "MATERIAL"},
    {"code": "SLEEVE", "name": "SLEEVE"},
    {"code": "STOCKMASTER", "name": "STOCK MASTER"},
    {"code": "AGENT", "name": "AGENT"},
    {"code": "UNITS", "name": "UNITS"},
    {"code": "PRODUCTGROUPS", "name": "PRODUCT GROUPS"},
    {"code": "PRODUCTHIERARCHY", "name": "PRODUCT HIERARCHY"},
    {"code": "SUPPLIERGROUP", "name": "SUPPLIER GROUP"},
    {"code": "CUSTOMERGROUP", "name": "CUSTOMER GROUP"},
    {"code": "BUYERGROUP", "name": "BUYER GROUP"},
    {"code": "BARCODE", "name": "BARCODE"},
    {"code": "SECTION", "name": "SECTION"},
    {"code": "PRICETAG", "name": "PRICE TAG"},
    {"code": "SELLINGPRICETEMPLATE", "name": "SELLING PRICE TEMPLATE"},
    {"code": "PRODUCTCOLOUR", "name": "PRODUCT COLOUR"},
    {"code": "DAILYPRICEGROUP", "name": "DAILY PRICE GROUP"},
    {"code": "COREPRODUCTGROUP", "name": "CORE PRODUCT GROUP"},
    {"code": "DUMPINGGROUP", "name": "DUMPING GROUP"},
    {"code": "CUSTOMFIELDS", "name": "CUSTOM FIELDS"},
]


# Exact 51 Select Type values for Master -> Configuration (/reflist)
CONFIG_SELECT_TYPE_CATALOG: List[Dict[str, str]] = [
    {"code": "LOCATION", "name": "LOCATION"},
    {"code": "COUNTER", "name": "COUNTER"},
    {"code": "TAILORINGUNIT", "name": "TAILORING UNIT"},
    {"code": "PRFREASON", "name": "PRF REASON"},
    {"code": "RETURNREASON", "name": "RETURN REASON"},
    {"code": "SALEREASON", "name": "SALE REASON"},
    {"code": "SEASONS", "name": "SEASONS"},
    {"code": "POTYPE", "name": "PO TYPE / BUDGET TYPE"},
    {"code": "SETTINGS", "name": "SETTINGS"},
    {"code": "BANK", "name": "BANK"},
    {"code": "SWIPPINGMACHINE", "name": "SWIPPING MACHINE"},
    {"code": "CARDTYPES", "name": "CARD TYPES"},
    {"code": "COURIERTYPE", "name": "COURIER TYPE"},
    {"code": "SALEAREA", "name": "SALE AREA"},
    {"code": "DISCOUNTREMARK", "name": "DISCOUNT REMARK"},
    {"code": "AREAGROUP1", "name": "AREA GROUP 1"},
    {"code": "AREAGROUP2", "name": "AREA GROUP 2"},
    {"code": "PRIORITY", "name": "PRIORITY"},
    {"code": "CITY", "name": "CITY"},
    {"code": "DISTRICT", "name": "DISTRICT"},
    {"code": "STATE", "name": "STATE"},
    {"code": "EXPENSESTYPE", "name": "EXPENSES TYPE"},
    {"code": "CUSTOMERCATEGORY", "name": "CUSTOMER CATEGORY"},
    {"code": "VENDOR", "name": "VENDOR"},
    {"code": "OFFLINECLIENT", "name": "OFFLINE CLIENT"},
    {"code": "AUTONUMBER", "name": "AUTO NUMBER"},
    {"code": "LOANPROVIDER", "name": "LOAN PROVIDER"},
    {"code": "DELIVERYLOCATION", "name": "DELIVERYLOCATION"},
    {"code": "ADDITIONALCHARGES", "name": "ADDITIONAL CHARGES"},
    {"code": "UPIPROVIDER", "name": "UPI PROVIDER"},
    {"code": "JOBCHARGE", "name": "JOB WORK CHARGE"},
    {"code": "TAILORINGCHARGE", "name": "TAILORING CHARGE"},
    {"code": "BUNDLERACK", "name": "BUNDLE RACK"},
    {"code": "DOCUMENTIMPORT", "name": "DOCUMENT IMPORT"},
    {"code": "SUPPLIERGROUP", "name": "SUPPLIER GROUP"},
    {"code": "VOUCHERTYPE", "name": "VOUCHER TYPE"},
    {"code": "BUYERGROUP", "name": "BUYER GROUP"},
    {"code": "CUSTOMERGROUP", "name": "CUSTOMER GROUP"},
    {"code": "LEADEVENT", "name": "LEAD EVENT"},
    {"code": "LEADSTATUS", "name": "LEAD STATUS"},
    {"code": "LEADPRIORITY", "name": "LEAD PRIORITY"},
    {"code": "ASSETTYPES", "name": "ASSET TYPES"},
    {"code": "FOODCOUNTER", "name": "FOOD COUNTER"},
    {"code": "DOCUMENTTYPE", "name": "DOCUMENT TYPE"},
    {"code": "CRMSOURCES", "name": "CRM SOURCES"},
    {"code": "CRMVISITING", "name": "CRM VISITING"},
    {"code": "PURCHASETYPE", "name": "PURCHASE TYPE"},
    {"code": "ADDRESSTYPE", "name": "ADDRESS TYPE"},
    {"code": "TDSGROUP", "name": "TDS GROUP"},
    {"code": "PERSONS", "name": "PERSONS"},
    {"code": "DEBITNOTEREASON", "name": "DEBIT NOTE REASON"},
]


def get_config_type_catalog(db: Session) -> List[Dict[str, Any]]:
    """Return the exact 51 original Select Type values for Master -> Configuration."""
    return [
        {"id": idx + 1, "code": item["code"], "name": item["name"]}
        for idx, item in enumerate(CONFIG_SELECT_TYPE_CATALOG)
    ]


def get_reference_type_catalog(db: Session) -> List[Dict[str, Any]]:
    """Return the exact 25 original Select Type dropdown values in exact order."""
    return [
        {"id": idx + 1, "code": item["code"], "name": item["name"]}
        for idx, item in enumerate(REFERENCE_TYPE_CATALOG)
    ]


# Built-in default rows for schema ReferenceTypeList domains not already populated in STATIC_REF_LISTS
EXTRA_ATTRIBUTE_DEFAULTS: Dict[str, List[Dict[str, Any]]] = {
    "UOM": [
        {"id": 1, "code": "PCS", "name": "Pieces"},
        {"id": 2, "code": "MTR", "name": "Meters"},
        {"id": 3, "code": "BOX", "name": "Box"},
        {"id": 4, "code": "SET", "name": "Set"},
        {"id": 5, "code": "KG", "name": "Kilogram"},
    ],
    "BOMCATEGORY": [
        {"id": 1, "code": "FABRIC", "name": "Main Fabric"},
        {"id": 2, "code": "TRIMS", "name": "Trims & Accessories"},
        {"id": 3, "code": "PACKING", "name": "Packing Material"},
    ],
    "JOBCHARGE": [
        {"id": 1, "code": "STITCH", "name": "Stitching Charge"},
        {"id": 2, "code": "EMBROID", "name": "Embroidery Charge"},
        {"id": 3, "code": "FINISHING", "name": "Finishing & Pressing"},
    ],
    "MFRDEPARTMENT": [
        {"id": 1, "code": "CUT", "name": "Cutting"},
        {"id": 2, "code": "SEW", "name": "Sewing"},
        {"id": 3, "code": "FIN", "name": "Finishing"},
    ],
    "MFRJOBREASON": [
        {"id": 1, "code": "ORD", "name": "Customer Order"},
        {"id": 2, "code": "STK", "name": "Stock Production"},
        {"id": 3, "code": "RWK", "name": "Rework / Alteration"},
    ],
    "FABRIC": [
        {"id": 1, "code": "SILK", "name": "Pure Silk"},
        {"id": 2, "code": "COT", "name": "Cotton"},
        {"id": 3, "code": "LIN", "name": "Linen"},
    ],
    "MFGSTAGES": [
        {"id": 1, "code": "CUT", "name": "Cutting"},
        {"id": 2, "code": "STITCH", "name": "Stitching"},
        {"id": 3, "code": "QC", "name": "Quality Check"},
        {"id": 4, "code": "PACK", "name": "Packing"},
    ],
    "MFGSAMPLESTATUS": [
        {"id": 1, "code": "PEND", "name": "Pending"},
        {"id": 2, "code": "APPR", "name": "Approved"},
        {"id": 3, "code": "REJ", "name": "Rejected"},
    ],
    "MFGSAMPLEQUALITY": [
        {"id": 1, "code": "A", "name": "Grade A"},
        {"id": 2, "code": "B", "name": "Grade B"},
    ],
    "MFGPRDFORM": [
        {"id": 1, "code": "SAREE", "name": "Saree Loom"},
        {"id": 2, "code": "APPAREL", "name": "Apparel Garment"},
    ],
    "MFGPRDMACHINE": [
        {"id": 1, "code": "M1", "name": "Single Needle Lockstitch"},
        {"id": 2, "code": "M2", "name": "Overlock 4-Thread"},
    ],
    "SEASON": [
        {"id": 1, "code": "WED", "name": "Wedding / Muhurtham"},
        {"id": 2, "code": "FEST", "name": "Festive / Diwali"},
        {"id": 3, "code": "SUM", "name": "Spring / Summer"},
        {"id": 4, "code": "ALL", "name": "All Season"},
    ],
    "PRODUCTDIVISION": [
        {"id": 1, "code": "SILK", "name": "Pattu / Silk"},
        {"id": 2, "code": "FANCY", "name": "Fancy Sarees"},
        {"id": 3, "code": "MENS", "name": "Menswear"},
        {"id": 4, "code": "KIDS", "name": "Kids & Ladies"},
    ],
    "CLASSIFICATION": [
        {"id": 1, "code": "PREM", "name": "Premium"},
        {"id": 2, "code": "REG", "name": "Regular"},
        {"id": 3, "code": "ECON", "name": "Economy"},
    ],
}

_SEED_MARKER_SERVICE = "__attr_type_seeded__"


def _log_audit(db: Session, action: str, entity_id: Optional[int], details: Dict[str, Any]) -> None:
    db.add(
        AuditLog(
            actor="admin",
            action=action,
            entity="AttributeItem",
            entity_id=str(entity_id or 0),
            detail=json.dumps(details),
        )
    )


def _serialize_attr(row: AttributeItem) -> Dict[str, Any]:
    extra: Dict[str, Any] = {}
    try:
        parsed = json.loads(row.extra_json or "{}")
        if isinstance(parsed, dict):
            extra = parsed
    except Exception:
        extra = {}
    return {
        **extra,
        "id": row.id,
        "type": row.attr_type,
        "code": row.code or "",
        "name": row.name or "",
        "sortingindex": int(row.sorting_index or 0),
        "isactive": bool(row.is_active),
        "active": bool(row.is_active),
        "isbuiltin": bool(row.is_builtin),
    }


def _default_rows_for_type(attr_type: str, static_ref_lists: Dict[str, List[Dict[str, Any]]]) -> List[Dict[str, Any]]:
    t = attr_type.upper().strip()
    if t == "SEASON" and t not in static_ref_lists:
        return static_ref_lists.get("SEASONS", EXTRA_ATTRIBUTE_DEFAULTS["SEASON"])
    if t == "PRODUCTDIVISION" and t not in static_ref_lists:
        return static_ref_lists.get("DIVISION", EXTRA_ATTRIBUTE_DEFAULTS["PRODUCTDIVISION"])
    if t in static_ref_lists:
        return static_ref_lists[t]
    return EXTRA_ATTRIBUTE_DEFAULTS.get(t, [])


def ensure_attr_type_seeded(
    attr_type: str,
    db: Session,
    static_ref_lists: Dict[str, List[Dict[str, Any]]],
) -> None:
    """Idempotently seed defaults + migrate legacy AttributeService QuantoRecord rows once per type."""
    t = attr_type.upper().strip()
    if not t:
        return
    marker = (
        db.query(QuantoRecord)
        .filter(QuantoRecord.service == _SEED_MARKER_SERVICE, QuantoRecord.doc_no == t)
        .first()
    )
    if marker:
        return

    existing_rows = db.query(AttributeItem).filter(AttributeItem.attr_type == t).all()
    seen_names = {r.name.strip().lower() for r in existing_rows if r.name}
    seen_codes = {r.code.strip().lower() for r in existing_rows if r.code}

    defaults = _default_rows_for_type(t, static_ref_lists)
    for idx, item in enumerate(defaults, start=1):
        name = str(item.get("name") or "").strip()
        if not name:
            continue
        code = str(item.get("code") or f"{t[:3]}{idx:02d}").strip()
        if name.lower() in seen_names or code.lower() in seen_codes:
            continue
        extra = {
            k: v
            for k, v in item.items()
            if k not in ("id", "code", "name", "type", "sortingindex", "isactive", "active")
        }
        db.add(
            AttributeItem(
                attr_type=t,
                code=code,
                name=name,
                sorting_index=idx,
                is_active=True,
                is_builtin=True,
                extra_json=json.dumps(extra),
            )
        )
        seen_names.add(name.lower())
        seen_codes.add(code.lower())

    legacy_recs = (
        db.query(QuantoRecord)
        .filter(QuantoRecord.service == "AttributeService")
        .order_by(QuantoRecord.id.asc())
        .all()
    )
    for lr in legacy_recs:
        try:
            p = json.loads(lr.payload_json or "{}")
        except Exception:
            continue
        if str(p.get("type") or "").strip().upper() != t:
            continue
        name = str(p.get("name") or "").strip()
        code = str(p.get("code") or name).strip()
        if not name or name.lower() in seen_names:
            continue
        db.add(
            AttributeItem(
                attr_type=t,
                code=code,
                name=name,
                sorting_index=int(p.get("sortingindex") or 0),
                is_active=bool(p.get("isactive", True)),
                is_builtin=False,
                extra_json=json.dumps({}),
            )
        )
        seen_names.add(name.lower())
        seen_codes.add(code.lower())

    db.add(QuantoRecord(service=_SEED_MARKER_SERVICE, doc_no=t, status="Seeded", payload_json="{}"))
    db.commit()


def get_live_reference_rows(
    attr_type: str,
    db: Session,
    fallback_rows: List[Dict[str, Any]],
) -> List[Dict[str, Any]]:
    """Serve live active attributes once a domain has been seeded or modified, else fallback + custom attrs."""
    t = attr_type.upper().strip()
    marker = (
        db.query(QuantoRecord)
        .filter(QuantoRecord.service == _SEED_MARKER_SERVICE, QuantoRecord.doc_no == t)
        .first()
    )
    if marker or db.query(AttributeItem).filter(AttributeItem.attr_type == t).count() > 0:
        rows = (
            db.query(AttributeItem)
            .filter(AttributeItem.attr_type == t, AttributeItem.is_active == True)  # noqa: E712
            .order_by(AttributeItem.sorting_index.asc(), AttributeItem.id.asc())
            .all()
        )
        return [_serialize_attr(r) for r in rows]

    out = list(fallback_rows)
    legacy = (
        db.query(QuantoRecord)
        .filter(QuantoRecord.service == "AttributeService")
        .order_by(QuantoRecord.id.asc())
        .all()
    )
    for ar in legacy:
        try:
            p = json.loads(ar.payload_json or "{}")
            if str(p.get("type") or "").upper() == t:
                out.append({"id": int(p.get("id") or (10000 + ar.id)), "code": p.get("code") or "", "name": p.get("name") or ""})
        except Exception:
            continue
    return out


def _check_attribute_references(item: AttributeItem, db: Session) -> Optional[str]:
    t = (item.attr_type or "").upper()
    name_l = (item.name or "").strip().lower()
    if not name_l:
        return None
    if t == "BRAND":
        if db.query(SupplierBrandLink).filter(SupplierBrandLink.brand_id == item.id).first():
            return f"Cannot delete Brand '{item.name}' because it is linked to a Supplier."
        if db.query(Product).filter(func.lower(Product.brand) == name_l).first():
            return f"Cannot delete Brand '{item.name}' because it is referenced by a Product."
    elif t == "UOM":
        if db.query(Product).filter(func.lower(Product.unit) == name_l).first():
            return f"Cannot delete UOM '{item.name}' because it is referenced by a Product."
    elif t == "TYPE":
        if db.query(Product).filter(func.lower(Product.category) == name_l).first():
            return f"Cannot delete Type '{item.name}' because it is referenced by a Product."
    return None


def handle_referencelist_action(
    act: str,
    payload: Dict[str, Any],
    db: Session,
    static_ref_lists: Dict[str, List[Dict[str, Any]]],
) -> Optional[Any]:
    act_l = act.lower().strip()
    sc = payload.get("SearchCondition") or payload.get("Item") or payload
    if not isinstance(sc, dict):
        sc = {}

    if act_l == "search":
        attr_type = str(
            sc.get("type") or sc.get("domaintype") or payload.get("domaintype") or payload.get("type") or ""
        ).strip().upper()
        searchtext = str(
            sc.get("searchtext") or sc.get("text") or payload.get("searchtext") or ""
        ).strip()
        include_inactive = bool(sc.get("inactive")) if "inactive" in sc else bool(payload.get("inactive"))

        if attr_type:
            ensure_attr_type_seeded(attr_type, db, static_ref_lists)
            q = db.query(AttributeItem).filter(AttributeItem.attr_type == attr_type)
        elif searchtext:
            for common_t in ("SIZE", "COLOUR", "PATTERN", "STYLE", "MATERIAL", "SLEEVE", "FIT", "TYPE", "UOM"):
                ensure_attr_type_seeded(common_t, db, static_ref_lists)
            q = db.query(AttributeItem)
        else:
            return []

        if not include_inactive:
            q = q.filter(AttributeItem.is_active == True)  # noqa: E712

        if searchtext:
            like = f"%{searchtext}%"
            q = q.filter((AttributeItem.code.ilike(like)) | (AttributeItem.name.ilike(like)))

        rows = q.order_by(AttributeItem.sorting_index.asc(), AttributeItem.id.asc()).all()
        return [_serialize_attr(r) for r in rows]

    if act_l in ("save", "create", "update"):
        item = payload.get("Item") or payload.get("item") or payload
        if not isinstance(item, dict):
            raise HTTPException(status_code=400, detail="Invalid attribute payload.")
        rid = int(item.get("id") or 0)
        attr_type = str(item.get("type") or payload.get("domaintype") or "").strip().upper()
        code = str(item.get("code") or "").strip()
        name = str(item.get("name") or "").strip()
        if not attr_type:
            raise HTTPException(status_code=400, detail="Select Type before saving an attribute.")
        if not code:
            raise HTTPException(status_code=400, detail="Code is required.")
        if not name:
            raise HTTPException(status_code=400, detail="Name is required.")

        try:
            sorting_index = int(item.get("sortingindex") or 0)
        except Exception:
            sorting_index = 0
        is_active = bool(item.get("isactive", item.get("active", True)))

        ensure_attr_type_seeded(attr_type, db, static_ref_lists)

        dup_q = db.query(AttributeItem).filter(
            AttributeItem.attr_type == attr_type,
            (func.lower(AttributeItem.code) == code.lower()) | (func.lower(AttributeItem.name) == name.lower()),
        )
        if rid > 0:
            dup_q = dup_q.filter(AttributeItem.id != rid)
        dup = dup_q.first()
        if dup:
            raise HTTPException(
                status_code=400,
                detail=f"Duplicate Code or Name ('{code}' / '{name}') already exists under {attr_type}.",
            )

        rec: Optional[AttributeItem] = None
        if rid > 0:
            rec = db.query(AttributeItem).filter(AttributeItem.id == rid).first()
            if not rec:
                raise HTTPException(status_code=404, detail="Attribute record not found.")
            rec.attr_type = attr_type
            rec.code = code
            rec.name = name
            rec.sorting_index = sorting_index
            rec.is_active = is_active
            rec.updated_at = datetime.now(timezone.utc)
            _log_audit(db, "attribute_update", rec.id, {"type": attr_type, "code": code, "name": name, "isactive": is_active})
        else:
            rec = AttributeItem(
                attr_type=attr_type,
                code=code,
                name=name,
                sorting_index=sorting_index,
                is_active=is_active,
                is_builtin=False,
                extra_json="{}",
            )
            db.add(rec)
            db.flush()
            _log_audit(db, "attribute_create", rec.id, {"type": attr_type, "code": code, "name": name})

        db.commit()
        db.refresh(rec)
        return _serialize_attr(rec)

    if act_l in ("delete", "deletebyid", "deletelist"):
        item = payload.get("Item") or payload.get("item") or payload
        ids: List[int] = []
        if isinstance(payload.get("ids"), list):
            ids.extend(int(x) for x in payload["ids"] if str(x).isdigit() and int(x) > 0)
        elif isinstance(item, dict) and item.get("id"):
            try:
                ids.append(int(item["id"]))
            except Exception:
                pass
        elif payload.get("id"):
            try:
                ids.append(int(payload["id"]))
            except Exception:
                pass

        if not ids:
            raise HTTPException(status_code=400, detail="No valid attribute ID provided for deletion.")

        deleted_count = 0
        for del_id in ids:
            rec = db.query(AttributeItem).filter(AttributeItem.id == del_id).first()
            if not rec:
                continue
            ref_err = _check_attribute_references(rec, db)
            if ref_err:
                raise HTTPException(status_code=400, detail=ref_err)
            _log_audit(db, "attribute_delete", rec.id, {"type": rec.attr_type, "code": rec.code, "name": rec.name})
            db.delete(rec)
            deleted_count += 1

        if deleted_count == 0:
            raise HTTPException(status_code=404, detail="Attribute record not found.")

        db.commit()
        return {"id": 0, "deleted": deleted_count, "success": True}

    return None
