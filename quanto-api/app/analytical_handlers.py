import json
from datetime import date, datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

from sqlalchemy.orm import Session

from .models import (
    Customer,
    Invoice,
    InvoiceItem,
    Product,
    PurchaseOrder,
    PurchaseOrderItem,
    QuantoRecord,
    StockMovement,
    Supplier,
)
from .supplier_payment_handlers import _iso_date, _num, _parse_date

_DIRECT_REF_PREFIX = "DIRECT_REF_"

# Exact 62 Sales Analyser categories in original Quanto order
SALES_ANALYSER_OPTIONS: List[Dict[str, Any]] = [
    {"id": 40, "name": "AGENT", "type": 2, "role": 0},
    {"id": 33, "name": "BARCODE", "type": 1, "role": 0},
    {"id": 117, "name": "BARCODE GROUP", "type": 2, "role": 0},
    {"id": 203, "name": "BILL DATE", "type": 3, "role": 0},
    {"id": 204, "name": "BILL NO", "type": 1, "role": 0},
    {"id": 205, "name": "BILL TYPE", "type": 2, "role": 0},
    {"id": 1, "name": "BRAND", "type": 2, "role": 0},
    {"id": 6, "name": "COLOUR", "type": 2, "role": 0},
    {"id": 49, "name": "COMPANY", "type": 2, "role": 0},
    {"id": 206, "name": "COUNTER", "type": 2, "role": 0},
    {"id": 11, "name": "DESIGN", "type": 1, "role": 0},
    {"id": 14, "name": "DISCOUNT RATE", "type": 4, "role": 0},
    {"id": 19, "name": "DISCOUNT RATE RANGE", "type": 0, "role": 0},
    {"id": 99, "name": "FIT", "type": 2, "role": 0},
    {"id": 207, "name": "FLOOR", "type": 2, "role": 0},
    {"id": 103, "name": "GLN NO", "type": 1, "role": 0},
    {"id": 34, "name": "HSN CODE", "type": 1, "role": 0},
    {"id": 23, "name": "INVOICE DATE", "type": 3, "role": 0},
    {"id": 22, "name": "INVOICE NO", "type": 1, "role": 0},
    {"id": 105, "name": "ITEM", "type": 2, "role": 0},
    {"id": 110, "name": "JOB WORKER", "type": 2, "role": 0},
    {"id": 21, "name": "LRENTRY NO", "type": 1, "role": 0},
    {"id": 38, "name": "MARGIN RANGE", "type": 0, "role": 0},
    {"id": 4, "name": "MATERIAL", "type": 2, "role": 0},
    {"id": 3, "name": "PATTERN", "type": 2, "role": 0},
    {"id": 114, "name": "PRICE TAG", "type": 2, "role": 0},
    {"id": 0, "name": "PRODUCT", "type": 2, "role": 0},
    {"id": 98, "name": "PRODUCT CODE", "type": 1, "role": 0},
    {"id": 50, "name": "PRODUCT GROUP", "type": 2, "role": 0},
    {"id": 84, "name": "PURCHASE DATE", "type": 3, "role": 0},
    {"id": 26, "name": "PURCHASE MONTH", "type": 2, "role": 0},
    {"id": 13, "name": "PURCHASE RATE", "type": 4, "role": 0},
    {"id": 18, "name": "PURCHASE RATE RANGE", "type": 0, "role": 0},
    {"id": 25, "name": "PURCHASE YEAR", "type": 2, "role": 0},
    {"id": 39, "name": "RETAIL MARGIN RANGE", "type": 0, "role": 0},
    {"id": 208, "name": "RETURN REASON", "type": 2, "role": 0},
    {"id": 209, "name": "SALE AREA", "type": 2, "role": 0},
    {"id": 72, "name": "SALE LOCATION", "type": 2, "role": 0},
    {"id": 210, "name": "SALE MONTH", "type": 2, "role": 0},
    {"id": 211, "name": "SALE MONTH DAY", "type": 2, "role": 0},
    {"id": 212, "name": "SALE PRICE", "type": 4, "role": 0},
    {"id": 12, "name": "SALE RATE", "type": 4, "role": 0},
    {"id": 16, "name": "SALE RATE RANGE", "type": 0, "role": 0},
    {"id": 213, "name": "SALE REASON", "type": 2, "role": 0},
    {"id": 214, "name": "SALE WEEK DAY", "type": 2, "role": 0},
    {"id": 215, "name": "SALE YEAR", "type": 2, "role": 0},
    {"id": 216, "name": "SALES MAN", "type": 2, "role": 0},
    {"id": 35, "name": "SALES TAX", "type": 2, "role": 0},
    {"id": 217, "name": "SEASON", "type": 2, "role": 0},
    {"id": 8, "name": "SECTION", "type": 2, "role": 0},
    {"id": 218, "name": "SELLING MODE", "type": 2, "role": 0},
    {"id": 2, "name": "SIZE", "type": 2, "role": 0},
    {"id": 100, "name": "SLEEVE", "type": 2, "role": 0},
    {"id": 219, "name": "SOLD RATE RANGE", "type": 0, "role": 0},
    {"id": 94, "name": "SOURCE SUPPLIER", "type": 2, "role": 0},
    {"id": 17, "name": "STOCK AGE RANGE", "type": 0, "role": 2},
    {"id": 10, "name": "STOCK LOCATION", "type": 2, "role": 0},
    {"id": 5, "name": "STYLE", "type": 2, "role": 0},
    {"id": 30, "name": "SUPPLIER", "type": 2, "role": 0},
    {"id": 32, "name": "SUPPLIER CITY", "type": 2, "role": 0},
    {"id": 102, "name": "TAX PERCENTAGE", "type": 4, "role": 0},
    {"id": 7, "name": "TYPE", "type": 2, "role": 0},
]

SALES_TX_OPTION_IDS = {
    33, 203, 204, 205, 206, 207, 208, 209, 210, 211, 212, 213, 214, 215, 216, 217, 218, 219,
}


def _range_bucket(val: float, primary_range: Optional[Dict[str, Any]], default_step: int = 1000, unit_suffix: str = "") -> str:
    if isinstance(primary_range, dict):
        if primary_range.get("direct"):
            breaks = sorted([float(x.strip()) for x in str(primary_range["direct"]).split(",") if x.strip()])
            if breaks:
                prev = 0.0
                for brk in breaks:
                    if val <= brk:
                        return f"{prev:g} - {brk:g}{unit_suffix}"
                    prev = brk
                return f">{breaks[-1]:g}{unit_suffix}"
        start = float(_num(primary_range.get("start"), 0))
        inc = max(1.0, float(_num(primary_range.get("incrementor"), default_step)))
        end = float(_num(primary_range.get("end"), start + inc * 10))
        if val < start:
            return f"<{start:g}{unit_suffix}"
        if val > end:
            return f">{end:g}{unit_suffix}"
        idx = int((val - start) // inc)
        lo = start + idx * inc
        hi = min(end, lo + inc)
        return f"{lo:g} - {hi:g}{unit_suffix}"
    lo = int(val // default_step) * default_step
    hi = lo + default_step - 1 if default_step >= 100 else lo + default_step
    return f"{lo} - {hi}{unit_suffix}"


def _dim_value_for_product(
    opt_id: int,
    p: Product,
    sup_map: Dict[int, Supplier],
    ref_lists: Dict[str, Any],
    primary_range: Optional[Dict[str, Any]] = None,
    prod_purch_map: Optional[Dict[int, Dict[str, Any]]] = None,
) -> Tuple[Any, str]:
    """Resolve (id, display_name) for all 49 QUANTO Stock Analyzer / Analytical option IDs."""
    oid = int(opt_id)
    uname = (p.name or "").upper()
    cost_u = float(p.cost_price or 0)
    sale_u = float(p.selling_price or 0)
    mrp_u = float(p.mrp or sale_u)
    pinfo = (prod_purch_map or {}).get(p.id) if prod_purch_map else None
    sup = sup_map.get(int(pinfo["supplier_id"])) if (pinfo and pinfo.get("supplier_id") in sup_map) else None

    if oid == 0:  # PRODUCT
        return p.id, p.name or f"Product #{p.id}"
    if oid == 1:  # BRAND
        bname = (p.brand or "SVS Standard").strip()
        bid = next((x["id"] for x in ref_lists.get("BRAND", []) if str(x.get("name", "")).lower() == bname.lower()), abs(hash(bname)) % 100000)
        return bid, bname
    if oid == 2:  # SIZE
        sname = "Free Size"
        if any(k in uname for k in ("6.2", "5.5", "SAREE", "PATTU")):
            sname = "Standard (6.2m)"
        elif "XL" in uname:
            sname = "XL"
        elif "L" in uname:
            sname = "L"
        return abs(hash(sname)) % 10000, sname
    if oid == 3:  # PATTERN
        pat = "Traditional Zari" if ("ZARI" in uname or "SAREE" in uname) else ("Brocade" if "BROCADE" in uname else "Classic Solid")
        return abs(hash(pat)) % 10000, pat
    if oid == 4:  # MATERIAL
        mat = "Pure Silk" if ("SILK" in uname or "PATTU" in uname) else ("Linen" if "LINEN" in uname else ("Chanderi" if "CHANDERI" in uname else "Cotton Blend"))
        return abs(hash(mat)) % 10000, mat
    if oid == 5:  # STYLE
        st = p.category or "Ethnic"
        return abs(hash(st)) % 10000, st
    if oid == 6:  # COLOUR
        return 1, "Assorted"
    if oid == 7:  # TYPE
        t_val = p.uom or "PCS"
        return abs(hash(t_val)) % 10000, t_val
    if oid == 8:  # SECTION
        cat = (p.category or "General").strip()
        return abs(hash(cat)) % 100000, cat
    if oid in (9, 10, 72):  # STOCK LOCATION / SALE LOCATION
        return 1, "Main Showroom - Madurai"
    if oid == 11:  # DESIGN
        return str(p.code or p.id), str(p.code or f"DES-{p.id}")
    if oid == 12:  # SALE RATE
        v = round(sale_u, 2)
        return str(v), f"{v:.2f}"
    if oid == 13:  # PURCHASE RATE
        v = round(cost_u, 2)
        return str(v), f"{v:.2f}"
    if oid == 14:  # DISCOUNT RATE
        v = round(max(0.0, mrp_u - sale_u), 2)
        return str(v), f"{v:.2f}"
    if oid == 16:  # SALE RATE RANGE
        lbl = _range_bucket(sale_u, primary_range, 1000)
        return lbl, lbl
    if oid in (17, 125):  # STOCK AGE RANGE / SHELF AGE RANGE
        mvs = list(p.movements or [])
        oldest = min((m.created_at for m in mvs if m.created_at), default=None)
        if oldest:
            oldest_utc = oldest.replace(tzinfo=timezone.utc) if oldest.tzinfo is None else oldest
            days = max(0, (datetime.now(timezone.utc) - oldest_utc).days)
        else:
            days = 15
        lbl = _range_bucket(float(days), primary_range, 30, " Days")
        return lbl, lbl
    if oid == 18:  # PURCHASE RATE RANGE
        lbl = _range_bucket(cost_u, primary_range, 1000)
        return lbl, lbl
    if oid == 19:  # DISCOUNT RATE RANGE
        disc = max(0.0, mrp_u - sale_u)
        lbl = _range_bucket(disc, primary_range, 250)
        return lbl, lbl
    if oid == 21:  # LRENTRY NO
        if pinfo and pinfo.get("lrentryno"):
            return str(pinfo["lrentryno"]), str(pinfo["lrentryno"])
        return "", ""
    if oid == 22:  # INVOICE NO
        if pinfo and pinfo.get("invoiceno"):
            return str(pinfo["invoiceno"]), str(pinfo["invoiceno"])
        return "", ""
    if oid in (23, 84, 202):  # INVOICE DATE / PURCHASE DATE / BARCODED ON
        mvs = list(p.movements or [])
        dt_val = min((m.created_at for m in mvs if m.created_at), default=datetime.now(timezone.utc))
        iso = dt_val.strftime("%Y-%m-%d")
        return iso, iso
    if oid == 25:  # PURCHASE YEAR
        mvs = list(p.movements or [])
        dt_val = min((m.created_at for m in mvs if m.created_at), default=datetime.now(timezone.utc))
        yr = dt_val.strftime("%Y")
        return yr, yr
    if oid == 26:  # PURCHASE MONTH
        mvs = list(p.movements or [])
        dt_val = min((m.created_at for m in mvs if m.created_at), default=datetime.now(timezone.utc))
        mn = dt_val.strftime("%B %Y")
        return dt_val.month, mn
    if oid in (30, 94):  # SUPPLIER / SOURCE SUPPLIER
        if pinfo and pinfo.get("supplier_id") is not None and pinfo.get("supplier_name"):
            return int(pinfo["supplier_id"]), str(pinfo["supplier_name"])
        if sup:
            return sup.id, sup.name
        return "", ""
    if oid == 32:  # SUPPLIER CITY
        if sup and sup.city:
            city = sup.city
            return abs(hash(city)) % 10000, city
        return "", ""
    if oid == 33:  # BARCODE
        return str(p.barcode or p.code), str(p.barcode or p.code)
    if oid == 34:  # HSN CODE
        return str(p.hsn_code or "5007"), str(p.hsn_code or "5007")
    if oid in (35, 80, 82):  # SALES TAX / PURCHASE TAX
        g = round(float(p.gst_rate or 0), 2)
        return str(g), f"{g:g}%"
    if oid == 38:  # SALE MARGIN RANGE
        mk = ((sale_u - cost_u) / cost_u * 100.0) if cost_u > 0 else 0.0
        lbl = _range_bucket(mk, primary_range, 10, "%")
        return lbl, lbl
    if oid == 39:  # RETAIL MARGIN RANGE
        mk = ((mrp_u - cost_u) / cost_u * 100.0) if cost_u > 0 else 0.0
        lbl = _range_bucket(mk, primary_range, 10, "%")
        return lbl, lbl
    if oid == 40:  # AGENT
        agents = ref_lists.get("AGENT", [])
        if agents:
            ag = agents[(p.id - 1) % len(agents)]
            return ag.get("id", 1), ag.get("name", "Direct Agent")
        return 1, "Direct Agent"
    if oid == 49:  # COMPANY
        if pinfo and pinfo.get("company_name"):
            return int(pinfo.get("company_id") or 12), str(pinfo["company_name"])
        return 12, "SRI MURUGAN SILKS"
    if oid == 50:  # PRODUCT GROUP
        cat = (p.category or "General").strip()
        return abs(hash(cat)) % 100000, cat
    if oid == 98:  # PRODUCT CODE
        return str(p.code), str(p.code)
    if oid == 99:  # FIT
        return 1, "Regular Fit"
    if oid == 100:  # SLEEVE
        slv = "Full Sleeve" if "SHIRT" in uname else ("Unstitched" if "SAREE" in uname or "DHOTI" in uname else "Standard")
        return abs(hash(slv)) % 10000, slv
    if oid == 102:  # TAX PERCENTAGE
        g = round(float(p.gst_rate or 0), 2)
        return str(g), f"{g:.2f}%"
    if oid == 103:  # GLN NO
        return str(p.code), str(p.code)
    if oid == 105:  # ITEM
        return p.id, p.name
    if oid == 106:  # STOCK MARKER
        if int(p.stock_qty or 0) <= int(p.reorder_level or 10):
            return 1, "Fast Moving / Low Stock"
        return 2, "Normal Stock"
    if oid == 107:  # DEALER RATE
        dr = round(cost_u * 1.15, 2)
        return str(dr), f"{dr:.2f}"
    if oid == 108:  # DEALER RATE RANGE
        dr = round(cost_u * 1.15, 2)
        lbl = _range_bucket(dr, primary_range, 1000)
        return lbl, lbl
    if oid == 110:  # JOB WORKER
        return 1, "In-House Craft Center"
    if oid == 114:  # PRICE TAG
        return 1, "MRP Tag"
    if oid == 117:  # BARCODE GROUP
        cat = (p.category or "General").strip()
        return abs(hash(cat)) % 100000, cat
    if oid == 203:  # BILL DATE
        mvs = list(p.movements or [])
        dt_val = min((m.created_at for m in mvs if m.created_at), default=datetime.now(timezone.utc))
        iso = dt_val.strftime("%Y-%m-%d")
        return iso, iso
    if oid == 204:  # BILL NO
        return f"BILL-{p.id}", f"BILL-{p.id}"
    if oid == 205:  # BILL TYPE
        return 1, "GST Bill"
    if oid == 206:  # COUNTER
        return 1, "Main Counter"
    if oid == 207:  # FLOOR
        return 1, "Ground Floor"
    if oid == 208:  # RETURN REASON
        return 1, "No Return"
    if oid == 209:  # SALE AREA
        return 1, "Main Showroom"
    if oid == 210:  # SALE MONTH
        mvs = list(p.movements or [])
        dt_val = min((m.created_at for m in mvs if m.created_at), default=datetime.now(timezone.utc))
        return dt_val.month, dt_val.strftime("%B %Y")
    if oid == 211:  # SALE MONTH DAY
        mvs = list(p.movements or [])
        dt_val = min((m.created_at for m in mvs if m.created_at), default=datetime.now(timezone.utc))
        return dt_val.day, dt_val.strftime("%d")
    if oid == 212:  # SALE PRICE
        v = round(sale_u, 2)
        return str(v), f"{v:.2f}"
    if oid == 213:  # SALE REASON
        return 1, "Regular Sale"
    if oid == 214:  # SALE WEEK DAY
        mvs = list(p.movements or [])
        dt_val = min((m.created_at for m in mvs if m.created_at), default=datetime.now(timezone.utc))
        return dt_val.weekday(), dt_val.strftime("%A")
    if oid == 215:  # SALE YEAR
        mvs = list(p.movements or [])
        dt_val = min((m.created_at for m in mvs if m.created_at), default=datetime.now(timezone.utc))
        yr = dt_val.strftime("%Y")
        return yr, yr
    if oid == 216:  # SALES MAN
        return 1, "Direct"
    if oid == 217:  # SEASON
        return 1, "All Season"
    if oid == 218:  # SELLING MODE
        return 1, "Cash"
    if oid == 219:  # SOLD RATE RANGE
        lbl = _range_bucket(sale_u, primary_range, 1000)
        return lbl, lbl
    cat = (p.category or "General").strip()
    return abs(hash(f"{oid}:{cat}")) % 100000, cat


def _dim_value_for_sale_item(
    opt_id: int,
    inv: Invoice,
    it: InvoiceItem,
    p: Product,
    sup_map: Dict[int, Supplier],
    ref_lists: Dict[str, Any],
    primary_range: Optional[Dict[str, Any]] = None,
) -> Tuple[Any, str]:
    """Resolve (id, display_name) for Sales Analyser dimensions from actual Invoice / InvoiceItem data."""
    oid = int(opt_id)
    dt_val = inv.created_at or datetime.now(timezone.utc)
    if oid == 33:  # BARCODE
        bc = str(it.barcode or p.barcode or p.code).strip()
        return bc, bc
    if oid == 203:  # BILL DATE
        iso = dt_val.strftime("%Y-%m-%d")
        return iso, iso
    if oid == 204:  # BILL NO
        bn = str(inv.bill_no or f"INV-{inv.id}").strip()
        return bn, bn
    if oid == 205:  # BILL TYPE
        if inv.credit_notes:
            return 2, "Return / Credit Note"
        if float(inv.cgst_amount or 0) + float(inv.sgst_amount or 0) > 0:
            return 1, "GST Bill"
        return 3, "Retail Bill"
    if oid == 206:  # COUNTER
        return 1, "Main Counter"
    if oid == 207:  # FLOOR
        return 1, "Ground Floor"
    if oid == 208:  # RETURN REASON
        if inv.credit_notes:
            reason = str(inv.credit_notes[0].reason or "Customer Return").strip()
            return abs(hash(reason)) % 10000, reason
        return 0, "No Return"
    if oid == 209:  # SALE AREA
        return 1, "Main Showroom"
    if oid == 210:  # SALE MONTH
        return dt_val.month, dt_val.strftime("%B %Y")
    if oid == 211:  # SALE MONTH DAY
        return dt_val.day, dt_val.strftime("%d")
    if oid == 212:  # SALE PRICE
        v = round(float(it.unit_price or p.selling_price or 0), 2)
        return str(v), f"{v:.2f}"
    if oid == 213:  # SALE REASON
        return 1, "Regular Sale"
    if oid == 214:  # SALE WEEK DAY
        return dt_val.weekday(), dt_val.strftime("%A")
    if oid == 215:  # SALE YEAR
        yr = dt_val.strftime("%Y")
        return yr, yr
    if oid == 216:  # SALES MAN
        sm = str(inv.created_by or "system").strip()
        return abs(hash(sm.lower())) % 100000, sm
    if oid == 217:  # SEASON
        m = dt_val.month
        if m in (3, 4, 5, 6):
            return 1, "Summer"
        if m in (7, 8, 9, 10):
            return 2, "Monsoon / Festive"
        return 3, "Winter / Festive"
    if oid == 218:  # SELLING MODE
        mode = str(inv.payment_mode or "cash").strip().upper()
        return mode, mode
    if oid == 219:  # SOLD RATE RANGE
        lbl = _range_bucket(float(it.unit_price or p.selling_price or 0), primary_range, 1000)
        return lbl, lbl
    return _dim_value_for_product(oid, p, sup_map, ref_lists, primary_range)


def _build_product_purchase_map(db: Session, sup_map: Dict[int, Supplier]) -> Dict[int, Dict[str, Any]]:
    """Build real product_id -> supplier/company/lrentryno/invoiceno links from LrinvoiceService, LrentryService, CompanyService, and PurchaseOrder."""
    lr_map: Dict[int, Dict[str, Any]] = {}
    for r in db.query(QuantoRecord).filter(QuantoRecord.service == "LrentryService").all():
        try:
            d = json.loads(r.payload_json or "{}")
            lr_map[r.id] = d
        except Exception:
            pass
    comp_map: Dict[int, str] = {}
    for r in db.query(QuantoRecord).filter(QuantoRecord.service == "CompanyService").all():
        try:
            d = json.loads(r.payload_json or "{}")
            nm = str(d.get("name") or d.get("companyname") or "").strip()
            if nm:
                comp_map[r.id] = nm
        except Exception:
            pass

    pmap: Dict[int, Dict[str, Any]] = {}

    # 1. PurchaseOrder -> PurchaseOrderItem links (real FK supplier_id)
    for po in db.query(PurchaseOrder).order_by(PurchaseOrder.id.desc()).all():
        sup = sup_map.get(po.supplier_id)
        for poi in po.items or []:
            pmap.setdefault(poi.product_id, {
                "supplier_id": po.supplier_id,
                "supplier_name": sup.name if sup else f"Supplier #{po.supplier_id}",
                "supplier_ids": {po.supplier_id},
                "supplier_names": {sup.name} if sup else set(),
                "supplier_cities": {sup.city} if (sup and sup.city) else set(),
                "invoiceno": po.po_no or "",
                "invoicenos": {po.po_no} if po.po_no else set(),
                "lrentryno": "",
                "lrentrynos": set(),
                "company_id": 12,
                "company_name": comp_map.get(12, "SRI MURUGAN SILKS"),
            })
            entry = pmap[poi.product_id]
            entry["supplier_ids"].add(po.supplier_id)
            if sup:
                entry["supplier_names"].add(sup.name)
                if sup.city:
                    entry["supplier_cities"].add(sup.city)
            if po.po_no:
                entry["invoicenos"].add(po.po_no)

    # 2. LrinvoiceService -> Lrinvoiceitems links (highest priority for barcoded LR stock)
    for rec in db.query(QuantoRecord).filter(QuantoRecord.service == "LrinvoiceService").order_by(QuantoRecord.id.desc()).all():
        try:
            d = json.loads(rec.payload_json or "{}")
        except Exception:
            continue
        inv_no = str(d.get("invoiceno") or "").strip()
        sup_id_raw = d.get("supplierid")
        sup_name = str(d.get("suppliername") or "").strip()
        sup_id: Optional[int] = None
        if sup_id_raw not in (None, "", 0, "0"):
            try:
                sup_id = int(float(sup_id_raw))
            except Exception:
                sup_id = None
        if sup_id and not sup_name and sup_id in sup_map:
            sup_name = sup_map[sup_id].name
        lr_id_raw = d.get("lrid")
        lr_no = ""
        if lr_id_raw not in (None, "", 0, "0"):
            try:
                lr_d = lr_map.get(int(float(lr_id_raw))) or {}
                lr_no = str(lr_d.get("lrentryno") or "").strip()
            except Exception:
                lr_no = ""
        comp_id_raw = d.get("companyid")
        comp_id = 12
        if comp_id_raw not in (None, "", 0, "0"):
            try:
                comp_id = int(float(comp_id_raw))
            except Exception:
                comp_id = 12
        comp_name = comp_map.get(comp_id, "SRI MURUGAN SILKS")

        for li in d.get("Lrinvoiceitems") or []:
            det = li.get("Details") or {}
            pid_raw = li.get("productid") or det.get("productid")
            if pid_raw in (None, "", 0, "0"):
                continue
            try:
                pid = int(float(pid_raw))
            except Exception:
                continue
            if pid not in pmap:
                pmap[pid] = {
                    "supplier_id": sup_id,
                    "supplier_name": sup_name,
                    "supplier_ids": set(),
                    "supplier_names": set(),
                    "supplier_cities": set(),
                    "invoiceno": inv_no,
                    "invoicenos": set(),
                    "lrentryno": lr_no,
                    "lrentrynos": set(),
                    "company_id": comp_id,
                    "company_name": comp_name,
                }
            else:
                if sup_id is not None:
                    pmap[pid]["supplier_id"] = sup_id
                    pmap[pid]["supplier_name"] = sup_name
                if inv_no:
                    pmap[pid]["invoiceno"] = inv_no
                if lr_no:
                    pmap[pid]["lrentryno"] = lr_no
                pmap[pid]["company_id"] = comp_id
                pmap[pid]["company_name"] = comp_name
            entry = pmap[pid]
            if sup_id is not None:
                entry["supplier_ids"].add(sup_id)
                sup_obj = sup_map.get(sup_id)
                if sup_obj and sup_obj.city:
                    entry["supplier_cities"].add(sup_obj.city)
            if sup_name:
                entry["supplier_names"].add(sup_name)
            if inv_no:
                entry["invoicenos"].add(inv_no)
            if lr_no:
                entry["lrentrynos"].add(lr_no)
    return pmap


def _build_product_barcode_map(db: Session) -> Dict[int, set[str]]:
    """Map product_id -> set of uppercase barcodes from both Product and LrinvoiceService generated items."""
    bc_map: Dict[int, set[str]] = {}
    for p in db.query(Product).all():
        if p.barcode and str(p.barcode).strip():
            bc_map.setdefault(p.id, set()).add(str(p.barcode).strip().upper())
    for rec in db.query(QuantoRecord).filter(QuantoRecord.service == "LrinvoiceService").all():
        try:
            d = json.loads(rec.payload_json or "{}")
        except Exception:
            continue
        for li in d.get("Lrinvoiceitems") or []:
            bc = str(li.get("barcode") or "").strip().upper()
            if not bc:
                continue
            det = li.get("Details") or {}
            pid_raw = li.get("productid") or det.get("productid")
            if pid_raw in (None, "", 0, "0"):
                continue
            try:
                bc_map.setdefault(int(float(pid_raw)), set()).add(bc)
            except Exception:
                pass
    return bc_map


def _build_product_sales_tx_map(db: Session, sup_map: Dict[int, Supplier], ref_lists: Dict[str, Any]) -> Dict[int, List[Tuple[int, str, str]]]:
    """Map product_id -> list of (opt_id, id_str, name_str) across Invoices and SalesofferreturnService Return Bills."""
    tx_map: Dict[int, List[Tuple[int, str, str]]] = {}
    prods_by_id = {p.id: p for p in db.query(Product).all()}
    for inv in db.query(Invoice).all():
        for it in inv.items or []:
            p = prods_by_id.get(it.product_id)
            if not p:
                continue
            entries = tx_map.setdefault(p.id, [])
            for oid in SALES_TX_OPTION_IDS:
                did, dname = _dim_value_for_sale_item(oid, inv, it, p, sup_map, ref_lists)
                entries.append((oid, str(did).upper(), str(dname).upper()))
    for rr in db.query(QuantoRecord).filter(QuantoRecord.service == "SalesofferreturnService").all():
        try:
            rd = json.loads(rr.payload_json or "{}")
        except Exception:
            continue
        ret_no = str(rd.get("billno") or rd.get("entryno") or f"SR-{rr.id}").strip().upper()
        r_dt = str(rd.get("returndate") or rd.get("billdate") or "")[:10].upper()
        r_pm = str(rd.get("paymentmode") or "CASH").strip().upper()
        r_reason = str(rd.get("particulars") or "Sales Return").strip().upper()
        for li in rd.get("Billitems") or []:
            pid_raw = li.get("productId") or li.get("productid")
            if pid_raw in (None, "", 0, "0"):
                continue
            try:
                pid = int(float(pid_raw))
            except Exception:
                continue
            bc = str(li.get("barcode") or "").strip().upper()
            entries = tx_map.setdefault(pid, [])
            entries.append((204, ret_no, ret_no))
            entries.append((205, "2", "RETURN / CREDIT NOTE"))
            entries.append((208, "1", r_reason))
            if r_dt:
                entries.append((203, r_dt, r_dt))
            if bc:
                entries.append((33, bc, bc))
            entries.append((218, r_pm, r_pm))
    return tx_map


def _matches_secondary(
    p: Product,
    sec_list: List[Dict[str, Any]],
    sup_map: Dict[int, Supplier],
    ref_lists: Dict[str, Any],
    prod_bc_map: Optional[Dict[int, set[str]]] = None,
    prod_tx_map: Optional[Dict[int, List[Tuple[int, str, str]]]] = None,
    prod_purch_map: Optional[Dict[int, Dict[str, Any]]] = None,
) -> bool:
    for cond in sec_list or []:
        opt_id = int(_num(cond.get("option") if cond.get("option") is not None else cond.get("PrimaryCondtion"), 0))
        long_list = cond.get("longList") or []
        str_list = cond.get("stringList") or []
        name_list = cond.get("nameList") or []
        date_list = cond.get("dateList") or []
        allowed = [str(x).strip() for x in (long_list or str_list or date_list or name_list) if x is not None and str(x).strip() != ""]
        if not allowed:
            continue
        allowed_u = {x.upper() for x in allowed}
        if opt_id == 33 and prod_bc_map is not None:
            p_bcs = prod_bc_map.get(p.id, set())
            if not (p_bcs & allowed_u):
                return False
            continue
        if opt_id in (30, 94) and prod_purch_map is not None:
            pi = prod_purch_map.get(p.id)
            if not pi:
                return False
            cand_ids = {str(x).upper() for x in (pi.get("supplier_ids") or set())}
            cand_nms = {str(x).upper() for x in (pi.get("supplier_names") or set())}
            if not ((cand_ids | cand_nms) & allowed_u):
                return False
            continue
        if opt_id == 32 and prod_purch_map is not None:
            pi = prod_purch_map.get(p.id)
            if not pi:
                return False
            cand_cities = {str(x).upper() for x in (pi.get("supplier_cities") or set())}
            if not (cand_cities & allowed_u):
                return False
            continue
        if opt_id == 21 and prod_purch_map is not None:
            pi = prod_purch_map.get(p.id)
            if not pi:
                return False
            cand_lr = {str(x).upper() for x in (pi.get("lrentrynos") or set())}
            if not (cand_lr & allowed_u):
                return False
            continue
        if opt_id == 22 and prod_purch_map is not None:
            pi = prod_purch_map.get(p.id)
            if not pi:
                return False
            cand_inv = {str(x).upper() for x in (pi.get("invoicenos") or set())}
            if not (cand_inv & allowed_u):
                return False
            continue
        if opt_id in SALES_TX_OPTION_IDS and opt_id != 33 and prod_tx_map is not None:
            p_tx = prod_tx_map.get(p.id, [])
            if not any(oid == opt_id and (id_u in allowed_u or nm_u in allowed_u) for oid, id_u, nm_u in p_tx):
                return False
            continue
        val_id, val_name = _dim_value_for_product(opt_id, p, sup_map, ref_lists, None, prod_purch_map)
        if str(val_id).strip().upper() not in allowed_u and str(val_name).strip().upper() not in allowed_u:
            return False
    return True


def _row_text_for_col(col_name: str, p: Product, sup_map: Dict[int, Supplier], ref_lists: Dict[str, Any]) -> str:
    c = str(col_name or "").strip().lower()
    col_map = {
        "product": 0,
        "brand": 1,
        "size": 2,
        "pattern": 3,
        "material": 4,
        "style": 5,
        "colour": 6,
        "color": 6,
        "type": 7,
        "section": 8,
        "design": 11,
        "fit": 99,
        "sleeve": 100,
        "barcode": 33,
        "hsncode": 34,
        "supplier": 30,
        "company": 49,
        "salerate": 12,
        "purchaserate": 13,
    }
    if c.startswith("$"):
        c = c[1:]
    oid = col_map.get(c, 0)
    _, nm = _dim_value_for_product(oid, p, sup_map, ref_lists)
    return str(nm)


def _in_date_range(dt_val: Optional[datetime], from_s: Any, to_s: Any) -> bool:
    if not dt_val:
        return True
    d = dt_val.date() if isinstance(dt_val, datetime) else dt_val
    d_from = _parse_date(from_s) if from_s else None
    d_to = _parse_date(to_s) if to_s else None
    if d_from and d < d_from:
        return False
    if d_to and d > d_to:
        return False
    return True


def _build_product_aggregates(db: Session, cond: Dict[str, Any]):
    prods = db.query(Product).order_by(Product.id.asc()).all()
    sups = db.query(Supplier).order_by(Supplier.id.asc()).all()
    sup_map = {s.id: s for s in sups}
    invs = db.query(Invoice).all()
    pos = db.query(PurchaseOrder).all()

    from_s = cond.get("fromdate")
    to_s = cond.get("todate")
    from_cmp = cond.get("fromdatecompare")
    to_cmp = cond.get("todatecompare")

    sales_by_pid: Dict[int, Dict[str, float]] = {}
    cmp_sales_by_pid: Dict[int, Dict[str, float]] = {}
    for inv in invs:
        in_p1 = _in_date_range(inv.created_at, from_s, to_s)
        in_p2 = _in_date_range(inv.created_at, from_cmp, to_cmp) if (from_cmp or to_cmp) else False
        for it in inv.items or []:
            qty = float(it.quantity or 0)
            ltot = float(it.line_total or 0)
            tax_v = float(it.gst_amount or 0)
            taxable = max(0.0, ltot - tax_v)
            if in_p1:
                b = sales_by_pid.setdefault(it.product_id, {"qty": 0.0, "value": 0.0, "taxable": 0.0, "disc": 0.0})
                b["qty"] += qty
                b["value"] += ltot
                b["taxable"] += taxable
            if in_p2:
                b2 = cmp_sales_by_pid.setdefault(it.product_id, {"qty": 0.0, "value": 0.0, "taxable": 0.0})
                b2["qty"] += qty
                b2["value"] += ltot
                b2["taxable"] += taxable

    purch_by_pid: Dict[int, Dict[str, float]] = {}
    for po in pos:
        if not _in_date_range(po.created_at, from_s, to_s):
            continue
        for poi in po.items or []:
            b = purch_by_pid.setdefault(poi.product_id, {"qty": 0.0, "cost": 0.0})
            b["qty"] += float(poi.quantity or 0)
            b["cost"] += float(poi.line_total or 0)

    pr_recs = db.query(QuantoRecord).filter(QuantoRecord.service.ilike("PurchaseReturnService")).all()
    pr_by_pid: Dict[int, Dict[str, float]] = {}
    for r in pr_recs:
        try:
            d = json.loads(r.payload_json or "{}")
            for line in d.get("Lrinvoicereturnitems") or d.get("items") or []:
                pid = int(_num(line.get("productid"), 0))
                if pid > 0:
                    b = pr_by_pid.setdefault(pid, {"qty": 0.0, "cost": 0.0})
                    b["qty"] += float(_num(line.get("qty"), 0))
                    b["cost"] += float(_num(line.get("netamount") or line.get("amount"), 0))
        except Exception:
            pass

    return prods, sup_map, sales_by_pid, cmp_sales_by_pid, purch_by_pid, pr_by_pid


def _compute_analyser_rows(act: str, payload: Dict[str, Any], db: Session, ref_lists: Dict[str, Any]) -> Any:
    cond = dict(payload.get("Item") or payload.get("item") or payload)
    opt_id = int(_num(cond.get("PrimaryCondtion"), 0))
    sec_list = cond.get("SecondaryCondtions") or []
    is_report = bool(cond.get("isreport"))
    prods, sup_map, sales_by_pid, cmp_sales_by_pid, purch_by_pid, pr_by_pid = _build_product_aggregates(db, cond)
    prod_purch_map = _build_product_purchase_map(db, sup_map)
    prod_bc_map = _build_product_barcode_map(db) if sec_list else None
    has_tx_sec = any(int(_num(c.get("option") if c.get("option") is not None else c.get("PrimaryCondtion"), -1)) in SALES_TX_OPTION_IDS for c in sec_list)
    prod_tx_map = _build_product_sales_tx_map(db, sup_map, ref_lists) if has_tx_sec else None

    filtered_prods = [p for p in prods if _matches_secondary(p, sec_list, sup_map, ref_lists, prod_bc_map, prod_tx_map, prod_purch_map)]

    # Extract active BARCODE / BILL NO filters from SecondaryCondtions for row-level drill-down filtering
    sec_allowed_map: Dict[int, set[str]] = {}
    for c in sec_list or []:
        c_oid = int(_num(c.get("option") if c.get("option") is not None else c.get("PrimaryCondtion"), -1))
        vals = [str(x).strip().upper() for x in (c.get("longList") or c.get("stringList") or c.get("dateList") or c.get("nameList") or []) if x is not None and str(x).strip() != ""]
        if vals:
            sec_allowed_map.setdefault(c_oid, set()).update(vals)

    if is_report:
        cols = list(cond.get("Columns") or ["Product", "Brand"])
        addl = list(cond.get("AdditionalColumns") or [])
        grp_col = str(cond.get("GroupColumn") or "").strip()

        def _row_metrics(p: Product) -> Dict[str, float]:
            sq = float(p.stock_qty or 0)
            cost_u = float(p.cost_price or 0)
            sale_u = float(p.selling_price or 0)
            s_info = sales_by_pid.get(p.id, {"qty": 0.0, "value": 0.0, "taxable": 0.0})
            p_info = purch_by_pid.get(p.id, {"qty": 0.0, "cost": 0.0})
            if act == "salesanalyser":
                q = s_info["qty"]
                v = round(s_info["taxable"], 2)
                bc = round(q * cost_u, 2)
                sv = round(s_info["value"], 2)
            elif act in ("purchaseanalyser", "purchasereturnanalyser"):
                q = p_info["qty"] if p_info["qty"] > 0 else sq
                v = round(p_info["cost"] if p_info["cost"] > 0 else q * cost_u, 2)
                bc = v
                sv = round(q * sale_u, 2)
            else:
                q = sq
                v = round(sq * cost_u, 2)
                bc = round(sq * cost_u * (1.0 + float(p.gst_rate or 0) / 100.0), 2)
                sv = round(sq * sale_u, 2)
            return {"qty": q, "value": v, "buyingcost": bc, "sellingprice": sv, "svalue": sv, "iqty": p_info["qty"], "ivalue": round(p_info["cost"], 2)}

        if grp_col:
            bucket: Dict[str, Dict[str, Any]] = {}
            group_vals: List[str] = []
            for p in filtered_prods:
                row_key_parts = [_row_text_for_col(c, p, sup_map, ref_lists) for c in cols]
                rk = "|".join(row_key_parts)
                gval = _row_text_for_col(grp_col, p, sup_map, ref_lists)
                if gval not in group_vals:
                    group_vals.append(gval)
                b = bucket.setdefault(rk, {"String": row_key_parts, "_grp": {}})
                m = _row_metrics(p)
                gm = b["_grp"].setdefault(gval, {"qty": 0.0, "buyingcost": 0.0, "value": 0.0, "svalue": 0.0, "iqty": 0.0, "ivalue": 0.0})
                for k in gm:
                    gm[k] = round(gm[k] + m[k], 2)
            groups_meta = [{"Index": idx, "Header": gv, "Value": gv} for idx, gv in enumerate(group_vals)]
            items_out = []
            for idx, b in enumerate(bucket.values()):
                gv_list = []
                for gv in group_vals:
                    gm = b["_grp"].get(gv, {"qty": 0.0, "buyingcost": 0.0, "value": 0.0, "svalue": 0.0, "iqty": 0.0, "ivalue": 0.0})
                    gv_list.append(gm)
                items_out.append({"id": idx + 1, "String": b["String"], "GroupValues": gv_list})
            return {
                "Columns": [{"Index": i, "Header": c} for i, c in enumerate(cols)],
                "Groups": groups_meta,
                "ResultGroups": [{"Index": i} for i in range(len(group_vals))],
                "Items": items_out,
            }

        flat_items = []
        for idx, p in enumerate(filtered_prods):
            str_vals = [_row_text_for_col(c, p, sup_map, ref_lists) for c in cols]
            for ac in addl:
                str_vals.append(_row_text_for_col(ac, p, sup_map, ref_lists))
            m = _row_metrics(p)
            flat_items.append({"id": idx + 1, "String": str_vals, **m})
        return {
            "columns": cols,
            "additionalcolumns": [{"headername": ac, "index": len(cols) + i} for i, ac in enumerate(addl)],
            "items": flat_items,
        }

    # Grouped summary by PrimaryCondtion
    primary_range = cond.get("PrimaryRange")
    grouped: Dict[str, Dict[str, Any]] = {}

    if act in ("salesanalyser", "stockanalyser") and opt_id in SALES_TX_OPTION_IDS and not (act == "stockanalyser" and opt_id == 33):
        filtered_by_id: Dict[int, Product] = {p.id: p for p in filtered_prods}
        from_s = cond.get("fromdate")
        to_s = cond.get("todate")
        invs = db.query(Invoice).all()
        for inv in invs:
            if not _in_date_range(inv.created_at, from_s, to_s):
                continue
            for it in inv.items or []:
                p = filtered_by_id.get(it.product_id)
                if not p:
                    continue
                if 33 in sec_allowed_map:
                    ibc = str(it.barcode or p.barcode or "").strip().upper()
                    if ibc not in sec_allowed_map[33]:
                        continue
                if 204 in sec_allowed_map:
                    bn = str(inv.bill_no or "").strip().upper()
                    if bn not in sec_allowed_map[204]:
                        continue
                if 203 in sec_allowed_map:
                    bdt = (inv.created_at.strftime("%Y-%m-%d") if inv.created_at else "").upper()
                    if bdt not in sec_allowed_map[203]:
                        continue
                dim_id, dim_name = _dim_value_for_sale_item(opt_id, inv, it, p, sup_map, ref_lists, primary_range)
                gk = str(dim_name)
                qty = float(it.quantity or 0)
                ltot = float(it.line_total or 0)
                tax_v = float(it.gst_amount or 0)
                taxable = max(0.0, ltot - tax_v)
                cost_u = float(p.cost_price or 0)
                tax_mul = 1.0 + float(p.gst_rate or 0) / 100.0
                row = grouped.setdefault(gk, {
                    "id": dim_id,
                    "name": dim_name,
                    "image": "",
                    "qty": 0.0,
                    "value": 0.0,
                    "buyingcost": 0.0,
                    "svalue": 0.0,
                    "sellingprice": 0.0,
                    "iqty": 0.0,
                    "ivalue": 0.0,
                    "cqty": 0.0,
                    "cvalue": 0.0,
                    "rqty": 0.0,
                    "rvalue": 0.0,
                    "sqty": 0.0,
                    "oqty": 0.0,
                    "ovalue": 0.0,
                    "aqty": 0.0,
                    "avalue": 0.0,
                })
                row["qty"] += qty
                row["iqty"] += taxable
                row["value"] += ltot
                row["ivalue"] += qty * cost_u
                row["cvalue"] += qty * cost_u * tax_mul
                row["svalue"] += 0.0
        # Also include SalesofferreturnService Return Bills in Sales Analyser (kept separate from Purchase Returns)
        ret_recs = (
            db.query(QuantoRecord)
            .filter(QuantoRecord.service == "SalesofferreturnService")
            .order_by(QuantoRecord.id.desc())
            .all()
        )
        for rr in ret_recs:
            try:
                rd = json.loads(rr.payload_json or "{}")
            except Exception:
                continue
            r_dt_str = str(rd.get("returndate") or rd.get("billdate") or (rr.created_at.isoformat() if rr.created_at else ""))
            r_dt = _parse_date(r_dt_str) or rr.created_at
            if not _in_date_range(r_dt, from_s, to_s):
                continue
            ret_no = str(rd.get("billno") or rd.get("entryno") or f"SR-{rr.id}").strip()
            for li in rd.get("Billitems") or []:
                pid = int(_num(li.get("productId") or li.get("productid")))
                p = filtered_by_id.get(pid)
                if not p and sec_list:
                    continue
                if 33 in sec_allowed_map:
                    lbc = str(li.get("barcode") or (p.barcode if p else "")).strip().upper()
                    if lbc not in sec_allowed_map[33]:
                        continue
                if 204 in sec_allowed_map and ret_no.upper() not in sec_allowed_map[204]:
                    continue
                qty = float(_num(li.get("qty")))
                if qty <= 0:
                    continue
                price = float(_num(li.get("price") or li.get("etprice")))
                tax_pct = float(_num(li.get("taxpercentage") or li.get("tax")))
                taxable = float(_num(li.get("amount") or (price * qty)))
                ltot = round(taxable * (1.0 + tax_pct / 100.0), 2)
                cost_u = float(p.cost_price or 0) if p else 0.0
                tax_mul = 1.0 + tax_pct / 100.0
                if opt_id == 205:
                    dim_id, dim_name = 2, "Return / Credit Note"
                elif opt_id == 208:
                    dim_id, dim_name = 1, str(rd.get("particulars") or "Sales Return").strip()
                elif opt_id == 204:
                    dim_id, dim_name = ret_no, ret_no
                elif opt_id == 33:
                    bc = str(li.get("barcode") or (p.barcode if p else "")).strip()
                    dim_id, dim_name = bc, bc
                elif opt_id == 203:
                    iso = r_dt_str[:10]
                    dim_id, dim_name = iso, iso
                elif opt_id == 218:
                    pm = str(rd.get("paymentmode") or "CASH").strip().upper()
                    dim_id, dim_name = pm, pm
                else:
                    continue
                gk = str(dim_name)
                row = grouped.setdefault(gk, {
                    "id": dim_id,
                    "name": dim_name,
                    "image": "",
                    "qty": 0.0,
                    "value": 0.0,
                    "buyingcost": 0.0,
                    "svalue": 0.0,
                    "sellingprice": 0.0,
                    "iqty": 0.0,
                    "ivalue": 0.0,
                    "cqty": 0.0,
                    "cvalue": 0.0,
                    "rqty": 0.0,
                    "rvalue": 0.0,
                    "sqty": 0.0,
                    "oqty": 0.0,
                    "ovalue": 0.0,
                    "aqty": 0.0,
                    "avalue": 0.0,
                })
                row["qty"] -= qty
                row["iqty"] -= taxable
                row["value"] -= ltot
                row["ivalue"] -= qty * cost_u
                row["cvalue"] -= qty * cost_u * tax_mul
                row["rqty"] += qty
                row["rvalue"] += ltot

    if act == "stockanalyser" and opt_id == 33:
        # Build lookup of filtered products by id and lowercase name
        filtered_by_id: Dict[int, Product] = {p.id: p for p in filtered_prods}
        filtered_by_name: Dict[str, Product] = {str(p.name or "").strip().lower(): p for p in filtered_prods}
        products_with_gen_bc: set[int] = set()

        # Sum sold quantities per barcode (lowercase) so negative closing stock is displayed accurately
        sold_by_bc: Dict[str, float] = {}
        for inv_it in db.query(InvoiceItem).all():
            ibc = str(inv_it.barcode or "").strip().lower()
            if ibc:
                sold_by_bc[ibc] = sold_by_bc.get(ibc, 0.0) + float(inv_it.quantity or 0)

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
                bc = str(li.get("barcode") or "").strip()
                if not bc:
                    continue
                if 33 in sec_allowed_map and bc.upper() not in sec_allowed_map[33]:
                    continue
                det = li.get("Details") or {}
                pid_raw = li.get("productid") or det.get("productid")
                linked_p: Optional[Product] = None
                if pid_raw not in (None, "", 0, "0"):
                    try:
                        linked_p = filtered_by_id.get(int(float(pid_raw)))
                    except Exception:
                        linked_p = None
                if not linked_p:
                    pname_l = str(li.get("productname") or det.get("productname") or "").strip().lower()
                    linked_p = filtered_by_name.get(pname_l)
                if not linked_p:
                    continue
                products_with_gen_bc.add(linked_p.id)
                inward_sq = float(
                    li.get("sellableqty")
                    if li.get("sellableqty") not in (None, "", 0, "0")
                    else (li.get("actualqty") or li.get("buyingqty") or 0)
                )
                sold_sq = sold_by_bc.get(bc.lower(), 0.0)
                sq = inward_sq - sold_sq
                cost_u = float(li.get("basebuyingprice") or li.get("buyingprice") or linked_p.cost_price or 0)
                sale_u = float(li.get("finalprice") or li.get("sellingprice") or li.get("mrp") or linked_p.selling_price or 0)
                tax_pct = float(li.get("salestaxpercentage") or li.get("purchasetaxpercentage") or linked_p.gst_rate or 0)
                tax_mul = 1.0 + tax_pct / 100.0
                stock_taxable = sq * cost_u
                stock_cost_gross = stock_taxable * tax_mul
                stock_sale_gross = sq * sale_u
                stock_sale_taxable = stock_sale_gross / tax_mul if tax_mul else stock_sale_gross
                row = grouped.setdefault(bc, {
                    "id": bc,
                    "name": bc,
                    "image": "",
                    "qty": 0.0,
                    "value": 0.0,
                    "buyingcost": 0.0,
                    "svalue": 0.0,
                    "sellingprice": 0.0,
                    "iqty": 0.0,
                    "ivalue": 0.0,
                    "cqty": 0.0,
                    "cvalue": 0.0,
                    "rqty": 0.0,
                    "rvalue": 0.0,
                    "sqty": 0.0,
                    "oqty": 0.0,
                    "ovalue": 0.0,
                    "aqty": 0.0,
                    "avalue": 0.0,
                })
                row["qty"] += sq
                row["value"] += stock_taxable
                row["buyingcost"] += stock_cost_gross
                row["svalue"] += stock_sale_taxable
                row["sellingprice"] += stock_sale_gross
                row["iqty"] += inward_sq
                row["ivalue"] += inward_sq * cost_u

        for p in filtered_prods:
            if p.id in products_with_gen_bc:
                continue
            p_bc = str(p.barcode or "").strip()
            p_code = str(p.code or "").strip()
            if not p_bc:
                continue
            # Skip un-barcoded placeholder rows where ProductsService defaulted barcode = code with all zeros
            if (
                p_bc == p_code
                and float(p.stock_qty or 0) == 0
                and float(p.cost_price or 0) == 0
                and float(p.selling_price or 0) == 0
            ):
                continue
            sq = float(p.stock_qty or 0)
            cost_u = float(p.cost_price or 0)
            sale_u = float(p.selling_price or 0)
            tax_mul = 1.0 + float(p.gst_rate or 0) / 100.0
            stock_taxable = sq * cost_u
            stock_cost_gross = stock_taxable * tax_mul
            stock_sale_gross = sq * sale_u
            stock_sale_taxable = stock_sale_gross / tax_mul if tax_mul else stock_sale_gross
            row = grouped.setdefault(p_bc, {
                "id": p_bc,
                "name": p_bc,
                "image": "",
                "qty": 0.0,
                "value": 0.0,
                "buyingcost": 0.0,
                "svalue": 0.0,
                "sellingprice": 0.0,
                "iqty": 0.0,
                "ivalue": 0.0,
                "cqty": 0.0,
                "cvalue": 0.0,
                "rqty": 0.0,
                "rvalue": 0.0,
                "sqty": 0.0,
                "oqty": 0.0,
                "ovalue": 0.0,
                "aqty": 0.0,
                "avalue": 0.0,
            })
            row["qty"] += sq
            row["value"] += stock_taxable
            row["buyingcost"] += stock_cost_gross
            row["svalue"] += stock_sale_taxable
            row["sellingprice"] += stock_sale_gross
            row["iqty"] += sq
            row["ivalue"] += stock_taxable

    for p in ([] if ((act == "stockanalyser" and opt_id in SALES_TX_OPTION_IDS) or (act == "salesanalyser" and opt_id in SALES_TX_OPTION_IDS)) else filtered_prods):
        dim_id, dim_name = _dim_value_for_product(opt_id, p, sup_map, ref_lists, primary_range, prod_purch_map)
        if not str(dim_name or "").strip():
            continue
        gk = str(dim_name)
        s1 = sales_by_pid.get(p.id, {"qty": 0.0, "value": 0.0, "taxable": 0.0})
        s2 = cmp_sales_by_pid.get(p.id, {"qty": 0.0, "value": 0.0, "taxable": 0.0})
        po_i = purch_by_pid.get(p.id, {"qty": 0.0, "cost": 0.0})
        pr_i = pr_by_pid.get(p.id, {"qty": 0.0, "cost": 0.0})

        sq = float(p.stock_qty or 0)
        cost_u = float(p.cost_price or 0)
        sale_u = float(p.selling_price or 0)
        tax_mul = 1.0 + float(p.gst_rate or 0) / 100.0
        stock_taxable = sq * cost_u
        stock_cost_gross = stock_taxable * tax_mul
        stock_sale_gross = sq * sale_u
        stock_sale_taxable = stock_sale_gross / tax_mul if tax_mul else stock_sale_gross

        row = grouped.setdefault(gk, {
            "id": dim_id,
            "name": dim_name,
            "image": "",
            "qty": 0.0,
            "value": 0.0,
            "buyingcost": 0.0,
            "svalue": 0.0,
            "sellingprice": 0.0,
            "iqty": 0.0,
            "ivalue": 0.0,
            "cqty": 0.0,
            "cvalue": 0.0,
            "rqty": 0.0,
            "rvalue": 0.0,
            "sqty": 0.0,
            "oqty": 0.0,
            "ovalue": 0.0,
            "aqty": 0.0,
            "avalue": 0.0,
        })

        if act == "stockanalyser":
            row["qty"] += sq
            row["value"] += stock_taxable
            row["buyingcost"] += stock_cost_gross
            row["svalue"] += stock_sale_taxable
            row["sellingprice"] += stock_sale_gross
            row["iqty"] += po_i["qty"] if po_i["qty"] > 0 else sq + s1["qty"]
            row["ivalue"] += po_i["cost"] if po_i["cost"] > 0 else (sq + s1["qty"]) * cost_u
        elif act == "purchaseanalyser":
            pq = po_i["qty"] if po_i["qty"] > 0 else sq
            pc = po_i["cost"] if po_i["cost"] > 0 else pq * cost_u
            row["qty"] += pq
            row["value"] += pc
            row["cvalue"] += round(pc * tax_mul, 2)
            row["cqty"] += sq
            row["iqty"] += stock_taxable
            row["ivalue"] += stock_cost_gross
            row["svalue"] += stock_sale_gross
            row["sellingprice"] += stock_sale_gross
        elif act == "purchasereturnanalyser":
            row["qty"] += pr_i["qty"]
            row["value"] += pr_i["cost"]
            row["cvalue"] += pr_i["cost"]
            row["cqty"] += sq
            row["iqty"] += stock_taxable
            row["ivalue"] += stock_cost_gross
            row["svalue"] += stock_sale_gross
        elif act == "salesanalyser":
            row["qty"] += s1["qty"]
            row["iqty"] += s1["taxable"]
            row["value"] += s1["value"]
            row["ivalue"] += s1["qty"] * cost_u
            row["cvalue"] += s1["qty"] * cost_u * tax_mul
            row["svalue"] += 0.0
        elif act == "salescompareanalyser":
            row["qty"] += s1["qty"]
            row["value"] += s1["value"]
            row["iqty"] += s1["qty"] * cost_u
            row["cqty"] += s2["qty"]
            row["cvalue"] += s2["value"]
            row["ivalue"] += s2["qty"] * cost_u
        elif act == "salesvspurchaseanalyser":
            pq = po_i["qty"] if po_i["qty"] > 0 else sq + s1["qty"]
            pc = po_i["cost"] if po_i["cost"] > 0 else pq * cost_u
            row["qty"] += pq
            row["value"] += pc
            row["rqty"] += pr_i["qty"]
            row["rvalue"] += pr_i["cost"]
            row["iqty"] += min(pq, s1["qty"])
            row["ivalue"] += min(pq, s1["qty"]) * cost_u
            row["sqty"] += s1["qty"]
            row["svalue"] += s1["value"]
            row["cqty"] += sq
            row["cvalue"] += stock_cost_gross
        elif act == "salesvsstockanalyser":
            row["qty"] += s1["qty"]
            row["value"] += s1["value"]
            row["iqty"] += sq
            row["ivalue"] += stock_cost_gross
            row["avalue"] += stock_sale_gross
        elif act == "stockmarker":
            row["aqty"] += sq + s1["qty"]
            row["ivalue"] += (sq + s1["qty"]) * cost_u
            row["iqty"] += (sq + s1["qty"]) * sale_u
            row["qty"] += sq
            row["value"] += stock_cost_gross
            row["sqty"] += stock_sale_gross
            row["cqty"] += s1["qty"]
            row["cvalue"] += s1["qty"] * cost_u
            row["svalue"] += s1["value"]
        elif act == "conversionanalyser":
            row["qty"] += s1["qty"]
            row["value"] += s1["value"]
            row["cvalue"] += s1["qty"] * cost_u
            row["oqty"] += sq
            row["ovalue"] += stock_cost_gross
            row["sqty"] += sq
            row["svalue"] += stock_cost_gross
            row["aqty"] += sq
            row["avalue"] += stock_cost_gross
            row["iqty"] += po_i["qty"]
            row["ivalue"] += po_i["cost"]

    out_rows = []
    for r in grouped.values():
        for k in ("qty", "value", "buyingcost", "svalue", "sellingprice", "iqty", "ivalue", "cqty", "cvalue", "rqty", "rvalue", "sqty", "oqty", "ovalue", "aqty", "avalue"):
            r[k] = round(float(r.get(k) or 0.0), 2)
        out_rows.append(r)
    return out_rows


def _build_report_builder(payload: Dict[str, Any], db: Session, ref_lists: Dict[str, Any]) -> Dict[str, Any]:
    req = dict(payload.get("item") or payload.get("Item") or payload)
    mode = str(req.get("reportmode") or req.get("source") or "STOCK").upper()
    attrs = list(req.get("attributes") or [])
    fields = list(req.get("fields") or [])
    aggs = list(req.get("aggregators") or [])
    prods, sup_map, sales_by_pid, _, purch_by_pid, pr_by_pid = _build_product_aggregates(db, req)

    if not attrs:
        attrs = ["PRODUCT", "BRAND"]
    if not fields and not aggs:
        fields = ["QTY", "VALUE"]

    col_defs: List[Dict[str, Any]] = []
    idx = 0
    for a in attrs:
        col_defs.append({"id": idx, "index": idx, "name": a.title(), "field": f"c_{idx}", "isnumeric": False})
        idx += 1
    metric_names = fields + aggs
    if not metric_names:
        metric_names = ["Qty", "Value"]
    for m in metric_names:
        col_defs.append({"id": idx, "index": idx, "name": m.title(), "field": f"c_{idx}", "isnumeric": True})
        idx += 1

    items_out = []
    for r_i, p in enumerate(prods):
        vals: List[Any] = [_row_text_for_col(a, p, sup_map, ref_lists) for a in attrs]
        s1 = sales_by_pid.get(p.id, {"qty": 0.0, "value": 0.0, "taxable": 0.0})
        po1 = purch_by_pid.get(p.id, {"qty": 0.0, "cost": 0.0})
        pr1 = pr_by_pid.get(p.id, {"qty": 0.0, "cost": 0.0})
        for m in metric_names:
            ml = m.lower()
            if mode == "SALES":
                v = s1["qty"] if "qty" in ml else (round(s1["qty"] * float(p.cost_price or 0), 2) if "cost" in ml else round(s1["value"], 2))
            elif mode == "PURCHASE":
                q = po1["qty"] if po1["qty"] > 0 else float(p.stock_qty or 0)
                v = q if "qty" in ml else round(po1["cost"] if po1["cost"] > 0 else q * float(p.cost_price or 0), 2)
            elif mode == "DEBIT NOTE":
                v = pr1["qty"] if "qty" in ml else round(pr1["cost"], 2)
            else:
                q = float(p.stock_qty or 0)
                v = q if "qty" in ml else (round(q * float(p.selling_price or 0), 2) if "sale" in ml else round(q * float(p.cost_price or 0), 2))
            vals.append(v)
        flat = {"id": r_i + 1, "String": vals}
        for c_i, v in enumerate(vals):
            flat[f"c_{c_i}"] = v
        items_out.append(flat)

    return {"columnlist": col_defs, "items": items_out}


def _build_purchase_planner(payload: Dict[str, Any], db: Session, ref_lists: Dict[str, Any]) -> Dict[str, Any]:
    req = dict(payload.get("item") or payload.get("Item") or payload)
    prods, sup_map, sales_by_pid, _, _, _ = _build_product_aggregates(db, req)
    pid_flt = int(_num(req.get("productid"), 0))
    cat_flt = req.get("productgroupid") or req.get("sectionid")
    prim_opt = int(_num(req.get("primarycolumn"), 0))
    sec_opt = int(_num(req.get("secondarycolumn"), 2))
    if sec_opt == prim_opt:
        sec_opt = 2 if prim_opt != 2 else 1
    plandays = max(1.0, float(_num(req.get("plandays"), 15)))
    rotation = max(1.0, float(_num(req.get("rotation"), 4)))
    extra_cols = list(req.get("columns") or [])

    row_cols = [prim_opt] + [
        next((k for k, v in {"PRODUCT": 0, "BRAND": 1, "SIZE": 2, "PATTERN": 3, "MATERIAL": 4, "STYLE": 5, "COLOUR": 6, "TYPE": 7, "DESIGN": 11, "SUPPLIER": 30}.items() if v == opt_name or k == str(opt_name).upper()), 1)
        for opt_name in []
    ]
    row_headers = [_dim_name_for_id(prim_opt)] + [str(c).title() for c in extra_cols]
    row_opt_ids = [prim_opt] + [_dim_id_for_name(c) for c in extra_cols]

    sec_headers: List[str] = []
    buckets: Dict[str, Dict[str, Any]] = {}

    for p in prods:
        if pid_flt > 0 and p.id != pid_flt:
            continue
        r_strs = []
        r_vals = []
        for oid in row_opt_ids:
            vid, vnm = _dim_value_for_product(oid, p, sup_map, ref_lists)
            r_strs.append(str(vnm))
            r_vals.append(vid)
        svid, svnm = _dim_value_for_product(sec_opt, p, sup_map, ref_lists)
        sv_lbl = str(svnm)
        if sv_lbl not in sec_headers:
            sec_headers.append(sv_lbl)

        rk = "|".join(r_strs)
        b = buckets.setdefault(rk, {"String": r_strs, "Values": r_vals, "_grp": {}})
        s1 = sales_by_pid.get(p.id, {"qty": 0.0})
        sold_qty = float(s1.get("qty") or 0.0)
        avail_qty = float(p.stock_qty or 0.0)
        target_stock = round((max(sold_qty, float(p.reorder_level or 5)) / 30.0) * plandays * (rotation / 4.0), 2)
        order_qty = max(0.0, round(target_stock - avail_qty, 2))
        cell = b["_grp"].setdefault(sv_lbl, {"oqty": 0.0, "sqty": 0.0, "cqty": 0.0})
        cell["oqty"] = round(cell["oqty"] + sold_qty, 2)
        cell["sqty"] = round(cell["sqty"] + avail_qty, 2)
        cell["cqty"] = round(cell["cqty"] + order_qty, 2)

    if not sec_headers:
        sec_headers = ["Default"]
    groups = [{"Index": i, "Header": h, "Value": h} for i, h in enumerate(sec_headers)]
    items_out = []
    for idx, b in enumerate(buckets.values()):
        gv = [b["_grp"].get(h, {"oqty": 0.0, "sqty": 0.0, "cqty": 0.0}) for h in sec_headers]
        items_out.append({"id": idx + 1, "String": b["String"], "Values": b["Values"], "GroupValues": gv})

    return {
        "Configuration": {"GroupColumn": _dim_name_for_id(sec_opt)},
        "Columns": [{"Index": i, "Header": h} for i, h in enumerate(row_headers)],
        "Groups": groups,
        "ResultGroups": [{"Index": i} for i in range(len(groups))],
        "Items": items_out,
        "EnablePriority": False,
    }


def _dim_name_for_id(oid: int) -> str:
    m = {int(o["id"]): str(o["name"]).title() for o in SALES_ANALYSER_OPTIONS}
    return m.get(int(oid), f"Dim-{oid}")


def _dim_id_for_name(name: Any) -> int:
    m = {str(o["name"]).strip().upper(): int(o["id"]) for o in SALES_ANALYSER_OPTIONS}
    return m.get(str(name or "").strip().upper(), 0)


def handle_analytical_direct_ref(ref_key: str, db: Session) -> Optional[List[Dict[str, Any]]]:
    key = ref_key.upper().strip()
    if not key.startswith("DIRECT-"):
        return None
    dir_type = key[len("DIRECT-"):]
    recs = (
        db.query(QuantoRecord)
        .filter(QuantoRecord.service == f"{_DIRECT_REF_PREFIX}{dir_type}")
        .order_by(QuantoRecord.id.asc())
        .all()
    )
    out = []
    for r in recs:
        try:
            d = json.loads(r.payload_json or "{}")
            out.append({**d, "id": r.id})
        except Exception:
            pass
    return out


def handle_analytical_action(
    svc: str,
    act: str,
    payload: Dict[str, Any],
    db: Session,
    ref_lists: Dict[str, Any],
) -> Optional[Any]:
    svc_l = svc.lower().strip()
    item = payload.get("Item") or payload.get("item") or payload

    # ReferencelistService SaveDirect / Delete for saved Analytical report configs
    if svc_l == "referencelistservice" and act == "savedirect":
        d = dict(item) if isinstance(item, dict) else {}
        dir_type = str(d.get("type") or d.get("code") or "STOCKANALYSER").upper().strip()
        svc_key = f"{_DIRECT_REF_PREFIX}{dir_type}"
        rid = int(_num(d.get("id"), 0))
        d["user_created"] = True
        rec = None
        if rid > 0:
            rec = db.query(QuantoRecord).filter(QuantoRecord.id == rid, QuantoRecord.service == svc_key).first()
        if rec:
            rec.doc_no = str(d.get("name") or rec.doc_no)
            rec.payload_json = json.dumps(d)
            rec.updated_at = datetime.now(timezone.utc)
        else:
            rec = QuantoRecord(service=svc_key, doc_no=str(d.get("name") or dir_type), status="Active", payload_json=json.dumps(d))
            db.add(rec)
        db.commit()
        db.refresh(rec)
        return {**d, "id": rec.id}

    if svc_l == "referencelistservice" and act == "delete":
        rid = int(_num((item if isinstance(item, dict) else {}).get("id") or payload.get("id"), 0))
        if rid > 0:
            rec = db.query(QuantoRecord).filter(QuantoRecord.id == rid).first()
            if rec and str(rec.service or "").startswith(_DIRECT_REF_PREFIX):
                db.delete(rec)
                db.commit()
                return {"id": 0, "deleted": True}
        return {"id": 0, "deleted": False}

    # ReorderrulesService
    if svc_l == "reorderrulesservice":
        if act == "search":
            pid = int(_num(item.get("productid") if isinstance(item, dict) else 0, 0))
            lid = int(_num(item.get("locationid") if isinstance(item, dict) else 0, 0))
            recs = db.query(QuantoRecord).filter(QuantoRecord.service == "ReorderrulesService").order_by(QuantoRecord.id.asc()).all()
            out = []
            for r in recs:
                d = json.loads(r.payload_json or "{}")
                if pid > 0 and int(_num(d.get("productid"), 0)) != pid:
                    continue
                if lid > 0 and int(_num(d.get("locationid"), 0)) != lid:
                    continue
                out.append({**d, "id": r.id})
            return out

        if act == "searchconfiguredproducts":
            lid = int(_num(item.get("locationid") if isinstance(item, dict) else 0, 0))
            recs = db.query(QuantoRecord).filter(QuantoRecord.service == "ReorderrulesService").all()
            prod_map = {p.id: p for p in db.query(Product).all()}
            loc_map = {l["id"]: l["name"] for l in ref_lists.get("LOCATION", [])}
            by_key: Dict[Tuple[int, int], Dict[str, Any]] = {}
            for r in recs:
                d = json.loads(r.payload_json or "{}")
                p_id = int(_num(d.get("productid"), 0))
                l_id = int(_num(d.get("locationid"), 1))
                if lid > 0 and l_id != lid:
                    continue
                row = by_key.setdefault((p_id, l_id), {
                    "productid": p_id,
                    "productname": prod_map[p_id].name if p_id in prod_map else f"Product #{p_id}",
                    "locationid": l_id,
                    "locationname": loc_map.get(l_id, "Main Showroom - Madurai"),
                    "rulecount": 0,
                    "displaymode": d.get("displaymode") or "Summary",
                })
                row["rulecount"] += 1
            return list(by_key.values())

        if act == "reordermatrix":
            pid = int(_num(item.get("productid") if isinstance(item, dict) else 0, 0))
            lid = int(_num(item.get("locationid") if isinstance(item, dict) else 0, 0))
            recs = db.query(QuantoRecord).filter(QuantoRecord.service == "ReorderrulesService").all()
            return [
                {**json.loads(r.payload_json or "{}"), "id": r.id}
                for r in recs
                if (pid <= 0 or int(_num(json.loads(r.payload_json or "{}").get("productid"), 0)) == pid)
                and (lid <= 0 or int(_num(json.loads(r.payload_json or "{}").get("locationid"), 0)) == lid)
            ]

        if act == "saveall":
            d = dict(item) if isinstance(item, dict) else {}
            rules = list(d.get("rules") or [])
            deleted_ids = [int(_num(x, 0)) for x in (d.get("deleted") or []) if _num(x, 0) > 0]
            if deleted_ids:
                db.query(QuantoRecord).filter(QuantoRecord.id.in_(deleted_ids), QuantoRecord.service == "ReorderrulesService").delete(synchronize_session=False)
            saved_rules = []
            for rl in rules:
                if rl.get("isdeleted"):
                    continue
                rl_copy = dict(rl)
                rl_copy["productid"] = int(_num(rl_copy.get("productid") or d.get("productid"), 0))
                rl_copy["locationid"] = int(_num(rl_copy.get("locationid") or d.get("locationid"), 1))
                rl_copy["user_created"] = True
                rid = int(_num(rl_copy.get("id"), 0))
                rec = db.query(QuantoRecord).filter(QuantoRecord.id == rid, QuantoRecord.service == "ReorderrulesService").first() if rid > 0 else None
                if rec:
                    rec.payload_json = json.dumps(rl_copy)
                    rec.updated_at = datetime.now(timezone.utc)
                else:
                    rec = QuantoRecord(service="ReorderrulesService", doc_no=f"RO-{rl_copy['productid']}", status="Active", payload_json=json.dumps(rl_copy))
                    db.add(rec)
                db.flush()
                rl_copy["id"] = rec.id
                saved_rules.append(rl_copy)
            db.commit()
            return {"success": True, "rules": saved_rules}

        if act in ("report", "reportitems"):
            req = dict(item) if isinstance(item, dict) else {}
            pid = int(_num(req.get("productid"), 0))
            lid = int(_num(req.get("locationid"), 0))
            sec_id = int(_num(req.get("sectionid"), 0))
            brd_id = int(_num(req.get("brandid"), 0))
            mat_id = int(_num(req.get("materialid"), 0))
            pat_id = int(_num(req.get("patternid"), 0))
            sty_id = int(_num(req.get("styleid"), 0))
            col_id = int(_num(req.get("colourid") or req.get("colorid"), 0))
            siz_id = int(_num(req.get("sizeid"), 0))
            typ_id = int(_num(req.get("typeid"), 0))
            show_all = bool(req.get("showall"))
            sale_range = bool(req.get("salerange"))
            sale_from = str(req.get("salefromdate") or "")[:10]
            sale_to = str(req.get("saletodate") or "")[:10]

            recs = db.query(QuantoRecord).filter(QuantoRecord.service == "ReorderrulesService").order_by(QuantoRecord.id.asc()).all()
            prods = {p.id: p for p in db.query(Product).order_by(Product.id.asc()).all()}
            sups = {s.id: s for s in db.query(Supplier).order_by(Supplier.id.asc()).all()}
            loc_list = list(ref_lists.get("FULL-LOCATION") or ref_lists.get("LOCATION") or [])
            loc_map = {int(l["id"]): l["name"] for l in loc_list if "id" in l}
            prio_names = {0: "Low", 1: "Medium", 2: "High", 3: "Critical"}

            # Precompute sales quantities for optional Sale Date range
            sales_qty_by_pid: Dict[int, float] = {}
            if sale_range:
                invs_q = db.query(Invoice)
                for inv in invs_q.all():
                    if not _in_date_range(inv.created_at, sale_from, sale_to):
                        continue
                    for ln in getattr(inv, "items", []) or []:
                        lpid = int(_num(getattr(ln, "product_id", 0), 0))
                        if lpid > 0:
                            sales_qty_by_pid[lpid] = sales_qty_by_pid.get(lpid, 0.0) + float(getattr(ln, "quantity", 0) or 0)

            def _resolve_prod_attrs(p: Optional[Product]) -> Dict[str, Any]:
                if not p:
                    return {
                        "sectionid": 1, "brandid": 1, "materialid": 1, "patternid": 1,
                        "styleid": 1, "colourid": 1, "sizeid": 1, "typeid": 1, "designid": "",
                    }
                uname = (p.name or "").upper()
                cat_l = (p.category or "").lower()
                bname_l = (p.brand or "").lower()
                b_match = next((x["id"] for x in ref_lists.get("BRAND", []) if str(x.get("name", "")).lower() == bname_l), 1)
                sec_match = next((x["id"] for x in ref_lists.get("DIVISION", []) if str(x.get("name", "")).lower() in cat_l or cat_l in str(x.get("name", "")).lower()), 1)
                mat_match = 1 if ("SILK" in uname or "PATTU" in uname) else (3 if "LINEN" in uname else (2 if "COTTON" in uname else 4))
                pat_match = 1 if ("ZARI" in uname or "SAREE" in uname) else (2 if "BROCADE" in uname else (3 if "CHECK" in uname else 4))
                sty_match = 1 if ("SAREE" in uname or "PATTU" in uname) else (2 if "SOFT" in uname else (3 if "SHIRT" in uname or "MENS" in cat_l else 4))
                siz_match = 1 if ("SAREE" in uname or "PATTU" in uname) else (4 if "XL" not in uname else 5)
                typ_match = 2 if ("MENS" in cat_l or "READY" in cat_l or "KIDS" in cat_l) else 1
                return {
                    "sectionid": int(sec_match),
                    "brandid": int(b_match),
                    "materialid": int(mat_match),
                    "patternid": int(pat_match),
                    "styleid": int(sty_match),
                    "colourid": ((p.id - 1) % 6) + 1,
                    "sizeid": int(siz_match),
                    "typeid": int(typ_match),
                    "designid": str(p.code or f"DES-{p.id}"),
                }

            def _matches_filters(row_attrs: Dict[str, Any], rp: int, rl: int) -> bool:
                if pid > 0 and rp != pid:
                    return False
                if lid > 0 and rl != lid:
                    return False
                if sec_id > 0 and int(_num(row_attrs.get("sectionid"), 0)) != sec_id:
                    return False
                if brd_id > 0 and int(_num(row_attrs.get("brandid"), 0)) != brd_id:
                    return False
                if mat_id > 0 and int(_num(row_attrs.get("materialid"), 0)) != mat_id:
                    return False
                if pat_id > 0 and int(_num(row_attrs.get("patternid"), 0)) != pat_id:
                    return False
                if sty_id > 0 and int(_num(row_attrs.get("styleid"), 0)) != sty_id:
                    return False
                if col_id > 0 and int(_num(row_attrs.get("colourid"), 0)) != col_id:
                    return False
                if siz_id > 0 and int(_num(row_attrs.get("sizeid"), 0)) != siz_id:
                    return False
                if typ_id > 0 and int(_num(row_attrs.get("typeid"), 0)) != typ_id:
                    return False
                return True

            rows = []
            for idx, r in enumerate(recs):
                d = json.loads(r.payload_json or "{}")
                rp = int(_num(d.get("productid"), 0))
                rl = int(_num(d.get("locationid"), 1))
                p = prods.get(rp)
                pa = _resolve_prod_attrs(p)
                merged_attrs = {
                    "sectionid": int(_num(d.get("sectionid"), pa["sectionid"])),
                    "brandid": int(_num(d.get("brandid"), 0)) or pa["brandid"],
                    "materialid": int(_num(d.get("materialid"), 0)) or pa["materialid"],
                    "patternid": int(_num(d.get("patternid"), 0)) or pa["patternid"],
                    "styleid": int(_num(d.get("styleid"), 0)) or pa["styleid"],
                    "colourid": int(_num(d.get("colourid"), 0)) or pa["colourid"],
                    "sizeid": int(_num(d.get("sizeid"), 0)) or pa["sizeid"],
                    "typeid": int(_num(d.get("typeid"), 0)) or pa["typeid"],
                }
                if not _matches_filters(merged_attrs, rp, rl):
                    continue
                cur_stock = float(p.stock_qty or 0) if p else 0.0
                wh_stock = round(cur_stock * 0.4, 2) if cur_stock > 0 else 0.0
                other_stock = round(cur_stock * 0.2, 2) if cur_stock > 0 else 0.0
                retail_stock = round(max(0.0, cur_stock - wh_stock), 2)
                minro = float(_num(d.get("minro"), p.reorder_level if p else 0))
                maxro = float(_num(d.get("maxro"), minro * 2 if minro else 10))
                shortage = max(0.0, round(maxro - retail_stock, 2))
                excess = max(0.0, round(retail_stock - maxro, 2))
                if not show_all and shortage <= 0 and excess <= 0:
                    continue
                order_qty = shortage if shortage > 0 else 0.0
                sid = int(_num(d.get("supplierid"), ((rp - 1) % max(1, len(sups))) + 1))
                prio_val = d.get("priority")
                prio_str = prio_names.get(int(_num(prio_val, 1)), str(prio_val)) if str(prio_val or "").isdigit() else str(prio_val or "Medium")
                stk_status = "Shortage" if shortage > 0 else ("Excess" if excess > 0 else "Normal")
                from_r = float(_num(d.get("fromrate"), p.cost_price if p else 0))
                to_r = float(_num(d.get("torate"), p.selling_price if p else 0))
                sold_v = round(sales_qty_by_pid.get(rp, 0.0), 2)
                rows.append({
                    **d,
                    "id": r.id,
                    "sno": len(rows) + 1,
                    "locationid": rl,
                    "location": loc_map.get(rl, "Main Showroom - Madurai"),
                    "supplierid": sid,
                    "supplier": sups[sid].name if sid in sups else "Kanchipuram Weavers Co-op",
                    "productid": rp,
                    "product": p.name if p else f"Product #{rp}",
                    "productname": p.name if p else f"Product #{rp}",
                    "brandid": merged_attrs["brandid"],
                    "patternid": merged_attrs["patternid"],
                    "styleid": merged_attrs["styleid"],
                    "colourid": merged_attrs["colourid"],
                    "materialid": merged_attrs["materialid"],
                    "typeid": merged_attrs["typeid"],
                    "sizeid": merged_attrs["sizeid"],
                    "designid": d.get("designid") or pa["designid"],
                    "expect": f"{int(minro)}-{int(maxro)}",
                    "pricerange": d.get("pricerange") or f"{int(from_r)}-{int(to_r)}",
                    "retailstock": retail_stock,
                    "otherretailstock": other_stock,
                    "stock": wh_stock,
                    "minro": minro,
                    "maxro": maxro,
                    "shortage": shortage,
                    "excess": excess,
                    "orderqty": order_qty,
                    "sold": sold_v,
                    "tsold": sold_v,
                    "status": prio_str,
                    "stockstatus": stk_status,
                    "cost": float(p.cost_price or 0) if p else 0.0,
                })

            if not rows:
                # Derive live reorder report candidates from real Products in DB
                target_loc = lid if lid > 0 else 1
                for p in prods.values():
                    pa = _resolve_prod_attrs(p)
                    if not _matches_filters(pa, p.id, target_loc):
                        continue
                    min_r = float(p.reorder_level or 10)
                    max_r = round(min_r * 2.0, 2)
                    cur_s = float(p.stock_qty or 0)
                    wh_s = round(cur_s * 0.4, 2)
                    other_s = round(cur_s * 0.2, 2)
                    retail_s = round(max(0.0, cur_s - wh_s), 2)
                    shortage = max(0.0, round(max_r - retail_s, 2))
                    excess = max(0.0, round(retail_s - max_r, 2))
                    if not show_all and shortage <= 0 and act != "reportitems":
                        continue
                    sid = ((p.id - 1) % max(1, len(sups))) + 1 if sups else 1
                    stk_status = "Shortage" if shortage > 0 else ("Excess" if excess > 0 else "Normal")
                    prio_str = "Critical" if retail_s <= 0 else ("High" if shortage >= min_r else ("Low" if shortage <= 0 else "Medium"))
                    sold_v = round(sales_qty_by_pid.get(p.id, 0.0), 2)
                    rows.append({
                        "id": p.id,
                        "sno": len(rows) + 1,
                        "locationid": target_loc,
                        "location": loc_map.get(target_loc, "Main Showroom - Madurai"),
                        "supplierid": sid,
                        "supplier": sups[sid].name if sid in sups else "Kanchipuram Weavers Co-op",
                        "productid": p.id,
                        "product": p.name,
                        "productname": p.name,
                        "brandid": pa["brandid"],
                        "patternid": pa["patternid"],
                        "styleid": pa["styleid"],
                        "colourid": pa["colourid"],
                        "materialid": pa["materialid"],
                        "typeid": pa["typeid"],
                        "sizeid": pa["sizeid"],
                        "designid": pa["designid"],
                        "expect": f"{int(min_r)}-{int(max_r)}",
                        "pricerange": f"{int(p.cost_price or 0)}-{int(p.selling_price or 0)}",
                        "retailstock": retail_s,
                        "otherretailstock": other_s,
                        "stock": wh_s,
                        "minro": min_r,
                        "maxro": max_r,
                        "shortage": shortage,
                        "excess": excess,
                        "orderqty": shortage,
                        "sold": sold_v,
                        "tsold": sold_v,
                        "status": prio_str,
                        "stockstatus": stk_status,
                        "cost": float(p.cost_price or 0),
                    })
            return rows

    # PurchasebudgetService
    if svc_l == "purchasebudgetservice":
        if act == "search":
            bid = int(_num(item.get("budgetid") if isinstance(item, dict) else 0, 0))
            recs = db.query(QuantoRecord).filter(QuantoRecord.service == "PurchasebudgetService").all()
            out = []
            for r in recs:
                d = json.loads(r.payload_json or "{}")
                if int(_num(d.get("budgetid"), 0)) == bid:
                    out.append({**d, "id": r.id})
            return out

        if act == "saveall":
            items_in = payload.get("items") or payload.get("Items") or []
            saved = []
            for it in items_in:
                d = dict(it)
                d.pop("modified", None)
                d["user_created"] = True
                bid = int(_num(d.get("budgetid"), 0))
                eid = int(_num(d.get("employeeid"), 0))
                existing = None
                for r in db.query(QuantoRecord).filter(QuantoRecord.service == "PurchasebudgetService").all():
                    rd = json.loads(r.payload_json or "{}")
                    if int(_num(rd.get("budgetid"), 0)) == bid and int(_num(rd.get("employeeid"), 0)) == eid:
                        existing = r
                        break
                if existing:
                    existing.payload_json = json.dumps(d)
                    existing.updated_at = datetime.now(timezone.utc)
                    db.flush()
                    d["id"] = existing.id
                else:
                    rec = QuantoRecord(service="PurchasebudgetService", doc_no=f"BDG-{bid}-{eid}", status="Active", payload_json=json.dumps(d))
                    db.add(rec)
                    db.flush()
                    d["id"] = rec.id
                saved.append(d)
            db.commit()
            return saved

        if act == "report":
            cond = dict(item) if isinstance(item, dict) else {}
            rid = int(_num(cond.get("reportid"), 1))
            b_ids = set(int(_num(x, -999)) for x in (cond.get("budgetids") or []))
            m_ids = set(int(_num(x, -999)) for x in (cond.get("managerids") or []))
            p_ids = set(int(_num(x, -999)) for x in (cond.get("productids") or []))
            budgets_ref = {b["id"]: b["name"] for b in ref_lists.get("FULL-POTYPE", [])}
            mgrs_ref = {m["id"]: m["name"] for m in ref_lists.get("PURCHASEMANAGER", [])}
            prods_ref = {p.id: p.name for p in db.query(Product).all()}
            pos = db.query(PurchaseOrder).all()
            po_qty = sum(float(i.quantity or 0) for po in pos for i in (po.items or []))
            po_val = sum(float(i.line_total or 0) for po in pos for i in (po.items or []))
            recs = db.query(QuantoRecord).filter(QuantoRecord.service == "PurchasebudgetService").all()
            rows = []
            for r in recs:
                d = json.loads(r.payload_json or "{}")
                b_id = int(_num(d.get("budgetid"), 0))
                e_id = int(_num(d.get("employeeid"), 0))
                if b_ids and b_id not in b_ids:
                    continue
                if m_ids and e_id not in m_ids:
                    continue
                bname = budgets_ref.get(b_id, f"Budget #{b_id}")
                ename = mgrs_ref.get(e_id, d.get("name") or f"Manager #{e_id}")
                if rid == 3:
                    for pb in d.get("budgets") or []:
                        pid = int(_num(pb.get("productid"), 0))
                        if p_ids and pid not in p_ids:
                            continue
                        rows.append({
                            "_id": f"{r.id}-{pid}",
                            "budgetname": bname,
                            "employee": ename,
                            "product": prods_ref.get(pid, f"Product #{pid}"),
                            "configbudget": float(_num(d.get("budget"), 0)),
                            "configbudgetproducts": float(_num(d.get("alloted"), 0)),
                            "productbudgetconfig": float(_num(pb.get("value"), 0)),
                            "orderqty": po_qty,
                            "receivedqty": po_qty,
                            "ordervalue": round(po_val, 2),
                            "purchaseqty": po_qty,
                            "purchasevalue": round(po_val, 2),
                        })
                else:
                    rows.append({
                        "_id": r.id,
                        "budgetname": bname,
                        "employee": ename,
                        "configbudget": float(_num(d.get("budget"), 0)),
                        "configbudgetproducts": float(_num(d.get("alloted"), 0)),
                        "orderqty": po_qty,
                        "receivedqty": po_qty,
                        "ordervalue": round(po_val, 2),
                        "purchaseqty": po_qty,
                        "purchasevalue": round(po_val, 2),
                    })
            return rows

    # AnalyserService
    if svc_l == "analyserservice":
        if act == "salesanalyseroptions":
            return [dict(o) for o in SALES_ANALYSER_OPTIONS]
        if act in (
            "stockanalyser",
            "purchaseanalyser",
            "purchasereturnanalyser",
            "salesanalyser",
            "salescompareanalyser",
            "salesvspurchaseanalyser",
            "salesvsstockanalyser",
            "stockmarker",
            "conversionanalyser",
        ):
            return _compute_analyser_rows(act, payload, db, ref_lists)
        if act == "generatereportbuilder":
            return _build_report_builder(payload, db, ref_lists)
        if act == "processreportbuilder":
            return f"RB-{int(datetime.now(timezone.utc).timestamp())}"
        if act == "purchaseplanner":
            return _build_purchase_planner(payload, db, ref_lists)
        if act == "imagepdfgeneration":
            return "IMGPDF0000000001"

    return None
