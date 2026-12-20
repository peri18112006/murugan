import React, { useMemo, useState } from "react";
import { formatIndianNumber } from "../utils/format";

export interface GridColDef {
  kind: string;
  field: string;
  header: string;
  width: number;
  format: string;
  ref?: string;
  total?: boolean;
}

interface InfyGridViewProps {
  id: string;
  columns: GridColDef[];
  rows: Record<string, any>[];
  refDictionaries?: Record<string, Record<string, any>[]>;
  loading?: boolean;
  enableSelection?: boolean;
  selectedRowKeys?: string[];
  footerTotals?: Record<string, string | number>;
  emptyText?: string;
  compactFooter?: boolean;
  hideFilterRow?: boolean;
  hideFilterPlaceholders?: boolean;
  hideFilterFields?: string[];
  allowFilterFields?: string[];
  checkboxFields?: string[];
  checkboxCheckedMap?: Record<string, boolean>;
  onCheckboxHeaderToggle?: (field: string, checked: boolean) => void;
  onCheckboxCellToggle?: (rowIdx: number, field: string, checked: boolean) => void;
  editableFields?: string[];
  editOnlySelectedRows?: boolean;
  onCellEdit?: (rowIdx: number, field: string, value: any) => void;
  onSelectionChange?: (keys: string[], rows: Record<string, any>[]) => void;
  onRowEdit?: (row: Record<string, any>, idx: number) => void;
  onRowDelete?: (row: Record<string, any>, idx: number) => void;
  onRowPrint?: (row: Record<string, any>, idx: number) => void;
  onToggleExpand?: (row: Record<string, any>, idx: number) => void;
  onHeaderToggleExpand?: () => void;
  allExpanded?: boolean;
  onChequeAction?: (row: Record<string, any>, action: "Edit" | "Rejected" | "Cancelled" | "Bounced") => void;
  onRowSelect?: (row: Record<string, any>, idx: number) => void;
}

function getRowKey(row: Record<string, any>, idx: number): string {
  const base =
    (row.uniqueid !== undefined && row.uniqueid !== null && String(row.uniqueid) !== "" && Number(row.uniqueid) !== 0
      ? row.uniqueid
      : undefined) ??
    (row.id !== undefined && row.id !== null && Number(row.id) !== 0 ? row.id : undefined) ??
    (row.referenceid || row.lrentryno || row.entryno || undefined);
  return base !== undefined ? `${String(base)}-${idx}` : `row-${idx}`;
}

export const InfyGridView: React.FC<InfyGridViewProps> = ({
  id,
  columns,
  rows,
  refDictionaries = {},
  loading = false,
  enableSelection = true,
  selectedRowKeys,
  footerTotals,
  emptyText,
  compactFooter = false,
  hideFilterRow = false,
  hideFilterPlaceholders = false,
  hideFilterFields = [],
  allowFilterFields = [],
  checkboxFields = [],
  checkboxCheckedMap = {},
  onCheckboxHeaderToggle,
  onCheckboxCellToggle,
  editableFields = ["iqty"],
  editOnlySelectedRows = false,
  onCellEdit,
  onSelectionChange,
  onRowEdit,
  onRowDelete,
  onRowPrint,
  onToggleExpand,
  onHeaderToggleExpand,
  allExpanded = false,
  onChequeAction,
  onRowSelect,
}) => {
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [internalSelected, setInternalSelected] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  const selectedSet = useMemo(
    () => new Set(selectedRowKeys !== undefined ? selectedRowKeys : internalSelected),
    [selectedRowKeys, internalSelected]
  );

  const updateSelection = (nextSet: Set<string>) => {
    const keys = [...nextSet];
    if (selectedRowKeys === undefined) setInternalSelected(keys);
    const matchedRows = rows.filter((r, i) => nextSet.has(getRowKey(r, i)));
    onSelectionChange?.(keys, matchedRows);
  };

  const effectiveColumns = useMemo<GridColDef[]>(() => {
    if (columns && columns.length > 0) {
      const seen = new Set<string>();
      return columns.filter((col) => {
        const key = `${col.field.toLowerCase()}::${col.header.toLowerCase()}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    }
    const sample = rows[0];
    if (sample && typeof sample === "object") {
      return Object.keys(sample)
        .filter((k) => k !== "id" && typeof sample[k] !== "object")
        .slice(0, 12)
        .map((k) => ({
          kind: typeof sample[k] === "number" ? "AddFormatedColumn" : "AddSimpleColumn",
          field: k,
          header: k.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/_/g, " ").toUpperCase(),
          width: 120,
          format: typeof sample[k] === "number" ? "N0" : "",
        }));
    }
    return [
      { kind: "AddSimpleColumn", field: "doc_no", header: "Entry No", width: 120, format: "" },
      { kind: "AddSimpleColumn", field: "date", header: "Date", width: 110, format: "" },
      { kind: "AddSimpleColumn", field: "name", header: "Name / Particulars", width: 180, format: "" },
      { kind: "AddFormatedColumn", field: "amount", header: "Amount", width: 110, format: "N0" },
      { kind: "AddSimpleColumn", field: "status", header: "Status", width: 100, format: "" },
    ];
  }, [columns, rows]);

  const resolveRefText = (row: Record<string, any>, field: string, isRefCol = false, colRef?: string): string => {
    const fLower = field.toLowerCase();
    if (fLower === "sizeid" || fLower === "sizename" || fLower === "size") {
      const directSizeName = String(row.sizename || row.Details?.sizename || row.size || row.Details?.size || "").trim();
      if (directSizeName && directSizeName.toLowerCase() !== "jump") {
        return directSizeName;
      }
    }
    if (fLower === "mode") {
      if (row.Mode) return String(row.Mode);
      if (row.mode === 0 || row.mode === "0") return "Inward";
      if (row.mode === 1 || row.mode === "1") return "Outward";
    }
    if (fLower === "date") {
      return String(
        row.Date || row.date || row.receivedon || row.senton || row.poddate || row.addedon || row.createdon || ""
      );
    }

    const raw = row[field] ?? row[fLower];
    if (raw === undefined || raw === null || raw === "") return "";

    const shouldLookupRef =
      isRefCol || Boolean(colRef) || fLower === "type" || (fLower.endsWith("id") && fLower !== "id" && fLower !== "designid");

    if (shouldLookupRef) {
      const explicitList = colRef ? refDictionaries[colRef] : undefined;
      if (Array.isArray(explicitList)) {
        const foundExplicit = explicitList.find((it) => it && String(it.id) === String(raw));
        if (foundExplicit) return String(foundExplicit.name || foundExplicit.displayname || raw);
        if (Number(raw) === 0) return "";
        return String(raw);
      }
      const preferredKeys =
        fLower === "type"
          ? ["TypesofCourier", "ItemTypes", "FormItemTypes"]
          : fLower === "producttype"
            ? ["ProductType"]
            : fLower === "salestaxid"
              ? ["Sales", "SALESTAX", "Tax"]
              : fLower === "purchasetaxid"
                ? ["Purchase", "PURCHASETAX", "Tax"]
                : fLower === "cesstaxid"
                  ? ["CessTaxList"]
                  : fLower === "sellingmode"
                    ? ["SellingMode"]
                    : fLower === "pricingmode"
                      ? ["PricingMode"]
                      : fLower === "productgroup"
                        ? ["ProductGroups", "PRODUCTGROUPS"]
                        : fLower === "salescounterid"
                          ? ["SalesCounter", "DIVISION"]
                          : fLower === "discountmode"
                            ? ["Discount"]
                            : fLower === "barcodemode"
                              ? ["BarcodeMode"]
                              : fLower === "barcodesource"
                                ? ["BarcodeSources"]
                                : fLower === "uomid"
                                  ? ["UOM"]
                                  : fLower === "brandid"
                                    ? ["BrandName", "Brand"]
                                    : fLower === "sizeid"
                                      ? ["SizeList"]
                                      : fLower === "colourid" || fLower === "colorid"
                                        ? ["ColorList"]
                                        : fLower === "styleid"
                                          ? ["StyleList"]
                                          : fLower === "patternid"
                                            ? ["PatternList"]
                                            : fLower === "fitid"
                                              ? ["FitList"]
                                              : fLower === "sleeveid"
                                                ? ["SleeveList"]
                                                : fLower === "typeid"
                                                  ? ["TypeList", "ProductTypes"]
                                                  : fLower === "materialid"
                                                    ? ["MaterialList"]
                                                    : fLower === "productid"
                                                      ? ["AllProductList", "ProductList", "Products"]
                                                      : fLower === "companyid"
                                                        ? ["CourierCompany", "Transports", "Transport", "Company"]
                                                        : fLower.includes("city")
                                                          ? ["City", "CITY", "Cities"]
                                                          : fLower.includes("agent")
                                                            ? ["Agents", "Agent"]
                                                            : fLower.includes("transport")
                                                              ? ["Transports", "Transport", "TransportList"]
                                                              : fLower.includes("status")
                                                                ? ["StatusList", "Status"]
                                                                : fLower.includes("supplier")
                                                                  ? ["SupplierList", "Suppliers", "SupplierCompany", "Supplier"]
                                                                  : fLower.includes("packedby") || fLower.includes("sentby") || fLower.includes("receivedby")
                                                                    ? ["Employees"]
                                                                    : fLower.includes("location")
                                                                      ? ["Location", "LocationList", "RetialLocations", "WarehouseLocations"]
                                                                      : fLower.includes("company")
                                                                        ? ["Company", "BuyingCompany"]
                                                                        : [];

      for (const k of preferredKeys) {
        const list = refDictionaries[k];
        if (Array.isArray(list)) {
          const found = list.find((it) => it && String(it.id) === String(raw));
          if (found) return String(found.name || found.displayname || raw);
        }
      }
      if (Number(raw) === 0) return "";
      if (preferredKeys.length > 0) {
        return String(raw);
      }
      const skipGenericKeys = new Set([
        "LayoutConfig",
        "ProductList",
        "AllProductList",
        "Products",
        "AllProducts",
        "SearchResult",
        "SearchResults",
        "List",
        "TouchItems",
        "BillItems",
        "BarcodeList",
        "PopupList",
        "OrderItems",
        "Items",
        "SaleList",
        "StockValueList",
      ]);
      for (const [dictKey, list] of Object.entries(refDictionaries)) {
        if (!Array.isArray(list) || skipGenericKeys.has(dictKey) || dictKey.endsWith("Config")) continue;
        const found = list.find(
          (it) => it && typeof it === "object" && "id" in it && "name" in it && String(it.id) === String(raw)
        );
        if (found) return String(found.name || found.displayname || raw);
      }
    }
    return String(raw);
  };

  const filteredRows = useMemo(() => {
    const entries = Object.entries(filters).filter(([, v]) => v.trim() !== "");
    if (entries.length === 0) return rows;
    return rows.filter((row) =>
      entries.every(([field, needle]) => {
        const q = needle.toLowerCase();
        const colRef = effectiveColumns.find((c) => c.field === field)?.ref;
        const rawVal = String(row[field] ?? "").toLowerCase();
        const dispVal = resolveRefText(row, field, true, colRef).toLowerCase();
        return rawVal.includes(q) || dispVal.includes(q);
      })
    );
  }, [rows, filters, refDictionaries, effectiveColumns]);

  const totalRecords = filteredRows.length;
  const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const pagedRows = useMemo(
    () => filteredRows.slice(startIdx, startIdx + pageSize),
    [filteredRows, startIdx, pageSize]
  );

  const allPagedSelected =
    pagedRows.length > 0 &&
    pagedRows.every((r, i) => selectedSet.has(getRowKey(r, startIdx + i)));

  const toggleAllOnPage = () => {
    const next = new Set(selectedSet);
    if (allPagedSelected) {
      pagedRows.forEach((r, i) => next.delete(getRowKey(r, startIdx + i)));
    } else {
      pagedRows.forEach((r, i) => next.add(getRowKey(r, startIdx + i)));
    }
    updateSelection(next);
  };

  const toggleSingleRow = (key: string, row: Record<string, any>, absIdx: number) => {
    const next = new Set(selectedSet);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    updateSelection(next);
    onRowSelect?.(row, absIdx);
  };

  const resolveCell = (row: Record<string, any>, col: GridColDef, absIdx: number): React.ReactNode => {
    const fLower = col.field.toLowerCase();
    if (fLower === "grouping") {
      if (row.parent && Array.isArray(row.child) && row.child.length > 0) {
        return (
          <button
            type="button"
            className="btn btn-link btn-xs"
            style={{ padding: 0, lineHeight: 1 }}
            onClick={(e) => {
              e.stopPropagation();
              onToggleExpand?.(row, absIdx);
            }}
            title={row.collapsed ? "Expand items" : "Collapse items"}
          >
            <i className={`fa ${row.collapsed === false ? "fa-minus-square-o" : "fa-plus-square-o"}`} />
          </button>
        );
      }
      return "";
    }
    if (fLower === "sno") {
      if (row.parent === false) return "";
      const explicitSno = row[col.field] ?? row[fLower];
      return explicitSno !== undefined && explicitSno !== null && explicitSno !== "" ? String(explicitSno) : absIdx + 1;
    }

    if (checkboxFields.map((f) => f.toLowerCase()).includes(fLower)) {
      const checked = Boolean(checkboxCheckedMap[fLower] ?? row[col.field] ?? row[fLower]);
      return (
        <input
          type="checkbox"
          checked={checked}
          style={{ margin: 0, cursor: "pointer" }}
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => onCheckboxCellToggle?.(absIdx, col.field, e.target.checked)}
        />
      );
    }

    if (fLower === "warning") {
      if (!row.warn) return "";
      return (
        <button
          type="button"
          className="btn btn-danger btn-xs"
          style={{ width: 22, height: 18, padding: 0, lineHeight: 0 }}
          title={String(row.warn)}
          onClick={(e) => {
            e.stopPropagation();
            onRowEdit?.(row, absIdx);
          }}
        >
          <i className="fa fa-warning" style={{ fontSize: 10 }} />
        </button>
      );
    }

    if (
      onCellEdit &&
      editableFields.map((f) => f.toLowerCase()).includes(fLower) &&
      (!editOnlySelectedRows || selectedSet.has(getRowKey(row, absIdx)))
    ) {
      const isTextField = fLower === "designid";
      const val = fLower === "iqty" ? row.iqty ?? row.qty ?? "" : row[col.field] ?? row[fLower] ?? "";
      return (
        <input
          type={isTextField ? "text" : "number"}
          step={isTextField ? undefined : "any"}
          className="form-control input-sm"
          style={{
            height: 21,
            padding: "1px 4px",
            fontSize: 11,
            textAlign: isTextField ? "left" : "right",
            width: "100%",
            minWidth: isTextField ? 56 : 42,
          }}
          value={String(val)}
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => onCellEdit(absIdx, col.field, e.target.value)}
        />
      );
    }

    if (fLower === "modeofdelivery") {
      const modeNum = Number(row.modeofdelivery ?? 0);
      const imgFile = modeNum === 1 ? "delivery-1.png" : modeNum === 2 ? "delivery-2.png" : "delivery-0.png";
      return (
        <button
          type="button"
          className="btn btn-link btn-xs"
          style={{ padding: 0, display: "inline-flex", alignItems: "center" }}
          onClick={(e) => {
            e.stopPropagation();
            onRowEdit?.(row, absIdx);
          }}
          title="Open record"
        >
          <img
            src={`/clientside/dist/img/${imgFile}`}
            alt="Action"
            style={{ width: 20, height: 20, objectFit: "contain" }}
          />
        </button>
      );
    }

    if (fLower === "chequeaction") {
      return (
        <span style={{ display: "inline-flex", gap: 3 }}>
          <button type="button" className="btn btn-default btn-xs" onClick={(e) => { e.stopPropagation(); onChequeAction?.(row, "Edit"); }}>Edit</button>
          <button type="button" className="btn btn-primary btn-xs" onClick={(e) => { e.stopPropagation(); onChequeAction?.(row, "Rejected"); }}>Rejected</button>
          <button type="button" className="btn btn-danger btn-xs" onClick={(e) => { e.stopPropagation(); onChequeAction?.(row, "Cancelled"); }}>Cancelled</button>
          <button type="button" className="btn btn-danger btn-xs" onClick={(e) => { e.stopPropagation(); onChequeAction?.(row, "Bounced"); }}>Bounced</button>
        </span>
      );
    }

    if (col.kind === "AddButtonColumn" || ["action", "edit", "delete", "view", "print"].includes(fLower)) {
      if (row.parent === false) return "";
      const isVoucherRow = row.voucherno !== undefined;
      return (
        <span style={{ display: "inline-flex", gap: 4 }}>
          {(fLower === "edit" || fLower === "action" || fLower === "view") && onRowEdit && (
            <button
              type="button"
              className={`btn btn-xs ${isVoucherRow ? "btn-success" : "btn-info"}`}
              style={isVoucherRow ? { width: 24, height: 20, padding: 0, lineHeight: 0 } : { padding: "1px 5px" }}
              onClick={(e) => {
                e.stopPropagation();
                onRowEdit(row, absIdx);
              }}
              title="Open / Edit"
            >
              <i className="fa fa-edit" />
            </button>
          )}
          {(fLower === "delete" || fLower === "action") && onRowDelete && (
            <button
              type="button"
              className="btn btn-xs btn-danger"
              style={isVoucherRow ? { width: 24, height: 20, padding: 0, lineHeight: 0 } : { padding: "1px 5px" }}
              onClick={(e) => {
                e.stopPropagation();
                onRowDelete(row, absIdx);
              }}
              title="Delete"
            >
              <i className="fa fa-trash" />
            </button>
          )}
          {fLower === "print" && onRowPrint && (
            <button
              type="button"
              className="btn btn-xs btn-info"
              style={isVoucherRow ? { width: 24, height: 20, padding: 0, lineHeight: 0 } : { padding: "1px 5px" }}
              onClick={(e) => {
                e.stopPropagation();
                onRowPrint(row, absIdx);
              }}
              title="Print PDF"
            >
              <i className="fa fa-file-pdf-o" />
            </button>
          )}
        </span>
      );
    }

    if (fLower === "mode" || fLower === "date") {
      return resolveRefText(row, col.field, false);
    }

    const raw = row[col.field] ?? row[fLower];
    if (fLower === "sno" && (raw === undefined || raw === null || raw === "")) {
      return String(absIdx + 1);
    }
    if (raw === undefined || raw === null || raw === "") return "";

    // Status pill styling when showing statusname
    if (fLower === "statusname") {
      const txt = String(raw);
      const color =
        txt === "Completed" || txt === "Received"
          ? "#15803d"
          : txt === "Cancelled" || txt.includes("HOLD")
            ? "#b91c1c"
            : txt === "Working" || txt.includes("Preparing") || txt.includes("Preparation")
              ? "#b45309"
              : "#0369a1";
      return <span style={{ fontWeight: 600, color }}>{txt}</span>;
    }

    // Attempt reference ID lookup if column uses AddReferenceColumn or ends in id
    if (col.kind === "AddReferenceColumn" || (fLower.endsWith("id") && fLower !== "id")) {
      return resolveRefText(row, col.field, true, col.ref);
    }

    if (
      col.format === "N2" ||
      col.format === "N0" ||
      fLower === "age" ||
      (typeof raw === "number" &&
        (fLower.includes("amount") ||
          fLower.includes("price") ||
          fLower.includes("total") ||
          fLower.includes("cost") ||
          fLower.includes("value") ||
          fLower.includes("margin") ||
          fLower.includes("disc") ||
          fLower.includes("mrp") ||
          fLower.includes("final") ||
          fLower.includes("qty") ||
          fLower.includes("tax")))
    ) {
      return <span style={{ float: "right" }}>{formatIndianNumber(Math.round(Number(raw)), 0)}</span>;
    }
    if ((col.format === "dd/MM/yyyy" || col.format === "dd-MM-yyyy") && typeof raw === "string") {
      const m = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
      if (m) {
        const sep = col.format.includes("/") ? "/" : "-";
        return `${m[3]}${sep}${m[2]}${sep}${m[1]}`;
      }
    }
    if (fLower === "displayname" && Number(row.itemlevel || row.indent || 0) > 0) {
      return (
        <span style={{ paddingLeft: Number(row.itemlevel || row.indent) * 20, display: "inline-block" }}>
          {String(raw)}
        </span>
      );
    }
    if (fLower === "opening" || fLower === "openingdisplay") {
      return <span style={{ float: "right" }}>{String(raw)}</span>;
    }
    if (typeof raw === "boolean") return raw ? "Yes" : "No";
    if (typeof raw === "object") return JSON.stringify(raw);
    return String(raw);
  };

  const resolvedFooterTotals = useMemo(() => {
    if (footerTotals) return footerTotals;
    const totalCols = effectiveColumns.filter((c) => c.total);
    if (totalCols.length === 0 || filteredRows.length === 0) return undefined;
    const out: Record<string, number> = {};
    for (const c of totalCols) {
      out[c.field] = filteredRows.reduce((s, r) => s + (Number(r[c.field] ?? r[c.field.toLowerCase()] ?? 0) || 0), 0);
    }
    return out;
  }, [footerTotals, effectiveColumns, filteredRows]);

  const showingFrom = totalRecords === 0 ? 0 : startIdx + 1;
  const showingTo = Math.min(startIdx + pageSize, totalRecords);

  return (
    <div id={id} className="infygrid-shell" style={{ marginTop: 4 }}>
      <div className="infygrid-viewport">
        <table className="infygrid-table">
          <thead>
            <tr className="infygrid-head">
              {enableSelection && (
                <th style={{ width: 28, textAlign: "center" }}>
                  <input
                    type="checkbox"
                    checked={allPagedSelected}
                    onChange={toggleAllOnPage}
                    title="Select all on page"
                  />
                </th>
              )}
              {effectiveColumns.map((col, i) => {
                const fLower = col.field.toLowerCase();
                const isIconCol = fLower === "modeofdelivery" || fLower === "__select";
                const isCheckboxCol = checkboxFields.map((f) => f.toLowerCase()).includes(fLower) || col.header === "__CHECKBOX__";
                const isWarningHeader = col.header === "__WARNING__" || fLower === "warning";
                const rawHeader = col.header ?? col.field;
                const cleanHeader = isIconCol
                  ? ""
                  : rawHeader
                    .replace(/<[^>]*>?/g, "")
                    .replace(/class=['"][^'"]*['"]/g, "")
                    .trim();
                const displayHeader = col.header === "" ? "" : cleanHeader || "Action";
                const isGroupCol = fLower === "grouping";
                const allCbChecked = isCheckboxCol && pagedRows.length > 0 && pagedRows.every((r) => Boolean(r[col.field] ?? r[fLower]));
                return (
                  <th
                    key={col.field + i}
                    style={{
                      width:
                        isIconCol || isGroupCol
                          ? (col.width || 28)
                          : fLower === "name" || fLower === "productname"
                            ? Math.max(col.width || 200, 220)
                            : Math.min(col.width || 80, 210),
                      minWidth:
                        isIconCol || isGroupCol
                          ? (col.width || 24)
                          : fLower === "name" || fLower === "productname"
                            ? Math.max(col.width || 200, 220)
                            : Math.min(col.width || 80, 210),
                      textAlign: isIconCol || isGroupCol || isCheckboxCol || isWarningHeader ? "center" : undefined,
                    }}
                  >
                    {isGroupCol && onHeaderToggleExpand && filteredRows.length > 0 ? (
                      <button
                        type="button"
                        className="btn btn-link btn-xs"
                        style={{ padding: 0, minWidth: 18, color: "#0c4a6e" }}
                        onClick={onHeaderToggleExpand}
                        title={allExpanded ? "Collapse all groups" : "Expand all groups"}
                      >
                        <i className={`fa ${allExpanded ? "fa-minus-square-o" : "fa-plus-square-o"}`} />
                      </button>
                    ) : isCheckboxCol && onCheckboxHeaderToggle ? (
                      <input
                        type="checkbox"
                        checked={allCbChecked}
                        style={{ margin: 0, cursor: "pointer", verticalAlign: "middle" }}
                        onChange={(e) => onCheckboxHeaderToggle?.(col.field, e.target.checked)}
                      />
                    ) : isWarningHeader ? (
                      <i className="fa fa-warning" title="Warning" />
                    ) : (
                      displayHeader
                    )}
                  </th>
                );
              })}
            </tr>
            {!hideFilterRow && (
              <tr className="infygrid-filter">
                {enableSelection && <th />}
                {effectiveColumns.map((col, i) => {
                  const fLower = col.field.toLowerCase();
                  if (fLower === "__select") {
                    return (
                      <th key={col.field + "_f_" + i} style={{ textAlign: "center" }}>
                        <input
                          type="checkbox"
                          checked={allPagedSelected}
                          onChange={toggleAllOnPage}
                          title="Select all on page"
                          style={{ width: "auto", height: "auto", margin: 0, verticalAlign: "middle" }}
                        />
                      </th>
                    );
                  }
                  const allowMap = allowFilterFields.map((f) => f.toLowerCase());
                  const noFilter =
                    !allowMap.includes(fLower) &&
                    (col.kind === "AddButtonColumn" ||
                      ["edit", "delete", "smmchange", "smchange", "action", "view", "modeofdelivery", "sno"].includes(fLower) ||
                      hideFilterFields.includes(fLower));
                  return (
                    <th key={col.field + "_f_" + i}>
                      {!noFilter ? (
                        <input
                          type="text"
                          value={filters[col.field] || ""}
                          onChange={(e) => {
                            setFilters((prev) => ({ ...prev, [col.field]: e.target.value }));
                            setPage(1);
                          }}
                          placeholder={hideFilterPlaceholders ? "" : "Filter..."}
                        />
                      ) : null}
                    </th>
                  );
                })}
              </tr>
            )}
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td
                  colSpan={effectiveColumns.length + (enableSelection ? 1 : 0)}
                  style={{ textAlign: "center", color: "#475569", padding: 18 }}
                >
                  <i className="fa fa-spinner fa-spin" /> Loading records from database...
                </td>
              </tr>
            ) : pagedRows.length === 0 ? (
              emptyText === "" ? null : (
                <tr className="infygrid-empty-row">
                  <td
                    colSpan={effectiveColumns.length + (enableSelection ? 1 : 0)}
                    style={{ textAlign: "center", color: "#64748b", padding: 18 }}
                  >
                    {emptyText !== undefined
                      ? emptyText
                      : "No records found. Fill the entry form or click New / Save to add records."}
                  </td>
                </tr>
              )
            ) : (
              pagedRows.map((row, rIdx) => {
                const absIdx = startIdx + rIdx;
                const rowKey = getRowKey(row, absIdx);
                const isSelected = selectedSet.has(rowKey);
                return (
                  <tr
                    key={rowKey}
                    className={isSelected ? "infygrid-row-selected" : ""}
                    onClick={() => toggleSingleRow(rowKey, row, absIdx)}
                    onDoubleClick={() => onRowEdit?.(row, absIdx)}
                  >
                    {enableSelection && (
                      <td
                        style={{ textAlign: "center" }}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleSingleRow(rowKey, row, absIdx);
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => { }}
                        />
                      </td>
                    )}
                    {effectiveColumns.map((col, cIdx) => {
                      const fLower = col.field.toLowerCase();
                      const isCentered =
                        fLower === "modeofdelivery" ||
                        fLower === "sno" ||
                        fLower === "warning" ||
                        checkboxFields.map((f) => f.toLowerCase()).includes(fLower);
                      if (fLower === "__select") {
                        return (
                          <td
                            key={col.field + "_" + cIdx}
                            style={{ textAlign: "center" }}
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleSingleRow(rowKey, row, absIdx);
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => { }}
                            />
                          </td>
                        );
                      }
                      const cellNode = resolveCell(row, col, absIdx);
                      const cellTitle =
                        typeof cellNode === "string" || typeof cellNode === "number"
                          ? String(cellNode)
                          : undefined;
                      return (
                        <td
                          key={col.field + "_" + cIdx}
                          title={cellTitle}
                          style={isCentered ? { textAlign: "center" } : undefined}
                        >
                          {cellNode}
                        </td>
                      );
                    })}
                  </tr>
                );
              })
            )}
          </tbody>
          {resolvedFooterTotals && (
            <tfoot>
              <tr className="infygrid-totals-foot">
                {enableSelection && <td />}
                {effectiveColumns.map((col, cIdx) => {
                  const val = resolvedFooterTotals[col.field] ?? resolvedFooterTotals[col.field.toLowerCase()];
                  if (val === undefined) return <td key={col.field + "_ft_" + cIdx} />;
                  return (
                    <td key={col.field + "_ft_" + cIdx} style={{ textAlign: "right", fontWeight: 700 }}>
                      {typeof val === "number" ? formatIndianNumber(Math.round(val), 0) : val}
                    </td>
                  );
                })}
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {compactFooter ? (
        <div className="infygrid-footer infygrid-footer-compact">
          <div className="infygrid-compact-left">
            <div className="infygrid-pager">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage(1)}
                title="First page"
              >
                |&lt;
              </button>
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                title="Previous page"
              >
                &lt;
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                title="Next page"
              >
                &gt;
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage(totalPages)}
                title="Last page"
              >
                &gt;|
              </button>
            </div>
            <span className="infygrid-compact-count">
              {totalRecords === 0
                ? "Showing all 0 rows"
                : totalPages <= 1
                  ? `Showing all ${totalRecords} rows`
                  : `Showing ${showingFrom}–${showingTo} of ${totalRecords} rows`}
            </span>
          </div>
          <span className="infygrid-compact-hint" title="Column info">
            <i className="fa fa-lightbulb-o" />
          </span>
        </div>
      ) : (
        <div className="infygrid-footer">
          <div style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
            <span>
              Showing <b>{showingFrom}</b>–<b>{showingTo}</b> of <b>{totalRecords}</b> records
            </span>
            {selectedSet.size > 0 && (
              <span className="label label-info" style={{ fontSize: 10.5 }}>
                {selectedSet.size} selected
              </span>
            )}
            <label style={{ margin: 0, fontWeight: 400, display: "inline-flex", alignItems: "center", gap: 4 }}>
              Rows:
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                style={{ height: 22, fontSize: 11, border: "1px solid #cbd5e1", borderRadius: 2 }}
              >
                <option value={15}>15</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </label>
          </div>

          <div className="infygrid-pager">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage(1)}
              title="First page"
            >
              |&lt;
            </button>
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              title="Previous page"
            >
              &lt;
            </button>
            <span style={{ padding: "0 6px" }}>
              Page <b>{safePage}</b> of <b>{totalPages}</b>
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              title="Next page"
            >
              &gt;
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage(totalPages)}
              title="Last page"
            >
              &gt;|
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
