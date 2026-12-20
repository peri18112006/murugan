import type React from "react";
import { apiClient } from "../api/client";
import { validateGstinFormat } from "../utils/gstValidation";
import { exportRowsToCsv } from "../utils/format";

export function createEmptyAddressItem(): Record<string, any> {
  return {
    typeid: "",
    contactnumber: "",
    address: "",
    cityid: "",
    stateid: "",
    countryid: "",
    pincode: "",
    typename: "",
    editingIndex: -1,
  };
}

export function createEmptySlideItem(): Record<string, any> {
  return {
    title: "",
    image: "",
    filename: "",
    contenttype: "",
    typename: "",
    editingIndex: -1,
  };
}

export function createEmptySupplierEntity(): Record<string, any> {
  return {
    id: 0,
    rowtype: 0,
    code: "",
    name: "",
    companyname: "",
    contactperson: "",
    contactnumber: "",
    emailid: "",
    locationid: 1,
    suppliergroupid: "",
    buyergroupid: "",
    deliverylocationid: "",
    minpurdisctpercentage: "",
    intrateagrmnt: "",
    intrateagrmntdays: "",
    discountdays: "",
    discountpercentage: "",
    minmargin: "",
    maxmargin: "",
    creditdays: 0,
    soldpercentage: 0,
    autopo_lead: "",
    autopo_rate: "",
    limit_billvaluetaxable: false,
    limit_billvalue: "",
    isunregistered: false,
    supportpo: false,
    activatedon: "",
    deactivatedon: "",
    closed: false,
    asupplierid: "",
    internal: false,
    isactive: true,
    activestatus: 2,
    defaultsectionid: "",
    remarks: "",
    product: [],
    brand: [],
    companylist: [],
  };
}

export function createEmptySupplierCompanyEntity(): Record<string, any> {
  return {
    id: 0,
    supplierid: 0,
    name: "",
    tinanddate: "",
    address: "",
    cityid: "",
    districtid: "",
    stateid: 33,
    countryid: 1,
    pincode: "",
    preferredtransportid: "",
    msmeno: "",
    tdsgroupid: "",
    agentid: "",
    tan: "",
    pan: "",
    bankid: "",
    bankbranch: "",
    bankaccountname: "",
    bankifci: "",
    bankaccountno: "",
    isinterstatesale: false,
    addresslist: [],
    attachment: [],
  };
}

export function createSupplierControllerInit(): Record<string, any> {
  return {
    Suppliers: createEmptySupplierEntity(),
    SupplierCompany: createEmptySupplierCompanyEntity(),
    AddressItem: createEmptyAddressItem(),
    Addlists: { productname: "", brandname: "" },
    Slide: createEmptySlideItem(),
    SearchCondition: {
      name: "",
      tinanddate: "",
      cityid: "",
      agentid: "",
      rowtype: -1,
      activestatus: "",
      inactive: false,
      closed: false,
      isinterstatesale: false,
      hasgst: false,
    },
  };
}

export function hydrateSupplierScopeState(
  raw: Record<string, any>
): { Suppliers: Record<string, any>; SupplierCompany: Record<string, any> } {
  const baseSup = createEmptySupplierEntity();
  const baseCo = createEmptySupplierCompanyEntity();
  const compSrc =
    raw.SupplierCompany ||
    (Array.isArray(raw.companylist) && raw.companylist[0]) ||
    {};

  const companyObj: Record<string, any> = {
    ...baseCo,
    ...compSrc,
    supplierid: raw.id ?? compSrc.supplierid ?? 0,
    name: compSrc.name ?? raw.companyname ?? raw.name ?? "",
    tinanddate: compSrc.tinanddate ?? raw.tinanddate ?? raw.gstno ?? "",
    address: compSrc.address ?? raw.address ?? "",
    cityid: compSrc.cityid ?? raw.cityid ?? "",
    addresslist: Array.isArray(compSrc.addresslist) ? compSrc.addresslist : [],
    attachment: Array.isArray(compSrc.attachment) ? compSrc.attachment : [],
  };

  const supObj: Record<string, any> = {
    ...baseSup,
    ...raw,
    product: Array.isArray(raw.product) ? raw.product : [],
    brand: Array.isArray(raw.brand) ? raw.brand : [],
    companylist: [companyObj],
    defaultsectionid: raw.defaultsectionid ?? "",
    remarks: raw.remarks ?? "",
  };

  return { Suppliers: supObj, SupplierCompany: companyObj };
}

export async function dispatchSupplierAction(
  shortFn: string,
  args: any[],
  localVars: Record<string, any>,
  cur: Record<string, any>,
  setScope: React.Dispatch<React.SetStateAction<Record<string, any>>>,
  notify: (msg: string, kind?: "success" | "error" | "info") => void,
  setGridLoading: (v: boolean) => void,
  selectedGridRows: Record<string, any>[],
  setActiveTabMap: React.Dispatch<React.SetStateAction<Record<string, string>>>,
  buildNavObject: (mode: "EDIT" | "SEARCH", setMode: (m: "EDIT" | "SEARCH") => void) => Record<string, any>,
  invalidateSupplierRefCache: () => void,
  openDialog: (id: string) => void,
  closeDialog: () => void
): Promise<boolean> {
  const setSearchMode = (showSearch: boolean) => {
    const m = showSearch ? "SEARCH" : "EDIT";
    setScope((prev) => ({
      ...prev,
      ShowSearch: showSearch,
      ShowNew: !showSearch,
      Navigation: buildNavObject(m, (nm) => setSearchMode(nm === "SEARCH")),
    }));
  };

  if (shortFn === "New") {
    setScope((prev) => ({
      ...prev,
      ...createSupplierControllerInit(),
      ShowSearch: false,
      ShowNew: true,
      Navigation: buildNavObject("EDIT", (nm) => setSearchMode(nm === "SEARCH")),
    }));
    setActiveTabMap({});
    return true;
  }

  if (shortFn === "RowTypeChanged") {
    return true;
  }

  if (shortFn === "citychanged") {
    return true;
  }

  // Advance Col 1: Address List
  if (shortFn === "AddAddress") {
    const addr = cur.AddressItem || {};
    const typeId = addr.typeid;
    const contactNo = String(addr.contactnumber || "").trim();
    const addressTxt = String(addr.address || "").trim();
    if (typeId === undefined || typeId === null || typeId === "") {
      notify("Please select Address type.", "error");
      return true;
    }
    if (!contactNo) {
      notify("Please enter Contact No.", "error");
      return true;
    }
    if (!addressTxt) {
      notify("Please enter Address.", "error");
      return true;
    }
    const matchedType = (cur.AddressTypes || []).find((t: any) => String(t.id) === String(typeId));
    const typeName = matchedType?.name || String(addr.typename || "");
    const nextEntry = {
      id: addr.id || Date.now(),
      typeid: Number(typeId),
      typename: typeName,
      contactnumber: contactNo,
      address: addressTxt,
      cityid: addr.cityid ? Number(addr.cityid) : "",
      stateid: addr.stateid ? Number(addr.stateid) : "",
      countryid: addr.countryid ? Number(addr.countryid) : "",
      pincode: String(addr.pincode || "").trim(),
    };
    setScope((prev) => {
      const co = { ...(prev.SupplierCompany || {}) };
      const list = Array.isArray(co.addresslist) ? [...co.addresslist] : [];
      const editIdx = typeof addr.editingIndex === "number" ? addr.editingIndex : -1;
      if (editIdx >= 0 && editIdx < list.length) {
        list[editIdx] = nextEntry;
      } else {
        list.push(nextEntry);
      }
      co.addresslist = list;
      return {
        ...prev,
        SupplierCompany: co,
        AddressItem: createEmptyAddressItem(),
      };
    });
    notify("Address added to list", "success");
    return true;
  }

  if (shortFn === "ManagesearchAddressItem") {
    const subAct = String(args[0] || "");
    const target = args[1] || localVars.item;
    if (!target) return true;
    setScope((prev) => {
      const co = { ...(prev.SupplierCompany || {}) };
      const list = Array.isArray(co.addresslist) ? [...co.addresslist] : [];
      if (subAct === "Delete") {
        co.addresslist = list.filter((it) => it !== target);
        return { ...prev, SupplierCompany: co };
      }
      if (subAct === "Edit") {
        const idx = list.indexOf(target);
        return {
          ...prev,
          AddressItem: {
            ...createEmptyAddressItem(),
            ...target,
            editingIndex: idx,
          },
        };
      }
      return prev;
    });
    if (subAct === "Delete") notify("Address removed", "info");
    return true;
  }

  // Advance Col 2: Product & Brand
  if (shortFn === "ManageProducts") {
    const pid = cur.Addlists?.productname;
    if (pid === undefined || pid === null || pid === "" || pid === "'") {
      notify("Please select a Product first.", "error");
      return true;
    }
    const numId = Number(pid);
    const existing: any[] = Array.isArray(cur.Suppliers?.product) ? cur.Suppliers.product : [];
    if (existing.some((p) => Number(p.id) === numId)) {
      notify("Product is already added.", "info");
      return true;
    }
    setScope((prev) => ({
      ...prev,
      Suppliers: {
        ...(prev.Suppliers || {}),
        product: [...(prev.Suppliers?.product || []), { id: numId }],
      },
      Addlists: { ...(prev.Addlists || {}), productname: "" },
    }));
    notify("Product added", "success");
    return true;
  }

  if (shortFn === "ManageBrands") {
    const bid = cur.Addlists?.brandname;
    if (bid === undefined || bid === null || bid === "" || bid === "'") {
      notify("Please select a Brand first.", "error");
      return true;
    }
    const numId = Number(bid);
    const existing: any[] = Array.isArray(cur.Suppliers?.brand) ? cur.Suppliers.brand : [];
    if (existing.some((b) => Number(b.id) === numId)) {
      notify("Brand is already added.", "info");
      return true;
    }
    setScope((prev) => ({
      ...prev,
      Suppliers: {
        ...(prev.Suppliers || {}),
        brand: [...(prev.Suppliers?.brand || []), { id: numId }],
      },
      Addlists: { ...(prev.Addlists || {}), brandname: "" },
    }));
    notify("Brand added", "success");
    return true;
  }

  if (shortFn === "ManageList") {
    const subAct = String(args[0] || "");
    const target = args[1] || localVars.item;
    setScope((prev) => {
      const s = { ...(prev.Suppliers || {}) };
      if (subAct === "Deleteproduct") {
        s.product = (s.product || []).filter((x: any) => x !== target && Number(x.id) !== Number(target?.id));
      } else if (subAct === "Deletebrand") {
        s.brand = (s.brand || []).filter((x: any) => x !== target && Number(x.id) !== Number(target?.id));
      }
      return { ...prev, Suppliers: s };
    });
    notify(subAct === "Deleteproduct" ? "Product removed" : "Brand removed", "info");
    return true;
  }

  // Advance Col 3: File Attachments
  if (shortFn === "CaptureImage") {
    const fileInput = document.querySelector<HTMLInputElement>(".supplier-page #advanceinfo input[type='file']");
    if (fileInput) {
      fileInput.click();
    } else {
      notify("Use Upload Files to select an attachment.", "info");
    }
    return true;
  }

  if (shortFn === "AddSlide") {
    const slide = cur.Slide || {};
    const typeId = slide.title;
    const imgKey = String(slide.image || "").trim();
    if (typeId === undefined || typeId === null || typeId === "") {
      notify("Please select an attachment Type.", "error");
      return true;
    }
    if (!imgKey) {
      notify("Please select a file via Upload Files or Camera first.", "error");
      return true;
    }
    const matchedDoc = (cur.DocTypes || []).find((d: any) => String(d.id) === String(typeId));
    const typeName = matchedDoc?.name || String(slide.typename || "");
    const nextSlide = {
      id: slide.id || Date.now(),
      title: Number(typeId),
      typename: typeName,
      image: imgKey,
      filename: slide.filename || imgKey,
      contenttype: slide.contenttype || "image/png",
    };
    setScope((prev) => {
      const co = { ...(prev.SupplierCompany || {}) };
      const list = Array.isArray(co.attachment) ? [...co.attachment] : [];
      const editIdx = typeof slide.editingIndex === "number" ? slide.editingIndex : -1;
      if (editIdx >= 0 && editIdx < list.length) {
        list[editIdx] = nextSlide;
      } else {
        list.push(nextSlide);
      }
      co.attachment = list;
      return {
        ...prev,
        SupplierCompany: co,
        Slide: createEmptySlideItem(),
      };
    });
    notify("Attachment added", "success");
    return true;
  }

  if (shortFn === "ManagesearchSlideItem") {
    const subAct = String(args[0] || "");
    const target = args[1] || localVars.item;
    if (!target) return true;
    setScope((prev) => {
      const co = { ...(prev.SupplierCompany || {}) };
      const list = Array.isArray(co.attachment) ? [...co.attachment] : [];
      if (subAct === "DeleteSlide") {
        co.attachment = list.filter((it) => it !== target);
        return { ...prev, SupplierCompany: co };
      }
      if (subAct === "EditSlide") {
        const idx = list.indexOf(target);
        return {
          ...prev,
          Slide: {
            ...createEmptySlideItem(),
            ...target,
            editingIndex: idx,
          },
        };
      }
      return prev;
    });
    if (subAct === "DeleteSlide") notify("Attachment removed", "info");
    return true;
  }

  // Primary + Advance Save
  if (shortFn === "Save") {
    const sup = { ...(cur.Suppliers || {}) };
    const comp = { ...(cur.SupplierCompany || {}) };
    if (!String(sup.name || "").trim()) {
      notify("Supplier Name is required.", "error");
      return true;
    }
    if (!String(comp.name || "").trim()) {
      notify("Company Reg.Name is required.", "error");
      return true;
    }
    if (!String(sup.contactperson || "").trim()) {
      notify("Contact Person is required.", "error");
      return true;
    }
    if (!String(sup.contactnumber || "").trim()) {
      notify("Contact No is required.", "error");
      return true;
    }
    if (!String(comp.address || "").trim()) {
      notify("Address is required.", "error");
      return true;
    }
    const rawGst = comp.tinanddate || sup.tinanddate || sup.gstno || "";
    const gstCheck = validateGstinFormat(rawGst, false);
    if (!gstCheck.valid) {
      notify(gstCheck.error, "error");
      return true;
    }
    if (gstCheck.normalized) {
      comp.tinanddate = gstCheck.normalized;
      sup.tinanddate = gstCheck.normalized;
    }

    setGridLoading(true);
    try {
      const res: any = await apiClient.quantoService("SupplierService", "Save", {
        Item: {
          Suppliers: sup,
          SupplierCompany: comp,
        },
      });
      const wasEditingExisting = Number(sup.id || 0) > 0;
      const saved = res?.Item || res || {};
      const hydrated = hydrateSupplierScopeState(saved);
      invalidateSupplierRefCache();
      const freshList: any = await apiClient.quantoService("SupplierService", "Search", {
        Item: cur.SearchCondition || {},
      });
      const rows = Array.isArray(freshList) ? freshList : [];
      const freshSaved =
        rows.find((r: any) => String(r.id) === String(saved.id)) || saved;
      const refreshedHydrated = hydrateSupplierScopeState(freshSaved);
      setScope((prev) => ({
        ...prev,
        ...(wasEditingExisting ? refreshedHydrated : createSupplierControllerInit()),
        SearchResult: rows,
        List: rows,
      }));
      notify(`Supplier ${hydrated.Suppliers.name || ""} saved to SQLite.`, "success");
    } catch (e: any) {
      notify(e?.message || "Failed to save supplier", "error");
    } finally {
      setGridLoading(false);
    }
    return true;
  }

  // Search Grid
  if (shortFn === "Search" || shortFn === "SwitchPanel") {
    if (shortFn === "SwitchPanel") {
      const nextShowSearch = !cur.ShowSearch;
      if (nextShowSearch) {
        setGridLoading(true);
        try {
          const res: any = await apiClient.quantoService("SupplierService", "Search", {
            Item: cur.SearchCondition || {},
          });
          setScope((prev) => ({
            ...prev,
            SearchResult: Array.isArray(res) ? res : [],
            ShowSearch: true,
            ShowNew: false,
            Navigation: buildNavObject("SEARCH", (nm) => setSearchMode(nm === "SEARCH")),
          }));
        } finally {
          setGridLoading(false);
        }
      } else {
        setSearchMode(false);
      }
      return true;
    }
    setGridLoading(true);
    try {
      const res: any = await apiClient.quantoService("SupplierService", "Search", {
        Item: cur.SearchCondition || {},
      });
      const rows = Array.isArray(res) ? res : [];
      setScope((prev) => ({ ...prev, SearchResult: rows, List: rows }));
    } catch (e: any) {
      notify(e?.message || "Supplier search failed", "error");
    } finally {
      setGridLoading(false);
    }
    return true;
  }

  // Grid Row Edit / Delete
  if (shortFn === "ManageSearchItem") {
    const subAct = String(args[0] || "");
    const target = args[1] || localVars.row || localVars.item;
    if (!target) return true;
    if (subAct === "Delete") {
      if (!window.confirm(`Delete supplier "${target.name || target.code}"?`)) return true;
      setGridLoading(true);
      try {
        await apiClient.quantoService("SupplierService", "Delete", { id: target.id });
        invalidateSupplierRefCache();
        setScope((prev) => ({
          ...prev,
          SearchResult: (prev.SearchResult || []).filter((r: any) => Number(r.id) !== Number(target.id)),
          ...(Number(prev.Suppliers?.id) === Number(target.id) ? createSupplierControllerInit() : {}),
        }));
        notify("Supplier deleted", "info");
      } catch (e: any) {
        notify(e?.message || "Delete failed", "error");
      } finally {
        setGridLoading(false);
      }
      return true;
    }
    if (subAct === "Edit") {
      setGridLoading(true);
      try {
        const res: any = await apiClient.quantoService("SupplierService", "PrepareList", { id: target.id });
        const fullItem = res && typeof res === "object" ? res : target;
        const hydrated = hydrateSupplierScopeState(fullItem);
        setScope((prev) => ({
          ...prev,
          ...hydrated,
          AddressItem: createEmptyAddressItem(),
          Addlists: { productname: "", brandname: "" },
          Slide: createEmptySlideItem(),
          ShowSearch: false,
          ShowNew: true,
          Navigation: buildNavObject("EDIT", (nm) => setSearchMode(nm === "SEARCH")),
        }));
        notify(`Loaded ${hydrated.Suppliers.name} for editing`, "success");
      } catch (e: any) {
        notify(e?.message || "Failed to load supplier details", "error");
      } finally {
        setGridLoading(false);
      }
      return true;
    }
  }

  if (shortFn === "Export") {
    const rows: any[] = cur.SearchResult || [];
    const cols = ["code", "name", "companyname", "city", "tinanddate", "contactnumber", "emailid", "address"];
    exportRowsToCsv(
      "Suppliers.csv",
      ["Code", "Supplier Name", "Reg.Name", "City", "GST", "Mobile", "Mail", "Address"],
      rows.map((r) => cols.map((c) => r[c] ?? ""))
    );
    notify(`Exported ${rows.length} supplier(s)`, "success");
    return true;
  }

  if (shortFn === "ShowStatusDialog") {
    openDialog("ChangeStatusDialog");
    return true;
  }

  if (shortFn === "ChangeStock") {
    const ids = selectedGridRows.map((r) => r.id).filter(Boolean);
    if (ids.length === 0) {
      notify("Select at least one supplier.", "info");
      return true;
    }
    try {
      await apiClient.quantoService("SupplierService", "ChangeStatus", {
        ids,
        statusid: Number(cur.statusid || 2),
      });
      const res: any = await apiClient.quantoService("SupplierService", "Search", {
        Item: cur.SearchCondition || {},
      });
      setScope((prev) => ({ ...prev, SearchResult: Array.isArray(res) ? res : [] }));
      closeDialog();
      notify("Status updated", "success");
    } catch (e: any) {
      notify(e?.message || "Status update failed", "error");
    }
    return true;
  }

  return false;
}
