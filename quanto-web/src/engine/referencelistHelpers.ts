import { apiClient } from "../api/client";
import type { GridColDef } from "./InfyGridView";

export const ORIGINAL_SELECT_TYPE_LIST: Array<{ code: string; name: string }> = [
  { code: "SIZE", name: "SIZE" },
  { code: "FIT", name: "FIT" },
  { code: "PATTERN", name: "PATTERN" },
  { code: "STYLE", name: "STYLE" },
  { code: "TYPE", name: "TYPE" },
  { code: "COLOUR", name: "COLOUR" },
  { code: "MATERIAL", name: "MATERIAL" },
  { code: "SLEEVE", name: "SLEEVE" },
  { code: "STOCKMASTER", name: "STOCK MASTER" },
  { code: "AGENT", name: "AGENT" },
  { code: "UNITS", name: "UNITS" },
  { code: "PRODUCTGROUPS", name: "PRODUCT GROUPS" },
  { code: "PRODUCTHIERARCHY", name: "PRODUCT HIERARCHY" },
  { code: "SUPPLIERGROUP", name: "SUPPLIER GROUP" },
  { code: "CUSTOMERGROUP", name: "CUSTOMER GROUP" },
  { code: "BUYERGROUP", name: "BUYER GROUP" },
  { code: "BARCODE", name: "BARCODE" },
  { code: "SECTION", name: "SECTION" },
  { code: "PRICETAG", name: "PRICE TAG" },
  { code: "SELLINGPRICETEMPLATE", name: "SELLING PRICE TEMPLATE" },
  { code: "PRODUCTCOLOUR", name: "PRODUCT COLOUR" },
  { code: "DAILYPRICEGROUP", name: "DAILY PRICE GROUP" },
  { code: "COREPRODUCTGROUP", name: "CORE PRODUCT GROUP" },
  { code: "DUMPINGGROUP", name: "DUMPING GROUP" },
  { code: "CUSTOMFIELDS", name: "CUSTOM FIELDS" },
];

// Exact 51 Select Type values for Master -> Configuration (/reflist)
export const ORIGINAL_CONFIG_SELECT_TYPE_LIST: Array<{ code: string; name: string }> = [
  { code: "LOCATION", name: "LOCATION" },
  { code: "COUNTER", name: "COUNTER" },
  { code: "TAILORINGUNIT", name: "TAILORING UNIT" },
  { code: "PRFREASON", name: "PRF REASON" },
  { code: "RETURNREASON", name: "RETURN REASON" },
  { code: "SALEREASON", name: "SALE REASON" },
  { code: "SEASONS", name: "SEASONS" },
  { code: "POTYPE", name: "PO TYPE / BUDGET TYPE" },
  { code: "SETTINGS", name: "SETTINGS" },
  { code: "BANK", name: "BANK" },
  { code: "SWIPPINGMACHINE", name: "SWIPPING MACHINE" },
  { code: "CARDTYPES", name: "CARD TYPES" },
  { code: "COURIERTYPE", name: "COURIER TYPE" },
  { code: "SALEAREA", name: "SALE AREA" },
  { code: "DISCOUNTREMARK", name: "DISCOUNT REMARK" },
  { code: "AREAGROUP1", name: "AREA GROUP 1" },
  { code: "AREAGROUP2", name: "AREA GROUP 2" },
  { code: "PRIORITY", name: "PRIORITY" },
  { code: "CITY", name: "CITY" },
  { code: "DISTRICT", name: "DISTRICT" },
  { code: "STATE", name: "STATE" },
  { code: "EXPENSESTYPE", name: "EXPENSES TYPE" },
  { code: "CUSTOMERCATEGORY", name: "CUSTOMER CATEGORY" },
  { code: "VENDOR", name: "VENDOR" },
  { code: "OFFLINECLIENT", name: "OFFLINE CLIENT" },
  { code: "AUTONUMBER", name: "AUTO NUMBER" },
  { code: "LOANPROVIDER", name: "LOAN PROVIDER" },
  { code: "DELIVERYLOCATION", name: "DELIVERYLOCATION" },
  { code: "ADDITIONALCHARGES", name: "ADDITIONAL CHARGES" },
  { code: "UPIPROVIDER", name: "UPI PROVIDER" },
  { code: "JOBCHARGE", name: "JOB WORK CHARGE" },
  { code: "TAILORINGCHARGE", name: "TAILORING CHARGE" },
  { code: "BUNDLERACK", name: "BUNDLE RACK" },
  { code: "DOCUMENTIMPORT", name: "DOCUMENT IMPORT" },
  { code: "SUPPLIERGROUP", name: "SUPPLIER GROUP" },
  { code: "VOUCHERTYPE", name: "VOUCHER TYPE" },
  { code: "BUYERGROUP", name: "BUYER GROUP" },
  { code: "CUSTOMERGROUP", name: "CUSTOMER GROUP" },
  { code: "LEADEVENT", name: "LEAD EVENT" },
  { code: "LEADSTATUS", name: "LEAD STATUS" },
  { code: "LEADPRIORITY", name: "LEAD PRIORITY" },
  { code: "ASSETTYPES", name: "ASSET TYPES" },
  { code: "FOODCOUNTER", name: "FOOD COUNTER" },
  { code: "DOCUMENTTYPE", name: "DOCUMENT TYPE" },
  { code: "CRMSOURCES", name: "CRM SOURCES" },
  { code: "CRMVISITING", name: "CRM VISITING" },
  { code: "PURCHASETYPE", name: "PURCHASE TYPE" },
  { code: "ADDRESSTYPE", name: "ADDRESS TYPE" },
  { code: "TDSGROUP", name: "TDS GROUP" },
  { code: "PERSONS", name: "PERSONS" },
  { code: "DEBITNOTEREASON", name: "DEBIT NOTE REASON" },
];

export function createReferencelistInit(
  pathname: string,
  _schemaReferenceTypes?: Array<{ code: string; name: string }>
): Record<string, any> {
  const isAttrScreen = String(pathname || "").toLowerCase().includes("productreflist");
  const filteredTypes = (isAttrScreen ? ORIGINAL_SELECT_TYPE_LIST : ORIGINAL_CONFIG_SELECT_TYPE_LIST).map((t) => ({
    ...t,
  }));
  return {
    domaintype: "",
    searchtext: "",
    selectedcount: 0,
    ShowNew: false,
    ShowType: true,
    ShowSizeGroup: false,
    ShowProductHierarchy: false,
    SearchCondition: { inactive: false, type: "", searchtext: "" },
    Referencelist: {
      id: 0,
      type: "",
      code: "",
      name: "",
      sortingindex: 0,
      isactive: true,
    },
    ReferenceTypeList: filteredTypes,
    SearchResult: [],
    List: [],
    ResultList: [],
  };
}

export function resolveReferencelistGridCols(): GridColDef[] {
  return [
    { kind: "AddSimpleColumn", field: "code", header: "Code", width: 280, format: "" },
    { kind: "AddSimpleColumn", field: "name", header: "Name", width: 520, format: "" },
    { kind: "AddCustomColumn", field: "isactive", header: "Active", width: 90, format: "" },
    { kind: "AddButtonColumn", field: "action", header: "ACTION", width: 110, format: "" },
  ];
}

function formatErr(err: any, fallback: string): string {
  const detail = err?.response?.data?.detail ?? err?.detail ?? err?.message;
  return detail ? String(detail) : fallback;
}

export async function fetchReferencelistRows(
  scope: Record<string, any>,
  setScope: React.Dispatch<React.SetStateAction<Record<string, any>>>,
  setGridLoading: (b: boolean) => void,
  notify: (msg: string, type?: "success" | "error" | "info") => void,
  overrides?: { domaintype?: string; searchtext?: string; inactive?: boolean }
): Promise<any[]> {
  const domaintype = String(overrides?.domaintype ?? scope.domaintype ?? "").trim();
  const searchtext = String(overrides?.searchtext ?? scope.searchtext ?? "").trim();
  const inactive =
    overrides?.inactive !== undefined
      ? overrides.inactive
      : Boolean(scope.SearchCondition?.inactive);

  if (!domaintype && !searchtext) {
    setScope((prev) => ({ ...prev, SearchResult: [], List: [], ResultList: [], selectedcount: 0 }));
    notify("Select Type or enter Search text.", "info");
    return [];
  }

  setGridLoading(true);
  try {
    const res = await apiClient.quantoService("ReferencelistService", "Search", {
      SearchCondition: {
        type: domaintype,
        domaintype,
        searchtext,
        inactive,
      },
    });
    const rows = Array.isArray(res) ? res : [];
    setScope((prev) => ({
      ...prev,
      SearchResult: rows,
      List: rows,
      ResultList: rows,
      selectedcount: 0,
    }));
    return rows;
  } catch (err) {
    notify(formatErr(err, "Failed to search attributes."), "error");
    return [];
  } finally {
    setGridLoading(false);
  }
}

export async function dispatchReferencelistAction(
  shortFn: string,
  args: any[],
  localVars: Record<string, any>,
  scope: Record<string, any>,
  setScope: React.Dispatch<React.SetStateAction<Record<string, any>>>,
  notify: (msg: string, type?: "success" | "error" | "info") => void,
  setGridLoading: (b: boolean) => void,
  selectedGridRows: any[],
  clearSelection: () => void,
  invalidateRefCache: (attrType?: string) => void
): Promise<boolean> {
  if (shortFn === "Search" || shortFn === "GetDomainValues") {
    clearSelection();
    await fetchReferencelistRows(scope, setScope, setGridLoading, notify);
    return true;
  }

  if (shortFn === "AddNew" || shortFn === "New" || shortFn === "CreateNew") {
    const dt = String(scope.domaintype || "").trim();
    if (!dt) {
      notify("Please Select Type before adding a new attribute.", "info");
      return true;
    }
    setScope((prev) => ({
      ...prev,
      ShowNew: true,
      ShowType: true,
      ShowSizeGroup: false,
      Referencelist: {
        id: 0,
        type: dt,
        code: "",
        name: "",
        sortingindex: (Array.isArray(prev.SearchResult) ? prev.SearchResult.length : 0) + 1,
        isactive: true,
      },
    }));
    return true;
  }

  if (shortFn === "SwitchPanel" || shortFn === "Cancel" || shortFn === "Back") {
    setScope((prev) => ({
      ...prev,
      ShowNew: false,
      ShowSizeGroup: false,
      ShowProductHierarchy: false,
      Referencelist: {
        id: 0,
        type: prev.domaintype || "",
        code: "",
        name: "",
        sortingindex: 0,
        isactive: true,
      },
    }));
    return true;
  }

  if (shortFn === "Save") {
    const ent = scope.Referencelist || {};
    const attrType = String(ent.type || scope.domaintype || "").trim().toUpperCase();
    const code = String(ent.code || "").trim();
    const name = String(ent.name || "").trim();
    if (!attrType) {
      notify("Select Type is required.", "error");
      return true;
    }
    if (!code) {
      notify("Code is required.", "error");
      return true;
    }
    if (!name) {
      notify("Name is required.", "error");
      return true;
    }
    try {
      const saved: any = await apiClient.quantoService("ReferencelistService", "Save", {
        Item: {
          id: Number(ent.id || 0),
          type: attrType,
          code,
          name,
          sortingindex: Number(ent.sortingindex || 0) || 0,
          isactive: ent.isactive !== undefined ? Boolean(ent.isactive) : true,
        },
      });
      invalidateRefCache(attrType);
      notify(Number(ent.id || 0) > 0 ? "Attribute updated successfully." : "Attribute saved successfully.", "success");
      setScope((prev) => ({
        ...prev,
        ShowNew: false,
        domaintype: prev.domaintype || attrType,
        Referencelist: {
          id: 0,
          type: attrType,
          code: "",
          name: "",
          sortingindex: 0,
          isactive: true,
        },
      }));
      await fetchReferencelistRows(
        { ...scope, domaintype: scope.domaintype || attrType },
        setScope,
        setGridLoading,
        notify,
        { domaintype: scope.domaintype || attrType }
      );
      void saved;
    } catch (err) {
      notify(formatErr(err, "Failed to save attribute."), "error");
    }
    return true;
  }

  if (shortFn === "ManageSearchItem") {
    const mode = String(args[0] || localVars.mode || "").trim().toLowerCase();
    const row = (args[1] && typeof args[1] === "object" ? args[1] : localVars.row || localVars.item) || {};
    if (mode === "edit") {
      setScope((prev) => ({
        ...prev,
        ShowNew: true,
        ShowType: true,
        ShowSizeGroup: false,
        Referencelist: {
          id: Number(row.id || 0),
          type: row.type || prev.domaintype || "",
          code: row.code || "",
          name: row.name || "",
          sortingindex: Number(row.sortingindex || 0),
          isactive: row.isactive !== undefined ? Boolean(row.isactive) : true,
        },
      }));
      return true;
    }
    if (mode === "delete") {
      const rid = Number(row.id || 0);
      if (rid <= 0) return true;
      const ok = window.confirm(`Delete attribute '${row.name || row.code || rid}'?`);
      if (!ok) return true;
      try {
        await apiClient.quantoService("ReferencelistService", "DeleteByID", { id: rid });
        invalidateRefCache(row.type || scope.domaintype);
        clearSelection();
        notify("Attribute deleted successfully.", "success");
        await fetchReferencelistRows(scope, setScope, setGridLoading, notify);
      } catch (err) {
        notify(formatErr(err, "Failed to delete attribute."), "error");
      }
      return true;
    }
  }

  if (shortFn === "DeleteSelected") {
    const ids = (selectedGridRows || []).map((r) => Number(r.id || 0)).filter((id) => id > 0);
    if (ids.length === 0) {
      notify("Select one or more attributes to delete.", "info");
      return true;
    }
    const ok = window.confirm(`Delete ${ids.length} selected attribute(s)?`);
    if (!ok) return true;
    try {
      await apiClient.quantoService("ReferencelistService", "DeleteByID", { ids });
      invalidateRefCache(scope.domaintype);
      clearSelection();
      notify(`Deleted ${ids.length} attribute(s).`, "success");
      await fetchReferencelistRows(scope, setScope, setGridLoading, notify);
    } catch (err) {
      notify(formatErr(err, "Failed to delete selected attributes."), "error");
    }
    return true;
  }

  if (shortFn === "MergeSelected") {
    notify("Select target record in Attributes before merging.", "info");
    return true;
  }

  return false;
}
