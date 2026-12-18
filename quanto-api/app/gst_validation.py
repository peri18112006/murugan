import json
import re
from typing import Any, Dict, List, Optional

from fastapi import HTTPException
from sqlalchemy.orm import Session

from .models import Customer, QuantoRecord, Supplier, SupplierProfile

# Official Indian 15-character GSTIN format (matches original QUANTO validation regex)
GSTIN_REGEX = re.compile(r"^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$")


def normalize_gstin(raw: Any) -> str:
    if raw is None:
        return ""
    return str(raw).strip().upper()


def is_valid_gstin_format(raw: Any) -> bool:
    gst = normalize_gstin(raw)
    if len(gst) != 15:
        return False
    if gst.startswith("00"):
        return False
    return bool(GSTIN_REGEX.match(gst))


def get_registered_portal_gstins(db: Session, company_id: Optional[int] = None) -> List[str]:
    """Return normalized GSTIN(s) from registered CompanyService portal records in SQLite."""
    recs = (
        db.query(QuantoRecord)
        .filter(QuantoRecord.service.ilike("CompanyService"))
        .order_by(QuantoRecord.id.asc())
        .all()
    )
    specific: List[str] = []
    all_registered: List[str] = []
    for r in recs:
        try:
            d = json.loads(r.payload_json or "{}")
        except Exception:
            continue
        gst = normalize_gstin(d.get("tinanddate") or d.get("gstno"))
        if not gst or not is_valid_gstin_format(gst):
            continue
        if gst not in all_registered:
            all_registered.append(gst)
        if company_id and int(r.id) == int(company_id):
            specific.append(gst)
    return specific if specific else all_registered


def validate_gstin_or_raise(
    raw: Any,
    db: Optional[Session] = None,
    *,
    required: bool = False,
    check_portal_match: bool = False,
    company_id: Optional[int] = None,
) -> str:
    gst = normalize_gstin(raw)
    if not gst:
        if required:
            raise HTTPException(status_code=400, detail="Not Valid GST.")
        return ""
    if not is_valid_gstin_format(gst):
        raise HTTPException(status_code=400, detail="Not Valid GST.")
    if check_portal_match and db is not None:
        portal_gsts = get_registered_portal_gstins(db, company_id=company_id)
        if portal_gsts and gst not in portal_gsts:
            raise HTTPException(
                status_code=400,
                detail="GST Number does not match with the registered portal GST Number.",
            )
    return gst


def lookup_gstin_in_local_records(raw_gst: str, db: Session) -> Dict[str, Any]:
    """Validate GSTIN and look up matching taxpayer info in local DB records (external GSP portal not bundled)."""
    gst = validate_gstin_or_raise(raw_gst, db, required=True, check_portal_match=False)

    # Search CompanyService records first
    comp_recs = db.query(QuantoRecord).filter(QuantoRecord.service.ilike("CompanyService")).all()
    for cr in comp_recs:
        try:
            d = json.loads(cr.payload_json or "{}")
        except Exception:
            continue
        if normalize_gstin(d.get("tinanddate") or d.get("gstno")) == gst:
            return {
                "gstin": gst,
                "tradeNam": d.get("billingname") or d.get("name") or "",
                "lgnm": d.get("name") or "",
                "source": "company_registry",
                "pradr": {
                    "addr": {
                        "bno": "",
                        "bnm": "",
                        "flno": "",
                        "st": d.get("address") or "",
                        "loc": "",
                        "city": "",
                        "dst": "",
                        "stcd": "",
                        "pncd": d.get("pincode") or "",
                        "address": d.get("address") or "",
                    }
                },
                "adadr": [],
            }

    # Search Suppliers
    sups = db.query(Supplier).all()
    for s in sups:
        if normalize_gstin(s.gstin) == gst:
            prof = db.query(SupplierProfile).filter(SupplierProfile.supplier_id == s.id).first()
            return {
                "gstin": gst,
                "tradeNam": (prof.company_reg_name if prof and prof.company_reg_name else s.name) or "",
                "lgnm": s.name or "",
                "source": "supplier_registry",
                "pradr": {
                    "addr": {
                        "bno": "",
                        "bnm": "",
                        "flno": "",
                        "st": (prof.address if prof else "") or "",
                        "loc": "",
                        "city": s.city or "",
                        "dst": "",
                        "stcd": "",
                        "pncd": (prof.pincode if prof else "") or "",
                        "address": (prof.address if prof else "") or "",
                    }
                },
                "adadr": [],
            }

    # Search Customers
    custs = db.query(Customer).all()
    for c in custs:
        if normalize_gstin(c.gstin) == gst:
            return {
                "gstin": gst,
                "tradeNam": c.name or "",
                "lgnm": c.name or "",
                "source": "customer_registry",
                "pradr": {
                    "addr": {
                        "bno": "",
                        "bnm": "",
                        "flno": "",
                        "st": c.city or "",
                        "loc": "",
                        "city": c.city or "",
                        "dst": "",
                        "stcd": "",
                        "pncd": "",
                        "address": c.city or "",
                    }
                },
                "adadr": [],
            }

    return {
        "gstin": gst,
        "tradeNam": "",
        "lgnm": "",
        "source": "format_verified_local",
        "pradr": {
            "addr": {
                "bno": "",
                "bnm": "",
                "flno": "",
                "st": "",
                "loc": "",
                "city": "",
                "dst": "",
                "stcd": "",
                "pncd": "",
                "address": "",
            }
        },
        "adadr": [],
    }
