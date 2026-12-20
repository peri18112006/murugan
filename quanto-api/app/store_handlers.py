import json
from datetime import date, datetime, timezone
from typing import Any, Dict, List

from fastapi import HTTPException
from sqlalchemy.orm import Session

from .models import Customer, Invoice, Product, PurchaseOrder, QuantoRecord, StockMovement, Supplier
from .supplier_payment_handlers import _iso_date, _num, _parse_date


def _now_ddmmyyyy() -> str:
    return datetime.now(timezone.utc).strftime("%d-%m-%Y")


def _search_qr(db: Session, svc: str) -> List[QuantoRecord]:
    return (
        db.query(QuantoRecord)
        .filter(QuantoRecord.service.ilike(svc))
        .order_by(QuantoRecord.id.desc())
        .all()
    )


def _save_qr(db: Session, svc: str, prefix: str, entity: Dict[str, Any], default_status: str = "Active") -> Dict[str, Any]:
    out = dict(entity)
    out["user_created"] = True
    rec_id = int(_num(out.get("id"), 0))
    rec = None
    if rec_id > 0:
        rec = db.query(QuantoRecord).filter(
            QuantoRecord.id == rec_id,
            QuantoRecord.service.ilike(svc),
        ).first()
    if rec:
        rec.doc_no = str(out.get("code") or out.get("orderno") or out.get("requestno") or rec.doc_no)
        rec.status = str(out.get("statusdisplay") or out.get("status") or default_status)
        rec.payload_json = json.dumps(out)
        rec.updated_at = datetime.now(timezone.utc)
    else:
        cnt = db.query(QuantoRecord).filter(QuantoRecord.service.ilike(svc)).count()
        doc_no = str(out.get("code") or out.get("orderno") or out.get("requestno") or f"{prefix}-{cnt + 1:04d}")
        out.setdefault("code", doc_no)
        rec = QuantoRecord(
            service=svc,
            doc_no=doc_no,
            status=str(out.get("statusdisplay") or out.get("status") or default_status),
            payload_json=json.dumps(out),
        )
        db.add(rec)
    db.commit()
    db.refresh(rec)
    out["id"] = int(rec.id)
    return out


def _delete_qr(db: Session, svc: str, payload: Dict[str, Any]) -> bool:
    item = payload.get("Item") or payload.get("item") or payload
    rid = int(_num(payload.get("id") or (item.get("id") if isinstance(item, dict) else 0), 0))
    if rid > 0:
        rec = db.query(QuantoRecord).filter(
            QuantoRecord.id == rid,
            QuantoRecord.service.ilike(svc),
        ).first()
        if rec:
            db.delete(rec)
            db.commit()
            return True
    return False


def _product_stock_row(p: Product) -> Dict[str, Any]:
    return {
        "id": p.id,
        "productid": p.id,
        "code": p.code,
        "barcode": p.barcode,
        "directbarcode": p.barcode,
        "name": p.name,
        "productname": p.name,
        "category": p.category,
        "brand": p.brand,
        "hsncode": p.hsn_code,
        "taxpercent": p.gst_rate,
        "cost": round(float(p.cost_price or 0), 2),
        "buyingprice": round(float(p.cost_price or 0), 2),
        "sellingprice": round(float(p.selling_price or 0), 2),
        "price": round(float(p.selling_price or 0), 2),
        "mrp": round(float(p.mrp or p.selling_price or 0), 2),
        "stockqty": float(p.stock_qty or 0),
        "rstock": float(p.stock_qty or 0),
        "wstock": float(p.stock_qty or 0),
        "discount": 0.0,
        "stockid": p.id,
        "salablegoodsid": p.id,
        "pricetagname": "",
        "qty": float(p.stock_qty or 0),
        "iqty": 1,
        "locationid": 1,
        "companyid": 1,
    }


def _index_to_alpha_suffix(idx: int) -> str:
    """Excel-style bijective alphabetical sequence: 0->A, 1->B, ..., 25->Z, 26->AA."""
    n = int(idx)
    if n < 0:
        n = 0
    chars: List[str] = []
    while True:
        chars.append(chr(ord("A") + (n % 26)))
        n = (n // 26) - 1
        if n < 0:
            break
    return "".join(reversed(chars))


def _collect_all_barcodes_upper(db: Session) -> set[str]:
    existing: set[str] = set()
    for (pbc,) in db.query(Product.barcode).all():
        if pbc and str(pbc).strip():
            existing.add(str(pbc).strip().upper())
    for rec in db.query(QuantoRecord).filter(QuantoRecord.service == "LrinvoiceService").all():
        try:
            inv_data = json.loads(rec.payload_json or "{}")
        except Exception:
            continue
        for li in inv_data.get("Lrinvoiceitems") or []:
            bc = str(li.get("barcode") or li.get("displaycode") or "").strip()
            if bc:
                existing.add(bc.upper())
    for rec in db.query(QuantoRecord).filter(QuantoRecord.service == "SplitbarcodehistoryService").all():
        try:
            d = json.loads(rec.payload_json or "{}")
        except Exception:
            continue
        for k in ("barcode", "newbarcode", "splitbarcode", "parentbarcode"):
            v = str(d.get(k) or "").strip()
            if v:
                existing.add(v.upper())
    return existing


def _next_split_barcode(existing_upper: set[str], orig_bc: str) -> str:
    base = str(orig_bc or "").strip()
    idx = 0
    while True:
        suffix = _index_to_alpha_suffix(idx)
        candidate = f"{base}{suffix}"
        if candidate.upper() not in existing_upper:
            return candidate
        idx += 1


def _resolve_item_available_qty(li: Dict[str, Any], prod: Product | None = None) -> float:
    for k in ("rstock", "wstock", "available_qty"):
        v = li.get(k)
        if v is not None and str(v).strip() != "":
            try:
                return round(float(v), 4)
            except Exception:
                pass
    for k in ("buyingqty", "qty"):
        v = li.get(k)
        if v is not None and str(v).strip() != "":
            try:
                return round(float(v), 4)
            except Exception:
                pass
    if prod is not None:
        return round(float(prod.stock_qty or 0), 4)
    return 0.0


def _barcode_item_to_split_row(li: Dict[str, Any], inv_data: Dict[str, Any], prod: Product | None) -> Dict[str, Any]:
    bc = str(li.get("barcode") or li.get("displaycode") or (prod.barcode if prod else "") or "").strip()
    avail = _resolve_item_available_qty(li, prod)
    sell_price = float(_num(li.get("sellingprice") or li.get("finalprice") or (prod.selling_price if prod else 0), 0))
    mrp_val = float(_num(li.get("mrp") or (prod.mrp if prod else sell_price), sell_price))
    sale_disc = float(_num(li.get("salediscount") or li.get("discount"), 0))
    cost_val = float(_num(li.get("basebuyingprice") or li.get("buyingprice") or li.get("costprice") or (prod.cost_price if prod else 0), 0))
    det = li.get("Details") or {}
    pid = int(_num(li.get("productid") or det.get("productid") or (prod.id if prod else 0), 0))
    pname = str(li.get("productname") or det.get("productname") or (prod.name if prod else "") or "Product")
    return {
        "id": li.get("uniqueid") or li.get("id") or f"BC-{bc}",
        "barcode": bc,
        "parentbarcode": str(li.get("parentbarcode") or ""),
        "productid": pid,
        "productname": pname,
        "productcode": str(li.get("productcode") or (prod.code if prod else "") or ""),
        "pricetagname": str(li.get("pricetagname") or ""),
        "sectionname": str(li.get("sectionname") or ""),
        "brandname": str(li.get("brandname") or (prod.brand if prod else "") or ""),
        "designid": str(li.get("designid") or ""),
        "size": str(li.get("size") or li.get("sizename") or ""),
        "colour": str(li.get("colour") or li.get("colorname") or ""),
        "hsncode": str(li.get("hsncode") or (prod.hsn_code if prod else "") or ""),
        "taxpercentage": float(_num(li.get("salestaxpercentage") or li.get("purchasetaxpercentage") or (prod.gst_rate if prod else 5), 5)),
        "entrydate": str(li.get("createdon") or inv_data.get("entrydate") or inv_data.get("invoicedate") or _now_ddmmyyyy()),
        "price": sell_price,
        "sellingprice": sell_price,
        "mrp": mrp_val,
        "costprice": cost_val,
        "buyingprice": cost_val,
        "discount": sale_disc,
        "salediscount": sale_disc,
        "qty": avail,
        "wstock": avail,
        "rstock": avail,
        "available_qty": avail,
        "original_buyingqty": float(_num(li.get("original_buyingqty") or avail, avail)),
        "splitqty": 1,
        "splitpiece": 1,
        "nprice": sell_price,
        "npdiscount": 0,
        "ndiscount": sale_disc,
        "nfprice": round(sell_price - sale_disc, 2),
        "is_split_barcode": bool(li.get("is_split_barcode")),
        "split_suffix": str(li.get("split_suffix") or ""),
        "invoiceno": str(inv_data.get("invoiceno") or inv_data.get("invoiceentryno") or ""),
        "lrentryno": str(inv_data.get("lrentryno") or ""),
    }


def _find_barcode_in_lrinvoice(db: Session, norm_bc: str) -> tuple[QuantoRecord | None, Dict[str, Any] | None, int, Dict[str, Any] | None, Product | None]:
    recs = (
        db.query(QuantoRecord)
        .filter(QuantoRecord.service == "LrinvoiceService")
        .order_by(QuantoRecord.id.desc())
        .all()
    )
    for rec in recs:
        try:
            inv_data = json.loads(rec.payload_json or "{}")
        except Exception:
            continue
        items = inv_data.get("Lrinvoiceitems") or []
        for idx, li in enumerate(items):
            li_bc = str(li.get("barcode") or li.get("displaycode") or "").strip().lower()
            if li_bc and li_bc == norm_bc:
                det = li.get("Details") or {}
                pid_raw = li.get("productid") or det.get("productid")
                prod = None
                if pid_raw not in (None, "", 0, "0"):
                    try:
                        prod = db.query(Product).filter(Product.id == int(float(pid_raw))).first()
                    except Exception:
                        prod = None
                return rec, inv_data, idx, li, prod
    return None, None, -1, None, None


def _execute_split_barcode(db: Session, payload_item: Dict[str, Any]) -> Dict[str, Any]:
    raw_items = payload_item.get("items") or []
    first_item = raw_items[0] if raw_items and isinstance(raw_items[0], dict) else {}
    orig_bc = str(
        payload_item.get("barcode")
        or first_item.get("barcode")
        or ""
    ).strip()
    if not orig_bc:
        raise HTTPException(status_code=400, detail="Original barcode is required for splitting.")

    try:
        split_qty_each = float(payload_item.get("splitqty") if payload_item.get("splitqty") not in (None, "") else (first_item.get("splitqty") or 0))
    except Exception:
        split_qty_each = 0.0
    try:
        pieces_raw = payload_item.get("splitpiece") if payload_item.get("splitpiece") not in (None, "") else (first_item.get("splitpiece") or 1)
        pieces = int(round(float(pieces_raw)))
    except Exception:
        pieces = 0

    if split_qty_each <= 0:
        raise HTTPException(status_code=400, detail="Split quantity must be greater than 0.")
    if pieces <= 0:
        raise HTTPException(status_code=400, detail="Number of pieces (new barcodes) must be at least 1.")

    total_split_qty = round(split_qty_each * pieces, 4)
    norm_bc = orig_bc.lower()

    rec, inv_data, item_idx, orig_li, prod = _find_barcode_in_lrinvoice(db, norm_bc)
    is_product_fallback = False
    if rec is None or orig_li is None:
        prod = db.query(Product).filter(Product.barcode.ilike(orig_bc)).first()
        if prod is None:
            raise HTTPException(status_code=404, detail=f"Barcode '{orig_bc}' not found in database.")
        is_product_fallback = True
        avail_qty = round(float(prod.stock_qty or 0), 4)
        orig_bc = str(prod.barcode).strip()
    else:
        avail_qty = _resolve_item_available_qty(orig_li, prod)

    if total_split_qty > avail_qty + 1e-9:
        raise HTTPException(
            status_code=400,
            detail=f"Cannot split {total_split_qty:g} pcs from '{orig_bc}'. Available quantity is {avail_qty:g} pcs.",
        )

    new_orig_qty = round(max(0.0, avail_qty - total_split_qty), 4)
    nprice_raw = payload_item.get("nprice") if payload_item.get("nprice") not in (None, "") else first_item.get("nprice")
    ndisc_raw = payload_item.get("ndiscount") if payload_item.get("ndiscount") not in (None, "") else first_item.get("ndiscount")
    nfprice_raw = payload_item.get("nfprice") if payload_item.get("nfprice") not in (None, "") else first_item.get("nfprice")

    try:
        existing_upper = _collect_all_barcodes_upper(db)
        now_str = _now_ddmmyyyy()
        now_ts = int(datetime.now(timezone.utc).timestamp() * 1000)

        if is_product_fallback and prod is not None:
            orig_li = {
                "uniqueid": f"PRD-{prod.id}-{orig_bc}",
                "barcode": orig_bc,
                "displaycode": orig_bc,
                "productid": prod.id,
                "productname": prod.name,
                "productcode": prod.code,
                "brandname": prod.brand or "",
                "hsncode": prod.hsn_code or "",
                "purchasetaxpercentage": float(prod.gst_rate or 5),
                "salestaxpercentage": float(prod.gst_rate or 5),
                "buyingprice": float(prod.cost_price or 0),
                "basebuyingprice": float(prod.cost_price or 0),
                "sellingprice": float(prod.selling_price or 0),
                "finalprice": float(prod.selling_price or 0),
                "mrp": float(prod.mrp or prod.selling_price or 0),
                "salediscount": 0,
                "buyingqty": avail_qty,
                "original_buyingqty": avail_qty,
                "qty": avail_qty,
                "rstock": avail_qty,
                "wstock": avail_qty,
                "createdon": now_str,
            }
            inv_data = {
                "invoiceno": f"SPLIT-{orig_bc}",
                "invoiceentryno": f"SPLIT-{orig_bc}",
                "entrydate": now_str,
                "is_split_container": True,
                "Lrinvoiceitems": [orig_li],
            }
            rec = QuantoRecord(
                service="LrinvoiceService",
                doc_no=f"SPLIT-{orig_bc}",
                status="Split",
                payload_json=json.dumps(inv_data),
            )
            db.add(rec)
            db.flush()
            item_idx = 0

        assert rec is not None and inv_data is not None and orig_li is not None
        items_list: List[Dict[str, Any]] = list(inv_data.get("Lrinvoiceitems") or [])
        orig_entry = dict(items_list[item_idx])
        if orig_entry.get("original_buyingqty") in (None, "", 0):
            orig_entry["original_buyingqty"] = avail_qty
        orig_entry["buyingqty"] = new_orig_qty
        orig_entry["qty"] = new_orig_qty
        orig_entry["rstock"] = new_orig_qty
        orig_entry["wstock"] = new_orig_qty
        orig_entry["available_qty"] = new_orig_qty
        items_list[item_idx] = orig_entry

        new_barcodes: List[str] = []
        split_rows: List[Dict[str, Any]] = []
        pid = int(_num(orig_entry.get("productid") or (prod.id if prod else 0), 0))
        move_qty_int = int(round(split_qty_each))

        for i in range(pieces):
            new_bc = _next_split_barcode(existing_upper, orig_bc)
            existing_upper.add(new_bc.upper())
            suffix = new_bc[len(orig_bc):]

            child_li = dict(orig_entry)
            child_li["uniqueid"] = f"SPLIT-{new_bc}-{now_ts}-{i}"
            child_li["id"] = child_li["uniqueid"]
            child_li["barcode"] = new_bc
            child_li["displaycode"] = new_bc
            child_li["parentbarcode"] = orig_bc
            child_li["is_split_barcode"] = True
            child_li["split_suffix"] = suffix
            child_li["original_buyingqty"] = split_qty_each
            child_li["buyingqty"] = split_qty_each
            child_li["qty"] = split_qty_each
            child_li["rstock"] = split_qty_each
            child_li["wstock"] = split_qty_each
            child_li["available_qty"] = split_qty_each
            child_li["createdon"] = now_str
            child_li["printcount"] = 0

            if nprice_raw not in (None, "") and float(_num(nprice_raw, 0)) > 0:
                np_val = round(float(_num(nprice_raw, 0)), 2)
                child_li["sellingprice"] = np_val
                child_li["finalprice"] = np_val
            if ndisc_raw not in (None, "") and float(_num(ndisc_raw, -1)) >= 0:
                child_li["salediscount"] = round(float(_num(ndisc_raw, 0)), 2)
            if nfprice_raw not in (None, "") and float(_num(nfprice_raw, 0)) > 0:
                child_li["finalprice"] = round(float(_num(nfprice_raw, 0)), 2)

            items_list.append(child_li)
            new_barcodes.append(new_bc)

            if pid > 0 and move_qty_int > 0:
                db.add(
                    StockMovement(
                        product_id=pid,
                        change_qty=-move_qty_int,
                        reason="split_out",
                        reference=orig_bc,
                    )
                )
                db.add(
                    StockMovement(
                        product_id=pid,
                        change_qty=move_qty_int,
                        reason="split_in",
                        reference=new_bc,
                    )
                )

            split_row = _barcode_item_to_split_row(child_li, inv_data, prod)
            split_row["original_qty_before"] = avail_qty
            split_row["original_qty_after"] = new_orig_qty
            split_row["split_qty"] = split_qty_each
            split_row["locationid"] = int(_num(payload_item.get("locationid"), 1))
            split_row["companyid"] = int(_num(payload_item.get("companyid"), 1))
            split_row["createdon"] = now_str
            split_row["selected"] = False
            split_row["user_created"] = True

            hist_cnt = db.query(QuantoRecord).filter(QuantoRecord.service == "SplitbarcodehistoryService").count()
            hist_rec = QuantoRecord(
                service="SplitbarcodehistoryService",
                doc_no=f"SB-{hist_cnt + i + 1:04d}",
                status="Completed",
                payload_json=json.dumps(split_row),
            )
            db.add(hist_rec)
            db.flush()
            split_row["id"] = int(hist_rec.id)
            split_rows.append(split_row)

        inv_data["Lrinvoiceitems"] = items_list
        rec.payload_json = json.dumps(inv_data)
        rec.updated_at = datetime.now(timezone.utc)
        db.commit()

        orig_row_updated = _barcode_item_to_split_row(orig_entry, inv_data, prod)
        return {
            "success": True,
            "parentbarcode": orig_bc,
            "original_qty_before": avail_qty,
            "original_qty_after": new_orig_qty,
            "split_qty": total_split_qty,
            "original_item": orig_row_updated,
            "new_barcodes": new_barcodes,
            "split_rows": split_rows,
        }
    except HTTPException:
        db.rollback()
        raise
    except Exception as exc:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Split barcode failed: {exc}")


def _search_stock_barcodes(db: Session, query_bc: str, q_bcs: List[str] | None = None) -> List[Dict[str, Any]]:
    norm_q = str(query_bc or "").strip().lower()
    norm_list = [str(x).strip().lower() for x in (q_bcs or []) if str(x).strip()]
    prods_by_id = {p.id: p for p in db.query(Product).all()}
    exact_rows: List[Dict[str, Any]] = []
    partial_rows: List[Dict[str, Any]] = []
    seen_bcs: set[str] = set()

    inv_recs = (
        db.query(QuantoRecord)
        .filter(QuantoRecord.service == "LrinvoiceService")
        .order_by(QuantoRecord.id.desc())
        .all()
    )
    for rec in inv_recs:
        try:
            inv_data = json.loads(rec.payload_json or "{}")
        except Exception:
            continue
        for li in inv_data.get("Lrinvoiceitems") or []:
            bc = str(li.get("barcode") or li.get("displaycode") or "").strip()
            if not bc:
                continue
            bc_l = bc.lower()
            if bc_l in seen_bcs:
                continue
            det = li.get("Details") or {}
            pid_raw = li.get("productid") or det.get("productid")
            prod = None
            if pid_raw not in (None, "", 0, "0"):
                try:
                    prod = prods_by_id.get(int(float(pid_raw)))
                except Exception:
                    prod = None
            row = _barcode_item_to_split_row(li, inv_data, prod)
            if norm_list:
                if bc_l in norm_list:
                    seen_bcs.add(bc_l)
                    exact_rows.append(row)
            elif norm_q:
                if bc_l == norm_q:
                    seen_bcs.add(bc_l)
                    exact_rows.append(row)
                elif norm_q in bc_l or norm_q in str(row.get("productname") or "").lower():
                    seen_bcs.add(bc_l)
                    partial_rows.append(row)
            else:
                seen_bcs.add(bc_l)
                exact_rows.append(row)

    if norm_q and exact_rows:
        return exact_rows
    if partial_rows:
        return exact_rows + partial_rows
    if exact_rows:
        return exact_rows

    # Fallback to Product Master barcodes
    prods = db.query(Product).order_by(Product.id.desc()).all()
    if norm_list:
        return [
            _product_stock_row(p)
            for p in prods
            if (p.barcode or "").lower() in norm_list or (p.code or "").lower() in norm_list
        ]
    return [
        _product_stock_row(p)
        for p in prods
        if not norm_q
        or norm_q in (p.barcode or "").lower()
        or norm_q in (p.code or "").lower()
        or norm_q in (p.name or "").lower()
    ]



def _lookup_item_locator(db: Session, cond: Dict[str, Any], ref_lists: Dict[str, Any]) -> Dict[str, Any]:
    """Return full live Item Locator payload matching ItemSearch.html from the single DB source of truth."""
    raw_bc = str(cond.get("barcode") or cond.get("directbarcode") or "").strip()
    if not raw_bc:
        return {"found": False, "message": "Please enter a barcode to search."}
    norm_bc = raw_bc.lower()

    rec, inv_data, item_idx, li, prod = _find_barcode_in_lrinvoice(db, norm_bc)
    if rec is None or li is None or inv_data is None:
        return {"found": False, "message": f"No records found for barcode '{raw_bc}'."}

    det = li.get("Details") or {}

    # Resolve linked LR Entry
    lr_id = int(_num(inv_data.get("lrid"), 0))
    lr_data: Dict[str, Any] = {}
    if lr_id > 0:
        lr_rec = db.query(QuantoRecord).filter(QuantoRecord.service == "LrentryService", QuantoRecord.id == lr_id).first()
        if lr_rec:
            try:
                lr_data = json.loads(lr_rec.payload_json or "{}")
            except Exception:
                lr_data = {}

    # Resolve Supplier, Agent, Company
    sup_id = int(_num(inv_data.get("suppliercompanyid") or inv_data.get("supplierid") or lr_data.get("supplierid"), 0))
    sup_obj = db.query(Supplier).filter(Supplier.id == sup_id).first() if sup_id > 0 else None
    agent_id = int(_num(lr_data.get("agentid") or inv_data.get("agentid"), 0))
    agent_name = ""
    if agent_id > 0:
        ag_rec = db.query(QuantoRecord).filter(QuantoRecord.service.ilike("AgentService"), QuantoRecord.id == agent_id).first()
        if ag_rec:
            try:
                agent_name = str(json.loads(ag_rec.payload_json or "{}").get("name") or "")
            except Exception:
                agent_name = ""

    comp_id = int(_num(li.get("companyid") or inv_data.get("companyid") or lr_data.get("lrcompanyid"), 0))
    comp_name = str(inv_data.get("companyname") or "")
    if not comp_name and comp_id > 0:
        c_rec = db.query(QuantoRecord).filter(QuantoRecord.service.ilike("CompanyService"), QuantoRecord.id == comp_id).first()
        if c_rec:
            try:
                comp_name = str(json.loads(c_rec.payload_json or "{}").get("name") or "")
            except Exception:
                comp_name = ""

    # Resolve live Attribute names
    from .models import AttributeItem
    attr_by_id = {str(a.id): str(a.name or a.code or "") for a in db.query(AttributeItem).all()}
    def _attr_name(id_val: Any, fallback_val: Any) -> str:
        fb = str(fallback_val or "").strip()
        if fb and fb.lower() != "jump":
            return fb
        s = str(id_val or "").strip()
        return attr_by_id.get(s, "") if s and s not in ("0", "-1", "-2") else ""

    brand_id = int(_num(li.get("brandid") or det.get("brandid"), 0))
    brand_name = str(li.get("brandname") or det.get("brandname") or (prod.brand if prod else "") or "").strip()
    if not brand_name and brand_id > 0:
        br_rec = db.query(QuantoRecord).filter(QuantoRecord.service.ilike("BrandService"), QuantoRecord.id == brand_id).first()
        if br_rec:
            try:
                brand_name = str(json.loads(br_rec.payload_json or "{}").get("name") or "")
            except Exception:
                brand_name = attr_by_id.get(str(brand_id), "")

    # Stock calculations (single source of truth!)
    orig_qty = round(float(_num(li.get("original_buyingqty") if li.get("original_buyingqty") not in (None, "", 0) else (li.get("buyingqty") or li.get("qty")), 0)), 4)
    addless = round(float(_num(li.get("addless"), 0)), 4)
    journal_qty = round(-addless, 4)  # ItemSearch formula: Stock = qty - (transfered + damaged + journal + return)

    bc_str = str(li.get("barcode") or li.get("displaycode") or raw_bc).strip()
    mvs = (
        db.query(StockMovement)
        .filter(StockMovement.reference.ilike(bc_str))
        .order_by(StockMovement.id.desc())
        .all()
    )
    sold_qty = round(sum(abs(float(m.change_qty)) for m in mvs if str(m.reason or "").lower() == "sale"), 4)
    damaged_qty = round(sum(abs(float(m.change_qty)) for m in mvs if "damag" in str(m.reason or "").lower()), 4)
    return_qty = round(sum(abs(float(m.change_qty)) for m in mvs if "return" in str(m.reason or "").lower()), 4)
    transfer_qty = 0.0

    # Pricing & margin calculations
    base_cost = round(float(_num(li.get("basebuyingprice") or li.get("buyingprice") or (prod.cost_price if prod else 0), 0)), 2)
    cost_price = round(float(_num(li.get("buyingprice") or base_cost, base_cost)), 2)
    pur_disc = round(float(_num(li.get("purchasediscount"), 0)), 2)
    pur_disc_pct = round(float(_num(li.get("purchasediscountpercentage"), 0)), 2)
    pur_tax_pct = round(float(_num(li.get("purchasetaxpercentage") or (prod.gst_rate if prod else 5), 5)), 2)
    net_cost = round(cost_price + (cost_price * pur_tax_pct / 100.0), 2)

    price_val = round(float(_num(li.get("sellingprice") or li.get("mrp") or (prod.selling_price if prod else 0), 0)), 2)
    disc_val = round(float(_num(li.get("salediscount") or li.get("discount"), 0)), 2)
    sell_final = round(max(0.0, price_val - disc_val), 2)
    mrp_val = round(float(_num(li.get("mrp") or price_val, price_val)), 2)
    sale_tax_pct = round(float(_num(li.get("salestaxpercentage") or (prod.gst_rate if prod else 5), 5)), 2)
    sale_tax_amt = round(sell_final * sale_tax_pct / (100.0 + sale_tax_pct), 2) if sale_tax_pct > 0 else 0.0
    margin_pct = round(((sell_final - net_cost) / net_cost) * 100.0, 2) if net_cost > 0 else 0.0
    net_margin_pct = round(((sell_final - sale_tax_amt - cost_price) / cost_price) * 100.0, 2) if cost_price > 0 else 0.0

    # Stock age in days
    entry_date_str = str(inv_data.get("entrydate") or inv_data.get("invoicedate") or li.get("createdon") or "")
    stock_days = 0
    try:
        dt_parsed = _parse_date(entry_date_str)
        if dt_parsed:
            stock_days = max(0, (date.today() - dt_parsed).days)
    except Exception:
        stock_days = 0

    # Default live location ID (from item/invoice or first active LOCATION)
    loc_id = int(_num(li.get("locationid") or inv_data.get("locationid"), 0))
    if loc_id <= 0:
        first_loc = db.query(AttributeItem).filter(AttributeItem.attr_type == "LOCATION", AttributeItem.is_active == True).first()  # noqa: E712
        loc_id = int(first_loc.id) if first_loc else 1

    stock_obj = {
        "id": li.get("uniqueid") or li.get("id") or bc_str,
        "barcode": bc_str,
        "serialno": str(li.get("serialno") or ""),
        "productid": int(_num(li.get("productid") or det.get("productid") or (prod.id if prod else 0), 0)),
        "printingname": str(li.get("productname") or det.get("productname") or (prod.name if prod else "") or ""),
        "productname": str(li.get("productname") or det.get("productname") or (prod.name if prod else "") or ""),
        "companyid": comp_id,
        "companyname": comp_name,
        "basebuyingprice": base_cost,
        "buyingprice": cost_price,
        "purchasediscount": pur_disc,
        "purchasediscountpercentage": pur_disc_pct,
        "ibuyingprice": net_cost,
        "taxpercentage": pur_tax_pct,
        "price": price_val,
        "discount": disc_val,
        "sellingprice": sell_final,
        "mrp": mrp_val,
        "dealerprice": round(float(_num(li.get("dealerprice"), 0)), 2),
        "salestaxamount": sale_tax_amt,
        "salestaxpercent": sale_tax_pct,
        "marginpercent": margin_pct,
        "netmarginpercent": net_margin_pct,
        "brandid": brand_id,
        "brandname": brand_name,
        "colourname": _attr_name(li.get("colourid") or det.get("colourid"), li.get("colourname") or li.get("colour") or det.get("colourname")),
        "patternname": _attr_name(li.get("patternid") or det.get("patternid"), li.get("patternname") or det.get("patternname")),
        "stylename": _attr_name(li.get("styleid") or det.get("styleid"), li.get("stylename") or det.get("stylename")),
        "materialname": _attr_name(li.get("materialid") or det.get("materialid"), li.get("materialname") or det.get("materialname")),
        "typename": _attr_name(li.get("typeid") or det.get("typeid"), li.get("typename") or det.get("typename")),
        "sleevename": _attr_name(li.get("sleeveid") or det.get("sleeveid"), li.get("sleevename") or det.get("sleevename")),
        "fitname": _attr_name(li.get("fitid") or det.get("fitid"), li.get("fitname") or det.get("fitname")),
        "pricetagname": _attr_name(li.get("pricetagid") or det.get("pricetagid"), li.get("pricetagname") or det.get("pricetagname")),
        "designid": str(li.get("designid") or det.get("designid") or ""),
        "sizename": _attr_name(li.get("sizeid") or det.get("sizeid"), li.get("sizename") or li.get("size") or det.get("sizename")),
        "qty": orig_qty,
        "transfered": transfer_qty,
        "returnqty": return_qty,
        "damagedqty": damaged_qty,
        "journalqty": journal_qty,
        "addless": addless,
        "current_stock": round(orig_qty + addless - sold_qty - damaged_qty - return_qty, 4),
    }

    lr_invoice_obj = {
        "lrid": lr_id,
        "invoiceid": int(rec.id),
        "lrentryno": str(inv_data.get("lrentryno") or lr_data.get("lrentryno") or rec.doc_no or ""),
        "stockdays": stock_days,
        "stockbatch": str(inv_data.get("invoiceno") or ""),
        "lrno": str(inv_data.get("lrno") or lr_data.get("lrno") or ""),
        "lrentrydate": str(lr_data.get("lrentrydate") or lr_data.get("lrdate") or entry_date_str),
        "suppliername": str(inv_data.get("suppliercompanyname") or (sup_obj.name if sup_obj else "") or ""),
        "suppliercityname": str((sup_obj.city if sup_obj else "") or ""),
        "sourcesuppliername": str(lr_data.get("sourcesuppliername") or ""),
        "agentname": agent_name,
        "invoiceno": str(inv_data.get("invoiceno") or inv_data.get("invoiceentryno") or ""),
        "invoicedate": str(inv_data.get("invoicedate") or entry_date_str),
        "entrydate": entry_date_str,
    }

    salable_goods = [
        {
            "locationid": loc_id,
            "barcode": bc_str,
            "iqty": orig_qty,
            "oqty": sold_qty,
            "dqty": damaged_qty,
            "jqty": journal_qty,
            "aqty": 0.0,
            "price": price_val,
            "discount": disc_val,
        }
    ]

    stock_history = [
        {
            "id": m.id,
            "barcode": m.reference,
            "change_qty": m.change_qty,
            "reason": m.reason,
            "created_at": m.created_at.isoformat() if m.created_at else "",
        }
        for m in mvs
    ]

    # Build Journal Entries (audithistory) chronologically from StockMovement audit/split rows
    running_qty = orig_qty
    audithistory: List[Dict[str, Any]] = []
    for m in reversed(mvs):
        r_l = str(m.reason or "").lower()
        if r_l in ("audit_add", "audit_remove", "split_out", "split_in"):
            when_q = round(running_qty, 2)
            adj_q = round(float(m.change_qty), 2)
            running_qty = round(when_q + adj_q, 2)
            audithistory.append({
                "empname": "SVS Admin",
                "locationid": loc_id,
                "whenqty": when_q,
                "auditqty": adj_q,
                "newqty": running_qty,
                "reason": m.reason,
                "modifiedon": m.created_at.isoformat() if m.created_at else "",
            })

    # Build Price & Barcode Modification History (pricehistory) from permanent DB records
    pricehistory: List[Dict[str, Any]] = []
    bc_u = bc_str.upper()
    for hr in (
        db.query(QuantoRecord)
        .filter(QuantoRecord.service.in_(["BarcodeModHistory", "PricechangeService"]))
        .order_by(QuantoRecord.id.asc())
        .all()
    ):
        try:
            hd = json.loads(hr.payload_json or "{}")
        except Exception:
            continue
        if hr.service == "BarcodeModHistory":
            if str(hd.get("barcode") or "").strip().upper() != bc_u and str(hd.get("original_barcode") or "").strip().upper() != bc_u:
                continue
            op = float(_num(hd.get("old_price"), price_val))
            np_v = float(_num(hd.get("new_price"), op))
            od = float(_num(hd.get("old_discount"), disc_val))
            nd = float(_num(hd.get("new_discount"), od))
            stk = float(_num(hd.get("new_stock"), stock_obj["current_stock"]))
            pricehistory.append({
                "locationid": int(_num(hd.get("locationid"), loc_id)),
                "empname": str(hd.get("changed_by") or "SVS Admin"),
                "createdon": str(hd.get("changed_on") or (hr.created_at.isoformat() if hr.created_at else "")),
                "oprice": op,
                "nprice": np_v,
                "odiscount": od,
                "ndiscount": nd,
                "changevalue": round((np_v - nd) - (op - od), 2),
                "stockqty": stk,
                "changetype": str(hd.get("change_type") or "Modification"),
                "reason": str(hd.get("reason") or ""),
            })
        elif hr.service == "PricechangeService":
            for pi in hd.get("items") or hd.get("pricechangeitems") or []:
                if not isinstance(pi, dict):
                    continue
                if str(pi.get("barcode") or "").strip().upper() != bc_u:
                    continue
                op = float(_num(pi.get("oldprice") or pi.get("oprice") or pi.get("sellingprice"), price_val))
                np_v = float(_num(pi.get("newsellingprice") or pi.get("nprice") or pi.get("price"), op))
                od = float(_num(pi.get("olddiscount") or pi.get("odiscount"), disc_val))
                nd = float(_num(pi.get("newdiscount") or pi.get("ndiscount"), od))
                pricehistory.append({
                    "locationid": int(_num(hd.get("locationid"), loc_id)),
                    "empname": str(hd.get("empname") or "SVS Admin"),
                    "createdon": hr.created_at.isoformat() if hr.created_at else "",
                    "oprice": op,
                    "nprice": np_v,
                    "odiscount": od,
                    "ndiscount": nd,
                    "changevalue": round((np_v - nd) - (op - od), 2),
                    "stockqty": stock_obj["current_stock"],
                    "changetype": "Price Change",
                    "reason": "Price Changer",
                })

    return {
        "found": True,
        "lrinvoice": lr_invoice_obj,
        "stock": stock_obj,
        "salablegoods": salable_goods,
        "stock_history": stock_history,
        "audithistory": audithistory,
        "pricehistory": pricehistory,
        "transferHistories": None,
    }


def _filter_val_active(val: Any) -> str:
    s = str(val if val is not None else "").strip()
    if not s or s in ("0", "-1", "null", "None", "undefined"):
        return ""
    return s


def _search_full_stock_audit(db: Session, cond: Dict[str, Any]) -> List[Dict[str, Any]]:
    """Return ONLY real barcoded stock rows from LrinvoiceService (never Product Master fallback)."""
    q_bc = _filter_val_active(cond.get("barcode")).lower()
    q_design = _filter_val_active(cond.get("designid") or cond.get("design")).lower()
    q_company = _filter_val_active(cond.get("companyid"))
    q_location = _filter_val_active(cond.get("locationid"))
    q_supplier = _filter_val_active(cond.get("supplierid") or cond.get("suppliercompanyid"))
    q_product = _filter_val_active(cond.get("productid"))
    q_brand = _filter_val_active(cond.get("brandid"))
    q_colour = _filter_val_active(cond.get("colourid") or cond.get("colorid"))
    q_material = _filter_val_active(cond.get("materialid"))
    q_pattern = _filter_val_active(cond.get("patternid"))
    q_style = _filter_val_active(cond.get("styleid"))
    q_sleeve = _filter_val_active(cond.get("sleeveid"))
    q_fit = _filter_val_active(cond.get("fitid"))
    q_size = _filter_val_active(cond.get("sizeid"))
    q_type = _filter_val_active(cond.get("typeid"))
    q_section = _filter_val_active(cond.get("sectionid") or cond.get("salescounterid"))

    prods_by_id = {p.id: p for p in db.query(Product).all()}
    sup_by_id = {s.id: s for s in db.query(Supplier).all()}

    rows: List[Dict[str, Any]] = []
    seen_bcs: set[str] = set()

    inv_recs = (
        db.query(QuantoRecord)
        .filter(QuantoRecord.service == "LrinvoiceService")
        .order_by(QuantoRecord.id.desc())
        .all()
    )
    for rec in inv_recs:
        try:
            inv_data = json.loads(rec.payload_json or "{}")
        except Exception:
            continue
        inv_company = str(inv_data.get("companyid") or "").strip()
        inv_location = str(inv_data.get("locationid") or "").strip()
        inv_supplier = str(inv_data.get("suppliercompanyid") or inv_data.get("supplierid") or "").strip()
        sup_obj = None
        if inv_supplier.isdigit():
            sup_obj = sup_by_id.get(int(inv_supplier))

        for li in inv_data.get("Lrinvoiceitems") or []:
            bc = str(li.get("barcode") or li.get("displaycode") or "").strip()
            if not bc:
                continue
            bc_l = bc.lower()
            if bc_l in seen_bcs:
                continue

            det = li.get("Details") or {}
            pid_raw = li.get("productid") or det.get("productid")
            prod = None
            if pid_raw not in (None, "", 0, "0"):
                try:
                    prod = prods_by_id.get(int(float(pid_raw)))
                except Exception:
                    prod = None

            item_company = str(li.get("companyid") or inv_company or "").strip()
            item_location = str(li.get("locationid") or inv_location or "").strip()
            item_supplier = str(li.get("supplierid") or inv_supplier or "").strip()
            item_product = str(pid_raw or "").strip()
            item_brand = str(li.get("brandid") or det.get("brandid") or "").strip()
            item_colour = str(li.get("colourid") or li.get("colorid") or det.get("colourid") or det.get("colorid") or "").strip()
            item_material = str(li.get("materialid") or det.get("materialid") or "").strip()
            item_pattern = str(li.get("patternid") or det.get("patternid") or "").strip()
            item_style = str(li.get("styleid") or det.get("styleid") or "").strip()
            item_sleeve = str(li.get("sleeveid") or det.get("sleeveid") or "").strip()
            item_fit = str(li.get("fitid") or det.get("fitid") or "").strip()
            item_size = str(li.get("sizeid") or det.get("sizeid") or "").strip()
            item_type = str(li.get("typeid") or det.get("typeid") or "").strip()
            item_section = str(li.get("sectionid") or det.get("sectionid") or "").strip()
            item_design = str(li.get("designid") or det.get("designid") or "").strip()

            if q_bc and q_bc not in bc_l:
                continue
            if q_design and q_design not in item_design.lower():
                continue
            if q_company and item_company and item_company != q_company:
                continue
            if q_location and item_location and item_location != q_location:
                continue
            if q_supplier and item_supplier != q_supplier:
                continue
            if q_product and item_product != q_product:
                continue
            if q_brand and item_brand != q_brand:
                continue
            if q_colour and item_colour != q_colour:
                continue
            if q_material and item_material != q_material:
                continue
            if q_pattern and item_pattern != q_pattern:
                continue
            if q_style and item_style != q_style:
                continue
            if q_sleeve and item_sleeve != q_sleeve:
                continue
            if q_fit and item_fit != q_fit:
                continue
            if q_size and item_size != q_size:
                continue
            if q_type and item_type != q_type:
                continue
            if q_section and item_section != q_section:
                continue

            row = _barcode_item_to_split_row(li, inv_data, prod)
            row["companyid"] = int(_num(item_company, 0)) if item_company.isdigit() else 0
            row["locationid"] = int(_num(item_location, 0)) if item_location.isdigit() else 0
            row["supplierid"] = int(_num(item_supplier, 0)) if item_supplier.isdigit() else 0
            row["suppliername"] = str(inv_data.get("suppliercompanyname") or (sup_obj.name if sup_obj else "") or "")
            row["brandid"] = int(_num(item_brand, 0)) if item_brand.isdigit() else 0
            row["brandname"] = str(li.get("brandname") or det.get("brandname") or (prod.brand if prod else "") or "")
            row["colourid"] = int(_num(item_colour, 0)) if item_colour.isdigit() else 0
            row["materialid"] = int(_num(item_material, 0)) if item_material.isdigit() else 0
            row["patternid"] = int(_num(item_pattern, 0)) if item_pattern.isdigit() else 0
            row["styleid"] = int(_num(item_style, 0)) if item_style.isdigit() else 0
            row["sleeveid"] = int(_num(item_sleeve, 0)) if item_sleeve.isdigit() else 0
            row["fitid"] = int(_num(item_fit, 0)) if item_fit.isdigit() else 0
            row["sizeid"] = int(_num(item_size, 0)) if item_size.isdigit() else 0
            row["typeid"] = int(_num(item_type, 0)) if item_type.isdigit() else 0
            row["sectionid"] = int(_num(item_section, 0)) if item_section.isdigit() else 0
            row["ibuyingprice"] = row["buyingprice"]
            row["cost"] = row["buyingprice"]
            orig_qty_val = round(float(_num(li.get("original_buyingqty") if li.get("original_buyingqty") not in (None, "", 0) else (li.get("buyingqty") or row["qty"]), row["qty"])), 4)
            saved_addless = round(float(_num(li.get("addless"), 0)), 4)
            calc_stock = round(orig_qty_val + saved_addless, 4)
            row["orig_qty"] = orig_qty_val  # Preserved original/base Qty in DB
            row["qty"] = calc_stock         # Updated Qty = Original Qty + Latest Saved Add/Less
            row["addless"] = saved_addless if li.get("addless") not in (None, "") else 0
            row["stock"] = calc_stock
            row["stockqty"] = calc_stock
            row["uan"] = str(li.get("uan") or "")
            row["taxable"] = round(float(row["buyingprice"] or 0) * float(calc_stock or 0), 2)
            row["nos"] = 1
            row["audit_status"] = "Adjusted" if saved_addless != 0 else ""
            seen_bcs.add(bc_l)
            rows.append(row)

    return rows



def handle_store_action(svc: str, act: str, payload: Dict[str, Any], db: Session, ref_lists: Dict[str, Any]) -> Any:
    svc_l = svc.lower()
    item = payload.get("Item") or payload.get("item") or payload

    # 1 & 2. BundlesService extras (Inward & Transfer Goods / ReturnGoods)
    if svc_l == "bundlesservice":
        if act in ("inward", "inwardgoods"):
            rid = int(_num(item.get("id") if isinstance(item, dict) else payload.get("id"), 0))
            if rid > 0:
                rec = db.query(QuantoRecord).filter(QuantoRecord.id == rid).first()
                if rec:
                    d = json.loads(rec.payload_json or "{}")
                    d["status"] = 2
                    d["statusdisplay"] = "Received"
                    d["inwardon"] = _now_ddmmyyyy()
                    rec.status = "Received"
                    rec.payload_json = json.dumps(d)
                    rec.updated_at = datetime.now(timezone.utc)
                    db.commit()
                    return {"success": True, "Item": {**d, "id": rec.id}}
            return {"success": True}
        if act in ("outwardgoods", "rejectgoods"):
            if isinstance(item, dict) and act == "rejectgoods":
                rid = int(_num(item.get("id") or payload.get("id"), 0))
                if rid > 0:
                    rec = db.query(QuantoRecord).filter(QuantoRecord.id == rid).first()
                    if rec:
                        d = json.loads(rec.payload_json or "{}")
                        d["status"] = 9
                        d["statusdisplay"] = "Rejected Bundle"
                        rec.status = "Rejected Bundle"
                        rec.payload_json = json.dumps(d)
                        db.commit()
                        return {"success": True, "Item": {**d, "id": rec.id}}
            return _save_qr(db, "OutwardService", "TRN", dict(item) if isinstance(item, dict) else {}, "Dispatched")
        if act in ("searchgoods", "searchgoodsstock", "searchdesignstock"):
            q_bc = str((item if isinstance(item, dict) else {}).get("barcode") or (item if isinstance(item, dict) else {}).get("directbarcode") or "").strip().lower()
            prods = db.query(Product).order_by(Product.id.desc()).all()
            out = [_product_stock_row(p) for p in prods if not q_bc or q_bc in (p.barcode or "").lower() or q_bc in (p.name or "").lower()]
            return out
        if act in ("findprice", "updatepackingslip", "updateuanstock", "print", "printcoverlabel"):
            return {"success": True, "price": 0}
        return {"success": True}

    # 3. BillhistoryService (Bill Edit)
    if svc_l == "billhistoryservice":
        if act == "searchbill4edit":
            q_bno = str((item if isinstance(item, dict) else {}).get("billno") or payload.get("billno") or "").strip().lower()
            inv_q = db.query(Invoice).order_by(Invoice.id.desc())
            invs = inv_q.all()
            matched = next((i for i in invs if q_bno and q_bno in (i.bill_no or "").lower()), invs[0] if not q_bno and invs else None)
            if not matched:
                return {"bill": None, "billitems": []}
            cust = db.query(Customer).filter(Customer.id == matched.customer_id).first() if matched.customer_id else None
            b_items = [
                {
                    "id": bi.id,
                    "productid": bi.product_id,
                    "productname": bi.product_name,
                    "barcode": bi.barcode,
                    "qty": bi.quantity,
                    "rate": round(float(bi.unit_price or 0), 2),
                    "price": round(float(bi.unit_price or 0), 2),
                    "gst": round(float(bi.gst_amount or 0), 2),
                    "discount": 0.0,
                    "amount": round(float(bi.line_total or 0), 2),
                }
                for bi in (matched.items or [])
            ]
            return {
                "id": matched.id,
                "billno": matched.bill_no,
                "billdate": matched.created_at.strftime("%Y-%m-%d") if matched.created_at else _iso_date(date.today()),
                "customername": cust.name if cust else "Counter Sales",
                "paymentmode": matched.payment_mode or "cash",
                "discount": round(float(matched.discount or 0), 2),
                "total": round(float(matched.total or 0), 2),
                "billitems": b_items,
            }
        if act == "bill4update":
            b_data = dict(item) if isinstance(item, dict) else {}
            bid = int(_num(b_data.get("id"), 0))
            if bid > 0:
                inv = db.query(Invoice).filter(Invoice.id == bid).first()
                if inv:
                    if "paymentmode" in b_data:
                        inv.payment_mode = str(b_data["paymentmode"])
                    if "discount" in b_data:
                        inv.discount = float(_num(b_data["discount"], inv.discount))
                    if "total" in b_data:
                        inv.total = float(_num(b_data["total"], inv.total))
                    db.commit()
            saved = _save_qr(db, "BillhistoryService", "BE", b_data, "Edited")
            return {"success": True, **saved}
        if act == "search":
            return [
                {**json.loads(r.payload_json or "{}"), "id": r.id}
                for r in _search_qr(db, "BillhistoryService")
                if json.loads(r.payload_json or "{}").get("user_created")
            ]
        if act in ("delete", "rollback"):
            return {"success": _delete_qr(db, "BillhistoryService", payload)}

    # 5. TailoringOrderService / TailoringitemsService
    if svc_l in ("tailoringorderservice", "tailoringitemsservice"):
        if act in ("search", "searchinbox"):
            cond = dict(item) if isinstance(item, dict) else {}
            only_unbilled = bool(cond.get("Unbilled") or cond.get("unbilled"))
            f_comp = str(cond.get("companyid") or "").strip()
            f_loc = str(cond.get("locationid") or "").strip()
            f_tailor = str(cond.get("tailorid") or "").strip()
            f_status = str(cond.get("status") or "").strip()
            f_mobile = str(cond.get("customermobile") or "").strip().lower()
            f_entryno = str(cond.get("entryno") or "").strip().lower()
            f_orderno = str(cond.get("orderno") or "").strip().lower()
            rows = []
            for r in _search_qr(db, "TailoringOrderService"):
                d = json.loads(r.payload_json or "{}")
                if not d.get("user_created"):
                    continue
                if f_comp and f_comp != "0" and str(d.get("companyid") or "") != f_comp:
                    continue
                if f_loc and f_loc != "0" and str(d.get("locationid") or "") != f_loc:
                    continue
                if f_tailor and f_tailor != "0" and str(d.get("tailorid") or "") != f_tailor:
                    continue
                if f_status and f_status != "0" and str(d.get("status") or "") != f_status:
                    continue
                if f_mobile and f_mobile not in str(d.get("customermobile") or "").lower():
                    continue
                if f_entryno and f_entryno not in str(d.get("entryno") or d.get("code") or "").lower():
                    continue
                if f_orderno and f_orderno not in str(d.get("orderno") or "").lower():
                    continue
                if only_unbilled and str(d.get("billedstatus") or "") in ("Billed", "Cancelled"):
                    continue
                rows.append({**d, "id": r.id})
            return rows
        if act == "searchpayment":
            cond = dict(item) if isinstance(item, dict) else {}
            rid = int(_num(cond.get("orderid") or payload.get("orderid"), 0))
            if rid > 0:
                rec = db.query(QuantoRecord).filter(QuantoRecord.id == rid).first()
                if rec:
                    return json.loads(rec.payload_json or "{}").get("payments") or []
            rows = []
            for r in _search_qr(db, "TailoringOrderService"):
                d = json.loads(r.payload_json or "{}")
                if d.get("user_created"):
                    rows.append({**d, "id": r.id})
            return rows
        if act == "save":
            d = dict(item) if isinstance(item, dict) else {}
            d.setdefault("orderdate", _iso_date(date.today()))
            d.setdefault("receivedon", d["orderdate"])
            d.setdefault("status", "1")
            d.setdefault("statusdisplay", "Order Received")
            d.setdefault("entryno", d.get("code") or "")
            saved = _save_qr(db, "TailoringOrderService", "TO-2627", d, str(d.get("statusdisplay") or "Order Received"))
            if not saved.get("entryno"):
                saved["entryno"] = saved.get("code")
            return saved
        if act in ("deliver", "deliverqty", "receivedqty", "splitqty", "updatetailor", "tailoringpayment", "cancelpayment", "setbilled", "setcancelled"):
            d = dict(item) if isinstance(item, dict) else {}
            ids_list = d.get("ids") or d.get("allids") or ([] if not (d.get("id") or d.get("orderid")) else [d.get("id") or d.get("orderid")])
            updated_rec = None
            for target_id in ids_list:
                tid = int(_num(target_id.get("id") if isinstance(target_id, dict) else target_id, 0))
                if tid <= 0:
                    continue
                rec = db.query(QuantoRecord).filter(QuantoRecord.id == tid, QuantoRecord.service.ilike("TailoringOrderService")).first()
                if not rec:
                    continue
                cur_d = json.loads(rec.payload_json or "{}")
                if act in ("deliver", "deliverqty"):
                    cur_d["status"] = "4"
                    cur_d["statusdisplay"] = "Delivered"
                    cur_d["deliveredon"] = _now_ddmmyyyy()
                elif act == "receivedqty":
                    cur_d["status"] = "3"
                    cur_d["statusdisplay"] = "Ready for Delivery"
                elif act == "updatetailor":
                    t_id = target_id.get("tailorid") if isinstance(target_id, dict) else d.get("tailorid")
                    if t_id:
                        cur_d["tailorid"] = t_id
                elif act == "setbilled":
                    cur_d["billedstatus"] = "Billed"
                    cur_d["statusdisplay"] = "Billed"
                elif act == "setcancelled":
                    cur_d["billedstatus"] = "Cancelled"
                    cur_d["status"] = "9"
                    cur_d["statusdisplay"] = "Cancelled"
                elif act == "tailoringpayment":
                    pays = list(cur_d.get("payments") or [])
                    pays.append({**d, "date": _now_ddmmyyyy()})
                    cur_d["payments"] = pays
                    cur_d["status"] = "7"
                    cur_d["statusdisplay"] = "Paid"
                elif act == "cancelpayment":
                    cur_d["status"] = "6"
                    cur_d["statusdisplay"] = "Unpaid"
                rec.status = str(cur_d.get("statusdisplay") or rec.status)
                rec.payload_json = json.dumps(cur_d)
                db.commit()
                updated_rec = {**cur_d, "id": rec.id}
            return {"success": True, **(updated_rec or {})}
        return {"success": True}

    # 6, 7, 8. Split Barcode, Gift Pack, Last Bit
    if svc_l in ("splitbarcodehistoryservice", "packbarcodeservice", "salablegoodsservice", "warehousereportservice"):
        if svc_l == "splitbarcodehistoryservice" and act == "search":
            cond = dict(item) if isinstance(item, dict) else {}
            q_bc = str(cond.get("barcode") or "").strip().lower()
            rows = []
            for r in _search_qr(db, "SplitbarcodehistoryService"):
                d = json.loads(r.payload_json or "{}")
                if not d.get("user_created"):
                    continue
                if q_bc:
                    bc_val = str(d.get("barcode") or "").lower()
                    pbc_val = str(d.get("parentbarcode") or "").lower()
                    if q_bc not in bc_val and q_bc not in pbc_val:
                        continue
                rows.append({**d, "id": r.id})
            return rows
        if svc_l == "packbarcodeservice":
            cond = dict(item) if isinstance(item, dict) else {}
            if act == "searchhistory":
                f_loc = str(cond.get("locationid") or "").strip()
                f_bc = str(cond.get("barcode") or "").strip().lower()
                rows = []
                for r in _search_qr(db, "PackbarcodeService"):
                    d = json.loads(r.payload_json or "{}")
                    if not d.get("user_created"):
                        continue
                    if f_loc and f_loc != "0" and str(d.get("locationid") or "") != f_loc:
                        continue
                    if f_bc and f_bc not in str(d.get("barcode") or d.get("packcode") or "").lower():
                        continue
                    rows.append({**d, "id": r.id})
                return rows
            if act == "search":
                q_bc = str(cond.get("barcode") or "").strip().lower()
                rows = []
                for r in _search_qr(db, "PackbarcodeService"):
                    d = json.loads(r.payload_json or "{}")
                    if not d.get("user_created"):
                        continue
                    bc_list = d.get("barcodes") or []
                    if q_bc and q_bc not in str(d.get("barcode") or d.get("sourcebarcode") or d.get("packcode") or "").lower() and not any(q_bc in str(b.get("barcode") or "").lower() for b in bc_list):
                        continue
                    rows.append({**d, "id": r.id})
                return rows
            if act in ("createpackcode", "createlastbits"):
                d = dict(item) if isinstance(item, dict) else {}
                prefix = "PK" if act == "createpackcode" else "LB"
                loc_id = int(_num(d.get("locationid"), 0))
                loc_name = next((l["name"] for l in ref_lists.get("LOCATION", []) if int(l["id"]) == loc_id), "Main Warehouse") if loc_id else "Main Warehouse"
                pid = int(_num(d.get("productid"), 0))
                prod = db.query(Product).filter(Product.id == pid).first() if pid > 0 else None
                pname = prod.name if prod else str(d.get("productname") or "Gift Pack")
                noofpack = max(1, int(_num(d.get("noofpack") or d.get("qty"), 1)))
                src_list = d.get("sourcelist") or d.get("items") or []
                first_src = src_list[0] if src_list and isinstance(src_list[0], dict) else {}
                base_stamp = int(datetime.now(timezone.utc).timestamp()) % 100000
                barcodes = [{"barcode": f"{prefix}{base_stamp:05d}{i + 1:02d}", "qty": 1, "selected": False} for i in range(noofpack)]
                d["locationname"] = loc_name
                d["barcode"] = barcodes[0]["barcode"]
                d["packcode"] = barcodes[0]["barcode"]
                d["productname"] = pname
                d["qty"] = noofpack
                d["sourcebarcode"] = first_src.get("barcode") or ""
                d["sourceproductname"] = first_src.get("productname") or pname
                d["sourceqty"] = sum(float(_num(s.get("qty"), 0)) for s in src_list if isinstance(s, dict))
                d["sourcebuyingprice"] = float(_num(first_src.get("buyingprice") or first_src.get("cost"), 0))
                d["sourcesellingprice"] = float(_num(first_src.get("price") or first_src.get("sellingprice"), 0))
                d["createdon"] = _now_ddmmyyyy()
                d["createdby"] = "SVS Admin"
                d["barcodes"] = barcodes
                saved = _save_qr(db, "PackbarcodeService", prefix, d, "Created")
                return {"success": True, "packcode": barcodes[0]["barcode"], "barcodes": barcodes, "Item": saved}
        if svc_l == "warehousereportservice" or svc_l == "salablegoodsservice":
            cond = dict(item) if isinstance(item, dict) else {}
            if act == "itemhistory":
                return _lookup_item_locator(db, cond, ref_lists)
            q_bc = str(cond.get("barcode") or cond.get("directbarcode") or payload.get("barcode") or "").strip()
            q_bcs = [str(x).strip() for x in (cond.get("barcodes") or []) if str(x).strip()]
            rows = _search_stock_barcodes(db, q_bc, q_bcs)
            if act in ("searchbarcode", "barcode"):
                return rows[0] if rows else None
            return rows

    if svc_l == "lrinvoiceservice" and act in ("searchbarcode", "convertitemlist", "swapbarcode", "bulksplit"):
        payload_item = dict(item) if isinstance(item, dict) else {}
        if act == "searchbarcode":
            q_bc = str(payload_item.get("barcode") or payload.get("barcode") or "").strip()
            matched = _search_stock_barcodes(db, q_bc)
            return matched[0] if matched else None
        if act == "convertitemlist":
            return _execute_split_barcode(db, payload_item)
        saved = _save_qr(db, "SplitbarcodehistoryService", "SB", payload_item, "Completed")
        return {"success": True, **saved}

    # 9. PricechangeService (Price Changer)
    if svc_l == "pricechangeservice":
        if act in ("search", "searchitems"):
            return [{**json.loads(r.payload_json or "{}"), "id": r.id} for r in _search_qr(db, "PricechangeService") if json.loads(r.payload_json or "{}").get("user_created")]
        if act == "save":
            d = dict(item) if isinstance(item, dict) else {}
            for pi in d.get("items") or d.get("pricechangeitems") or []:
                pid = int(_num(pi.get("productid"), 0))
                new_p = _num(pi.get("newsellingprice") or pi.get("sellingprice") or pi.get("price"), 0)
                new_mrp = _num(pi.get("newmrp") or pi.get("mrp"), new_p)
                if pid > 0 and new_p > 0:
                    prod = db.query(Product).filter(Product.id == pid).first()
                    if prod:
                        prod.selling_price = new_p
                        if new_mrp > 0:
                            prod.mrp = new_mrp
            saved = _save_qr(db, "PricechangeService", "PC", d, "Applied")
            return saved
        if act == "delete":
            return {"success": _delete_qr(db, "PricechangeService", payload)}
        if act == "printbarcode":
            return {"success": True, "message": "Barcode print job queued"}

    # 10. StockmarkerService (Stock Marker)
    if svc_l == "stockmarkerservice":
        if act == "search":
            return [{**json.loads(r.payload_json or "{}"), "id": r.id} for r in _search_qr(db, "StockmarkerService") if json.loads(r.payload_json or "{}").get("user_created")]
        if act in ("save", "saveolqty"):
            d = dict(item) if isinstance(item, dict) else {"items": payload.get("Items") or []}
            return _save_qr(db, "StockmarkerService", "SM", d, "Saved")

    # 11 & 12. StockService / FullstocksyncService (Direct Stock Entry & Physical Stock Audit)
    if svc_l == "stockservice":
        if act in ("missingstock", "createbarcode"):
            d = dict(item) if isinstance(item, dict) else {}
            rows = d.get("items") or ([d] if d.get("productname") or d.get("name") or d.get("barcode") else [])
            created = []
            for row in rows:
                pname = str(row.get("productname") or row.get("name") or "New Store Product").strip()
                qty = int(_num(row.get("qty") or row.get("stockqty"), 1))
                cost = float(_num(row.get("cost") or row.get("buyingprice"), 0))
                sale = float(_num(row.get("sale") or row.get("sellingprice") or row.get("price"), cost))
                mrp = float(_num(row.get("mrp"), sale))
                bc = str(row.get("barcode") or "").strip()
                prod = db.query(Product).filter(Product.barcode == bc).first() if bc else None
                if prod:
                    prod.stock_qty = int(prod.stock_qty or 0) + qty
                    if sale > 0:
                        prod.selling_price = sale
                else:
                    cnt = db.query(Product).count()
                    if not bc:
                        bc = f"SMS{cnt + 1001:05d}"
                    prod = Product(
                        code=f"SKU{cnt + 101:04d}",
                        barcode=bc,
                        name=pname,
                        category=str(row.get("category") or "General"),
                        brand=str(row.get("brand") or "House Brand"),
                        hsn_code=str(row.get("hsncode") or "5208"),
                        gst_rate=float(_num(row.get("taxpercent"), 5.0)),
                        cost_price=cost,
                        selling_price=sale,
                        mrp=mrp,
                        stock_qty=qty,
                    )
                    db.add(prod)
                    db.flush()
                db.add(StockMovement(product_id=prod.id, change_qty=qty, reason="adjustment", reference=f"{bc} Direct Stock Entry"))
                created.append(_product_stock_row(prod))
            db.commit()
            _save_qr(db, "MissingStockService", "DSE", {"items": created, **d}, "Posted")
            return {"success": True, "items": created, "Item": created[0] if created else d}
        if act in ("syncstock", "changestock", "changehsn", "changecompany", "itemhistory"):
            return {"success": True, "items": [_product_stock_row(p) for p in db.query(Product).limit(50).all()]}

    if svc_l == "fullstocksyncservice":
        if act in ("searchfullstock", "searchfullstockconflict"):
            cond = dict(item) if isinstance(item, dict) else {}
            return _search_full_stock_audit(db, cond)
        if act in ("changestock", "changecompany"):
            d = dict(item) if isinstance(item, dict) else {}
            barcodes = [str(b).strip() for b in (d.get("barcodes") or []) if str(b).strip()]
            if not barcodes:
                raise HTTPException(status_code=400, detail="Select at least one stock barcode row first.")
            attrs = dict(d.get("attributes") or {})
            if act == "changecompany":
                comp_id = int(_num(d.get("companyid") or attrs.get("companyid"), 0))
                if comp_id <= 0:
                    raise HTTPException(status_code=400, detail="Please select a valid Company.")
                attrs = {"companyid": comp_id}
            cleaned_attrs = {
                k: v
                for k, v in attrs.items()
                if v is not None and str(v).strip() not in ("", "0", "-1", "null", "None", "undefined")
            }
            if not cleaned_attrs:
                raise HTTPException(status_code=400, detail="Please change at least one attribute field before clicking Change.")

            # Save as pending stock-audit correction (committed on Synchronize)
            pending_rec = _save_qr(
                db,
                "FullstocksyncPending",
                "PEND",
                {
                    "barcodes": barcodes,
                    "attributes": cleaned_attrs,
                    "mode": act,
                    "status": "Pending",
                    "created_on": _now_ddmmyyyy(),
                },
                "Pending",
            )
            return {
                "success": True,
                "pending_id": pending_rec["id"],
                "barcodes": barcodes,
                "attributes": cleaned_attrs,
                "status": "Pending",
                "message": f"Saved pending correction for {len(barcodes)} barcode(s). Click Synchronize to apply.",
            }
        if act == "syncfullstock":
            d = dict(item) if isinstance(item, dict) else {}
            submitted = d.get("items") or []
            if not isinstance(submitted, list):
                submitted = []

            # 1. Atomically apply all pending attribute/company corrections AND Stock Adjustments to LrinvoiceService.Lrinvoiceitems
            applied_corrections = 0
            applied_adjustments = 0
            pending_recs = (
                db.query(QuantoRecord)
                .filter(QuantoRecord.service == "FullstocksyncPending", QuantoRecord.status == "Pending")
                .order_by(QuantoRecord.id.asc())
                .all()
            )
            add_mode = d.get("addremovestock") is not False
            adj_by_bc: Dict[str, float] = {}
            for srow in submitted:
                if not isinstance(srow, dict):
                    continue
                sbc = str(srow.get("barcode") or "").strip().upper()
                if not sbc:
                    continue
                if "addless" in srow and srow.get("addless") not in (None, "", "-"):
                    try:
                        adj_by_bc[sbc] = float(srow.get("addless"))
                    except Exception:
                        continue
                else:
                    raw_adj = srow.get("stock") if srow.get("stock") not in (None, "") else srow.get("adjust_qty")
                    if raw_adj in (None, ""):
                        continue
                    try:
                        adj_val = float(raw_adj)
                    except Exception:
                        continue
                    if abs(adj_val) < 1e-9:
                        continue
                    # Legacy stock delta mode (fallback)
                    adj_by_bc[sbc] = adj_val if add_mode else -abs(adj_val)

            try:
                if pending_recs or adj_by_bc:
                    from .models import AttributeItem
                    attr_name_by_id = {
                        str(a.id): str(a.name or a.code or "")
                        for a in db.query(AttributeItem).all()
                    }
                    prod_by_id = {str(p.id): p for p in db.query(Product).all()}
                    brand_name_by_id: Dict[str, str] = {}
                    for br in db.query(QuantoRecord).filter(QuantoRecord.service.ilike("BrandService")).all():
                        try:
                            bd = json.loads(br.payload_json or "{}")
                            brand_name_by_id[str(br.id)] = str(bd.get("name") or "")
                        except Exception:
                            pass

                    # Build barcode -> merged attributes map in chronological order
                    bc_patch_map: Dict[str, Dict[str, Any]] = {}
                    for prec in pending_recs:
                        pd = json.loads(prec.payload_json or "{}")
                        pattrs = dict(pd.get("attributes") or {})
                        for bc in pd.get("barcodes") or []:
                            bc_u = str(bc).strip().upper()
                            if not bc_u:
                                continue
                            bc_patch_map.setdefault(bc_u, {}).update(pattrs)

                    inv_recs = db.query(QuantoRecord).filter(QuantoRecord.service == "LrinvoiceService").all()
                    for rec in inv_recs:
                        try:
                            inv_data = json.loads(rec.payload_json or "{}")
                        except Exception:
                            continue
                        items_list = list(inv_data.get("Lrinvoiceitems") or [])
                        rec_changed = False
                        for idx, li in enumerate(items_list):
                            bc = str(li.get("barcode") or li.get("displaycode") or "").strip().upper()
                            patch = bc_patch_map.get(bc)
                            delta = adj_by_bc.pop(bc, None)
                            if not patch and delta is None:
                                continue
                            new_li = dict(li)
                            det = dict(new_li.get("Details") or {})
                            if patch:
                                old_snapshot = {
                                    "productname": str(new_li.get("productname") or det.get("productname") or ""),
                                    "price": float(_num(new_li.get("sellingprice") or new_li.get("mrp"), 0)),
                                    "discount": float(_num(new_li.get("salediscount") or new_li.get("discount"), 0)),
                                    "stock": float(_resolve_item_available_qty(new_li, prod_by_id.get(str(new_li.get("productid") or det.get("productid") or "")))),
                                }
                                for k, v in patch.items():
                                    if k == "productid":
                                        pobj = prod_by_id.get(str(v))
                                        new_li["productid"] = int(_num(v, 0))
                                        det["productid"] = int(_num(v, 0))
                                        if pobj:
                                            new_li["productname"] = pobj.name
                                            det["productname"] = pobj.name
                                            det["printingname"] = pobj.name
                                    elif k == "brandid":
                                        new_li["brandid"] = int(_num(v, 0))
                                        det["brandid"] = int(_num(v, 0))
                                        bname = brand_name_by_id.get(str(v)) or attr_name_by_id.get(str(v)) or ""
                                        if bname:
                                            new_li["brandname"] = bname
                                            det["brandname"] = bname
                                    elif k in ("colourid", "colorid"):
                                        new_li["colourid"] = int(_num(v, 0))
                                        det["colourid"] = int(_num(v, 0))
                                        cname = attr_name_by_id.get(str(v)) or ""
                                        if cname:
                                            new_li["colour"] = cname
                                            new_li["colourname"] = cname
                                            det["colourname"] = cname
                                    elif k == "sizeid":
                                        new_li["sizeid"] = int(_num(v, 0))
                                        det["sizeid"] = int(_num(v, 0))
                                        sname = attr_name_by_id.get(str(v)) or ""
                                        if sname:
                                            new_li["size"] = sname
                                            new_li["sizename"] = sname
                                            det["size"] = sname
                                            det["sizename"] = sname
                                    elif k in ("materialid", "patternid", "styleid", "typeid", "sleeveid", "fitid", "pricetagid", "sectionid"):
                                        iv = int(_num(v, 0))
                                        new_li[k] = iv
                                        det[k] = iv
                                        nm = attr_name_by_id.get(str(v)) or ""
                                        if nm:
                                            base = k[:-2]
                                            new_li[f"{base}name"] = nm
                                            det[f"{base}name"] = nm
                                    elif k in ("hsncode", "designid"):
                                        new_li[k] = str(v).strip()
                                        det[k] = str(v).strip()
                                    elif k == "companyid":
                                        new_li["companyid"] = int(_num(v, 0))
                                applied_corrections += 1
                                db.add(
                                    QuantoRecord(
                                        service="BarcodeModHistory",
                                        doc_no=bc,
                                        status="Saved",
                                        payload_json=json.dumps({
                                            "original_barcode": bc,
                                            "barcode": bc,
                                            "productid": int(_num(new_li.get("productid") or det.get("productid"), 0)),
                                            "productname": str(new_li.get("productname") or det.get("productname") or ""),
                                            "locationid": int(_num(new_li.get("locationid") or inv_data.get("locationid"), 1)),
                                            "changed_by": "SVS Admin",
                                            "changed_on": datetime.now(timezone.utc).isoformat(),
                                            "change_type": "Attribute Correction",
                                            "old_product": old_snapshot["productname"],
                                            "new_product": str(new_li.get("productname") or det.get("productname") or ""),
                                            "old_price": old_snapshot["price"],
                                            "new_price": float(_num(new_li.get("sellingprice") or new_li.get("mrp"), old_snapshot["price"])),
                                            "old_discount": old_snapshot["discount"],
                                            "new_discount": float(_num(new_li.get("salediscount") or new_li.get("discount"), old_snapshot["discount"])),
                                            "old_stock": old_snapshot["stock"],
                                            "new_stock": old_snapshot["stock"],
                                            "reason": "Physical Stock Audit - Attributes",
                                            "patch": patch,
                                        }),
                                    )
                                )

                            if delta is not None:
                                orig_qty = round(
                                    float(
                                        _num(
                                            new_li.get("original_buyingqty")
                                            if new_li.get("original_buyingqty") not in (None, "", 0)
                                            else (new_li.get("buyingqty") or _resolve_item_available_qty(new_li, prod_by_id.get(str(new_li.get("productid") or det.get("productid") or "")))),
                                            0,
                                        )
                                    ),
                                    4,
                                )
                                prev_addless = round(float(_num(new_li.get("addless"), 0)), 4)
                                prev_stock = round(orig_qty + prev_addless, 4)
                                target_addless = round(float(delta), 4)
                                target_stock = round(orig_qty + target_addless, 4)
                                if target_stock < -1e-9:
                                    raise HTTPException(
                                        status_code=400,
                                        detail=f"Cannot reduce barcode '{bc}' below 0 (Qty: {orig_qty:g}, Add/Less: {target_addless:g}).",
                                    )
                                target_stock = max(0.0, target_stock)
                                move_delta = round(target_stock - prev_stock, 4)
                                if abs(move_delta) > 1e-9:
                                    new_li["original_buyingqty"] = orig_qty  # Preserve original Qty!
                                    new_li["buyingqty"] = orig_qty           # Never overwrite original Qty!
                                    new_li["addless"] = target_addless
                                    new_li["qty"] = target_stock
                                    new_li["rstock"] = target_stock
                                    new_li["wstock"] = target_stock
                                    new_li["available_qty"] = target_stock
                                    new_li["audit_stock"] = target_stock
                                    pid_int = int(_num(new_li.get("productid") or det.get("productid"), 0))
                                    move_int = int(round(move_delta))
                                    if pid_int > 0 and move_int != 0:
                                        pobj = prod_by_id.get(str(pid_int))
                                        if pobj:
                                            pobj.stock_qty = max(0, int(pobj.stock_qty or 0) + move_int)
                                        db.add(
                                            StockMovement(
                                                product_id=pid_int,
                                                change_qty=move_int,
                                                reason="audit_add" if move_int > 0 else "audit_remove",
                                                reference=bc,
                                            )
                                        )
                                    applied_adjustments += 1

                            new_li["Details"] = det
                            items_list[idx] = new_li
                            rec_changed = True
                        if rec_changed:
                            inv_data["Lrinvoiceitems"] = items_list
                            rec.payload_json = json.dumps(inv_data)
                            rec.updated_at = datetime.now(timezone.utc)

                    for prec in pending_recs:
                        prec.status = "Synced"
                        prec.updated_at = datetime.now(timezone.utc)
                    db.commit()
            except HTTPException:
                db.rollback()
                raise
            except Exception as exc:
                db.rollback()
                raise HTTPException(status_code=500, detail=f"Synchronization failed and was rolled back: {exc}")

            # 2. Re-read real DB stock and compute exact summary counts
            real_rows = _search_full_stock_audit(db, d)
            real_by_bc = {str(r.get("barcode") or "").strip().upper(): r for r in real_rows}
            available_stock = round(sum(float(r.get("qty") or 0) for r in real_rows), 4)

            valid_items: List[Dict[str, Any]] = []
            missing_items: List[Dict[str, Any]] = []
            uploaded_stock = 0.0
            valid_stock = 0.0
            missing_stock = 0.0
            seen_sub: set[str] = set()

            for srow in submitted:
                if not isinstance(srow, dict):
                    continue
                sbc = str(srow.get("barcode") or "").strip().upper()
                if not sbc or sbc in seen_sub:
                    continue
                seen_sub.add(sbc)
                sqty = float(_num(srow.get("qty") or srow.get("stock") or srow.get("uploaded_qty"), 0))
                uploaded_stock += sqty
                matched = real_by_bc.get(sbc)
                if matched is not None:
                    valid_stock += sqty
                    valid_items.append({**matched, "uploaded_qty": sqty, "audit_status": "Valid"})
                else:
                    missing_stock += sqty
                    missing_items.append({**srow, "barcode": sbc, "qty": sqty, "audit_status": "Missing"})

            payload_save = {
                "companyid": d.get("companyid"),
                "locationid": d.get("locationid"),
                "available_stock": available_stock,
                "uploaded_stock": round(uploaded_stock, 4),
                "valid_stock": round(valid_stock, 4),
                "missing_stock": round(missing_stock, 4),
                "valid_count": len(valid_items),
                "missing_count": len(missing_items),
                "applied_corrections": applied_corrections,
                "applied_adjustments": applied_adjustments,
                "items": valid_items,
                "missing_items": missing_items,
                "synced_on": _now_ddmmyyyy(),
            }
            saved = _save_qr(db, "FullstocksyncService", "AUD", payload_save, "Synced")
            return {
                "success": True,
                "applied_corrections": applied_corrections,
                "applied_adjustments": applied_adjustments,
                "available_stock": available_stock,
                "uploaded_stock": round(uploaded_stock, 4),
                "valid_stock": round(valid_stock, 4),
                "missing_stock": round(missing_stock, 4),
                "valid_count": len(valid_items),
                "missing_count": len(missing_items),
                "valid_items": valid_items,
                "missing_items": missing_items,
                "fresh_rows": real_rows,
                "Item": saved,
            }

    # 13. PromotionsService (Sale Promotion Scheme)
    if svc_l == "promotionsservice":
        if act == "search":
            return [{**json.loads(r.payload_json or "{}"), "id": r.id} for r in _search_qr(db, "PromotionsService") if json.loads(r.payload_json or "{}").get("user_created")]
        if act in ("save", "clone", "updateschemelocation", "uploadhyperpromotion"):
            d = dict(item) if isinstance(item, dict) else {}
            return _save_qr(db, "PromotionsService", "PRM", d, "Active")
        if act in ("deactivate", "removebarcode"):
            d = dict(item) if isinstance(item, dict) else {}
            rid = int(_num(d.get("id") or payload.get("id"), 0))
            if rid > 0:
                rec = db.query(QuantoRecord).filter(QuantoRecord.id == rid, QuantoRecord.service.ilike("PromotionsService")).first()
                if rec:
                    cur_d = json.loads(rec.payload_json or "{}")
                    cur_d["isactive"] = False
                    cur_d["status"] = "Inactive"
                    rec.status = "Inactive"
                    rec.payload_json = json.dumps(cur_d)
                    db.commit()
            return {"success": True}
        if act == "delete":
            return {"success": _delete_qr(db, "PromotionsService", payload)}

    # 14 & 15. ProductrequestformService / ProductrequestformitemsService
    if svc_l in ("productrequestformservice", "productrequestformitemsservice"):
        if act in ("searchpo", "searchorders", "search"):
            return [{**json.loads(r.payload_json or "{}"), "id": r.id} for r in _search_qr(db, "ProductrequestformService") if json.loads(r.payload_json or "{}").get("user_created")]
        if act == "save":
            d = dict(item) if isinstance(item, dict) else {}
            d.setdefault("requestdate", _iso_date(date.today()))
            return _save_qr(db, "ProductrequestformService", "PRF", d, "Pending")
        if act in ("cancelorders", "delete"):
            return {"success": _delete_qr(db, "ProductrequestformService", payload)}

    # 16. PurchaseorderService extra + PurchaseorderitemsService + ProductdesignService
    if svc_l == "purchaseorderservice" and act in ("searchposummary", "searchpendingpo", "searchagreementposummary", "save", "saveuanpo", "publish", "updatestatus", "delete"):
        if act == "delete":
            rid = int(_num(payload.get("id") or (item.get("id") if isinstance(item, dict) else 0), 0))
            if rid > 0:
                po = db.query(PurchaseOrder).filter(PurchaseOrder.id == rid).first()
                if po:
                    db.delete(po)
                    db.commit()
                    return True
            return {"success": _delete_qr(db, "PurchaseOrderService", payload)}
        if act in ("save", "saveuanpo", "publish", "updatestatus"):
            d = dict(item) if isinstance(item, dict) else {}
            return _save_qr(db, "PurchaseOrderService", "PO-2627", d, "Approved" if act == "publish" else "Draft")
        rows = db.query(PurchaseOrder).order_by(PurchaseOrder.id.desc()).all()
        extra = [{**json.loads(r.payload_json or "{}"), "id": r.id + 5000} for r in _search_qr(db, "PurchaseOrderService")]
        return [
            {
                "id": p.id,
                "pono": p.po_no,
                "podate": p.created_at.strftime("%Y-%m-%d") if p.created_at else _iso_date(date.today()),
                "supplierid": p.supplier_id,
                "status": p.status,
                "totalamount": round(float(p.total_amount or 0), 2),
                "totalqty": p.total_qty,
            }
            for p in rows
        ] + extra

    if svc_l in ("purchaseorderitemsservice", "productdesignservice", "supplierproductgroupsservice", "suppliertradeagreementservice"):
        if act == "save":
            return _save_qr(db, svc, "PD", dict(item) if isinstance(item, dict) else {}, "Active")
        return [{**json.loads(r.payload_json or "{}"), "id": r.id} for r in _search_qr(db, svc)]

    # 18. StoretransactionService & CustomerwalkinsService
    if svc_l in ("storetransactionservice", "customerwalkinsservice"):
        if act == "search":
            cond = dict(item) if isinstance(item, dict) else {}
            f_type = str(cond.get("type") or "").strip()
            f_loc = str(cond.get("locationid") or "").strip()
            rows = []
            for r in _search_qr(db, "StoretransactionService"):
                d = json.loads(r.payload_json or "{}")
                if not d.get("user_created"):
                    continue
                if f_type and str(d.get("type") or "") != f_type:
                    continue
                if f_loc and f_loc != "0" and str(d.get("locationid") or "") != f_loc:
                    continue
                rows.append({**d, "id": r.id})
            return rows
        if act == "walkinsummary":
            rid = int(_num((item if isinstance(item, dict) else {}).get("id"), 0))
            rec = db.query(QuantoRecord).filter(QuantoRecord.id == rid).first() if rid > 0 else None
            d = json.loads(rec.payload_json or "{}") if rec else {}
            wattr = d.get("WalkinTokenAttribute") or {}
            hist = wattr.get("issuehistory") or []
            return {
                "List": [
                    {
                        "tokenno": h.get("key") or idx + 1,
                        "tokenprinted": wattr.get("endno") or 0,
                        "tokenissued": h.get("to") or 0,
                        "billno": "",
                        "billprinted": 0,
                        "customername": "",
                        "mobileno": "",
                    }
                    for idx, h in enumerate(hist)
                ],
                "Hourly": [
                    {
                        "hour": h.get("at") or "Current",
                        "printed": wattr.get("endno") or 0,
                        "issued": h.get("to") or 0,
                        "billed": 0,
                        "actualbilled": 0,
                    }
                    for h in hist
                ],
            }
        if act in ("save", "directentry"):
            d = dict(item) if isinstance(item, dict) else {}
            d.setdefault("actiondate", _iso_date(date.today()))
            d.setdefault("date", d["actiondate"])
            return _save_qr(db, "StoretransactionService", "ST", d, "Saved")
        if act == "delete":
            return {"success": _delete_qr(db, "StoretransactionService", payload)}
        if act == "printtoken":
            d = dict(item) if isinstance(item, dict) else {}
            d.setdefault("actiondate", _iso_date(date.today()))
            saved = _save_qr(db, "StoretransactionService", "ST", d, "Saved")
            return {**saved, "printdocument": None}

    # 19. StockdumpingService (Dumping)
    if svc_l == "stockdumpingservice":
        if act in ("search", "searchitems"):
            return [{**json.loads(r.payload_json or "{}"), "id": r.id} for r in _search_qr(db, "StockdumpingService") if json.loads(r.payload_json or "{}").get("user_created")]
        if act == "save":
            d = dict(item) if isinstance(item, dict) else {}
            for di in d.get("items") or d.get("dumpingitems") or []:
                pid = int(_num(di.get("productid"), 0))
                dq = float(_num(di.get("qty") or di.get("dumpqty"), 0))
                if pid > 0 and dq > 0:
                    prod = db.query(Product).filter(Product.id == pid).first()
                    if prod:
                        prod.stock_qty = max(0.0, float(prod.stock_qty or 0) - dq)
                        db.add(StockMovement(product_id=prod.id, movement_type="DUMPING", qty_change=-dq, reference_no="DUMP", remarks="Stock Dumping"))
            return _save_qr(db, "StockdumpingService", "DMP", d, "Dumped")
        if act == "delete":
            return {"success": _delete_qr(db, "StockdumpingService", payload)}

    # 20. DailypriceService (Daily Price)
    if svc_l == "dailypriceservice":
        if act in ("search", "pricelist"):
            return [{**json.loads(r.payload_json or "{}"), "id": r.id} for r in _search_qr(db, "DailypriceService") if json.loads(r.payload_json or "{}").get("user_created")]
        if act in ("save", "apply", "copy"):
            d = dict(item) if isinstance(item, dict) else {}
            return _save_qr(db, "DailypriceService", "DP", d, "Applied")

    return {"success": True}
