import { apiClient } from "../api/client";
import type { GridColDef } from "./InfyGridView";

export function createReferencelistInit(
  pathname: string,
  schemaReferenceTypes?: Array<{ code: string; name: string }>
): Record<string, any> {
  const lowerPath = pathname.toLowerCase();
  const baseTypes = Array.isArray(schemaReferenceTypes) ? schemaReferenceTypes : [];
  let filteredTypes = baseTypes;
  if (lowerPath.includes("productreflist")) {
    const prodCodes = new Set([
      "BRAND",
      "SIZE",
      "SIZEGROUP",
      "PATTERN",
      "STYLE",
      "TYPE",
      "COLOUR",
      "MATERIAL",
      "SLEEVE",
      "FIT",
      "SEASON",
      "PRODUCTDIVISION",
      "CLASSIFICATION",
      "UOM",
    ]);
    const hasBrand = baseTypes.some((t) => String(t.code).toUpperCase() === "BRAND");
    const merged = hasBrand ? baseTypes : [...baseTypes, { code: "BRAND", name: "BRAND" }];
    filteredTypes = merged.filter((t) => prodCodes.has(String(t.code).toUpperCase()));
  }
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
