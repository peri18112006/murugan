import json
from datetime import datetime, timezone
from typing import Any, Dict, List

from fastapi import HTTPException
from sqlalchemy.orm import Session

from .models import Customer, Invoice, QuantoRecord
from .supplier_payment_handlers import _iso_date, _num, _parse_date


PAYMENT_MODE_NAMES = {
    0: "Card",
    2: "Cash",
    3: "UPI",
    4: "Cheque/DD",
    5: "NEFT",
    9: "Discount",
}

EMPLOYEE_NAMES = {
    1: "TEST",
    2: "BILL-1",
    3: "BILL-2",
    4: "CASH-1",
    5: "SHOW LEFT EMPLYEE",
}


def _load_collected_bill_map(db: Session) -> Dict[str, tuple[float, float]]:
    """Map paidcustomerinvoiceid / billno -> (paid_sum, discount_sum) from saved CustomerpaymentService records."""
    paid_map: Dict[str, tuple[float, float]] = {}
    recs = (
        db.query(QuantoRecord)
        .filter(QuantoRecord.service == "CustomerpaymentService")
        .order_by(QuantoRecord.id.asc())
        .all()
    )
    for r in recs:
        try:
            d = json.loads(r.payload_json or "{}")
        except Exception:
            continue
        for item in d.get("Customerinvoice") or []:
            key = str(item.get("paidcustomerinvoiceid") or item.get("billid") or item.get("billno") or "")
            if not key:
                continue
            prev_p, prev_d = paid_map.get(key, (0.0, 0.0))
            paid_map[key] = (
                round(prev_p + _num(item.get("paid")), 2),
                round(prev_d + _num(item.get("discount")), 2),
            )
    return paid_map


def handle_customer_invoice_search(payload: Dict[str, Any], db: Session) -> List[Dict[str, Any]]:
    flt = payload.get("item") or payload.get("Item") or payload
    q_cust_id = int(_num(flt.get("customerid"), 0))
    q_comp_id = int(_num(flt.get("companyid"), 0))
    q_billno = str(flt.get("BillNo") or flt.get("billno") or "").strip().lower()
    d_from = _parse_date(flt.get("fromdate"))
    d_to = _parse_date(flt.get("todate"))

    customers = {c.id: c for c in db.query(Customer).all()}
    collected_map = _load_collected_bill_map(db)
    results: List[Dict[str, Any]] = []
    invoiced_cust_ids: set[int] = set()

    inv_rows = db.query(Invoice).order_by(Invoice.id.desc()).all()
    for inv in inv_rows:
        tot = round(_num(inv.total), 2)
        base_paid = round(_num(inv.amount_paid), 2)
        if inv.payment_mode != "credit" and tot - base_paid <= 0.005:
            continue
        key = str(inv.id)
        extra_paid, extra_disc = collected_map.get(key, (0.0, 0.0))
        paid_tot = round(base_paid + extra_paid, 2)
        if tot - paid_tot - extra_disc <= 0.005:
            continue

        cid = int(inv.customer_id or 0)
        cust = customers.get(cid)
        if cid > 0:
            invoiced_cust_ids.add(cid)
        if q_cust_id > 0 and cid != q_cust_id:
            continue
        if q_comp_id > 0 and q_comp_id != 1:
            continue
        if q_billno and q_billno not in str(inv.bill_no or "").lower():
            continue
        bdate = inv.created_at.date() if inv.created_at else datetime.now(timezone.utc).date()
        if d_from and bdate < d_from:
            continue
        if d_to and bdate > d_to:
            continue

        results.append(
            {
                "id": inv.id,
                "paidcustomerinvoiceid": inv.id,
                "billid": inv.id,
                "billno": inv.bill_no,
                "billdate": bdate.strftime("%Y-%m-%d"),
                "receivable": tot,
                "paid": paid_tot,
                "discount": extra_disc,
                "tax": round(_num(inv.gst_amount), 2),
                "companyid": 1,
                "customerid": cid,
                "customername": cust.name if cust else "",
                "fullvalue": False,
                "settlementamount": 0,
                "discountamount": 0,
            }
        )

    # Also expose opening credit_balance entries for credit customers cleanly backed by SQLite Customer table
    for cid, cust in customers.items():
        bal = round(_num(cust.credit_balance), 2)
        if bal <= 0.005:
            continue
        if q_cust_id > 0 and cid != q_cust_id:
            continue
        if q_comp_id > 0 and q_comp_id != 1:
            continue
        op_id = 100000 + cid
        op_billno = f"CR-{cust.code or cid}"
        if q_billno and q_billno not in op_billno.lower():
            continue
        extra_paid, extra_disc = collected_map.get(str(op_id), (0.0, 0.0))
        if bal - extra_paid - extra_disc <= 0.005:
            continue
        results.append(
            {
                "id": op_id,
                "paidcustomerinvoiceid": op_id,
                "billid": op_id,
                "billno": op_billno,
                "billdate": datetime.now(timezone.utc).date().strftime("%Y-%m-%d"),
                "receivable": bal,
                "paid": extra_paid,
                "discount": extra_disc,
                "tax": 0.0,
                "companyid": 1,
                "customerid": cid,
                "customername": cust.name,
                "fullvalue": False,
                "settlementamount": 0,
                "discountamount": 0,
            }
        )

    return results


def handle_customer_payment_action(act: str, payload: Dict[str, Any], db: Session) -> Any:
    flt = payload.get("item") or payload.get("Item") or payload

    if act == "save":
        pinfo = dict(flt.get("paymentinfo") or {})
        amt = round(_num(flt.get("amount") or pinfo.get("paidamount")), 2)
        invs = list(flt.get("Customerinvoice") or [])
        if amt <= 0 and not invs:
            raise HTTPException(status_code=400, detail="Please enter Paid Amount or select pending bills")

        rec_id = int(_num(flt.get("id"), 0))
        existing_rec = (
            db.query(QuantoRecord)
            .filter(QuantoRecord.id == rec_id, QuantoRecord.service == "CustomerpaymentService")
            .first()
            if rec_id > 0
            else None
        )
        if existing_rec:
            receipt_no = str(flt.get("receiptno") or existing_rec.doc_no)
        else:
            existing_count = db.query(QuantoRecord).filter(QuantoRecord.service == "CustomerpaymentService").count()
            receipt_no = str(flt.get("receiptno") or f"CP-2627-{existing_count + 1:04d}")

        cust_id = int(_num(flt.get("customerid"), 0))
        cust_obj = db.query(Customer).filter(Customer.id == cust_id).first() if cust_id > 0 else None
        cust_name = str(flt.get("customername") or (cust_obj.name if cust_obj else "") or "")
        comp_id = int(_num(flt.get("companyid"), 1)) or 1
        pmode = pinfo.get("paymentmode")
        pmode_id = int(_num(pmode, 2)) if pmode not in (None, "") else 2
        pmode_name = PAYMENT_MODE_NAMES.get(pmode_id, "Cash")
        rcv_id = int(_num(flt.get("receivedby"), 0))
        rcv_name = EMPLOYEE_NAMES.get(rcv_id, "Cashier" if int(_num(flt.get("collectedat"), 0)) == 1 else "")
        bill_nos = ", ".join(str(x.get("billno") or "") for x in invs if x.get("billno"))
        tot_disc = round(sum(_num(x.get("discount")) for x in invs), 2)
        tds_amt = round(_num(flt.get("tdsamount")), 2)
        paid_on = _iso_date(flt.get("paidon"), datetime.now(timezone.utc).date())

        saved_obj = dict(flt)
        saved_obj.update(
            {
                "customerid": cust_id,
                "customername": cust_name,
                "companyid": comp_id,
                "locationid": int(_num(flt.get("locationid"), 1)) or 1,
                "collectedat": int(_num(flt.get("collectedat"), 0)),
                "receivedby": rcv_id,
                "receivedbyname": rcv_name,
                "receiptno": receipt_no,
                "paidon": paid_on,
                "paymentmode": pmode_name,
                "paymentmodeid": pmode_id,
                "amount": amt,
                "tdsamount": tds_amt,
                "discount": tot_disc,
                "billnos": bill_nos,
                "remarks": str(pinfo.get("remarks") or flt.get("remarks") or ""),
                "paymentinfo": pinfo,
                "Customerinvoice": invs,
                "user_created": True,
            }
        )

        if existing_rec:
            existing_rec.doc_no = receipt_no
            existing_rec.status = "Collected"
            existing_rec.payload_json = json.dumps(saved_obj)
            existing_rec.updated_at = datetime.now(timezone.utc)
            db.commit()
            db.refresh(existing_rec)
            out_id = existing_rec.id
        else:
            new_rec = QuantoRecord(
                service="CustomerpaymentService",
                doc_no=receipt_no,
                status="Collected",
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
        q_comp = int(_num(flt.get("companyid"), 0))
        q_cust = int(_num(flt.get("customerid"), 0))
        q_rcp = str(flt.get("receiptno") or "").strip().lower()
        p_from = _parse_date(flt.get("fromdate"))
        p_to = _parse_date(flt.get("todate"))

        recs = (
            db.query(QuantoRecord)
            .filter(QuantoRecord.service == "CustomerpaymentService")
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
            if q_comp > 0 and int(_num(d.get("companyid"), 0)) != q_comp:
                continue
            if q_cust > 0 and int(_num(d.get("customerid"), 0)) != q_cust:
                continue
            if q_rcp and q_rcp not in str(d.get("receiptno") or "").lower():
                continue
            pdt = _parse_date(d.get("paidon"))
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
        single_id = payload.get("id") or (flt or {}).get("id")
        if single_id not in (None, ""):
            raw_ids = [single_id]
        id_ints = [int(_num(x, 0)) for x in raw_ids if _num(x, 0) > 0]
        if id_ints:
            db.query(QuantoRecord).filter(
                QuantoRecord.id.in_(id_ints),
                QuantoRecord.service == "CustomerpaymentService",
            ).delete(synchronize_session=False)
            db.commit()
        return {"success": True, "deleted": id_ints}

    if act == "print":
        rec_id = int(_num(flt.get("id"), 0))
        rec = db.query(QuantoRecord).filter(QuantoRecord.id == rec_id).first()
        if not rec:
            return {"id": 0, "printdocument": None}
        d = json.loads(rec.payload_json or "{}")
        return {"id": rec.id, "receiptno": d.get("receiptno"), "printdocument": f"Receipt {d.get('receiptno')} - Rs.{d.get('amount')}"}

    return {"success": True, "action": act, "data": []}
