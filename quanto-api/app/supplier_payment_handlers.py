import json
from datetime import date, datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import HTTPException
from sqlalchemy.orm import Session

from .models import QuantoRecord, Supplier


CITY_NAME_TO_ID = {
    "madurai": 1,
    "kanchipuram": 2,
    "chennai": 3,
    "coimbatore": 4,
    "surat": 5,
    "varanasi": 6,
}

CITY_ID_TO_NAME = {v: k.title() for k, v in CITY_NAME_TO_ID.items()}


def _parse_date(val: Any) -> Optional[date]:
    if not val:
        return None
    s = str(val).strip()
    if not s:
        return None
    if "T" in s:
        s = s.split("T", 1)[0]
    for fmt in ("%Y-%m-%d", "%d-%m-%Y", "%d/%m/%Y"):
        try:
            return datetime.strptime(s, fmt).date()
        except ValueError:
            continue
    return None


def _iso_date(val: Any, fallback: Optional[date] = None) -> str:
    d = _parse_date(val) or fallback
    return d.strftime("%Y-%m-%d") if d else ""


def _num(val: Any, default: float = 0.0) -> float:
    try:
        if val in (None, ""):
            return default
        return float(val)
    except (TypeError, ValueError):
        return default


def _supplier_info(sup: Optional[Supplier]) -> Dict[str, Any]:
    if not sup:
        return {
            "supplierid": 0,
            "suppliername": "",
            "cityid": 1,
            "city": "Madurai",
            "isinterstatesale": False,
            "gstin": "",
            "paymentinfo": {
                "bankname": "HDFC Bank",
                "bankbranch": "Main Branch",
                "bankacname": "",
                "bankacno": "",
                "bankifsccode": "HDFC0000123",
            },
        }
    city_l = (sup.city or "").strip().lower()
    cid = CITY_NAME_TO_ID.get(city_l, 1)
    is_inter = bool(sup.gstin) and not str(sup.gstin).startswith("33")
    return {
        "supplierid": sup.id,
        "suppliername": sup.name,
        "cityid": cid,
        "city": sup.city or "",
        "isinterstatesale": is_inter,
        "gstin": sup.gstin or "",
        "suppliermailid": getattr(sup, "email", "") or "",
        "paymentinfo": {
            "bankname": "HDFC Bank",
            "bankbranch": f"{sup.city or 'Madurai'} Main",
            "bankacname": sup.name,
            "bankacno": f"502000{1000 + sup.id}",
            "bankifsccode": "HDFC0000123",
        },
    }


def _load_paid_and_planned_maps(db: Session) -> tuple[Dict[str, float], Dict[str, float]]:
    paid_map: Dict[str, float] = {}
    planned_map: Dict[str, float] = {}

    pay_recs = (
        db.query(QuantoRecord)
        .filter(QuantoRecord.service == "SupplierpaymentService")
        .order_by(QuantoRecord.id.asc())
        .all()
    )
    for pr in pay_recs:
        try:
            pd = json.loads(pr.payload_json or "{}")
        except Exception:
            continue
        for item in pd.get("Supplierpaymentinvoice") or []:
            inv_id = str(item.get("invoiceid") or item.get("lrinvoiceid") or "")
            inv_type = str(item.get("invoicetype") or ("Debit Note" if item.get("isdebitnote") or item.get("islrinvoicereturn") else "Invoice"))
            key = f"{inv_type}::{inv_id}"
            amt = abs(_num(item.get("paidamount"))) + abs(_num(item.get("discountamount"))) + abs(_num(item.get("tdsamount")))
            paid_map[key] = round(paid_map.get(key, 0.0) + amt, 2)

    plan_recs = (
        db.query(QuantoRecord)
        .filter(QuantoRecord.service == "SupplierpaymentPlanService")
        .all()
    )
    for rec in plan_recs:
        try:
            d = json.loads(rec.payload_json or "{}")
            inv_id = str(d.get("lrinvoiceid") or "")
            inv_type = str(d.get("invoicetype") or "Invoice")
            planned_map[f"{inv_type}::{inv_id}"] = _num(d.get("plannedpayment"))
        except Exception:
            continue

    return paid_map, planned_map


def _build_all_pending_rows(db: Session) -> List[Dict[str, Any]]:
    suppliers = {s.id: s for s in db.query(Supplier).all()}
    paid_map, planned_map = _load_paid_and_planned_maps(db)
    today = datetime.now(timezone.utc).date()
    rows: List[Dict[str, Any]] = []

    inv_recs = (
        db.query(QuantoRecord)
        .filter(QuantoRecord.service == "LrinvoiceService")
        .order_by(QuantoRecord.id.asc())
        .all()
    )
    for rec in inv_recs:
        try:
            d = json.loads(rec.payload_json or "{}")
        except Exception:
            continue
        sup_id = int(_num(d.get("suppliercompanyid") or d.get("supplierid"), 0))
        sup_obj = suppliers.get(sup_id)
        sup_meta = _supplier_info(sup_obj)
        inv_date_obj = _parse_date(d.get("invoicedate")) or _parse_date(d.get("entrydate")) or today
        entry_date_obj = _parse_date(d.get("entrydate")) or inv_date_obj
        due_days = int(_num(d.get("creditdays"), 30))
        due_date_obj = _parse_date(d.get("duedate")) or date.fromordinal(inv_date_obj.toordinal() + due_days)
        ndays = max(0, (today - inv_date_obj).days)
        inv_type = "Invoice"
        total_amt = round(_num(d.get("totalamount")), 2)
        if total_amt <= 0:
            continue
        key = f"{inv_type}::{rec.id}"
        already_paid = round(paid_map.get(key, 0.0), 2)
        balance_amt = round(total_amt - already_paid, 2)
        if balance_amt <= 0.005:
            continue
        planned_amt = round(min(planned_map.get(key, 0.0), balance_amt), 2)
        disc_amt = round(_num(d.get("discount") or d.get("discountamount")), 2)
        disc_pct = round((disc_amt / total_amt) * 100, 2) if disc_amt > 0 and total_amt > 0 else 0.0

        rows.append(
            {
                "lrinvoiceid": rec.id,
                "invoiceno": str(d.get("invoiceno") or rec.doc_no or f"INV-{rec.id}"),
                "invoicetype": inv_type,
                "isinvoice": True,
                "isjobwork": False,
                "isdebitnote": False,
                "iscreditnote": False,
                "invoicedate": inv_date_obj.strftime("%Y-%m-%d"),
                "entrydate": entry_date_obj.strftime("%Y-%m-%d"),
                "duedate": due_date_obj.strftime("%Y-%m-%d"),
                "lrentryno": str(d.get("lrentryno") or d.get("invoiceentryno") or ""),
                "slipno": str(d.get("slipno") or d.get("lrno") or ""),
                "pono": str(d.get("pono") or ""),
                "companyid": int(_num(d.get("companyid"), 1)) or 1,
                "locationid": int(_num(d.get("locationid"), 1)) or 1,
                "supplierid": sup_id,
                "suppliercompanyid": sup_id,
                "supplier": sup_meta["suppliername"] or str(d.get("suppliercompanyname") or d.get("suppliername") or ""),
                "cityid": int(_num(d.get("cityid"), sup_meta["cityid"])) or sup_meta["cityid"],
                "isinterstatesale": sup_meta["isinterstatesale"],
                "sectionid": int(_num(d.get("sectionid"), 1)) or 1,
                "agentid": int(_num(d.get("agentid"), 0)),
                "agentcommission": round(_num(d.get("agentcommission"), 0.0), 2),
                "agentcommissionvalue": 0.0,
                "invoicediscount": disc_amt,
                "invdiscountpercentage": disc_pct,
                "totalamount": total_amt,
                "grossamount": round(_num(d.get("baseamount") or d.get("grossamount") or total_amt), 2),
                "taxamount": round(_num(d.get("taxamount")), 2),
                "tdsamount": round(_num(d.get("tdsamount")), 2),
                "tdsledgerid": int(_num(d.get("tdsledgerid"), 0)),
                "paidamount": already_paid,
                "balanceamount": balance_amt,
                "ndays": ndays,
                "days": ndays,
                "soldpercent": round(_num(d.get("soldpercent"), 0.0), 2),
                "plannedpayment": planned_amt,
                "settlementamount": planned_amt,
                "fullvalue": planned_amt > 0,
                "warn": "",
                "intpay": 0,
                "intreceive": 0,
            }
        )

    ret_recs = (
        db.query(QuantoRecord)
        .filter(QuantoRecord.service == "LrinvoicereturnService")
        .order_by(QuantoRecord.id.asc())
        .all()
    )
    for rec in ret_recs:
        try:
            d = json.loads(rec.payload_json or "{}")
        except Exception:
            continue
        sup_id = int(_num(d.get("suppliercompanyid") or d.get("supplierid"), 0))
        sup_obj = suppliers.get(sup_id)
        sup_meta = _supplier_info(sup_obj)
        ret_date_obj = _parse_date(d.get("returndate")) or today
        ndays = max(0, (today - ret_date_obj).days)
        inv_type = "Debit Note"
        total_amt = round(_num(d.get("total") or d.get("amount")), 2)
        if total_amt <= 0:
            continue
        key = f"{inv_type}::{rec.id}"
        already_paid = round(paid_map.get(key, 0.0), 2)
        balance_amt = round(total_amt - already_paid, 2)
        if balance_amt <= 0.005:
            continue
        planned_amt = round(min(planned_map.get(key, 0.0), balance_amt), 2)

        rows.append(
            {
                "lrinvoiceid": rec.id,
                "invoiceno": str(d.get("returnno") or rec.doc_no or f"DN-{rec.id}"),
                "coreinvoiceno": str(d.get("invoiceno") or "") or None,
                "invoicetype": inv_type,
                "isinvoice": False,
                "isjobwork": False,
                "isdebitnote": True,
                "iscreditnote": False,
                "invoicedate": ret_date_obj.strftime("%Y-%m-%d"),
                "entrydate": ret_date_obj.strftime("%Y-%m-%d"),
                "duedate": ret_date_obj.strftime("%Y-%m-%d"),
                "lrentryno": str(d.get("lrentryno") or ""),
                "slipno": str(d.get("lrno") or ""),
                "pono": "",
                "companyid": int(_num(d.get("companyid"), 1)) or 1,
                "locationid": int(_num(d.get("locationid"), 1)) or 1,
                "supplierid": sup_id,
                "suppliercompanyid": sup_id,
                "supplier": sup_meta["suppliername"] or str(d.get("suppliername") or ""),
                "cityid": sup_meta["cityid"],
                "isinterstatesale": sup_meta["isinterstatesale"],
                "sectionid": 1,
                "agentid": int(_num(d.get("agentid"), 0)),
                "agentcommission": 0.0,
                "agentcommissionvalue": 0.0,
                "invoicediscount": round(_num(d.get("discount")), 2),
                "invdiscountpercentage": 0.0,
                "totalamount": total_amt,
                "grossamount": round(_num(d.get("amount") or total_amt), 2),
                "taxamount": round(_num(d.get("tax")), 2),
                "tdsamount": 0.0,
                "tdsledgerid": 0,
                "paidamount": already_paid,
                "balanceamount": balance_amt,
                "ndays": ndays,
                "days": ndays,
                "soldpercent": 0.0,
                "plannedpayment": planned_amt,
                "settlementamount": planned_amt,
                "fullvalue": planned_amt > 0,
                "warn": "",
                "intpay": 0,
                "intreceive": 0,
            }
        )

    return rows


def _filter_pending_rows(rows: List[Dict[str, Any]], flt: Dict[str, Any]) -> List[Dict[str, Any]]:
    cid = _num(flt.get("companyid"), 0)
    sup_cid = _num(flt.get("suppliercompanyid") or flt.get("supplierid"), 0)
    agent_id = _num(flt.get("agentid"), 0)
    city_id = int(_num(flt.get("cityid"), 0))
    section_id = _num(flt.get("sectionid"), 0)
    due_from = _parse_date(flt.get("duefromdate"))
    due_to = _parse_date(flt.get("duetodate"))
    ent_from = _parse_date(flt.get("entryfromdate"))
    ent_to = _parse_date(flt.get("entrytodate"))
    inv_from = _parse_date(flt.get("invfromdate"))
    inv_to = _parse_date(flt.get("invtodate"))
    due_dn = bool(flt.get("duedebitnotes"))

    out: List[Dict[str, Any]] = []
    for r in rows:
        if cid > 0 and _num(r.get("companyid"), 0) != cid:
            continue
        if sup_cid > 0 and _num(r.get("suppliercompanyid"), 0) != sup_cid:
            continue
        if agent_id > 0 and _num(r.get("agentid"), 0) != agent_id:
            continue
        if city_id > 0 and int(_num(r.get("cityid"), 0)) != city_id:
            continue
        elif city_id == -1 and r.get("isinterstatesale"):
            continue
        elif city_id == -2 and not r.get("isinterstatesale"):
            continue
        if section_id > 0 and _num(r.get("sectionid"), 0) != section_id:
            continue

        if (due_from or due_to) and (not r.get("isdebitnote") or due_dn):
            ddt = _parse_date(r.get("duedate"))
            if due_from and (not ddt or ddt < due_from):
                continue
            if due_to and (not ddt or ddt > due_to):
                continue
        if ent_from or ent_to:
            edt = _parse_date(r.get("entrydate"))
            if ent_from and (not edt or edt < ent_from):
                continue
            if ent_to and (not edt or edt > ent_to):
                continue
        if inv_from or inv_to:
            idt = _parse_date(r.get("invoicedate"))
            if inv_from and (not idt or idt < inv_from):
                continue
            if inv_to and (not idt or idt > inv_to):
                continue

        out.append(r)
    return out


def _build_planned_groups(db: Session) -> List[Dict[str, Any]]:
    all_pending = _build_all_pending_rows(db)
    groups: Dict[int, Dict[str, Any]] = {}
    by_sup_all: Dict[int, float] = {}
    by_sup_dn: Dict[int, float] = {}

    for r in all_pending:
        scid = int(_num(r.get("suppliercompanyid"), 0))
        bal = _num(r.get("balanceamount"))
        if r.get("isdebitnote"):
            by_sup_dn[scid] = round(by_sup_dn.get(scid, 0.0) + bal, 2)
        else:
            by_sup_all[scid] = round(by_sup_all.get(scid, 0.0) + bal, 2)

    for r in all_pending:
        plan_amt = _num(r.get("plannedpayment"))
        if plan_amt <= 0:
            continue
        scid = int(_num(r.get("suppliercompanyid"), 0))
        grp = groups.get(scid)
        if not grp:
            grp = {
                "id": scid,
                "supplierid": r.get("supplierid"),
                "suppliercompanyid": scid,
                "supplier": r.get("supplier"),
                "companyid": r.get("companyid"),
                "locationid": r.get("locationid"),
                "balance": by_sup_all.get(scid, 0.0),
                "amount": 0.0,
                "dn": by_sup_dn.get(scid, 0.0),
                "invoicelist": [],
            }
            groups[scid] = grp
        if r.get("isdebitnote"):
            grp["amount"] = round(grp["amount"] - plan_amt, 2)
        else:
            grp["amount"] = round(grp["amount"] + plan_amt, 2)
        grp["invoicelist"].append(r)

    return list(groups.values())


def _persist_supplier_payment(item: Dict[str, Any], db: Session, forced_supplier_id: Optional[int] = None) -> Dict[str, Any]:
    now_str = datetime.now(timezone.utc).strftime("%d-%m-%Y %H:%M")
    sup_cid = int(forced_supplier_id or _num(item.get("suppliercompanyid") or item.get("supplierid"), 0))
    sup_id = int(_num(item.get("supplierid") or sup_cid, sup_cid))
    comp_id = int(_num(item.get("companyid"), 1)) or 1
    loc_id = int(_num(item.get("locationid"), 1)) or 1
    invs = list(item.get("Supplierpaymentinvoice") or [])
    if not invs and _num(item.get("paidamount")) <= 0:
        raise HTTPException(status_code=400, detail="Please add invoices or enter Paid Amount")

    inv_total = round(sum(_num(x.get("paidamount")) for x in invs if x.get("isinvoice") or x.get("isjobwork") or x.get("iscreditnote")), 2)
    dn_total = round(sum(abs(_num(x.get("paidamount"))) for x in invs if x.get("isdebitnote") or x.get("islrinvoicereturn")), 2)
    tot_disc = round(sum(_num(x.get("discountamount")) for x in invs), 2)
    tds_amt = round(_num(item.get("tdsamount")), 2)
    paid_amt = round(_num(item.get("paidamount")), 2)
    if paid_amt <= 0 and invs:
        paid_amt = round(inv_total - dn_total - tot_disc - tds_amt, 2)

    rec_id = int(_num(item.get("id"), 0))
    existing_rec = (
        db.query(QuantoRecord)
        .filter(QuantoRecord.id == rec_id, QuantoRecord.service == "SupplierpaymentService")
        .first()
        if rec_id > 0
        else None
    )
    if existing_rec:
        receipt_no = str(item.get("receiptno") or existing_rec.doc_no)
    else:
        existing_count = db.query(QuantoRecord).filter(QuantoRecord.service == "SupplierpaymentService").count()
        receipt_no = str(item.get("receiptno") or f"SP-2627-{existing_count + 1:04d}")

    inv_nos = ", ".join(str(x.get("invoiceno") or "") for x in invs if x.get("invoiceno"))
    pay_date = _iso_date(item.get("paymentdate"), datetime.now(timezone.utc).date())
    chq_date = _iso_date(item.get("chequedate"), _parse_date(pay_date))

    saved_obj = dict(item)
    saved_obj.update(
        {
            "supplierid": sup_id,
            "suppliercompanyid": sup_cid,
            "companyid": comp_id,
            "locationid": loc_id,
            "receiptno": receipt_no,
            "paymentdate": pay_date,
            "chequedate": chq_date,
            "instrumentdate": chq_date,
            "paymentmode": int(_num(item.get("paymentmode"), 0)),
            "bankid": int(_num(item.get("bankid"), 0)),
            "referencedetail": str(item.get("referencedetail") or ""),
            "remarks": str(item.get("remarks") or ""),
            "invoicenos": inv_nos,
            "invoicetotal": inv_total,
            "debitnotetotal": dn_total,
            "totaldiscount": tot_disc,
            "tdsamount": tds_amt,
            "paidamount": paid_amt,
            "Supplierpaymentinvoice": invs,
            "bankcheques": list(item.get("bankcheques") or []),
            "createduser": item.get("createduser") or "SVS Admin",
            "createdon": item.get("createdon") if existing_rec else now_str,
            "modifieduser": "SVS Admin",
            "modifiedon": now_str,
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
            service="SupplierpaymentService",
            doc_no=receipt_no,
            status="Paid",
            payload_json=json.dumps(saved_obj),
        )
        db.add(new_rec)
        db.commit()
        db.refresh(new_rec)
        out_id = new_rec.id

    # Clear paid invoices from planned payment storage
    paid_keys = {f"{x.get('invoicetype') or 'Invoice'}::{x.get('invoiceid') or x.get('lrinvoiceid')}" for x in invs}
    if paid_keys:
        plan_rows = db.query(QuantoRecord).filter(QuantoRecord.service == "SupplierpaymentPlanService").all()
        for pr in plan_rows:
            if pr.doc_no in paid_keys:
                db.delete(pr)
        db.commit()

    saved_obj["id"] = out_id
    return saved_obj


def handle_supplier_payment_action(act: str, payload: Dict[str, Any], db: Session) -> Any:
    flt = payload.get("Item") or payload

    if act == "searchpendingpayment":
        rows = _build_all_pending_rows(db)
        return _filter_pending_rows(rows, flt)

    if act == "searchpendingpaymentdetail":
        inv_id = int(_num(flt.get("lrinvoiceid") or flt.get("invoiceid"), 0))
        rec = db.query(QuantoRecord).filter(QuantoRecord.id == inv_id).first()
        if not rec:
            return {"invoiceno": flt.get("invoiceno") or "", "items": []}
        try:
            d = json.loads(rec.payload_json or "{}")
        except Exception:
            d = {}
        return {
            "invoiceno": d.get("invoiceno") or rec.doc_no,
            "items": list(d.get("Lrinvoiceitems") or d.get("Lrinvoicereturnitems") or []),
            "totalamount": _num(d.get("totalamount") or d.get("total")),
        }

    if act == "searchplannedpayment":
        return _build_planned_groups(db)

    if act == "setplannedpayment":
        pending_list = list(flt.get("pendinginvoices") or [])
        for row in pending_list:
            inv_id = int(_num(row.get("lrinvoiceid") or row.get("invoiceid"), 0))
            inv_type = str(row.get("invoicetype") or "Invoice")
            if inv_id <= 0:
                continue
            key = f"{inv_type}::{inv_id}"
            plan_val = round(_num(row.get("plannedpayment")), 2)
            existing = (
                db.query(QuantoRecord)
                .filter(QuantoRecord.service == "SupplierpaymentPlanService", QuantoRecord.doc_no == key)
                .first()
            )
            if plan_val > 0:
                p_payload = {
                    "lrinvoiceid": inv_id,
                    "invoicetype": inv_type,
                    "suppliercompanyid": int(_num(row.get("suppliercompanyid"), 0)),
                    "supplierid": int(_num(row.get("supplierid"), 0)),
                    "plannedpayment": plan_val,
                }
                if existing:
                    existing.payload_json = json.dumps(p_payload)
                    existing.updated_at = datetime.now(timezone.utc)
                else:
                    db.add(
                        QuantoRecord(
                            service="SupplierpaymentPlanService",
                            doc_no=key,
                            status="Planned",
                            payload_json=json.dumps(p_payload),
                        )
                    )
            elif existing:
                db.delete(existing)
        db.commit()
        return _build_planned_groups(db)

    if act == "save":
        return _persist_supplier_payment(flt, db)

    if act == "saveall":
        invs = list(flt.get("Supplierpaymentinvoice") or [])
        if not invs:
            raise HTTPException(status_code=400, detail="No selected invoices to save")
        grouped: Dict[int, List[Dict[str, Any]]] = {}
        for x in invs:
            sid = int(_num(x.get("supplierid") or x.get("suppliercompanyid"), 0))
            grouped.setdefault(sid, []).append(x)
        saved_items = []
        for sid, grp_invs in grouped.items():
            sub_item = dict(flt)
            sub_item["id"] = 0
            sub_item["supplierid"] = sid
            sub_item["suppliercompanyid"] = sid
            sub_item["Supplierpaymentinvoice"] = grp_invs
            sub_item["paidamount"] = round(sum(_num(x.get("paidamount")) for x in grp_invs), 2)
            saved_items.append(_persist_supplier_payment(sub_item, db, forced_supplier_id=sid))
        return {"success": True, "count": len(saved_items), "Items": saved_items}

    if act == "search":
        q_id = int(_num(flt.get("id"), 0))
        mode = int(_num(flt.get("searchmode"), 0))
        q_comp = int(_num(flt.get("companyid"), 0))
        q_sup = int(_num(flt.get("supplierid"), 0))
        q_agent = int(_num(flt.get("agentid"), 0))
        q_city = int(_num(flt.get("cityid"), 0))
        q_ref = str(flt.get("referencedetail") or "").strip().lower()
        q_rcp = str(flt.get("receiptno") or "").strip().lower()
        q_inv = str(flt.get("invno") or "").strip().lower()
        p_from = _parse_date(flt.get("fromdate"))
        p_to = _parse_date(flt.get("todate"))
        i_from = _parse_date(flt.get("invfromdate"))
        i_to = _parse_date(flt.get("invtodate"))

        suppliers = {s.id: s for s in db.query(Supplier).all()}
        recs = (
            db.query(QuantoRecord)
            .filter(QuantoRecord.service == "SupplierpaymentService")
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
                if r.id != q_id:
                    continue
                matched.append(d)
                continue

            sup_id = int(_num(d.get("supplierid") or d.get("suppliercompanyid"), 0))
            sup_meta = _supplier_info(suppliers.get(sup_id))
            d.setdefault("suppliername", sup_meta["suppliername"])
            d.setdefault("cityid", sup_meta["cityid"])
            d.setdefault("isinterstatesale", sup_meta["isinterstatesale"])
            d.setdefault("suppliermailid", sup_meta["suppliermailid"])
            d.setdefault("paymentinfo", sup_meta["paymentinfo"])

            if q_comp > 0 and int(_num(d.get("companyid"), 0)) != q_comp:
                continue
            if q_sup > 0 and sup_id != q_sup:
                continue
            if q_agent > 0 and int(_num(d.get("agentid"), 0)) != q_agent:
                continue
            if q_city > 0 and int(_num(d.get("cityid"), 0)) != q_city:
                continue
            if q_ref and q_ref not in str(d.get("referencedetail") or "").lower():
                continue
            if q_rcp and q_rcp not in str(d.get("receiptno") or "").lower():
                continue
            if q_inv and q_inv not in str(d.get("invoicenos") or "").lower():
                continue
            pdt = _parse_date(d.get("paymentdate"))
            if p_from and (not pdt or pdt < p_from):
                continue
            if p_to and (not pdt or pdt > p_to):
                continue
            if i_from or i_to:
                inv_dates = [_parse_date(li.get("invoicedate")) for li in (d.get("Supplierpaymentinvoice") or [])]
                if not any(idt and (not i_from or idt >= i_from) and (not i_to or idt <= i_to) for idt in inv_dates):
                    continue
            matched.append(d)

        if q_id > 0 or mode == 0:
            return matched

        if mode == 1:
            # Supplier Payment Summary
            summary: Dict[int, Dict[str, Any]] = {}
            for row in matched:
                sid = int(_num(row.get("supplierid"), 0))
                if sid not in summary:
                    summary[sid] = {
                        "id": sid,
                        "supplierid": sid,
                        "suppliername": row.get("suppliername") or "",
                        "paymentinfo": row.get("paymentinfo"),
                        "paidamount": 0.0,
                    }
                summary[sid]["paidamount"] = round(summary[sid]["paidamount"] + _num(row.get("paidamount")), 2)
            return list(summary.values())

        if mode == 2:
            # Agent Commission rows
            comm_rows: List[Dict[str, Any]] = []
            for row in matched:
                for li in row.get("Supplierpaymentinvoice") or []:
                    comm_val = _num(li.get("agentcommissionvalue"))
                    if comm_val <= 0 and int(_num(li.get("agentid"), 0)) <= 0:
                        continue
                    comm_rows.append(
                        {
                            "id": f"{row['id']}-{li.get('invoiceid')}",
                            "agentname": row.get("agentname") or "Direct Loom",
                            "suppliername": row.get("suppliername") or li.get("supplier") or "",
                            "receiptno": row.get("receiptno") or "",
                            "invoiceno": li.get("invoiceno") or "",
                            "paymentdate": row.get("paymentdate") or "",
                            "paidamount": _num(li.get("paidamount")),
                            "discountamount": _num(li.get("discountamount")),
                            "agentcommissionvalue": comm_val,
                        }
                    )
            return comm_rows

        if mode == 3:
            # Agent Commission Summary
            csum: Dict[tuple[str, str], Dict[str, Any]] = {}
            for row in matched:
                for li in row.get("Supplierpaymentinvoice") or []:
                    comm_val = _num(li.get("agentcommissionvalue"))
                    if comm_val <= 0 and int(_num(li.get("agentid"), 0)) <= 0:
                        continue
                    key = (str(row.get("agentname") or "Direct Loom"), str(row.get("suppliername") or ""))
                    if key not in csum:
                        csum[key] = {
                            "agentname": key[0],
                            "suppliername": key[1],
                            "agentcommissionvalue": 0.0,
                        }
                    csum[key]["agentcommissionvalue"] = round(csum[key]["agentcommissionvalue"] + comm_val, 2)
            return list(csum.values())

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
                QuantoRecord.service == "SupplierpaymentService",
            ).delete(synchronize_session=False)
            db.commit()
        return {"success": True, "deleted": id_ints}

    return {"success": True, "action": act, "data": []}
