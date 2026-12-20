import json
import re
from typing import Any, Dict, List, Tuple

from fastapi import HTTPException
from sqlalchemy.orm import Session

from .models import AttributeItem, AuditLog, Product, QuantoRecord
from .supplier_import import _read_csv_rows, _read_xlsx_rows

_PROD_HEADER_ALIASES: Dict[str, Tuple[str, ...]] = {
    "code": ("product code", "productcode", "code", "item code", "sku"),
    "name": ("product name", "productname", "name", "item name", "product", "description"),
    "barcode": ("barcode", "bar code", "gln", "ean", "gln no"),
    "category": ("group", "product group", "category", "section", "department"),
    "product_type": ("product type", "producttype", "type"),
    "brand": ("brand", "brand name"),
    "hsn_code": ("hsn", "hsn code", "hsncode"),
    "gst_rate": ("sales tax", "salestax", "gst", "gst rate", "gst %", "tax", "tax %", "tax percentage"),
    "purchase_tax": ("purchase tax", "purchasetax", "p tax", "ptax"),
    "cost_price": ("cost", "cost price", "purchase rate", "buying price", "purchase price"),
    "selling_price": ("sale price", "selling price", "sale rate", "final price", "rate"),
    "mrp": ("mrp",),
    "stock_qty": ("stock", "stock qty", "qty", "quantity", "opening stock"),
    "reorder_level": ("reorder", "reorder level", "min stock"),
    "uom": ("uom", "unit", "measure"),
    "selling_mode": ("selling mode", "sellingmode"),
    "pricing_mode": ("pricing mode", "pricingmode"),
    "sales_counter": ("sales counter", "counter", "salescounter"),
    "section": ("section",),
    "company": ("company", "company name", "buying company"),
    "stockholdingperiod": (
        "stock holding period(in days)",
        "stock holding period (in days)",
        "stock holding period in days",
        "stock holding period",
        "stockholdingperiod",
        "holding period",
        "holding days",
    ),
}


def _norm_header(val: Any) -> str:
    s = str(val or "").strip().lower()
    s = re.sub(r"[\s_()/\-]+", " ", s).strip()
    return s


def _resolve_section_lookup(db: Session) -> Tuple[Dict[str, Tuple[int, str]], Dict[str, Tuple[int, str]]]:
    """Return (by_name_upper, by_code_upper) mapping to (AttributeItem.id, AttributeItem.name)."""
    by_name: Dict[str, Tuple[int, str]] = {}
    by_code: Dict[str, Tuple[int, str]] = {}
    rows = (
        db.query(AttributeItem)
        .filter(AttributeItem.attr_type == "SECTION")
        .order_by(AttributeItem.sorting_index.asc(), AttributeItem.id.asc())
        .all()
    )
    for r in rows:
        if r.name:
            by_name[str(r.name).strip().upper()] = (int(r.id), str(r.name).strip())
        if r.code:
            by_code[str(r.code).strip().upper()] = (int(r.id), str(r.name).strip())
    return by_name, by_code


def _parse_float(val: Any, default: float = 0.0) -> float:
    s = str(val or "").strip()
    if not s:
        return default
    m = re.search(r"-?\d+(?:\.\d+)?", s.replace(",", ""))
    if not m:
        return default
    try:
        return float(m.group(0))
    except ValueError:
        return default


def _parse_int(val: Any, default: int = 0) -> int:
    return int(round(_parse_float(val, float(default))))


def _detect_prod_header(rows: List[List[str]]) -> Tuple[int, Dict[str, int]]:
    best_idx = -1
    best_map: Dict[str, int] = {}
    for r_idx, row in enumerate(rows[:5]):
        norm_cells = [_norm_header(c) for c in row]
        col_map: Dict[str, int] = {}
        for field, aliases in _PROD_HEADER_ALIASES.items():
            norm_aliases = {_norm_header(a) for a in aliases}
            for c_idx, cell in enumerate(norm_cells):
                if cell in norm_aliases and field not in col_map:
                    col_map[field] = c_idx
                    break
        if len(col_map) > len(best_map):
            best_map = col_map
            best_idx = r_idx
    if best_idx < 0 or ("name" not in best_map and "code" not in best_map):
        raise HTTPException(
            status_code=400,
            detail="Could not detect Product header row. Expected columns like Code, Name, Product Type, Sales Tax, Purchase Tax, Group.",
        )
    return best_idx, best_map


def parse_product_import_file(filename: str, raw_bytes: bytes, db: Session) -> Dict[str, Any]:
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    lower_name = (filename or "").lower()
    if lower_name.endswith(".xlsx"):
        raw_rows = _read_xlsx_rows(raw_bytes, preferred_sheet="Quanto Report")
    elif lower_name.endswith(".csv"):
        raw_rows = _read_csv_rows(raw_bytes)
    elif lower_name.endswith(".xls"):
        if raw_bytes[:2] == b"PK":
            raw_rows = _read_xlsx_rows(raw_bytes, preferred_sheet="Quanto Report")
        else:
            raise HTTPException(
                status_code=400,
                detail="Legacy binary .xls is not supported directly. Please save as .xlsx or .csv and retry.",
            )
    else:
        raise HTTPException(status_code=400, detail="Unsupported file format. Please upload a .xlsx or .csv file.")

    if not any(any(str(c).strip() for c in r) for r in raw_rows):
        raise HTTPException(status_code=400, detail="The uploaded file contains no rows.")

    header_idx, col_map = _detect_prod_header(raw_rows)
    existing_codes = {str(c).strip().upper() for (c,) in db.query(Product.code).all() if c}
    existing_barcodes = {str(b).strip().upper() for (b,) in db.query(Product.barcode).all() if b}
    sec_by_name, sec_by_code = _resolve_section_lookup(db)

    parsed_rows: List[Dict[str, Any]] = []
    seen_codes: set[str] = set()
    seen_barcodes: set[str] = set()

    for offset, row in enumerate(raw_rows[header_idx + 1 :], start=header_idx + 2):
        if not any(str(c).strip() for c in row):
            continue

        def _get(field: str) -> str:
            ci = col_map.get(field)
            if ci is None or ci >= len(row):
                return ""
            return str(row[ci]).strip()

        code = _get("code")
        name = _get("name")
        barcode = _get("barcode") or code
        category = _get("category") or _get("product_type") or "General"
        product_type = _get("product_type") or category
        brand = _get("brand") or "Murugan Heritage"
        hsn_code = _get("hsn_code") or "50072010"
        gst_rate = _parse_float(_get("gst_rate"), 0.0)
        purchase_tax = _get("purchase_tax")
        cost_price = _parse_float(_get("cost_price"), 0.0)
        selling_price = _parse_float(_get("selling_price"), 0.0)
        mrp = _parse_float(_get("mrp"), selling_price)
        stock_qty = _parse_int(_get("stock_qty"), 0)
        reorder_level = _parse_int(_get("reorder_level"), 10)
        uom = _get("uom") or "PCS"
        selling_mode = _get("selling_mode")
        pricing_mode = _get("pricing_mode")
        raw_section = _get("section")
        raw_sales_counter = _get("sales_counter")
        sec_hit = None
        if raw_section:
            key_u = raw_section.strip().upper()
            sec_hit = sec_by_name.get(key_u) or sec_by_code.get(key_u)
        salescounterid = sec_hit[0] if sec_hit else None
        section_name = sec_hit[1] if sec_hit else raw_section
        raw_holding = _get("stockholdingperiod")
        stockholdingperiod = _parse_int(raw_holding, 0) if raw_holding != "" else None

        err_msg = ""
        if not name:
            err_msg = "Missing Product Name"
        elif not code:
            err_msg = "Missing Product Code"
        elif code.upper() in existing_codes:
            err_msg = f"Duplicate code '{code}' (already exists)"
        elif code.upper() in seen_codes:
            err_msg = f"Duplicate code '{code}' inside file"
        elif barcode and barcode.upper() in existing_barcodes:
            err_msg = f"Duplicate barcode '{barcode}' (already exists)"
        elif barcode and barcode.upper() in seen_barcodes:
            err_msg = f"Duplicate barcode '{barcode}' inside file"

        if code:
            seen_codes.add(code.upper())
        if barcode:
            seen_barcodes.add(barcode.upper())

        parsed_rows.append({
            "_excelRow": offset,
            "_selected": not bool(err_msg),
            "_status": "error" if err_msg else "",
            "_message": err_msg,
            "code": code,
            "barcode": barcode,
            "name": name,
            "category": category,
            "product_type": product_type,
            "brand": brand,
            "hsn_code": hsn_code,
            "gst_rate": gst_rate,
            "purchase_tax": purchase_tax,
            "cost_price": cost_price,
            "selling_price": selling_price,
            "mrp": mrp,
            "stock_qty": stock_qty,
            "reorder_level": reorder_level,
            "uom": uom,
            "selling_mode": selling_mode,
            "pricing_mode": pricing_mode,
            "section": section_name,
            "sales_counter": raw_sales_counter,
            "salescounterid": salescounterid,
            "stockholdingperiod": stockholdingperiod,
        })

    return {
        "headerRow": header_idx + 1,
        "columnsDetected": list(col_map.keys()),
        "rows": parsed_rows,
        "totalRows": len(parsed_rows),
        "validRows": sum(1 for r in parsed_rows if not r["_message"]),
        "invalidRows": sum(1 for r in parsed_rows if r["_message"]),
    }


def import_product_rows(rows: List[Dict[str, Any]], db: Session, actor: str = "system") -> Dict[str, Any]:
    if not isinstance(rows, list) or len(rows) == 0:
        raise HTTPException(status_code=400, detail="No product rows provided to import.")

    existing_codes = {str(c).strip().upper() for (c,) in db.query(Product.code).all() if c}
    existing_barcodes = {str(b).strip().upper() for (b,) in db.query(Product.barcode).all() if b}
    sec_by_name, sec_by_code = _resolve_section_lookup(db)

    imported = 0
    skipped = 0
    failed = 0
    results: List[Dict[str, Any]] = []

    for idx, row in enumerate(rows, start=1):
        excel_row = row.get("_excelRow") or idx
        code = str(row.get("code") or "").strip()
        name = str(row.get("name") or "").strip()
        barcode = str(row.get("barcode") or code).strip()

        if not name:
            failed += 1
            results.append({"_excelRow": excel_row, "code": code, "status": "error", "message": "Missing Product Name"})
            continue
        if not code:
            failed += 1
            results.append({"_excelRow": excel_row, "code": code, "status": "error", "message": "Missing Product Code"})
            continue
        if code.upper() in existing_codes:
            skipped += 1
            results.append({"_excelRow": excel_row, "code": code, "status": "skipped", "message": f"Duplicate code '{code}'"})
            continue
        if barcode.upper() in existing_barcodes:
            skipped += 1
            results.append({"_excelRow": excel_row, "code": code, "status": "skipped", "message": f"Duplicate barcode '{barcode}'"})
            continue

        prod = Product(
            code=code,
            barcode=barcode,
            name=name,
            category=str(row.get("category") or "General").strip(),
            brand=str(row.get("brand") or "Murugan Heritage").strip(),
            hsn_code=str(row.get("hsn_code") or "50072010").strip(),
            gst_rate=_parse_float(row.get("gst_rate"), 0.0),
            cost_price=_parse_float(row.get("cost_price"), 0.0),
            selling_price=_parse_float(row.get("selling_price"), 0.0),
            mrp=_parse_float(row.get("mrp"), _parse_float(row.get("selling_price"), 0.0)),
            stock_qty=_parse_int(row.get("stock_qty"), 0),
            reorder_level=_parse_int(row.get("reorder_level"), 10),
            uom=str(row.get("uom") or "PCS").strip() or "PCS",
        )
        db.add(prod)
        db.flush()

        # Resolve Section -> salescounterid (NEVER confuse SECTION with Sales Counter)
        raw_sec = str(row.get("section") or "").strip()
        raw_sc = str(row.get("sales_counter") or "").strip()
        sc_id = row.get("salescounterid")
        if sc_id in (None, "", 0, "0") and raw_sec:
            sec_hit = sec_by_name.get(raw_sec.upper()) or sec_by_code.get(raw_sec.upper())
            if sec_hit:
                sc_id = sec_hit[0]
                raw_sec = sec_hit[1]
        sc_id_val = int(sc_id) if sc_id not in (None, "", 0, "0") else None

        # Preserve Stock Holding Period (in days) accurately (e.g., 90)
        raw_hp = row.get("stockholdingperiod")
        hp_val = _parse_int(raw_hp, 0) if raw_hp not in (None, "") else None

        # Resolve Company -> prodcompanyid from live CompanyService table
        comp_rec = db.query(QuantoRecord).filter(QuantoRecord.service == "CompanyService").order_by(QuantoRecord.id.asc()).first()
        default_comp_id = int(comp_rec.id) if comp_rec else None
        raw_comp_id = row.get("prodcompanyid")
        comp_id_val = int(raw_comp_id) if raw_comp_id not in (None, "", 0, "0") else default_comp_id

        # Store extended metadata in ProductProfile keyed by str(prod.id) to match ProductsService/Search & Save
        ext_meta = {
            "id": prod.id,
            "product_id": prod.id,
            "code": prod.code,
            "product_type": str(row.get("product_type") or ""),
            "purchase_tax": str(row.get("purchase_tax") or ""),
            "selling_mode": str(row.get("selling_mode") or ""),
            "pricing_mode": str(row.get("pricing_mode") or ""),
            "sales_counter": raw_sc,
            "section": raw_sec,
            "salescounterid": sc_id_val,
            "prodcompanyid": comp_id_val,
            "stockholdingperiod": hp_val,
            "isactive": True,
        }
        db.add(
            QuantoRecord(
                service="ProductProfile",
                doc_no=str(prod.id),
                status="Active",
                payload_json=json.dumps(ext_meta),
            )
        )

        existing_codes.add(code.upper())
        existing_barcodes.add(barcode.upper())
        imported += 1
        results.append({"_excelRow": excel_row, "id": prod.id, "code": code, "status": "ok", "message": "Saved"})

    if imported > 0:
        db.add(
            AuditLog(
                actor=actor,
                action="product_import",
                entity="product",
                entity_id="bulk",
                detail=f"imported={imported}, skipped={skipped}, failed={failed}",
            )
        )
        db.commit()
    else:
        db.rollback()

    return {
        "imported": imported,
        "skipped": skipped,
        "failed": failed,
        "total": len(rows),
        "results": results,
    }
