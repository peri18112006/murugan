import base64
import mimetypes
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from fastapi import HTTPException
from sqlalchemy.orm import Session

from .gst_validation import validate_gstin_or_raise
from .models import (
    AuditLog,
    Product,
    PurchaseOrder,
    Supplier,
    SupplierAddress,
    SupplierAttachment,
    SupplierBrandLink,
    SupplierProductLink,
    SupplierProfile,
    UploadedFile,
)
from .supplier_payment_handlers import _num

UPLOAD_DIR = Path(__file__).resolve().parent.parent / "uploads"
ALLOWED_UPLOAD_EXTS = {".png", ".jpg", ".jpeg", ".gif", ".webp", ".bmp", ".pdf", ".doc", ".docx", ".xls", ".xlsx"}
MAX_UPLOAD_BYTES = 5 * 1024 * 1024  # 5 MB


def _int_or_none(val: Any) -> Optional[int]:
    if val in (None, "", "null", "undefined"):
        return None
    try:
        n = int(float(str(val).strip()))
        return n if n != 0 else None
    except (TypeError, ValueError):
        return None


def _float_or_none(val: Any) -> Optional[float]:
    if val in (None, "", "null", "undefined"):
        return None
    try:
        return float(str(val).strip())
    except (TypeError, ValueError):
        return None


def store_file_bytes(
    db: Session,
    filename: str,
    raw_bytes: bytes,
    content_type: Optional[str] = None,
    org_id: int = 1,
    allowed_exts: Optional[set] = None,
) -> UploadedFile:
    safe_name = Path(filename or "attachment.bin").name
    ext = Path(safe_name).suffix.lower() or ".bin"
    valid_exts = allowed_exts if allowed_exts is not None else ALLOWED_UPLOAD_EXTS
    if ext not in valid_exts:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type '{ext}'. Allowed: {', '.join(sorted(valid_exts))}",
        )
    if len(raw_bytes) == 0:
        raise HTTPException(status_code=400, detail="Uploaded file is empty")
    if len(raw_bytes) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=400, detail="File exceeds 5 MB limit")

    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    file_key = f"sup_{int(datetime.now(timezone.utc).timestamp())}_{uuid.uuid4().hex[:8]}{ext}"
    dest = UPLOAD_DIR / file_key
    dest.write_bytes(raw_bytes)

    ctype = content_type or mimetypes.guess_type(safe_name)[0] or "application/octet-stream"
    rec = UploadedFile(
        file_key=file_key,
        org_id=org_id,
        original_name=safe_name,
        content_type=ctype,
        file_size=len(raw_bytes),
        storage_path=str(dest),
    )
    db.add(rec)
    db.commit()
    db.refresh(rec)
    return rec


def store_data_url_if_needed(db: Session, raw_val: str, fallback_name: str = "attachment.png") -> str:
    s = str(raw_val or "").strip()
    if not s:
        return ""
    if not s.startswith("data:"):
        return Path(s).name
    try:
        header, b64_part = s.split(",", 1)
        ctype = header.split(";")[0].replace("data:", "").strip() or "application/octet-stream"
        raw_bytes = base64.b64decode(b64_part)
        ext = mimetypes.guess_extension(ctype) or Path(fallback_name).suffix or ".png"
        if ext == ".jpe":
            ext = ".jpg"
        name = fallback_name if Path(fallback_name).suffix else f"{fallback_name}{ext}"
        rec = store_file_bytes(db, name, raw_bytes, ctype)
        return rec.file_key
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Invalid attachment data: {exc}") from exc


def resolve_uploaded_file_path(db: Session, file_key: str) -> Tuple[Path, str, str]:
    safe_key = Path(file_key or "").name
    rec = db.query(UploadedFile).filter(UploadedFile.file_key == safe_key).first()
    if rec:
        p = Path(rec.storage_path)
        if p.exists():
            return p, rec.content_type or "application/octet-stream", rec.original_name or safe_key
    disk_path = UPLOAD_DIR / safe_key
    if disk_path.exists():
        ctype = mimetypes.guess_type(str(disk_path))[0] or "application/octet-stream"
        return disk_path, ctype, safe_key
    raise HTTPException(status_code=404, detail="Attachment file not found")


def _build_city_lookup(ref_lists: Dict[str, Any]) -> Dict[str, int]:
    out: Dict[str, int] = {}
    for c in ref_lists.get("CITY", []):
        out[str(c.get("name") or "").strip().lower()] = int(c["id"])
    return out


def _serialize_supplier(
    sup: Supplier,
    db: Session,
    ref_lists: Dict[str, Any],
) -> Dict[str, Any]:
    prof = db.query(SupplierProfile).filter(SupplierProfile.supplier_id == sup.id).first()
    addrs = (
        db.query(SupplierAddress)
        .filter(SupplierAddress.supplier_id == sup.id)
        .order_by(SupplierAddress.id.asc())
        .all()
    )
    prod_links = (
        db.query(SupplierProductLink)
        .filter(SupplierProductLink.supplier_id == sup.id)
        .order_by(SupplierProductLink.id.asc())
        .all()
    )
    brand_links = (
        db.query(SupplierBrandLink)
        .filter(SupplierBrandLink.supplier_id == sup.id)
        .order_by(SupplierBrandLink.id.asc())
        .all()
    )
    atts = (
        db.query(SupplierAttachment)
        .filter(SupplierAttachment.supplier_id == sup.id)
        .order_by(SupplierAttachment.id.asc())
        .all()
    )

    city_by_name = _build_city_lookup(ref_lists)
    city_name_by_id = {int(c["id"]): c["name"] for c in ref_lists.get("CITY", [])}
    addr_type_by_id = {int(t["id"]): t["name"] for t in ref_lists.get("ADDRESSTYPE", [])}
    doc_type_by_id = {int(t["id"]): t["name"] for t in ref_lists.get("DOCTYPE", [])}

    resolved_city_id = prof.city_id if prof and prof.city_id else city_by_name.get((sup.city or "").strip().lower(), 1)
    resolved_city_name = city_name_by_id.get(resolved_city_id or 0, sup.city or "")
    is_interstate = prof.is_interstate_sale if prof else (bool(sup.gstin) and not str(sup.gstin).startswith("33"))

    address_list = [
        {
            "id": a.id,
            "typeid": a.type_id or "",
            "typename": a.type_name or addr_type_by_id.get(int(a.type_id or 0), ""),
            "contactnumber": a.contact_number or "",
            "address": a.address or "",
            "cityid": a.city_id or "",
            "stateid": a.state_id or "",
            "countryid": a.country_id or "",
            "pincode": a.pincode or "",
        }
        for a in addrs
    ]

    attachment_list = [
        {
            "id": att.id,
            "title": att.doc_type_id or "",
            "typename": att.doc_type_name or doc_type_by_id.get(int(att.doc_type_id or 0), ""),
            "image": att.file_key or "",
            "filename": att.filename or att.file_key or "",
            "contenttype": att.content_type or "",
        }
        for att in atts
    ]

    product_items = [{"id": pl.product_id} for pl in prod_links]
    brand_items = [{"id": bl.brand_id} for bl in brand_links]

    company_obj: Dict[str, Any] = {
        "id": prof.id if prof else sup.id,
        "supplierid": sup.id,
        "name": (prof.company_reg_name if prof and prof.company_reg_name else sup.name) or "",
        "tinanddate": sup.gstin or "",
        "address": (prof.address if prof else "") or "",
        "cityid": resolved_city_id or "",
        "districtid": (prof.district_id if prof else None) or "",
        "stateid": (prof.state_id if prof else None) or 33,
        "countryid": (prof.country_id if prof else None) or 1,
        "pincode": (prof.pincode if prof else "") or "",
        "preferredtransportid": (prof.preferred_transport_id if prof else None) or "",
        "msmeno": (prof.msme_no if prof else "") or "",
        "tdsgroupid": (prof.tds_group_id if prof else None) or "",
        "agentid": (prof.agent_id if prof else None) or "",
        "tan": (prof.tan if prof else "") or "",
        "pan": (prof.pan if prof else "") or "",
        "bankid": (prof.bank_id if prof else None) or "",
        "bankbranch": (prof.bank_branch if prof else "") or "",
        "bankaccountname": (prof.bank_account_name if prof else "") or "",
        "bankifci": (prof.bank_ifci if prof else "") or "",
        "bankaccountno": (prof.bank_account_no if prof else "") or "",
        "isinterstatesale": is_interstate,
        "addresslist": address_list,
        "attachment": attachment_list,
    }

    supplier_obj: Dict[str, Any] = {
        "id": sup.id,
        "rowtype": prof.rowtype if prof else 0,
        "code": sup.code or "",
        "name": sup.name or "",
        "companyname": company_obj["name"],
        "contactperson": (prof.contact_person if prof else "") or sup.name or "",
        "contactnumber": sup.phone or "",
        "mobileno": sup.phone or "",
        "emailid": (prof.email_id if prof else "") or "",
        "locationid": (prof.company_location_id if prof else None) or 1,
        "suppliergroupid": (prof.supplier_group_id if prof else None) or "",
        "buyergroupid": (prof.buyer_group_id if prof else None) or "",
        "deliverylocationid": (prof.delivery_location_id if prof else None) or "",
        "minpurdisctpercentage": prof.min_pur_disc_pct if prof and prof.min_pur_disc_pct is not None else "",
        "intrateagrmnt": prof.int_rate if prof and prof.int_rate is not None else "",
        "intrateagrmntdays": prof.int_days if prof and prof.int_days is not None else "",
        "discountdays": prof.discount_days if prof and prof.discount_days is not None else "",
        "discountpercentage": prof.discount_percentage if prof and prof.discount_percentage is not None else "",
        "minmargin": prof.min_margin if prof and prof.min_margin is not None else "",
        "maxmargin": prof.max_margin if prof and prof.max_margin is not None else "",
        "creditdays": prof.credit_days if prof else 0,
        "soldpercentage": prof.sold_percentage if prof else 0,
        "autopo_lead": prof.autopo_lead if prof and prof.autopo_lead is not None else "",
        "autopo_rate": prof.autopo_rate if prof and prof.autopo_rate is not None else "",
        "limit_billvaluetaxable": prof.limit_billvaluetaxable if prof else False,
        "limit_billvalue": prof.limit_billvalue if prof and prof.limit_billvalue is not None else "",
        "isunregistered": prof.is_unregistered if prof else False,
        "supportpo": prof.support_po if prof else False,
        "activatedon": (prof.activated_on if prof else "") or "",
        "deactivatedon": (prof.deactivated_on if prof else "") or "",
        "closed": prof.closed if prof else False,
        "asupplierid": (prof.a_supplier_id if prof else None) or "",
        "internal": prof.internal if prof else False,
        "isactive": prof.is_active if prof else True,
        "activestatus": prof.active_status if prof else 2,
        "defaultsectionid": (prof.default_section_id if prof else None) or "",
        "remarks": (prof.remarks if prof else "") or "",
        "product": product_items,
        "brand": brand_items,
        "companylist": [company_obj],
        "SupplierCompany": company_obj,
        # Flattened summary columns for Search grid
        "city": resolved_city_name,
        "cityid": resolved_city_id or "",
        "address": company_obj["address"],
        "tinanddate": company_obj["tinanddate"],
        "gstno": company_obj["tinanddate"],
        "msmeno": company_obj["msmeno"],
        "agentid": company_obj["agentid"],
        "preferredtransportid": company_obj["preferredtransportid"],
        "isinterstatesale": is_interstate,
        "balance": float(sup.payable_balance or 0),
    }
    return supplier_obj


def handle_supplier_service_action(
    act: str,
    payload: Dict[str, Any],
    db: Session,
    ref_lists: Dict[str, Any],
) -> Any:
    if act == "search":
        flt = dict(payload.get("Item") or payload or {})
        q_name = str(flt.get("name") or "").strip().lower()
        q_gst = str(flt.get("tinanddate") or "").strip().lower()
        q_city = _int_or_none(flt.get("cityid"))
        q_agent = _int_or_none(flt.get("agentid"))
        q_rowtype = flt.get("rowtype")
        q_status = _int_or_none(flt.get("activestatus"))
        q_inactive = bool(flt.get("inactive"))
        q_closed = bool(flt.get("closed"))
        q_igst = bool(flt.get("isinterstatesale"))
        q_hasgst = bool(flt.get("hasgst"))

        suppliers = db.query(Supplier).order_by(Supplier.id.asc()).all()
        out: List[Dict[str, Any]] = []
        for s in suppliers:
            row = _serialize_supplier(s, db, ref_lists)
            if q_name and q_name not in row["name"].lower() and q_name not in row["code"].lower():
                continue
            if q_gst and q_gst not in row["tinanddate"].lower():
                continue
            if q_city and int(_num(row.get("cityid"), 0)) != q_city:
                continue
            if q_agent and int(_num(row.get("agentid"), 0)) != q_agent:
                continue
            if q_rowtype not in (None, "", -1, "-1") and int(_num(row.get("rowtype"), 0)) != int(_num(q_rowtype, 0)):
                continue
            if q_status and int(_num(row.get("activestatus"), 2)) != q_status:
                continue
            if q_inactive and row.get("isactive", True):
                continue
            if q_closed and not row.get("closed", False):
                continue
            if q_igst and not row.get("isinterstatesale", False):
                continue
            if q_hasgst and not str(row.get("tinanddate") or "").strip():
                continue
            out.append(row)
        return out

    if act == "preparelist":
        item = dict(payload.get("Item") or payload or {})
        sid = _int_or_none(item.get("id") or item.get("supplierid") or payload.get("id"))
        if not sid:
            return None
        sup = db.query(Supplier).filter(Supplier.id == sid).first()
        if not sup:
            raise HTTPException(status_code=404, detail="Supplier not found")
        return _serialize_supplier(sup, db, ref_lists)

    if act in ("save", "update"):
        item = dict(payload.get("Item") or payload or {})
        sup_in = dict(item.get("Suppliers") or item)
        comp_in = dict(
            item.get("SupplierCompany")
            or sup_in.get("SupplierCompany")
            or (sup_in.get("companylist")[0] if isinstance(sup_in.get("companylist"), list) and sup_in.get("companylist") else None)
            or {}
        )

        sup_name = str(sup_in.get("name") or "").strip()
        comp_name = str(comp_in.get("name") or sup_name).strip()
        contact_person = str(sup_in.get("contactperson") or "").strip()
        contact_no = str(sup_in.get("contactnumber") or sup_in.get("mobileno") or "").strip()
        primary_addr = str(comp_in.get("address") or sup_in.get("address") or "").strip()

        if not sup_name:
            raise HTTPException(status_code=400, detail="Supplier Name is required")
        if not comp_name:
            raise HTTPException(status_code=400, detail="Company Reg.Name is required")
        if not contact_person:
            raise HTTPException(status_code=400, detail="Contact Person is required")
        if not contact_no:
            raise HTTPException(status_code=400, detail="Contact No is required")
        if not primary_addr:
            raise HTTPException(status_code=400, detail="Address is required")

        city_map = {int(c["id"]): c["name"] for c in ref_lists.get("CITY", [])}
        addr_type_map = {int(t["id"]): t["name"] for t in ref_lists.get("ADDRESSTYPE", [])}
        doc_type_map = {int(t["id"]): t["name"] for t in ref_lists.get("DOCTYPE", [])}

        city_id = _int_or_none(comp_in.get("cityid") or sup_in.get("cityid"))
        city_name = city_map.get(city_id or 0, str(sup_in.get("city") or "Madurai"))
        raw_gstin = comp_in.get("tinanddate") or sup_in.get("tinanddate") or sup_in.get("gstno") or ""
        gstin = validate_gstin_or_raise(raw_gstin, db, required=False)
        sid = _int_or_none(sup_in.get("id") or item.get("id"))

        sup = db.query(Supplier).filter(Supplier.id == sid).first() if sid else None
        if not sup:
            count = db.query(Supplier).count()
            code = str(sup_in.get("code") or "").strip().upper() or f"SUP-{101 + count}"
            existing_code = db.query(Supplier).filter(Supplier.code == code).first()
            if existing_code:
                code = f"SUP-{int(datetime.now(timezone.utc).timestamp()) % 100000}"
            sup = Supplier(
                code=code,
                name=sup_name.upper(),
                phone=contact_no,
                gstin=gstin,
                city=city_name,
            )
            db.add(sup)
            db.flush()
            action_name = "create"
        else:
            if str(sup_in.get("code") or "").strip():
                sup.code = str(sup_in.get("code")).strip().upper()
            sup.name = sup_name.upper()
            sup.phone = contact_no
            sup.gstin = gstin
            sup.city = city_name
            action_name = "update"

        prof = db.query(SupplierProfile).filter(SupplierProfile.supplier_id == sup.id).first()
        if not prof:
            prof = SupplierProfile(supplier_id=sup.id)
            db.add(prof)

        prof.rowtype = int(_num(sup_in.get("rowtype"), 0))
        prof.contact_person = contact_person
        prof.email_id = str(sup_in.get("emailid") or "")
        prof.company_reg_name = comp_name
        prof.address = primary_addr
        prof.city_id = city_id
        prof.district_id = _int_or_none(comp_in.get("districtid"))
        prof.state_id = _int_or_none(comp_in.get("stateid"))
        prof.country_id = _int_or_none(comp_in.get("countryid"))
        prof.pincode = str(comp_in.get("pincode") or "")
        prof.preferred_transport_id = _int_or_none(comp_in.get("preferredtransportid"))
        prof.company_location_id = _int_or_none(sup_in.get("locationid"))
        prof.supplier_group_id = _int_or_none(sup_in.get("suppliergroupid"))
        prof.buyer_group_id = _int_or_none(sup_in.get("buyergroupid"))
        prof.delivery_location_id = _int_or_none(sup_in.get("deliverylocationid"))
        prof.credit_days = float(_num(sup_in.get("creditdays"), 0))
        prof.sold_percentage = float(_num(sup_in.get("soldpercentage"), 0))
        prof.min_margin = _float_or_none(sup_in.get("minmargin"))
        prof.max_margin = _float_or_none(sup_in.get("maxmargin"))
        prof.discount_days = _int_or_none(sup_in.get("discountdays"))
        prof.discount_percentage = _float_or_none(sup_in.get("discountpercentage"))
        prof.min_pur_disc_pct = _float_or_none(sup_in.get("minpurdisctpercentage"))
        prof.int_rate = _float_or_none(sup_in.get("intrateagrmnt"))
        prof.int_days = _int_or_none(sup_in.get("intrateagrmntdays"))
        prof.autopo_lead = _int_or_none(sup_in.get("autopo_lead"))
        prof.autopo_rate = _float_or_none(sup_in.get("autopo_rate"))
        prof.limit_billvalue = _float_or_none(sup_in.get("limit_billvalue"))
        prof.limit_billvaluetaxable = bool(sup_in.get("limit_billvaluetaxable"))
        prof.is_unregistered = bool(sup_in.get("isunregistered"))
        prof.support_po = bool(sup_in.get("supportpo"))
        prof.msme_no = str(comp_in.get("msmeno") or "")
        prof.tds_group_id = _int_or_none(comp_in.get("tdsgroupid"))
        prof.agent_id = _int_or_none(comp_in.get("agentid"))
        prof.tan = str(comp_in.get("tan") or "")
        prof.pan = str(comp_in.get("pan") or "")
        prof.bank_id = _int_or_none(comp_in.get("bankid"))
        prof.bank_branch = str(comp_in.get("bankbranch") or "")
        prof.bank_account_name = str(comp_in.get("bankaccountname") or "")
        prof.bank_ifci = str(comp_in.get("bankifci") or "")
        prof.bank_account_no = str(comp_in.get("bankaccountno") or "")
        prof.activated_on = str(sup_in.get("activatedon") or "")
        prof.deactivated_on = str(sup_in.get("deactivatedon") or "")
        prof.closed = bool(sup_in.get("closed"))
        prof.a_supplier_id = _int_or_none(sup_in.get("asupplierid"))
        prof.is_interstate_sale = bool(comp_in.get("isinterstatesale"))
        prof.internal = bool(sup_in.get("internal"))
        prof.is_active = bool(sup_in.get("isactive", True))
        prof.active_status = int(_num(sup_in.get("activestatus"), 2))
        prof.default_section_id = _int_or_none(sup_in.get("defaultsectionid"))
        prof.remarks = str(sup_in.get("remarks") or "")
        prof.updated_at = datetime.now(timezone.utc)

        # Replace Advance child collections cleanly inside this transaction
        db.query(SupplierAddress).filter(SupplierAddress.supplier_id == sup.id).delete(synchronize_session=False)
        for a in list(comp_in.get("addresslist") or []):
            t_id = _int_or_none(a.get("typeid"))
            t_name = str(a.get("typename") or addr_type_map.get(t_id or 0, "")).strip()
            db.add(
                SupplierAddress(
                    supplier_id=sup.id,
                    type_id=t_id,
                    type_name=t_name,
                    contact_number=str(a.get("contactnumber") or "").strip(),
                    address=str(a.get("address") or "").strip(),
                    city_id=_int_or_none(a.get("cityid")),
                    state_id=_int_or_none(a.get("stateid")),
                    country_id=_int_or_none(a.get("countryid")),
                    pincode=str(a.get("pincode") or "").strip(),
                )
            )

        db.query(SupplierProductLink).filter(SupplierProductLink.supplier_id == sup.id).delete(synchronize_session=False)
        valid_pids = {p.id for p in db.query(Product.id).all()}
        seen_pids = set()
        for pr in list(sup_in.get("product") or []):
            pid = _int_or_none(pr.get("id") if isinstance(pr, dict) else pr)
            if pid and pid in valid_pids and pid not in seen_pids:
                seen_pids.add(pid)
                db.add(SupplierProductLink(supplier_id=sup.id, product_id=pid))

        db.query(SupplierBrandLink).filter(SupplierBrandLink.supplier_id == sup.id).delete(synchronize_session=False)
        seen_bids = set()
        for br in list(sup_in.get("brand") or []):
            bid = _int_or_none(br.get("id") if isinstance(br, dict) else br)
            if bid and bid not in seen_bids:
                seen_bids.add(bid)
                db.add(SupplierBrandLink(supplier_id=sup.id, brand_id=bid))

        db.query(SupplierAttachment).filter(SupplierAttachment.supplier_id == sup.id).delete(synchronize_session=False)
        for att in list(comp_in.get("attachment") or []):
            d_id = _int_or_none(att.get("title") or att.get("typeid"))
            d_name = str(att.get("typename") or doc_type_map.get(d_id or 0, "")).strip()
            fname = str(att.get("filename") or "attachment.png").strip()
            fkey = store_data_url_if_needed(db, str(att.get("image") or ""), fallback_name=fname)
            if not fkey:
                continue
            db.add(
                SupplierAttachment(
                    supplier_id=sup.id,
                    doc_type_id=d_id,
                    doc_type_name=d_name,
                    file_key=fkey,
                    filename=fname,
                    content_type=str(att.get("contenttype") or mimetypes.guess_type(fname)[0] or "image/png"),
                )
            )

        db.add(
            AuditLog(
                entity="supplier",
                entity_id=str(sup.id),
                action=action_name,
                actor="admin@svs",
                detail=f"{sup.code} {sup.name} section={prof.default_section_id} addrs={len(list(comp_in.get('addresslist') or []))}",
            )
        )
        db.commit()
        db.refresh(sup)

        hydrated = _serialize_supplier(sup, db, ref_lists)
        return {"success": True, "Item": hydrated, "id": sup.id}

    if act == "delete":
        sid = _int_or_none(payload.get("id") or (payload.get("Item") or {}).get("id"))
        if not sid:
            raise HTTPException(status_code=400, detail="Supplier id is required")
        has_pos = db.query(PurchaseOrder).filter(PurchaseOrder.supplier_id == sid).first()
        if has_pos:
            raise HTTPException(status_code=400, detail="Cannot delete supplier referenced by existing Purchase Orders")
        sup = db.query(Supplier).filter(Supplier.id == sid).first()
        if sup:
            db.query(SupplierAddress).filter(SupplierAddress.supplier_id == sid).delete(synchronize_session=False)
            db.query(SupplierProductLink).filter(SupplierProductLink.supplier_id == sid).delete(synchronize_session=False)
            db.query(SupplierBrandLink).filter(SupplierBrandLink.supplier_id == sid).delete(synchronize_session=False)
            db.query(SupplierAttachment).filter(SupplierAttachment.supplier_id == sid).delete(synchronize_session=False)
            db.query(SupplierProfile).filter(SupplierProfile.supplier_id == sid).delete(synchronize_session=False)
            db.delete(sup)
            db.commit()
        return {"success": True}

    if act == "changestatus":
        item = dict(payload.get("Item") or payload or {})
        ids = [_int_or_none(x) for x in (item.get("ids") or payload.get("ids") or [])]
        ids = [x for x in ids if x]
        st = int(_num(item.get("statusid") or payload.get("statusid"), 2))
        for sid in ids:
            prof = db.query(SupplierProfile).filter(SupplierProfile.supplier_id == sid).first()
            if not prof:
                sup = db.query(Supplier).filter(Supplier.id == sid).first()
                if not sup:
                    continue
                prof = SupplierProfile(supplier_id=sid, company_reg_name=sup.name)
                db.add(prof)
            prof.active_status = st
            prof.is_active = st == 2
        db.commit()
        return {"success": True, "updated": len(ids)}

    return None
