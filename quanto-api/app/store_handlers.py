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
            return [{**json.loads(r.payload_json or "{}"), "id": r.id} for r in _search_qr(db, "SplitbarcodehistoryService") if json.loads(r.payload_json or "{}").get("user_created")]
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
            q_bc = str((item if isinstance(item, dict) else {}).get("barcode") or (item if isinstance(item, dict) else {}).get("directbarcode") or payload.get("barcode") or "").strip().lower()
            q_bcs = [str(x).strip().lower() for x in ((item if isinstance(item, dict) else {}).get("barcodes") or []) if str(x).strip()]
            prods = db.query(Product).order_by(Product.id.desc()).all()
            if q_bcs:
                return [_product_stock_row(p) for p in prods if (p.barcode or "").lower() in q_bcs or (p.code or "").lower() in q_bcs]
            rows = [_product_stock_row(p) for p in prods if not q_bc or q_bc in (p.barcode or "").lower() or q_bc in (p.code or "").lower() or q_bc in (p.name or "").lower()]
            if act in ("searchbarcode", "barcode"):
                return rows[0] if rows else None
            return rows

    if svc_l == "lrinvoiceservice" and act in ("searchbarcode", "convertitemlist", "swapbarcode", "bulksplit"):
        q_bc = str((item if isinstance(item, dict) else {}).get("barcode") or payload.get("barcode") or "").strip().lower()
        prods = db.query(Product).order_by(Product.id.desc()).all()
        matched = [_product_stock_row(p) for p in prods if not q_bc or q_bc in (p.barcode or "").lower() or q_bc in (p.code or "").lower()]
        if act == "searchbarcode":
            return matched[0] if matched else None
        saved = _save_qr(db, "SplitbarcodehistoryService", "SB", dict(item) if isinstance(item, dict) else {}, "Completed")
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
            q_bc = str(cond.get("barcode") or "").strip().lower()
            q_pid = str(cond.get("productid") or "").strip()
            rows = []
            for p in db.query(Product).order_by(Product.id.desc()).all():
                if q_bc and q_bc not in (p.barcode or "").lower() and q_bc not in (p.code or "").lower() and q_bc not in (p.name or "").lower():
                    continue
                if q_pid and q_pid != "0" and str(p.id) != q_pid:
                    continue
                row = _product_stock_row(p)
                row["brandname"] = p.brand or ""
                row["ibuyingprice"] = row["buyingprice"]
                row["nos"] = 1
                row["stock"] = row["qty"]
                rows.append(row)
            return rows
        if act == "syncfullstock":
            saved = _save_qr(db, "FullstocksyncService", "AUD", dict(item) if isinstance(item, dict) else {}, "Synced")
            return {"success": True, **saved}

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
