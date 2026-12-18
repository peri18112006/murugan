import json
from datetime import datetime, timezone
from typing import Any, Dict, List

from fastapi import HTTPException
from sqlalchemy.orm import Session

from .models import QuantoRecord, Supplier
from .supplier_payment_handlers import _iso_date, _num, _parse_date


def _transport_name_map(transports_list: List[Dict[str, Any]]) -> Dict[int, str]:
    return {int(t["id"]): str(t["name"]) for t in transports_list if t.get("id") is not None}


def _load_paid_lr_map(db: Session) -> Dict[str, tuple[float, float]]:
    paid_map: Dict[str, tuple[float, float]] = {}
    recs = (
        db.query(QuantoRecord)
        .filter(QuantoRecord.service == "TransportpaymentService")
        .order_by(QuantoRecord.id.asc())
        .all()
    )
    for r in recs:
        try:
            d = json.loads(r.payload_json or "{}")
        except Exception:
            continue
        for item in d.get("Transportpaymentinvoice") or []:
            key = f"{item.get('sourcemode', 0)}::{item.get('lrid') or item.get('id') or ''}"
            prev_p, prev_d = paid_map.get(key, (0.0, 0.0))
            paid_map[key] = (
                round(prev_p + _num(item.get("paidamount")), 2),
                round(prev_d + _num(item.get("discountamount")), 2),
            )
    return paid_map


def _build_pending_transport_rows(db: Session, transports_ref: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    tr_map = _transport_name_map(transports_ref)
    suppliers = {s.id: s for s in db.query(Supplier).all()}
    paid_map = _load_paid_lr_map(db)
    rows: List[Dict[str, Any]] = []

    lr_recs = (
        db.query(QuantoRecord)
        .filter(QuantoRecord.service == "LrentryService")
        .order_by(QuantoRecord.id.asc())
        .all()
    )
    for rec in lr_recs:
        try:
            d = json.loads(rec.payload_json or "{}")
        except Exception:
            continue
        tr_id = int(_num(d.get("transportid") or d.get("lrcompanyid"), 0))
        tr_name = str(d.get("transportname") or tr_map.get(tr_id, "") or "")
        sup_id = int(_num(d.get("supplierid"), 0))
        sup_obj = suppliers.get(sup_id)
        sup_name = str(d.get("suppliername") or (sup_obj.name if sup_obj else "") or "")

        loading_c = round(_num(d.get("loadingcharge") or d.get("loadingcharges")), 2)
        other_c = round(_num(d.get("othercharges") or d.get("unloadingcharge")), 2)
        tax_amt = round(_num(d.get("taxamount")), 2)
        fright_c = round(_num(d.get("frightcharge") or d.get("freightcharge") or d.get("frieghtcharges") or d.get("totalamount")), 2)
        total_amt = round(loading_c + fright_c + other_c + tax_amt, 2)
        if total_amt <= 0:
            continue

        key = f"0::{rec.id}"
        already_paid, already_disc = paid_map.get(key, (0.0, 0.0))
        if total_amt - (already_paid + already_disc) <= 0.005:
            continue

        rows.append(
            {
                "lrid": rec.id,
                "sourcemode": 0,
                "companyid": int(_num(d.get("companyid"), 1)) or 1,
                "locationid": int(_num(d.get("locationid") or d.get("tolocationid"), 1)) or 1,
                "transportid": tr_id,
                "transportname": tr_name,
                "supplierid": sup_id,
                "supplier": sup_name,
                "lrno": str(d.get("lrno") or ""),
                "lrentryno": str(d.get("lrentryno") or rec.doc_no or ""),
                "invoiceno": str(d.get("invoiceno") or ""),
                "fromlocation": str(d.get("fromcity") or d.get("fromlocation") or ""),
                "loadingcharge": loading_c,
                "frightcharge": fright_c,
                "othercharges": other_c,
                "taxamount": tax_amt,
                "totalamount": total_amt,
                "noofboxesreceived": _num(d.get("noofboxes")),
                "noofbundelsreceived": _num(d.get("noofbundels") or d.get("noofbundle")),
                "chargedweight": _num(d.get("chargedweight") or d.get("weight")),
                "lrdate": _iso_date(d.get("lrdate")),
                "receivedon": _iso_date(d.get("receiveddate") or d.get("receivedon") or d.get("lrentrydate")),
                "lrreceiptno": str(d.get("lrreceiptno") or ""),
                "paidamount": already_paid,
                "discountamount": 0,
                "settlementamount": 0,
                "fullvalue": False,
            }
        )

    courier_recs = (
        db.query(QuantoRecord)
        .filter(QuantoRecord.service == "CourierService")
        .order_by(QuantoRecord.id.asc())
        .all()
    )
    for rec in courier_recs:
        try:
            d = json.loads(rec.payload_json or "{}")
        except Exception:
            continue
        tr_id = int(_num(d.get("companyid") or d.get("couriercompanyid"), 0))
        tr_name = str(d.get("couriercompanyname") or tr_map.get(tr_id, "") or "")
        sup_id = int(_num(d.get("supplierid"), 0))
        sup_obj = suppliers.get(sup_id)
        sup_name = str(d.get("suppliername") or (sup_obj.name if sup_obj else "") or "")
        fright_c = round(_num(d.get("totalamount") or d.get("amount")), 2)
        tax_amt = round(_num(d.get("taxamount")), 2)
        total_amt = round(fright_c + tax_amt, 2)
        if total_amt <= 0:
            continue

        key = f"1::{rec.id}"
        already_paid, already_disc = paid_map.get(key, (0.0, 0.0))
        if total_amt - (already_paid + already_disc) <= 0.005:
            continue

        rows.append(
            {
                "lrid": rec.id,
                "sourcemode": 1,
                "companyid": int(_num(d.get("receivingcompanyid"), 1)) or 1,
                "locationid": int(_num(d.get("locationid"), 1)) or 1,
                "transportid": tr_id,
                "transportname": tr_name,
                "supplierid": sup_id,
                "supplier": sup_name,
                "lrno": str(d.get("podnumber") or ""),
                "lrentryno": str(d.get("entryno") or rec.doc_no or ""),
                "invoiceno": str(d.get("billno") or ""),
                "fromlocation": "",
                "loadingcharge": 0.0,
                "frightcharge": fright_c,
                "othercharges": 0.0,
                "taxamount": tax_amt,
                "totalamount": total_amt,
                "noofboxesreceived": 0,
                "noofbundelsreceived": _num(d.get("noofbundle")),
                "chargedweight": _num(d.get("weight")),
                "lrdate": _iso_date(d.get("senton") or d.get("poddate")),
                "receivedon": _iso_date(d.get("receivedon") or d.get("poddate")),
                "lrreceiptno": str(d.get("podnumber") or ""),
                "paidamount": already_paid,
                "discountamount": 0,
                "settlementamount": 0,
                "fullvalue": False,
            }
        )

    return rows


def handle_transport_payment_action(
    act: str,
    payload: Dict[str, Any],
    db: Session,
    transports_ref: List[Dict[str, Any]],
) -> Any:
    flt = payload.get("Item") or payload

    if act == "searchpendingpayment":
        rows = _build_pending_transport_rows(db, transports_ref)
        sm = flt.get("sourcemode")
        tid = int(_num(flt.get("transportid"), 0))
        cid = int(_num(flt.get("companyid"), 0))
        d_from = _parse_date(flt.get("fromdate"))
        d_to = _parse_date(flt.get("todate"))

        out: List[Dict[str, Any]] = []
        for r in rows:
            if sm not in (None, "") and int(_num(sm, -1)) >= 0 and int(r.get("sourcemode", 0)) != int(_num(sm, 0)):
                continue
            if tid > 0 and int(_num(r.get("transportid"), 0)) != tid:
                continue
            if cid > 0 and int(_num(r.get("companyid"), 0)) != cid:
                continue
            rdt = _parse_date(r.get("receivedon"))
            if d_from and (not rdt or rdt < d_from):
                continue
            if d_to and (not rdt or rdt > d_to):
                continue
            out.append(r)
        return out

    if act == "save":
        paid_amt = round(_num(flt.get("paidamount")), 2)
        if paid_amt <= 0:
            raise HTTPException(status_code=400, detail="Please enter Paid Amount")
        if int(_num(flt.get("transportid"), 0)) <= 0:
            raise HTTPException(status_code=400, detail="Please select Transport")
        if int(_num(flt.get("companyid"), 0)) <= 0:
            raise HTTPException(status_code=400, detail="Please select Company")

        invs = list(flt.get("Transportpaymentinvoice") or [])
        rec_id = int(_num(flt.get("id"), 0))
        existing_rec = (
            db.query(QuantoRecord)
            .filter(QuantoRecord.id == rec_id, QuantoRecord.service == "TransportpaymentService")
            .first()
            if rec_id > 0
            else None
        )
        if existing_rec:
            receipt_no = str(flt.get("receiptno") or existing_rec.doc_no)
        else:
            existing_count = db.query(QuantoRecord).filter(QuantoRecord.service == "TransportpaymentService").count()
            receipt_no = str(flt.get("receiptno") or f"TP-2627-{existing_count + 1:04d}")

        lr_nos = ", ".join(str(x.get("lrentryno") or x.get("lrno") or "") for x in invs if x.get("lrentryno") or x.get("lrno"))
        pay_date = _iso_date(flt.get("paymentdate"), datetime.now(timezone.utc).date())
        chq_date = _iso_date(flt.get("chequedate"))

        saved_obj = dict(flt)
        saved_obj.update(
            {
                "sourcemode": int(_num(flt.get("sourcemode"), 0)),
                "companyid": int(_num(flt.get("companyid"), 1)),
                "locationid": int(_num(flt.get("locationid"), 1)),
                "transportid": int(_num(flt.get("transportid"), 0)),
                "receiptno": receipt_no,
                "paymentdate": pay_date,
                "chequedate": chq_date,
                "paymentmode": int(_num(flt.get("paymentmode"), 0)),
                "bankid": int(_num(flt.get("bankid"), 0)),
                "referencedetail": str(flt.get("referencedetail") or ""),
                "remarks": str(flt.get("remarks") or ""),
                "paidamount": paid_amt,
                "lrentrynos": lr_nos,
                "Transportpaymentinvoice": invs,
                "bankcheques": list(flt.get("bankcheques") or []),
                "user_created": True,
            }
        )

        if existing_rec:
            existing_rec.doc_no = receipt_no
            existing_rec.status = "Paid"
            existing_rec.payload_json = json.dumps(saved_obj)
            existing_rec.updated_at = datetime.now(timezone.utc)
            db.commit()
            db.refresh(existing_rec)
            out_id = existing_rec.id
        else:
            new_rec = QuantoRecord(
                service="TransportpaymentService",
                doc_no=receipt_no,
                status="Paid",
                payload_json=json.dumps(saved_obj),
            )
            db.add(new_rec)
            db.commit()
            db.refresh(new_rec)
            out_id = new_rec.id

        saved_obj["id"] = out_id
        return saved_obj

    if act == "search":
        q_id = int(_num(flt.get("id"), 0))
        q_sm = flt.get("sourcemode")
        q_tid = int(_num(flt.get("transportid"), 0))
        q_rcp = str(flt.get("receiptno") or "").strip().lower()
        p_from = _parse_date(flt.get("fromdate"))
        p_to = _parse_date(flt.get("todate"))

        recs = (
            db.query(QuantoRecord)
            .filter(QuantoRecord.service == "TransportpaymentService")
            .order_by(QuantoRecord.id.desc())
            .all()
        )
        matched: List[Dict[str, Any]] = []
        for r in recs:
            try:
                d = json.loads(r.payload_json or "{}")
            except Exception:
                continue
            d["id"] = r.id
            if q_id > 0:
                if r.id == q_id:
                    matched.append(d)
                continue
            if q_sm not in (None, "") and int(_num(q_sm, -1)) >= 0 and int(_num(d.get("sourcemode"), 0)) != int(_num(q_sm, 0)):
                continue
            if q_tid > 0 and int(_num(d.get("transportid"), 0)) != q_tid:
                continue
            if q_rcp and q_rcp not in str(d.get("receiptno") or "").lower():
                continue
            pdt = _parse_date(d.get("paymentdate"))
            if p_from and (not pdt or pdt < p_from):
                continue
            if p_to and (not pdt or pdt > p_to):
                continue
            matched.append(d)
        return matched

    if act == "delete":
        raw_ids = payload.get("ids") or []
        if not isinstance(raw_ids, list):
            raw_ids = [raw_ids]
        single_id = payload.get("id") or (payload.get("Item") or {}).get("id")
        if single_id not in (None, ""):
            raw_ids = [single_id]
        id_ints = [int(_num(x, 0)) for x in raw_ids if _num(x, 0) > 0]
        if id_ints:
            db.query(QuantoRecord).filter(
                QuantoRecord.id.in_(id_ints),
                QuantoRecord.service == "TransportpaymentService",
            ).delete(synchronize_session=False)
            db.commit()
        return {"success": True, "deleted": id_ints}

    return {"success": True, "action": act, "data": []}
