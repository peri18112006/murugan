import json
from datetime import date, datetime, timezone
from typing import Any

from sqlalchemy.orm import Session

from .models import (
    CreditNote,
    Customer,
    Invoice,
    InvoiceItem,
    Payment,
    Product,
    PurchaseOrder,
    QuantoRecord,
    StockMovement,
    Supplier,
    User,
)


def _pdate(val: Any) -> date | None:
    if not val:
        return None
    s = str(val).strip()[:10]
    for fmt in ("%Y-%m-%d", "%d-%m-%Y", "%d/%m/%Y"):
        try:
            return datetime.strptime(s, fmt).date()
        except ValueError:
            continue
    return None


def _in_range(dt_val: Any, fdt: date | None, tdt: date | None) -> bool:
    if not fdt and not tdt:
        return True
    if isinstance(dt_val, datetime):
        d = dt_val.date()
    elif isinstance(dt_val, date):
        d = dt_val
    else:
        d = _pdate(dt_val)
    if not d:
        return True
    if fdt and d < fdt:
        return False
    if tdt and d > tdt:
        return False
    return True


def _num(v: Any, default: float = 0.0) -> float:
    try:
        return round(float(v or 0), 2)
    except Exception:
        return default


def _pay_splits(inv: Invoice) -> dict[str, float]:
    pm = str(inv.payment_mode or "cash").lower()
    paid = _num(inv.amount_paid or inv.total)
    return {
        "paid_cash": paid if pm == "cash" else 0.0,
        "paid_card": paid if pm == "card" else 0.0,
        "paid_upi": paid if pm == "upi" else 0.0,
        "paid_credit": paid if pm == "credit" else 0.0,
        "paid_voucher": paid if pm == "voucher" else 0.0,
        "paid_cheque": paid if pm == "cheque" else 0.0,
        "paid_neft": paid if pm == "neft" else 0.0,
    }


def _load_qrecords(db: Session, services: list[str]) -> list[tuple[QuantoRecord, dict[str, Any]]]:
    recs = (
        db.query(QuantoRecord)
        .filter(QuantoRecord.service.in_(services))
        .order_by(QuantoRecord.id.desc())
        .all()
    )
    out = []
    for r in recs:
        try:
            d = json.loads(r.payload_json or "{}")
        except Exception:
            d = {}
        d["id"] = r.id
        out.append((r, d))
    return out


def handle_sreport_service(
    svc: str,
    act: str,
    payload: dict[str, Any],
    db: Session,
) -> Any | None:
    s_lower = svc.lower().strip()
    a_lower = act.lower().strip()
    sc = payload.get("item") or payload.get("Item") or payload or {}
    fdt = _pdate(sc.get("fromdate"))
    tdt = _pdate(sc.get("todate"))
    mode = str(sc.get("mode") or "1")
    loc_id = int(sc.get("locationid") or 0) if str(sc.get("locationid") or "").isdigit() else 0
    bill_filter = str(sc.get("billno") or "").strip().lower()
    barcode_filter = str(sc.get("barcode") or "").strip().lower()

    # Helper to load matching Invoices
    def query_invoices() -> list[Invoice]:
        invs = db.query(Invoice).order_by(Invoice.id.desc()).all()
        res = []
        for inv in invs:
            if not _in_range(inv.created_at, fdt, tdt):
                continue
            if bill_filter and bill_filter not in str(inv.bill_no or "").lower():
                continue
            if loc_id and loc_id != 1:
                continue
            res.append(inv)
        return res

    # Helper to load matching Sales Return Bills (SalesofferreturnService) — kept separate from PurchaseReturnService
    def query_return_bills() -> list[tuple[QuantoRecord, dict[str, Any]]]:
        recs = _load_qrecords(db, ["SalesofferreturnService"])
        res = []
        for r, d in recs:
            ret_dt_str = str(d.get("returndate") or d.get("billdate") or (r.created_at.isoformat() if r.created_at else ""))
            ret_dt = _pdate(ret_dt_str) or r.created_at
            if not _in_range(ret_dt, fdt, tdt):
                continue
            ret_no = str(d.get("billno") or d.get("entryno") or f"SR-{r.id}").strip()
            if bill_filter and bill_filter not in ret_no.lower() and bill_filter not in str(d.get("entryno") or "").lower():
                continue
            if loc_id and loc_id != 1:
                continue
            res.append((r, d))
        return res

    if s_lower in ("retailreportservice", "mobilereportservice"):
        if a_lower == "searchsales":
            invs = query_invoices()
            if mode == "9":
                tot_amt = sum(_num(i.total) for i in invs)
                tot_cash = sum(_pay_splits(i)["paid_cash"] for i in invs)
                tot_card = sum(_pay_splits(i)["paid_card"] for i in invs)
                tot_upi = sum(_pay_splits(i)["paid_upi"] for i in invs)
                return {
                    "Groups": [
                        {
                            "name": "Main Showroom - Madurai",
                            "value": f"{tot_amt:.2f}",
                            "Items": [
                                {"name": "Cash Sales", "value": f"{tot_cash:.2f}"},
                                {"name": "Card Sales", "value": f"{tot_card:.2f}"},
                                {"name": "UPI Sales", "value": f"{tot_upi:.2f}"},
                                {"name": "Total Bills", "value": str(len(invs))},
                            ],
                        }
                    ]
                }
            if mode in ("1", "10"):
                qty = sum(sum(it.quantity for it in i.items) for i in invs)
                disc = sum(_num(i.discount) for i in invs)
                taxable = sum(_num(i.subtotal) for i in invs)
                tax = sum(_num(i.gst_amount) for i in invs)
                amt = sum(_num(i.total) for i in invs)
                label = "Main Showroom - Madurai" if mode == "1" else "SRI MURUGAN SILKS"
                return [{
                    "id": 1,
                    "location": label,
                    "saleqty": qty,
                    "discount": disc,
                    "addlndiscount": 0.0,
                    "taxable": taxable,
                    "saletax": tax,
                    "rounding": 0.0,
                    "amount": amt,
                }] if invs else []
            if mode == "2":
                by_day: dict[str, dict[str, Any]] = {}
                for i in invs:
                    dk = i.created_at.strftime("%Y-%m-%d")
                    b = by_day.setdefault(dk, {
                        "billdate": dk,
                        "serialno": i.created_at.strftime("%a"),
                        "billcount": 0,
                        "saleqty": 0,
                        "discount": 0.0,
                        "addlndiscount": 0.0,
                        "taxable": 0.0,
                        "saletax": 0.0,
                        "rounding": 0.0,
                        "amount": 0.0,
                    })
                    b["billcount"] += 1
                    b["saleqty"] += sum(it.quantity for it in i.items)
                    b["discount"] += _num(i.discount)
                    b["taxable"] += _num(i.subtotal)
                    b["saletax"] += _num(i.gst_amount)
                    b["amount"] += _num(i.total)
                return list(by_day.values())
            if mode == "3":
                by_biller: dict[str, dict[str, Any]] = {}
                for i in invs:
                    usr = i.created_by or "SVS Admin"
                    b = by_biller.setdefault(usr, {
                        "location": "Main Showroom - Madurai",
                        "counter": "Counter-01",
                        "employeename": usr,
                        "billcount": 0,
                        "saleqty": 0,
                        "discount": 0.0,
                        "addlndiscount": 0.0,
                        "taxable": 0.0,
                        "saletax": 0.0,
                        "rounding": 0.0,
                        "amount": 0.0,
                    })
                    b["billcount"] += 1
                    b["saleqty"] += sum(it.quantity for it in i.items)
                    b["discount"] += _num(i.discount)
                    b["taxable"] += _num(i.subtotal)
                    b["saletax"] += _num(i.gst_amount)
                    b["amount"] += _num(i.total)
                return list(by_biller.values())
            if mode == "5":
                rows = []
                for i in invs:
                    for it in i.items:
                        rows.append({
                            "id": it.id,
                            "counter": "Counter-01",
                            "employeename": i.created_by or "SVS Admin",
                            "billno": i.bill_no,
                            "billdate": i.created_at.isoformat(),
                            "billtype": 1,
                            "barcode": it.barcode,
                            "serialno": "",
                            "rate": _num(it.unit_price),
                            "suppliername": "SRI MURUGAN SILKS",
                            "itemname": it.product_name,
                            "saleqty": it.quantity,
                            "discount": 0.0,
                            "addlndiscount": 0.0,
                            "taxable": _num(it.line_total - it.gst_amount),
                            "saletax": _num(it.gst_amount),
                            "rounding": 0.0,
                            "amount": _num(it.line_total),
                        })
                return rows
            if mode == "7":
                if not invs:
                    return []
                nos = [i.bill_no for i in invs]
                return [{
                    "prefix": "SVS",
                    "start": nos[-1],
                    "end": nos[0],
                    "cancelledbills": 0,
                    "normalbill": len(invs),
                    "billnosummary": len(invs),
                }]
            if mode == "8":
                by_tax: dict[float, dict[str, Any]] = {}
                for i in invs:
                    for it in i.items:
                        rt = _num(it.gst_rate)
                        b = by_tax.setdefault(rt, {
                            "description": f"{rt:.0f}%",
                            "billincludetax": 0.0,
                            "taxableamount": 0.0,
                            "tax": 0.0,
                            "taxdiff": 0.0,
                        })
                        b["billincludetax"] += _num(it.line_total)
                        b["taxableamount"] += _num(it.line_total - it.gst_amount)
                        b["tax"] += _num(it.gst_amount)
                return list(by_tax.values())
            # Modes 4, 6, 11, 12, 13 (Bill summary / GST Bill summary / Bill Tax Split)
            rows = []
            for i in invs:
                c = i.customer
                rows.append({
                    "id": i.id,
                    "location": "Main Showroom - Madurai",
                    "counter": "Counter-01",
                    "employeename": i.created_by or "SVS Admin",
                    "modifiedemployeename": i.created_by or "SVS Admin",
                    "salerefname": "",
                    "customer": c.name if c else "Walk-in Customer",
                    "productname": c.gstin if c else "",
                    "mobileno": c.phone if c else "",
                    "sizename": c.city if c else "Madurai",
                    "placeofsupply": c.city if c else "Tamil Nadu",
                    "billno": i.bill_no,
                    "billdate": i.created_at.isoformat(),
                    "billtype": 1,
                    "remarks": "",
                    "journalqty": _num(i.cgst_amount),
                    "balanceqty": _num(i.sgst_amount),
                    "billedqty": 0.0,
                    "saleqty": sum(it.quantity for it in i.items),
                    "total": _num(i.total),
                    "discount": _num(i.discount),
                    "addlndiscount": 0.0,
                    "taxable": _num(i.subtotal),
                    "saletax": _num(i.gst_amount),
                    "rounding": 0.0,
                    "amount": _num(i.total),
                })
            for r, d in query_return_bills():
                ret_no = str(d.get("billno") or d.get("entryno") or f"SR-{r.id}").strip()
                ret_dt = str(d.get("returndate") or d.get("billdate") or (r.created_at.isoformat() if r.created_at else ""))
                ret_tot = _num(d.get("total") or d.get("netamount") or d.get("amount"))
                ret_gst = _num(d.get("gst"))
                ret_taxable = round(max(0.0, ret_tot - ret_gst), 2)
                ret_qty = sum(_num(li.get("qty")) for li in (d.get("Billitems") or [])) or 0
                rows.append({
                    "id": -int(r.id),
                    "location": str(d.get("location") or "Main Showroom - Madurai"),
                    "counter": str(d.get("counter") or "Counter-01"),
                    "employeename": "SVS Admin",
                    "modifiedemployeename": "SVS Admin",
                    "salerefname": "",
                    "customer": str(d.get("customername") or d.get("particulars") or "Sales Return").strip(),
                    "productname": str(d.get("customergst") or ""),
                    "mobileno": str(d.get("phoneno") or ""),
                    "sizename": "Madurai",
                    "placeofsupply": "Tamil Nadu",
                    "billno": ret_no,
                    "billdate": ret_dt,
                    "billtype": 2,
                    "remarks": "Return Bill",
                    "journalqty": round(ret_gst / 2.0, 2),
                    "balanceqty": round(ret_gst / 2.0, 2),
                    "billedqty": 0.0,
                    "saleqty": -ret_qty,
                    "total": -ret_tot,
                    "discount": _num(d.get("discount")),
                    "addlndiscount": _num(d.get("additionaldiscount")),
                    "taxable": -ret_taxable,
                    "saletax": -ret_gst,
                    "rounding": _num(d.get("rounding")),
                    "amount": -ret_tot,
                })
            return rows

        if a_lower == "searchunsettledsales":
            recs = _load_qrecords(db, ["BillService", "SalesOfferService"])
            out = []
            for _, d in recs:
                if not d.get("settled") and str(d.get("status") or "").lower() != "cancelled":
                    out.append(d)
            return out

        if a_lower in ("searchdaysummary", "searchdaysummaryautosettlement"):
            invs = query_invoices()
            tot_sales = sum(_num(i.total) for i in invs)
            tot_cash = sum(_pay_splits(i)["paid_cash"] for i in invs)
            tot_card = sum(_pay_splits(i)["paid_card"] for i in invs)
            tot_upi = sum(_pay_splits(i)["paid_upi"] for i in invs)
            tot_credit = sum(_pay_splits(i)["paid_credit"] for i in invs)
            return {
                "Items": [
                    {"name": "Location", "value": "Main Showroom - Madurai"},
                    {"name": "Bill Count", "value": str(len(invs))},
                    {"name": "Total Sales Value", "value": f"{tot_sales:.2f}"},
                    {"name": "Cash Collection", "value": f"{tot_cash:.2f}"},
                    {"name": "Card Collection", "value": f"{tot_card:.2f}"},
                    {"name": "UPI Collection", "value": f"{tot_upi:.2f}"},
                    {"name": "Credit Sales", "value": f"{tot_credit:.2f}"},
                ]
            }

        if a_lower == "searchdaysalessummary":
            invs = query_invoices()
            ret_bills = query_return_bills()
            cn_notes = [n for n in db.query(CreditNote).all() if _in_range(n.created_at, fdt, tdt)]
            if not invs and not ret_bills and not cn_notes:
                return []
            tot_sales = sum(_num(i.total) for i in invs)
            tot_disc = sum(_num(i.discount) for i in invs)
            tot_cash = sum(_pay_splits(i)["paid_cash"] for i in invs)
            tot_card = sum(_pay_splits(i)["paid_card"] for i in invs)
            tot_upi = sum(_pay_splits(i)["paid_upi"] for i in invs)
            tot_credit = sum(_pay_splits(i)["paid_credit"] for i in invs)
            ret_count = len(ret_bills) + len(cn_notes)
            ret_value = round(
                sum(_num(d.get("total") or d.get("netamount") or d.get("amount")) for _, d in ret_bills)
                + sum(_num(n.total) for n in cn_notes),
                2,
            )
            return [{
                "companyname": "SRI MURUGAN SILKS",
                "billcount": len(invs),
                "totalsales": tot_sales,
                "billerdiscount": tot_disc,
                "returnbills": ret_count,
                "returnvalue": ret_value,
                "cancelbills": 0,
                "cancelvalue": 0.0,
                "approvedbills": 0,
                "approvedvalue": 0.0,
                "cashsales": tot_cash,
                "cardsales": tot_card,
                "upisales": tot_upi,
                "creditsales": tot_credit,
                "cashierdiscount": 0.0,
                "cashieradjustment": 0.0,
                "cashrefund": ret_value,
                "totalcollection": tot_cash + tot_card + tot_upi,
            }]

        if a_lower == "searchsalessnapshot":
            invs = query_invoices()
            if not invs:
                return []
            qty = sum(sum(it.quantity for it in i.items) for i in invs)
            return [{
                "reportname": "Retail Sales Summary",
                "qty": qty,
                "discount": sum(_num(i.discount) for i in invs),
                "additionaldiscount": 0.0,
                "tax": sum(_num(i.gst_amount) for i in invs),
                "taxableamount": sum(_num(i.subtotal) for i in invs),
                "rounding": 0.0,
                "netsales": sum(_num(i.total) for i in invs),
            }]

        if a_lower in ("searchsalesmansales", "searchsalesmandetailsales"):
            invs = query_invoices()
            prod_map = {p.id: p for p in db.query(Product).all()}
            if a_lower == "searchsalesmandetailsales":
                rows = []
                for i in invs:
                    for it in i.items:
                        rows.append({
                            "employeecode": "EMP-01",
                            "employeename": i.created_by or "SVS Admin",
                            "floor": "Ground Floor",
                            "section": it.category,
                            "billno": i.bill_no,
                            "billdate": i.created_at.isoformat(),
                            "barcode": it.barcode,
                            "countername": "Counter-01",
                            "productname": it.product_name,
                            "invoicedate": i.created_at.isoformat(),
                            "salescounterid": 1,
                            "brandname": (prod_map.get(it.product_id).brand if prod_map.get(it.product_id) else ""),
                            "stylename": "",
                            "sizename": "",
                            "lastbitqty": 0,
                            "qty": it.quantity,
                            "price": _num(it.unit_price),
                            "discount": 0.0,
                            "additionaldiscount": 0.0,
                            "schemename": "",
                            "schemediscount": 0.0,
                            "markername": "",
                            "taxableamount": _num(it.line_total - it.gst_amount),
                            "tax": _num(it.gst_amount),
                            "amount": _num(it.line_total),
                            "incentive": 0.0,
                        })
                return rows
            by_emp: dict[str, dict[str, Any]] = {}
            for i in invs:
                emp = i.created_by or "SVS Admin"
                b = by_emp.setdefault(emp, {
                    "employeecode": "EMP-01",
                    "employeename": emp,
                    "floor": "Ground Floor",
                    "section": "Pattu / Silk",
                    "billcount": 0,
                    "qty": 0,
                    "tax": 0.0,
                    "costprice": 0.0,
                    "icostprice": 0.0,
                    "taxableamount": 0.0,
                    "amount": 0.0,
                    "discount": 0.0,
                    "additionaldiscount": 0.0,
                    "markername": "Standard",
                    "incentive": 0.0,
                })
                b["billcount"] += 1
                b["qty"] += sum(it.quantity for it in i.items)
                b["tax"] += _num(i.gst_amount)
                b["taxableamount"] += _num(i.subtotal)
                b["amount"] += _num(i.total)
                b["discount"] += _num(i.discount)
                b["additionaldiscount"] += _num(i.total)
                for it in i.items:
                    p = prod_map.get(it.product_id)
                    if p:
                        b["costprice"] += _num(p.cost_price) * it.quantity
                        b["icostprice"] += _num(p.cost_price) * it.quantity
            return list(by_emp.values())

        if a_lower == "searchsalesmargin":
            invs = query_invoices()
            prod_map = {p.id: p for p in db.query(Product).all()}
            by_day: dict[str, dict[str, Any]] = {}
            for i in invs:
                dk = i.created_at.strftime("%Y-%m-%d")
                b = by_day.setdefault(dk, {
                    "billdate": dk,
                    "location": "Main Showroom - Madurai",
                    "billcount": 0,
                    "rate": 0.0,
                    "rounding": 0.0,
                    "discount": 0.0,
                    "taxable": 0.0,
                    "saletax": 0.0,
                    "amount": 0.0,
                    "total": 0.0,
                    "addlndiscount": 0.0,
                })
                b["billcount"] += 1
                cost = sum((_num(prod_map[it.product_id].cost_price) * it.quantity) if it.product_id in prod_map else 0.0 for it in i.items)
                b["rate"] += cost
                b["rounding"] += _num(i.total + i.discount)
                b["discount"] += _num(i.discount)
                b["taxable"] += _num(i.subtotal)
                b["saletax"] += _num(i.gst_amount)
                b["amount"] += _num(i.total)
                b["total"] += _num(i.subtotal - cost)
                b["addlndiscount"] = round((b["total"] / b["rate"]) * 100, 2) if b["rate"] > 0 else 0.0
            return list(by_day.values())

        if a_lower == "searchinvoicewisesales":
            invs = query_invoices()
            prod_map = {p.id: p for p in db.query(Product).all()}
            rows = []
            for i in invs:
                for it in i.items:
                    p = prod_map.get(it.product_id)
                    rows.append({
                        "billno": i.bill_no,
                        "billdate": i.created_at.isoformat(),
                        "customername": it.product_name,
                        "area": it.category,
                        "mobileno": p.hsn_code if p else "50072010",
                        "qty": it.quantity,
                        "rate": _num(it.unit_price),
                        "amount": _num(it.line_total - it.gst_amount),
                        "taxpercentage": _num(it.gst_rate),
                        "sgst": _num(it.sgst_amount),
                        "cgst": _num(it.cgst_amount),
                        "igst": 0.0,
                        "total": _num(it.line_total),
                    })
            return rows

        if a_lower in ("searchsalesbarcode", "searchsalesvoid", "searchbillitemdetails"):
            invs = query_invoices()
            prod_map = {p.id: p for p in db.query(Product).all()}
            rows = []
            for i in invs:
                c = i.customer
                sp = _pay_splits(i)
                for it in i.items:
                    if barcode_filter and barcode_filter not in str(it.barcode or "").lower():
                        continue
                    p = prod_map.get(it.product_id)
                    cost_total = _num(p.cost_price) * it.quantity if p else 0.0
                    rows.append({
                        "id": it.id,
                        "companyname": "SRI MURUGAN SILKS",
                        "locationid": 1,
                        "locationname": "Main Showroom - Madurai",
                        "glncode": it.barcode,
                        "barcode": it.barcode,
                        "productname": it.product_name,
                        "sectionname": it.category,
                        "hsncode": p.hsn_code if p else "50072010",
                        "suppliername": "SRI MURUGAN SILKS",
                        "invoiceno": "",
                        "invoicedate": i.created_at.isoformat(),
                        "measure": p.uom if p else "PCS",
                        "brandname": p.brand if p else "Murugan Heritage",
                        "stylename": "",
                        "patternname": "",
                        "designid": "",
                        "sizename": "",
                        "colourname": "",
                        "materialname": "",
                        "typename": "",
                        "billno": i.bill_no,
                        "billdate": i.created_at.isoformat(),
                        "customername": c.name if c else "Walk-in Customer",
                        "customergstno": c.gstin if c else "",
                        "customeraddress": c.city if c else "",
                        "gstno": c.gstin if c else "",
                        "posid": 1,
                        "mrp": _num(p.mrp if p else it.unit_price),
                        "qty": it.quantity,
                        "vqty": it.quantity,
                        "price": _num(it.unit_price),
                        "mrpvalue": _num((p.mrp if p else it.unit_price) * it.quantity),
                        "buyingprice": cost_total,
                        "taxoncostprice": 0.0,
                        "ibuyingprice": cost_total,
                        "taxpercentage": _num(it.gst_rate),
                        "igsttaxpercentage": 0.0,
                        "cgsttaxpercentage": _num(it.gst_rate) / 2.0,
                        "sgsttaxpercentage": _num(it.gst_rate) / 2.0,
                        "taxableamount": _num(it.line_total - it.gst_amount),
                        "taxable": _num(it.line_total - it.gst_amount),
                        "igst": 0.0,
                        "cgst": _num(it.cgst_amount),
                        "sgst": _num(it.sgst_amount),
                        "tax": _num(it.gst_amount),
                        "grossvalue": _num(it.line_total),
                        "discount": 0.0,
                        "additionaldiscount": 0.0,
                        "addlndiscount": 0.0,
                        "schemediscount": 0.0,
                        "totaldiscount": 0.0,
                        "receivable": _num(it.line_total),
                        "billvalue": _num(it.line_total),
                        "settlementdate": i.created_at.isoformat(),
                        "settlementcode": f"SET-{i.id}",
                        "loanprovider": "",
                        "loanreferenceno": "",
                        "loanamount": 0.0,
                        "marginvalue": _num(it.line_total - cost_total),
                        "counter": "Counter-01",
                        "biller": i.created_by or "SVS Admin",
                        **sp,
                    })
            for r, d in query_return_bills():
                ret_no = str(d.get("billno") or d.get("entryno") or f"SR-{r.id}").strip()
                ret_dt = str(d.get("returndate") or d.get("billdate") or (r.created_at.isoformat() if r.created_at else ""))
                for idx, li in enumerate(d.get("Billitems") or []):
                    bc = str(li.get("barcode") or "").strip()
                    if barcode_filter and barcode_filter not in bc.lower():
                        continue
                    qty = _num(li.get("qty"))
                    price = _num(li.get("price") or li.get("etprice"))
                    tax_pct = _num(li.get("taxpercentage") or li.get("tax"))
                    taxable = _num(li.get("amount") or (price * qty))
                    tax_amt = round(taxable * tax_pct / 100.0, 2)
                    gross = round(taxable + tax_amt, 2)
                    pid = int(_num(li.get("productId") or li.get("productid")))
                    p = prod_map.get(pid)
                    cost_total = _num(p.cost_price) * qty if p else 0.0
                    rows.append({
                        "id": -(int(r.id) * 1000 + idx + 1),
                        "companyname": "SRI MURUGAN SILKS",
                        "locationid": 1,
                        "locationname": str(d.get("location") or "Main Showroom - Madurai"),
                        "glncode": bc,
                        "barcode": bc,
                        "productname": str(li.get("product") or li.get("productname") or (p.name if p else "")),
                        "sectionname": p.category if p else "",
                        "hsncode": p.hsn_code if p else "50072010",
                        "suppliername": "SRI MURUGAN SILKS",
                        "invoiceno": "",
                        "invoicedate": ret_dt,
                        "measure": p.uom if p else "PCS",
                        "brandname": p.brand if p else "",
                        "stylename": "",
                        "patternname": "",
                        "designid": "",
                        "sizename": "",
                        "colourname": "",
                        "materialname": "",
                        "typename": "",
                        "billno": ret_no,
                        "billdate": ret_dt,
                        "customername": str(d.get("customername") or d.get("particulars") or "Sales Return").strip(),
                        "customergstno": str(d.get("customergst") or ""),
                        "customeraddress": "",
                        "gstno": str(d.get("customergst") or ""),
                        "posid": 1,
                        "mrp": _num(li.get("mrp") or price),
                        "qty": -qty,
                        "vqty": -qty,
                        "price": price,
                        "mrpvalue": -round(_num(li.get("mrp") or price) * qty, 2),
                        "buyingprice": -cost_total,
                        "taxoncostprice": 0.0,
                        "ibuyingprice": -cost_total,
                        "taxpercentage": tax_pct,
                        "igsttaxpercentage": 0.0,
                        "cgsttaxpercentage": tax_pct / 2.0,
                        "sgsttaxpercentage": tax_pct / 2.0,
                        "taxableamount": -taxable,
                        "taxable": -taxable,
                        "igst": 0.0,
                        "cgst": -round(tax_amt / 2.0, 2),
                        "sgst": -round(tax_amt / 2.0, 2),
                        "tax": -tax_amt,
                        "grossvalue": -gross,
                        "discount": _num(li.get("discount")),
                        "additionaldiscount": _num(li.get("adddiscount")),
                        "addlndiscount": _num(li.get("adddiscount")),
                        "schemediscount": 0.0,
                        "totaldiscount": _num(li.get("discount")) + _num(li.get("adddiscount")),
                        "receivable": -gross,
                        "billvalue": -gross,
                        "settlementdate": ret_dt,
                        "settlementcode": f"RET-{r.id}",
                        "loanprovider": "",
                        "loanreferenceno": "",
                        "loanamount": 0.0,
                        "marginvalue": -round(gross - cost_total, 2),
                        "counter": str(d.get("counter") or "Counter-01"),
                        "biller": str(li.get("salesman") or "SVS Admin"),
                        "remarks": "Return Bill",
                        "paid_cash": 0.0,
                        "paid_card": 0.0,
                        "paid_upi": 0.0,
                        "paid_credit": 0.0,
                        "paid_voucher": 0.0,
                        "paid_cheque": 0.0,
                        "paid_neft": 0.0,
                    })
            return rows

        if a_lower in ("searchcancelledbill", "searchbulkbill", "searchestimatebill", "searchdelivery", "searchalteration"):
            recs = _load_qrecords(db, ["BillService", "SalesOfferService", "DeliveryService"])
            out = []
            for _, d in recs:
                st = str(d.get("status") or "").lower()
                if a_lower == "searchcancelledbill" and st != "cancelled":
                    continue
                if a_lower == "searchbulkbill" and str(d.get("billtype") or "") != "3":
                    continue
                if a_lower == "searchestimatebill" and str(d.get("billtype") or "") != "10":
                    continue
                out.append(d)
            return out

        if a_lower in ("searchsettlement", "searchsettlementsmachine"):
            invs = query_invoices()
            if not invs:
                return []
            if a_lower == "searchsettlementsmachine":
                out = []
                for i in invs:
                    sp = _pay_splits(i)
                    if sp["paid_card"] or sp["paid_upi"]:
                        out.append({
                            "bankid": 1 if sp["paid_upi"] else 2,
                            "employeename": "TID-01",
                            "counter": i.bill_no,
                            "customername": i.customer.name if i.customer else "Walk-in",
                            "operatorname": i.created_by or "SVS Admin",
                            "receiptdate": i.created_at.isoformat(),
                            "receivable": _num(i.total),
                            "paid_card": sp["paid_card"],
                            "paid_upi": sp["paid_upi"],
                        })
                return out
            paid_cash = sum(_pay_splits(i)["paid_cash"] for i in invs)
            paid_card = sum(_pay_splits(i)["paid_card"] for i in invs)
            paid_upi = sum(_pay_splits(i)["paid_upi"] for i in invs)
            paid_credit = sum(_pay_splits(i)["paid_credit"] for i in invs)
            disc = sum(_num(i.discount) for i in invs)
            tot = sum(_num(i.total) for i in invs)
            return [{
                "receiptdate": invs[0].created_at.isoformat(),
                "location": "Main Showroom - Madurai",
                "counter": "Counter-01",
                "employeename": "SVS Admin",
                "bankid": 1,
                "openingcash": 0.0,
                "closingcash": paid_cash,
                "cashdifference": 0.0,
                "paid_cash": paid_cash,
                "paid_card": paid_card,
                "paid_upi": paid_upi,
                "paid_credit": paid_credit,
                "paid_voucher": 0.0,
                "adjustment_paid": 0.0,
                "discount": disc,
                "return_cash": 0.0,
                "creditnote_refund": 0.0,
                "totalsale": tot,
                "totalcollection": paid_cash + paid_card + paid_upi,
            }]

        if a_lower in ("searchsettlementdetail", "searchsettlementreconcilation"):
            invs = query_invoices()
            rows = []
            for i in invs:
                sp = _pay_splits(i)
                rows.append({
                    "id": i.id,
                    "code": f"SET-{i.id}",
                    "employ": i.created_by or "SVS Admin",
                    "employeename": i.created_by or "SVS Admin",
                    "location": "Main Showroom - Madurai",
                    "counter": "Counter-01",
                    "receiptdate": i.created_at.isoformat(),
                    "createdon": i.created_at.isoformat(),
                    "receiptno": f"SET-{i.id}",
                    "billno": i.bill_no,
                    "bank": "HDFC Bank",
                    "bankid": 2,
                    "receivable": _num(i.total),
                    "paidamount": _num(i.amount_paid),
                    "discount": _num(i.discount),
                    "return_cash": 0.0,
                    "adjustment_paid": 0.0,
                    "recon": True,
                    **sp,
                })
            return rows

        if a_lower in ("settlementsummarybycompany", "settlementsummarybyday"):
            invs = query_invoices()
            if not invs:
                return []
            paid_cash = sum(_pay_splits(i)["paid_cash"] for i in invs)
            paid_card = sum(_pay_splits(i)["paid_card"] for i in invs)
            paid_upi = sum(_pay_splits(i)["paid_upi"] for i in invs)
            paid_credit = sum(_pay_splits(i)["paid_credit"] for i in invs)
            tot = sum(_num(i.total) for i in invs)
            return [{
                "companyname": "SRI MURUGAN SILKS",
                "locationname": "Main Showroom - Madurai",
                "settlementon": invs[0].created_at.isoformat(),
                "paid_cash": paid_cash,
                "paid_card": paid_card,
                "paid_upi": paid_upi,
                "paid_credit": paid_credit,
                "paid_voucher": 0.0,
                "paid_adjustment": 0.0,
                "paid_discount": sum(_num(i.discount) for i in invs),
                "paid_refund": 0.0,
                "total": tot,
            }]

        if a_lower in ("searchopeningclosing",):
            recs = _load_qrecords(db, ["OpeningcashService", "ClosingcashService"])
            return [d for _, d in recs]

        if a_lower == "searchsalestax":
            invs = query_invoices()
            rates = sorted({int(round(it.gst_rate)) for i in invs for it in i.items})
            tax_list = [{"title": f"GST {r}%", "rate": r} for r in rates]
            by_day: dict[str, dict[str, Any]] = {}
            for i in invs:
                dk = i.created_at.strftime("%Y-%m-%d")
                b = by_day.setdefault(dk, {
                    "billdate": dk,
                    "billno": i.bill_no,
                    "statecode": "33",
                    "isinterstate": "NO",
                    "taxable": 0.0,
                    "cgst": 0.0,
                    "sgst": 0.0,
                    "igst": 0.0,
                    "rounding": 0.0,
                    "totalvalue": 0.0,
                })
                b["taxable"] += _num(i.subtotal)
                b["cgst"] += _num(i.cgst_amount)
                b["sgst"] += _num(i.sgst_amount)
                b["totalvalue"] += _num(i.total)
                for idx, r in enumerate(rates):
                    b[f"tax_col_{idx}"] = b.get(f"tax_col_{idx}", 0.0) + sum(
                        _num(it.gst_amount) for it in i.items if int(round(it.gst_rate)) == r
                    )
            return {
                "taxList": tax_list,
                "taxbreakup": list(by_day.values()),
                "summary": {
                    "totalcash": sum(_pay_splits(i)["paid_cash"] for i in invs),
                    "totalcard": sum(_pay_splits(i)["paid_card"] for i in invs),
                    "totalcredit": sum(_pay_splits(i)["paid_credit"] for i in invs),
                    "totalupi": sum(_pay_splits(i)["paid_upi"] for i in invs),
                    "totalvoucher": 0.0,
                    "totaladjustment": 0.0,
                    "returnamount": 0.0,
                    "totalcount": sum(_num(i.total) for i in invs),
                },
            }

        if a_lower in ("searchsalestaxfullsummary", "searchsalestaxsummary", "searchsalestaxhsnsummary"):
            invs = query_invoices()
            prod_map = {p.id: p for p in db.query(Product).all()}
            rows = []
            for i in invs:
                for it in i.items:
                    p = prod_map.get(it.product_id)
                    rows.append({
                        "companyid": 1,
                        "locationid": 1,
                        "customername": i.customer.name if i.customer else "Walk-in",
                        "gstno": i.customer.gstin if i.customer else "",
                        "placeofsupply": i.customer.city if i.customer else "Tamil Nadu",
                        "billno": i.bill_no,
                        "billdate": i.created_at.isoformat(),
                        "printingname": it.product_name,
                        "hsncode": p.hsn_code if p else "50072010",
                        "taxpercentage": _num(it.gst_rate),
                        "qty": it.quantity,
                        "amount": _num(it.line_total - it.gst_amount),
                        "sgst": _num(it.sgst_amount),
                        "cgst": _num(it.cgst_amount),
                        "igst": 0.0,
                        "taxamount": _num(it.gst_amount),
                        "total": _num(it.line_total),
                        "ramount": 0.0,
                        "rtaxamount": 0.0,
                        "rtotal": 0.0,
                    })
            return rows

        if a_lower == "searchsaleshsn":
            invs = query_invoices()
            prod_map = {p.id: p for p in db.query(Product).all()}
            by_hsn: dict[str, dict[str, Any]] = {}
            for i in invs:
                for it in i.items:
                    p = prod_map.get(it.product_id)
                    hsn = p.hsn_code if p else "50072010"
                    b = by_hsn.setdefault(hsn, {
                        "hsncode": hsn,
                        "productname": it.product_name,
                        "unit": p.uom if p else "PCS",
                        "taxable": 0.0,
                        "taxpercentage": _num(it.gst_rate),
                        "tax": 0.0,
                        "igst": 0.0,
                        "cgst": 0.0,
                        "sgst": 0.0,
                        "qty": 0,
                        "value": 0.0,
                    })
                    b["taxable"] += _num(it.line_total - it.gst_amount)
                    b["tax"] += _num(it.gst_amount)
                    b["cgst"] += _num(it.cgst_amount)
                    b["sgst"] += _num(it.sgst_amount)
                    b["qty"] += it.quantity
                    b["value"] += _num(it.line_total)
            return list(by_hsn.values())

        if a_lower == "searchcustomerpayment":
            custs = db.query(Customer).order_by(Customer.id.desc()).all()
            return [
                {
                    "id": c.id,
                    "customername": c.name,
                    "mobileno": c.phone,
                    "gstno": c.gstin,
                    "area": c.city,
                    "credit": _num(sum(i.total for i in c.invoices)),
                    "discount": _num(sum(i.discount for i in c.invoices)),
                    "paid": _num(sum(p.amount for p in c.payments)),
                    "balance": _num(c.credit_balance),
                    "locationid": 1,
                }
                for c in custs
                if c.credit_balance > 0 or len(c.payments) > 0
            ]

        if a_lower == "searchrewardconsumption":
            return []

        if a_lower == "searchsalesanalysis":
            invs = query_invoices()
            prod_map = {p.id: p for p in db.query(Product).all()}
            by_prod: dict[int, dict[str, Any]] = {}
            for i in invs:
                for it in i.items:
                    p = prod_map.get(it.product_id)
                    b = by_prod.setdefault(it.product_id, {
                        "supplierid": 1,
                        "sectionid": 1,
                        "barcode": it.barcode,
                        "glncode": it.barcode,
                        "productname": it.product_name,
                        "brandname": p.brand if p else "Murugan Heritage",
                        "qty": 0,
                        "taxvalue": 0.0,
                        "discount": 0.0,
                        "addlndiscount": 0.0,
                        "schemediscount": 0.0,
                        "grosssalevalue": 0.0,
                        "netsalevalue": 0.0,
                        "price": 0.0,
                        "stockvalue": 0.0,
                        "ibuyingprice": 0.0,
                        "istockvalue": 0.0,
                        "marginpercentage": 0.0,
                        "markdown": 0.0,
                    })
                    cp = (_num(p.cost_price) * it.quantity) if p else 0.0
                    b["qty"] += it.quantity
                    b["taxvalue"] += _num(it.gst_amount)
                    b["grosssalevalue"] += _num(it.line_total)
                    b["netsalevalue"] += _num(it.line_total - it.gst_amount)
                    b["price"] += _num(it.line_total)
                    b["stockvalue"] += cp
                    b["istockvalue"] += cp
                    b["marginpercentage"] = round(((b["netsalevalue"] - b["stockvalue"]) / b["stockvalue"]) * 100, 2) if b["stockvalue"] > 0 else 0.0
            return list(by_prod.values())

        if a_lower == "searchsalevssettlement":
            invs = query_invoices()
            return [
                {
                    "locationid": 1,
                    "billno": i.bill_no,
                    "billdate": i.created_at.isoformat(),
                    "mobileno": i.customer.phone if i.customer else "",
                    "customername": i.customer.name if i.customer else "Walk-in",
                    "grossvalue": _num(i.total + i.discount),
                    "billdiscount": _num(i.discount),
                    "billamount": _num(i.total),
                    "settlementno": f"SET-{i.id}",
                    "settlementdate": i.created_at.isoformat(),
                    "paid": _num(i.amount_paid),
                    "cash": _pay_splits(i)["paid_cash"],
                    "card": _pay_splits(i)["paid_card"],
                    "upi": _pay_splits(i)["paid_upi"],
                    "paid_credit": _pay_splits(i)["paid_credit"],
                    "adjustment_paid": 0.0,
                    "discount": _num(i.discount),
                    "return_cash": 0.0,
                }
                for i in invs
            ]

        if a_lower in ("searchsalevsstock", "searchsalevspurchasevsstock"):
            prods = db.query(Product).order_by(Product.id.asc()).all()
            invs = query_invoices()
            sold_qty: dict[int, int] = {}
            sold_val: dict[int, float] = {}
            for i in invs:
                for it in i.items:
                    sold_qty[it.product_id] = sold_qty.get(it.product_id, 0) + it.quantity
                    sold_val[it.product_id] = sold_val.get(it.product_id, 0.0) + _num(it.line_total)
            return [
                {
                    "locationname": "Main Showroom - Madurai",
                    "suppliername": "SRI MURUGAN SILKS",
                    "brandname": p.brand,
                    "productname": p.name,
                    "design": p.code,
                    "cost": _num(p.cost_price),
                    "purchaseqty": p.stock_qty + sold_qty.get(p.id, 0),
                    "purchasevalue": _num((p.stock_qty + sold_qty.get(p.id, 0)) * p.cost_price),
                    "stockqty": p.stock_qty,
                    "stockvalue": _num(p.stock_qty * p.cost_price),
                    "salesqty": sold_qty.get(p.id, 0),
                    "salesvalue": _num(sold_val.get(p.id, 0.0)),
                }
                for p in prods
            ]

        if a_lower in ("searchstock", "searchshelfstock", "searchagestock", "searchmissingstock", "stockmarker"):
            prods = db.query(Product).order_by(Product.id.asc()).all()
            return [
                {
                    "locationid": 1,
                    "location": "Main Showroom - Madurai",
                    "suppliername": "SRI MURUGAN SILKS",
                    "barcode": p.barcode,
                    "glncode": p.barcode,
                    "itbuscode": p.code,
                    "itemname": p.name,
                    "productname": p.name,
                    "productid": p.id,
                    "sectionid": 1,
                    "hsncode": p.hsn_code,
                    "productgroupid": 1,
                    "iqty": p.stock_qty,
                    "oqty": 0,
                    "dqty": 0,
                    "qty": p.stock_qty,
                    "markedqty": p.stock_qty,
                    "whqty": p.stock_qty,
                    "retailqty": p.stock_qty,
                    "age1qty": p.stock_qty,
                    "age2qty": 0,
                    "age3qty": 0,
                    "age4qty": 0,
                    "buyingprice": _num(p.cost_price),
                    "ibuyingprice": _num(p.cost_price),
                    "mrp": _num(p.mrp),
                    "price": _num(p.selling_price),
                    "discount": 0.0,
                    "stockvalue": _num(p.stock_qty * p.cost_price),
                    "salevalue": _num(p.stock_qty * p.selling_price),
                    "brandname": p.brand,
                    "brandid": 1,
                }
                for p in prods
                if not barcode_filter or barcode_filter in str(p.barcode or "").lower()
            ]

        if a_lower in ("searchpricechange", "searchstockaudit", "searchsplitdetails"):
            recs = _load_qrecords(db, ["PricecontrolService", "StockService"])
            return [d for _, d in recs]

        if a_lower == "searchadditionaldiscount":
            invs = query_invoices()
            rows = [
                {
                    "location": "Main Showroom - Madurai",
                    "counter": "Counter-01",
                    "employeename": i.created_by or "SVS Admin",
                    "additionaldiscount": _num(i.discount),
                }
                for i in invs
                if _num(i.discount) > 0
            ]
            return {"lstbillwisediscount": rows, "lstsettlementwisediscount": rows}

        if a_lower == "searchincentive":
            return []

        if a_lower in ("textdaysummary", "searchtextalltransaction"):
            invs = query_invoices()
            tot = sum(_num(i.total) for i in invs)
            lines = [
                "================================================",
                "              SRI MURUGAN SILKS                 ",
                f"      TEXT DAY SUMMARY ({datetime.now().strftime('%d-%m-%Y')})      ",
                "================================================",
                f"Location     : Main Showroom - Madurai",
                f"Total Bills  : {len(invs)}",
                f"Net Sales    : Rs. {tot:,.2f}",
                "------------------------------------------------",
            ]
            for i in invs[:25]:
                lines.append(f"{i.bill_no:<16} {str(i.payment_mode).upper():<8} Rs. {i.total:>10.2f}")
            return "\n".join(lines)

        if a_lower in ("searchemistemement", "searchemistatement", "searchecstatement", "searchschemedetails"):
            return []

    if s_lower == "couponservice":
        if a_lower == "searchcustomercreditnote":
            notes = db.query(CreditNote).order_by(CreditNote.id.desc()).all()
            out = [
                {
                    "vouchertype": "CREDIT NOTE",
                    "issuedbyname": "SVS Admin",
                    "countername": "Counter-01",
                    "issuetocustomername": n.invoice.customer.name if n.invoice and n.invoice.customer else "",
                    "issuetomobileno": n.invoice.customer.phone if n.invoice and n.invoice.customer else "",
                    "vouchervalue": _num(n.total),
                    "validfrom": n.created_at.isoformat(),
                    "validto": n.created_at.isoformat(),
                    "vouchercode": n.note_no,
                    "billno": n.invoice.bill_no if n.invoice else "",
                    "billdate": n.created_at.isoformat(),
                    "customername": n.invoice.customer.name if n.invoice and n.invoice.customer else "",
                    "mobileno": n.invoice.customer.phone if n.invoice and n.invoice.customer else "",
                }
                for n in notes
                if _in_range(n.created_at, fdt, tdt)
            ]
            for r, d in query_return_bills():
                ret_no = str(d.get("billno") or d.get("entryno") or f"SR-{r.id}").strip()
                ret_dt = str(d.get("returndate") or d.get("billdate") or (r.created_at.isoformat() if r.created_at else ""))
                cust_nm = str(d.get("customername") or d.get("particulars") or "Sales Return").strip()
                mob = str(d.get("phoneno") or "").strip()
                val = _num(d.get("total") or d.get("netamount") or d.get("amount"))
                out.append({
                    "vouchertype": "RETURN BILL",
                    "issuedbyname": "SVS Admin",
                    "countername": str(d.get("counter") or "Counter-01"),
                    "issuetocustomername": cust_nm,
                    "issuetomobileno": mob,
                    "vouchervalue": val,
                    "validfrom": ret_dt,
                    "validto": ret_dt,
                    "vouchercode": ret_no,
                    "billno": ret_no,
                    "billdate": ret_dt,
                    "customername": cust_nm,
                    "mobileno": mob,
                })
            return out
        return []

    if s_lower == "customerservice" and a_lower.startswith("search"):
        custs = db.query(Customer).order_by(Customer.id.asc()).all()
        return [
            {
                "id": c.id,
                "name": c.name,
                "mobileno": c.phone,
                "gender": 1,
                "gstno": c.gstin,
                "area": c.city,
                "cityid": 1,
                "loyelty": c.loyalty_points,
                "billvalue": _num(sum(i.total for i in c.invoices)),
                "totalbills": len(c.invoices),
            }
            for c in custs
        ]

    if s_lower == "employeeservice" and a_lower == "search":
        usrs = db.query(User).order_by(User.id.asc()).all()
        return [
            {
                "employeecode": f"EMP-{u.id:03d}",
                "name": u.full_name or u.username,
                "gender": "M",
                "emailid": f"{u.username}@svs.local",
                "locationid": 1,
            }
            for u in usrs
        ]

    if s_lower == "customerpaymentservice" and a_lower == "searchcreditsalecollection":
        pays = db.query(Payment).order_by(Payment.id.desc()).all()
        return [
            {
                "companyid": 1,
                "location": "Main Showroom - Madurai",
                "counter": "Counter-01",
                "employeename": "SVS Admin",
                "customername": p.customer.name if p.customer else "",
                "customerphoneno": p.customer.phone if p.customer else "",
                "receiptdate": p.created_at.isoformat(),
                "count": 1,
                "receivable": _num(p.amount),
                "discount": 0.0,
                "mode": 2 if p.mode == "cash" else 0,
                "billno": p.reference,
                "paid_cash": _num(p.amount) if p.mode == "cash" else 0.0,
                "paid_card": _num(p.amount) if p.mode == "card" else 0.0,
                "paid_upi": _num(p.amount) if p.mode == "upi" else 0.0,
                "paid_voucher": 0.0,
                "adjustment_paid": 0.0,
            }
            for p in pays
        ]

    if s_lower == "addondataservice":
        if a_lower == "save":
            item = payload.get("Item") or payload
            rec = QuantoRecord(
                service="AddondataService",
                doc_no=f"TM-{item.get('referenceid', 0)}",
                status="Active",
                payload_json=json.dumps(item),
            )
            db.add(rec)
            db.commit()
            db.refresh(rec)
            return {"id": rec.id, "success": True}
        if a_lower == "reporttargetmargin":
            prods = db.query(Product).order_by(Product.id.asc()).all()
            invs = query_invoices()
            sold: dict[int, tuple[int, float, float]] = {}
            for i in invs:
                for it in i.items:
                    q0, v0, c0 = sold.get(it.product_id, (0, 0.0, 0.0))
                    p = next((x for x in prods if x.id == it.product_id), None)
                    sold[it.product_id] = (q0 + it.quantity, v0 + _num(it.line_total), c0 + (_num(p.cost_price) * it.quantity if p else 0.0))
            return [
                {
                    "productid": p.id,
                    "productname": p.name,
                    "configstock": 0.0,
                    "stockqty": p.stock_qty,
                    "targetqty": p.reorder_level,
                    "salesqty": sold.get(p.id, (0, 0.0, 0.0))[0],
                    "targetivalue": _num(p.reorder_level * p.selling_price),
                    "saleivalue": _num(sold.get(p.id, (0, 0.0, 0.0))[1]),
                    "salesicost": _num(sold.get(p.id, (0, 0.0, 0.0))[2]),
                    "configmargin": round(((p.selling_price - p.cost_price) / p.cost_price) * 100, 2) if p.cost_price > 0 else 0.0,
                    "markdown": 0.0,
                    "final": 0.0,
                }
                for p in prods
            ]

    if s_lower in (
        "customerorderservice",
        "deliveryservice",
        "employeesalaryscheduleservice",
        "billsettlementmasterservice",
    ):
        return []

    return None
