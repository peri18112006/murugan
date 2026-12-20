import csv
import io
import re
import xml.etree.ElementTree as ET
import zipfile
from typing import Any, Dict, List, Optional, Tuple

from fastapi import HTTPException
from sqlalchemy.orm import Session

from .gst_validation import normalize_gstin, validate_gstin_or_raise
from .models import AttributeItem, AuditLog, QuantoRecord, Supplier, SupplierAddress, SupplierProfile

_HEADER_ALIASES: Dict[str, Tuple[str, ...]] = {
    "code": ("supplier code", "suppliercode", "code", "party code", "vendor code", "sup code"),
    "name": ("supplier name", "suppliername", "name", "party name", "vendor name", "supplier"),
    "registeredname": ("reg.name", "reg. name", "reg name", "registered name", "registeredname", "legal name", "company name"),
    "gstin": ("gst no", "gstno", "gstin", "gst number", "gstin / alias", "gstin/alias", "gst"),
    "city": ("city", "town", "place"),
    "state": ("state", "region"),
    "agent": ("agent", "agent name", "broker"),
    "transport": ("transport", "transport name", "preferred transport", "transporter"),
    "suppliertype": ("type", "supplier type", "party type", "category"),
    "status": ("status", "active"),
    "address": ("address", "addr", "street"),
    "phone": ("mobile", "mobile number", "phone", "contact no", "contact", "phone no"),
    "email": ("mail", "email", "e-mail", "email id", "mail id"),
    "credit_days": ("credit days", "creditdays", "cr days", "credit period"),
    "msme_no": ("msme no", "msmeno", "msme", "msme number", "udyam"),
    "urd": ("urd", "unregistered", "is unregistered"),
    "pincode": ("pincode", "pin code", "pin", "zip"),
    "igst": ("igst", "interstate", "inter state"),
}


def _norm_header(val: Any) -> str:
    s = str(val or "").strip().lower()
    s = re.sub(r"[\s._/()-]+", " ", s).strip()
    return s


_GST_STATE_CODE_MAP: Dict[str, str] = {
    "03": "PUNJAB",
    "07": "DELHI",
    "09": "UTTAR PRADESH",
    "19": "WEST BENGAL",
    "23": "MADHYA PRADESH",
    "24": "GUJARAT",
    "27": "MAHARASHTRA",
    "29": "KARNATAKA",
    "33": "TAMILNADU",
    "37": "ANDHRA PRADESH",
}

_CITY_TO_STATE_MAP: Dict[str, str] = {
    "AHMEDABAD": "GUJARAT",
    "SURAT": "GUJARAT",
    "AMARAVATI": "ANDHRA PRADESH",
    "BALLARI": "KARNATAKA",
    "BANGALORE": "KARNATAKA",
    "DELHI": "DELHI",
    "INDORE": "MADHYA PRADESH",
    "KOLKATA": "WEST BENGAL",
    "MUMBAI": "MAHARASHTRA",
    "NAGPUR": "MAHARASHTRA",
    "ULHASNAGAR": "MAHARASHTRA",
    "VARANASI": "UTTAR PRADESH",
    "VARNASI": "UTTAR PRADESH",
    "ARPUKOTTAI": "TAMILNADU",
    "CHENNAI": "TAMILNADU",
    "CHETTIARPATTI": "TAMILNADU",
    "DHARMAPURI": "TAMILNADU",
    "ELAMPILLAI": "TAMILNADU",
    "ERODE": "TAMILNADU",
    "KALLAKURCHI": "TAMILNADU",
    "MADURAI": "TAMILNADU",
    "NEGAMAM": "TAMILNADU",
    "PALACODE": "TAMILNADU",
    "POLLACHI": "TAMILNADU",
    "SALEM": "TAMILNADU",
    "SRIVILLIPUTHUR": "TAMILNADU",
    "TIRUPUR": "TAMILNADU",
    "VILLUPURAM": "TAMILNADU",
}


def _resolve_state_id(state_raw: str, gstin: str, city: str, state_map: Dict[str, int]) -> Optional[int]:
    """Resolve state_id from explicit State name (space-insensitive), GSTIN 2-digit prefix, or City."""
    s_clean = re.sub(r"\s+", "", str(state_raw or "").strip().upper())
    if s_clean:
        for k, v in state_map.items():
            if re.sub(r"\s+", "", k) == s_clean:
                return v
    g = str(gstin or "").strip()
    if len(g) >= 2 and g[:2] in _GST_STATE_CODE_MAP:
        sname = _GST_STATE_CODE_MAP[g[:2]]
        if sname in state_map:
            return state_map[sname]
    c = str(city or "").strip().upper()
    if c in _CITY_TO_STATE_MAP:
        sname = _CITY_TO_STATE_MAP[c]
        if sname in state_map:
            return state_map[sname]
    return None


def _resolve_attr_map(db: Session, attr_type: str) -> Dict[str, int]:
    rows = db.query(AttributeItem).filter(AttributeItem.attr_type == attr_type).all()
    out: Dict[str, int] = {}
    for r in rows:
        if r.name:
            out[str(r.name).strip().upper()] = int(r.id)
        if r.code:
            out[str(r.code).strip().upper()] = int(r.id)
    return out


def _resolve_truthy(val: Any) -> bool:
    return str(val or "").strip().lower() in ("1", "true", "yes", "y", "igst", "urd", "active")


def _clean_numeric_text(val: Any) -> str:
    """Keep phone numbers and codes as clean strings (avoid float '.0' or scientific notation)."""
    s = str(val or "").strip()
    if not s:
        return ""
    if re.fullmatch(r"\d+\.0+", s):
        return s.split(".")[0]
    if re.fullmatch(r"\d+(?:\.\d+)?[eE][+-]?\d+", s):
        try:
            return str(int(round(float(s))))
        except Exception:
            return s
    return s


def _parse_float(val: Any, default: float = 0.0) -> float:
    s = str(val or "").strip().replace(",", "")
    if not s:
        return default
    m = re.search(r"-?\d+(?:\.\d+)?", s)
    if not m:
        return default
    try:
        return float(m.group(0))
    except ValueError:
        return default


def _col_letters_to_idx(ref: str) -> int:
    letters = "".join(ch for ch in ref if ch.isalpha()).upper()
    idx = 0
    for ch in letters:
        idx = idx * 26 + (ord(ch) - ord("A") + 1)
    return max(0, idx - 1)


def _read_xlsx_rows(raw_bytes: bytes, preferred_sheet: Optional[str] = None) -> List[List[str]]:
    try:
        zf = zipfile.ZipFile(io.BytesIO(raw_bytes))
    except zipfile.BadZipFile as exc:
        raise HTTPException(status_code=400, detail="Invalid .xlsx file (not a valid Excel archive).") from exc

    with zf:
        ns = {"s": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
        shared: List[str] = []
        if "xl/sharedStrings.xml" in zf.namelist():
            ss_root = ET.fromstring(zf.read("xl/sharedStrings.xml"))
            for si in ss_root.findall("s:si", ns):
                parts = [t.text or "" for t in si.iter("{http://schemas.openxmlformats.org/spreadsheetml/2006/main}t")]
                shared.append("".join(parts))

        sheet_name = None
        if preferred_sheet and "xl/workbook.xml" in zf.namelist() and "xl/_rels/workbook.xml.rels" in zf.namelist():
            try:
                wb_root = ET.fromstring(zf.read("xl/workbook.xml"))
                rels_root = ET.fromstring(zf.read("xl/_rels/workbook.xml.rels"))
                rid_to_target = {
                    el.attrib.get("Id", ""): el.attrib.get("Target", "").lstrip("/")
                    for el in rels_root
                }
                for sh in wb_root.findall(".//s:sheets/s:sheet", ns):
                    if sh.attrib.get("name", "").strip().lower() == preferred_sheet.strip().lower():
                        rid = sh.attrib.get("{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id", "")
                        tgt = rid_to_target.get(rid, "")
                        if tgt and not tgt.startswith("xl/"):
                            tgt = f"xl/{tgt}"
                        if tgt in zf.namelist():
                            sheet_name = tgt
                            break
            except Exception:
                sheet_name = None
        if not sheet_name:
            for cand in sorted(zf.namelist()):
                if cand.startswith("xl/worksheets/sheet") and cand.endswith(".xml"):
                    sheet_name = cand
                    break
        if not sheet_name:
            raise HTTPException(status_code=400, detail="No worksheet found inside .xlsx file.")

        ws_root = ET.fromstring(zf.read(sheet_name))
        out_rows: List[List[str]] = []
        for row_el in ws_root.findall(".//s:sheetData/s:row", ns):
            cells_map: Dict[int, str] = {}
            max_col = -1
            for c_el in row_el.findall("s:c", ns):
                ref = c_el.attrib.get("r", "")
                c_idx = _col_letters_to_idx(ref) if ref else (max_col + 1)
                max_col = max(max_col, c_idx)
                t = c_el.attrib.get("t", "")
                v_el = c_el.find("s:v", ns)
                if t == "inlineStr":
                    val = "".join(x.text or "" for x in c_el.iter("{http://schemas.openxmlformats.org/spreadsheetml/2006/main}t"))
                elif v_el is None or v_el.text is None:
                    val = ""
                elif t == "s":
                    s_i = int(v_el.text)
                    val = shared[s_i] if 0 <= s_i < len(shared) else ""
                else:
                    val = v_el.text
                cells_map[c_idx] = str(val).strip()
            if max_col >= 0:
                out_rows.append([cells_map.get(i, "") for i in range(max_col + 1)])
        return out_rows


def _read_csv_rows(raw_bytes: bytes) -> List[List[str]]:
    text = None
    for enc in ("utf-8-sig", "utf-8", "cp1252", "latin-1"):
        try:
            text = raw_bytes.decode(enc)
            break
        except UnicodeDecodeError:
            continue
    if text is None:
        raise HTTPException(status_code=400, detail="Unable to decode CSV file encoding.")
    reader = csv.reader(io.StringIO(text))
    return [[str(cell).strip() for cell in row] for row in reader]


def _detect_header_mapping(rows: List[List[str]]) -> Tuple[int, Dict[str, int]]:
    best_idx = -1
    best_map: Dict[str, int] = {}
    for r_idx, row in enumerate(rows[:5]):
        norm_cells = [_norm_header(c) for c in row]
        col_map: Dict[str, int] = {}
        for field, aliases in _HEADER_ALIASES.items():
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
            detail="Could not detect Supplier header row. Expected columns like Code, Name, GSTIN, City, State, Mobile.",
        )
    return best_idx, best_map


def parse_supplier_import_file(filename: str, raw_bytes: bytes, db: Session) -> Dict[str, Any]:
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    lower_name = (filename or "").lower()
    if lower_name.endswith(".xlsx"):
        raw_rows = _read_xlsx_rows(raw_bytes)
    elif lower_name.endswith(".csv"):
        raw_rows = _read_csv_rows(raw_bytes)
    elif lower_name.endswith(".xls"):
        # Allow tab/comma text disguised as .xls; otherwise advise saving as .xlsx or .csv
        if raw_bytes[:2] == b"PK":
            raw_rows = _read_xlsx_rows(raw_bytes)
        else:
            raise HTTPException(
                status_code=400,
                detail="Legacy binary .xls is not supported directly. Please save the file as .xlsx or .csv and retry.",
            )
    else:
        raise HTTPException(status_code=400, detail="Unsupported file format. Please upload a .xlsx or .csv file.")

    non_empty = [r for r in raw_rows if any(str(c).strip() for c in r)]
    if not non_empty:
        raise HTTPException(status_code=400, detail="The uploaded file contains no rows.")

    header_idx, col_map = _detect_header_mapping(raw_rows)
    existing_codes = {str(c).strip().upper() for (c,) in db.query(Supplier.code).all() if c}
    existing_gstins = {normalize_gstin(g) for (g,) in db.query(Supplier.gstin).all() if g and str(g).strip()}
    city_map = _resolve_attr_map(db, "CITY")
    state_map = _resolve_attr_map(db, "STATE")

    parsed_rows: List[Dict[str, Any]] = []
    seen_codes: set[str] = set()
    for offset, row in enumerate(raw_rows[header_idx + 1 :], start=header_idx + 2):
        if not any(str(c).strip() for c in row):
            continue

        def _get(field: str) -> str:
            ci = col_map.get(field)
            if ci is None or ci >= len(row):
                return ""
            return str(row[ci]).strip()

        code = _clean_numeric_text(_get("code"))
        name = _get("name")
        gstin = normalize_gstin(_get("gstin")) if _get("gstin") else ""
        city = _get("city")
        state = _get("state")
        phone = _clean_numeric_text(_get("phone"))
        email = _get("email")
        credit_days = _parse_float(_get("credit_days"), 0.0)
        msme_no = _clean_numeric_text(_get("msme_no"))
        is_urd = _resolve_truthy(_get("urd"))
        address = _get("address")
        pincode = _clean_numeric_text(_get("pincode"))
        reg_name = _get("registeredname") or name
        agent = _get("agent")
        transport = _get("transport")
        sup_type = _get("suppliertype")
        status_raw = _get("status")
        is_igst = _resolve_truthy(_get("igst"))
        city_id = city_map.get(city.strip().upper()) if city else None
        state_id = _resolve_state_id(state, gstin, city, state_map)

        err_msg = ""
        if not name:
            err_msg = "Missing Supplier Name"
        elif not code:
            err_msg = "Missing Supplier Code"
        elif code.upper() in existing_codes:
            err_msg = f"Duplicate code '{code}' (already exists)"
        elif code.upper() in seen_codes:
            err_msg = f"Duplicate code '{code}' inside file"
        elif gstin:
            try:
                gstin = validate_gstin_or_raise(gstin, required=False) or ""
                if gstin and gstin in existing_gstins:
                    err_msg = f"Duplicate GSTIN '{gstin}' (already exists)"
            except HTTPException as he:
                err_msg = str(he.detail)

        if code:
            seen_codes.add(code.upper())

        parsed_rows.append({
            "_excelRow": offset,
            "_selected": not bool(err_msg),
            "_status": "error" if err_msg else "",
            "_message": err_msg,
            "code": code,
            "name": name,
            "registeredname": reg_name,
            "gstin": gstin,
            "city": city,
            "city_id": city_id,
            "state": state,
            "state_id": state_id,
            "agent": agent,
            "transport": transport,
            "suppliertype": sup_type,
            "status": status_raw or "Active",
            "address": address,
            "phone": phone,
            "email": email,
            "credit_days": credit_days,
            "msme_no": msme_no,
            "urd": is_urd,
            "pincode": pincode,
            "igst": is_igst,
        })

    return {
        "headerRow": header_idx + 1,
        "columnsDetected": list(col_map.keys()),
        "rows": parsed_rows,
        "totalRows": len(parsed_rows),
        "validRows": sum(1 for r in parsed_rows if not r["_message"]),
        "invalidRows": sum(1 for r in parsed_rows if r["_message"]),
    }


def import_supplier_rows(rows: List[Dict[str, Any]], db: Session, actor: str = "system") -> Dict[str, Any]:
    if not isinstance(rows, list) or len(rows) == 0:
        raise HTTPException(status_code=400, detail="No supplier rows provided to import.")

    existing_codes = {str(c).strip().upper() for (c,) in db.query(Supplier.code).all() if c}
    existing_gstins = {normalize_gstin(g) for (g,) in db.query(Supplier.gstin).all() if g and str(g).strip()}
    city_map = _resolve_attr_map(db, "CITY")
    state_map = _resolve_attr_map(db, "STATE")

    imported = 0
    skipped = 0
    failed = 0
    results: List[Dict[str, Any]] = []

    for idx, row in enumerate(rows, start=1):
        excel_row = row.get("_excelRow") or idx
        code = _clean_numeric_text(row.get("code"))
        name = str(row.get("name") or "").strip()
        gstin_raw = str(row.get("gstin") or "").strip()
        city = str(row.get("city") or "").strip()
        state = str(row.get("state") or "").strip()
        phone = _clean_numeric_text(row.get("phone"))
        email = str(row.get("email") or "").strip()
        credit_days = _parse_float(row.get("credit_days"), 0.0)
        msme_no = _clean_numeric_text(row.get("msme_no"))
        is_urd = bool(row.get("urd")) if isinstance(row.get("urd"), bool) else _resolve_truthy(row.get("urd"))
        address = str(row.get("address") or "").strip()
        pincode = _clean_numeric_text(row.get("pincode"))
        reg_name = str(row.get("registeredname") or name).strip()
        agent_name = str(row.get("agent") or "").strip()
        transport_name = str(row.get("transport") or "").strip()
        is_igst = bool(row.get("igst")) if isinstance(row.get("igst"), bool) else _resolve_truthy(row.get("igst"))
        is_active = str(row.get("status") or "Active").strip().lower() not in ("inactive", "0", "false", "no")
        city_id = row.get("city_id") or (city_map.get(city.upper()) if city else None)
        state_id = row.get("state_id") or _resolve_state_id(state, gstin_raw, city, state_map)

        if not name:
            failed += 1
            results.append({"_excelRow": excel_row, "code": code, "status": "error", "message": "Missing Supplier Name"})
            continue
        if not code:
            failed += 1
            results.append({"_excelRow": excel_row, "code": code, "status": "error", "message": "Missing Supplier Code"})
            continue
        if code.upper() in existing_codes:
            skipped += 1
            results.append({"_excelRow": excel_row, "code": code, "status": "skipped", "message": f"Duplicate code '{code}'"})
            continue

        gstin = ""
        if gstin_raw:
            try:
                gstin = validate_gstin_or_raise(gstin_raw, required=False) or ""
            except HTTPException as he:
                failed += 1
                results.append({"_excelRow": excel_row, "code": code, "status": "error", "message": str(he.detail)})
                continue
            if gstin and gstin in existing_gstins:
                skipped += 1
                results.append({"_excelRow": excel_row, "code": code, "status": "skipped", "message": f"Duplicate GSTIN '{gstin}'"})
                continue

        sup = Supplier(
            code=code,
            name=name,
            phone=phone,
            gstin=gstin,
            city=city,
            payable_balance=0.0,
        )
        db.add(sup)
        db.flush()

        remark_parts = []
        if reg_name and reg_name != name:
            remark_parts.append(f"Registered: {reg_name}")
        if agent_name:
            remark_parts.append(f"Agent: {agent_name}")
        if transport_name:
            remark_parts.append(f"Transport: {transport_name}")

        prof = SupplierProfile(
            supplier_id=sup.id,
            company_reg_name=reg_name,
            email_id=email,
            address=address,
            city_id=int(city_id) if city_id not in (None, "", 0, "0") else None,
            state_id=int(state_id) if state_id not in (None, "", 0, "0") else None,
            pincode=pincode,
            credit_days=credit_days,
            is_unregistered=is_urd,
            msme_no=msme_no,
            is_interstate_sale=is_igst,
            is_active=is_active,
            active_status=2 if is_active else 0,
            remarks="; ".join(remark_parts),
        )
        db.add(prof)

        if address or city or state or phone or pincode:
            addr_full = ", ".join(x for x in (address, city, state) if x)
            db.add(
                SupplierAddress(
                    supplier_id=sup.id,
                    type_name="Primary",
                    contact_number=phone,
                    address=addr_full,
                    city_id=int(city_id) if city_id not in (None, "", 0, "0") else None,
                    state_id=int(state_id) if state_id not in (None, "", 0, "0") else None,
                    pincode=pincode,
                )
            )

        existing_codes.add(code.upper())
        if gstin:
            existing_gstins.add(gstin)
        imported += 1
        results.append({"_excelRow": excel_row, "id": sup.id, "code": code, "status": "ok", "message": "Saved"})

    if imported > 0:
        db.add(
            AuditLog(
                actor=actor,
                action="supplier_import",
                entity="supplier",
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
