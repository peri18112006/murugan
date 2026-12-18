import json
from datetime import date, datetime, timezone
from typing import Any, Dict, List

from fastapi import HTTPException
from sqlalchemy.orm import Session

from .models import QuantoRecord
from .supplier_payment_handlers import _iso_date, _num, _parse_date


def _normalize_cheque_row(rec: QuantoRecord) -> Dict[str, Any]:
    try:
        d = json.loads(rec.payload_json or "{}")
    except Exception:
        d = {}
    c_dt = _parse_date(d.get("chequedate")) or (rec.created_at.date() if rec.created_at else date.today())
    e_dt = _parse_date(d.get("createdon")) or (rec.created_at.date() if rec.created_at else c_dt)
    return {
        **d,
        "id": int(rec.id),
        "companyid": int(_num(d.get("companyid"), 1)) or 1,
        "locationid": int(_num(d.get("locationid"), 1)) or 1,
        "bankid": int(_num(d.get("bankid"), 0)),
        "ledgername": str(d.get("ledgername") or d.get("accountname") or ""),
        "sourcetype": str(d.get("sourcetype") or "Direct"),
        "referenceno": str(d.get("referenceno") or rec.doc_no or ""),
        "chequedate": _iso_date(c_dt),
        "chequeno": str(d.get("chequeno") or ""),
        "accountname": str(d.get("accountname") or ""),
        "bankaccountno": str(d.get("bankaccountno") or ""),
        "bankifsc": str(d.get("bankifsc") or ""),
        "bankbranch": str(d.get("bankbranch") or ""),
        "amount": round(_num(d.get("amount"), 0), 2),
        "status": int(_num(d.get("status"), 0)),
        "createdon": _iso_date(e_dt),
    }


def handle_cheque_box_action(act: str, payload: Dict[str, Any], db: Session) -> Any:
    if act in ("search", "list"):
        flt = payload.get("Item") or payload.get("item") or payload
        q_bank = int(_num(flt.get("bankid"), 0))
        q_comp = int(_num(flt.get("companyid"), 0))
        q_loc = int(_num(flt.get("locationid"), 0))
        q_cno = str(flt.get("chequeno") or "").strip().lower()
        q_src = str(flt.get("sourcetype") or "").strip().upper()
        q_status_raw = flt.get("status")
        has_status = q_status_raw not in (None, "")
        q_status = int(_num(q_status_raw, 0)) if has_status else None
        ef = _parse_date(flt.get("entryfromdate"))
        et = _parse_date(flt.get("entrytodate"))
        cf = _parse_date(flt.get("fromdate"))
        ct = _parse_date(flt.get("todate"))

        recs = (
            db.query(QuantoRecord)
            .filter(QuantoRecord.service.ilike("BankchequetransactionService"))
            .order_by(QuantoRecord.id.desc())
            .all()
        )
        out: List[Dict[str, Any]] = []
        for rec in recs:
            row = _normalize_cheque_row(rec)
            if q_bank > 0 and row["bankid"] != q_bank:
                continue
            if q_comp > 0 and row["companyid"] != q_comp:
                continue
            if q_loc > 0 and row["locationid"] != q_loc:
                continue
            if q_cno and q_cno not in row["chequeno"].lower():
                continue
            if q_src and row["sourcetype"].upper() != q_src:
                continue
            if q_status is not None and row["status"] != q_status:
                continue
            cdt = _parse_date(row["chequedate"])
            edt = _parse_date(row["createdon"])
            if ef and (not edt or edt < ef):
                continue
            if et and (not edt or edt > et):
                continue
            if cf and (not cdt or cdt < cf):
                continue
            if ct and (not cdt or cdt > ct):
                continue
            out.append(row)
        return out

    if act == "save":
        item = payload.get("Item") or payload.get("item") or payload
        cno = str(item.get("chequeno") or "").strip()
        if not cno:
            raise HTTPException(status_code=400, detail="Please enter Cheque Number")
        amt = round(_num(item.get("amount"), 0), 2)
        if amt <= 0:
            raise HTTPException(status_code=400, detail="Please enter Amount")
        cdt = _parse_date(item.get("chequedate")) or date.today()

        entity = dict(item)
        entity["chequeno"] = cno
        entity["chequedate"] = _iso_date(cdt)
        entity["amount"] = amt
        entity["companyid"] = int(_num(entity.get("companyid"), 1)) or 1
        entity["locationid"] = int(_num(entity.get("locationid"), 1)) or 1
        entity["bankid"] = int(_num(entity.get("bankid"), 0))
        entity["sourcetype"] = str(entity.get("sourcetype") or "Direct")
        entity["status"] = int(_num(entity.get("status"), 0))
        if not entity.get("createdon"):
            entity["createdon"] = _iso_date(date.today())
        entity["modifiedon"] = _iso_date(date.today())
        entity["user_created"] = True

        rec_id = int(_num(entity.get("id"), 0))
        rec = None
        if rec_id > 0:
            rec = db.query(QuantoRecord).filter(
                QuantoRecord.id == rec_id,
                QuantoRecord.service.ilike("BankchequetransactionService"),
            ).first()
        if rec:
            rec.doc_no = cno
            rec.status = str(entity["status"])
            rec.payload_json = json.dumps(entity)
            rec.updated_at = datetime.now(timezone.utc)
        else:
            rec = QuantoRecord(
                service="BankchequetransactionService",
                doc_no=cno,
                status=str(entity["status"]),
                payload_json=json.dumps(entity),
            )
            db.add(rec)
        db.commit()
        db.refresh(rec)
        return _normalize_cheque_row(rec)

    if act == "update":
        item = payload.get("Item") or payload.get("item") or payload
        rec_id = int(_num(item.get("id"), 0))
        if rec_id <= 0:
            raise HTTPException(status_code=400, detail="Cheque record id required")
        rec = db.query(QuantoRecord).filter(
            QuantoRecord.id == rec_id,
            QuantoRecord.service.ilike("BankchequetransactionService"),
        ).first()
        if not rec:
            raise HTTPException(status_code=404, detail="Cheque record not found")
        d = json.loads(rec.payload_json or "{}")
        d["status"] = int(_num(item.get("status"), d.get("status", 0)))
        d["modifiedon"] = _iso_date(date.today())
        rec.status = str(d["status"])
        rec.payload_json = json.dumps(d)
        rec.updated_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(rec)
        return _normalize_cheque_row(rec)

    if act == "changestatus":
        item = payload.get("Item") or payload.get("item") or payload
        ids = [int(_num(x, 0)) for x in (item.get("ids") or []) if _num(x, 0) > 0]
        new_st = int(_num(item.get("status"), 2))
        if ids:
            recs = db.query(QuantoRecord).filter(
                QuantoRecord.id.in_(ids),
                QuantoRecord.service.ilike("BankchequetransactionService"),
            ).all()
            for r in recs:
                d = json.loads(r.payload_json or "{}")
                d["status"] = new_st
                r.status = str(new_st)
                r.payload_json = json.dumps(d)
                r.updated_at = datetime.now(timezone.utc)
            db.commit()
        return {"success": True}

    if act == "delete":
        item = payload.get("Item") or payload.get("item") or payload
        rec_id = int(_num(item.get("id") or payload.get("id"), 0))
        if rec_id > 0:
            db.query(QuantoRecord).filter(
                QuantoRecord.id == rec_id,
                QuantoRecord.service.ilike("BankchequetransactionService"),
            ).delete(synchronize_session=False)
            db.commit()
        return True

    if act in ("print", "chequesummarypdf", "chequepdf"):
        return {"success": True}

    return {"success": True}
