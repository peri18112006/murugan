import json
from datetime import datetime, timezone
from typing import Any, Optional

from fastapi import HTTPException
from sqlalchemy.orm import Session

from .models import QuantoRecord, Supplier

WORKFLOW_CURSOR_SERVICE = "TransportWorkflowCursor"
WORKFLOW_CURSOR_DOC_NO = "ACTIVE"

STEP_ROUTES: dict[int, str] = {
    1: "/LREntry",
    2: "/Invoice",
    3: "/LRInvoiceItems",
    4: "/barcode",
}

STEP_LABELS: dict[int, str] = {
    1: "Transport Entry",
    2: "Invoice Details",
    3: "Product Entry",
    4: "Barcode Generation",
}


def _safe_json(raw: Optional[str]) -> dict[str, Any]:
    try:
        parsed = json.loads(raw or "{}")
        return parsed if isinstance(parsed, dict) else {}
    except Exception:
        return {}


def _is_nonempty(val: Any) -> bool:
    return val is not None and str(val).strip() != ""


def _is_positive_id(val: Any) -> bool:
    if val in (None, "", 0, "0"):
        return False
    try:
        return int(val) > 0
    except Exception:
        return True


def is_lr_entry_complete(payload: dict[str, Any]) -> bool:
    """Verify minimum required Transport Entry fields for Step 1 completion."""
    if not _is_positive_id(payload.get("lrcompanyid")):
        return False
    if not _is_positive_id(payload.get("modeofdelivery")):
        return False
    if not _is_nonempty(payload.get("lrno")):
        return False
    if not _is_positive_id(payload.get("supplierid")):
        return False
    return True


def validate_lr_entry_strict(entity: dict[str, Any]) -> None:
    """Strict Step 1 validation matching Transport Entry required fields."""
    if not _is_positive_id(entity.get("lrcompanyid")):
        raise HTTPException(status_code=400, detail="Company is required for Transport Entry")
    if not _is_positive_id(entity.get("modeofdelivery")):
        raise HTTPException(status_code=400, detail="LR Mode is required for Transport Entry")
    if not _is_nonempty(entity.get("lrno")):
        raise HTTPException(status_code=400, detail="LR No is required for Transport Entry")
    if not _is_nonempty(entity.get("lrdate")):
        raise HTTPException(status_code=400, detail="LR Date is required for Transport Entry")
    if not _is_positive_id(entity.get("supplierid")):
        raise HTTPException(status_code=400, detail="Supplier is required for Transport Entry")
    if not _is_positive_id(entity.get("agentid")):
        raise HTTPException(status_code=400, detail="Agent is required for Transport Entry")
    if not _is_nonempty(entity.get("lrentrydate")):
        raise HTTPException(status_code=400, detail="LR Entry Date is required for Transport Entry")
    for key, label, allow_zero in (
        ("noofbundels", "No Of Bundles", False),
        ("noofboxes", "No Of Boxes", True),
        ("noofpieces", "No Of Pieces", False),
    ):
        raw = entity.get(key)
        if not _is_nonempty(raw):
            raise HTTPException(status_code=400, detail=f"{label} is required for Transport Entry")
        try:
            num = float(raw)
        except Exception:
            raise HTTPException(status_code=400, detail=f"{label} must be numeric")
        if allow_zero and num < 0:
            raise HTTPException(status_code=400, detail=f"{label} cannot be negative")
        if not allow_zero and num <= 0:
            raise HTTPException(status_code=400, detail=f"{label} must be greater than 0")


def is_invoice_complete(payload: dict[str, Any]) -> bool:
    """Verify Step 2 (Invoice Details) completion on an LrinvoiceService record."""
    if not _is_positive_id(payload.get("companyid")):
        return False
    if not (_is_positive_id(payload.get("suppliercompanyid")) or _is_positive_id(payload.get("supplierid"))):
        return False
    if not _is_nonempty(payload.get("invoiceno")):
        return False
    if not _is_nonempty(payload.get("invoicedate")) or not _is_nonempty(payload.get("entrydate")):
        return False
    has_amount = float(payload.get("totalamount") or 0) > 0 or float(payload.get("baseamount") or 0) > 0
    has_taxes = isinstance(payload.get("Lrinvoicetaxitems"), list) and len(payload.get("Lrinvoicetaxitems") or []) > 0
    has_items = isinstance(payload.get("Lrinvoiceitems"), list) and len(payload.get("Lrinvoiceitems") or []) > 0
    has_history = isinstance(payload.get("Items"), list) and len(payload.get("Items") or []) > 0
    return has_amount or has_taxes or has_items or has_history


def is_products_complete(payload: dict[str, Any]) -> bool:
    """Verify Step 3 (Product Entry) completion on an LrinvoiceService record."""
    items = payload.get("Lrinvoiceitems")
    if not isinstance(items, list) or len(items) == 0:
        return False
    return all(_is_positive_id(it.get("productid")) and float(it.get("buyingqty") or 0) > 0 for it in items if isinstance(it, dict))


def is_barcode_complete(payload: dict[str, Any]) -> bool:
    """Verify Step 4 (Barcode Generation) completion on an LrinvoiceService record."""
    if not is_products_complete(payload):
        return False
    items = payload.get("Lrinvoiceitems") or []
    return all(_is_nonempty(it.get("barcode")) for it in items if isinstance(it, dict))


def _get_cursor_record(db: Session) -> Optional[QuantoRecord]:
    return (
        db.query(QuantoRecord)
        .filter(
            QuantoRecord.service == WORKFLOW_CURSOR_SERVICE,
            QuantoRecord.doc_no == WORKFLOW_CURSOR_DOC_NO,
        )
        .first()
    )


def get_active_cursor(db: Session) -> dict[str, Optional[int]]:
    rec = _get_cursor_record(db)
    if not rec:
        return {"active_lr_id": None, "active_invoice_id": None}
    data = _safe_json(rec.payload_json)
    lr_id = data.get("active_lr_id")
    inv_id = data.get("active_invoice_id")
    return {
        "active_lr_id": int(lr_id) if lr_id else None,
        "active_invoice_id": int(inv_id) if inv_id else None,
    }


def set_active_cursor(db: Session, active_lr_id: Optional[int], active_invoice_id: Optional[int]) -> None:
    rec = _get_cursor_record(db)
    payload = {
        "active_lr_id": int(active_lr_id) if active_lr_id else None,
        "active_invoice_id": int(active_invoice_id) if active_invoice_id else None,
    }
    now = datetime.now(timezone.utc)
    if rec:
        rec.payload_json = json.dumps(payload)
        rec.status = "Active" if payload["active_lr_id"] else "Empty"
        rec.updated_at = now
    else:
        db.add(
            QuantoRecord(
                service=WORKFLOW_CURSOR_SERVICE,
                doc_no=WORKFLOW_CURSOR_DOC_NO,
                status="Active" if payload["active_lr_id"] else "Empty",
                payload_json=json.dumps(payload),
            )
        )
    db.commit()


def _find_linked_invoice(
    db: Session,
    lr_id: Optional[int],
    lr_entry_no: str = "",
    preferred_invoice_id: Optional[int] = None,
) -> Optional[QuantoRecord]:
    inv_recs = (
        db.query(QuantoRecord)
        .filter(QuantoRecord.service == "LrinvoiceService")
        .order_by(QuantoRecord.id.desc())
        .all()
    )
    if preferred_invoice_id:
        for r in inv_recs:
            if r.id == preferred_invoice_id:
                d = _safe_json(r.payload_json)
                if not d.get("isdirectpurchase") and not d.get("is_grn"):
                    if not lr_id or str(d.get("lrid") or "") == str(lr_id) or (lr_entry_no and str(d.get("lrentryno") or "") == lr_entry_no):
                        return r
    if not lr_id and not lr_entry_no:
        return None
    for r in inv_recs:
        d = _safe_json(r.payload_json)
        if d.get("isdirectpurchase") or d.get("is_grn"):
            continue
        if lr_id and str(d.get("lrid") or "") == str(lr_id):
            return r
        if lr_entry_no and str(d.get("lrentryno") or "").strip().lower() == lr_entry_no.strip().lower():
            return r
    return None


def _hydrate_lr_summary(rec: QuantoRecord, db: Session) -> dict[str, Any]:
    d = _safe_json(rec.payload_json)
    d["id"] = rec.id
    freight = float(d.get("freightcharge") or 0)
    loading = float(d.get("loadingcharge") or 0)
    if not d.get("lrexpense") and (freight or loading):
        d["lrexpense"] = round(freight + loading, 2)
    sup_id = d.get("supplierid")
    if sup_id and not d.get("SupplierGSTNo"):
        sup = db.query(Supplier).filter(Supplier.id == int(sup_id)).first()
        if sup:
            d["SupplierGSTNo"] = sup.gstin or ""
            d.setdefault("suppliername", sup.name)
    return d


def _hydrate_invoice_summary(rec: QuantoRecord, db: Session) -> dict[str, Any]:
    d = _safe_json(rec.payload_json)
    d["id"] = rec.id
    sup_id = d.get("suppliercompanyid") or d.get("supplierid")
    if sup_id:
        sup = db.query(Supplier).filter(Supplier.id == int(sup_id)).first()
        if sup:
            d["suppliername"] = d.get("suppliername") or sup.name
            d["suppliercompany"] = d.get("suppliercompany") or sup.name
            d["suppliercompanyname"] = d.get("suppliercompanyname") or sup.name
            d["suppliercityname"] = d.get("suppliercityname") or sup.city or ""
            d["suppliergstno"] = d.get("suppliergstno") or sup.gstin or ""
    if not d.get("companyname"):
        d["companyname"] = "SRI MURUGAN SILKS"
    inv_items = list(d.get("Lrinvoiceitems") or [])
    d["Lrinvoiceitems"] = inv_items
    d["Lrinvoicetaxitems"] = list(d.get("Lrinvoicetaxitems") or [])
    raw_hist = list(d.get("Items") or [])
    # Guard against older saves where Step 3 overwritten Items with product rows
    valid_hist = [
        it for it in raw_hist
        if isinstance(it, dict) and not (it.get("productid") and not it.get("invoiceno"))
    ]
    if not valid_hist and d.get("invoiceno"):
        valid_hist = [{
            "id": rec.id,
            "companyid": d.get("companyid") or 1,
            "suppliercompanyid": d.get("suppliercompanyid") or d.get("supplierid") or 0,
            "entrydate": d.get("entrydate") or "",
            "invoicedate": d.get("invoicedate") or "",
            "invoiceno": d.get("invoiceno") or "",
            "noofpieces": d.get("noofpieces") or 0,
            "noofbundle": d.get("noofbundle") or d.get("noofbundels") or 0,
            "baseamount": float(d.get("baseamount") or 0),
            "discount": float(d.get("discount") or 0),
            "plessvalue": float(d.get("plessvalue") or 0),
            "plessdiscount": float(d.get("plessdiscount") or 0),
            "taxamount": float(d.get("taxamount") or 0),
            "grossamount": float(d.get("grossamount") or 0),
            "otheramount": float(d.get("otheramount") or 0),
            "totalamount": float(d.get("totalamount") or 0),
            "billvalue": float(d.get("billvalue") or d.get("totalamount") or 0),
            "expensepercentage": float(d.get("expensepercentage") or 0),
            "expenseperpiece": float(d.get("expenseperpiece") or 0),
            "Lrinvoicetaxitems": list(d.get("Lrinvoicetaxitems") or []),
        }]
    elif len(valid_hist) == 1 and isinstance(valid_hist[0], dict):
        first_id = valid_hist[0].get("id")
        if not first_id or (isinstance(first_id, (int, float)) and int(first_id) > 1_000_000_000):
            valid_hist[0]["id"] = rec.id
    d["Items"] = valid_hist
    d["generatedpieces"] = sum(int(float(li.get("sellableqty") or 0)) for li in inv_items if li.get("barcode"))
    d["noofpieces"] = sum(int(float(li.get("buyingqty") or 0)) for li in inv_items) or int(float(d.get("noofpieces") or 0))
    d["PendingBarcodes"] = sum(1 for li in inv_items if not str(li.get("barcode") or "").strip())
    d["isgenerated"] = d["PendingBarcodes"] == 0 and len(inv_items) > 0
    return d


def sync_lr_record_workflow_meta(db: Session, lr_rec: QuantoRecord, inv_rec: Optional[QuantoRecord]) -> None:
    lr_data = _safe_json(lr_rec.payload_json)
    lr_ok = is_lr_entry_complete(lr_data)
    inv_data = _safe_json(inv_rec.payload_json) if inv_rec else {}
    inv_ok = bool(lr_ok and inv_rec and is_invoice_complete(inv_data))
    prod_ok = bool(inv_ok and is_products_complete(inv_data))
    bc_ok = bool(prod_ok and is_barcode_complete(inv_data))

    lr_data["workflow"] = {
        "transport_completed": lr_ok,
        "invoice_completed": inv_ok,
        "products_completed": prod_ok,
        "barcode_completed": bc_ok,
        "invoice_id": inv_rec.id if inv_rec else None,
        "invoiceno": inv_data.get("invoiceno") if inv_rec else "",
    }
    lr_rec.payload_json = json.dumps(lr_data)
    lr_rec.updated_at = datetime.now(timezone.utc)
    if bc_ok:
        lr_rec.status = "Completed"
    elif prod_ok:
        lr_rec.status = "Products Entered"
    elif inv_ok:
        lr_rec.status = "Invoiced"
    db.commit()


def evaluate_transport_workflow(
    db: Session,
    requested_step: Optional[int] = None,
    lr_id: Optional[int] = None,
    invoice_id: Optional[int] = None,
) -> dict[str, Any]:
    """Compute authoritative SQLite workflow state and enforce sequential step access."""
    cursor = get_active_cursor(db)
    target_lr_id = lr_id or cursor["active_lr_id"]
    target_inv_id = invoice_id or cursor["active_invoice_id"]

    lr_rec: Optional[QuantoRecord] = None
    inv_rec: Optional[QuantoRecord] = None

    if target_inv_id and not target_lr_id:
        candidate_inv = (
            db.query(QuantoRecord)
            .filter(QuantoRecord.service == "LrinvoiceService", QuantoRecord.id == int(target_inv_id))
            .first()
        )
        if candidate_inv:
            cd = _safe_json(candidate_inv.payload_json)
            if cd.get("lrid"):
                target_lr_id = int(cd["lrid"])

    if target_lr_id:
        lr_rec = (
            db.query(QuantoRecord)
            .filter(QuantoRecord.service == "LrentryService", QuantoRecord.id == int(target_lr_id))
            .first()
        )

    lr_data = _safe_json(lr_rec.payload_json) if lr_rec else {}
    step1_done = bool(lr_rec and is_lr_entry_complete(lr_data))

    if lr_rec:
        inv_rec = _find_linked_invoice(
            db,
            lr_rec.id,
            lr_entry_no=str(lr_data.get("lrentryno") or lr_rec.doc_no or ""),
            preferred_invoice_id=target_inv_id,
        )

    inv_data = _safe_json(inv_rec.payload_json) if inv_rec else {}
    step2_done = bool(step1_done and inv_rec and is_invoice_complete(inv_data))
    step3_done = bool(step2_done and is_products_complete(inv_data))
    step4_done = bool(step3_done and is_barcode_complete(inv_data))

    if not step1_done:
        earliest_incomplete_step = 1
        unlocked_max_step = 1
    elif not step2_done:
        earliest_incomplete_step = 2
        unlocked_max_step = 2
    elif not step3_done:
        earliest_incomplete_step = 3
        unlocked_max_step = 3
    else:
        earliest_incomplete_step = 4
        unlocked_max_step = 4

    allowed = True
    redirect_route: Optional[str] = None
    reason: Optional[str] = None
    if requested_step is not None and requested_step > unlocked_max_step:
        allowed = False
        redirect_route = STEP_ROUTES[earliest_incomplete_step]
        reason = (
            f"Complete Step {earliest_incomplete_step} ({STEP_LABELS[earliest_incomplete_step]}) "
            f"before accessing Step {requested_step} ({STEP_LABELS[requested_step]})."
        )

    return {
        "active_lr_id": lr_rec.id if lr_rec else None,
        "active_invoice_id": inv_rec.id if inv_rec else None,
        "earliest_incomplete_step": earliest_incomplete_step,
        "earliest_incomplete_route": STEP_ROUTES[earliest_incomplete_step],
        "unlocked_max_step": unlocked_max_step,
        "allowed": allowed,
        "redirect_route": redirect_route,
        "reason": reason,
        "steps": {
            "1": {
                "step": 1,
                "key": "transport",
                "route": "/LREntry",
                "label": STEP_LABELS[1],
                "completed": step1_done,
                "unlocked": True,
            },
            "2": {
                "step": 2,
                "key": "invoice",
                "route": "/Invoice",
                "label": STEP_LABELS[2],
                "completed": step2_done,
                "unlocked": unlocked_max_step >= 2,
            },
            "3": {
                "step": 3,
                "key": "products",
                "route": "/LRInvoiceItems",
                "label": STEP_LABELS[3],
                "completed": step3_done,
                "unlocked": unlocked_max_step >= 3,
            },
            "4": {
                "step": 4,
                "key": "barcode",
                "route": "/barcode",
                "label": STEP_LABELS[4],
                "completed": step4_done,
                "unlocked": unlocked_max_step >= 4,
            },
        },
        "lr_summary": _hydrate_lr_summary(lr_rec, db) if lr_rec else None,
        "invoice_summary": _hydrate_invoice_summary(inv_rec, db) if inv_rec else None,
    }
