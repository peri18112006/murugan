import json
from datetime import date, datetime, timezone
from typing import Any, Dict, List

from fastapi import HTTPException
from sqlalchemy.orm import Session

from .gst_validation import validate_gstin_or_raise
from .models import Customer, Invoice, PurchaseOrder, QuantoRecord, Supplier
from .supplier_payment_handlers import _iso_date, _num, _parse_date


# Default chart of accounts used alongside user-created LedgerService rows in SQLite
DEFAULT_CHART_LEDGERS: List[Dict[str, Any]] = [
    {
        "id": 1,
        "typeid": 6,
        "name": "Cash in Hand",
        "displayname": "Cash in Hand",
        "billwise": False,
        "customerid": 0,
        "supplierid": 0,
        "gstno": "",
        "taxpercentage": 0,
        "taxmode": 0,
        "attributes": {"hasgst": False, "hastds": False},
    },
    {
        "id": 2,
        "typeid": 7,
        "name": "HDFC Bank Current A/c",
        "displayname": "HDFC Bank Current A/c",
        "billwise": False,
        "customerid": 0,
        "supplierid": 0,
        "gstno": "",
        "taxpercentage": 0,
        "taxmode": 0,
        "attributes": {"hasgst": False, "hastds": False},
    },
    {
        "id": 3,
        "typeid": 7,
        "name": "ICICI POS Settlement A/c",
        "displayname": "ICICI POS Settlement A/c",
        "billwise": False,
        "customerid": 0,
        "supplierid": 0,
        "gstno": "",
        "taxpercentage": 0,
        "taxmode": 0,
        "attributes": {"hasgst": False, "hastds": False},
    },
    {
        "id": 4,
        "typeid": 13,
        "name": "Petty Cash",
        "displayname": "Petty Cash",
        "billwise": False,
        "customerid": 0,
        "supplierid": 0,
        "gstno": "",
        "taxpercentage": 0,
        "taxmode": 0,
        "attributes": {"hasgst": False, "hastds": False},
    },
    {
        "id": 5,
        "typeid": 15,
        "name": "Silk Purchases A/c",
        "displayname": "Silk Purchases A/c",
        "billwise": False,
        "customerid": 0,
        "supplierid": 0,
        "gstno": "",
        "taxpercentage": 5,
        "taxmode": 0,
        "attributes": {"hasgst": True, "hastds": False, "ledgercgstid": 11, "ledgersgstid": 12, "ledgerigstid": 13},
    },
    {
        "id": 6,
        "typeid": 14,
        "name": "Counter Sales A/c",
        "displayname": "Counter Sales A/c",
        "billwise": False,
        "customerid": 0,
        "supplierid": 0,
        "gstno": "",
        "taxpercentage": 5,
        "taxmode": 0,
        "attributes": {"hasgst": True, "hastds": False, "ledgercgstid": 11, "ledgersgstid": 12, "ledgerigstid": 13},
    },
    {
        "id": 7,
        "typeid": 5,
        "name": "Direct Expense - Freight & Coolie",
        "displayname": "Direct Expense - Freight & Coolie",
        "billwise": False,
        "customerid": 0,
        "supplierid": 0,
        "gstno": "",
        "taxpercentage": 0,
        "taxmode": 0,
        "attributes": {"hasgst": False, "hastds": False},
    },
    {
        "id": 8,
        "typeid": 10,
        "name": "Showroom Electricity & Maintenance",
        "displayname": "Showroom Electricity & Maintenance",
        "billwise": False,
        "customerid": 0,
        "supplierid": 0,
        "gstno": "",
        "taxpercentage": 0,
        "taxmode": 0,
        "attributes": {"hasgst": False, "hastds": False},
    },
    {
        "id": 9,
        "typeid": 4,
        "name": "Direct Income - Tailoring & Alterations",
        "displayname": "Direct Income - Tailoring & Alterations",
        "billwise": False,
        "customerid": 0,
        "supplierid": 0,
        "gstno": "",
        "taxpercentage": 0,
        "taxmode": 0,
        "attributes": {"hasgst": False, "hastds": False},
    },
    {
        "id": 10,
        "typeid": 9,
        "name": "Indirect Income - Misc Receipts",
        "displayname": "Indirect Income - Misc Receipts",
        "billwise": False,
        "customerid": 0,
        "supplierid": 0,
        "gstno": "",
        "taxpercentage": 0,
        "taxmode": 0,
        "attributes": {"hasgst": False, "hastds": False},
    },
    {
        "id": 11,
        "typeid": 16,
        "name": "CGST 2.5%",
        "displayname": "CGST 2.5%",
        "billwise": False,
        "customerid": 0,
        "supplierid": 0,
        "gstno": "",
        "taxpercentage": 2.5,
        "taxmode": 5,
        "attributes": {"hasgst": True, "hastds": False},
    },
    {
        "id": 12,
        "typeid": 16,
        "name": "SGST 2.5%",
        "displayname": "SGST 2.5%",
        "billwise": False,
        "customerid": 0,
        "supplierid": 0,
        "gstno": "",
        "taxpercentage": 2.5,
        "taxmode": 4,
        "attributes": {"hasgst": True, "hastds": False},
    },
    {
        "id": 13,
        "typeid": 16,
        "name": "IGST 5%",
        "displayname": "IGST 5%",
        "billwise": False,
        "customerid": 0,
        "supplierid": 0,
        "gstno": "",
        "taxpercentage": 5,
        "taxmode": 3,
        "attributes": {"hasgst": True, "hastds": False},
    },
    {
        "id": 14,
        "typeid": 16,
        "name": "194C Contractor TDS (1%)",
        "displayname": "194C Contractor TDS (1%)",
        "billwise": False,
        "customerid": 0,
        "supplierid": 0,
        "gstno": "",
        "taxpercentage": 1,
        "taxmode": 6,
        "attributes": {"hasgst": False, "hastds": True},
    },
    {
        "id": 15,
        "typeid": 1,
        "name": "Proprietor Capital Account",
        "displayname": "Proprietor Capital Account",
        "billwise": False,
        "customerid": 0,
        "supplierid": 0,
        "gstno": "",
        "taxpercentage": 0,
        "taxmode": 0,
        "attributes": {"hasgst": False, "hastds": False},
    },
    {
        "id": 16,
        "typeid": 30,
        "name": "Round Off",
        "displayname": "Round Off",
        "billwise": False,
        "customerid": 0,
        "supplierid": 0,
        "gstno": "",
        "taxpercentage": 0,
        "taxmode": 0,
        "attributes": {"hasgst": False, "hastds": False},
    },
    {
        "id": 17,
        "typeid": 17,
        "name": "Tea & Refreshments",
        "displayname": "Tea & Refreshments",
        "billwise": False,
        "customerid": 0,
        "supplierid": 0,
        "gstno": "",
        "taxpercentage": 0,
        "taxmode": 0,
        "tagid": 21,
        "attributes": {"hasgst": False, "hastds": False},
    },
    {
        "id": 18,
        "typeid": 17,
        "name": "Auto & Local Conveyance",
        "displayname": "Auto & Local Conveyance",
        "billwise": False,
        "customerid": 0,
        "supplierid": 0,
        "gstno": "",
        "taxpercentage": 0,
        "taxmode": 0,
        "tagid": 21,
        "attributes": {"hasgst": False, "hastds": False},
    },
    {
        "id": 19,
        "typeid": 18,
        "name": "Stationery & Office Supplies",
        "displayname": "Stationery & Office Supplies",
        "billwise": False,
        "customerid": 0,
        "supplierid": 0,
        "gstno": "",
        "taxpercentage": 0,
        "taxmode": 0,
        "tagid": 21,
        "attributes": {"hasgst": False, "hastds": False},
    },
    {
        "id": 20,
        "typeid": 21,
        "name": "Scrap & Carton Sales",
        "displayname": "Scrap & Carton Sales",
        "billwise": False,
        "customerid": 0,
        "supplierid": 0,
        "gstno": "",
        "taxpercentage": 0,
        "taxmode": 0,
        "tagid": 12,
        "attributes": {"hasgst": False, "hastds": False},
    },
]

EMPLOYEE_NAMES = {
    1: "TEST",
    2: "BILL-1",
    3: "BILL-2",
    4: "CASH-1",
    5: "SHOW LEFT EMPLYEE",
}

DEFAULT_VOUCHER_TYPE_NAMES = {
    0: "Cash Voucher",
    1: "Payment",
    2: "Receipt",
    3: "Purchase",
    4: "Sales",
    5: "Credit Note",
    6: "Debit Note",
    7: "Contra Cr",
    8: "Journal Cr",
    9: "Cash Deposit",
    10: "Cash Widhrawal",
    11: "Main Cash to Petty Cash",
    12: "Petty Cash to Main Cash",
    13: "Cash Counter Expense",
    14: "Advance Payment",
    15: "Petty Cash Expense",
    16: "Journal Dr",
    17: "Contra Dr",
    18: "Advance Refund",
    33: "Purchase Order",
    99: "EOD Posting",
}


def _build_all_ledgers(db: Session) -> List[Dict[str, Any]]:
    ledgers: List[Dict[str, Any]] = [dict(x) for x in DEFAULT_CHART_LEDGERS]
    seen_names = {x["displayname"].strip().lower() for x in ledgers}

    # Include Sundry Creditors from Supplier table (typeid = 12)
    for sup in db.query(Supplier).order_by(Supplier.id.asc()).all():
        lname = (sup.name or f"Supplier {sup.id}").strip()
        if lname.lower() not in seen_names:
            seen_names.add(lname.lower())
            ledgers.append(
                {
                    "id": 1000 + int(sup.id),
                    "typeid": 12,
                    "name": lname,
                    "displayname": lname,
                    "billwise": True,
                    "supplierid": int(sup.id),
                    "customerid": 0,
                    "gstno": sup.gstin or "",
                    "taxpercentage": 0,
                    "taxmode": 0,
                    "attributes": {"hasgst": False, "hastds": False, "issupplier": True},
                }
            )

    # Include Sundry Debtors from Customer table (typeid = 11)
    for cust in db.query(Customer).order_by(Customer.id.asc()).all():
        lname = (cust.name or f"Customer {cust.id}").strip()
        if lname.lower() not in seen_names:
            seen_names.add(lname.lower())
            ledgers.append(
                {
                    "id": 2000 + int(cust.id),
                    "typeid": 11,
                    "name": lname,
                    "displayname": lname,
                    "billwise": True,
                    "supplierid": 0,
                    "customerid": int(cust.id),
                    "gstno": cust.gstin or "",
                    "taxpercentage": 0,
                    "taxmode": 0,
                    "attributes": {"hasgst": False, "hastds": False, "iscustomer": True},
                }
            )

    # Include user-created or DB LedgerService rows (skip bare duplicate Cash/HDFC seed placeholders)
    recs = (
        db.query(QuantoRecord)
        .filter(QuantoRecord.service.ilike("LedgerService"))
        .order_by(QuantoRecord.id.asc())
        .all()
    )
    for rec in recs:
        try:
            d = json.loads(rec.payload_json or "{}")
        except Exception:
            continue
        disp = str(d.get("displayname") or d.get("name") or "").strip()
        if not disp:
            continue
        if disp.lower() in seen_names and not d.get("user_created"):
            continue
        seen_names.add(disp.lower())
        type_id = int(_num(d.get("typeid"), 0))
        if type_id == 0:
            grp = str(d.get("groupname") or "").lower()
            if "bank" in grp:
                type_id = 7
            elif "cash" in grp:
                type_id = 6
            else:
                type_id = 10
        attrs = d.get("attributes") if isinstance(d.get("attributes"), dict) else {}
        ledgers.append(
            {
                "id": int(rec.id) + 5000 if int(rec.id) < 50 else int(rec.id),
                "db_id": int(rec.id),
                "typeid": type_id,
                "name": disp,
                "displayname": disp,
                "contactperson": d.get("contactperson") or "",
                "contactnumber": d.get("contactnumber") or "",
                "emailid": d.get("emailid") or "",
                "gstno": d.get("gstno") or "",
                "hsncode": d.get("hsncode") or "",
                "billwise": bool(d.get("billwise")),
                "supplierid": int(_num(d.get("supplierid"), 0)),
                "customerid": int(_num(d.get("customerid"), 0)),
                "taxpercentage": _num(d.get("taxpercentage"), 0),
                "taxmode": int(_num(d.get("taxmode"), 0)),
                "attributes": attrs,
                "user_created": bool(d.get("user_created")),
            }
        )

    return ledgers


def handle_ledger_action(act: str, payload: Dict[str, Any], db: Session) -> Any:
    if act in ("search", "searchmaster", "list"):
        flt = payload.get("Item") or payload.get("item") or payload
        q_type = int(_num(flt.get("typeid"), 0))
        q_name = str(flt.get("displayname") or flt.get("name") or "").strip().lower()
        all_rows = _build_all_ledgers(db)
        out = []
        for row in all_rows:
            if q_type > 0 and int(row.get("typeid") or 0) != q_type:
                continue
            if q_name and q_name not in str(row.get("displayname") or "").lower():
                continue
            out.append(row)
        return out

    if act == "save":
        item = payload.get("item") or payload.get("Item") or payload
        disp = str(item.get("displayname") or item.get("name") or "").strip()
        if not disp:
            raise HTTPException(status_code=400, detail="Please enter Ledger Name")
        type_id = int(_num(item.get("typeid"), 0))
        if type_id <= 0:
            raise HTTPException(status_code=400, detail="Please select Ledger Type")

        entity = dict(item)
        raw_gst = entity.get("gstno") or entity.get("tinanddate") or ""
        if str(raw_gst).strip():
            entity["gstno"] = validate_gstin_or_raise(raw_gst, db, required=False)
        entity["displayname"] = disp
        entity["name"] = disp
        entity["typeid"] = type_id
        entity["user_created"] = True
        if not isinstance(entity.get("attributes"), dict):
            entity["attributes"] = {}

        rec_id = int(_num(entity.get("db_id") or entity.get("id"), 0))
        rec = None
        if rec_id > 0:
            rec = db.query(QuantoRecord).filter(
                QuantoRecord.id == rec_id,
                QuantoRecord.service.ilike("LedgerService"),
            ).first()
        if rec:
            try:
                old_entity = json.loads(rec.payload_json or "{}")
                entity = {**old_entity, **entity}
            except Exception:
                pass
            rec.doc_no = disp
            rec.payload_json = json.dumps(entity)
            rec.updated_at = datetime.now(timezone.utc)
        else:
            rec = QuantoRecord(
                service="LedgerService",
                doc_no=f"LDG-{int(datetime.now(timezone.utc).timestamp()) % 100000}",
                status="Active",
                payload_json=json.dumps(entity),
            )
            db.add(rec)
        db.commit()
        db.refresh(rec)
        saved_id = int(rec.id) + 5000 if int(rec.id) < 50 else int(rec.id)
        entity["id"] = saved_id
        entity["db_id"] = int(rec.id)
        return entity

    if act == "delete":
        item = payload.get("Item") or payload.get("item") or payload
        rec_id = int(_num(item.get("db_id") or item.get("id"), 0))
        if rec_id > 5000:
            rec_id -= 5000
        if rec_id > 0:
            db.query(QuantoRecord).filter(
                QuantoRecord.id == rec_id,
                QuantoRecord.service.ilike("LedgerService"),
            ).delete(synchronize_session=False)
            db.commit()
        return True

    return {"success": True}


def _normalize_voucher_record(rec: QuantoRecord, ledger_by_id: Dict[int, Dict[str, Any]]) -> Dict[str, Any]:
    try:
        d = json.loads(rec.payload_json or "{}")
    except Exception:
        d = {}
    vdate = _parse_date(d.get("voucherdate")) or (rec.created_at.date() if rec.created_at else date.today())
    vdate_iso = _iso_date(vdate)
    vt = int(_num(d.get("vouchertype"), _num(d.get("vouchertypeid"), 1)))
    if vt < 0:
        vt = abs(vt)
    vtid = int(_num(d.get("vouchertypeid"), -vt if vt > 0 else 0))
    adj_id = int(_num(d.get("adjustmentledgerid"), 0))
    adj_ledger = ledger_by_id.get(adj_id)
    adj_name = (adj_ledger or {}).get("displayname") or d.get("ledger") or d.get("ledgername") or ""
    emp_id = int(_num(d.get("employeeid"), 1))
    emp_name = d.get("cemp") or EMPLOYEE_NAMES.get(emp_id, "Admin")
    c_on = d.get("createdon") or (rec.created_at.strftime("%Y-%m-%d") if rec.created_at else vdate_iso)
    m_on = d.get("modifiedon") or (rec.updated_at.strftime("%Y-%m-%d") if rec.updated_at else c_on)

    adj_credit = bool(d.get("adjustmentcredit"))
    if "adjustmentcredit" not in d:
        adj_credit = vt in (1, 3, 5, 7, 8, 9, 10, 11, 12, 13, 14, 15, 18, 33, 0)

    items = d.get("voucheritems") if isinstance(d.get("voucheritems"), list) else []
    amt = round(_num(d.get("amount"), 0), 2)

    return {
        **d,
        "id": int(rec.id),
        "voucherno": str(d.get("voucherno") or rec.doc_no or f"VCH-{rec.id}"),
        "vouchertype": vt,
        "vouchertypeid": vtid,
        "vouchertypename": d.get("vouchertypename") or DEFAULT_VOUCHER_TYPE_NAMES.get(vt, "Voucher"),
        "voucherdate": vdate_iso,
        "companyid": int(_num(d.get("companyid"), 1)),
        "locationid": int(_num(d.get("locationid"), 1)),
        "employeeid": emp_id,
        "adjustmentledgerid": adj_id,
        "adjustmentcredit": adj_credit,
        "crdr": 1 if adj_credit else 2,
        "ledger": adj_name,
        "ledgername": adj_name,
        "amount": amt,
        "narration": str(d.get("narration") or ""),
        "purchasetypeid": int(_num(d.get("purchasetypeid"), 0)),
        "voucheritems": items,
        "attributes": d.get("attributes") if isinstance(d.get("attributes"), dict) else {"dgst": False, "dtds": False},
        "createdon": c_on,
        "modifiedon": m_on,
        "cemp": emp_name,
        "memp": d.get("memp") or emp_name,
    }


def handle_voucher_action(act: str, payload: Dict[str, Any], db: Session) -> Any:
    all_ledgers = _build_all_ledgers(db)
    ledger_by_id = {int(x["id"]): x for x in all_ledgers}

    if act in ("search", "list"):
        flt = payload.get("Item") or payload.get("item") or payload
        q_id = int(_num(flt.get("id"), 0))
        if q_id > 0:
            rec = db.query(QuantoRecord).filter(
                QuantoRecord.id == q_id,
                QuantoRecord.service.ilike("VoucherService"),
            ).first()
            if not rec:
                return []
            return [_normalize_voucher_record(rec, ledger_by_id)]

        q_comp = int(_num(flt.get("companyid"), 0))
        q_loc = int(_num(flt.get("locationid"), 0))
        q_vno = str(flt.get("voucherno") or "").strip().lower()
        q_vtid_raw = flt.get("vouchertypeid")
        q_vt_raw = flt.get("vouchertype")
        has_vt_filter = q_vtid_raw not in (None, "") or (q_vt_raw not in (None, "", 0, "0"))
        q_vt = abs(int(_num(q_vt_raw, _num(q_vtid_raw, 0)))) if has_vt_filter else None

        q_filter_type = int(_num(flt.get("filtertype"), 0))
        q_filter_ledger = int(_num(flt.get("filterledgerid"), 0))
        q_amt_from = _num(flt.get("amountfrom"), -1) if flt.get("amountfrom") not in (None, "") else None
        q_amt_to = _num(flt.get("amountto"), -1) if flt.get("amountto") not in (None, "") else None
        d_from = _parse_date(flt.get("fromdate"))
        d_to = _parse_date(flt.get("todate"))

        recs = (
            db.query(QuantoRecord)
            .filter(QuantoRecord.service.ilike("VoucherService"))
            .order_by(QuantoRecord.id.desc())
            .all()
        )
        results: List[Dict[str, Any]] = []
        for rec in recs:
            row = _normalize_voucher_record(rec, ledger_by_id)
            if q_comp > 0 and row["companyid"] != q_comp:
                continue
            if q_loc > 0 and row["locationid"] != q_loc:
                continue
            if q_vno and q_vno not in row["voucherno"].lower():
                continue
            if q_vt is not None and row["vouchertype"] != q_vt:
                continue
            r_dt = _parse_date(row["voucherdate"])
            if d_from and (not r_dt or r_dt < d_from):
                continue
            if d_to and (not r_dt or r_dt > d_to):
                continue
            if q_filter_type == 9:
                if q_filter_ledger > 0:
                    item_lids = {int(_num(it.get("ledgerid"), 0)) for it in row.get("voucheritems") or []}
                    if row["adjustmentledgerid"] != q_filter_ledger and q_filter_ledger not in item_lids:
                        continue
                if q_amt_from is not None and row["amount"] < q_amt_from:
                    continue
                if q_amt_to is not None and row["amount"] > q_amt_to:
                    continue
            results.append(row)
        return results

    if act == "save":
        item = payload.get("item") or payload.get("Item") or payload
        vdate = _parse_date(item.get("voucherdate"))
        if not vdate:
            raise HTTPException(status_code=400, detail="Please enter the voucher date")
        emp_id = int(_num(item.get("employeeid"), 0))
        if emp_id <= 0:
            raise HTTPException(status_code=400, detail="Please select relevant employee")
        comp_id = int(_num(item.get("companyid"), 0))
        if comp_id <= 0:
            raise HTTPException(status_code=400, detail="Please select relevant company")
        loc_id = int(_num(item.get("locationid"), 0))
        if loc_id <= 0:
            raise HTTPException(status_code=400, detail="Please select location")
        if item.get("vouchertype") in (None, ""):
            raise HTTPException(status_code=400, detail="Please select voucher type")
        adj_id = int(_num(item.get("adjustmentledgerid"), 0))
        if adj_id <= 0:
            raise HTTPException(status_code=400, detail="Please select party name")
        amt = round(_num(item.get("amount"), 0), 2)
        if amt <= 0:
            raise HTTPException(status_code=400, detail="Please enter the amount")
        vitems = item.get("voucheritems") or []
        if not isinstance(vitems, list) or len(vitems) == 0:
            raise HTTPException(status_code=400, detail="Please add ledgers to voucher")

        entity = dict(item)
        entity["voucherdate"] = _iso_date(vdate)
        entity["employeeid"] = emp_id
        entity["companyid"] = comp_id
        entity["locationid"] = loc_id
        vt = abs(int(_num(entity.get("vouchertype"), 1)))
        entity["vouchertype"] = vt
        if entity.get("vouchertypeid") in (None, ""):
            entity["vouchertypeid"] = -vt if vt > 0 else 0
        entity["vouchertypename"] = DEFAULT_VOUCHER_TYPE_NAMES.get(vt, "Voucher")
        entity["adjustmentledgerid"] = adj_id
        adj_l = ledger_by_id.get(adj_id)
        entity["ledger"] = (adj_l or {}).get("displayname") or ""
        entity["ledgername"] = entity["ledger"]
        entity["amount"] = amt
        entity["cemp"] = EMPLOYEE_NAMES.get(emp_id, "Admin")
        entity["memp"] = EMPLOYEE_NAMES.get(emp_id, "Admin")
        entity["modifiedon"] = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        if not entity.get("createdon"):
            entity["createdon"] = entity["modifiedon"]
        entity["user_created"] = True

        rec_id = int(_num(entity.get("id"), 0))
        rec = None
        if rec_id > 0:
            rec = db.query(QuantoRecord).filter(
                QuantoRecord.id == rec_id,
                QuantoRecord.service.ilike("VoucherService"),
            ).first()

        if rec is None:
            existing_count = db.query(QuantoRecord).filter(QuantoRecord.service.ilike("VoucherService")).count()
            vno = str(entity.get("voucherno") or "").strip() or f"VCH-2627-{existing_count + 1:04d}"
            entity["voucherno"] = vno
            rec = QuantoRecord(
                service="VoucherService",
                doc_no=vno,
                status="Posted",
                payload_json=json.dumps(entity),
            )
            db.add(rec)
            db.commit()
            db.refresh(rec)
        else:
            vno = str(entity.get("voucherno") or rec.doc_no or f"VCH-2627-{rec.id:04d}")
            entity["voucherno"] = vno
            rec.doc_no = vno
            rec.status = "Posted"
            rec.payload_json = json.dumps(entity)
            rec.updated_at = datetime.now(timezone.utc)
            db.commit()
            db.refresh(rec)

        normalized = _normalize_voucher_record(rec, ledger_by_id)
        return normalized

    if act == "delete":
        item = payload.get("Item") or payload.get("item") or payload
        rec_id = int(_num(item.get("id") or payload.get("id"), 0))
        if rec_id > 0:
            db.query(QuantoRecord).filter(
                QuantoRecord.id == rec_id,
                QuantoRecord.service.ilike("VoucherService"),
            ).delete(synchronize_session=False)
            db.commit()
        return True

    if act == "ledgerbalance":
        flt = payload.get("item") or payload.get("Item") or payload
        q_lid = int(_num(flt.get("ledgerid"), 0))
        debit = 0.0
        credit = 0.0
        if q_lid > 0:
            recs = db.query(QuantoRecord).filter(QuantoRecord.service.ilike("VoucherService")).all()
            for r in recs:
                row = _normalize_voucher_record(r, ledger_by_id)
                if row["adjustmentledgerid"] == q_lid:
                    if row["adjustmentcredit"]:
                        credit += row["amount"]
                    else:
                        debit += row["amount"]
                for vi in row.get("voucheritems") or []:
                    if int(_num(vi.get("ledgerid"), 0)) == q_lid:
                        va = _num(vi.get("amount"), 0)
                        if vi.get("iscredit"):
                            credit += va
                        else:
                            debit += va
        return {"debit": round(debit, 2), "credit": round(credit, 2)}

    if act in ("payable", "receivable"):
        flt = payload.get("item") or payload.get("Item") or payload
        adj_id = int(_num(flt.get("adjustmentledgerid"), 0))
        adj_l = ledger_by_id.get(adj_id) or {}
        if act == "receivable":
            cust_id = int(_num(adj_l.get("customerid"), 0))
            invs = db.query(Invoice).filter(Invoice.customer_id == cust_id).all() if cust_id > 0 else []
            out = []
            for inv in invs:
                rem = round(_num(inv.total) - _num(inv.amount_paid), 2)
                if rem > 0:
                    out.append({
                        "id": inv.id,
                        "referencetype": "Sales",
                        "transactionon": inv.created_at.strftime("%Y-%m-%d") if inv.created_at else _iso_date(date.today()),
                        "referenceno": inv.bill_no,
                        "amount": round(_num(inv.total), 2),
                        "adjusted": round(_num(inv.amount_paid), 2),
                        "paid": 0,
                        "onadvance": False,
                    })
            return out
        sup_id = int(_num(adj_l.get("supplierid"), 0))
        pos = db.query(PurchaseOrder).filter(PurchaseOrder.supplier_id == sup_id).all() if sup_id > 0 else []
        return [
            {
                "id": p.id,
                "referencetype": "Purchase",
                "transactionon": p.created_at.strftime("%Y-%m-%d") if p.created_at else _iso_date(date.today()),
                "referenceno": p.po_no,
                "amount": round(_num(p.total_amount), 2),
                "adjusted": 0,
                "paid": 0,
                "onadvance": False,
            }
            for p in pos
            if _num(p.total_amount) > 0
        ]

    if act in ("print", "printpo", "generateeinvoice", "canceleinvoice"):
        return {"success": True, "items": []}

    if act == "searchpettycash":
        flt = payload.get("Item") or payload.get("item") or payload
        q_id = int(_num(flt.get("id"), 0))
        q_ledger = int(_num(flt.get("ledgerid"), 0))
        q_comp = int(_num(flt.get("companyid"), 1)) or 1
        q_loc = int(_num(flt.get("locationid"), 1)) or 1
        v_date = _parse_date(flt.get("voucherdate")) or date.today()
        v_iso = _iso_date(v_date)

        recs = (
            db.query(QuantoRecord)
            .filter(QuantoRecord.service.ilike("PettyCashService"))
            .order_by(QuantoRecord.id.desc())
            .all()
        )
        matched_rec = None
        opening_bal = 0.0
        for rec in recs:
            try:
                d = json.loads(rec.payload_json or "{}")
            except Exception:
                continue
            r_ledger = int(_num(d.get("adjustmentledgerid"), 0))
            if q_ledger > 0 and r_ledger != q_ledger:
                continue
            r_date = _parse_date(d.get("voucherdate"))
            if q_id > 0 and rec.id == q_id:
                matched_rec = (rec, d)
            elif r_date == v_date and int(_num(d.get("locationid"), 1)) == q_loc and matched_rec is None:
                matched_rec = (rec, d)
            elif r_date and r_date < v_date:
                for vi in d.get("voucheritems") or []:
                    amt = _num(vi.get("amount"), 0)
                    opening_bal += amt if vi.get("iscredit") else -amt

        if matched_rec:
            rec, d = matched_rec
            voucher_obj = {
                **d,
                "id": int(rec.id),
                "voucherdate": v_iso,
                "adjustmentledgerid": int(_num(d.get("adjustmentledgerid"), q_ledger)),
                "companyid": int(_num(d.get("companyid"), q_comp)),
                "locationid": int(_num(d.get("locationid"), q_loc)),
                "employeeid": int(_num(d.get("employeeid"), flt.get("employeeid") or 1)),
                "voucheritems": d.get("voucheritems") or [],
            }
        else:
            voucher_obj = {
                "id": 0,
                "adjustmentledgerid": q_ledger,
                "companyid": q_comp,
                "locationid": q_loc,
                "employeeid": int(_num(flt.get("employeeid"), 0)),
                "voucherdate": v_iso,
                "attributes": flt.get("attributes") or {},
                "voucheritems": [],
            }

        return {
            "voucher": voucher_obj,
            "opening": round(opening_bal, 2),
            "cashdeposit": 0,
            "cashwithdraw": 0,
            "cashincome": 0,
            "cashexpense": 0,
            "message": "",
        }

    if act == "savepettycash":
        item = payload.get("Item") or payload.get("item") or payload
        adj_id = int(_num(item.get("adjustmentledgerid"), 0))
        if adj_id <= 0:
            raise HTTPException(status_code=400, detail="Please select Cash Ledger")
        vdate = _parse_date(item.get("voucherdate")) or date.today()
        entity = dict(item)
        entity["voucherdate"] = _iso_date(vdate)
        entity["adjustmentledgerid"] = adj_id
        entity["companyid"] = int(_num(entity.get("companyid"), 1)) or 1
        entity["locationid"] = int(_num(entity.get("locationid"), 1)) or 1
        entity["employeeid"] = int(_num(entity.get("employeeid"), 1)) or 1
        entity["user_created"] = True

        rec_id = int(_num(entity.get("id"), 0))
        rec = None
        if rec_id > 0:
            rec = db.query(QuantoRecord).filter(
                QuantoRecord.id == rec_id,
                QuantoRecord.service.ilike("PettyCashService"),
            ).first()
        if rec:
            rec.payload_json = json.dumps(entity)
            rec.updated_at = datetime.now(timezone.utc)
        else:
            cnt = db.query(QuantoRecord).filter(QuantoRecord.service.ilike("PettyCashService")).count()
            rec = QuantoRecord(
                service="PettyCashService",
                doc_no=f"PC-{cnt + 1:04d}",
                status="Posted",
                payload_json=json.dumps(entity),
            )
            db.add(rec)
        db.commit()
        db.refresh(rec)
        entity["id"] = int(rec.id)
        return entity

    if act == "searchpettycashreport":
        flt = payload.get("Item") or payload.get("item") or payload
        q_ledger = int(_num(flt.get("ledgerid"), 0))
        q_type = str(flt.get("type") or "detail").lower()
        d_from = _parse_date(flt.get("fromdate"))
        d_to = _parse_date(flt.get("todate"))
        recs = (
            db.query(QuantoRecord)
            .filter(QuantoRecord.service.ilike("PettyCashService"))
            .order_by(QuantoRecord.id.asc())
            .all()
        )
        items_out: List[Dict[str, Any]] = []
        opening = 0.0
        cash_inc = 0.0
        cash_exp = 0.0
        for rec in recs:
            try:
                d = json.loads(rec.payload_json or "{}")
            except Exception:
                continue
            if q_ledger > 0 and int(_num(d.get("adjustmentledgerid"), 0)) != q_ledger:
                continue
            r_dt = _parse_date(d.get("voucherdate"))
            if d_from and r_dt and r_dt < d_from:
                for vi in d.get("voucheritems") or []:
                    amt = _num(vi.get("amount"), 0)
                    opening += amt if vi.get("iscredit") else -amt
                continue
            if d_to and r_dt and r_dt > d_to:
                continue
            for vi in d.get("voucheritems") or []:
                lid = int(_num(vi.get("ledgerid"), 0))
                l_name = (ledger_by_id.get(lid) or {}).get("displayname") or f"Ledger {lid}"
                amt = round(_num(vi.get("amount"), 0), 2)
                is_cr = bool(vi.get("iscredit"))
                if is_cr:
                    cash_inc += amt
                else:
                    cash_exp += amt
                items_out.append({
                    "date": d.get("voucherdate") or "",
                    "ledger": l_name,
                    "narr": (vi.get("attributes") or {}).get("narration") or "",
                    "debit": 0 if is_cr else amt,
                    "credit": amt if is_cr else 0,
                })
        if q_type == "summary":
            grp: Dict[str, Dict[str, Any]] = {}
            for row in items_out:
                key_l = row["ledger"]
                if key_l not in grp:
                    grp[key_l] = {"ledger": key_l, "debit": 0.0, "credit": 0.0}
                grp[key_l]["debit"] = round(grp[key_l]["debit"] + _num(row["debit"]), 2)
                grp[key_l]["credit"] = round(grp[key_l]["credit"] + _num(row["credit"]), 2)
            items_out = list(grp.values())
        return {
            "opening": round(opening, 2),
            "cashdeposit": 0,
            "cashwithdraw": 0,
            "cashincome": round(cash_inc, 2),
            "cashexpense": round(cash_exp, 2),
            "items": items_out,
        }

    if act == "searchdaybook":
        flt = payload.get("Item") or payload.get("item") or payload
        q_comp = int(_num(flt.get("companyid"), 0))
        q_loc = int(_num(flt.get("locationid"), 0))
        q_ledger = int(_num(flt.get("ledgerid"), 0))
        d_from = _parse_date(flt.get("fromdate")) or date.today()
        d_to = _parse_date(flt.get("todate")) or date.today()

        tx_entries: List[Dict[str, Any]] = []

        # 1. VoucherService & PettyCashService (user-saved vouchers & petty cash)
        vp_recs = (
            db.query(QuantoRecord)
            .filter(QuantoRecord.service.in_(["VoucherService", "PettyCashService"]))
            .order_by(QuantoRecord.id.asc())
            .all()
        )
        for rec in vp_recs:
            row = _normalize_voucher_record(rec, ledger_by_id)
            if not row.get("user_created"):
                continue
            if row["amount"] <= 0 and not (row.get("voucheritems") or []):
                continue
            adj_t = int(_num((ledger_by_id.get(row["adjustmentledgerid"]) or {}).get("typeid"), 0))
            item_types = {int(_num((ledger_by_id.get(int(_num(vi.get("ledgerid"), 0))) or {}).get("typeid"), 0)) for vi in row.get("voucheritems") or []}
            is_cash = adj_t in (6, 13) or rec.service.lower() == "pettycashservice"
            is_sales = row["vouchertype"] == 4 or 14 in item_types
            tx_entries.append({
                "sort_dt": _parse_date(row["voucherdate"]) or date.today(),
                "id": row["id"],
                "uid": f"V_{row['id']}",
                "companyid": row["companyid"],
                "locationid": row["locationid"],
                "vouchertype": -abs(row["vouchertype"]) if row["vouchertype"] > 0 else 0,
                "vouchertypename": row.get("vouchertypename") or "",
                "date": row["voucherdate"],
                "no": row["voucherno"],
                "ledger": row["ledger"],
                "amount": row["amount"],
                "crdr": "Cr" if row["adjustmentcredit"] else "Dr",
                "is_cash": is_cash,
                "is_sales": is_sales,
                "children": [
                    {
                        "id": row["id"],
                        "uid": f"V_{row['id']}",
                        "vouchertype": -abs(row["vouchertype"]),
                        "date": row["voucherdate"],
                        "no": row["voucherno"],
                        "ledger": (ledger_by_id.get(int(_num(vi.get("ledgerid"), 0))) or {}).get("displayname") or f"Ledger {vi.get('ledgerid')}",
                        "amount": round(_num(vi.get("amount"), 0), 2),
                        "crdr": "Cr" if vi.get("iscredit") else "Dr",
                    }
                    for vi in row.get("voucheritems") or []
                ],
            })

        # 2. POS / Counter Sales Bills (invoices table)
        cust_map = {int(c.id): c.name for c in db.query(Customer).all()}
        for inv in db.query(Invoice).order_by(Invoice.id.asc()).all():
            idt = inv.created_at.date() if inv.created_at else date.today()
            amt = round(_num(inv.total), 2)
            if amt <= 0:
                continue
            cname = cust_map.get(int(inv.customer_id or 0)) or "Counter Sales"
            pmode = str(inv.payment_mode or "").lower()
            tx_entries.append({
                "sort_dt": idt,
                "id": int(inv.id) + 10000,
                "uid": f"INV_{inv.id}",
                "companyid": 1,
                "locationid": 1,
                "vouchertype": -103,
                "vouchertypename": "Counter Sales",
                "date": _iso_date(idt),
                "no": inv.bill_no,
                "ledger": f"{cname} ({pmode.upper() or 'SALE'})",
                "amount": amt,
                "crdr": "Cr",
                "is_cash": pmode == "cash",
                "is_sales": True,
                "children": [],
            })

        # 3. Other user-saved accounting/warehouse financial records
        other_recs = (
            db.query(QuantoRecord)
            .filter(
                QuantoRecord.service.in_([
                    "SalesofferreturnService",
                    "SupplierpaymentService",
                    "TransportpaymentService",
                    "CustomerpaymentService",
                    "LrinvoiceService",
                ])
            )
            .order_by(QuantoRecord.id.asc())
            .all()
        )
        for rec in other_recs:
            try:
                d = json.loads(rec.payload_json or "{}")
            except Exception:
                continue
            svc_l = rec.service.lower()
            if svc_l == "lrinvoiceservice" and not d.get("user_created"):
                continue
            amt = round(_num(d.get("totalamount") or d.get("amount") or d.get("paidamount") or (d.get("paymentinfo") or {}).get("paidamount"), 0), 2)
            if amt <= 0:
                continue
            dt_val = _parse_date(d.get("returndate") or d.get("paymentdate") or d.get("entrydate") or d.get("invoicedate") or d.get("voucherdate")) or (rec.created_at.date() if rec.created_at else date.today())
            comp_id = int(_num(d.get("companyid"), 1)) or 1
            loc_id = int(_num(d.get("locationid") or d.get("retaillocationid"), 1)) or 1
            if svc_l == "salesofferreturnservice":
                vt, vname, no_str, l_disp, crdr, is_cash, is_sales = -104, "Counter Sales Return", str(d.get("entryno") or rec.doc_no), str(d.get("particulars") or "Sales Return"), "Dr", True, True
            elif svc_l == "supplierpaymentservice":
                vt, vname, no_str, l_disp, crdr, is_cash, is_sales = -108, "Supplier Payment", str(d.get("receiptno") or rec.doc_no), str(d.get("suppliername") or "Supplier Payment"), "Dr", False, False
            elif svc_l == "transportpaymentservice":
                vt, vname, no_str, l_disp, crdr, is_cash, is_sales = -1, "Payment", str(d.get("receiptno") or rec.doc_no), str(d.get("transportname") or "Transport Payment"), "Dr", False, False
            elif svc_l == "customerpaymentservice":
                vt, vname, no_str, l_disp, crdr, is_cash, is_sales = -107, "Credit Payment", str(d.get("receiptno") or rec.doc_no), str(d.get("customername") or "Customer Collection"), "Cr", False, True
            else:
                vt, vname, no_str, l_disp, crdr, is_cash, is_sales = -105, "Purchase Inventory", str(d.get("invoiceno") or d.get("invoiceentryno") or rec.doc_no), str(d.get("suppliername") or "Purchase"), "Dr", False, False

            tx_entries.append({
                "sort_dt": dt_val,
                "id": int(rec.id) + 20000,
                "uid": f"QR_{rec.id}",
                "companyid": comp_id,
                "locationid": loc_id,
                "vouchertype": vt,
                "vouchertypename": vname,
                "date": _iso_date(dt_val),
                "no": no_str,
                "ledger": l_disp,
                "amount": amt,
                "crdr": crdr,
                "is_cash": is_cash,
                "is_sales": is_sales,
                "children": [],
            })

        opening_net = 0.0
        in_range: List[Dict[str, Any]] = []
        for entry in sorted(tx_entries, key=lambda x: x["sort_dt"]):
            if q_comp > 0 and entry["companyid"] != q_comp:
                continue
            if q_loc > 0 and entry["locationid"] != q_loc:
                continue
            if q_ledger == 1 and not entry["is_cash"]:
                continue
            if q_ledger == 2 and not entry["is_sales"]:
                continue
            r_dt = entry["sort_dt"]
            signed = -entry["amount"] if entry["crdr"] == "Cr" else entry["amount"]
            if r_dt < d_from:
                opening_net += signed
                continue
            if r_dt > d_to:
                continue
            in_range.append(entry)

        out: List[Dict[str, Any]] = [
            {
                "id": -1,
                "uid": "OB",
                "isheader": True,
                "vouchertype": -1,
                "date": _iso_date(d_from),
                "no": "OB",
                "ledger": "Opening Balance",
                "amount": round(abs(opening_net), 2),
                "crdr": "Dr" if opening_net >= 0 else "Cr",
            }
        ]
        running_net = opening_net
        for row in in_range:
            signed = -row["amount"] if row["crdr"] == "Cr" else row["amount"]
            running_net += signed
            out.append({
                "id": row["id"],
                "uid": row["uid"],
                "isheader": True,
                "vouchertype": row["vouchertype"],
                "vouchertypename": row["vouchertypename"],
                "date": row["date"],
                "no": row["no"],
                "ledger": row["ledger"],
                "amount": row["amount"],
                "crdr": row["crdr"],
            })
            for ch in row["children"]:
                out.append({**ch, "isheader": False})

        out.append({
            "id": -2,
            "uid": "CB",
            "isheader": True,
            "amount": round(abs(running_net), 2),
            "crdr": "Dr" if running_net >= 0 else "Cr",
        })
        return out

    if act == "trialbalance":
        flt = payload.get("Item") or payload.get("item") or payload
        q_comp = int(_num(flt.get("companyid"), 0))
        q_loc = int(_num(flt.get("locationid"), 0))
        d_from = _parse_date(flt.get("fromdate")) or date(2000, 1, 1)
        d_to = _parse_date(flt.get("todate")) or date.today()

        group_meta: Dict[int, Dict[str, str]] = {
            1: {"name": "Capital Account", "coretype": "Liabilities"},
            2: {"name": "Fixed Assets", "coretype": "Assets"},
            3: {"name": "Loans (Liability)", "coretype": "Liabilities"},
            4: {"name": "Direct Incomes", "coretype": "Income"},
            5: {"name": "Direct Expenses", "coretype": "Expenses"},
            6: {"name": "Cash-in-Hand", "coretype": "Assets"},
            7: {"name": "Bank Accounts", "coretype": "Assets"},
            8: {"name": "Stock-in-Hand", "coretype": "Assets"},
            9: {"name": "Indirect Incomes", "coretype": "Income"},
            10: {"name": "Indirect Expenses", "coretype": "Expenses"},
            11: {"name": "Sundry Debtors", "coretype": "Assets"},
            12: {"name": "Sundry Creditors", "coretype": "Liabilities"},
            13: {"name": "Petty Cash", "coretype": "Assets"},
            14: {"name": "Sales Accounts", "coretype": "Income"},
            15: {"name": "Purchase Accounts", "coretype": "Expenses"},
            16: {"name": "Duties & Taxes", "coretype": "Liabilities"},
            17: {"name": "Petty Cash Direct Expenses", "coretype": "Expenses"},
            18: {"name": "Petty Cash Indirect Expenses", "coretype": "Expenses"},
            19: {"name": "Current Assets", "coretype": "Assets"},
            20: {"name": "Current Liabilities", "coretype": "Liabilities"},
            21: {"name": "Petty Cash Direct Incomes", "coretype": "Income"},
            22: {"name": "Petty Cash Indirect Incomes", "coretype": "Income"},
            30: {"name": "Rounding Off", "coretype": "Expenses"},
        }

        ledger_stats: Dict[int, Dict[str, Any]] = {}
        ledger_by_name_l = {
            str(l.get("displayname") or l.get("name") or "").strip().lower(): l
            for l in all_ledgers
        }

        def _ensure_ledger_stat(lid: int, fallback_name: str = "", fallback_type: int = 10) -> Dict[str, Any]:
            if lid in ledger_stats:
                return ledger_stats[lid]
            info = ledger_by_id.get(lid)
            t_id = int(_num((info or {}).get("typeid"), fallback_type)) or fallback_type
            g_info = group_meta.get(t_id, {"name": "Other Ledgers", "coretype": "Expenses"})
            ledger_stats[lid] = {
                "ledgerid": lid,
                "typeid": t_id,
                "displayname": (info or {}).get("displayname") or (info or {}).get("name") or fallback_name or f"Ledger {lid}",
                "parentgroup": g_info["name"],
                "coretype": g_info["coretype"],
                "open_dr": 0.0,
                "open_cr": 0.0,
                "debit": 0.0,
                "credit": 0.0,
            }
            return ledger_stats[lid]

        def _post_entry(dt_val: date, comp_id: int, loc_id: int, lid: int, amt: float, is_credit: bool, fallback_name: str = "", fallback_type: int = 10):
            if amt <= 0:
                return
            if q_comp > 0 and comp_id != q_comp:
                return
            if q_loc > 0 and loc_id != q_loc:
                return
            if dt_val > d_to:
                return
            st = _ensure_ledger_stat(lid, fallback_name, fallback_type)
            if dt_val < d_from:
                if is_credit:
                    st["open_cr"] += amt
                else:
                    st["open_dr"] += amt
            else:
                if is_credit:
                    st["credit"] += amt
                else:
                    st["debit"] += amt

        # Include explicit non-zero opening balances saved on LedgerService records
        for l_row in all_ledgers:
            ob = _num(l_row.get("openingbalance"), 0)
            if ob != 0:
                st = _ensure_ledger_stat(int(l_row["id"]), str(l_row.get("displayname") or ""), int(_num(l_row.get("typeid"), 10)))
                if ob > 0:
                    st["open_dr"] += ob
                else:
                    st["open_cr"] += abs(ob)

        # 1. VoucherService & PettyCashService (user_created)
        vp_recs = (
            db.query(QuantoRecord)
            .filter(QuantoRecord.service.in_(["VoucherService", "PettyCashService"]))
            .order_by(QuantoRecord.id.asc())
            .all()
        )
        for rec in vp_recs:
            row = _normalize_voucher_record(rec, ledger_by_id)
            if not row.get("user_created"):
                continue
            dt_v = _parse_date(row.get("voucherdate")) or date.today()
            adj_id = int(_num(row.get("adjustmentledgerid"), 1)) or 1
            adj_amt = round(_num(row.get("amount"), 0), 2)
            _post_entry(dt_v, row["companyid"], row["locationid"], adj_id, adj_amt, bool(row.get("adjustmentcredit")))
            for vi in row.get("voucheritems") or []:
                vi_lid = int(_num(vi.get("ledgerid"), 0))
                vi_amt = round(_num(vi.get("amount"), 0), 2)
                if vi_lid > 0 and vi_amt > 0:
                    _post_entry(dt_v, row["companyid"], row["locationid"], vi_lid, vi_amt, bool(vi.get("iscredit")))

        # 2. POS / Counter Sales Bills (invoices table -> double-entry balanced)
        cust_map = {int(c.id): c.name for c in db.query(Customer).all()}
        for inv in db.query(Invoice).order_by(Invoice.id.asc()).all():
            idt = inv.created_at.date() if inv.created_at else date.today()
            amt = round(_num(inv.total), 2)
            if amt <= 0:
                continue
            pmode = str(inv.payment_mode or "").lower()
            _post_entry(idt, 1, 1, 6, amt, True, "Counter Sales A/c", 14)
            if pmode == "cash":
                _post_entry(idt, 1, 1, 1, amt, False, "Cash in Hand", 6)
            elif pmode == "credit":
                cname = (cust_map.get(int(inv.customer_id or 0)) or "").strip().lower()
                debtor = ledger_by_name_l.get(cname) if cname else None
                d_lid = int(debtor["id"]) if debtor else 3
                _post_entry(idt, 1, 1, d_lid, amt, False, cname or "Sundry Debtor", 11)
            else:
                _post_entry(idt, 1, 1, 3, amt, False, "ICICI POS Settlement A/c", 7)

        # 3. Other user-saved accounting/warehouse financial records (double-entry balanced)
        other_recs = (
            db.query(QuantoRecord)
            .filter(
                QuantoRecord.service.in_([
                    "SalesofferreturnService",
                    "SupplierpaymentService",
                    "TransportpaymentService",
                    "CustomerpaymentService",
                    "LrinvoiceService",
                ])
            )
            .order_by(QuantoRecord.id.asc())
            .all()
        )
        for rec in other_recs:
            try:
                d = json.loads(rec.payload_json or "{}")
            except Exception:
                continue
            svc_l = rec.service.lower()
            if svc_l == "lrinvoiceservice" and not d.get("user_created"):
                continue
            amt = round(_num(d.get("totalamount") or d.get("amount") or d.get("paidamount") or (d.get("paymentinfo") or {}).get("paidamount"), 0), 2)
            if amt <= 0:
                continue
            dt_val = _parse_date(d.get("returndate") or d.get("paymentdate") or d.get("entrydate") or d.get("invoicedate") or d.get("voucherdate")) or (rec.created_at.date() if rec.created_at else date.today())
            comp_id = int(_num(d.get("companyid"), 1)) or 1
            loc_id = int(_num(d.get("locationid") or d.get("retaillocationid"), 1)) or 1

            if svc_l == "salesofferreturnservice":
                _post_entry(dt_val, comp_id, loc_id, 6, amt, False, "Counter Sales A/c", 14)
                _post_entry(dt_val, comp_id, loc_id, 1, amt, True, "Cash in Hand", 6)
            elif svc_l == "supplierpaymentservice":
                sname = str(d.get("suppliername") or "").strip().lower()
                s_ldg = ledger_by_name_l.get(sname)
                s_lid = int(s_ldg["id"]) if s_ldg else 5
                _post_entry(dt_val, comp_id, loc_id, s_lid, amt, False, str(d.get("suppliername") or "Supplier"), 12)
                _post_entry(dt_val, comp_id, loc_id, 2, amt, True, "HDFC Bank Current A/c", 7)
            elif svc_l == "transportpaymentservice":
                _post_entry(dt_val, comp_id, loc_id, 7, amt, False, "Direct Expense - Freight & Coolie", 5)
                _post_entry(dt_val, comp_id, loc_id, 2, amt, True, "HDFC Bank Current A/c", 7)
            elif svc_l == "customerpaymentservice":
                cname = str(d.get("customername") or "").strip().lower()
                c_ldg = ledger_by_name_l.get(cname)
                c_lid = int(c_ldg["id"]) if c_ldg else 3
                _post_entry(dt_val, comp_id, loc_id, 1, amt, False, "Cash in Hand", 6)
                _post_entry(dt_val, comp_id, loc_id, c_lid, amt, True, str(d.get("customername") or "Customer"), 11)
            else:
                sname = str(d.get("suppliername") or "").strip().lower()
                s_ldg = ledger_by_name_l.get(sname)
                s_lid = int(s_ldg["id"]) if s_ldg else 5
                _post_entry(dt_val, comp_id, loc_id, 5, amt, False, "Silk Purchases A/c", 15)
                _post_entry(dt_val, comp_id, loc_id, s_lid, amt, True, str(d.get("suppliername") or "Supplier"), 12)

        # Group ledgers by typeid into itemlevel=0 group rows + itemlevel=1 ledger rows
        grouped: Dict[int, List[Dict[str, Any]]] = {}
        for st in ledger_stats.values():
            op_net = round(st["open_dr"] - st["open_cr"], 2)
            op_dr = op_net if op_net > 0 else 0.0
            op_cr = abs(op_net) if op_net < 0 else 0.0
            dr = round(st["debit"], 2)
            cr = round(st["credit"], 2)
            cl_net = round(op_net + dr - cr, 2)
            cl_dr = cl_net if cl_net > 0 else 0.0
            cl_cr = abs(cl_net) if cl_net < 0 else 0.0
            if op_dr == 0 and op_cr == 0 and dr == 0 and cr == 0 and cl_dr == 0 and cl_cr == 0:
                continue
            grouped.setdefault(st["typeid"], []).append({
                "ledgerid": st["typeid"],
                "displayname": st["displayname"],
                "parentgroup": st["parentgroup"],
                "coretype": st["coretype"],
                "itemlevel": 1,
                "OpeningDR": op_dr,
                "OpeningCR": op_cr,
                "debit": dr,
                "credit": cr,
                "ClosingDR": cl_dr,
                "ClosingCR": cl_cr,
            })

        tb_rows: List[Dict[str, Any]] = []
        for t_id in sorted(grouped.keys()):
            children = sorted(grouped[t_id], key=lambda x: x["displayname"].lower())
            g_info = group_meta.get(t_id, {"name": "Other Ledgers", "coretype": "Expenses"})
            g_open_dr = round(sum(c["OpeningDR"] for c in children), 2)
            g_open_cr = round(sum(c["OpeningCR"] for c in children), 2)
            g_dr = round(sum(c["debit"] for c in children), 2)
            g_cr = round(sum(c["credit"] for c in children), 2)
            g_close_dr = round(sum(c["ClosingDR"] for c in children), 2)
            g_close_cr = round(sum(c["ClosingCR"] for c in children), 2)
            tb_rows.append({
                "ledgerid": t_id,
                "displayname": g_info["name"],
                "parentgroup": "",
                "coretype": g_info["coretype"],
                "itemlevel": 0,
                "OpeningDR": g_open_dr,
                "OpeningCR": g_open_cr,
                "debit": g_dr,
                "credit": g_cr,
                "ClosingDR": g_close_dr,
                "ClosingCR": g_close_cr,
            })
            tb_rows.extend(children)
        return tb_rows

    return {"success": True}


def get_ledgers_by_typeids(type_spec: str, db: Session) -> List[Dict[str, Any]]:
    parts = [p.strip() for p in str(type_spec or "").split("_") if p.strip().isdigit()]
    type_ids = {int(p) for p in parts}
    all_rows = _build_all_ledgers(db)
    if not type_ids:
        return all_rows
    return [r for r in all_rows if int(_num(r.get("typeid"), 0)) in type_ids]


def get_daybook_ledger_headers() -> List[Dict[str, Any]]:
    return [
        {"id": 1, "name": "Cash", "displayname": "Cash", "typeid": 6},
        {"id": 2, "name": "Sales", "displayname": "Sales", "typeid": 14},
    ]
