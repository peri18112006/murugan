import json
from datetime import date, datetime, timezone
from typing import Any, Dict, List

from sqlalchemy.orm import Session

from .gst_validation import normalize_gstin, validate_gstin_or_raise
from .models import AuditLog, Customer, Invoice, QuantoRecord, Supplier
from .supplier_payment_handlers import _iso_date, _num, _parse_date
from .voucher_handlers import _build_all_ledgers


def _tally_voucher_xml(vtype: str, dt_iso: str, vno: str, narr: str, ledgers: List[Dict[str, Any]], action: str = "Create") -> str:
    d_compact = dt_iso.replace("-", "")
    rows = []
    for ldg in ledgers:
        val = round(float(ldg.get("Value") or 0), 2)
        deemed = "Yes" if val < 0 else "No"
        rows.append(
            f"<ALLLEDGERENTRIES.LIST>"
            f"<LEDGERNAME>{ldg.get('Name', '')}</LEDGERNAME>"
            f"<ISDEEMEDPOSITIVE>{deemed}</ISDEEMEDPOSITIVE>"
            f"<AMOUNT>{val:.2f}</AMOUNT>"
            f"</ALLLEDGERENTRIES.LIST>"
        )
    return (
        f"<VOUCHER VCHTYPE=\"{vtype}\" ACTION=\"{action}\">"
        f"<DATE>{d_compact}</DATE>"
        f"<VOUCHERNUMBER>{vno}</VOUCHERNUMBER>"
        f"<VOUCHERTYPENAME>{vtype}</VOUCHERTYPENAME>"
        f"<NARRATION>{narr}</NARRATION>"
        f"{''.join(rows)}"
        f"</VOUCHER>"
    )


DEFAULT_TALLY_CONFIG: Dict[str, Any] = {
    "companyname": "",
    "machine": "",
    "port": "",
    "configuration": {
        "Data_Purchase_VoucherNo": "",
        "Data_Purchase_ReferenceNo": "",
        "Data_Purchase_Narration": "",
        "Supplies_Localstate": "Purchase Accounts--Local Inward Supplies",
        "Supplies_Interstate": "Purchase Accounts--Interstate Inward Supplies",
        "Supplies_StockTransfer": "",
        "Supplies_Expenses": "Purchase Accounts--Expense Supplies",
        "Input_CGST": "Current Liabilities--Duties & Taxes--GST--Input CGST--CGST @[TAX-PERCENTAGE]",
        "Input_SGST": "Current Liabilities--Duties & Taxes--GST--Input SGST--SGST @[TAX-PERCENTAGE]",
        "Input_IGST": "Current Liabilities--Duties & Taxes--GST--Input IGST--IGST @[TAX-PERCENTAGE]",
        "InwardExpenses": "Direct Expenses--Carriage Inward Expenses",
        "InwardExpenses_GST": "",
        "InwardExpenses_IGST": "",
        "TDS": "Current Liabilities--Duties & Taxes--TDS",
        "Discount": "Indirect Income--Supplier Discount",
        "Rounding": "Direct Expenses--ROUND OFF",
        "Region_Local": "Local",
        "Region_Interstate": "Interstate",
        "Supplier": "Sundry Creditors--[REGIONORCITY]--[SUPPLIERCOMPANY]",
        "Agent": "Sundry Creditors--[REGIONORCITY]--[AGENT]",
        "Payment_Cash": "Cash-in-Hand--Cash",
        "Payment_Bank": "Current Assets--[BANK]",
        "Data_Purchase_Address": False,
        "Data_Purchase_Master": False,
        "Data_Purchase_EntryNo": False,
        "Data_Purchase_Approval": False,
        "Data_Purchase_ApprovalDate": False,
        "Data_Purchase_Datacentre": False,
        "Data_Purchase_GSTInfo": False,
        "Data_Sales_Reference": "",
        "Data_Sales_Narration": "",
        "Cash": "Cash-in-Hand--Cash",
        "Bank": "Bank Accounts--HDFC Bank Current A/c",
        "UPI": "Bank Accounts--ICICI POS Settlement A/c",
        "OutwardSupplies_Localstate": "Sales Accounts--Local Sales",
        "OutwardSupplies_Interstate": "Sales Accounts--Interstate Sales",
        "B2BOutwardSupplies_Localstate": "Sales Accounts--B2B Local Sales",
        "B2BOutwardSupplies_Interstate": "Sales Accounts--B2B Interstate Sales",
        "B2BOutwardSupplies_StockTransfer": "",
        "B2BOutwardSupplies_Onlinelocal": "",
        "B2BOutwardSupplies_OnlineInterstate": "",
        "Output_CGST": "Current Liabilities--Duties & Taxes--GST--Output CGST--CGST @[TAX-PERCENTAGE]",
        "Output_SGST": "Current Liabilities--Duties & Taxes--GST--Output SGST--SGST @[TAX-PERCENTAGE]",
        "Output_IGST": "Current Liabilities--Duties & Taxes--GST--Output IGST--IGST @[TAX-PERCENTAGE]",
        "Customer": "Sundry Debtors--[REGIONORCITY]--[CUSTOMER]",
        "CustomerPaymentDiscount": "Indirect Expenses--Customer Discount",
        "CustomerVouchers": "",
        "Employee": "",
        "Data_Sales_Address": False,
        "Data_Sales_Master": False,
        "vouchertype_purchase": "Purchase",
        "vouchertype_sales": "Sales",
        "vouchertype_purchasereturn": "Debit Note",
        "vouchertype_salesreturn": "Credit Note",
        "vouchertype_supplierpayment": "Payment",
        "vouchertype_customerpayment": "Receipt",
        "paymode_cash": "Cash-in-Hand--Cash",
        "paymode_neft": "Bank Accounts--HDFC Bank Current A/c",
        "paymode_upi": "Bank Accounts--ICICI POS Settlement A/c",
        "paymode_cheque": "Bank Accounts--HDFC Bank Current A/c",
        "paymode_card": "Bank Accounts--ICICI POS Settlement A/c",
    },
}


def _merge_default_tallyconfig(raw_tc: Any) -> Dict[str, Any]:
    tc = dict(raw_tc) if isinstance(raw_tc, dict) else {}
    cfg_raw = tc.get("configuration") if isinstance(tc.get("configuration"), dict) else {}
    merged_cfg = {**DEFAULT_TALLY_CONFIG["configuration"], **cfg_raw}
    return {
        "companyname": str(tc.get("companyname") or DEFAULT_TALLY_CONFIG["companyname"]),
        "machine": str(tc.get("machine") or DEFAULT_TALLY_CONFIG["machine"]),
        "port": str(tc.get("port") or DEFAULT_TALLY_CONFIG["port"]),
        "configuration": merged_cfg,
    }


def _ensure_default_company(db: Session) -> List[QuantoRecord]:
    recs = (
        db.query(QuantoRecord)
        .filter(QuantoRecord.service.ilike("CompanyService"))
        .order_by(QuantoRecord.id.asc())
        .all()
    )
    if recs:
        return recs
    seed_company = {
        "id": 1,
        "code": "SMS",
        "name": "SRI MURUGAN SILKS",
        "contactperson": "Murugan",
        "contactno": "+91 93840 30115",
        "emailid": "accounts@srimurugansilks.com",
        "address": "Main Showroom, West Masi Street, Madurai",
        "cityid": 1,
        "stateid": 1,
        "countryid": 1,
        "pincode": "625001",
        "isactive": True,
        "tinanddate": "33AABCS1429B1Z5",
        "gstno": "33AABCS1429B1Z5",
        "tallyconfig": _merge_default_tallyconfig({}),
    }
    rec = QuantoRecord(
        service="CompanyService",
        doc_no="SMS",
        status="Active",
        payload_json=json.dumps(seed_company),
    )
    db.add(rec)
    db.commit()
    db.refresh(rec)
    return [rec]


def handle_company_action(act: str, payload: Dict[str, Any], db: Session) -> Any:
    recs = _ensure_default_company(db)
    item = payload.get("Item") or payload.get("item") or payload or {}

    if act == "search":
        q_name = str(item.get("name") or "").strip().lower()
        q_person = str(item.get("contactperson") or "").strip().lower()
        out: List[Dict[str, Any]] = []
        for r in recs:
            try:
                d = json.loads(r.payload_json or "{}")
            except Exception:
                continue
            if q_name and q_name not in str(d.get("name") or "").lower():
                continue
            if q_person and q_person not in str(d.get("contactperson") or "").lower():
                continue
            d["id"] = int(r.id)
            gst_val = normalize_gstin(d.get("tinanddate") or d.get("gstno"))
            if gst_val:
                d["tinanddate"] = gst_val
                d["gstno"] = gst_val
            d["updated_at"] = r.updated_at.isoformat() if r.updated_at else ""
            d["tallyconfig"] = _merge_default_tallyconfig(d.get("tallyconfig"))
            out.append(d)
        return out

    if act == "save":
        rec_id = int(_num(item.get("id"), 0))
        rec = None
        existing_data: Dict[str, Any] = {}
        if rec_id > 0:
            rec = db.query(QuantoRecord).filter(
                QuantoRecord.id == rec_id,
                QuantoRecord.service.ilike("CompanyService"),
            ).first()
            if rec:
                try:
                    existing_data = json.loads(rec.payload_json or "{}")
                except Exception:
                    existing_data = {}

        comp = {**existing_data, **item} if existing_data else dict(item)
        cname = str(comp.get("name") or "").strip()
        if not cname:
            return {"id": 0, "ErrorMessage": "Please fill out companyname"}

        raw_gst = comp.get("tinanddate") if comp.get("tinanddate") is not None else comp.get("gstno")
        validated_gst = validate_gstin_or_raise(
            raw_gst,
            db,
            required=True,
            check_portal_match=True,
            company_id=rec_id if rec_id > 0 else None,
        )

        comp["name"] = cname
        comp["code"] = str(comp.get("code") or cname[:3].upper()).strip().upper()
        comp["tinanddate"] = validated_gst
        comp["gstno"] = validated_gst
        if existing_data and isinstance(existing_data.get("tallyconfig"), dict) and isinstance(item.get("tallyconfig"), dict):
            merged_tc_in = {**existing_data.get("tallyconfig", {}), **item.get("tallyconfig", {})}
            merged_tc_in["configuration"] = {
                **(existing_data.get("tallyconfig", {}).get("configuration") or {}),
                **(item.get("tallyconfig", {}).get("configuration") or {}),
            }
            comp["tallyconfig"] = _merge_default_tallyconfig(merged_tc_in)
        else:
            comp["tallyconfig"] = _merge_default_tallyconfig(comp.get("tallyconfig"))
        comp.pop("style", None)
        comp.pop("updated_at", None)

        if rec:
            rec.doc_no = comp["code"]
            rec.payload_json = json.dumps(comp)
            rec.updated_at = datetime.now(timezone.utc)
            action_name = "update"
        else:
            rec = QuantoRecord(
                service="CompanyService",
                doc_no=comp["code"],
                status="Active",
                payload_json=json.dumps(comp),
            )
            db.add(rec)
            db.flush()
            action_name = "create"
        comp["id"] = int(rec.id)
        rec.payload_json = json.dumps(comp)
        db.add(
            AuditLog(
                entity="company",
                entity_id=str(rec.id),
                action=action_name,
                actor="admin@svs",
                detail=f"{comp['code']} {comp['name']} gst={validated_gst}",
            )
        )
        db.commit()
        db.refresh(rec)
        comp["updated_at"] = rec.updated_at.isoformat() if rec.updated_at else ""
        return comp

    if act == "savegstconfiguration":
        cid = int(_num(item.get("companyid") or item.get("id"), 0))
        validated_gst = validate_gstin_or_raise(
            item.get("gstno") or item.get("tinanddate"),
            db,
            required=True,
            check_portal_match=True,
            company_id=cid if cid > 0 else None,
        )
        return {"success": True, "gstno": validated_gst}

    if act == "delete":
        rec_id = int(_num(item.get("id"), 0))
        if rec_id > 0:
            rec = db.query(QuantoRecord).filter(
                QuantoRecord.id == rec_id,
                QuantoRecord.service.ilike("CompanyService"),
            ).first()
            if rec:
                db.delete(rec)
                db.commit()
                return True
        return False

    return {"success": True}


def handle_opening_balances_action(act: str, payload: Dict[str, Any], db: Session) -> Any:
    item = payload.get("Item") or payload.get("item") or payload or {}

    if act == "search":
        recs = (
            db.query(QuantoRecord)
            .filter(QuantoRecord.service.ilike("OpeningbalancesService"))
            .order_by(QuantoRecord.id.asc())
            .all()
        )
        q_ltype = item.get("ledgertype")
        q_year = str(item.get("financeyear") or "").strip()
        out: List[Dict[str, Any]] = []
        for r in recs:
            try:
                d = json.loads(r.payload_json or "{}")
            except Exception:
                continue
            if not d.get("user_created"):
                continue
            if q_ltype is not None and str(q_ltype) != "" and str(d.get("ledgertype")) != str(q_ltype):
                continue
            if q_year and q_year != str(d.get("financeyear") or ""):
                continue
            d["id"] = int(r.id)
            out.append(d)
        return out

    if act == "save":
        ob = dict(item)
        l_id = int(_num(ob.get("ledgerid"), 0))
        l_type = int(_num(ob.get("ledgertype"), 0))
        yr = int(_num(ob.get("financeyear"), date.today().year))
        op_amt = round(_num(ob.get("opening"), 0), 2)
        cl_amt = round(_num(ob.get("closing"), 0), 2)
        ob["ledgerid"] = l_id
        ob["ledgertype"] = l_type
        ob["financeyear"] = yr
        ob["opening"] = op_amt
        ob["closing"] = cl_amt
        ob["user_created"] = True

        rec_id = int(_num(ob.get("id"), 0))
        rec = None
        if rec_id > 0:
            rec = db.query(QuantoRecord).filter(
                QuantoRecord.id == rec_id,
                QuantoRecord.service.ilike("OpeningbalancesService"),
            ).first()
        if rec:
            rec.payload_json = json.dumps(ob)
            rec.updated_at = datetime.now(timezone.utc)
        else:
            cnt = db.query(QuantoRecord).filter(QuantoRecord.service.ilike("OpeningbalancesService")).count()
            ob_no = f"OB-{cnt + 1:04d}"
            ob["OpeningBalanceno"] = ob_no
            rec = QuantoRecord(
                service="OpeningbalancesService",
                doc_no=ob_no,
                status="Active",
                payload_json=json.dumps(ob),
            )
            db.add(rec)
        db.commit()
        db.refresh(rec)
        ob["id"] = int(rec.id)
        ob["OpeningBalanceno"] = rec.doc_no
        return ob

    return {"success": True}


def _load_tally_config(db: Session, loc_id: int) -> Dict[str, str]:
    comp_recs = _ensure_default_company(db)
    for cr in comp_recs:
        try:
            d = json.loads(cr.payload_json or "{}")
            tc = d.get("tallyconfig") or {}
            if tc.get("companyname") or tc.get("machine") or tc.get("port"):
                return {
                    "company": str(tc.get("companyname") or ""),
                    "machine": str(tc.get("machine") or ""),
                    "port": str(tc.get("port") or ""),
                }
        except Exception:
            pass
    rec = (
        db.query(QuantoRecord)
        .filter(QuantoRecord.service.ilike("TallyConfigService"))
        .order_by(QuantoRecord.id.desc())
        .first()
    )
    if rec:
        try:
            d = json.loads(rec.payload_json or "{}")
            server = str(d.get("tallyserver") or d.get("machineport") or "")
            host, port = (server.split(":", 1) + [""])[:2] if ":" in server else (server, str(d.get("port") or ""))
            return {
                "company": str(d.get("tallycompany") or d.get("company") or ""),
                "machine": str(d.get("machine") or host or ""),
                "port": str(d.get("port") or port or ""),
            }
        except Exception:
            pass
    return {"company": "", "machine": "", "port": ""}


def _wrap_response(cfg: Dict[str, str], vouchers: List[Dict[str, Any]]) -> Dict[str, Any]:
    seen_ledgers: Dict[str, Dict[str, Any]] = {}
    for v in vouchers:
        for l in v.get("ledgers") or []:
            nm = str(l.get("Name") or "").strip()
            if nm and nm not in seen_ledgers:
                seen_ledgers[nm] = {"Name": nm, "xml": f"<LEDGER NAME=\"{nm}\" ACTION=\"Create\"><NAME>{nm}</NAME></LEDGER>"}
    return {
        "company": cfg["company"],
        "machine": cfg["machine"],
        "port": cfg["port"],
        "groups": [],
        "ledgers": list(seen_ledgers.values()),
        "vouchers": vouchers,
    }


def _in_date_range(dt_val: date, d_from: date | None, d_to: date | None) -> bool:
    if d_from and dt_val < d_from:
        return False
    if d_to and dt_val > d_to:
        return False
    return True


def handle_tally_action(act: str, payload: Dict[str, Any], db: Session, ref_lists: Dict[str, Any]) -> Any:
    flt = payload.get("item") or payload.get("Item") or payload or {}
    q_comp = int(_num(flt.get("companyid"), 0))
    q_sup = int(_num(flt.get("supplierid"), 0))
    q_loc = int(_num(flt.get("locationid") or flt.get("entrylocationid"), 0))
    q_cust_name = str(flt.get("customername") or "").strip().lower()
    q_entryno = str(flt.get("entryno") or "").strip().lower()
    auto_tax = bool(flt.get("autosynctax"))

    cfg = _load_tally_config(db, q_loc)
    sup_map = {int(s.id): s.name for s in db.query(Supplier).all()}
    sup_ref_map = {int(s["id"]): s["name"] for s in (ref_lists.get("SUPPLIER") or [])}
    cust_map = {int(c.id): c.name for c in db.query(Customer).all()}
    all_ledgers = _build_all_ledgers(db)
    ledger_by_id = {int(l["id"]): l for l in all_ledgers}

    if act == "createpurchasevouchers":
        d_inv_from = _parse_date(flt.get("invoicedatefrom") or flt.get("fromdate"))
        d_inv_to = _parse_date(flt.get("invoicedateto") or flt.get("todate"))
        d_ent_from = _parse_date(flt.get("entrydatefrom"))
        d_ent_to = _parse_date(flt.get("entrydateto"))
        recs = (
            db.query(QuantoRecord)
            .filter(QuantoRecord.service.ilike("LrinvoiceService"))
            .order_by(QuantoRecord.id.asc())
            .all()
        )
        vouchers: List[Dict[str, Any]] = []
        for rec in recs:
            try:
                d = json.loads(rec.payload_json or "{}")
            except Exception:
                continue
            if not d.get("user_created"):
                continue
            comp_id = int(_num(d.get("companyid"), 1)) or 1
            sup_id = int(_num(d.get("supplierid"), 0))
            if q_comp > 0 and comp_id != q_comp:
                continue
            if q_sup > 0 and sup_id != q_sup:
                continue
            eno = str(d.get("invoiceentryno") or d.get("entryno") or d.get("invoiceno") or rec.doc_no or "").strip()
            if q_entryno and q_entryno not in eno.lower():
                continue
            inv_dt = _parse_date(d.get("invoicedate") or d.get("entrydate")) or (rec.created_at.date() if rec.created_at else date.today())
            ent_dt = _parse_date(d.get("entrydate") or d.get("invoicedate")) or inv_dt
            if not _in_date_range(inv_dt, d_inv_from, d_inv_to):
                continue
            if not _in_date_range(ent_dt, d_ent_from, d_ent_to):
                continue
            total = round(_num(d.get("totalamount") or d.get("netamount") or d.get("amount"), 0), 2)
            if total <= 0:
                continue
            tax_amt = round(_num(d.get("taxamount") or d.get("gstamount"), 0), 2)
            base_amt = round(total - (tax_amt if auto_tax and 0 < tax_amt < total else 0.0), 2)
            sname = str(d.get("suppliername") or sup_map.get(sup_id) or sup_ref_map.get(sup_id) or "Sundry Creditor").strip()
            dt_iso = _iso_date(inv_dt)
            narr = f"Purchase Entry {eno} / Inv {d.get('invoiceno') or eno} - {sname}"
            ldgs = [
                {"Name": sname, "Value": total},
                {"Name": "Silk Purchases A/c", "Value": -base_amt},
            ]
            if auto_tax and 0 < tax_amt < total:
                half = round(tax_amt / 2.0, 2)
                rem = round(tax_amt - half, 2)
                ldgs.append({"Name": "Input CGST", "Value": -half})
                ldgs.append({"Name": "Input SGST", "Value": -rem})
            vouchers.append({
                "selected": True,
                "date": dt_iso,
                "vouchernumber": str(d.get("invoiceno") or eno),
                "narration": narr,
                "ledgers": ldgs,
                "xml": _tally_voucher_xml("Purchase", dt_iso, str(d.get("invoiceno") or eno), narr, ldgs, "Create"),
                "dxml": _tally_voucher_xml("Purchase", dt_iso, str(d.get("invoiceno") or eno), narr, ldgs, "Delete"),
            })
        return _wrap_response(cfg, vouchers)

    if act == "createpurchasereturnvouchers":
        d_from = _parse_date(flt.get("fromdate"))
        d_to = _parse_date(flt.get("todate"))
        recs = (
            db.query(QuantoRecord)
            .filter(QuantoRecord.service.ilike("PurchaseReturnService"))
            .order_by(QuantoRecord.id.asc())
            .all()
        )
        vouchers = []
        for rec in recs:
            try:
                d = json.loads(rec.payload_json or "{}")
            except Exception:
                continue
            comp_id = int(_num(d.get("companyid"), 1)) or 1
            sup_id = int(_num(d.get("supplierid"), 0))
            if q_comp > 0 and comp_id != q_comp:
                continue
            if q_sup > 0 and sup_id != q_sup:
                continue
            dt_v = _parse_date(d.get("returndate") or d.get("entrydate")) or (rec.created_at.date() if rec.created_at else date.today())
            if not _in_date_range(dt_v, d_from, d_to):
                continue
            amt = round(_num(d.get("totalamount") or d.get("amount"), 0), 2)
            if amt <= 0:
                continue
            sname = str(d.get("suppliername") or sup_map.get(sup_id) or sup_ref_map.get(sup_id) or "Sundry Creditor").strip()
            vno = str(d.get("returnno") or rec.doc_no)
            dt_iso = _iso_date(dt_v)
            narr = f"Debit Note {vno} - {sname}"
            ldgs = [
                {"Name": sname, "Value": -amt},
                {"Name": "Purchase Return A/c", "Value": amt},
            ]
            vouchers.append({
                "selected": True,
                "date": dt_iso,
                "vouchernumber": vno,
                "narration": narr,
                "ledgers": ldgs,
                "xml": _tally_voucher_xml("Debit Note", dt_iso, vno, narr, ldgs, "Create"),
                "dxml": _tally_voucher_xml("Debit Note", dt_iso, vno, narr, ldgs, "Delete"),
            })
        return _wrap_response(cfg, vouchers)

    if act == "createsalesvouchers":
        d_from = _parse_date(flt.get("fromdate"))
        d_to = _parse_date(flt.get("todate"))
        vouchers = []
        for inv in db.query(Invoice).order_by(Invoice.id.asc()).all():
            idt = inv.created_at.date() if inv.created_at else date.today()
            if not _in_date_range(idt, d_from, d_to):
                continue
            amt = round(_num(inv.total), 2)
            if amt <= 0:
                continue
            cname = cust_map.get(int(inv.customer_id or 0)) or "Counter Sales"
            if q_cust_name and q_cust_name not in cname.lower():
                continue
            pmode = str(inv.payment_mode or "cash").lower()
            debit_name = (
                "Cash in Hand"
                if pmode == "cash"
                else (cname if pmode == "credit" else "ICICI POS Settlement A/c")
            )
            dt_iso = _iso_date(idt)
            narr = f"Sales Bill {inv.bill_no} ({pmode.upper()}) - {cname}"
            ldgs = [
                {"Name": debit_name, "Value": -amt},
                {"Name": "Counter Sales A/c", "Value": amt},
            ]
            vouchers.append({
                "selected": True,
                "date": dt_iso,
                "vouchernumber": inv.bill_no,
                "narration": narr,
                "ledgers": ldgs,
                "xml": _tally_voucher_xml("Sales", dt_iso, inv.bill_no, narr, ldgs, "Create"),
                "dxml": _tally_voucher_xml("Sales", dt_iso, inv.bill_no, narr, ldgs, "Delete"),
            })
        return _wrap_response(cfg, vouchers)

    if act == "createpaymentvouchers":
        d_from = _parse_date(flt.get("invoicedatefrom") or flt.get("fromdate"))
        d_to = _parse_date(flt.get("invoicedateto") or flt.get("todate"))
        recs = (
            db.query(QuantoRecord)
            .filter(QuantoRecord.service.ilike("SupplierpaymentService"))
            .order_by(QuantoRecord.id.asc())
            .all()
        )
        vouchers = []
        for rec in recs:
            try:
                d = json.loads(rec.payload_json or "{}")
            except Exception:
                continue
            comp_id = int(_num(d.get("companyid"), 1)) or 1
            sup_id = int(_num(d.get("supplierid"), 0))
            if q_comp > 0 and comp_id != q_comp:
                continue
            if q_sup > 0 and sup_id != q_sup:
                continue
            dt_v = _parse_date(d.get("paymentdate")) or (rec.created_at.date() if rec.created_at else date.today())
            if not _in_date_range(dt_v, d_from, d_to):
                continue
            amt = round(_num(d.get("paidamount") or d.get("totalamount") or d.get("amount"), 0), 2)
            if amt <= 0:
                continue
            sname = str(d.get("suppliername") or sup_map.get(sup_id) or sup_ref_map.get(sup_id) or "Supplier").strip()
            vno = str(d.get("receiptno") or rec.doc_no)
            dt_iso = _iso_date(dt_v)
            narr = f"Supplier Payment {vno} - {sname}"
            ldgs = [
                {"Name": "HDFC Bank Current A/c", "Value": amt},
                {"Name": sname, "Value": -amt},
            ]
            vouchers.append({
                "selected": True,
                "date": dt_iso,
                "vouchernumber": vno,
                "narration": narr,
                "ledgers": ldgs,
                "xml": _tally_voucher_xml("Payment", dt_iso, vno, narr, ldgs, "Create"),
                "dxml": _tally_voucher_xml("Payment", dt_iso, vno, narr, ldgs, "Delete"),
            })
        return _wrap_response(cfg, vouchers)

    if act == "createcreditpaymentvouchers":
        d_from = _parse_date(flt.get("fromdate"))
        d_to = _parse_date(flt.get("todate"))
        recs = (
            db.query(QuantoRecord)
            .filter(QuantoRecord.service.ilike("CustomerpaymentService"))
            .order_by(QuantoRecord.id.asc())
            .all()
        )
        vouchers = []
        for rec in recs:
            try:
                d = json.loads(rec.payload_json or "{}")
            except Exception:
                continue
            comp_id = int(_num(d.get("companyid"), 1)) or 1
            if q_comp > 0 and comp_id != q_comp:
                continue
            cname = str(d.get("customername") or "Customer").strip()
            if q_cust_name and q_cust_name not in cname.lower():
                continue
            dt_v = _parse_date(d.get("paymentdate")) or (rec.created_at.date() if rec.created_at else date.today())
            if not _in_date_range(dt_v, d_from, d_to):
                continue
            amt = round(_num((d.get("paymentinfo") or {}).get("paidamount") or d.get("paidamount") or d.get("amount"), 0), 2)
            if amt <= 0:
                continue
            vno = str(d.get("receiptno") or rec.doc_no)
            dt_iso = _iso_date(dt_v)
            narr = f"Customer Receipt {vno} - {cname}"
            ldgs = [
                {"Name": "Cash in Hand", "Value": -amt},
                {"Name": cname, "Value": amt},
            ]
            vouchers.append({
                "selected": True,
                "date": dt_iso,
                "vouchernumber": vno,
                "narration": narr,
                "ledgers": ldgs,
                "xml": _tally_voucher_xml("Receipt", dt_iso, vno, narr, ldgs, "Create"),
                "dxml": _tally_voucher_xml("Receipt", dt_iso, vno, narr, ldgs, "Delete"),
            })
        return _wrap_response(cfg, vouchers)

    if act == "createpettycashvouchers":
        d_from = _parse_date(flt.get("fromdate"))
        d_to = _parse_date(flt.get("todate"))
        recs = (
            db.query(QuantoRecord)
            .filter(QuantoRecord.service.ilike("PettyCashService"))
            .order_by(QuantoRecord.id.asc())
            .all()
        )
        vouchers = []
        for rec in recs:
            try:
                d = json.loads(rec.payload_json or "{}")
            except Exception:
                continue
            if not d.get("user_created"):
                continue
            dt_v = _parse_date(d.get("voucherdate")) or (rec.created_at.date() if rec.created_at else date.today())
            if not _in_date_range(dt_v, d_from, d_to):
                continue
            adj_id = int(_num(d.get("adjustmentledgerid"), 4))
            adj_name = (ledger_by_id.get(adj_id) or {}).get("displayname") or "Petty Cash"
            ldgs: List[Dict[str, Any]] = []
            tot_val = 0.0
            for vi in d.get("voucheritems") or []:
                amt = round(_num(vi.get("amount"), 0), 2)
                if amt <= 0:
                    continue
                lid = int(_num(vi.get("ledgerid"), 0))
                lname = (ledger_by_id.get(lid) or {}).get("displayname") or f"Ledger {lid}"
                is_cr = bool(vi.get("iscredit"))
                signed = amt if is_cr else -amt
                tot_val += -signed
                ldgs.append({"Name": lname, "Value": signed})
            if not ldgs:
                continue
            ldgs.insert(0, {"Name": adj_name, "Value": round(tot_val, 2)})
            vno = rec.doc_no or f"PC-{rec.id:04d}"
            dt_iso = _iso_date(dt_v)
            narr = f"Petty Cash {vno}"
            vouchers.append({
                "selected": True,
                "date": dt_iso,
                "vouchernumber": vno,
                "narration": narr,
                "ledgers": ldgs,
                "xml": _tally_voucher_xml("Payment", dt_iso, vno, narr, ldgs, "Create"),
                "dxml": _tally_voucher_xml("Payment", dt_iso, vno, narr, ldgs, "Delete"),
            })
        return _wrap_response(cfg, vouchers)

    if act in ("createbompurchasevouchers", "createbompurchasereturnvouchers"):
        return _wrap_response(cfg, [])

    if act in ("transfer2tally", "transfer2tally4delete"):
        item_obj = payload.get("item") or payload.get("Item") or payload
        vlist = item_obj.get("vouchers") or []
        mode_lbl = "Deleted from Tally queue" if act == "transfer2tally4delete" else "Transferred to Tally"
        rec = QuantoRecord(
            service="TallyTransferService",
            doc_no=f"TALLY-{datetime.now(timezone.utc).strftime('%Y%m%d%H%M%S')}",
            status=mode_lbl,
            payload_json=json.dumps({
                "action": act,
                "company": item_obj.get("company") or "",
                "machine": item_obj.get("machine") or "",
                "port": item_obj.get("port") or "",
                "count": len(vlist),
                "vouchers": [v.get("vouchernumber") for v in vlist],
            }),
        )
        db.add(rec)
        db.commit()
        return {"success": True, "count": len(vlist), "message": f"{mode_lbl}: {len(vlist)} voucher(s)"}

    return _wrap_response(cfg, [])
