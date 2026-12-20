import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { apiClient } from "../api/client";
import { MODULE_CATALOG } from "../data/menuCatalog";
import { hasMenuPermission, isRouteAuthorizedForUser } from "../data/menuVisibility";
import { QUANTO_ROUTES } from "../data/routesCatalog";
import { SearchableSelect2 } from "../components/SearchableSelect2";
import { useQuanto } from "../store/quantoStore";
import { useScreenStack } from "../store/screenStack";
import { exportRowsToCsv } from "../utils/format";
import { focusNextFormElement } from "../utils/keyboardNavigation";
import {
  extractPortalGstinsFromRecords,
  normalizeGstin,
  validateGstinFormat,
  validateGstinWithPortal,
} from "../utils/gstValidation";
import {
  SREPORT_URLS,
  SREPORT_SEARCH_ACTIONS,
  resolveReportGridColumns,
  resolveReportGridRows,
} from "../data/sreportsGridConfigs";
import {
  applyJumpPriceAdjustment,
  computePopupTotals,
  distributeQuantity,
  parseJumpSizeSpec,
  validateSizeDetailRows,
} from "./sizeDetailHelpers";
import {
  evalAngularExpr,
  evalSelectOptions,
  getPath,
  interpolateText,
  parseRepeatExpr,
  setPath,
  type ScopeObj,
} from "./exprEval";
import { InfyGridView, type GridColDef } from "./InfyGridView";
import {
  buildSupplierSummaryRows,
  computePaymentFormTotals,
  computePendingTotals,
  createSupplierPaymentInit,
  resolveSupplierPaymentFooterTotals,
  resolveSupplierPaymentGridCols,
  resolveSupplierPaymentGridRows,
} from "./supplierPaymentHelpers";
import {
  getCachedTransportWorkflow,
  getTransportWorkflowStepForRoute,
  makeClientRequestId,
  publishTransportWorkflow,
  refreshTransportWorkflow,
  resetTransportWorkflowState,
  selectTransportWorkflowState,
  type TransportWorkflowState,
} from "./transportWorkflow";
import {
  computeTransportPendingTotals,
  createTransportPaymentInit,
  resolveTransportPaymentFooterTotals,
  resolveTransportPaymentGridCols,
  resolveTransportPaymentGridRows,
} from "./transportPaymentHelpers";
import {
  computeCustomerCollectionTotals,
  createCustomerPaymentInit,
  resolveCustomerPaymentGridCols,
  resolveCustomerPaymentGridRows,
} from "./customerPaymentHelpers";
import {
  buildVoucherSearchRows,
  computeVoucherGstAndTotals,
  createEmptyVoucherEntity,
  createEmptyVoucherItem,
  createVoucherInit,
  loadVoucherLedgerLists,
  resolveVoucherFooterTotals,
  resolveVoucherGridCols,
} from "./voucherHelpers";
import {
  computePettyCashTotalsFromItems,
  createPettyCashInit,
  resolvePettyCashFooterTotals,
  resolvePettyCashGridCols,
  resolvePettyCashGridRows,
} from "./pettyCashHelpers";
import {
  createChequeBoxInit,
  createEmptyChequeBox,
  resolveChequeBoxFooterTotals,
  resolveChequeBoxGridCols,
} from "./chequeBoxHelpers";
import {
  buildDayBookState,
  createDayBookInit,
  resolveDayBookFooterTotals,
  resolveDayBookGridCols,
} from "./daybookHelpers";
import {
  buildTrialBalanceState,
  createTrialBalanceInit,
  resolveTrialBalanceFooterTotals,
  resolveTrialBalanceGridCols,
} from "./trialBalanceHelpers";
import {
  STORE_CONTROLLER_NAMES,
  getStoreControllerInitState,
  dispatchStoreAction,
  resolvePackBarcodeHistoryCols,
  resolveSplitBarcodeGridCols,
  resolveStockAuditGridCols,
  resolvePromotionSearchGridCols,
  resolveStoreTransactionGridCols,
  resolveTailoringGridCols,
} from "./storeHelpers";
import {
  ANALYTICAL_CONTROLLER_NAMES,
  getAnalyticalControllerInitState,
  resolveAnalyticalGridCols,
  resolveAnalyticalGridRows,
  dispatchAnalyticalAction,
} from "./analyticalHelpers";
import {
  createSupplierControllerInit,
  dispatchSupplierAction,
} from "./supplierHelpers";
import {
  createReferencelistInit,
  dispatchReferencelistAction,
  fetchReferencelistRows,
  resolveReferencelistGridCols,
} from "./referencelistHelpers";
import {
  createNewUserScope,
  dispatchUserControllerAction,
  hydrateUserScope,
} from "./userHelpers";

interface ControllerSchemaEntry {
  staticArrays?: Record<string, any[]>;
  refLookups?: Record<string, string>;
  endpoints?: string[];
  gridContainers?: Record<string, GridColDef[]>;
  allGridCols?: GridColDef[];
  scopeObjects?: Record<string, any>;
  initShowSearch?: boolean;
  initShowNew?: boolean;
}

const templateCache = new Map<string, string>();
let schemaCache: Record<string, ControllerSchemaEntry> | null = null;
const refCache = new Map<string, any[]>();

const VOID_TAGS = new Set([
  "area", "base", "br", "col", "embed", "hr", "img", "input",
  "link", "meta", "param", "source", "track", "wbr",
]);

function mapCssClass(cls: string): Record<string, string> {
  return cls ? { className: cls } : {};
}

const SVG_TAGS = new Set([
  "svg", "path", "circle", "rect", "line", "polyline", "polygon", "g", "defs", "lineargradient", "stop",
]);

const REACT_ATTR_MAP: Record<string, string> = {
  name: "name",
  for: "htmlFor",
  class: "className",
  colspan: "colSpan",
  rowspan: "rowSpan",
  maxlength: "maxLength",
  tabindex: "tabIndex",
  "fill-rule": "fillRule",
  "clip-rule": "clipRule",
  "stroke-width": "strokeWidth",
  "stroke-linecap": "strokeLinecap",
  "stroke-linejoin": "strokeLinejoin",
  viewbox: "viewBox",
};

function parseInlineStyle(styleStr: string): React.CSSProperties {
  const out: Record<string, string> = {};
  for (const part of styleStr.split(";")) {
    const idx = part.indexOf(":");
    if (idx <= 0) continue;
    const rawKey = part.slice(0, idx).trim().toLowerCase();
    const val = part.slice(idx + 1).trim();
    if (!rawKey || !val) continue;
    const camel = rawKey.replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
    out[camel] = val;
  }
  return out as React.CSSProperties;
}

function buildNavObject(mode: "EDIT" | "SEARCH", onModeChange: (m: "EDIT" | "SEARCH") => void) {
  const isSearch = mode === "SEARCH";
  return {
    create: !isSearch,
    save: !isSearch,
    delete: !isSearch,
    search: !isSearch,
    edit: isSearch,
    searchentity: isSearch,
    print: true,
    SetMode: (m: string) => onModeChange(m?.toUpperCase() === "SEARCH" ? "SEARCH" : "EDIT"),
  };
}

function detectPrimaryEntityName(ctrlName: string, scopeObjs: Record<string, any>, html: string): string {
  if (ctrlName === "SupplierController") return "Suppliers";
  if (ctrlName === "ReferencelistController") return "Referencelist";
  if (ctrlName === "UserController") return "User";
  if (ctrlName === "NumberConfigurationController") return "AutoNumber";
  if (ctrlName === "InvoiceController") return "InvoiceItem";
  if (
    ctrlName === "LRInvoiceItemsController" ||
    ctrlName === "DirectEntryController" ||
    ctrlName === "LRPOGrnController" ||
    ctrlName === "BarcodeController"
  )
    return "Invoice";
  if (ctrlName === "IssueLRController") return "IssueLR";
  if (ctrlName === "OutwardsController") return "OutWards";
  if (ctrlName === "PurchaseReturnController") return "PurchaseReturn";
  if (ctrlName === "SupplierPaymentController") return "SupplierPayment";
  if (ctrlName === "TransportPaymentController") return "TransportPayment";
  if (ctrlName === "CustomerPaymentController") return "CustomerPayment";
  if (ctrlName === "VoucherController") return "Voucher";
  if (ctrlName === "PettiCashManagementController") return "PettyCash";
  if (ctrlName === "ChequeBoxController") return "ChequeBox";
  if (ctrlName === "SalesOfferReturnController") return "SalesReturnEntry";
  const candidates = [
    "Courier", "Voucher", "Invoice", "ProductRequest", "Customer", "Product",
    "Item", "OutWards", "InWards", "CurrentBill", "Ledger", "Supplier",
    "PurchaseReturn", "StockAdj", "LR",
  ];
  for (const c of candidates) {
    if (scopeObjs[c] && typeof scopeObjs[c] === "object") return c;
  }
  // Check ng-model prefixes in HTML (excluding SearchCondition, loop vars & helper objects)
  const skipPrefixes = new Set([
    "SearchCondition", "SearchCondtion", "SearchRequest", "SearchInvoiceCondition",
    "SearchOutwords", "SearchPaymentCondition", "UserInfo", "License", "Navigation",
    "Pagination", "Slide", "Total", "TaxItem", "Voucheritems", "gst", "item",
    "row", "r", "x", "autoCoding", "SelectedEntity", "CurrentOption",
  ]);
  const counts: Record<string, number> = {};
  for (const m of html.matchAll(/ng-model=["']([A-Za-z0-9_]+)\./g)) {
    const k = m[1];
    if (skipPrefixes.has(k)) continue;
    counts[k] = (counts[k] || 0) + 1;
  }
  const ctrlBase = ctrlName.replace(/Controller$/i, "");
  const exactKey = Object.keys(counts).find(
    (k) => k.toLowerCase() === ctrlBase.toLowerCase() || k.toLowerCase() === `${ctrlBase}s`.toLowerCase()
  );
  if (exactKey) return exactKey;
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0];
  if (top) return top;
  if (scopeObjs.Entity && typeof scopeObjs.Entity === "object") return "Entity";
  return ctrlBase || "Entity";
}

function createEmptyAutoNumberEntity(): Record<string, any> {
  return {
    id: 0,
    isactive: true,
    createdby: 0,
    modifiedby: 0,
    version: 1,
    description: "",
    type: "",
    typeid: 0,
    companyid: 0,
    locationid: 0,
    floorid: 0,
    prefix: "",
    prefixexpiry: false,
    prefixvalidfrom: "",
    prefixexpiryon: "",
    suffix: "",
    suffixexpiry: false,
    suffixvalidfrom: "",
    suffixexpiryon: "",
    currentidentity: 0,
    nolength: 6,
    filler: "",
  };
}

function getEditableDirtySnapshot(scopeObj: Record<string, any>, entityName: string): string {
  try {
    const picked: Record<string, any> = {};
    if (entityName && scopeObj[entityName] !== undefined) {
      picked[entityName] = scopeObj[entityName];
    }
    for (const extraKey of [
      "AutoNumber",
      "InvoiceItem",
      "BillItems",
      "CurrentBill",
      "Voucher",
      "PettyCash",
      "ChequeBox",
      "OpeningBalance",
      "TaxItem",
    ]) {
      if (extraKey !== entityName && scopeObj[extraKey] !== undefined) {
        picked[extraKey] = scopeObj[extraKey];
      }
    }
    return JSON.stringify(picked);
  } catch {
    return "";
  }
}

function toInputDate(val: any): string {
  const s = String(val ?? "").trim();
  if (!s) return "";
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const m = s.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  return "";
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function createEmptyInvoiceTax(entryTypes: any[]): Record<string, any> {
  const defaultType = entryTypes.find((t) => t.id === 0) || entryTypes[1] || entryTypes[0] || {
    id: 0,
    name: "Amount",
    discount: true,
    amount: true,
    tax: true,
  };
  return {
    type: defaultType.id,
    typeinfo: defaultType,
    amounton: "",
    discountpercentage: "",
    discount: "",
    taxid: "",
    percentage: "",
    taxamount: 0,
    netamount: 0,
    editingIndex: -1,
  };
}

function computeInvoiceTaxRow(
  rawTax: Record<string, any>,
  changedField: string,
  isInclusiveTax: boolean,
  purchaseTaxList: any[]
): Record<string, any> {
  const row = { ...rawTax };
  const amounton = Number(row.amounton || 0);
  let discPct = Number(row.discountpercentage || 0);
  let discount = Number(row.discount || 0);

  const hasTaxSelection = row.taxid !== undefined && row.taxid !== null && row.taxid !== "";
  const taxObj = hasTaxSelection
    ? purchaseTaxList.find((t) => String(t.code ?? t.id) === String(row.taxid))
    : undefined;
  const usesTax = Boolean(row.typeinfo?.tax);
  const isManualTax = usesTax && Number(row.typeinfo?.id) === 8;
  const pctDisplay: number | "" =
    usesTax && !isManualTax && hasTaxSelection ? Number(taxObj?.percentage ?? 0) : "";
  const pct = Number(pctDisplay || 0);

  if (changedField === "discountpercentage") {
    discount = round2((amounton * discPct) / 100);
  } else if (changedField === "discount") {
    discPct = amounton > 0 ? round2((discount / amounton) * 100) : 0;
  } else if (changedField === "amounton" && discPct > 0) {
    discount = round2((amounton * discPct) / 100);
  }

  let taxamount = Number(row.taxamount || 0);
  let netamount = Number(row.netamount || 0);

  if (changedField === "netamount") {
    const netVal = Number(row.netamount || 0);
    if (usesTax && !isManualTax && pct > 0 && !isInclusiveTax) {
      const taxable = round2(netVal / (1 + pct / 100));
      taxamount = round2(netVal - taxable);
      netamount = round2(netVal);
    } else {
      netamount = round2(netVal);
    }
  } else if (changedField === "taxamount" || !usesTax || isManualTax) {
    const taxable = Math.max(0, amounton - discount);
    taxamount = usesTax ? round2(taxamount) : 0;
    netamount = round2(taxable + taxamount);
  } else {
    const taxable = Math.max(0, amounton - discount);
    if (isInclusiveTax && pct > 0) {
      taxamount = round2(taxable - taxable / (1 + pct / 100));
      netamount = round2(taxable);
    } else {
      taxamount = round2((taxable * pct) / 100);
      netamount = round2(taxable + taxamount);
    }
  }

  return {
    ...row,
    discountpercentage: discPct,
    discount,
    percentage: pctDisplay,
    taxamount,
    netamount,
  };
}

function recalculateInvoiceItemTotals(invItem: Record<string, any>): Record<string, any> {
  const items: any[] = Array.isArray(invItem.Lrinvoicetaxitems) ? invItem.Lrinvoicetaxitems : [];
  let baseSum = 0;
  let discSum = 0;
  let taxSum = 0;

  for (const it of items) {
    const tid = Number(it.type ?? 0);
    const amt = Number(it.amounton || 0);
    const disc = Number(it.discount || 0);
    const tax = Number(it.taxamount || 0);
    if ([2, 3, 14].includes(tid)) {
      discSum += amt + disc;
    } else if ([1, 11, 12].includes(tid)) {
      taxSum += tax || amt;
    } else {
      baseSum += amt;
      discSum += disc;
      taxSum += tax;
    }
  }

  const pieces = Number(invItem.noofpieces || 0);
  const plessVal = Number(invItem.plessvalue || 0);
  const plessDisc = round2(plessVal * pieces);
  const gross = round2(Math.max(0, baseSum - discSum - plessDisc + taxSum));
  const rounding = Number(invItem.otheramount || 0);
  const net = round2(gross + rounding);
  const expPct = Number(invItem.expensepercentage || 0);
  const expPiece = expPct > 0 && pieces > 0 ? round2((net * expPct) / 100 / pieces) : Number(invItem.expenseperpiece || 0);

  return {
    ...invItem,
    baseamount: round2(baseSum),
    discount: round2(discSum),
    plessdiscount: plessDisc,
    taxamount: round2(taxSum),
    grossamount: gross,
    totalamount: net,
    billvalue: net,
    expenseperpiece: expPiece,
  };
}

function detectPrimaryService(ctrlName: string, endpoints: string[]): string {
  const nonRef = endpoints.filter((e) => !e.startsWith("ReferencelistService/") && e.includes("Service/"));
  const ctrlStem = ctrlName.replace(/Controller$/i, "").toLowerCase();
  const explicitMap: Record<string, string> = {
    directentry: "LrinvoiceService",
    lrpogr: "LrinvoiceService",
    lrpogrn: "LrinvoiceService",
    lrinvoiceitems: "LrinvoiceService",
    lrinvoiceprice: "LrinvoiceService",
    barcode: "LrinvoiceService",
    issuelr: "LrissueService",
    invoice: "LrinvoiceService",
    salesoffer: "BillService",
    nontextilesale: "BillService",
    courier: "CourierService",
    lrentry: "LrentryService",
    supplierpayment: "SupplierpaymentService",
    transportpayment: "TransportpaymentService",
    customerpayment: "CustomerpaymentService",
    voucher: "VoucherService",
    ledger: "LedgerService",
    customer: "CustomerService",
    product: "ProductService",
    purchaseorder: "PurchaseorderService",
    outwards: "BundlesService",
    purchasereturn: "LrinvoicereturnService",
    salesofferreturn: "SalesofferreturnService",
    salesinbox: "BillinboxService",
    numberconfiguration: "AutonumberService",
  };
  if (explicitMap[ctrlStem]) return explicitMap[ctrlStem];
  const saveMatch = nonRef.find((e) => e.toLowerCase().endsWith("/save"));
  if (saveMatch) return saveMatch.split("/")[0];
  const stemMatch = nonRef.find((e) => e.toLowerCase().startsWith(ctrlStem));
  if (stemMatch) return stemMatch.split("/")[0];
  if (nonRef[0]) return nonRef[0].split("/")[0];
  return `${ctrlName.replace(/Controller$/i, "")}Service`;
}

function createEmptyInvItem(sno = 1): Record<string, any> {
  return {
    id: 0,
    sno,
    productid: 0,
    itemid: 0,
    hsncode: "",
    ptaxid: 0,
    taxid: 0,
    purchasetaxpercentage: 0,
    salestaxpercentage: 0,
    ptaxpercentage: 0,
    staxpercentage: 0,
    purchasetax: 0,
    salestax: 0,
    designid: "",
    buyingqty: "",
    basebuyingprice: "",
    buyingprice: 0,
    purchasediscountpercentage: 0,
    purchasediscount: 0,
    purchasetotaldiscount: 0,
    rowexpense: 0,
    rowexpensevalue: 0,
    marginpercentage: "",
    dealerprice: "",
    sellingprice: "",
    mrp: "",
    salediscountpercentage: 0,
    salediscount: 0,
    finalprice: "",
    amount: 0,
    polist: "",
    poinfo: [],
    pricingmode: 0,
    hidepricing: false,
    IsEditItem: false,
    globalcode: "",
    rangecode: "",
    Details: {
      productid: 0,
      productname: "",
      printingname: "",
      brandid: 0,
      colourid: 0,
      patternid: 0,
      styleid: 0,
      fitid: 0,
      sleeveid: 0,
      typeid: 0,
      materialid: 0,
      sizeid: -2,
      sizename: "",
      serialno: "",
      batch: "",
      expiry: "",
      dealerprice: "",
      minrate: "",
    },
  };
}

function findInvTaxRate(taxList: any[], taxId: any, amount = 0): number {
  if (!Array.isArray(taxList) || !taxId) return 0;
  const taxItem = taxList.find((t) => String(t.id) === String(taxId) || String(t.code) === String(taxId));
  if (!taxItem) return 0;
  const slabs: any[] = taxItem.taxsplit?.items || [];
  if (slabs.length > 0) {
    const slab = slabs.find((s) => Number(s.fromamount || 0) <= amount && Number(s.toamount ?? 99999999) >= amount) || slabs[0];
    return Number(slab.cgst || 0) + Number(slab.sgst || 0);
  }
  return Number(taxItem.percentage || 0) || Number(taxItem.cgst || 0) + Number(taxItem.sgst || 0);
}

function recomputeInvItem(
  rawItem: Record<string, any>,
  invoice: Record<string, any>,
  taxList: any[],
  mode: "cost" | "tax" | "pdPercent" | "pdValue" | "margin" | "sale" | "mrp" | "salediscount" | "final"
): Record<string, any> {
  const item: Record<string, any> = { ...rawItem, Details: { ...(rawItem.Details || {}) } };
  const qty = Number(item.buyingqty || 0) || 0;
  const base = Number(item.basebuyingprice || 0) || 0;
  let pdPct = Number(item.purchasediscountpercentage || 0) || 0;
  let pdVal = Number(item.purchasediscount || 0) || 0;

  if (mode === "pdPercent") {
    pdVal = round2((base * pdPct) / 100);
    item.purchasediscount = pdVal;
  } else if (mode === "pdValue") {
    pdPct = base > 0 ? round2((pdVal / base) * 100) : 0;
    item.purchasediscountpercentage = pdPct;
  } else {
    pdVal = round2((base * pdPct) / 100);
    item.purchasediscount = pdVal;
  }

  const pless = Number(invoice?.plessvalue || 0) || 0;
  const buyingprice = round2(Math.max(0, base - pdVal - pless));
  item.buyingprice = buyingprice;

  const ptaxPct = invoice?.IsUnregisteredInvoice ? 0 : findInvTaxRate(taxList, item.ptaxid, buyingprice);
  const staxPct = findInvTaxRate(taxList, item.taxid || item.ptaxid, buyingprice);
  item.purchasetaxpercentage = ptaxPct;
  item.salestaxpercentage = staxPct;
  item.purchasetotaldiscount = round2(qty * pdVal);
  const netCostAmount = round2(Math.max(0, base * qty - item.purchasetotaldiscount));
  item.amount = netCostAmount;
  item.purchasetax = invoice?.IsUnregisteredInvoice ? 0 : round2((netCostAmount * ptaxPct) / 100);

  const rowExp = Number(item.rowexpense || 0) || 0;
  const premargin = Number(invoice?.premargin || 0) || 0;
  let effCost = buyingprice;
  if (premargin > 0) effCost = round2(effCost + (effCost * premargin) / 100);
  if (rowExp > 0) effCost = round2(effCost + (effCost * rowExp) / 100);
  item.rowexpensevalue = round2(effCost - buyingprice);

  let marginPct = Number(item.marginpercentage || 0) || 0;
  let sale = Number(item.sellingprice || 0) || 0;
  let mrp = Number(item.mrp || 0) || 0;
  let distPct = Number(item.salediscountpercentage || 0) || 0;
  let salediscount = Number(item.salediscount || 0) || 0;
  let finalP = Number(item.finalprice || 0) || 0;

  if (mode === "sale") {
    mrp = sale;
    marginPct = effCost > 0 ? round2((sale / effCost) * 100 - 100) : 0;
    salediscount = round2((sale * distPct) / 100);
    finalP = round2(sale - salediscount);
  } else if (mode === "mrp") {
    sale = mrp;
    marginPct = effCost > 0 ? round2((sale / effCost) * 100 - 100) : 0;
    salediscount = round2((sale * distPct) / 100);
    finalP = round2(sale - salediscount);
  } else if (mode === "salediscount") {
    salediscount = round2((sale * distPct) / 100);
    finalP = round2(sale - salediscount);
  } else if (mode === "final") {
    salediscount = round2(Math.max(0, sale - finalP));
    distPct = sale > 0 ? round2((salediscount / sale) * 100) : 0;
  } else {
    sale = effCost > 0 ? round2(effCost + (effCost * marginPct) / 100) : sale;
    mrp = sale;
    salediscount = round2((sale * distPct) / 100);
    finalP = round2(sale - salediscount);
  }

  item.marginpercentage = base === 0 && item.marginpercentage === "" ? "" : marginPct;
  item.sellingprice = sale === 0 && item.sellingprice === "" && base === 0 ? "" : sale;
  item.mrp = mrp === 0 && item.mrp === "" && base === 0 ? "" : mrp;
  item.salediscountpercentage = distPct;
  item.salediscount = salediscount;
  item.finalprice = finalP === 0 && item.finalprice === "" && base === 0 ? "" : finalP;
  item.salestax = staxPct > 0 ? round2((qty * finalP * staxPct) / (100 + staxPct)) : 0;
  return item;
}

function computeInvTotals(items: any[], invoice: any, allProducts: any[]): Record<string, any> {
  const total = {
    buyingqty: 0,
    buyingpiece: 0,
    discount: 0,
    purchasediscount: 0,
    mrp: 0,
    sellingprice: 0,
    buyingprice: 0,
    tax: 0,
    cesstax: 0,
    amount: 0,
    value: 0,
  };
  for (const raw of items || []) {
    if (raw.IsChild) continue;
    const qty = Number(raw.buyingqty || 0) || 0;
    const bp = Number(raw.buyingprice || 0) || 0;
    const sp = Number(raw.sellingprice || 0) || 0;
    const mrp = Number(raw.mrp || 0) || 0;
    const tax = Number(raw.purchasetax || 0) || 0;
    const cess = Number(raw.cesstax || 0) || 0;
    const disc = Number(raw.purchasetotaldiscount || 0) || 0;
    const amt = Number(raw.amount || 0) || 0;
    const prod = (allProducts || []).find((p) => String(p.id) === String(raw.productid));
    total.mrp += mrp * qty;
    total.buyingprice += bp * qty;
    total.sellingprice += sp * qty;
    total.buyingqty += qty;
    total.buyingpiece += prod && prod.sellingmode === 3 ? 1 : qty;
    total.tax += tax;
    total.cesstax += cess;
    total.discount += disc;
    total.amount += amt;
  }
  total.tax = round2(total.tax);
  total.cesstax = round2(total.cesstax);
  total.amount = round2(total.amount);
  total.discount = round2(total.discount);
  total.mrp = round2(total.mrp);
  total.buyingprice = round2(total.buyingprice);
  total.sellingprice = round2(total.sellingprice);
  total.buyingqty = round2(total.buyingqty);
  total.buyingpiece = round2(total.buyingpiece);
  total.value = round2(
    total.amount -
    (invoice?.isinclusivediscount ? total.discount : 0) +
    total.tax +
    total.cesstax +
    Number(invoice?.otheramount || 0) +
    Number(invoice?.additionalamount || 0) +
    Number(invoice?.additionaltax || 0)
  );
  return total;
}

function buildGrnTaxBreakdown(items: any[], invoice: Record<string, any>): any[] {
  if (Array.isArray(invoice?.Lrinvoicetaxitems) && invoice.Lrinvoicetaxitems.length > 0) {
    return invoice.Lrinvoicetaxitems;
  }
  const byRate = new Map<string, any>();
  for (const li of items || []) {
    if (li.IsChild) continue;
    const pct = Number(li.purchasetaxpercentage || 0);
    const key = pct.toFixed(2);
    const existing = byRate.get(key) || {
      type: 0,
      percentage: pct,
      amounton: 0,
      discount: 0,
      discountpercentage: 0,
      taxamount: 0,
      netamount: 0,
    };
    const amt = Number(li.amount || 0);
    const tax = Number(li.purchasetax || 0);
    const disc = Number(li.purchasetotaldiscount || 0);
    existing.amounton = round2(existing.amounton + amt);
    existing.discount = round2(existing.discount + disc);
    existing.taxamount = round2(existing.taxamount + tax);
    existing.netamount = round2(existing.amounton + existing.taxamount);
    existing.discountpercentage =
      existing.amounton + existing.discount > 0
        ? round2((existing.discount / (existing.amounton + existing.discount)) * 100)
        : 0;
    byRate.set(key, existing);
  }
  return Array.from(byRate.values());
}

function normalizeBarcodeInvoice(inv: Record<string, any>, suppliers: any[], companies: any[]): Record<string, any> {
  const rawItems: any[] = Array.isArray(inv?.Lrinvoiceitems) ? inv.Lrinvoiceitems : [];
  const normItems = rawItems.map((li, idx) => {
    const det = li.Details || {};
    const mrp = Number(li.mrp ?? li.sellingprice ?? 0) || 0;
    const discPct = Number(li.salediscountpercentage || 0) || 0;
    const discVal = li.salediscount !== undefined ? Number(li.salediscount || 0) : round2((mrp * discPct) / 100);
    const finalP = li.finalprice !== undefined ? Number(li.finalprice || 0) : round2(Math.max(0, mrp - discVal));
    const hasCode = Boolean(String(li.barcode || "").trim());
    return {
      ...li,
      id: li.id && Number(li.id) > 0 ? li.id : (li.uniqueid || idx + 1),
      sno: li.sno || idx + 1,
      productname: li.productname || det.productname || "",
      sizeid: li.sizeid ?? det.sizeid ?? -2,
      brandid: li.brandid ?? det.brandid ?? 0,
      colourid: li.colourid ?? det.colourid ?? 0,
      styleid: li.styleid ?? det.styleid ?? 0,
      mrp,
      salediscountpercentage: discPct,
      salediscount: discVal,
      finalprice: finalP,
      sellableqty: hasCode ? Number(li.sellableqty ?? li.buyingqty ?? 0) : 0,
      allowgenerte: !hasCode,
      Details: {
        ...det,
        productid: det.productid ?? li.productid ?? 0,
        productname: det.productname || li.productname || "",
        sizeid: det.sizeid ?? li.sizeid ?? -2,
        brandid: det.brandid ?? li.brandid ?? 0,
        colourid: det.colourid ?? li.colourid ?? 0,
        styleid: det.styleid ?? li.styleid ?? 0,
        materialid: det.materialid ?? 0,
        patternid: det.patternid ?? 0,
        sleeveid: det.sleeveid ?? 0,
        fitid: det.fitid ?? 0,
        typeid: det.typeid ?? 0,
        serialno: det.serialno ?? li.serialno ?? "",
        dealerprice: det.dealerprice ?? "",
        minrate: det.minrate ?? "",
      },
    };
  });
  const genPcs = normItems.reduce((s, x) => s + (x.barcode ? Number(x.sellableqty || 0) : 0), 0);
  const totPcs = normItems.reduce((s, x) => s + Number(x.buyingqty || 0), 0) || Number(inv?.noofpieces || 0);
  const sup = (suppliers || []).find((s) => String(s.id) === String(inv?.suppliercompanyid || inv?.supplierid));
  const co = (companies || []).find((c) => String(c.id) === String(inv?.companyid));
  return {
    ...inv,
    suppliercompanyname: inv?.suppliercompanyname || inv?.suppliercompany || sup?.name || "",
    companyname: inv?.companyname || co?.name || (inv?.companyid ? "SRI MURUGAN SILKS" : ""),
    generatedpieces: genPcs,
    noofpieces: totPcs,
    PendingBarcodes: normItems.filter((x) => !x.barcode).length,
    allowgenerte: true,
    isgenerated: normItems.length > 0 && normItems.every((x) => Boolean(x.barcode)),
    Lrinvoiceitems: normItems,
  };
}

function recomputeIssueLRTotals(lrList: any[]): {
  noofbundels: number;
  noofboxes: number;
  noofpieces: number;
  frieghtcharges: number;
  weight: number;
} {
  return {
    noofbundels: round2(lrList.reduce((s, r) => s + (Number(r.noofbundels || 0) || 0), 0)),
    noofboxes: round2(lrList.reduce((s, r) => s + (Number(r.noofboxes || 0) || 0), 0)),
    noofpieces: round2(lrList.reduce((s, r) => s + (Number(r.noofpieces || 0) || 0), 0)),
    frieghtcharges: round2(lrList.reduce((s, r) => s + (Number(r.totalamount || 0) || 0), 0)),
    weight: round2(lrList.reduce((s, r) => s + (Number(r.weight || 0) || 0), 0)),
  };
}

function recomputePurchaseReturnState(
  rawItems: any[],
  prEntity: Record<string, any>,
  purchaseTaxList: any[],
  editedDiscountRowIdx = -1
): Record<string, any> {
  let sumAmt = 0;
  let sumDisc = 0;
  let sumTax = 0;
  let sumQty = 0;
  const grpMap = new Map<string, { supplierid: any; suppliername: string; isinterstatesale: boolean; qty: number }>();

  const nextItems = (Array.isArray(rawItems) ? rawItems : []).map((it, idx) => {
    const qty = Number(it.qty || 0) || 0;
    const rate = Number(it.rate || 0) || 0;
    const lineBase = round2(qty * rate);
    let discPct = Number(it.discountpercentage || 0) || 0;
    let disc = 0;
    if (idx === editedDiscountRowIdx && it.discount !== "" && it.discount !== undefined) {
      disc = round2(Number(it.discount || 0) || 0);
      discPct = lineBase > 0 ? round2((disc / lineBase) * 100) : 0;
    } else {
      disc = round2((lineBase * discPct) / 100);
    }
    const taxPct = Number(it.taxpercentage || 0) || 0;
    const taxable = Math.max(0, round2(lineBase - disc));
    const tax = round2((taxable * taxPct) / 100);
    const amount = round2(taxable + tax);
    sumAmt += lineBase;
    sumDisc += disc;
    sumTax += tax;
    sumQty += qty;

    const supName = String(it.suppliername || "Supplier");
    const prevGrp = grpMap.get(supName);
    if (prevGrp) {
      prevGrp.qty = round2(prevGrp.qty + qty);
    } else {
      grpMap.set(supName, {
        supplierid: it.supplierid || 0,
        suppliername: supName,
        isinterstatesale: Boolean(it.isinterstatesale),
        qty: round2(qty),
      });
    }

    return {
      ...it,
      sno: idx + 1,
      qty,
      rate,
      discountpercentage: discPct,
      discount: disc,
      taxpercentage: taxPct,
      tax,
      amount,
    };
  });

  const taxObj = (Array.isArray(purchaseTaxList) ? purchaseTaxList : []).find(
    (t) => String(t.id) === String(prEntity.freighttaxid)
  );
  const frPct = Number(taxObj?.percentage ?? taxObj?.taxpercentage ?? 0) || 0;
  const frAmt = Number(prEntity.freightamt || 0) || 0;
  const frTax = round2((frAmt * frPct) / 100);
  const pack = Number(prEntity.packingcharge || 0) || 0;
  const total = round2(sumAmt - sumDisc + sumTax + frAmt + frTax + pack);

  return {
    ...prEntity,
    Lrinvoicereturnitems: nextItems,
    Lrinvoicereturngroups: Array.from(grpMap.values()),
    amount: round2(sumAmt),
    discount: round2(sumDisc),
    tax: round2(sumTax),
    freighttaxamt: frTax,
    qty: round2(sumQty),
    piece: round2(sumQty),
    total,
  };
}

function parseDpDiscountExpr(rawDisc: any, taxableVal: number, isInclusive: boolean): { amount: number; taxable: number; pct: number } {
  const s = String(rawDisc ?? "").trim();
  if (!s) return { amount: 0, taxable: taxableVal, pct: 0 };
  if (s.includes("%")) {
    const parts = s.split("+").map((p) => Number(p.replace(/%/g, "").trim()) || 0);
    const p1 = parts[0] || 0;
    const p2 = parts[1] || 0;
    const effTaxable = isInclusive && p1 > 0 && p1 < 100 ? round2((taxableVal / (100 - p1)) * 100) : taxableVal;
    const d1 = round2((effTaxable * p1) / 100);
    const d2 = p2 > 0 ? round2(((effTaxable - d1) * p2) / 100) : 0;
    const totalD = round2(d1 + d2);
    const totalPct = effTaxable > 0 ? round2((totalD / effTaxable) * 100) : p1;
    return { amount: totalD, taxable: effTaxable, pct: totalPct };
  }
  const flat = Number(s) || 0;
  return { amount: flat, taxable: taxableVal, pct: taxableVal > 0 ? round2((flat / taxableVal) * 100) : 0 };
}

function recomputeDpInvoiceTaxTotals(invoice: Record<string, any>): Record<string, any> {
  const taxItems: any[] = Array.isArray(invoice.Lrinvoicetaxitems) ? invoice.Lrinvoicetaxitems : [];
  let sumNet = 0;
  let sumAmountOn = 0;
  let sumTax = 0;
  let sumDisc = 0;
  let otherAmt = Number(invoice.otheramount || 0) || 0;
  let hasChargeRows = false;
  let extraTax = 0;
  let extraDisc = 0;
  for (const row of taxItems) {
    if (Number(row.type) === 8) {
      hasChargeRows = true;
      extraTax += Number(row.taxamount || 0) || 0;
      extraDisc += Number(row.discount || 0) || 0;
      otherAmt = (hasChargeRows ? 0 : otherAmt) + (Number(row.amounton || 0) || 0);
    } else {
      sumNet += Number(row.netamount || 0) || 0;
      sumAmountOn += Number(row.amounton || 0) || 0;
      sumTax += Number(row.taxamount || 0) || 0;
      sumDisc += Number(row.discount || 0) || 0;
    }
  }
  const billValue = round2(sumAmountOn);
  const taxTotal = round2(sumTax + extraTax);
  const discTotal = round2(sumDisc + extraDisc);
  const pdPct = billValue > 0 ? round2((sumDisc / billValue) * 100) : 0;
  const totalAmt = round2(sumNet + extraTax - extraDisc + otherAmt);
  return {
    ...invoice,
    otheramount: hasChargeRows ? round2(otherAmt) : Number(invoice.otheramount || 0) || 0,
    billvalue: billValue,
    taxamount: taxTotal,
    purchasediscount: discTotal,
    purchasediscountpercentage: pdPct,
    totalamount: totalAmt,
  };
}

export const QuantoTemplatePage: React.FC = () => {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const { state: appState, apiConnected, notify, syncFromApi } = useQuanto();
  const {
    closeActiveScreen,
    getDraftForRoute,
    saveDraftForRoute,
    clearDraftForRoute,
    registerEscapeHandlers,
  } = useScreenStack();

  const routeMeta = useMemo(
    () =>
      QUANTO_ROUTES.find(
        (r) =>
          r.url.toLowerCase() === pathname.toLowerCase() ||
          `/${r.state}`.toLowerCase() === pathname.toLowerCase()
      ) || QUANTO_ROUTES[0],
    [pathname]
  );

  const parentModule = useMemo(
    () =>
      MODULE_CATALOG.find((m) =>
        m.items.some((it) => it.route.toLowerCase() === pathname.toLowerCase())
      ),
    [pathname]
  );

  const [htmlText, setHtmlText] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [ctrlSchema, setCtrlSchema] = useState<ControllerSchemaEntry>({});
  const [scope, setScopeState] = useState<ScopeObj>({});
  const [activeDialogId, setActiveDialogId] = useState<string | null>(null);
  const [activeTabMap, setActiveTabMap] = useState<Record<string, string>>({});
  const [openAccordions, setOpenAccordions] = useState<Record<string, boolean>>({});
  const [reportBlocked, setReportBlocked] = useState(false);
  const [selectedGridRows, setSelectedGridRows] = useState<Record<string, any>[]>([]);
  const [selectedRowKeys, setSelectedRowKeys] = useState<string[]>([]);
  const [selectedRowsByGrid, setSelectedRowsByGrid] = useState<Record<string, Record<string, any>[]>>({});
  const [selectedKeysByGrid, setSelectedKeysByGrid] = useState<Record<string, string[]>>({});
  const [outwardSourceKeys, setOutwardSourceKeys] = useState<string[]>([]);
  const [outwardSourceRows, setOutwardSourceRows] = useState<Record<string, any>[]>([]);
  const [outwardDestKeys, setOutwardDestKeys] = useState<string[]>([]);
  const [outwardDestRows, setOutwardDestRows] = useState<Record<string, any>[]>([]);
  const [dateRangePopoverKey, setDateRangePopoverKey] = useState<string | null>(null);
  const [gridLoading, setGridLoading] = useState<boolean>(false);
  const [workflowState, setWorkflowState] = useState<TransportWorkflowState | null>(() => getCachedTransportWorkflow());

  const clientRequestIdRef = useRef<string>(makeClientRequestId("lrwf"));
  const primaryEntityRef = useRef<string>("Entity");
  const primaryServiceRef = useRef<string>("QuantoService");
  const cleanSnapshotRef = useRef<string>("");
  const initShowSearchRef = useRef<boolean>(false);
  const markCleanOnNextRenderRef = useRef<boolean>(false);
  const activeRouteRef = useRef<string>(pathname);
  activeRouteRef.current = pathname;
  const scopeRef = useRef<ScopeObj>(scope);
  const setScope = useCallback((updater: ScopeObj | ((prev: ScopeObj) => ScopeObj)) => {
    const next = typeof updater === "function" ? updater(scopeRef.current) : updater;
    scopeRef.current = next;
    setScopeState(next);
  }, []);

  useEffect(() => {
    if (loading) return;
    if (markCleanOnNextRenderRef.current) {
      markCleanOnNextRenderRef.current = false;
      cleanSnapshotRef.current = getEditableDirtySnapshot(scope, primaryEntityRef.current);
    }
    if (getTransportWorkflowStepForRoute(activeRouteRef.current) === null) {
      saveDraftForRoute(activeRouteRef.current, {
        scope,
        activeTabMap,
        cleanSnapshot: cleanSnapshotRef.current,
      });
    }
  }, [scope, activeTabMap, loading, saveDraftForRoute]);

  useEffect(() => {
    registerEscapeHandlers({
      route: pathname,
      isDirty: () => {
        if (loading) return false;
        const curSnap = getEditableDirtySnapshot(scopeRef.current, primaryEntityRef.current);
        return Boolean(cleanSnapshotRef.current) && curSnap !== cleanSnapshotRef.current;
      },
      closeDropdown: () => {
        if (dateRangePopoverKey) {
          setDateRangePopoverKey(null);
          return true;
        }
        return false;
      },
      closeTopModal: () => {
        if (scopeRef.current?.AutoNumDeleteTarget) {
          setScope((prev) => ({ ...prev, AutoNumDeleteTarget: null }));
          return true;
        }
        if (scopeRef.current?.RangePromptOpen) {
          setScope((prev) => ({ ...prev, RangePromptOpen: false }));
          return true;
        }
        if (activeDialogId) {
          setActiveDialogId(null);
          return true;
        }
        return false;
      },
      closeChildPanel: () => {
        if (scopeRef.current?.ShowSearch && !initShowSearchRef.current) {
          setScope((prev) => ({
            ...prev,
            ShowSearch: false,
            ShowNew: true,
            Navigation: buildNavObject("EDIT", (nm) =>
              setScope((p2) => ({ ...p2, ShowSearch: nm === "SEARCH", ShowNew: nm === "EDIT" }))
            ),
          }));
          return true;
        }
        return false;
      },
      fallbackRoute: SREPORT_URLS.has(pathname.toLowerCase()) ? "/SReports" : (parentModule?.route || "/submenusub_wh"),
    });
    return () => registerEscapeHandlers(null);
  }, [
    registerEscapeHandlers,
    pathname,
    loading,
    dateRangePopoverKey,
    activeDialogId,
    parentModule,
    setScope,
  ]);

  const cleanTemplatePath = useMemo(() => {
    const raw = (routeMeta?.templateUrl || "clientside/views/Dashboard.html").split("?")[0];
    return raw.startsWith("/") ? raw.slice(1) : raw;
  }, [routeMeta]);

  const controllerName = routeMeta?.controller || "DashboardController";

  // Extract ng-template blocks and main HTML
  const { mainDoc, ngTemplates } = useMemo(() => {
    if (!htmlText) return { mainDoc: null as Document | null, ngTemplates: {} as Record<string, string> };
    const cleanedHtml = htmlText.replace(/<textarea([^>]*?)\s*\/>/gi, "<textarea$1></textarea>");
    const parser = new DOMParser();
    const doc = parser.parseFromString(cleanedHtml, "text/html");
    const tpls: Record<string, string> = {};
    doc.querySelectorAll('script[type="text/ng-template"]').forEach((sc) => {
      const id = sc.getAttribute("id");
      if (id) tpls[id] = sc.innerHTML;
      sc.remove();
    });
    doc.querySelectorAll("script").forEach((sc) => sc.remove());
    return { mainDoc: doc, ngTemplates: tpls };
  }, [htmlText]);

  useEffect(() => {
    if (activeDialogId !== "MultiSize") return;
    const t = window.setTimeout(() => {
      const dlg = document.querySelector(".ngdialog-react-content");
      if (!dlg) return;
      const firstInput = Array.from(
        dlg.querySelectorAll<HTMLInputElement>('input[type="text"], input:not([type]), input[type="number"]')
      ).find((el) => !el.disabled && !el.readOnly && el.offsetParent !== null);
      if (firstInput) {
        firstInput.focus();
        try {
          firstInput.select();
        } catch {
          // ignore
        }
      }
    }, 60);
    return () => window.clearTimeout(t);
  }, [activeDialogId]);

  // Load template HTML, controllersSchema.json, reference lists, and initial SQLite data
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    setActiveDialogId(null);
    setActiveTabMap({});
    setOpenAccordions({});
    setReportBlocked(false);

    if (!isRouteAuthorizedForUser(pathname, appState.user.role)) {
      setReportBlocked(true);
      setLoading(false);
      return;
    }

    async function init() {
      try {
        const wfStep = getTransportWorkflowStepForRoute(pathname);
        let activeWf: TransportWorkflowState | null = null;
        if (wfStep !== null) {
          const urlQs = new URLSearchParams(search || "");
          const qsId = Number(urlQs.get("id") || 0);
          const qsLrId = Number(urlQs.get("lrid") || urlQs.get("lr_id") || 0);
          const qsInvId = Number(urlQs.get("invoiceid") || urlQs.get("invoice_id") || 0);
          if (wfStep === 1 && qsId > 0) {
            await selectTransportWorkflowState({ lr_id: qsId });
          } else if (wfStep >= 2 && (qsLrId > 0 || qsInvId > 0)) {
            await selectTransportWorkflowState({
              ...(qsLrId > 0 ? { lr_id: qsLrId } : {}),
              ...(qsInvId > 0 ? { invoice_id: qsInvId } : {}),
            });
          }
          activeWf = await refreshTransportWorkflow(wfStep);
          if (cancelled) return;
          if (activeWf && !activeWf.allowed && activeWf.redirect_route) {
            setWorkflowState(activeWf);
            notify(activeWf.reason || "Complete previous Transport Entry steps first.", "error");
            navigate(activeWf.redirect_route, { replace: true });
            return;
          }
          setWorkflowState(activeWf);
        } else if (controllerName === "LRInboxController") {
          refreshTransportWorkflow().then((w) => {
            if (!cancelled && w) setWorkflowState(w);
          });
        }

        const [tpl, schemas] = await Promise.all([
          (async () => {
            if (!import.meta.env.DEV && templateCache.has(cleanTemplatePath)) {
              return templateCache.get(cleanTemplatePath)!;
            }
            const bustUrl = import.meta.env.DEV
              ? `/templates/${cleanTemplatePath}?t=${Date.now()}`
              : `/templates/${cleanTemplatePath}`;
            const res = await fetch(bustUrl, import.meta.env.DEV ? { cache: "no-store" } : undefined);
            if (!res.ok) throw new Error(`Template /templates/${cleanTemplatePath} returned ${res.status}`);
            const text = await res.text();
            templateCache.set(cleanTemplatePath, text);
            return text;
          })(),
          (async () => {
            if (schemaCache) return schemaCache;
            const res = await fetch("/data/controllersSchema.json");
            if (!res.ok) return {};
            schemaCache = await res.json();
            return schemaCache!;
          })(),
        ]);

        if (cancelled) return;
        const schema: ControllerSchemaEntry = schemas[controllerName] || {};
        setCtrlSchema(schema);
        setHtmlText(tpl);

        const entityName = detectPrimaryEntityName(controllerName, schema.scopeObjects || {}, tpl);
        primaryEntityRef.current = entityName;
        const primaryService = detectPrimaryService(controllerName, schema.endpoints || []);
        primaryServiceRef.current = primaryService;

        // Build permissive UserInfo proxy matching Quanto p_*.view/create/edit/delete
        const isStaff = appState.user.role === "staff";
        const permProxy = new Proxy(
          {},
          {
            get: (_, prop: string) => {
              if (prop === "p_SHOWVALUE") {
                return { view: isStaff, create: false, edit: false, delete: false, print: false };
              }
              if (prop === "p_HIDESUPPLIER") {
                return { view: false, create: false, edit: false, delete: false, print: false };
              }
              const allowed = hasMenuPermission(prop, appState.user.role);
              return { view: allowed, create: allowed, edit: allowed, modify: allowed, delete: allowed, print: allowed };
            },
          }
        );

        const userInfo = new Proxy(
          {
            id: 1,
            OrganizationID: 1,
            Title: appState.user.title,
            Designation: appState.user.designation,
            LoggedOn: appState.user.loggedOn,
            RootUser: false,
            Passcode: appState.user.passcode,
            appsettings: { ai_enable: true, int_payment: true, finance_pettycashvoucher: false },
          },
          {
            get: (target: any, prop: string) => {
              if (prop in target) return target[prop];
              if (typeof prop === "string" && prop.startsWith("p_")) return (permProxy as any)[prop];
              return undefined;
            },
          }
        );

        const licenseObj = {
          company: appState.license.company,
          key: appState.license.key,
          manufacture: appState.license.flags.manufacture,
          payroll: appState.license.flags.payroll,
          jobwork: appState.license.flags.jobwork,
          imagegallery: appState.license.flags.imagegallery,
          basicanalytical: appState.license.flags.basicanalytical,
          advanceanalytical: appState.license.flags.advanceanalytical,
          allanalytical: appState.license.flags.advanceanalytical,
          promotions: appState.license.flags.promotions,
          intray: appState.license.flags.intray,
          finance: appState.license.flags.finance,
          purchaseorder: appState.license.flags.purchaseorder,
          crm: appState.license.flags.crm,
          stocksync: true,
          tallyintegration: true,
        };

        const initShowSearch =
          controllerName === "InvoiceController" ||
            controllerName === "LRInvoiceItemsController" ||
            controllerName === "DirectEntryController" ||
            controllerName === "LRPOGrnController" ||
            controllerName === "BarcodeController" ||
            controllerName === "PurchaseReturnController" ||
            controllerName === "SupplierPaymentController" ||
            controllerName === "TransportPaymentController" ||
            controllerName === "CustomerPaymentController" ||
            controllerName === "VoucherController"
            ? false
            : Boolean(schema.initShowSearch);
        const initShowNew = schema.initShowNew !== undefined ? schema.initShowNew : !initShowSearch;

        const storeTxNav = controllerName === "StoreTransactionController";
        const setNavMode = (m: "EDIT" | "SEARCH") => {
          setScope((prev) => ({
            ...prev,
            ShowSearch: m === "SEARCH",
            ShowNew: m === "EDIT",
            Navigation: storeTxNav
              ? { ...buildNavObject(m, setNavMode), delete: false, print: false }
              : buildNavObject(m, setNavMode),
          }));
        };

        const initScope: ScopeObj = {
          UserInfo: userInfo,
          Permission: userInfo,
          currentDate: appState.locationInfo.billingDate,
          OnKeyPress: (v: any) => (v === undefined || v === null ? "" : v),
          License: licenseObj,
          Title: routeMeta?.state || controllerName,
          ShowSearch: initShowSearch,
          ShowNew: initShowNew,
          Navigation: storeTxNav
            ? { ...buildNavObject(initShowSearch ? "SEARCH" : "EDIT", setNavMode), delete: false, print: false }
            : buildNavObject(initShowSearch ? "SEARCH" : "EDIT", setNavMode),
          SearchCondition: {
            fromdate: appState.locationInfo.billingDate,
            todate: appState.locationInfo.billingDate,
            companyid: 1,
            locationid: 1,
            ...(controllerName === "ItemSearchController" ? {} : { searchmode: "1" }),
            ...(schema.scopeObjects?.SearchCondition || {}),
          },
          CourierSetting: {
            inward: true,
            outward: false,
            customer: true,
            name: true,
            supplier: true,
            agent: true,
            detail: true,
            billcopy: true,
            invoiceno: true,
            awbewb: true,
            pod: true,
            collectpayment: true,
          },
          LocationConfig: { label: "Receiving Location" },
          SearchResult: [],
          Items: [],
          BillItems: [],
          voucheritems: [],
          POList: [],
          Total: { value: 0, amount: 0, discount: 0, tax: 0, cesstax: 0, buyingqty: 0, buyingpiece: 0 },
          date: appState.locationInfo.billingDate,
          location: appState.locationInfo.location,
          counter: appState.locationInfo.counter,
          LocationName: appState.locationInfo.location,
          CounterName: appState.locationInfo.counter,
          floorname: "Ground Floor",
          system_salesroundingdigit: 2,
          autoCoding: { code: "", qty: 1, price: 0, discountpercentage: 0, discount: 0 },
          SearchResults: [],
          BillTax: [],
          billTax: [],
          lastBills: [],
          Sales: [],
          Settlement: [],
          StockValueList: [],
          SaleList: [],
          Salesman: [],
          warehouse: { items: [] },
        };

        // Detect all ng-model object roots and list iteration roots in the template
        const ngRepeatLoopVars = new Set<string>();
        for (const rm of tpl.matchAll(/ng-repeat="(?:\([^,]+,\s*)?([A-Za-z0-9_]+)\)?\s+in\s+/g)) {
          ngRepeatLoopVars.add(rm[1]);
        }
        const templateListRoots = new Set<string>();
        for (const lm of tpl.matchAll(/(?:options|ng-options|ng-repeat)="[^"]*\bin\s+([A-Za-z0-9_]+)/g)) {
          templateListRoots.add(lm[1]);
        }
        const nonEntityRoots = new Set([
          "SearchCondition",
          "SearchRequest",
          "UserInfo",
          "License",
          "Navigation",
          "Parent",
          "LayoutConfig",
        ]);
        const templateEntityRoots = new Set<string>();
        if (entityName && !nonEntityRoots.has(entityName)) {
          templateEntityRoots.add(entityName);
        }
        for (const [k, v] of Object.entries(schema.scopeObjects || {})) {
          if (!nonEntityRoots.has(k) && v && typeof v === "object" && !Array.isArray(v)) {
            templateEntityRoots.add(k);
          }
        }
        for (const mm of tpl.matchAll(/(?:data-)?ng-model="([A-Za-z0-9_]+)\./g)) {
          const rootKey = mm[1];
          if (!nonEntityRoots.has(rootKey) && !ngRepeatLoopVars.has(rootKey)) {
            templateEntityRoots.add(rootKey);
          }
        }

        // Apply staticArrays without clobbering form entity object roots
        for (const [sk, sv] of Object.entries(schema.staticArrays || {})) {
          if (templateEntityRoots.has(sk) && !templateListRoots.has(sk)) continue;
          initScope[sk] = sv;
        }

        // Initialize all extracted scopeObjects
        for (const [k, v] of Object.entries(schema.scopeObjects || {})) {
          if (v && typeof v === "object" && !Array.isArray(v)) {
            initScope[k] = { ...v };
          } else if (Array.isArray(v)) {
            const emptyObj: Record<string, any> = {};
            for (const f of v) emptyObj[f] = "";
            initScope[k] = emptyObj;
          }
        }
        if (!initScope[entityName]) {
          initScope[entityName] = {};
        }

        // Ensure every ng-model root object in the template exists as an object
        for (const rootKey of templateEntityRoots) {
          if (!initScope[rootKey] || Array.isArray(initScope[rootKey])) {
            initScope[rootKey] = {};
          }
        }

        // Default list options from backend ReferencelistService
        const refEntries = Object.entries(schema.refLookups || {});
        const globalRefFallbacks: [string, string][] = [
          ["Company", "COMPANY"],
          ["BuyingCompany", "BUYINGCOMPANY"],
          ["Location", "RETAILLOCATION"],
          ["LocationList", "RETAILLOCATION"],
          ["Suppliers", "SUPPLIER"],
          ["Customers", "CUSTOMERLEDGER"],
          ["Employees", "EMPLOY"],
          ["Products", "PRODUCTS"],
          ["Tax", "TAX"],
          ["Brand", "BRAND"],
          ["LedgerList", "LEDGER"],
          ["allledgerlist", "LEDGER"],
          ["refvouchertypelist", "VOUCHERTYPE"],
          ["ProductTypes", "TYPE"],
          ["Budgets", "FULL-POTYPE"],
          ["PurchaseManager", "PURCHASEMANAGER"],
        ];

        const shouldSkipRefProp = (propName: string) =>
          templateEntityRoots.has(propName) && !templateListRoots.has(propName);

        const toFetch = new Map<string, string>();
        for (const [prop, svcPath] of refEntries) {
          if (shouldSkipRefProp(prop)) continue;
          const typeName = svcPath.replace(/^ReferencelistService\//i, "");
          toFetch.set(prop, typeName);
        }
        if (controllerName === "LRInboxController") {
          toFetch.set("City", "CITY");
          toFetch.set("Transports", "TRANSPORT");
          if (!toFetch.has("Agents")) toFetch.set("Agents", "AGENT");
        }
        if (controllerName === "LRPOGrnController") {
          toFetch.set("SupplierCompany", "SUPPLIERCOMPANY");
        }
        if (controllerName === "IssueLRController") {
          if (!toFetch.has("BookingOffice")) toFetch.set("BookingOffice", "TRANSPORT");
          if (!toFetch.has("City")) toFetch.set("City", "CITY");
          if (!toFetch.has("Cities")) toFetch.set("Cities", "CITY");
          if (!toFetch.has("Suppliers")) toFetch.set("Suppliers", "SUPPLIER");
          if (!toFetch.has("CollectedBy")) toFetch.set("CollectedBy", "EMPLOY");
        }
        if (controllerName === "OutwardsController") {
          if (!toFetch.has("Employee")) toFetch.set("Employee", "EMPLOY");
          if (!toFetch.has("CompanyList")) toFetch.set("CompanyList", "BUYINGCOMPANY");
          if (!toFetch.has("BrandList")) toFetch.set("BrandList", "BRAND");
          if (!toFetch.has("ProductList")) toFetch.set("ProductList", "PRODUCTS");
          if (!toFetch.has("WHLocation")) toFetch.set("WHLocation", "WHLOCATION");
          if (!toFetch.has("RetailLocation")) toFetch.set("RetailLocation", "ALLLOCATION");
          if (!toFetch.has("Location")) toFetch.set("Location", "FULL-LOCATION");
          if (!toFetch.has("SupplierList")) toFetch.set("SupplierList", "SUPPLIER");
        }
        if (controllerName === "PurchaseReturnController") {
          if (!toFetch.has("ProductList")) toFetch.set("ProductList", "PRODUCTS");
          if (!toFetch.has("Locations")) toFetch.set("Locations", "RETAILLOCATION");
          if (!toFetch.has("Company")) toFetch.set("Company", "BUYINGCOMPANY");
          if (!toFetch.has("PurchaseTax")) toFetch.set("PurchaseTax", "PURCHASETAX");
          if (!toFetch.has("Transports")) toFetch.set("Transports", "TRANSPORT");
          if (!toFetch.has("Suppliers")) toFetch.set("Suppliers", "SUPPLIER");
          if (!toFetch.has("SupplierCompany")) toFetch.set("SupplierCompany", "SUPPLIERCOMPANY");
          if (!toFetch.has("Agents")) toFetch.set("Agents", "AGENT");
          if (!toFetch.has("Employ")) toFetch.set("Employ", "EMPLOY");
          if (!toFetch.has("Employee")) toFetch.set("Employee", "EMPLOY");
          if (!toFetch.has("DebitNoteReasons")) toFetch.set("DebitNoteReasons", "DEBITNOTEREASON");
        }
        if (controllerName === "SupplierPaymentController") {
          toFetch.set("Agents", "AGENT");
          toFetch.set("Locations", "LOCATION");
          toFetch.set("City", "CITY");
          toFetch.set("Section", "DIVISION");
          toFetch.set("Banks", "BANK");
          toFetch.set("BuyingCompany", "BUYINGCOMPANY");
          toFetch.set("Suppliers", "SUPPLIER");
          toFetch.set("SupplierCompanyList", "SUPPLIERCOMPANY");
        }
        if (controllerName === "TransportPaymentController") {
          toFetch.set("Banks", "BANK");
          toFetch.set("BuyingCompany", "BUYINGCOMPANY");
          toFetch.set("Transports", "TRANSPORT");
          toFetch.set("Locations", "LOCATION");
        }
        if (controllerName === "CustomerPaymentController") {
          toFetch.set("SwippingList", "SWIPPINGMACINE");
          toFetch.set("UPIProviderList", "FULL-UPIPROVIDER");
          toFetch.set("BuyingCompany", "BUYINGCOMPANY");
          toFetch.set("Banks", "BANK");
          toFetch.set("BankList", "BANK");
          toFetch.set("Employees", "EMPLOY");
          toFetch.set("EmployeeList", "EMPLOY");
          toFetch.set("CustomerList", "RETAILCUSTOMERLEDGER");
          toFetch.set("Locations", "FULL-LOCATION");
          toFetch.set("Counters", "COUNTER");
          toFetch.set("CardTypeList", "CARDTYPES");
        }
        if (controllerName === "VoucherController") {
          toFetch.set("Company", "FULLCOMPANY");
          toFetch.set("Location", "RETAILLOCATION");
          toFetch.set("Employee", "EMPLOY");
          toFetch.set("PurchaseType", "FULL-PURCHASETYPE");
        }
        if (controllerName === "PettiCashManagementController") {
          toFetch.set("CashLedgers", "LEDGERS/13");
          toFetch.set("AllLedgers", "LEDGERS/17_18_21_22_7_6_14_13_11");
          toFetch.set("ExpenseTypes", "LEDGERS/17_18_21_22");
          toFetch.set("Locations", "LOCATION");
          toFetch.set("Counter", "COUNTER");
          toFetch.set("Company", "BUYINGCOMPANY");
          toFetch.set("Employee", "EMPLOY");
        }
        if (controllerName === "ChequeBoxController") {
          toFetch.set("Company", "BUYINGCOMPANY");
          toFetch.set("Location", "MYLOCATION");
          toFetch.set("Banks", "BANK");
        }
        if (controllerName === "DayBookController") {
          toFetch.set("Company", "COMPANY");
          toFetch.set("Ledgers", "LEDGERHEADERS");
          toFetch.set("Locations", "LOCATION");
        }
        if (controllerName === "UserController") {
          toFetch.set("refuserrole", "USERROLE");
          toFetch.set("Customers", "CUSTOMERLEDGERUNAPPROVED");
        }
        if (controllerName === "TrailBalanceController") {
          toFetch.set("Company", "BUYINGCOMPANY");
          toFetch.set("Locations", "MYLOCATION");
        }
        if (controllerName === "TallyIntegrationController") {
          toFetch.set("Companies", "BUYINGCOMPANY");
          toFetch.set("city", "CITY");
          toFetch.set("Supplier", "SUPPLIER");
          toFetch.set("AllLocation", "ALLLOCATION");
          toFetch.set("Location", "LOCATION");
        }
        if (controllerName === "CompanyController") {
          toFetch.set("Cities", "CITY");
          toFetch.set("States", "STATE");
          toFetch.set("Countries", "COUNTRY");
        }
        if (controllerName === "NumberConfigurationController") {
          toFetch.set("NumberType", "NUMBERTYPE");
          toFetch.set("Company", "BUYINGCOMPANY");
          toFetch.set("AllLocations", "FULL-LOCATION");
          toFetch.set("AllFloors", "FLOOR");
        }
        if (controllerName === "OpningBalanceController") {
          toFetch.set("Suppliers", "SUPPLIER");
          toFetch.set("Transports", "TRANSPORT");
          toFetch.set("Customers", "CUSTOMER");
          toFetch.set("Company", "BUYINGCOMPANY");
          toFetch.set("Location", "MYLOCATION");
          toFetch.set("Banks", "BANK");
        }
        if (controllerName === "ReOrderController") {
          toFetch.set("Location", "FULL-LOCATION");
          toFetch.set("Section", "DIVISION");
          toFetch.set("Product", "PRODUCTS");
          toFetch.set("AllProduct", "PRODUCTS");
          toFetch.set("Supplier", "SUPPLIER");
          toFetch.set("Brand", "BRAND");
          toFetch.set("Material", "MATERIAL");
          toFetch.set("Pattern", "PATTERN");
          toFetch.set("Style", "STYLE");
          toFetch.set("Colors", "COLOUR");
          toFetch.set("Sizes", "SIZE");
          toFetch.set("TypeList", "TYPE");
        }
        if (controllerName === "SupplierController") {
          toFetch.set("DocTypes", "DOCTYPE");
          toFetch.set("AddressTypes", "ADDRESSTYPE");
          toFetch.set("SupplierGroups", "SUPPLIERGROUP");
          toFetch.set("TDSGroups", "TDSLEDGERS");
          toFetch.set("BuyerGroup", "BUYERSGROUP");
          toFetch.set("Cities", "CITYMAP");
          toFetch.set("District", "DISTRICT");
          toFetch.set("Banks", "BANK");
          toFetch.set("TransportList", "TRANSPORT");
          toFetch.set("States", "STATE");
          toFetch.set("Countries", "COUNTRY");
          toFetch.set("Agent", "AGENT");
          toFetch.set("Company", "BUYINGCOMPANY");
          toFetch.set("WarehouseLocations", "WHLOCATION");
          toFetch.set("Sections", "DIVISION");
          toFetch.set("ProductList", "PRODUCTS");
          toFetch.set("Brands", "BRAND");
          toFetch.set("AlternativeSuppliers", "SUPPLIER");
        }
        if (
          controllerName === "RetReportController" ||
          controllerName === "CouponSchemeController" ||
          controllerName === "CRMReportsController" ||
          controllerName === "AddOnsController"
        ) {
          const repRefs: [string, string][] = [
            ["Company", "BUYINGCOMPANY"],
            ["Companies", "BUYINGCOMPANY"],
            ["CompanyList", "COMPANY"],
            ["Location", "RETAILLOCATION"],
            ["Locations", "LOCATION"],
            ["RetailLocations", "RETAILLOCATION"],
            ["AllLocation", "ALLLOCATION"],
            ["Counter", "COUNTER"],
            ["Section", "DIVISION"],
            ["SalesCounter", "DIVISION"],
            ["Employees", "EMPLOY"],
            ["Employee", "EMPLOY"],
            ["Supplier", "SUPPLIER"],
            ["Product", "PRODUCTS"],
            ["ProductList", "PRODUCTS"],
            ["ProductGroups", "PRODUCTGROUPS"],
            ["Brand", "BRAND"],
            ["Material", "MATERIAL"],
            ["Pattern", "PATTERN"],
            ["Style", "STYLE"],
            ["Colour", "COLOUR"],
            ["Sizes", "SIZE"],
            ["SizeGroup", "SIZEGROUP"],
            ["PriceTag", "PRICETAGS"],
            ["MarkerType", "MARKER"],
            ["Agent", "AGENT"],
            ["City", "CITY"],
            ["Cities", "CITY"],
            ["BankList", "BANK"],
            ["UPIProviderList", "UPIPROVIDER"],
            ["Promotions", "PROMOTIONS"],
            ["Designations", "DESIGNATION"],
            ["Floors", "FLOOR"],
            ["States", "STATE"],
            ["CardTypeList", "CARDTYPES"],
            ["ReturnReason", "RETURNREASON"],
            ["CouponList", "COUPONS"],
            ["Religions", "RELIGION"],
            ["Area", "AREA"],
            ["Countries", "COUNTRY"],
            ["CustomerCategory", "CUSTOMERCATEGORY"],
            ["refsmstemplate", "SMSTEMPLATE"],
            ["refpaytypelist", "PAYTYPE"],
            ["TaskList", "SCHEDULETASK"],
          ];
          for (const [p, t] of repRefs) {
            if (!toFetch.has(p)) toFetch.set(p, t);
          }
        }
        for (const [prop, typeName] of globalRefFallbacks) {
          if (shouldSkipRefProp(prop)) continue;
          if (!toFetch.has(prop)) toFetch.set(prop, typeName);
        }

        await Promise.all(
          [...toFetch.entries()].map(async ([prop, typeName]) => {
            try {
              if (!refCache.has(typeName)) {
                const rows = await apiClient.quantoRef(typeName);
                refCache.set(typeName, rows);
              }
              let resolved = refCache.get(typeName) || [];
              if (controllerName === "ReOrderController" && prop === "Location") {
                const extra = [
                  { id: -1, name: "All Warehouse" },
                  { id: -2, name: "All Retail" },
                  { id: -3, name: "All Stock" },
                ];
                const haveIds = new Set(resolved.map((r: any) => Number(r.id)));
                resolved = [...extra.filter((x) => !haveIds.has(x.id)), ...resolved];
              }
              initScope[prop] = resolved;
            } catch {
              initScope[prop] = initScope[prop] || [];
            }
          })
        );

        // Final invariant guard: never allow any template entity root object to remain an Array
        for (const rootKey of templateEntityRoots) {
          if (!templateListRoots.has(rootKey) && Array.isArray(initScope[rootKey])) {
            const baseObj = schema.scopeObjects?.[rootKey] || schema.scopeObjects?.Entity || {};
            initScope[rootKey] = baseObj && typeof baseObj === "object" && !Array.isArray(baseObj) ? { ...baseObj } : {};
          }
        }
        if (controllerName === "BrandController") {
          initScope.Brand = {
            ...(schema.scopeObjects?.Entity || {}),
            isactive: true,
            marginlist: [],
            ...(typeof initScope.Brand === "object" && !Array.isArray(initScope.Brand) ? initScope.Brand : {}),
          };
        }
        if (controllerName === "ProductController") {
          initScope.Products = {
            producttype: 0,
            barcodemode: 0,
            sellingmode: 1,
            discountmode: 4,
            isactive: true,
            attributes: {},
            producttax: [],
            margins: [],
            ...(typeof initScope.Products === "object" && !Array.isArray(initScope.Products) ? initScope.Products : {}),
          };
        }
        if (controllerName === "TaxController") {
          initScope.Tax = {
            type: 1,
            isactive: true,
            taxitems: [],
            ...(typeof initScope.Tax === "object" && !Array.isArray(initScope.Tax) ? initScope.Tax : {}),
          };
          initScope.TaxItem = {
            taxpercentage: 0,
            cgst: 0,
            sgst: 0,
            igst: 0,
            ...(typeof initScope.TaxItem === "object" && !Array.isArray(initScope.TaxItem) ? initScope.TaxItem : {}),
          };
        }
        if (controllerName === "ItemController") {
          initScope.Item = {
            ...(schema.scopeObjects?.Entity || {}),
            isactive: true,
            ...(typeof initScope.Item === "object" && !Array.isArray(initScope.Item) ? initScope.Item : {}),
          };
        }

        if (
          controllerName === "RetReportController" ||
          controllerName === "CouponSchemeController" ||
          controllerName === "CRMReportsController" ||
          controllerName === "AddOnsController"
        ) {
          const isB2BRoute = pathname.toLowerCase().startsWith("/b2b");
          initScope.isb2b = isB2BRoute;
          initScope.showlocationsummary = false;
          initScope.LocationSummary = { Groups: [] };
          initScope.selectedcount = 0;
          initScope.billcount = 0;
          initScope.totalcash = 0;
          initScope.totalcard = 0;
          initScope.totalupi = 0;
          initScope.totalvoucher = 0;
          initScope.totalcredit = 0;
          initScope.totaladjustment = 0;
          initScope.saleqty = 0;
          initScope.saleamount = 0;
          initScope.saletax = 0;
          initScope.salediscount = 0;
          initScope.returnamount = 0;
          initScope.totalcount = 0;
          initScope.totalamt = 0;
          initScope.totalqty = 0;
          initScope.totaldisc = 0;
          initScope.amount = 0;
          initScope.TargetQty = 0;
          initScope.SaleQty = 0;
          initScope.TargetValue = 0;
          initScope.SaleValue = 0;
          initScope.TextDaySummary = "";
          initScope.SalesResult = [];
          initScope.SalesMarginResult = [];
          initScope.SalesReturnResult = [];
          initScope.SettlementResult = [];
          initScope.SettlementSummaryResult = [];
          initScope.AdvanceCollectionResult = [];
          initScope.CreditSaleCollectionResult = [];
          initScope.SettlementDetailResult = [];
          initScope.SaleVsSettlementResult = [];
          initScope.DeliveryStatusResult = [];
          initScope.DeliveryResult = [];
          initScope.BarcodeResult = [];
          initScope.StockResult = [];
          initScope.SalesTaxResult = { taxList: [], taxbreakup: [] };
          initScope.SalesTaxSummaryResult = [];
          initScope.InvoicewiseSalesResult = [];
          initScope.CancelledBillResult = [];
          initScope.CustomerPaymentResult = [];
          initScope.CustomerCreditNoteResult = [];
          initScope.SalesmanResult = [];
          initScope.SalesmanDetailResult = [];
          initScope.SalesHSNResult = [];
          initScope.SalesBarcodeResult = [];
          initScope.SalesAnalysisResult = [];
          initScope.BulkBillResult = [];
          initScope.EstimateBillResult = [];
          initScope.BillwiseDiscountList = [];
          initScope.SettlementwiseDiscountList = [];
          initScope.MissingStockResult = [];
          initScope.StockMarkerList = [];
          initScope.PriceChangerList = [];
          initScope.StockAuditList = [];
          initScope.RewardConsumptionResult = [];
          initScope.OpeningClosing = [];
          initScope.SettlementReconcilationResult = [];
          initScope.SettlementDaySummaryResult = [];
          initScope.SchemeDetailList = [];
          initScope.SearchSaleVsStockResult = [];
          initScope.Incentives = [];
          initScope.CouponIssueResult = [];
          initScope.ConsumptionResult = [];
          initScope.CustomerList = [];
          initScope.FeedbackList = [];
          initScope.FrequentCustomerList = [];
          initScope.SMSLogList = [];
          initScope.BillType = initScope.BillType || [
            { id: "-1", name: "ALL" },
            { id: "1", name: "SALES BILL" },
            { id: "2", name: "SALES RETURN" },
            { id: "3", name: "APPROVED BILL" },
            { id: "10", name: "ESTIMATE BILL" },
            { id: "9", name: "CANCELLED BILL" },
          ];
          initScope.BillDisplayType = initScope.BillDisplayType || initScope.BillType;
          initScope.BillBarcodeSalesMode = initScope.BillBarcodeSalesMode || [
            { id: "0", name: "ALL" },
            { id: "1", name: "SALES" },
            { id: "2", name: "RETURN" },
            { id: "3", name: "CANCELLED" },
          ];
          initScope.Modes = initScope.Modes || [
            { code: "All", name: "All" },
            { code: "local", name: "Local" },
            { code: "credit", name: "Credit" },
            { code: "interstate", name: "Interstate" },
            { code: "cash", name: "Cash Sales" },
          ];
          initScope.ModesList = initScope.ModesList || [
            { id: 1, name: "BARCODE" },
            { id: 2, name: "PRODUCT" },
            { id: 3, name: "DATEWISE" },
          ];
          initScope.HSNSource = initScope.HSNSource || [
            { id: 0, name: "Bill Item" },
            { id: 1, name: "Stock Item" },
            { id: 2, name: "Product Master" },
          ];
          initScope.SellingMode = initScope.SellingMode || [
            { id: 1, name: "Nos" },
            { id: 2, name: "Meters" },
          ];
          initScope.StockAge = initScope.StockAge || [
            { id: 1, name: ">Holding Period" },
            { id: 2, name: "<Holding Period" },
          ];
          initScope.RangeType = initScope.RangeType || [
            { id: 1, name: "Stock Age" },
            { id: 2, name: "Sale Price" },
            { id: 3, name: "MRP" },
          ];
          initScope.WorkingModes = initScope.WorkingModes || [
            { id: 1, name: "Temporary" },
            { id: 2, name: "Probation" },
            { id: 3, name: "Permanant" },
          ];
          initScope.SalaryModes = initScope.SalaryModes || [
            { id: 0, name: "Monthly" },
            { id: 1, name: "Dailywages" },
          ];
          initScope.PaymentModeList = initScope.PaymentModeList || [
            { id: 0, name: "ALL" },
            { id: 1, name: "CASH" },
            { id: 2, name: "CARD" },
            { id: 3, name: "CREDIT" },
            { id: 4, name: "VOUCHER" },
            { id: 5, name: "RETURN" },
            { id: 6, name: "ADJUSTMENT" },
            { id: 7, name: "DISCOUNT" },
            { id: 8, name: "UPI" },
            { id: 10, name: "CHEQUE" },
            { id: 11, name: "NEFT/RTGS" },
            { id: 9, name: "MISMATCH ONLY" },
          ];
          initScope.VoucherTypeList = initScope.VoucherTypeList || [
            { id: 0, name: "ALL" },
            { id: 1, name: "GIFT VOUCHER" },
            { id: 7, name: "CREDIT NOTE" },
            { id: 8, name: "CUSTOMER ADVANCE" },
          ];
          initScope.CouponReportList = initScope.CouponReportList || [
            { id: 0, name: "ISSUED" },
            { id: 1, name: "RECEIVED" },
            { id: 2, name: "PENDING" },
          ];
          initScope.GiftReports = initScope.GiftReports || [
            { id: "0", name: "ALL" },
            { id: "1", name: "ISSUED" },
            { id: "2", name: "NON-ISSUE" },
            { id: "3", name: "CATEGORY SUMMARY" },
            { id: "4", name: "GIFT SUMMARY" },
          ];
          initScope.CustomerType = initScope.CustomerType || [
            { id: 1, name: "Employee" },
            { id: 2, name: "Retail" },
            { id: 3, name: "Provider" },
            { id: 4, name: "Customer" },
            { id: 5, name: "Tailoring" },
          ];
          initScope.PurchaseType = initScope.PurchaseType || [
            { id: 1, name: "Local" },
            { id: 2, name: "Interstate" },
          ];
          initScope.DeliveryStatus = initScope.DeliveryStatus || [
            { id: "0", name: "RECEIVED" },
            { id: "1", name: "VERIFIED" },
            { id: "2", name: "DELIVERED" },
            { id: "3", name: "CANCELLED" },
            { id: "-9", name: "BILLED" },
          ];
          initScope.Gender = initScope.Gender || [
            { id: 1, name: "Male" },
            { id: 2, name: "Female" },
          ];
          initScope.Months = initScope.Months || [
            { id: 1, name: "January" }, { id: 2, name: "February" }, { id: 3, name: "March" },
            { id: 4, name: "April" }, { id: 5, name: "May" }, { id: 6, name: "June" },
            { id: 7, name: "July" }, { id: 8, name: "August" }, { id: 9, name: "September" },
            { id: 10, name: "October" }, { id: 11, name: "November" }, { id: 12, name: "December" },
          ];
          const sizesArr: any[] = Array.isArray(initScope.Sizes) ? [...initScope.Sizes] : [];
          if (!sizesArr.some((s) => Number(s.id) === -2)) {
            sizesArr.push({ id: -2, name: "Jump" }, { id: -3, name: "Cut" });
          }
          initScope.Sizes = sizesArr;
          initScope.GSTInbox = {
            companyid: 1,
            periodmonth: new Date().getMonth() + 1,
            periodyear: new Date().getFullYear(),
          };
          initScope.SearchCondition = {
            ...(initScope.SearchCondition || {}),
            mode:
              pathname.toLowerCase() === "/giftissuereport"
                ? "0"
                : pathname.toLowerCase() === "/salessplit" || pathname.toLowerCase() === "/b2bsalessplit"
                  ? "All"
                  : pathname.toLowerCase() === "/schemedetails"
                    ? "1"
                    : String(initScope.SearchCondition?.mode ?? "1"),
            product: true,
            section: false,
            isb2b: isB2BRoute,
            summary: pathname.toLowerCase() !== "/textdaysummary",
            showdetail: false,
            showsalesummary: false,
            unsettled: pathname.toLowerCase() === "/unsettled",
            sectionid: initScope.SalesCounter?.[0]?.id || 0,
            reporttype: 0,
            markerid: 0,
            payment_typeid: 0,
          };
          if (controllerName === "AddOnsController") {
            const firstSec = initScope.SalesCounter?.[0]?.id || 0;
            const prods: any[] = Array.isArray(initScope.ProductList) ? initScope.ProductList : [];
            const filtered = firstSec ? prods.filter((p) => String(p.salescounterid || p.sectionid || 1) === String(firstSec)) : prods;
            initScope.margintargetdata = (filtered.length > 0 ? filtered : prods).map((r, i) => ({
              ...r,
              sno: i + 1,
              margin: r.margin ?? "",
              mstock: r.mstock ?? "",
            }));
          }
        }

        // Provide SearchRef helper across all controllers (used in expressions and print templates)
        initScope.SearchRef = (val: any, list: any[]) => {
          if (val === null || val === undefined || val === "") return "";
          if (!Array.isArray(list)) return val ?? "";
          const found = list.find(
            (x) => String(x.id) === String(val) || (x.code !== undefined && String(x.code) === String(val))
          );
          return found ? found.name || found.displayname || String(val) : (val ?? "");
        };

        if (controllerName === "LRInboxController") {
          const rawTypes: any[] = Array.isArray(initScope.ItemTypes) ? initScope.ItemTypes : [];
          initScope.FormItemTypes = rawTypes.filter((t) => Number(t.id) !== 0);
          initScope.DeliveryModes = [
            { id: 0, name: "Courier" },
            { id: 1, name: "Lorry" },
            { id: 2, name: "Hand Delivery" },
          ];
          initScope.InboxEntry = {};
          initScope.InboxFormError = "";
        }

        if (controllerName === "CourierController") {
          const todayIso = new Date().toISOString().slice(0, 10);
          initScope.Modes = [
            { id: 0, name: "Inward" },
            { id: 1, name: "Outward" },
          ];
          initScope.Status = initScope.InwardStatus || [
            { id: 100, name: "Received" },
            { id: 1, name: "Working" },
            { id: 2, name: "Completed" },
          ];
          initScope.purchaseTax = initScope.purchaseTaxActual || initScope.Tax || [];
          initScope.Slide = { title: "Invoice", image: "" };
          initScope.PopupList = [];
          initScope.Courier = {
            id: 0,
            entryno: "",
            type: 1,
            mode: 0,
            status: 100,
            receivedon: todayIso,
            senton: todayIso,
            poddate: todayIso,
            podlist: [],
            attachment: [],
          };
        }

        if (controllerName === "LREntryController") {
          const todayIso = new Date().toISOString().slice(0, 10);
          initScope.FilteredSuppliers = initScope.Suppliers || [];
          initScope.AllowedRetialLocations = initScope.RetialLocations || initScope.Location || [];
          initScope.Slide = { title: "", image: "", filename: "", pendingFiles: [], editingIndex: -1 };
          initScope.SlideFormError = "";
          initScope.ErrorMessage = "";
          initScope.LastLRInfo = null;
          const savedLr = activeWf?.lr_summary;
          if (savedLr && Number(savedLr.id || 0) > 0) {
            const matchedSupLr = (initScope.Suppliers || []).find(
              (s: any) => String(s.id) === String(savedLr.supplierid)
            );
            initScope.ShowSourceSupplier = Boolean(matchedSupLr?.supportsourcesupplier);
            initScope.LREntry = {
              ...savedLr,
              SupplierGSTNo: savedLr.SupplierGSTNo || matchedSupLr?.gstno || "",
              OLD_lrcompanyid: savedLr.lrcompanyid,
              OLD_supplierid: savedLr.supplierid,
              OLD_retaillocationid: savedLr.retaillocationid,
              lrdate: toInputDate(savedLr.lrdate) || todayIso,
              receiveddate: toInputDate(savedLr.receiveddate) || todayIso,
              lrentrydate: toInputDate(savedLr.lrentrydate) || todayIso,
              invoicedate: toInputDate(savedLr.invoicedate) || todayIso,
              duedate: toInputDate(savedLr.duedate),
              slipdate: toInputDate(savedLr.slipdate),
              attachment: Array.isArray(savedLr.attachment) ? savedLr.attachment : [],
            };
            initScope.LastEntryNo = savedLr.lrentryno || "";
            initScope.LastEntryBundles = savedLr.noofbundels || "";
          } else {
            initScope.LREntry = {
              id: 0,
              lrcompanyid: (Array.isArray(initScope.Company) && initScope.Company[0]?.id) || 1,
              modeofdelivery: 1,
              lrdate: todayIso,
              receiveddate: todayIso,
              lrentrydate: todayIso,
              invoicedate: todayIso,
              noofbundels: "",
              noofboxes: "",
              noofpieces: "",
              attachment: [],
            };
          }
        }

        if (controllerName === "InvoiceController") {
          const todayIso = new Date().toISOString().slice(0, 10);
          const buyingCos = Array.isArray(initScope.BuyingCompany) && initScope.BuyingCompany.length > 0
            ? initScope.BuyingCompany
            : initScope.Company || [];
          const supCos = Array.isArray(initScope.SupplierCompany) && initScope.SupplierCompany.length > 0
            ? initScope.SupplierCompany
            : initScope.Suppliers || [];
          const rawTax = Array.isArray(initScope.purchaseTaxActual) && initScope.purchaseTaxActual.length > 0
            ? initScope.purchaseTaxActual
            : initScope.Tax || [];
          const normTax = rawTax.map((t: any, idx: number) => ({
            ...t,
            code: t.code ?? t.id ?? idx + 1,
          }));
          const entryTypes: any[] = Array.isArray(initScope.EntryTypes) ? initScope.EntryTypes : [];
          const wfLr = activeWf?.lr_summary || null;
          const wfInv = activeWf?.invoice_summary || null;
          const rawCoId = wfInv?.companyid || wfLr?.lrcompanyid || buyingCos[0]?.id || 1;
          const rawSupId = wfInv?.suppliercompanyid || wfInv?.supplierid || wfLr?.supplierid || supCos[0]?.id || 0;
          const matchedComp = buyingCos.find((c: any) => String(c.id) === String(rawCoId)) || buyingCos[0];
          const matchedSup = supCos.find((s: any) => String(s.id) === String(rawSupId)) || supCos[0];
          const defCoId = matchedComp?.id ?? rawCoId;
          const defSupId = matchedSup?.id ?? rawSupId;

          initScope.BuyingCompany = buyingCos;
          initScope.SupplierCompany = supCos;
          initScope.purchaseTax = normTax;
          initScope.purchaseTaxActual = normTax;
          initScope.POList = Array.isArray(initScope.POList) ? initScope.POList : [];
          try {
            const poRows = await apiClient.quantoService("PurchaseorderService", "SearchMyPendingPO", {
              Item: { supplierid: defSupId || supCos[0]?.id || 0, statusid: 1 },
            });
            if (Array.isArray(poRows)) {
              initScope.POList = poRows.map((p: any) => ({ id: p.id, name: p.pono || p.name }));
            }
          } catch {
            // Keep empty POList if offline
          }
          initScope.TaxItemError = "";
          initScope.ErrorMessage = "";
          initScope.selectedcount = 0;
          initScope.HasInvoice = false;
          initScope.oldinvoiceno = "";
          initScope.oldinvoicedate = "";
          initScope.ProductList = [];
          initScope.companygst = matchedComp?.gstno || "33AABCS1429B1Z5";
          initScope.suppliergst = matchedSup?.gstno || matchedSup?.gst || "";
          initScope.SearchRef = (val: any, list: any[]) => {
            if (!Array.isArray(list)) return val ?? "";
            const found = list.find(
              (x) => String(x.id) === String(val) || (x.code !== undefined && String(x.code) === String(val))
            );
            return found ? found.name || found.displayname || String(val) : (val ?? "");
          };
          const preservedInvItems = Array.isArray(wfInv?.Lrinvoiceitems) ? wfInv.Lrinvoiceitems : [];
          const normalizedHistItems = Array.isArray(wfInv?.Items)
            ? wfInv.Items.filter((it: any) => it && typeof it === "object" && !(it.productid && !it.invoiceno))
            : [];
          initScope.InvoiceTax = createEmptyInvoiceTax(entryTypes);
          const TN_CITIES_AND_STATES = new Set([
            "TAMILNADU", "TAMIL NADU", "TN",
            "MADURAI", "CHENNAI", "COIMBATORE", "TRICHY", "TIRUCHIRAPPALLI",
            "SALEM", "ERODE", "TIRUPUR", "TIRUPPUR", "VELLORE", "THANJAVUR",
            "TUTICORIN", "THOOTHUKUDI", "TIRUNELVELI", "NAGERCOIL", "DINDIGUL",
            "KANCHIPURAM", "KANCHEEPURAM", "KARUR", "NAMAKKAL", "HOSUR",
            "CUDDALORE", "KUMBAKONAM", "SIVAKASI", "RAJAPALAYAM", "POLLACHI",
            "DHARMAPURI", "ELAMPILLAI", "ARPUKOTTAI", "CHETTIARPATTI",
            "KALLAKURCHI", "KALLAKURICHI", "NEGAMAM", "PALACODE",
            "SRIVILLIPUTHUR", "VILLUPURAM", "VIRUDHUNAGAR", "THENI",
            "RAMANATHAPURAM", "NAGAPATTINAM", "PUDUKKOTTAI", "KRISHNAGIRI",
            "TIRUVANNAMALAI", "PERAMBALUR", "ARIYALUR", "MAYILADUTHURAI",
            "TENKASI", "KALLAKURICHI", "RANIPET", "TIRUPATTUR", "CHENGALPATTU",
          ]);
          const resolveIsInterstateFromLrAndSup = (lrObj: any, supObj: any): boolean => {
            const supGst = String(supObj?.gstno || supObj?.gst || lrObj?.suppliergstno || "").trim().toUpperCase();
            if (/^\d{2}/.test(supGst)) {
              return supGst.slice(0, 2) !== "33";
            }
            const lrFromId = lrObj?.fromlocationid;
            if (lrFromId !== undefined && lrFromId !== null && lrFromId !== "" && String(lrFromId) !== "0") {
              const allLocs = [
                ...(Array.isArray(initScope.FromLocations) ? initScope.FromLocations : []),
                ...(Array.isArray(initScope.City) ? initScope.City : []),
                ...(Array.isArray(initScope.State) ? initScope.State : []),
              ];
              const hit = allLocs.find((x: any) => String(x.id) === String(lrFromId));
              const hitName = String(hit?.name || "").trim().toUpperCase();
              if (hitName) {
                return !TN_CITIES_AND_STATES.has(hitName);
              }
            }
            const stateId = lrObj?.stateid ?? lrObj?.fromstateid ?? supObj?.stateid;
            if (stateId !== undefined && stateId !== null && stateId !== "" && String(stateId) !== "0") {
              const states = Array.isArray(initScope.State) ? initScope.State : [];
              const stHit = states.find((x: any) => String(x.id) === String(stateId));
              const stName = String(stHit?.name || "").trim().toUpperCase();
              if (stName) {
                return !(stName.includes("TAMIL") && stName.includes("NADU"));
              }
            }
            const rawCity = String(supObj?.city || lrObj?.fromcity || "").trim().toUpperCase();
            if (rawCity) {
              return !TN_CITIES_AND_STATES.has(rawCity);
            }
            return false;
          };
          const autoInterstate = resolveIsInterstateFromLrAndSup(wfLr, matchedSup);
          initScope.InvoiceItem = wfInv
            ? {
              ...wfInv,
              id: wfInv.id || 0,
              companyid: defCoId,
              suppliercompanyid: defSupId,
              isinterstate:
                wfInv.isinterstate !== undefined
                  ? Boolean(wfInv.isinterstate)
                  : wfInv.isinterstatesale !== undefined
                    ? Boolean(wfInv.isinterstatesale)
                    : autoInterstate,
              isinterstatesale:
                wfInv.isinterstatesale !== undefined
                  ? Boolean(wfInv.isinterstatesale)
                  : wfInv.isinterstate !== undefined
                    ? Boolean(wfInv.isinterstate)
                    : autoInterstate,
              entrydate: toInputDate(wfInv.entrydate) || todayIso,
              invoicedate: toInputDate(wfInv.invoicedate) || todayIso,
              Lrinvoicetaxitems: Array.isArray(wfInv.Lrinvoicetaxitems) ? wfInv.Lrinvoicetaxitems : [],
              Lrinvoiceitems: preservedInvItems,
            }
            : {
              id: 0,
              companyid: defCoId,
              suppliercompanyid: defSupId,
              isinterstate: autoInterstate,
              isinterstatesale: autoInterstate,
              entrydate: todayIso,
              invoicedate: toInputDate(wfLr?.invoicedate) || todayIso,
              invoiceno: wfLr?.invoiceno || "",
              noofpieces: Number(wfLr?.noofpieces || 0),
              noofbundle: Number(wfLr?.noofbundels || 0),
              baseamount: 0,
              discount: 0,
              plessvalue: 0,
              plessdiscount: 0,
              taxamount: 0,
              grossamount: 0,
              otheramount: 0,
              totalamount: 0,
              billvalue: 0,
              expensepercentage: 0,
              expenseperpiece: 0,
              Lrinvoicetaxitems: [],
              Lrinvoiceitems: [],
            };
          initScope.Invoice = {
            id: wfInv?.id || 0,
            lrid: wfLr?.id || wfInv?.lrid || 0,
            lrentryno: wfLr?.lrentryno || wfInv?.lrentryno || "",
            lrno: wfLr?.lrno || wfInv?.lrno || "",
            lrnoInfo: wfLr?.lrno || wfInv?.lrno || wfLr?.lrentryno || "",
            lrexpense: Number(wfInv?.lrexpense ?? wfLr?.lrexpense ?? (Number(wfLr?.freightcharge || 0) + Number(wfLr?.loadingcharge || 0))),
            lrnewexpense: 0,
            editlrexpense: false,
            modeofdelivery: 2,
            status: 202,
            Items: normalizedHistItems,
            Lrinvoiceitems: preservedInvItems,
          };
          initScope.taxid = normTax[0]?.code || 1;
          initScope.taxValue = "";
          initScope.billValue = "";
          initScope.discountpercentage = "";
          initScope.discountvalue = "";
        }

        if (controllerName === "LRInvoiceItemsController") {
          const allProducts: any[] = Array.isArray(initScope.ProductList) ? initScope.ProductList : [];
          initScope.AllProductList = allProducts;
          const rawSizes: any[] = Array.isArray(initScope.SizeList) ? [...initScope.SizeList] : [];
          if (!rawSizes.some((s) => Number(s.id) === -2)) {
            rawSizes.push({ id: -2, name: "Jump" }, { id: -3, name: "Cut" }, { id: -4, name: "Size Group" });
          }
          initScope.SizeList = rawSizes;
          initScope.BarcodeMode = [
            { id: 2, name: "Only Number" },
            { id: 0, name: "Unique" },
            { id: 1, name: "CAPS and Number" },
            { id: 3, name: "UAN" },
            { id: 4, name: "IEMI" },
          ];
          initScope.SearchRef = (val: any, list: any[]) => {
            if (!Array.isArray(list)) return val ?? "";
            const found = list.find(
              (x) => String(x.id) === String(val) || (x.code !== undefined && String(x.code) === String(val))
            );
            return found ? found.name || found.displayname || String(val) : (val ?? "");
          };
          initScope.MandatoryStyle = { color: "orangered" };
          initScope.Mandatory = {
            attributefilter: false,
            producttype: 0,
            pattern: {},
            brand: {},
            material: {},
            designid: {},
            purchaseorder: {},
            type: {},
            colour: {},
            size: {},
            attributes: {
              serialno: false,
              batchandexpiry: false,
              item: false,
              colouroption: false,
              quality: false,
              model: false,
              warrenty: false,
              multipleprice: false,
              sno: true,
              hsncode: true,
              size: true,
              colour: true,
            },
            style: {
              brand: "",
              colour: "",
              size: "",
              pattern: "",
              style: "",
              type: "",
              material: "",
              fit: "",
              sleeve: "",
            },
          };
          const wfInv3 = activeWf?.invoice_summary;
          const wfLr3 = activeWf?.lr_summary;
          const wfItems3 = Array.isArray(wfInv3?.Lrinvoiceitems) ? wfInv3.Lrinvoiceitems : [];
          const maxSno3 = wfItems3.reduce((m: number, r: any) => Math.max(m, Number(r.sno || 0)), 0);
          initScope.ProductSearch = { ProductID: 0, SearchItemName: "", currentInvoiceID: String(wfInv3?.id || ""), CurrentSKUList: [] };
          initScope.Invoice = wfInv3
            ? {
              ...(initScope.InvoiceTemplate || {}),
              ...wfInv3,
              id: wfInv3.id || 0,
              lrid: wfLr3?.id || wfInv3.lrid || 0,
              lrentryno: wfLr3?.lrentryno || wfInv3.lrentryno || "",
              lrno: wfLr3?.lrno || wfInv3.lrno || "",
              entrydate: toInputDate(wfInv3.entrydate) || new Date().toISOString().slice(0, 10),
              invoicedate: toInputDate(wfInv3.invoicedate) || new Date().toISOString().slice(0, 10),
              statusid: 2,
              Lrinvoicetaxitems: Array.isArray(wfInv3.Lrinvoicetaxitems) ? wfInv3.Lrinvoicetaxitems : [],
              Lrinvoiceitems: wfItems3,
            }
            : {
              ...(initScope.InvoiceTemplate || {}),
              id: 0,
              lrid: wfLr3?.id || 0,
              companyid: initScope.BuyingCompany?.[0]?.id || 1,
              suppliercompanyid: 0,
              supplierid: 0,
              suppliercompanyname: "",
              suppliergstno: "",
              invoiceno: "",
              invoicedate: new Date().toISOString().slice(0, 10),
              statusid: 2,
              noofpieces: 0,
              noofbundle: 0,
              baseamount: 0,
              otheramount: 0,
              additionalamount: 0,
              additionaltax: 0,
              totalamount: 0,
              Lrinvoicetaxitems: [],
              Lrinvoiceitems: [],
            };
          initScope.ItemDetails = createEmptyInvItem(maxSno3 + 1);
          initScope.LastPrice = { basebuyingprice: "", sellingprice: "", marginpercentage: "", createdon: "" };
          initScope.Total = computeInvTotals(wfItems3, initScope.Invoice, allProducts);
          initScope.showtax = false;
        }

        if (controllerName === "DirectEntryController") {
          const todayIso = new Date().toISOString().slice(0, 10);
          const rawTax: any[] = Array.isArray(initScope.purchaseTaxActual) && initScope.purchaseTaxActual.length > 0
            ? initScope.purchaseTaxActual
            : Array.isArray(initScope.PurchaseTax)
              ? initScope.PurchaseTax
              : [];
          const flattenedTax: any[] = [];
          rawTax.forEach((t: any) => {
            const slabs: any[] = t.taxsplit?.items || [];
            if (slabs.length === 0) {
              const pct = Number(t.taxpercentage ?? t.percentage ?? 0);
              flattenedTax.push({
                ...t,
                code: `${t.id}_1`,
                taxpercentage: pct,
                type: 0,
                name: `GST @ ${pct}%`,
                taxsplit: { items: [{ cgst: pct / 2, sgst: pct / 2 }] },
              });
            } else {
              slabs.forEach((r: any, idx: number) => {
                const pct = Number(r.cgst || 0) + Number(r.sgst || 0);
                flattenedTax.push({
                  ...t,
                  code: `${t.id}_${idx}`,
                  taxpercentage: pct,
                  type: 0,
                  name: slabs.length > 1 ? `GST @ ${pct}% (${r.fromamount} - ${r.toamount})` : `GST @ ${pct}%`,
                });
              });
            }
          });
          flattenedTax.push({ id: -1, code: "-1", name: "Rounding", taxpercentage: 0, type: 9 });
          const addCharges: any[] = Array.isArray(initScope.AdditionalChargeList) ? initScope.AdditionalChargeList : [];
          addCharges.forEach((c: any) => {
            const refTax = rawTax.find((x: any) => String(x.id) === String(c.referenceid));
            const pct = Number(refTax?.taxpercentage ?? refTax?.percentage ?? 5);
            flattenedTax.push({
              id: refTax?.id || c.referenceid || 1,
              code: `Ad_${c.id}_1`,
              name: `${c.name} @ ${pct}%`,
              taxpercentage: pct,
              type: 8,
            });
          });

          const rawSizes: any[] = Array.isArray(initScope.SizeList) ? [...initScope.SizeList] : [];
          if (!rawSizes.some((s) => Number(s.id) === -2)) {
            rawSizes.push({ id: -2, name: "Jump" }, { id: -3, name: "Cut" });
          }
          initScope.SizeList = rawSizes;
          initScope.purchaseTaxActual = rawTax;
          initScope.PurchaseTax = flattenedTax;
          initScope.AllProductList = Array.isArray(initScope.ProductList) ? initScope.ProductList : [];
          initScope.ALLRetialLocations = Array.isArray(initScope.RetialLocations) ? initScope.RetialLocations : [];
          initScope.ProductTypes = [
            { id: 0, name: "Textile" },
            { id: 1, name: "UAN/GLN" },
            { id: 2, name: "Product" },
            { id: 3, name: "B2B Textile" },
          ];
          initScope.AttributeList = [
            { id: "PRODUCT", name: "Product" },
            { id: "BRAND", name: "Brand" },
            { id: "SIZE", name: "Size" },
            { id: "COLOUR", name: "Colour" },
            { id: "SUPPLIER", name: "Supplier" },
            { id: "TRANSPORT", name: "Transport" },
          ];
          initScope.SearchRef = (val: any, list: any[]) => {
            if (!Array.isArray(list)) return val ?? "";
            const found = list.find(
              (x) => String(x.id) === String(val) || (x.code !== undefined && String(x.code) === String(val))
            );
            return found ? found.name || found.displayname || String(val) : (val ?? "");
          };
          initScope.GetNumber = (val: any) => {
            const n = parseFloat(val);
            return Number.isNaN(n) ? 0 : n;
          };
          const defCoId = initScope.BuyingCompany?.[0]?.id || 1;
          let lastEnt = "";
          try {
            const le = await apiClient.quantoService("LrinvoiceService", "LastEntry", { companyid: defCoId });
            if (typeof le === "string" && le.trim()) lastEnt = `Last Entry No: ${le.trim()}`;
          } catch {
            // ignore
          }
          initScope.LastEntryNo = lastEnt;
          initScope.ProductSearch = { ProductID: 0, SearchItemName: "", currentInvoiceID: "", ptype: 0 };
          initScope.InvoiceTaxItem = {
            taxcode: flattenedTax[0]?.code || "1_0",
            taxid: flattenedTax[0]?.id || 1,
            taxpercentage: flattenedTax[0]?.taxpercentage || 5,
            taxablevalue: "",
            discount: "",
            taxamount: "",
          };
          initScope.Invoice = {
            id: 0,
            ptype: 0,
            pono: "",
            lrno: "",
            lrdate: todayIso,
            entrydate: todayIso,
            invoicedate: todayIso,
            invoiceno: "",
            bundles: "",
            noofbundle: 0,
            noofpieces: 0,
            companyid: defCoId,
            retaillocationid: initScope.RetialLocations?.[0]?.id || 1,
            transportid: initScope.Transport?.[0]?.id || 0,
            suppliercompanyid: 0,
            supplierid: 0,
            isinterstatesale: false,
            isinclusivediscount: false,
            billvalue: 0,
            otheramount: 0,
            taxamount: 0,
            purchasediscountpercentage: 0,
            purchasediscount: 0,
            baseamount: 0,
            grossamount: 0,
            discount: 0,
            totalamount: 0,
            statusid: 1,
            isdirectpurchase: true,
            Lrinvoicetaxitems: [],
            Lrinvoiceitems: [],
          };
          initScope.ItemDetails = createEmptyInvItem(1);
          initScope.Total = computeInvTotals([], initScope.Invoice, initScope.ProductList || []);
        }

        // Fetch live SQLite records for this screen's primary service & domain endpoints
        if (controllerName !== "ReferencelistController") {
          if (!cancelled) setGridLoading(true);
          try {
            const initialPayload = controllerName === "LRInboxController" ? { Item: initScope.SearchRequest || {} } : {};
            const rows = await apiClient.quantoService(primaryService, "Search", initialPayload);
            if (Array.isArray(rows)) {
              initScope.SearchResult = rows;
              initScope.List = rows;
              initScope.ResultList = rows;
              initScope.LRInboxList = rows;
            }
          } catch {
            // Offline / local fallback
          } finally {
            if (!cancelled) setGridLoading(false);
          }
        }
        setSelectedGridRows([]);
        setSelectedRowKeys([]);
        setOutwardSourceKeys([]);
        setOutwardSourceRows([]);
        setOutwardDestKeys([]);
        setOutwardDestRows([]);

        if (controllerName === "LRPOGrnController") {
          const todayIso = new Date().toISOString().slice(0, 10);
          const allProducts: any[] = Array.isArray(initScope.ProductList) ? initScope.ProductList : [];
          const supCos: any[] =
            Array.isArray(initScope.SupplierCompany) && initScope.SupplierCompany.length > 0
              ? initScope.SupplierCompany
              : Array.isArray(initScope.SupplierList)
                ? initScope.SupplierList
                : [];
          initScope.AllProductList = allProducts;
          initScope.SupplierCompany = supCos;
          if (!Array.isArray(initScope.SupplierList) || initScope.SupplierList.length === 0) {
            initScope.SupplierList = supCos;
          }
          const rawStatuses: any[] = Array.isArray(initScope.StatusList) ? initScope.StatusList : [];
          if (!rawStatuses.some((s) => Number(s.id) === 0)) {
            initScope.StatusList = [{ id: 0, name: "-- Select --" }, ...rawStatuses];
          }
          initScope.PDModes = [
            { id: 1, name: "Apply Invoice PD%" },
            { id: 2, name: "Keep Existing PD%" },
          ];
          initScope.Modes = [
            { id: 1, name: "Set Value" },
            { id: 2, name: "Add (+)" },
            { id: 3, name: "Subtract (-)" },
          ];
          initScope.MarginInfo = {
            ShowPD: false,
            PDMode: 1,
            ShowMargin: false,
            MarginMode: 1,
            Margin: "",
            ShowDiscount: false,
            DiscountMode: 1,
            Discount: "",
            ShowDP: false,
            DPMode: 1,
            DealerPrice: "",
            ShowRounding: false,
            RoundingLow: "",
            RoundingHigh: "",
          };
          initScope.ShowDetails = false;
          initScope.HideSellingValue = false;
          initScope.selectedcount = 0;
          initScope.additionalamount = 0;
          initScope.Invoice = {
            ...(initScope.InvoiceTemplate || {}),
            id: 0,
            companyid: initScope.BuyingCompany?.[0]?.id || 1,
            suppliercompanyid: 0,
            supplierid: 0,
            suppliercompanyname: "",
            suppliercityname: "",
            suppliergstno: "",
            invoiceentryno: "",
            invoiceno: "",
            lrentryno: "",
            invoicedate: todayIso,
            entrydate: todayIso,
            noofbundle: 0,
            noofpieces: 0,
            baseamount: 0,
            discount: 0,
            taxamount: 0,
            otheramount: 0,
            additionalamount: 0,
            additionaltax: 0,
            totalamount: 0,
            statusid: 0,
            Lrinvoiceitems: [],
            Lrinvoicetaxitems: [],
          };
          initScope.ItemDetails = createEmptyInvItem(1);
          initScope.TaxList = [];
          initScope.OrderItems = [];
          initScope.Total = computeInvTotals([], initScope.Invoice, allProducts);
          initScope.SearchCondition = {
            ...(initScope.SearchCondition || {}),
            companyid: 0,
            supplierid: 0,
            fromdate: "",
            todate: "",
            entryfromdate: "",
            entrytodate: "",
            invoiceno: "",
            lrentryno: "",
          };
        }

        if (controllerName === "BarcodeController") {
          const supCos: any[] =
            Array.isArray(initScope.SupplierCompany) && initScope.SupplierCompany.length > 0
              ? initScope.SupplierCompany
              : Array.isArray(initScope.Suppliers)
                ? initScope.Suppliers
                : [];
          initScope.SupplierCompany = supCos;
          if (!Array.isArray(initScope.Suppliers) || initScope.Suppliers.length === 0) {
            initScope.Suppliers = supCos;
          }
          const bcSizes: any[] = Array.isArray(initScope.SizeList) ? [...initScope.SizeList] : [];
          if (!bcSizes.some((s) => Number(s.id) === -2)) {
            bcSizes.push({ id: -2, name: "Jump" }, { id: -3, name: "Cut" });
          }
          initScope.SizeList = bcSizes;
          initScope.ShowImage = false;
          initScope.hideimage = true;
          initScope.HideSupplier = false;
          initScope.HideCostingValue = false;
          initScope.HideSellingValue = false;
          initScope.CanEdit = true;
          initScope.CanCreate = true;
          initScope.CanDelete = true;
          initScope.CanChangePrice = true;
          initScope.CanResetBarcodePrintCount = true;
          initScope.SupportQtyEdit = true;
          initScope.SupportPriceTags = false;
          initScope.EnableList = false;
          initScope.system_barcodeonceprint = true;
          initScope.currentitem = null;
          initScope.hasselected = false;
          initScope.SelectedRowCount = 0;
          initScope.totalqty = 0;
          initScope.totalsalableqty = 0;
          initScope.totalmeter = 0;
          initScope.message = "";
          const wfInvBc = activeWf?.invoice_summary;
          if (wfInvBc) {
            const normBc = normalizeBarcodeInvoice(wfInvBc, supCos, initScope.BuyingCompany || []);
            initScope.Invoice = {
              ...normBc,
              entrydate: toInputDate(wfInvBc.entrydate) || wfInvBc.entrydate || "",
              invoicedate: toInputDate(wfInvBc.invoicedate) || wfInvBc.invoicedate || "",
            };
            initScope.totalqty = normBc.noofpieces;
            initScope.totalsalableqty = normBc.generatedpieces;
          } else {
            initScope.Invoice = {
              ...(initScope.InvoiceTemplate || {}),
              id: 0,
              companyid: initScope.BuyingCompany?.[0]?.id || 1,
              companyname: "",
              suppliercompanyid: 0,
              suppliercompanyname: "",
              noofpieces: 0,
              noofbundle: 0,
              generatedpieces: 0,
              PendingBarcodes: 0,
              invoiceno: "",
              invoicedate: "",
              lrentryno: "",
              invoiceentryno: "",
              entrydate: "",
              allowgenerte: true,
              isgenerated: false,
              Lrinvoiceitems: [],
            };
          }
          initScope.SearchCondition = {
            ...(initScope.SearchCondition || {}),
            companyid: 0,
            supplierid: 0,
            fromdate: "",
            todate: "",
            entryfromdate: "",
            entrytodate: "",
            invoiceno: "",
            lrentryno: "",
            invoiceentryno: "",
            barcode: "",
          };
        }

        if (controllerName === "IssueLRController") {
          const todayIso = new Date().toISOString().slice(0, 10);
          initScope.CompanyName = initScope.Company?.[0]?.name || "SRI MURUGAN SILKS";
          initScope.SearchRef = (val: any, list: any[]) => {
            if (val === null || val === undefined || val === "" || val === 0 || val === "0") return "None";
            if (!Array.isArray(list)) return val ?? "None";
            const found = list.find(
              (x) => String(x.id) === String(val) || (x.code !== undefined && String(x.code) === String(val))
            );
            return found ? found.name || found.displayname || String(val) : (val ?? "None");
          };
          initScope.IssueLR = {
            id: 0,
            bookingofficeid: 0,
            companyid: 0,
            issueno: "",
            collectingby: 0,
            issuedate: todayIso,
            fromlocationid: 0,
            receivinglocationid: 0,
            noofbundels: 0,
            noofboxes: 0,
            noofpieces: 0,
            frieghtcharges: 0,
            weight: 0,
            lrissuelist: [],
          };
          initScope.LrSearchCondition = { lrno: "", lrentryno: "" };
          initScope.SearchCondition = {
            bookingofficeid: "",
            supplierid: "",
            issueno: "",
            fromdate: "",
            todate: "",
            fromlocationid: "",
          };
        }

        if (controllerName === "OutwardsController") {
          const todayIso = new Date().toISOString().slice(0, 10);
          initScope.ErrorMessage = "";
          initScope.ErrorStyle = "text-green";
          initScope.intercompanytransfer = false;
          initScope.SearchResults = [];
          initScope.SearchResult = [];
          initScope.List = [];
          initScope.OutWards = {
            id: 0,
            packedon: todayIso,
            code: "",
            companyid: initScope.CompanyList?.[0]?.id || 1,
            tocompanyid: initScope.CompanyList?.[0]?.id || 1,
            packedby: 0,
            fromlocationid: initScope.WHLocation?.[0]?.id || 2,
            tolocationid: initScope.RetailLocation?.[0]?.id || 1,
            multiscan: false,
            selectAllIn: false,
            selectAllOut: false,
            status: 0,
            statusdisplay: "",
            cansave: true,
            candelete: false,
            canreject: false,
            items: [],
          };
          initScope.SearchCondition = {
            supplierid: 0,
            addedfrom: "",
            addedto: "",
            searchtype: 4,
            retaillocationid: initScope.RetailLocation?.[0]?.id || 1,
            productid: 0,
            brandid: 0,
            designcode: "",
            lrentryno: "",
            date: todayIso,
            directbarcode: "",
          };
          initScope.SearchOutwords = {
            companyid: 0,
            tocompanyid: 0,
            fromlocationid: 0,
            tolocationid: 0,
            status: -1,
            fromdate: "",
            todate: "",
            code: "",
            mode: "1",
          };
        }

        if (controllerName === "PurchaseReturnController") {
          const todayIso = new Date().toISOString().slice(0, 10);
          const locs: any[] = Array.isArray(initScope.Locations) ? initScope.Locations : [];
          const whLoc = locs.find((l) => String(l.name || "").toLowerCase().includes("warehouse")) || locs[0];
          initScope.ErrorMessage = "";
          initScope.ErrorStyle = "text-green";
          initScope.system_debitnotereason = false;
          initScope.supportapproval = true;
          initScope.intray_pur_prt = true;
          initScope.SearchResult = [];
          initScope.List = [];
          initScope.PurchaseReturn = {
            id: 0,
            returntype: 0,
            returnno: "",
            returndate: todayIso,
            mode: 0,
            locationid: whLoc?.id || 2,
            companyid: initScope.Company?.[0]?.id || 1,
            supplierid: 0,
            suppliercompanyid: 0,
            shiptosupplierid: 0,
            agentid: 0,
            isinterstatesale: false,
            bundles: "",
            freight: 1,
            freighttaxid: 0,
            freightamt: 0,
            freighttaxamt: 0,
            packingcharge: 0,
            remarks: "",
            transportid: 0,
            lrno: "",
            lrdate: "",
            amount: 0,
            discount: 0,
            tax: 0,
            qty: 0,
            piece: 0,
            total: 0,
            cansave: true,
            Lrinvoicereturnitems: [],
            Lrinvoicereturngroups: [],
          };
          initScope.SearchInvoiceCondition = {
            mode: 1,
            barcode: "",
            returnqty: "",
            invoiceno: "",
            lrentryno: "",
            includebarcoded: false,
          };
          initScope.SearchCondition = {
            companyid: 0,
            supplierid: 0,
            locationid: 0,
            returnno: "",
            lrentryno: "",
            invoiceno: "",
            barcode: "",
            returntype: 0,
            fromreturndate: "",
            toreturndate: "",
          };
        }

        if (controllerName === "SupplierPaymentController") {
          const todayIso = new Date().toISOString().slice(0, 10);
          const spInit = createSupplierPaymentInit(todayIso);
          Object.assign(initScope, spInit);
          const baseCity = Array.isArray(initScope.City) ? [...initScope.City] : [];
          if (!baseCity.some((c: any) => Number(c.id) === -1)) {
            baseCity.push({ id: -1, name: "--LOCAL STATE--" });
          }
          if (!baseCity.some((c: any) => Number(c.id) === -2)) {
            baseCity.push({ id: -2, name: "--INTER STATE--" });
          }
          initScope.City = baseCity;
          initScope.Navigation = buildNavObject("EDIT", setNavMode);
        }

        if (controllerName === "TransportPaymentController") {
          const todayIso = new Date().toISOString().slice(0, 10);
          Object.assign(initScope, createTransportPaymentInit(todayIso));
          const tpNav = (m: "EDIT" | "SEARCH") => {
            const base = buildNavObject(m, tpNav);
            return { ...base, delete: false, print: false };
          };
          initScope.Navigation = {
            ...buildNavObject("EDIT", (m) =>
              setScope((prev) => ({
                ...prev,
                ShowSearch: m === "SEARCH",
                ShowNew: m === "EDIT",
                Navigation: tpNav(m),
              }))
            ),
            delete: false,
            print: false,
          };
        }

        if (controllerName === "CustomerPaymentController") {
          const todayIso = new Date().toISOString().slice(0, 10);
          Object.assign(initScope, createCustomerPaymentInit(todayIso));
          const cpNav = (m: "EDIT" | "SEARCH") => ({
            ...buildNavObject(m, cpNav),
            delete: false,
            print: false,
          });
          initScope.Navigation = {
            ...buildNavObject("EDIT", (m) =>
              setScope((prev) => ({
                ...prev,
                ShowSearch: m === "SEARCH",
                ShowNew: m === "EDIT",
                Navigation: cpNav(m),
              }))
            ),
            delete: false,
            print: false,
          };
        }

        if (controllerName === "VoucherController") {
          const todayIso = new Date().toISOString().slice(0, 10);
          const vInit = createVoucherInit(todayIso);
          Object.assign(initScope, {
            ...vInit,
            Company: Array.isArray(initScope.Company) ? initScope.Company : [],
            Location: Array.isArray(initScope.Location) ? initScope.Location : [],
            Employee: Array.isArray(initScope.Employee) ? initScope.Employee : [],
            PurchaseType: Array.isArray(initScope.PurchaseType) ? initScope.PurchaseType : [],
          });
          try {
            const ledgers = await apiClient.quantoService("LedgerService", "Search", { Item: { typeid: 0 } });
            if (Array.isArray(ledgers)) {
              initScope.LedgerList = ledgers;
              initScope.allledgerlist = ledgers;
              const lists = loadVoucherLedgerLists(0, ledgers);
              initScope.adjustmentlist = lists.adjustmentlist;
              initScope.ledgeritemlist = lists.ledgeritemlist;
              initScope.salespurchaseledgers = lists.salespurchaseledgers;
            }
          } catch {
            initScope.LedgerList = [];
            initScope.allledgerlist = [];
          }
          try {
            const rawVouchers = await apiClient.quantoService("VoucherService", "Search", { Item: initScope.SearchCondition });
            if (Array.isArray(rawVouchers)) {
              initScope.SearchResult = buildVoucherSearchRows(
                rawVouchers,
                initScope.allledgerlist || [],
                initScope.PurchaseType || [],
                initScope.Location || [],
                initScope.refvouchertypelist || [],
                {}
              );
            }
          } catch {
            initScope.SearchResult = [];
          }
          initScope.SearchVoucherName = (val: any, list: any[]) => {
            if (val === null || val === undefined || val === "") return "";
            const arr = Array.isArray(list) ? list : [];
            const found = arr.find((x) => String(x.id) === String(val));
            return found ? found.displayname || found.name || "" : "None";
          };
          initScope.LedgerDisplay = (val: any) => {
            const arr = Array.isArray(scopeRef.current.allledgerlist) ? scopeRef.current.allledgerlist : [];
            const found = arr.find((x: any) => String(x.id) === String(val));
            return found ? found.displayname || found.name || "" : "";
          };
          const vNav = (m: "EDIT" | "SEARCH") =>
            buildNavObject(m, (nextM) =>
              setScope((prev) => ({
                ...prev,
                ShowSearch: nextM === "SEARCH",
                ShowNew: nextM === "EDIT",
                Navigation: vNav(nextM),
              }))
            );
          initScope.ShowSearch = true;
          initScope.ShowNew = false;
          initScope.Navigation = vNav("SEARCH");
        }

        if (controllerName === "PettiCashManagementController") {
          const todayIso = new Date().toISOString().slice(0, 10);
          const pcInit = createPettyCashInit(todayIso);
          const rawAll = Array.isArray(initScope.AllLedgers) ? initScope.AllLedgers : [];
          const filteredAll = rawAll.filter(
            (t: any) => Number(t.typeid) !== 6 && Number(t.typeid) !== 13 && (Number(t.typeid) === 14 || Number(t.tagid || 0) > 0 || [17, 18, 21, 22, 7, 11].includes(Number(t.typeid)))
          );
          Object.assign(initScope, {
            ...pcInit,
            CashLedgers: Array.isArray(initScope.CashLedgers) ? initScope.CashLedgers : [],
            AllLedgers: filteredAll,
            ExpenseTypes: Array.isArray(initScope.ExpenseTypes) ? initScope.ExpenseTypes : [],
            Locations: Array.isArray(initScope.Locations) ? initScope.Locations : [],
            Counter: Array.isArray(initScope.Counter) ? initScope.Counter : [],
            Company: Array.isArray(initScope.Company) ? initScope.Company : [],
            Employee: Array.isArray(initScope.Employee) ? initScope.Employee : [],
          });
        }

        if (controllerName === "ChequeBoxController") {
          const cbInit = createChequeBoxInit();
          Object.assign(initScope, {
            ...cbInit,
            Company: Array.isArray(initScope.Company) ? initScope.Company : [],
            Location: Array.isArray(initScope.Location) ? initScope.Location : [],
            Banks: Array.isArray(initScope.Banks) ? initScope.Banks : [],
          });
        }

        if (controllerName === "DayBookController") {
          const todayIso = new Date().toISOString().slice(0, 10);
          const dbInit = createDayBookInit(todayIso);
          Object.assign(initScope, {
            ...dbInit,
            Company: Array.isArray(initScope.Company) ? initScope.Company : [],
            Ledgers: Array.isArray(initScope.Ledgers) ? initScope.Ledgers : [],
            Locations: Array.isArray(initScope.Locations) ? initScope.Locations : [],
          });
          try {
            const rawDb: any = await apiClient.quantoService("VoucherService", "SearchDayBook", {
              Item: initScope.SearchCondition,
            });
            const built = buildDayBookState(rawDb, initScope.refvouchertypelist || [], {});
            Object.assign(initScope, built);
          } catch {
            // keep empty initial grid state
          }
        }

        if (controllerName === "TrailBalanceController") {
          const tbInit = createTrialBalanceInit();
          Object.assign(initScope, {
            ...tbInit,
            Company: Array.isArray(initScope.Company) ? initScope.Company : [],
            Locations: Array.isArray(initScope.Locations) ? initScope.Locations : [],
          });
        }

        if (controllerName === "TallyIntegrationController") {
          Object.assign(initScope, {
            reporttype: "PURCHASE",
            ReportType: [
              { code: "PURCHASE", name: "Purchase" },
              { code: "PURCHASERETURN", name: "Purchase Return" },
              { code: "SALES", name: "Sales" },
              { code: "PAYMENT", name: "Supplier Payment" },
              { code: "CREDITPAYMENT", name: "Customer Payment" },
              { code: "BOMPURCHASE", name: "BOM Purchase" },
              { code: "BOMPURCHASERETURN", name: "BOM Purchase Return" },
              { code: "PETTYCASH", name: "Petty Cash" },
            ],
            Companies: Array.isArray(initScope.Companies) ? initScope.Companies : [],
            Supplier: Array.isArray(initScope.Supplier) ? initScope.Supplier : [],
            AllLocation: Array.isArray(initScope.AllLocation) ? initScope.AllLocation : [],
            Location: Array.isArray(initScope.Location) ? initScope.Location : [],
            city: Array.isArray(initScope.city) ? initScope.city : [],
            showentrylocation: false,
            totalvalue: 0,
            selectall: false,
            narration: "",
            ledgers: [],
            Vouchers: [],
            PurchaseResult: [],
            PurchaseReturnResult: [],
            SalesResult: [],
            CurrentVoucher: { company: "", machine: "", port: "" },
            SearchCondition: {
              mode: 1,
              companyid: "",
              supplierid: "",
              locationid: "",
              entrylocationid: "",
              fromdate: "",
              todate: "",
              invoicedatefrom: "",
              invoicedateto: "",
              entrydatefrom: "",
              entrydateto: "",
              entryno: "",
              customername: "",
              customerid: 0,
              autosynctax: false,
              agentcommission: false,
              multicompany: false,
            },
          });
        }

        if (controllerName === "CompanyController") {
          let loadedCompanies: any[] = [];
          try {
            const cRes: any = await apiClient.quantoService("CompanyService", "Search", { Item: {} });
            if (Array.isArray(cRes)) loadedCompanies = cRes;
          } catch {
            loadedCompanies = [];
          }
          const isTallyCfgPage = cleanTemplatePath.toLowerCase().includes("tallyconfig");
          const firstComp = loadedCompanies[0] || null;
          const styledRows = loadedCompanies.map((r: any, idx: number) => ({
            ...r,
            style: isTallyCfgPage && idx === 0 ? { "background-color": "lightgrey", color: "orangered" } : {},
          }));
          const sortedByRecent = [...styledRows].sort((a: any, b: any) =>
            String(b.updated_at || "").localeCompare(String(a.updated_at || ""))
          );
          Object.assign(initScope, {
            Cities: Array.isArray(initScope.Cities) ? initScope.Cities : [],
            States: Array.isArray(initScope.States) ? initScope.States : [],
            Countries: Array.isArray(initScope.Countries) ? initScope.Countries : [],
            Tallyconfigtypes: [
              { code: "PURCHASE", name: "Purchase" },
              { code: "SALES", name: "Sales" },
            ],
            SearchResult: styledRows,
            Company: isTallyCfgPage
              ? (firstComp ? { ...styledRows[0] } : null)
              : (sortedByRecent[0] ? { ...sortedByRecent[0] } : { id: 0, name: "", code: "", tinanddate: "", servers: [] }),
            tallyconfigtype: isTallyCfgPage && firstComp ? "PURCHASE" : "",
            ShowSearch: false,
            ShowNew: true,
            SearchCondition: { name: "", contactperson: "" },
          });
        }

        if (controllerName === "OpningBalanceController") {
          let obRows: any[] = [];
          try {
            const resOb: any = await apiClient.quantoService("OpeningbalancesService", "Search", { Item: { status: 0 } });
            if (Array.isArray(resOb)) obRows = resOb;
          } catch {
            obRows = [];
          }
          Object.assign(initScope, {
            LedgerTypeList: [
              { id: 0, name: "Suppliers" },
              { id: 1, name: "Transports" },
              { id: 2, name: "Customers" },
            ],
            Suppliers: Array.isArray(initScope.Suppliers) ? initScope.Suppliers : [],
            Transports: Array.isArray(initScope.Transports) ? initScope.Transports : [],
            Customers: Array.isArray(initScope.Customers) ? initScope.Customers : [],
            Company: Array.isArray(initScope.Company) ? initScope.Company : [],
            Location: Array.isArray(initScope.Location) ? initScope.Location : [],
            Banks: Array.isArray(initScope.Banks) ? initScope.Banks : [],
            SearchRequest: { status: 0 },
            ShowSearch: false,
            OpeningBalance: {
              id: 0,
              ledgertype: 0,
              ledgerid: "",
              financeyear: new Date().getFullYear(),
              opening: "",
              closing: "",
              contactno: "",
            },
            SearchResult: obRows,
          });
        }

        if (controllerName === "SupplierController") {
          Object.assign(initScope, createSupplierControllerInit());
        }
        if (controllerName === "ReferencelistController") {
          Object.assign(initScope, createReferencelistInit(pathname, initScope.ReferenceTypeList));
        }
        if (controllerName === "UserController") {
          const usersFound = Array.isArray(initScope.SearchResult) ? initScope.SearchResult : [];
          if (usersFound.length > 0) {
            Object.assign(initScope, hydrateUserScope(usersFound[0], initScope));
          } else {
            Object.assign(initScope, createNewUserScope(initScope));
          }
          initScope.Navigation = buildNavObject("EDIT", (next) =>
            setScope((p2) => ({ ...p2, ShowSearch: next === "SEARCH" }))
          );
        }
        if (STORE_CONTROLLER_NAMES.has(controllerName)) {
          Object.assign(initScope, getStoreControllerInitState(controllerName, initScope));
        }
        if (ANALYTICAL_CONTROLLER_NAMES.has(controllerName)) {
          Object.assign(initScope, getAnalyticalControllerInitState(controllerName, initScope));
        }

        // Domain-specific hydration for Thari ERP screens
        if (controllerName === "DashboardController") {
          try {
            const dash = await apiClient.getDashboardSummary();
            initScope.totalbillvalue = dash.today_sales;
            initScope.totalbillcount = dash.today_bill_count;
            initScope.unsettlebillcount = 0;
            initScope.totalsettlement = dash.today_sales;
            initScope.stockvalue = dash.total_stock_value_at_cost;
            initScope.totalsalevalue = dash.today_sales;
            initScope.availableemployee = 18;
            initScope.totalemployee = 22;
            initScope.totalwalkin = dash.today_bill_count + 44;
          } catch {
            initScope.totalbillvalue = 184620;
            initScope.totalbillcount = 14;
            initScope.unsettlebillcount = 0;
            initScope.totalsettlement = 184620;
            initScope.stockvalue = 4285400;
            initScope.totalsalevalue = 184620;
            initScope.availableemployee = 18;
            initScope.totalemployee = 22;
            initScope.totalwalkin = 62;
          }
          initScope.SaleList = appState.products.map((p) => ({
            name: p.name,
            qty: Math.max(2, Math.floor(p.stockQty / 4)),
            value: p.salePrice * Math.max(2, Math.floor(p.stockQty / 4)),
            stockvalue: p.cost * p.stockQty,
          }));
          initScope.Sales = [
            { name: "SRI MURUGAN SILKS", location: appState.locationInfo.location, count: initScope.totalbillcount, qty: 26, value: initScope.totalbillvalue, avg: Math.round(initScope.totalbillvalue / Math.max(1, initScope.totalbillcount)) },
          ];
          initScope.Settlement = [
            { name: "Main Showroom", cash: 42500, card: 68120, upi: 74000, loan: 0, credit: 0, returnamount: 0, discount: 1200, total: initScope.totalsettlement },
          ];
          initScope.StockValueList = appState.products.slice(0, 6).map((p) => ({
            name: p.productGroup,
            qty: p.stockQty,
            stockvalue: p.cost * p.stockQty,
            salevalue: p.salePrice * p.stockQty,
          }));
          initScope.Salesman = [
            { name: "SM-04 Selvam", count: 8, qty: 14, amount: 112400 },
            { name: "SM-02 Karthik", count: 6, qty: 12, amount: 72220 },
          ];
          initScope.labels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Today"];
          initScope.data = [[94200, 118500, 102400, 141800, 165200, 214900, Number(initScope.totalbillvalue || 184620)]];
        }

        if (
          controllerName === "SalesOfferController" ||
          controllerName === "POSInvoiceController" ||
          controllerName === "NonTextileSaleController"
        ) {
          const rState = String(routeMeta?.state || "").toLowerCase();
          const rTitle =
            rState === "bulksaleoffer"
              ? "Sales on Approval"
              : rState === "salesofferreturn"
                ? "Sales Return"
                : rState === "estimatesaleoffer"
                  ? "Estimate"
                  : rState === "salesoffer"
                    ? "POS Sales"
                    : rState === "posinvoicereturn"
                      ? "Dealer Invoice Return"
                      : rState === "posinvoice"
                        ? "Dealer Sales"
                        : routeMeta?.state || "POS Sales";
          initScope.Title = rTitle;
          initScope.IsBulkSale = rState === "bulksaleoffer";
          initScope.IsSaleReturn = rState === "salesofferreturn" || rState === "posinvoicereturn";
          initScope.IsEstimate = rState === "estimatesaleoffer";
          initScope.leftPanStyle = initScope.IsSaleReturn ? "#fae0de" : undefined;
          initScope.dateStyle = undefined;
          initScope.system_salesroundingdigit =
            controllerName === "POSInvoiceController" || initScope.IsSaleReturn ? 0 : 2;
          initScope.ReturnReason =
            Array.isArray(initScope.ReturnReason) && initScope.ReturnReason.length > 0
              ? initScope.ReturnReason
              : [
                { id: 1, name: "Size Issue" },
                { id: 2, name: "Defective / Damaged" },
                { id: 3, name: "Color Mismatch" },
                { id: 4, name: "Exchange" },
                { id: 5, name: "Customer Return" },
              ];
          initScope.LocationName = appState.locationInfo.location;
          initScope.CounterName = appState.locationInfo.counter;
          initScope.floorname = (appState.locationInfo as any).floor || "Ground Floor";
          initScope.CurrentBill = {
            ...(initScope.CurrentBill || {}),
            id: 0,
            billno: `POS-2627-${String(appState.bills.length + 101).padStart(4, "0")}`,
            billdate: new Date().toISOString().slice(0, 16),
            location: appState.locationInfo.location,
            counter: appState.locationInfo.counter,
            phoneno: "",
            customerid: 0,
            customername: "",
            customergst: "",
            rewardunit: 0,
            paymentmode: "UPI",
            discount: 0,
            additionaldiscount: 0,
            schemediscount: 0,
            rounding: 0,
            additionalcharges: 0,
            gst: 0,
            total: 0,
            totalqty: 0,
            totalpiece: 0,
            netamount: 0,
            iscreditbill: controllerName === "POSInvoiceController",
            isinterstatesale: false,
            billattributes: { remarks: "", showdiscount: false, orderrefid: "", orderby: "" },
            additionalchargeslist: [],
            Billitems: [],
            billTax: [],
          };
          initScope.AdditionalChargeItem = { ChargeID: 0, Charge: "", Tax: 0, Amount: 0 };
          initScope.BillItems = [];
          initScope.lastBills = initScope.IsSaleReturn
            ? []
            : appState.bills
              .slice(0, controllerName === "POSInvoiceController" ? 1 : 5)
              .map((b) => ({
                ...b,
                k: b.billNo,
                billno: b.billNo,
                amount: b.netAmount,
                total: b.netAmount,
                info: b.customerName || "Counter",
              }));
          if (controllerName === "NonTextileSaleController") {
            const rawProds: any[] = Array.isArray(initScope.Products) && initScope.Products.length > 0
              ? initScope.Products
              : appState.products.map((p) => ({
                id: p.apiId || p.id,
                productid: p.apiId || p.id,
                name: p.name,
                barcode: p.barcode,
                price: p.salePrice,
                productgroup: p.productGroup,
              }));
            const normProds = rawProds.map((p: any) => ({
              ...p,
              id: p.id || p.productid,
              productid: p.productid || p.id,
              productname: p.productname || p.sellingname || p.name || p.printingname || "Item",
              rate: Number(p.rate ?? p.price ?? p.selling_price ?? 0),
              price: Number(p.price ?? p.rate ?? p.selling_price ?? 0),
              productgroup: p.productgroup || p.category || "Sarees",
              hasimage: Boolean(p.imageid),
              outofstock: false,
            }));
            const groups = [...new Set(normProds.map((p: any) => p.productgroup).filter(Boolean))];
            let savedPayCfg: any = null;
            try {
              const rawCfg = localStorage.getItem("DefaultPayment");
              if (rawCfg) savedPayCfg = JSON.parse(rawCfg);
            } catch {
              savedPayCfg = null;
            }
            initScope.AllProducts = normProds;
            initScope.Products = normProds;
            initScope.TouchItems = [{ productgroup: "All", products: normProds }, ...groups.map((g) => ({ productgroup: g, products: normProds.filter((x) => x.productgroup === g), outofstock: false }))];
            initScope.CurrentBilldate = new Date().toISOString();
            initScope.LastBill = null;
            initScope.BillValue = 0;
            initScope.BillQty = 0;
            initScope.query = "";
            initScope.customerPhone = "";
            initScope.billItems = [];
            initScope.holdList = [];
            initScope.OutOfStockCount = 0;
            initScope.ShowAsVertical = true;
            initScope.ShowOutOfStock = false;
            initScope.SupportOutOfStock = true;
            initScope.AutoSettlement = true;
            initScope.PaymentConfig = savedPayCfg || { manualmode: true, upiqrmode: true, devicemode: false, options: [] };
            initScope.PaymentIntegration = {
              deviceid: savedPayCfg?.deviceid || "POS01",
              Integrater: {
                name: "Razor / PineLabs",
                manualmode: initScope.PaymentConfig.manualmode ?? true,
                upiqrmode: initScope.PaymentConfig.upiqrmode ?? true,
                devicemode: initScope.PaymentConfig.devicemode ?? false,
                Options: [
                  { id: 1, name: "UPI QR", selected: true },
                  { id: 2, name: "Card Swipe", selected: false },
                ],
              },
            };
            initScope.SwippingList = [
              { id: 1, code: "UPI01", name: "UPI QR Counter-01" },
              { id: 2, code: "POS01", name: "Card POS Counter-01" },
            ];
            apiClient
              .quantoRef("TOUCHITEMS/1")
              .then((touchRes: any) => {
                if (cancelled || !Array.isArray(touchRes) || touchRes.length === 0) return;
                const flat: any[] = [];
                const grpRows = touchRes.map((g: any) => {
                  const gProds = Array.isArray(g.products)
                    ? g.products.map((u: any) => ({
                      ...u,
                      id: u.productid || u.id,
                      productid: u.productid || u.id,
                      productname: u.productname || u.sellingname || "Item",
                      rate: Number(u.rate ?? u.sellingprice ?? u.price ?? 0),
                      price: Number(u.price ?? u.rate ?? u.sellingprice ?? 0),
                      productgroup: g.productgroup || "General",
                      outofstock: false,
                    }))
                    : [];
                  flat.push(...gProds);
                  return { productgroup: g.productgroup, productgroupid: g.productgroupid, outofstock: false, products: gProds };
                });
                const allGroups = [{ productgroup: "ALL", productgroupid: 0, outofstock: false, products: flat }, ...grpRows];
                setScope((prev) => ({
                  ...prev,
                  TouchItems: allGroups,
                  AllProducts: flat,
                  Products: flat,
                }));
              })
              .catch(() => { });
          }
        }

        if (controllerName === "SalesInboxController") {
          const todayDt = new Date();
          const tenDaysAgo = new Date(todayDt.getTime() - 10 * 86400000);
          const fmtIso = (d: Date) =>
            `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
          const fromIso = fmtIso(tenDaysAgo);
          const toIso = fmtIso(todayDt);
          initScope.Title = "Sales \\ B2B Sales Dashboard";
          initScope.EnableDelivery = false;
          initScope.CreateDelivery = false;
          initScope.ApproveItem = null;
          initScope.SelectedCount = 0;
          initScope.HandOverList = [];
          initScope.handover = { billno: "" };
          initScope.LRInboxList = [];
          initScope.SearchResult = [];
          initScope.List = [];
          initScope.SearchRequest = {
            typeid: -1,
            status: -1,
            addedfrom: fromIso,
            addedto: toIso,
            handedtoid: 0,
            handeddate: toIso,
            supplierid: null,
          };
          initScope.ismulticompany = false;
          initScope.Unicommerce = false;
          initScope.ismfgapplication = false;
          apiClient
            .quantoService("BillinboxService", "Search", {
              Item: {
                typeid: -1,
                status: -1,
                addedfrom: fromIso,
                addedto: toIso,
                showallopen: true,
              },
            })
            .then((rows: any) => {
              if (cancelled || !Array.isArray(rows)) return;
              setScope((prev) => ({ ...prev, SearchResult: rows, List: rows, LRInboxList: rows }));
            })
            .catch(() => { });
        }

        if (controllerName === "SalesOfferReturnController") {
          initScope.Title = "SalesOfferReturn";
          initScope.ReturnStatuses = [{ name: "Returned" }, { name: "Draft" }, { name: "Approved" }];
          initScope.SalesReturnEntry = {
            id: 0,
            entryno: "",
            returndate: new Date().toISOString().slice(0, 10),
            particulars: "",
            amount: "",
            status: "Returned",
          };
          initScope.SearchResult = [];
          initScope.List = [];
          initScope.ShowSearch = true;
          initScope.ShowNew = false;
        }

        if (controllerName === "DeliveryController") {
          const rState = String(routeMeta?.state || "").toLowerCase();
          initScope.IsDelivery = rState === "delivery";
          initScope.IsGiftDelivery = rState === "giftdelivery" || rState === "giftdeliveryissue";
          initScope.IsGiftDeliveryIssue = rState === "giftdeliveryissue";
          initScope.IsGiftCoupon = rState === "giftcouponissue";
          initScope.IsAlteration = rState === "alteration";
          initScope.Title =
            rState === "giftdelivery"
              ? "Gift Delivery"
              : rState === "giftdeliveryissue"
                ? "Gift Delivery Issue"
                : rState === "giftcouponissue"
                  ? "Gift Coupon"
                  : rState === "alteration"
                    ? "Alteration"
                    : "Delivery";
          initScope.Deliverydate = new Date().toISOString();
          initScope.LocationName = appState.locationInfo.location;
          initScope.CounterName = appState.locationInfo.counter;
          initScope.TotalBillValue = 0;
          initScope.totaldeliveryqty = 0;
          initScope.totalrecivedqty = 0;
          initScope.totalalerationqty = 0;
          initScope.totalalerationcharge = 0;
          initScope.totalcouponvalue = 0;
          initScope.delivered = false;
          initScope.enablescan = false;
          initScope.candeliver = false;
          initScope.bills = [];
          initScope.billitems = [];
          initScope.delivery = { id: 0, customername: "", contactno: "", remarks: "", validatedby: 0 };
          initScope.autoCoding = { code: "" };
        }

        if (controllerName === "OpeningcashController") {
          const denoms = [2000, 500, 200, 100, 50, 20, 10, 5, 2, 1].map((d) => ({
            dinomination: d,
            qty: 0,
            amount: 0,
          }));
          initScope.FilterdCounterList = Array.isArray(initScope.Counters) ? initScope.Counters : [];
          initScope.OpeningBalance = {
            id: 0,
            locationid: initScope.Locations?.[0]?.id || 1,
            counterid: initScope.FilterdCounterList?.[0]?.id || 1,
            paidbyemployeeid: 0,
            cashierid: 0,
            paidon: toInputDate(new Date().toISOString()),
            openingamount: 0,
            openingdinomination: denoms,
          };
        }

        if (controllerName === "ClosingcashController") {
          const makeDenoms = () =>
            [2000, 500, 200, 100, 50, 20, 10, 5, 2, 1].map((d) => ({
              dinomination: d,
              qty: 0,
              amount: 0,
            }));
          initScope.ClosingBalance = {
            id: 0,
            locationid: initScope.Locations?.[0]?.id || 1,
            counterid: initScope.Counters?.[0]?.id || 1,
            receivedbyemployeid: 0,
            cashierid: 0,
            returnedon: toInputDate(new Date().toISOString()),
            openingamount: 0,
            expenses: 0,
            closingamount: 0,
            takenamount: 0,
            cardamount: 0,
            upiamount: 0,
            billno: "",
            notes: "",
            closingdinomination: makeDenoms(),
            takendinomination: makeDenoms(),
          };
        }

        if (controllerName === "SettlementsController") {
          initScope.LocationName = appState.locationInfo.location;
          initScope.CounterName = appState.locationInfo.counter;
          initScope.floorname = (appState.locationInfo as any).floor || "Ground Floor";
          initScope.unsettlebillcount = 0;
          initScope.lastbillno = "";
          initScope.lastMasterBillID = "";
          initScope.autoCoding = { code: "" };
          initScope.Settlement = {
            id: 0,
            lastBillID: "",
            settlementon: new Date().toISOString(),
            billamount: 0,
            billadditionaldiscount: 0,
            additionaldiscount: 0,
            receivable: 0,
            paidamount: 0,
            balanceamount: 0,
            returnbillvalue: 0,
            Billsettlement: [],
            paymentinfo: {
              cash_paid: "",
              cash_dinamination: "",
              card_paid: "",
              card_bankid: 0,
              upi_paid: "",
              upi_providerid: 0,
              voucher_paid: "",
              voucher_no: "",
              adjustment_enable: false,
              adjustment_paid: "",
              discount_enable: false,
              discount_paid: "",
              discount_percentage: 0,
              discount_approvedBy: 0,
              discount_info: "",
            },
          };
        }

        if (controllerName === "NumberConfigurationController") {
          const allLocs = Array.isArray(initScope.AllLocations) ? initScope.AllLocations : [];
          const allFloors = Array.isArray(initScope.AllFloors) ? initScope.AllFloors : [];
          const numTypes = Array.isArray(initScope.NumberType) ? initScope.NumberType : [];
          initScope.NumberType = numTypes;
          initScope.AllLocations = allLocs;
          initScope.AllFloors = allFloors;
          initScope.Location = [];
          initScope.Floors = [];
          initScope.AutoNumber = createEmptyAutoNumberEntity();
          initScope.AutoNumDeleteTarget = null;
          initScope.SearchCondition = {
            type: "",
            numbertypeid: 0,
            companyid: 0,
            locationid: 0,
          };
          try {
            const existingAutoRows = await apiClient.quantoService("AutonumberService", "Search", {});
            if (Array.isArray(existingAutoRows)) {
              initScope.SearchResult = existingAutoRows;
              initScope.List = existingAutoRows;
            }
          } catch {
            // keep empty SearchResult if offline
          }
          initScope.SearchNumberType = (val: any, list: any[]) => {
            const arr = Array.isArray(list) && list.length > 0 ? list : numTypes;
            const hit = arr.find((x: any) => String(x.id) === String(val));
            return hit ? hit.name : (val ?? "");
          };
          initScope.SearchLocation = (locId: any, compId: any) => {
            const loc = allLocs.find((x: any) => String(x.id) === String(locId));
            const comp = (initScope.Company || []).find((c: any) => String(c.id) === String(compId));
            if (!comp) return loc ? loc.name : "All Location";
            return loc ? `${comp.name} (${loc.name})` : comp.name;
          };
          initScope.SearchRef = (val: any, list: any[]) => {
            const candidate = Array.isArray(list) && list.length > 0 ? list : allFloors;
            const found = candidate.find(
              (x: any) => String(x.id) === String(val) || (x.code !== undefined && String(x.code) === String(val))
            );
            if (found) return found.name || found.displayname || String(val);
            const fb = allFloors.find((x: any) => String(x.id) === String(val));
            return fb ? fb.name : (val ?? "");
          };
        }

        if (controllerName === "Reports_SalesController") {
          try {
            const cmp = await apiClient.getSalesComparison();
            initScope.SearchResult = cmp.by_category.map((c, idx) => ({
              id: idx + 1,
              category: c.category,
              qty: c.units_sold,
              value: c.revenue,
              tax: c.gst_amount,
            }));
          } catch (err: any) {
            if (String(err?.message || "").includes("403") || appState.user.role === "staff") {
              setReportBlocked(true);
            }
          }
        }

        if (!cancelled) {
          initShowSearchRef.current = initShowSearch;
          const preservedDraft =
            getTransportWorkflowStepForRoute(pathname) === null ? getDraftForRoute(pathname) : undefined;
          if (preservedDraft && preservedDraft.scope && Object.keys(preservedDraft.scope).length > 0) {
            cleanSnapshotRef.current =
              preservedDraft.cleanSnapshot ||
              getEditableDirtySnapshot(initScope, entityName);
            setActiveTabMap(preservedDraft.activeTabMap || {});
            setScope(preservedDraft.scope);
          } else {
            cleanSnapshotRef.current = getEditableDirtySnapshot(initScope, entityName);
            setScope(initScope);
          }
          setLoading(false);
        }
      } catch (e: any) {
        if (!cancelled) {
          setLoadError(e?.message || "Failed to load Quanto screen");
          setLoading(false);
        }
      }
    }

    init();
    return () => {
      cancelled = true;
    };
  }, [pathname, search, cleanTemplatePath, controllerName, appState.user.role]);

  // Step 7: Keyboard barcode wedge listener inside POS screens (SalesOffer / NonTextileSale)
  const scanBufRef = useRef("");
  const lastScanKeyRef = useRef(0);

  const addBarcodeToPos = useCallback(
    async (code: string) => {
      const trimmed = code.trim();
      if (!trimmed) return;
      let matched: any = appState.products.find(
        (p) =>
          p.barcode.toLowerCase() === trimmed.toLowerCase() ||
          p.code.toLowerCase() === trimmed.toLowerCase()
      );
      if (!matched && apiConnected) {
        try {
          const apiProd = await apiClient.getByBarcode(trimmed);
          matched = {
            apiId: apiProd.id,
            barcode: apiProd.barcode,
            name: apiProd.name,
            mrp: apiProd.mrp ?? apiProd.selling_price,
            salePrice: apiProd.selling_price,
            gstPct: apiProd.gst_rate,
            stockQty: apiProd.stock_qty,
          };
        } catch {
          matched = null;
        }
      }
      if (!matched) {
        notify(`Barcode ${trimmed} not found`, "error");
        return;
      }
      setScope((prev) => {
        const curItems: any[] = Array.isArray(prev.BillItems) ? [...prev.BillItems] : [];
        const idx = curItems.findIndex((x) => x.barcode === matched.barcode);
        if (idx >= 0) {
          const row = { ...curItems[idx] };
          row.qty = (row.qty || 1) + 1;
          row.amount = Number((row.qty * row.price).toFixed(2));
          row.receivable = row.amount;
          curItems[idx] = row;
        } else {
          curItems.push({
            sl: curItems.length + 1,
            sno: curItems.length + 1,
            barcode: matched.barcode,
            displaycode: matched.barcode,
            productId: matched.apiId,
            product: matched.name,
            printingname: matched.name,
            mrp: matched.mrp ?? matched.salePrice,
            etprice: matched.salePrice,
            price: matched.salePrice,
            tax: matched.gstPct,
            taxpercentage: matched.gstPct,
            qty: 1,
            discount: 0,
            adddiscount: 0,
            discountpercentage: 0,
            amount: matched.salePrice,
            receivable: matched.salePrice,
            salesman: "SM-04 Selvam",
            salesmanname: "SM-04 Selvam",
            salesmancodeandname: "SM-04 Selvam",
          });
        }
        const net = curItems.reduce((a, b) => a + Number(b.amount || 0), 0);
        const gst = curItems.reduce((a, b) => a + Number(b.amount || 0) * (Number(b.tax || 5) / 100), 0);
        const totalQty = curItems.reduce((a, b) => a + Number(b.qty || 1), 0);
        return {
          ...prev,
          autoCoding: { ...(prev.autoCoding || {}), code: "" },
          BillItems: curItems,
          SearchResult: curItems,
          CurrentBill: {
            ...(prev.CurrentBill || {}),
            total: Number((net + gst).toFixed(2)),
            totalqty: totalQty,
            totalpiece: totalQty,
            netamount: Number((net + gst).toFixed(2)),
            gst: Number(gst.toFixed(2)),
            Billitems: curItems,
          },
        };
      });
      notify(`Added ${matched.name} (${matched.barcode})`, "success");
    },
    [appState.products, apiConnected, notify]
  );

  useEffect(() => {
    if (
      controllerName !== "SalesOfferController" &&
      controllerName !== "POSInvoiceController" &&
      controllerName !== "NonTextileSaleController"
    )
      return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      const now = performance.now();
      if (now - lastScanKeyRef.current > 80) scanBufRef.current = "";
      lastScanKeyRef.current = now;
      if (e.key === "Enter" && scanBufRef.current.length >= 1) {
        const code = scanBufRef.current;
        scanBufRef.current = "";
        addBarcodeToPos(code);
      } else if (e.key.length === 1) {
        scanBufRef.current += e.key;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [controllerName, addBarcodeToPos]);

  // Action Dispatcher handling Quanto controller methods
  const invokeAction = useCallback(
    async (rawExpr: string, localVars: ScopeObj = {}) => {
      const statements = rawExpr
        .split(";")
        .map((s) => s.trim())
        .filter(Boolean);
      const entityName = primaryEntityRef.current;
      const serviceName = primaryServiceRef.current;

      for (const stmt of statements) {
        // Direct or chained assignment like ShowSearch=true, item.showdetail=true, or TaxItem.sgst=TaxItem.igst=TaxItem.cgst
        const isComparison = /==|!=|>=|<=/.test(stmt);
        const eqParts = !isComparison && stmt.includes("=") && !stmt.includes("(") ? stmt.split("=") : [];
        const hasValidLhsChain =
          eqParts.length >= 2 &&
          eqParts.slice(0, -1).every((lhs) => /^[A-Za-z0-9_$.[\]]+$/.test(lhs.trim()));
        const assignMatch = stmt.match(/^([A-Za-z0-9_$.]+)\s*=\s*(.+)$/);
        if (hasValidLhsChain || (assignMatch && !isComparison)) {
          const targetPaths = hasValidLhsChain
            ? eqParts.slice(0, -1).map((s) => s.trim())
            : [assignMatch![1]];
          const rhsExpr = hasValidLhsChain ? eqParts[eqParts.length - 1].trim() : assignMatch![2];
          const rhs = evalAngularExpr(rhsExpr, { ...scopeRef.current, ...localVars });
          if (rhs !== undefined) {
            for (const targetPath of targetPaths) {
              const dotIdx = targetPath.indexOf(".");
              const rootKey = dotIdx > 0 ? targetPath.slice(0, dotIdx) : targetPath;
              const subPath = dotIdx > 0 ? targetPath.slice(dotIdx + 1) : "";
              const repMeta = localVars.__repeatPaths?.[rootKey];
              if (repMeta && subPath) {
                setScope((prev) => {
                  const arr = getPath(prev, repMeta.listExpr);
                  if (!Array.isArray(arr)) return prev;
                  const foundIdx = arr.indexOf(repMeta.rawItem);
                  const tIdx = foundIdx >= 0 ? foundIdx : repMeta.index;
                  const nextArr = [...arr];
                  nextArr[tIdx] = setPath(nextArr[tIdx] || {}, subPath, rhs);
                  const next = setPath(prev, repMeta.listExpr, nextArr);
                  scopeRef.current = next;
                  return next;
                });
              } else {
                setScope((prev) => {
                  let next = setPath(prev, targetPath, rhs);
                  if (controllerName === "ReferencelistController" && targetPath === "SearchResult" && Array.isArray(rhs) && rhs.length === 0) {
                    next = { ...next, List: [], ResultList: [], selectedcount: 0 };
                  }
                  scopeRef.current = next;
                  return next;
                });
                if (controllerName === "ReferencelistController" && targetPath === "SearchResult" && Array.isArray(rhs) && rhs.length === 0) {
                  setSelectedRowKeys([]);
                  setSelectedGridRows([]);
                }
              }
            }
          }
          continue;
        }

        const fnMatch = stmt.match(/^([A-Za-z0-9_$.]+)\(([\s\S]*)\)$/);
        if (!fnMatch) continue;
        const fnName = fnMatch[1];
        const rawArgs = fnMatch[2].trim();
        const evalCtx = { ...scopeRef.current, ...localVars };
        const args = rawArgs
          ? rawArgs.split(",").map((a) => evalAngularExpr(a.trim(), evalCtx))
          : [];

        const shortFn = fnName.split(".").pop() || fnName;

        if (controllerName === "NumberConfigurationController" && shortFn === "SwitchPanel") {
          const nextSearch = !scopeRef.current.ShowSearch;
          if (nextSearch) {
            const coFlt = Number(scopeRef.current.SearchCondition?.companyid || 0);
            const locs =
              coFlt > 0
                ? await apiClient.quantoRef("FULL-LOCATION", { companyid: coFlt })
                : (scopeRef.current.AllLocations || []);
            let freshAutoRows: any[] = scopeRef.current.SearchResult || [];
            try {
              const rowsRes = await apiClient.quantoService("AutonumberService", "Search", scopeRef.current.SearchCondition || {});
              if (Array.isArray(rowsRes)) freshAutoRows = rowsRes;
            } catch {
              // keep previous rows
            }
            setScope((prev) => ({
              ...prev,
              ShowSearch: true,
              ShowNew: false,
              Location: Array.isArray(locs) ? locs : [],
              SearchResult: freshAutoRows,
              List: freshAutoRows,
            }));
          } else {
            const curAuto = scopeRef.current.AutoNumber || {};
            const coId = Number(curAuto.companyid || 0);
            const locId = Number(curAuto.locationid || 0);
            const locs = coId > 0 ? await apiClient.quantoRef("FULL-LOCATION", { companyid: coId }) : [];
            const floors = locId > 0 ? await apiClient.quantoRef("FLOOR", { locationid: locId }) : [];
            setScope((prev) => ({
              ...prev,
              ShowSearch: false,
              ShowNew: true,
              Location: Array.isArray(locs) ? locs : [],
              Floors: Array.isArray(floors) ? floors : [],
            }));
          }
          continue;
        }
        if (controllerName === "NumberConfigurationController" && shortFn === "NumberTypeChanged") {
          const curType = String(scopeRef.current.AutoNumber?.type || "");
          setScope((prev) => ({
            ...prev,
            AutoNumber: {
              ...(prev.AutoNumber || {}),
              floorid: curType === "voucher.voucherno" ? prev.AutoNumber?.floorid : (prev.AutoNumber?.floorid || 0),
            },
          }));
          continue;
        }
        if (controllerName === "NumberConfigurationController" && shortFn === "CompanyChanged") {
          const coId = Number(scopeRef.current.AutoNumber?.companyid || 0);
          const locs = coId > 0 ? await apiClient.quantoRef("FULL-LOCATION", { companyid: coId }) : [];
          const nextLocs = Array.isArray(locs) ? locs : [];
          setScope((prev) => ({
            ...prev,
            Location: nextLocs,
            Floors: [],
            AutoNumber: {
              ...(prev.AutoNumber || {}),
              locationid: 0,
              floorid: 0,
            },
          }));
          continue;
        }
        if (controllerName === "NumberConfigurationController" && shortFn === "LocationChanged") {
          const locId = Number(scopeRef.current.AutoNumber?.locationid || 0);
          const fls = locId > 0 ? await apiClient.quantoRef("FLOOR", { locationid: locId }) : [];
          const nextFloors = Array.isArray(fls) ? fls : [];
          setScope((prev) => ({
            ...prev,
            Floors: nextFloors,
            AutoNumber: {
              ...(prev.AutoNumber || {}),
              floorid: 0,
            },
          }));
          continue;
        }
        if (controllerName === "NumberConfigurationController" && shortFn === "SearchCompanyChanged") {
          const coId = Number(scopeRef.current.SearchCondition?.companyid || 0);
          const locs =
            coId > 0
              ? await apiClient.quantoRef("FULL-LOCATION", { companyid: coId })
              : (scopeRef.current.AllLocations || []);
          setScope((prev) => ({
            ...prev,
            Location: Array.isArray(locs) ? locs : [],
            SearchCondition: {
              ...(prev.SearchCondition || {}),
              locationid: 0,
            },
          }));
          continue;
        }
        if (fnName === "Navigation.SetMode") {
          const m = String(args[0] || "EDIT").toUpperCase() === "SEARCH" ? "SEARCH" : "EDIT";
          const wrapNav = (navObj: any) =>
            controllerName === "StoreTransactionController" ? { ...navObj, delete: false, print: false } : navObj;
          setScope((prev) => ({
            ...prev,
            ...(controllerName === "OpningBalanceController" ? {} : { ShowSearch: m === "SEARCH", ShowNew: m === "EDIT" }),
            ...(controllerName === "StoreTransactionController" && m === "EDIT" ? { SearchGridActive: false } : {}),
            Navigation: wrapNav(
              buildNavObject(m, (next) =>
                setScope((p2) => ({
                  ...p2,
                  ...(controllerName === "OpningBalanceController" ? {} : { ShowSearch: next === "SEARCH", ShowNew: next === "EDIT" }),
                  Navigation: wrapNav(buildNavObject(next, () => { })),
                }))
              )
            ),
          }));
          continue;
        }

        if (
          controllerName === "RetReportController" ||
          controllerName === "CouponSchemeController" ||
          controllerName === "CRMReportsController" ||
          controllerName === "AddOnsController"
        ) {
          const cur = scopeRef.current;
          const sc = cur.SearchCondition || {};

          if (shortFn === "SectionChanged" && controllerName === "AddOnsController") {
            const secId = Number(sc.sectionid || 0);
            const prods: any[] = Array.isArray(cur.ProductList) ? cur.ProductList : [];
            const rows = (secId ? prods.filter((p) => String(p.salescounterid || p.sectionid || 1) === String(secId)) : prods).map((r, i) => ({
              ...r,
              sno: i + 1,
              margin: "",
              mstock: "",
            }));
            setScope((prev) => ({ ...prev, margintargetdata: rows }));
            continue;
          }

          if (shortFn === "SaveTargetMarginConfig") {
            try {
              const customArr = (cur.margintargetdata || []).map((r: any) => ({
                productid: r.id,
                margin: r.margin || 0,
                mstock: r.mstock || 0,
              }));
              await apiClient.quantoService("AddondataService", "Save", {
                Item: {
                  customtype: "TARGETWITHMARGIN",
                  referenceid: sc.sectionid || 0,
                  isactive: true,
                  customArraydata: customArr,
                },
              });
              notify("Configuration Saved Successfully!", "success");
            } catch (err: any) {
              notify(err?.message || "Failed to save configuration", "error");
            }
            continue;
          }

          if (shortFn === "CancelBills" || shortFn === "CancelEstimateBills") {
            if (selectedGridRows.length === 0) {
              notify("Please select bills to cancel", "info");
              continue;
            }
            try {
              await apiClient.quantoService("BillService", shortFn === "CancelBills" ? "Cancellation" : "CancelEstimate", {
                item: { ids: selectedGridRows.map((r) => r.id), locationid: sc.locationid || 1 },
              });
              const idsSet = new Set(selectedGridRows.map((r) => r.id));
              setScope((prev) => ({
                ...prev,
                SalesResult: (prev.SalesResult || []).filter((r: any) => !idsSet.has(r.id)),
                EstimateBillResult: (prev.EstimateBillResult || []).filter((r: any) => !idsSet.has(r.id)),
              }));
              setSelectedGridRows([]);
              setSelectedRowKeys([]);
              notify(`Cancelled ${idsSet.size} bill(s)`, "success");
            } catch (err: any) {
              notify(err?.message || "Cancel failed", "error");
            }
            continue;
          }

          if (shortFn === "SaveReconcilation") {
            try {
              await apiClient.quantoService("BillsettlementmasterService", "Reconilation", {
                item: cur.SettlementReconcilationResult || [],
              });
              notify("Reconciliation saved successfully", "success");
            } catch (err: any) {
              notify(err?.message || "Reconciliation save failed", "error");
            }
            continue;
          }

          if (shortFn === "DeleteCustomerPayment") {
            if (selectedGridRows.length === 0) {
              notify("Please select record to delete", "info");
              continue;
            }
            try {
              for (const row of selectedGridRows) {
                await apiClient.quantoService("CustomerinvoiceService", "Delete", { id: row.id });
              }
              const idsSet = new Set(selectedGridRows.map((r) => r.id));
              setScope((prev) => ({
                ...prev,
                CustomerPaymentResult: (prev.CustomerPaymentResult || []).filter((r: any) => !idsSet.has(r.id)),
                CustomerCreditNoteResult: (prev.CustomerCreditNoteResult || []).filter((r: any) => !idsSet.has(r.id)),
              }));
              setSelectedGridRows([]);
              setSelectedRowKeys([]);
              notify("Deleted selected record(s)", "info");
            } catch (err: any) {
              notify(err?.message || "Delete failed", "error");
            }
            continue;
          }

          if (shortFn === "UpdateSalesman" || shortFn === "UpdateHSN" || shortFn === "SaveReturnBarcodes" || shortFn === "Send" || shortFn === "SendSMS") {
            if (shortFn === "SendSMS" && ngTemplates["SendSMS"]) {
              setActiveDialogId(Object.keys(ngTemplates).find((k) => k.toLowerCase().includes("sms")) || null);
              continue;
            }
            try {
              const svcMap: Record<string, [string, string]> = {
                UpdateSalesman: ["RetailReportService", "UpdateSalesman"],
                UpdateHSN: ["BillService", "UpdateHSN"],
                SaveReturnBarcodes: ["StoretransactionService", "StoreReturnBarcode"],
                Send: ["CustomerService", "Save"],
              };
              const [s, a] = svcMap[shortFn] || ["CustomerService", "Save"];
              await apiClient.quantoService(s, a, { item: sc, selected: selectedGridRows, data: cur });
              setActiveDialogId(null);
              notify("Updated successfully", "success");
            } catch (err: any) {
              notify(err?.message || "Action failed", "error");
            }
            continue;
          }

          if (shortFn === "downloadText" || shortFn === "SaveGST1AXLSX" || shortFn === "DownloadItemWiseSalesXslx" || shortFn === "DownloadXLSXHSN" || shortFn === "DownloadApprovalImagePDF" || shortFn === "exportExcel" || shortFn === "exportGridtoExcel" || shortFn === "Export" || shortFn === "ExportCSV" || shortFn === "exporttoExcel") {
            if (shortFn === "downloadText") {
              const txt = String(cur.TextDaySummary || "No text day summary generated yet.");
              const blob = new Blob([txt], { type: "text/plain;charset=utf-8" });
              const a = document.createElement("a");
              a.href = URL.createObjectURL(blob);
              a.download = "day-summary.txt";
              a.click();
              URL.revokeObjectURL(a.href);
              notify("Downloaded text day summary", "success");
              continue;
            }
            const activeRows = resolveReportGridRows(pathname, "gridContainer", cur);
            const activeCols = resolveReportGridColumns(pathname, "gridContainer", cur);
            const cols = activeCols.length > 0 ? activeCols.map((c) => c.field) : activeRows[0] ? Object.keys(activeRows[0]) : ["sno"];
            exportRowsToCsv(
              `${routeMeta?.state || "report"}.csv`,
              cols,
              activeRows.map((r, i) => cols.map((c) => (c === "sno" ? r.sno ?? i + 1 : r[c] ?? "")))
            );
            notify(`Exported ${activeRows.length} row(s)`, "success");
            continue;
          }

          if (shortFn.startsWith("Print") || shortFn.startsWith("print")) {
            window.print();
            continue;
          }

          const actionMeta = SREPORT_SEARCH_ACTIONS[shortFn];
          if (actionMeta) {
            setGridLoading(true);
            try {
              const effAction =
                shortFn === "SearchSales" && String(sc.mode) === "66"
                  ? "SearchDaySummary"
                  : shortFn === "SearchSales" && String(sc.mode) === "6"
                    ? "SearchUnsettledSales"
                    : shortFn === "SearchDaySales" && String(sc.mode) === "66"
                      ? "SearchDaySummaryAutoSettlement"
                      : actionMeta.action;
              const payload =
                shortFn === "SearchSalesVsPurchaseVsStock"
                  ? { item: cur.SearchConditionStkTrans || sc, securitytoken: "String content" }
                  : shortFn === "ReportTargetMargin"
                    ? { Item: { customtype: "TARGETWITHMARGIN", customArraydata: cur.margintargetdata || [], ...sc } }
                    : { item: sc, securitytoken: "String content" };

              const res: any = await apiClient.quantoService(actionMeta.service, effAction, payload);

              if (shortFn === "SearchTextDaySummary" || shortFn === "SearchTextAllTransaction") {
                const txt = typeof res === "string" ? res : res?.text || JSON.stringify(res, null, 2);
                setScope((prev) => ({ ...prev, TextDaySummary: txt }));
                notify("Day summary loaded", "success");
              } else if (shortFn === "SearchSummaryMobile" || (shortFn === "SearchSales" && String(sc.mode) === "9")) {
                setScope((prev) => ({
                  ...prev,
                  showlocationsummary: true,
                  LocationSummary: res?.Groups ? res : { Groups: Array.isArray(res) ? res : [] },
                }));
              } else if (shortFn === "SearchSalesSplitUp") {
                const summary = res?.summary || {};
                setScope((prev) => ({
                  ...prev,
                  SalesTaxResult: res?.taxList ? res : { taxList: [], taxbreakup: [] },
                  totalcash: Number(summary.totalcash || 0),
                  totalcard: Number(summary.totalcard || 0),
                  totalcredit: Number(summary.totalcredit || 0),
                  totalupi: Number(summary.totalupi || 0),
                  totalvoucher: Number(summary.totalvoucher || 0),
                  totaladjustment: Number(summary.totaladjustment || 0),
                  returnamount: Number(summary.returnamount || 0),
                  totalcount: Number(summary.totalcount || 0),
                }));
              } else if (shortFn === "SearchAdditionalDiscount") {
                const bw = Array.isArray(res?.lstbillwisediscount) ? res.lstbillwisediscount : Array.isArray(res) ? res : [];
                const sw = Array.isArray(res?.lstsettlementwisediscount) ? res.lstsettlementwisediscount : bw;
                setScope((prev) => ({
                  ...prev,
                  BillwiseDiscountList: bw,
                  SettlementwiseDiscountList: sw,
                  activeReportConfig: actionMeta.configName,
                }));
                notify(`Loaded ${(sc.billerwise ? bw : sw).length} record(s)`, "info");
              } else if (shortFn === "SearchDaySales" && String(sc.mode) === "66") {
                setScope((prev) => ({
                  ...prev,
                  DaySummary: res?.Items ? res : { Items: Array.isArray(res) ? res : [] },
                  activeReportConfig: "SalesConfig",
                }));
              } else if (shortFn === "SearchSales" && String(sc.mode) === "66") {
                setScope((prev) => ({
                  ...prev,
                  DaySummary: res?.Items ? res : { Items: Array.isArray(res) ? res : [] },
                  activeReportConfig: "SalesConfig",
                }));
              } else {
                const rows = Array.isArray(res)
                  ? res
                  : Array.isArray(res?.taxbreakup)
                    ? res
                    : Array.isArray(res?.Items)
                      ? res.Items
                      : [];
                const arrRows = Array.isArray(rows) ? rows : rows?.taxbreakup || [];
                const totalQty = Array.isArray(arrRows)
                  ? arrRows.reduce((s, r) => s + Number(r.qty ?? r.saleqty ?? r.salesqty ?? 0), 0)
                  : 0;
                const totalAmt = Array.isArray(arrRows)
                  ? arrRows.reduce((s, r) => s + Number(r.amount ?? r.price ?? r.receivable ?? 0), 0)
                  : 0;
                setScope((prev) => ({
                  ...prev,
                  showlocationsummary: false,
                  [actionMeta.resultKey]: Array.isArray(res) || res?.taxList ? res : rows,
                  SearchResult: Array.isArray(arrRows) ? arrRows : prev.SearchResult,
                  activeReportConfig: actionMeta.configName || prev.activeReportConfig,
                  totalqty: totalQty,
                  saleqty: totalQty,
                  saleamount: totalAmt,
                  amount: totalAmt,
                  billcount: Array.isArray(arrRows) ? arrRows.length : 0,
                }));
                if (Array.isArray(arrRows) && arrRows.length === 0) {
                  notify("No Results Found.", "info");
                } else {
                  notify(`Loaded ${Array.isArray(arrRows) ? arrRows.length : 1} record(s)`, "info");
                }
              }
            } catch (err: any) {
              notify(err?.message || "Report query failed", "error");
            } finally {
              setGridLoading(false);
            }
            continue;
          }
        }
        if (
          (shortFn === "SwitchPanel" || shortFn === "Cancel") &&
          controllerName !== "VoucherController" &&
          controllerName !== "ChequeBoxController" &&
          controllerName !== "OpningBalanceController" &&
          controllerName !== "CompanyController" &&
          !STORE_CONTROLLER_NAMES.has(controllerName)
        ) {
          if (controllerName === "LRPOGrnController" || controllerName === "BarcodeController") {
            setSelectedGridRows([]);
            setSelectedRowKeys([]);
          }
          setScope((prev) => {
            const nextSearch = shortFn === "Cancel" ? false : !prev.ShowSearch;
            const nextNew = shortFn === "Cancel" ? false : !prev.ShowNew;
            const m = nextSearch ? "SEARCH" : "EDIT";
            return {
              ...prev,
              ...(controllerName === "BarcodeController"
                ? { hasselected: false, SelectedRowCount: 0, currentitem: null }
                : {}),
              ShowSearch: nextSearch,
              ShowNew: nextNew,
              Navigation: buildNavObject(m, (nm) =>
                setScope((p2) => ({
                  ...p2,
                  ShowSearch: nm === "SEARCH",
                  ShowNew: nm === "EDIT",
                  Navigation: buildNavObject(nm, () => { }),
                }))
              ),
            };
          });
        } else if (shortFn === "NewInboxEntry") {
          const todayIso = new Date().toISOString().slice(0, 10);
          setScope((prev) => ({
            ...prev,
            InboxFormError: "",
            InboxEntry: {
              typeid: 1,
              statusid: 0,
              addedon: todayIso,
              lrdate: todayIso,
              receiveddate: todayIso,
              modeofdelivery: 1,
            },
          }));
          setActiveDialogId("InboxEntryModal");
        } else if (shortFn === "SaveInboxEntry") {
          const curScope = scopeRef.current;
          const rawEntry: Record<string, any> = { ...(curScope.InboxEntry || {}) };
          const hasType = rawEntry.typeid !== undefined && rawEntry.typeid !== null && rawEntry.typeid !== "";
          const hasStatus = rawEntry.statusid !== undefined && rawEntry.statusid !== null && rawEntry.statusid !== "";
          const entryNo = String(rawEntry.lrentryno || "").trim();
          const lrNo = String(rawEntry.lrentrydetail || "").trim();
          const hasSupplier =
            (rawEntry.supplierid !== undefined && rawEntry.supplierid !== null && rawEntry.supplierid !== "") ||
            Boolean(String(rawEntry.suppliername || "").trim());

          if (!hasType || !hasStatus || !String(rawEntry.addedon || "").trim() || (!entryNo && !lrNo) || !hasSupplier) {
            const msg = "Please fill all required fields: Type, Status, Date, Entry No / LR No, and Supplier.";
            setScope((prev) => ({ ...prev, InboxFormError: msg }));
            notify(msg, "error");
            continue;
          }

          const findName = (list: any[], idVal: any) =>
            list?.find((x) => String(x.id) === String(idVal))?.name || "";

          const payload: Record<string, any> = {
            ...rawEntry,
            typeid: Number(rawEntry.typeid),
            statusid: Number(rawEntry.statusid),
            lrentryno: entryNo,
            lrentrydetail: lrNo,
            supplierid: rawEntry.supplierid !== "" && rawEntry.supplierid !== undefined ? Number(rawEntry.supplierid) : undefined,
            suppliername: findName(curScope.Suppliers || [], rawEntry.supplierid) || rawEntry.suppliername || "",
            sourcesupplierid:
              rawEntry.sourcesupplierid !== "" && rawEntry.sourcesupplierid !== undefined
                ? Number(rawEntry.sourcesupplierid)
                : undefined,
            sourcesuppliername:
              findName(curScope.Suppliers || [], rawEntry.sourcesupplierid) || rawEntry.sourcesuppliername || "",
            cityid: rawEntry.cityid !== "" && rawEntry.cityid !== undefined ? Number(rawEntry.cityid) : undefined,
            suppliercity: findName(curScope.City || [], rawEntry.cityid) || rawEntry.suppliercity || "",
            agentid: rawEntry.agentid !== "" && rawEntry.agentid !== undefined ? Number(rawEntry.agentid) : undefined,
            agentname: findName(curScope.Agents || [], rawEntry.agentid) || rawEntry.agentname || "",
            transportid:
              rawEntry.transportid !== "" && rawEntry.transportid !== undefined ? Number(rawEntry.transportid) : undefined,
            transportname: findName(curScope.Transports || [], rawEntry.transportid) || rawEntry.transportname || "",
            modeofdelivery:
              rawEntry.modeofdelivery !== "" && rawEntry.modeofdelivery !== undefined
                ? Number(rawEntry.modeofdelivery)
                : 1,
            noofbundels: rawEntry.noofbundels !== "" && rawEntry.noofbundels !== undefined ? Number(rawEntry.noofbundels) : 0,
            noofpieces: rawEntry.noofpieces !== "" && rawEntry.noofpieces !== undefined ? Number(rawEntry.noofpieces) : 0,
            amount: rawEntry.amount !== "" && rawEntry.amount !== undefined ? Number(rawEntry.amount) : 0,
          };
          if (rawEntry.age !== "" && rawEntry.age !== undefined && rawEntry.age !== null) {
            payload.age = Number(rawEntry.age);
          }

          setGridLoading(true);
          try {
            await apiClient.quantoService("InboxService", "Save", { Item: payload });
            const rows = await apiClient.quantoService("InboxService", "Search", {
              Item: curScope.SearchRequest || {},
            });
            setScope((prev) => ({
              ...prev,
              InboxEntry: {},
              InboxFormError: "",
              SearchResult: Array.isArray(rows) ? rows : prev.SearchResult,
              List: Array.isArray(rows) ? rows : prev.List,
              ResultList: Array.isArray(rows) ? rows : prev.ResultList,
              LRInboxList: Array.isArray(rows) ? rows : prev.LRInboxList,
            }));
            setActiveDialogId(null);
            notify(rawEntry.id ? "Warehouse record updated" : "Warehouse record saved", "success");
          } catch (err: any) {
            const msg = err?.message || "Failed to save warehouse record";
            setScope((prev) => ({ ...prev, InboxFormError: msg }));
            notify(msg, "error");
          } finally {
            setGridLoading(false);
          }
        } else if (
          controllerName !== "DirectEntryController" &&
          controllerName !== "LRPOGrnController" &&
          controllerName !== "VoucherController" &&
          controllerName !== "ChequeBoxController" &&
          controllerName !== "OpningBalanceController" &&
          controllerName !== "CompanyController" &&
          !STORE_CONTROLLER_NAMES.has(controllerName) &&
          ["CreateNew", "Clear", "AddNew", "New"].includes(shortFn)
        ) {
          const todayIso = new Date().toISOString().slice(0, 10);
          const resetEntity =
            controllerName === "CourierController"
              ? {
                id: 0,
                entryno: "",
                type: 1,
                mode: 0,
                status: 100,
                receivedon: todayIso,
                senton: todayIso,
                poddate: todayIso,
                podlist: [],
                attachment: [],
              }
              : controllerName === "LREntryController"
                ? {
                  id: 0,
                  lrcompanyid: scopeRef.current.Company?.[0]?.id || 1,
                  modeofdelivery: 1,
                  lrdate: todayIso,
                  receiveddate: todayIso,
                  lrentrydate: todayIso,
                  invoicedate: todayIso,
                  noofbundels: "",
                  noofboxes: "",
                  noofpieces: "",
                  attachment: [],
                }
                : controllerName === "InvoiceController"
                  ? {
                    id: 0,
                    companyid: scopeRef.current.BuyingCompany?.[0]?.id || 1,
                    suppliercompanyid: scopeRef.current.SupplierCompany?.[0]?.id || 0,
                    entrydate: todayIso,
                    invoicedate: todayIso,
                    invoiceno: "",
                    noofpieces: 0,
                    noofbundle: 0,
                    baseamount: 0,
                    discount: 0,
                    plessvalue: 0,
                    plessdiscount: 0,
                    taxamount: 0,
                    grossamount: 0,
                    otheramount: 0,
                    totalamount: 0,
                    billvalue: 0,
                    expensepercentage: 0,
                    expenseperpiece: 0,
                    Lrinvoicetaxitems: [],
                  }
                  : controllerName === "LRInvoiceItemsController"
                    ? {
                      ...(scopeRef.current.InvoiceTemplate || {}),
                      id: 0,
                      companyid: scopeRef.current.BuyingCompany?.[0]?.id || 1,
                      suppliercompanyid: 0,
                      supplierid: 0,
                      suppliercompanyname: "",
                      suppliergstno: "",
                      invoiceno: "",
                      invoicedate: todayIso,
                      statusid: 1,
                      noofpieces: 0,
                      noofbundle: 0,
                      baseamount: 0,
                      otheramount: 0,
                      additionalamount: 0,
                      additionaltax: 0,
                      totalamount: 0,
                      Lrinvoicetaxitems: [],
                      Lrinvoiceitems: [],
                    }
                    : controllerName === "IssueLRController"
                      ? {
                        id: 0,
                        bookingofficeid: 0,
                        companyid: 0,
                        issueno: "",
                        collectingby: 0,
                        issuedate: todayIso,
                        fromlocationid: 0,
                        receivinglocationid: 0,
                        noofbundels: 0,
                        noofboxes: 0,
                        noofpieces: 0,
                        frieghtcharges: 0,
                        weight: 0,
                        lrissuelist: [],
                      }
                      : controllerName === "OutwardsController"
                        ? {
                          id: 0,
                          packedon: todayIso,
                          code: "",
                          companyid: scopeRef.current.CompanyList?.[0]?.id || 1,
                          tocompanyid: scopeRef.current.CompanyList?.[0]?.id || 1,
                          packedby: 0,
                          fromlocationid: scopeRef.current.WHLocation?.[0]?.id || 2,
                          tolocationid: scopeRef.current.RetailLocation?.[0]?.id || 1,
                          multiscan: false,
                          selectAllIn: false,
                          selectAllOut: false,
                          status: 0,
                          statusdisplay: "",
                          cansave: true,
                          candelete: false,
                          canreject: false,
                          items: [],
                        }
                        : controllerName === "SalesOfferReturnController"
                          ? {
                            id: 0,
                            entryno: "",
                            returndate: todayIso,
                            particulars: "",
                            amount: "",
                            status: "Returned",
                          }
                          : controllerName === "NumberConfigurationController"
                            ? createEmptyAutoNumberEntity()
                            : {};
          if (controllerName === "OutwardsController") {
            const curOw = scopeRef.current.OutWards || {};
            const curItems = curOw.items || [];
            if ((!curOw.id || Number(curOw.id) === 0) && curItems.length > 0 && !window.confirm("Discard unsaved Stock Outward items and start a new entry?")) {
              continue;
            }
            setOutwardSourceKeys([]);
            setOutwardSourceRows([]);
            setOutwardDestKeys([]);
            setOutwardDestRows([]);
          }
          if (controllerName === "LREntryController") {
            const wfReset = await resetTransportWorkflowState();
            if (wfReset) setWorkflowState(wfReset);
            clientRequestIdRef.current = makeClientRequestId("lrwf");
          }
          if (controllerName === "InvoiceController") {
            clientRequestIdRef.current = makeClientRequestId("invwf");
          }
          const entryTypesInv: any[] = scopeRef.current.EntryTypes || [];
          setScope((prev) => ({
            ...prev,
            [entityName]: resetEntity,
            ...(controllerName === "LRInvoiceItemsController"
              ? {
                ProductSearch: { ProductID: 0, SearchItemName: "", currentInvoiceID: "", CurrentSKUList: [] },
                ItemDetails: createEmptyInvItem(1),
                LastPrice: { basebuyingprice: "", sellingprice: "", marginpercentage: "", createdon: "" },
                Total: computeInvTotals([], resetEntity, prev.AllProductList || prev.ProductList || []),
                showtax: false,
              }
              : {}),
            ...(controllerName === "LREntryController"
              ? {
                Slide: { title: "", image: "", filename: "", pendingFiles: [], editingIndex: -1 },
                SlideFormError: "",
                ErrorMessage: "",
                LastLRInfo: null,
                LastEntryNo: "",
                LastEntryBundles: "",
              }
              : {}),
            ...(controllerName === "InvoiceController"
              ? {
                TaxItemError: "",
                ErrorMessage: "",
                InvoiceTax: createEmptyInvoiceTax(entryTypesInv),
                Invoice: {
                  ...(prev.Invoice || {}),
                  id: 0,
                  Items: [],
                  editlrexpense: false,
                  modeofdelivery: 2,
                  status: 202,
                },
                taxValue: "",
                billValue: "",
                discountpercentage: "",
                discountvalue: "",
              }
              : {}),
            ...(controllerName === "IssueLRController"
              ? {
                LrSearchCondition: { lrno: "", lrentryno: "" },
              }
              : {}),
            ...(controllerName === "OutwardsController"
              ? {
                SearchResults: [],
                SearchCondition: {
                  supplierid: 0,
                  addedfrom: "",
                  addedto: "",
                  searchtype: 4,
                  retaillocationid: prev.RetailLocation?.[0]?.id || 1,
                  productid: 0,
                  brandid: 0,
                  designcode: "",
                  lrentryno: "",
                  date: todayIso,
                  directbarcode: "",
                },
              }
              : {}),
            ...(controllerName === "NumberConfigurationController"
              ? { Location: [], Floors: [], ErrorMessage: "" }
              : {}),
            ShowSearch: false,
            ShowNew: true,
            Navigation: buildNavObject("EDIT", (nm) =>
              setScope((p2) => ({ ...p2, ShowSearch: nm === "SEARCH", ShowNew: nm === "EDIT" }))
            ),
          }));
          markCleanOnNextRenderRef.current = true;
          setSelectedGridRows([]);
          setSelectedRowKeys([]);
          if (controllerName === "SalesOfferReturnController") {
            setActiveDialogId("SalesReturnEntryDialog");
            notify("Enter POS Sales Return details.", "info");
            continue;
          }
          notify("Ready for new entry", "info");
        } else if (controllerName === "InvoiceController" && shortFn === "typeChanged") {
          const cur = scopeRef.current;
          const entryTypes: any[] = cur.EntryTypes || [];
          const picked = entryTypes.find((t) => String(t.id) === String(cur.InvoiceTax?.type)) || entryTypes[1] || {};
          const existingRows: any[] = cur.InvoiceItem?.Lrinvoicetaxitems || [];
          let nextAmountOn: any = cur.InvoiceTax?.amounton ?? "";
          if (existingRows.length > 0 && Number(picked.id) >= 1 && Number(picked.id) <= 3) {
            const netSum = existingRows.reduce((acc, r) => acc + Number(r.netamount || 0), 0);
            nextAmountOn = round2(netSum);
          } else if (existingRows.length > 0 && Number(picked.id) === 9) {
            const netSum = existingRows.reduce((acc, r) => acc + Number(r.netamount || 0), 0);
            nextAmountOn = round2(netSum - Math.round(netSum));
          }
          const updatedTax = computeInvoiceTaxRow(
            { ...(cur.InvoiceTax || {}), typeinfo: picked, amounton: nextAmountOn },
            "type",
            Boolean(cur.InvoiceItem?.isinclusivetax),
            cur.purchaseTax || []
          );
          setScope((prev) => ({ ...prev, InvoiceTax: updatedTax, TaxItemError: "" }));
        } else if (controllerName === "InvoiceController" && shortFn === "taxChanged") {
          const cur = scopeRef.current;
          const updatedTax = computeInvoiceTaxRow(
            cur.InvoiceTax || {},
            "taxid",
            Boolean(cur.InvoiceItem?.isinclusivetax),
            cur.purchaseTax || []
          );
          setScope((prev) => ({ ...prev, InvoiceTax: updatedTax, TaxItemError: "" }));
        } else if (controllerName === "InvoiceController" && shortFn === "Compute") {
          const field = String(args[0] || "amounton");
          const cur = scopeRef.current;
          if (["taxChanged", "directamount", "directdiscount"].includes(field)) {
            const ptList: any[] = cur.purchaseTax || [];
            const taxObj = ptList.find((t) => String(t.code ?? t.id) === String(cur.taxid));
            const pct = Number(taxObj?.percentage || 0);
            const tVal = Number(cur.taxValue || 0);
            const dPct = Number(cur.discountpercentage || 0);
            const taxable = pct > 0 ? round2((tVal * 100) / pct) : 0;
            const dVal = round2((taxable * dPct) / 100);
            const bVal = round2(taxable + dVal + tVal);
            setScope((prev) => ({
              ...prev,
              billValue: tVal > 0 ? bVal : "",
              discountvalue: dVal || "",
            }));
          } else {
            const updatedTax = computeInvoiceTaxRow(
              cur.InvoiceTax || {},
              field,
              Boolean(cur.InvoiceItem?.isinclusivetax),
              cur.purchaseTax || []
            );
            setScope((prev) => ({ ...prev, InvoiceTax: updatedTax, TaxItemError: "" }));
          }
        } else if (controllerName === "InvoiceController" && shortFn === "AddTaxItem") {
          const cur = scopeRef.current;
          const rawTax = cur.InvoiceTax || {};
          const entryTypes: any[] = cur.EntryTypes || [];
          const typeInfo =
            rawTax.typeinfo && rawTax.typeinfo.id !== undefined
              ? rawTax.typeinfo
              : entryTypes.find((t) => String(t.id) === String(rawTax.type));

          if (rawTax.type === undefined || rawTax.type === null || rawTax.type === "" || Number(rawTax.type) === -1 || !typeInfo) {
            const msg = "Please select type of entry (e.g. Amount, Tax, Discount, Freight).";
            setScope((prev) => ({ ...prev, TaxItemError: msg }));
            notify(msg, "error");
            continue;
          }
          if (Number(rawTax.type) === 0 && (rawTax.taxid === undefined || rawTax.taxid === null || rawTax.taxid === "" || rawTax.taxid === "0")) {
            const msg = "Please select the tax.";
            setScope((prev) => ({ ...prev, TaxItemError: msg }));
            notify(msg, "error");
            continue;
          }
          const amtVal = Number(rawTax.amounton || 0);
          const taxVal = Number(rawTax.taxamount || 0);
          const discVal = Number(rawTax.discount || 0);
          const discPctVal = Number(rawTax.discountpercentage || 0);
          if (amtVal < 0 || taxVal < 0 || discVal < 0 || discPctVal < 0 || discPctVal > 100) {
            const msg = "Amounts and percentages must be non-negative (Discount % <= 100).";
            setScope((prev) => ({ ...prev, TaxItemError: msg }));
            notify(msg, "error");
            continue;
          }
          if (amtVal <= 0 && taxVal <= 0 && discVal <= 0) {
            const msg = "Please enter a valid Amount On greater than 0.";
            setScope((prev) => ({ ...prev, TaxItemError: msg }));
            notify(msg, "error");
            continue;
          }

          const finalRow = computeInvoiceTaxRow(
            { ...rawTax, typeinfo: typeInfo, amounton: amtVal },
            "add",
            Boolean(cur.InvoiceItem?.isinclusivetax),
            cur.purchaseTax || []
          );
          finalRow.percentage = typeof finalRow.percentage === "number" ? finalRow.percentage : 0;
          const editIdx = typeof rawTax.editingIndex === "number" ? rawTax.editingIndex : -1;

          setScope((prev) => {
            const invItem = { ...(prev.InvoiceItem || {}) };
            const rows: any[] = Array.isArray(invItem.Lrinvoicetaxitems) ? [...invItem.Lrinvoicetaxitems] : [];
            if (editIdx >= 0 && editIdx < rows.length) {
              rows[editIdx] = { ...finalRow, id: rows[editIdx].id || Date.now() };
            } else {
              rows.push({ ...finalRow, id: Date.now() });
            }
            const nextInvItem = recalculateInvoiceItemTotals({ ...invItem, Lrinvoicetaxitems: rows });
            return {
              ...prev,
              InvoiceItem: nextInvItem,
              TaxItemError: "",
              InvoiceTax: createEmptyInvoiceTax(entryTypes),
            };
          });
          notify(editIdx >= 0 ? "Invoice item updated" : "Invoice item added", "success");
        } else if (controllerName === "InvoiceController" && shortFn === "CancelEditTaxItem") {
          const entryTypes: any[] = scopeRef.current.EntryTypes || [];
          setScope((prev) => ({
            ...prev,
            TaxItemError: "",
            InvoiceTax: createEmptyInvoiceTax(entryTypes),
          }));
        } else if (controllerName === "InvoiceController" && shortFn === "ManageInvoiceTypeItem") {
          const subAct = String(args[0] || "").toLowerCase();
          const target = args[1];
          if (subAct === "edittax" && target) {
            const cur = scopeRef.current;
            const list: any[] = cur.InvoiceItem?.Lrinvoicetaxitems || [];
            const idx = list.indexOf(target);
            const entryTypes: any[] = cur.EntryTypes || [];
            const typeInfo = entryTypes.find((t) => String(t.id) === String(target.type)) || target.typeinfo || {};
            setScope((prev) => ({
              ...prev,
              TaxItemError: "",
              InvoiceTax: {
                ...target,
                typeinfo: typeInfo,
                editingIndex: idx,
              },
            }));
          } else if (subAct === "deletetax" && target) {
            setScope((prev) => {
              const invItem = { ...(prev.InvoiceItem || {}) };
              const nextRows = (invItem.Lrinvoicetaxitems || []).filter((it: any) => it !== target);
              const nextInvItem = recalculateInvoiceItemTotals({ ...invItem, Lrinvoicetaxitems: nextRows });
              return { ...prev, InvoiceItem: nextInvItem };
            });
            notify("Invoice item deleted", "info");
          } else if (subAct === "editinvoice" && target) {
            setScope((prev) => ({
              ...prev,
              InvoiceItem: {
                ...target,
                entrydate: toInputDate(target.entrydate),
                invoicedate: toInputDate(target.invoicedate),
              },
            }));
          } else if (subAct === "deleteinvoice" && target) {
            setScope((prev) => ({
              ...prev,
              Invoice: {
                ...(prev.Invoice || {}),
                Items: (prev.Invoice?.Items || []).filter((it: any) => it !== target),
              },
            }));
            notify("Invoice removed from history list", "info");
          }
        } else if (controllerName === "InvoiceController" && shortFn === "AddDirect") {
          const cur = scopeRef.current;
          const ptList: any[] = cur.purchaseTax || [];
          const tId = cur.taxid;
          const tObj = ptList.find((t) => String(t.code ?? t.id) === String(tId)) || ptList[0] || {};
          const pct = Number(tObj.percentage || 0);
          const taxAmt = Number(cur.taxValue || 0);
          const discPct = Number(cur.discountpercentage || 0);
          if (taxAmt <= 0 || pct <= 0) {
            notify("Enter a valid Tax and Tax Value > 0 for Inverse Calculation.", "error");
            continue;
          }
          const taxable = round2((taxAmt * 100) / pct);
          const discAmt = discPct > 0 ? round2((taxable * discPct) / Math.max(1, 100 - discPct)) : 0;
          const amountOn = round2(taxable + discAmt);
          const netAmt = round2(taxable + taxAmt);
          const entryTypes: any[] = cur.EntryTypes || [];
          const amtType = entryTypes.find((t) => t.id === 0) || entryTypes[1] || { id: 0, tax: true };
          const newRow = {
            id: Date.now(),
            type: 0,
            typeinfo: amtType,
            amounton: amountOn,
            discountpercentage: discPct,
            discount: discAmt,
            taxid: tObj.code ?? tObj.id ?? 1,
            percentage: pct,
            taxamount: round2(taxAmt),
            netamount: netAmt,
          };
          setScope((prev) => {
            const invItem = { ...(prev.InvoiceItem || {}) };
            const rows = [...(invItem.Lrinvoicetaxitems || []), newRow];
            return {
              ...prev,
              InvoiceItem: recalculateInvoiceItemTotals({ ...invItem, Lrinvoicetaxitems: rows }),
              taxValue: "",
              billValue: "",
              discountpercentage: "",
              discountvalue: "",
            };
          });
          notify("Added inverse-calculated invoice item", "success");
        } else if (controllerName === "InvoiceController" && shortFn === "AddInvoice") {
          const cur = scopeRef.current;
          const item = cur.InvoiceItem || {};
          if (!item.companyid) {
            notify("Please select buying company name", "error");
            continue;
          }
          if (!item.suppliercompanyid) {
            notify("Please select supplier company", "error");
            continue;
          }
          if (!String(item.invoiceno || "").trim()) {
            notify("Please enter Invoice No", "error");
            continue;
          }
          if (!String(item.invoicedate || "").trim()) {
            notify("Please select Invoice Date", "error");
            continue;
          }
          if (!String(item.entrydate || "").trim()) {
            notify("Please select Entry Date", "error");
            continue;
          }
          if (String(item.entrydate) < String(item.invoicedate)) {
            notify("Entry Date should be greater than or equal to Invoice date", "error");
            continue;
          }
          if (Number(item.totalamount || 0) <= 0 && Number(item.baseamount || 0) <= 0) {
            notify("Please add at least one invoice item (Bill Value > 0).", "error");
            continue;
          }
          if (cur.companygst && cur.suppliergst) {
            const shouldInterstate = cur.suppliergst.slice(0, 2) !== cur.companygst.slice(0, 2);
            if (Boolean(item.isinterstatesale) !== shouldInterstate) {
              notify(
                shouldInterstate
                  ? "Supplier from other state, please mark as Interstate"
                  : "Supplier from local state, please uncheck Interstate",
                "error"
              );
              continue;
            }
          }
          const todayIso = new Date().toISOString().slice(0, 10);
          setScope((prev) => {
            const history: any[] = Array.isArray(prev.Invoice?.Items) ? [...prev.Invoice.Items] : [];
            const idx = item.id ? history.findIndex((x) => x.id === item.id) : -1;
            const snapshot = { ...item, id: item.id || Date.now() };
            if (idx >= 0) history[idx] = snapshot;
            else history.push(snapshot);
            return {
              ...prev,
              Invoice: { ...(prev.Invoice || {}), Items: history },
              InvoiceItem: {
                id: 0,
                companyid: item.companyid,
                suppliercompanyid: item.suppliercompanyid,
                entrydate: item.entrydate || todayIso,
                invoicedate: item.invoicedate || todayIso,
                invoiceno: "",
                noofpieces: 0,
                noofbundle: 0,
                baseamount: 0,
                discount: 0,
                plessvalue: 0,
                plessdiscount: 0,
                taxamount: 0,
                grossamount: 0,
                otheramount: 0,
                totalamount: 0,
                billvalue: 0,
                expensepercentage: 0,
                expenseperpiece: 0,
                Lrinvoicetaxitems: [],
              },
            };
          });
          notify(`Invoice ${item.invoiceno} added to list`, "success");
        } else if (controllerName === "InvoiceController" && ["CalculatePless", "CalculateTotal", "ComputeTDS"].includes(shortFn)) {
          setScope((prev) => {
            const nextInv = recalculateInvoiceItemTotals({ ...(prev.InvoiceItem || {}) });
            if (nextInv.hastds) {
              const tdsPct = Number(nextInv.tdspercentage || 1);
              nextInv.tdspercentage = tdsPct;
              nextInv.tdsamount = round2((Number(nextInv.baseamount || 0) * tdsPct) / 100);
            } else {
              nextInv.tdsamount = 0;
            }
            return { ...prev, InvoiceItem: nextInv };
          });
        } else if (controllerName === "InvoiceController" && shortFn === "LRExpenseChanged") {
          const subAct = String(args[0] || "");
          if (subAct === "Save") {
            const cur = scopeRef.current;
            const newExp = Number(cur.Invoice?.lrnewexpense || 0);
            try {
              await apiClient.quantoService("LrentryService", "UpdateLRExpense", {
                Item: { id: cur.Invoice?.lrid || 0, lrexpense: newExp },
              });
            } catch {
              // Ignore if no linked LR ID
            }
            setScope((prev) => {
              const inv = { ...(prev.Invoice || {}), lrexpense: newExp, editlrexpense: false };
              const item = { ...(prev.InvoiceItem || {}) };
              const tot = Number(item.totalamount || 0);
              const expPct = tot > 0 && newExp > 0 ? round2((newExp / tot) * 100) : item.expensepercentage || 0;
              const pcs = Number(item.noofpieces || 0);
              const expPiece = pcs > 0 && newExp > 0 ? round2(newExp / pcs) : item.expenseperpiece || 0;
              return {
                ...prev,
                Invoice: inv,
                InvoiceItem: { ...item, expensepercentage: expPct, expenseperpiece: expPiece },
              };
            });
            notify("LR Expense updated", "success");
          } else {
            setScope((prev) => {
              const inv = { ...(prev.Invoice || {}) };
              if (subAct === "Show") {
                inv.lrnewexpense = inv.lrexpense || 0;
                inv.editlrexpense = true;
              } else {
                inv.editlrexpense = false;
              }
              return { ...prev, Invoice: inv };
            });
          }
        } else if (controllerName === "InvoiceController" && (shortFn === "CompanyChanged" || shortFn === "SupplierCompChanged")) {
          const cur = scopeRef.current;
          const comp = (cur.BuyingCompany || []).find((c: any) => String(c.id) === String(cur.InvoiceItem?.companyid));
          const sup = (cur.SupplierCompany || []).find((s: any) => String(s.id) === String(cur.InvoiceItem?.suppliercompanyid));
          const compGst = comp?.gstno || cur.companygst || "";
          const supGst = sup?.gstno || sup?.gst || "";
          const isInterstate = Boolean(compGst && supGst && compGst.slice(0, 2) !== supGst.slice(0, 2));
          let nextPOList = cur.POList || [];
          if (shortFn === "SupplierCompChanged" && sup?.id) {
            try {
              const poRows = await apiClient.quantoService("PurchaseorderService", "SearchMyPendingPO", {
                Item: { supplierid: sup.supplierid || sup.id, statusid: 1 },
              });
              if (Array.isArray(poRows)) {
                nextPOList = poRows.map((p: any) => ({ id: p.id, name: p.pono || p.name }));
              }
            } catch {
              // Keep existing POList
            }
          }
          setScope((prev) => ({
            ...prev,
            POList: nextPOList,
            companygst: compGst,
            suppliergst: supGst,
            InvoiceItem: {
              ...(prev.InvoiceItem || {}),
              ...(shortFn === "SupplierCompChanged" && sup
                ? { isinterstate: isInterstate, isinterstatesale: isInterstate }
                : {}),
            },
          }));
        } else if (controllerName === "InvoiceController" && shortFn === "SetPONo") {
          const cur = scopeRef.current;
          const po = (cur.POList || []).find((p: any) => String(p.id) === String(cur.InvoiceItem?.purchaseorderid));
          if (po) {
            setScope((prev) => ({
              ...prev,
              InvoiceItem: { ...(prev.InvoiceItem || {}), pono: po.name },
            }));
          }
        } else if (controllerName === "InvoiceController" && shortFn === "ImportInvoice") {
          setScope((prev) => ({
            ...prev,
            HasInvoice: false,
            invoiceno: "",
            oldinvoiceno: "",
            oldinvoicedate: "",
            ProductList: [],
            Invoice: { ...(prev.Invoice || {}), invoiceno: "", invoicedate: new Date().toISOString().slice(0, 10), entrydate: new Date().toISOString().slice(0, 10) },
          }));
          setActiveDialogId("CloneInvoice");
        } else if (controllerName === "InvoiceController" && shortFn === "SearchInvoice") {
          const cur = scopeRef.current;
          const qInvNo = String(cur.invoiceno || "").trim();
          if (!qInvNo) {
            notify("Please enter Invoice No to search for cloning.", "error");
            continue;
          }
          try {
            const found = await apiClient.quantoService("LrinvoiceService", "Search", {
              Item: { invoiceno: qInvNo, showitems: true },
            });
            const rec = Array.isArray(found) ? found[0] : found;
            if (!rec) {
              notify(`No invoice found matching "${qInvNo}"`, "error");
              continue;
            }
            const todayIso = new Date().toISOString().slice(0, 10);
            const rawItems: any[] = Array.isArray(rec.Lrinvoiceitems) ? rec.Lrinvoiceitems : [];
            setScope((prev) => ({
              ...prev,
              HasInvoice: true,
              oldinvoicedate: toInputDate(rec.invoicedate),
              oldinvoiceno: rec.invoiceno || qInvNo,
              ProductList: rawItems,
              Invoice: {
                ...(prev.Invoice || {}),
                ...rec,
                id: 0,
                lrid: 0,
                invoiceno: "",
                invoicedate: todayIso,
                entrydate: todayIso,
              },
            }));
            notify(`Loaded invoice ${rec.invoiceno} for cloning`, "success");
          } catch (err: any) {
            notify(err?.message || "Clone search failed", "error");
          }
        } else if (controllerName === "InvoiceController" && shortFn === "Clone") {
          const cur = scopeRef.current;
          const cloneInv = cur.Invoice || {};
          const newInvNo = String(cloneInv.invoiceno || "").trim();
          if (!newInvNo || newInvNo === String(cur.oldinvoiceno || "").trim()) {
            notify("Please enter a new Invoice No different from the original.", "error");
            continue;
          }
          try {
            const clonedPayload = {
              ...cloneInv,
              id: 0,
              invoiceentryno: "",
              invoiceno: newInvNo,
              is_clone: true,
            };
            const res: any = await apiClient.quantoService("LrinvoiceService", "Save", { Item: clonedPayload });
            const saved = res?.Item || clonedPayload;
            const freshRows = await apiClient.quantoService("LrinvoiceService", "Search", {});
            setScope((prev) => ({
              ...prev,
              InvoiceItem: {
                ...saved,
                entrydate: toInputDate(saved.entrydate),
                invoicedate: toInputDate(saved.invoicedate),
                Lrinvoicetaxitems: Array.isArray(saved.Lrinvoicetaxitems) ? saved.Lrinvoicetaxitems : [],
              },
              SearchResult: Array.isArray(freshRows) ? freshRows : prev.SearchResult,
              List: Array.isArray(freshRows) ? freshRows : prev.List,
            }));
            setActiveDialogId(null);
            notify(`Cloned invoice saved as ${newInvNo}`, "success");
          } catch (err: any) {
            notify(err?.message || "Clone failed", "error");
          }
        } else if (controllerName === "InvoiceController" && (shortFn === "ChangeSettled" || shortFn === "ChangeStatus")) {
          const ids = selectedGridRows.map((r) => r.id).filter(Boolean);
          if (ids.length === 0) {
            notify("Select one or more invoice rows first.", "info");
            continue;
          }
          const flag = Boolean(args[0]);
          const act = shortFn === "ChangeSettled" ? "ChangeSettled" : "ChangeStatus";
          try {
            await apiClient.quantoService("LrinvoiceService", act, {
              Item: act === "ChangeSettled" ? { changetosettled: flag, ids } : { hasapprove: flag, ids },
            });
            const fresh = await apiClient.quantoService("LrinvoiceService", "Search", scopeRef.current.SearchCondition || {});
            const nextRows = Array.isArray(fresh) ? fresh : [];
            setScope((prev) => ({ ...prev, SearchResult: nextRows, List: nextRows, selectedcount: 0 }));
            setSelectedGridRows([]);
            setSelectedRowKeys([]);
            notify(`Updated ${ids.length} invoice(s)`, "success");
          } catch (err: any) {
            notify(err?.message || "Status update failed", "error");
          }
        } else if (controllerName === "InvoiceController" && ["SwitchPanel", "validatetype", "validatediscountpercent", "validatetax", "calculator"].includes(shortFn)) {
          // Handled inline cleanly without noisy toasts
        } else if (controllerName === "LRInvoiceItemsController" && shortFn === "ClearAttrField") {
          const fld = String(args[0] || "");
          setScope((prev) => {
            if (fld === "productid") {
              const baseItem = createEmptyInvItem(prev.ItemDetails?.sno || 1);
              return {
                ...prev,
                ProductSearch: { ...(prev.ProductSearch || {}), ProductID: 0 },
                ItemDetails: baseItem,
                LastPrice: { basebuyingprice: "", sellingprice: "", marginpercentage: "", createdon: "" },
              };
            }
            const nextDet = { ...(prev.ItemDetails || {}), Details: { ...(prev.ItemDetails?.Details || {}) } };
            if (fld === "hsncode") nextDet.hsncode = "";
            else if (fld === "ptaxid") {
              nextDet.ptaxid = 0;
              nextDet.taxid = 0;
              const recalc = recomputeInvItem(nextDet, prev.Invoice || {}, prev.PurchaseTax || [], "tax");
              return { ...prev, ItemDetails: recalc };
            } else if (fld in nextDet.Details) {
              nextDet.Details[fld] = 0;
            }
            return { ...prev, ItemDetails: nextDet };
          });
        } else if (controllerName === "LRInvoiceItemsController" && shortFn === "productChange") {
          const cur = scopeRef.current;
          const pid = Number(cur.ProductSearch?.ProductID || 0);
          const allProds: any[] = cur.AllProductList || cur.ProductList || [];
          const prod = allProds.find((p) => Number(p.id) === pid);
          if (prod) {
            const nextDet = recomputeInvItem(
              {
                ...(cur.ItemDetails || createEmptyInvItem(1)),
                productid: prod.id,
                hsncode: prod.hsncode || prod.hsn || "",
                ptaxid: prod.purchasetaxid || 1,
                taxid: prod.salestaxid || prod.purchasetaxid || 1,
                pricingmode: prod.pricingmode || 0,
                marginpercentage:
                  cur.ItemDetails?.marginpercentage !== "" && cur.ItemDetails?.marginpercentage !== undefined
                    ? cur.ItemDetails.marginpercentage
                    : prod.margin ?? 25,
                Details: {
                  ...(cur.ItemDetails?.Details || {}),
                  productid: prod.id,
                  productname: prod.name,
                  printingname: prod.printingname || prod.name,
                  sizeid: cur.ItemDetails?.Details?.sizeid || (prod.sellingmode === 3 ? -3 : -2),
                },
              },
              cur.Invoice || {},
              cur.PurchaseTax || [],
              "tax"
            );
            setScope((prev) => ({
              ...prev,
              CurrentProduct: prod,
              Mandatory: {
                ...(prev.Mandatory || {}),
                attributefilter: Boolean(prod.attributefilter),
                producttype: prod.producttype ?? 0,
                attributes: { ...(prev.Mandatory?.attributes || {}), ...(prod.attributes || {}) },
              },
              ItemDetails: nextDet,
            }));
            try {
              const priceRes: any = await apiClient.quantoService("PricecontrolService", "Search", { Item: { productid: pid } });
              setScope((prev) => ({
                ...prev,
                LastPrice: priceRes?.lastprice || { basebuyingprice: "", sellingprice: "", marginpercentage: "", createdon: "" },
                PopupList: Array.isArray(priceRes?.items) ? priceRes.items : [],
              }));
            } catch {
              // ignore offline
            }
          }
        } else if (
          controllerName === "LRInvoiceItemsController" &&
          [
            "taxChange",
            "CostChanged",
            "purchasediscountpercentagechanged",
            "purchasediscountchanged",
            "marginChanged",
            "sellingpriceChange",
            "mrpChange",
            "salediscountChanged",
            "finalpricechanged",
            "RoundingFinalPrice",
          ].includes(shortFn)
        ) {
          const modeMap: Record<string, any> = {
            taxChange: "tax",
            CostChanged: "cost",
            purchasediscountpercentagechanged: "pdPercent",
            purchasediscountchanged: "pdValue",
            marginChanged: "margin",
            sellingpriceChange: "sale",
            mrpChange: "mrp",
            salediscountChanged: "salediscount",
            RoundingFinalPrice: "salediscount",
            finalpricechanged: "final",
          };
          const mode = modeMap[shortFn] || "cost";
          setScope((prev) => ({
            ...prev,
            ItemDetails: recomputeInvItem(prev.ItemDetails || {}, prev.Invoice || {}, prev.PurchaseTax || [], mode),
          }));
        } else if (controllerName === "ProductController" && shortFn === "ShowImportDialog") {
          setScope((prev) => ({
            ...prev,
            ImportRows: [],
            ImportErrorRows: [],
            ImportError: "",
            ImportInfo: "Select an Excel (.xlsx) or CSV (.csv) file containing Product columns (Code, Name, Product Type, Sales Tax, Purchase Tax, Group, HSN, Brand).",
            Importing: false,
            SelectAll: false,
            SelectedCount: () => {
              const rows = Array.isArray(scopeRef.current?.ImportRows) ? scopeRef.current.ImportRows : [];
              return rows.filter((r: any) => Boolean(r._selected)).length;
            },
          }));
          setActiveDialogId("ImportProducts");
          continue;
        } else if (controllerName === "ProductController" && shortFn === "OnFileSelected") {
          const fileObj: File | undefined = localVars.__file;
          if (!fileObj) continue;
          const lower = fileObj.name.toLowerCase();
          if (!lower.endsWith(".xlsx") && !lower.endsWith(".xls") && !lower.endsWith(".csv")) {
            setScope((prev) => ({
              ...prev,
              ImportRows: [],
              ImportErrorRows: [],
              ImportError: "Unsupported file format. Please choose a .xlsx or .csv file.",
              ImportInfo: "",
            }));
            continue;
          }
          setScope((prev) => ({
            ...prev,
            ImportError: "",
            ImportErrorRows: [],
            ImportInfo: `Reading ${fileObj.name}...`,
            ImportRows: [],
          }));
          try {
            const b64 = await new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => resolve(String(reader.result || ""));
              reader.onerror = () => reject(new Error("Failed to read file."));
              reader.readAsDataURL(fileObj);
            });
            const resp = await fetch("/api/products/import/parse", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ filename: fileObj.name, content_base64: b64 }),
            });
            const data = await resp.json();
            if (!resp.ok) {
              setScope((prev) => ({
                ...prev,
                ImportRows: [],
                ImportError: data?.detail || "Failed to parse file.",
                ImportInfo: "",
              }));
              continue;
            }
            const parsedRows: any[] = Array.isArray(data?.rows) ? data.rows : [];
            const errRows = parsedRows.filter((r) => r._status === "error");
            setScope((prev) => ({
              ...prev,
              ImportRows: parsedRows,
              ImportErrorRows: errRows,
              SelectAll: parsedRows.length > 0 && parsedRows.every((r) => r._selected),
              ImportError: data.invalidRows > 0 ? `${data.invalidRows} row(s) have validation issues and were unchecked.` : "",
              ImportInfo: `Loaded ${data.totalRows} row(s) from ${fileObj.name} (header row ${data.headerRow}). Valid: ${data.validRows}.`,
            }));
          } catch (err: any) {
            setScope((prev) => ({
              ...prev,
              ImportRows: [],
              ImportError: err?.message || "Upload failed.",
              ImportInfo: "",
            }));
          }
          continue;
        } else if (controllerName === "ProductController" && shortFn === "ToggleSelectAll") {
          const checked = Boolean(scopeRef.current?.SelectAll);
          const curRows: any[] = Array.isArray(scopeRef.current?.ImportRows) ? scopeRef.current.ImportRows : [];
          const eligibleCount = curRows.filter((r) => !r._message && r._status !== "ok").length;
          if (checked && eligibleCount === 0 && curRows.length > 0) {
            notify(`0 eligible rows to select (${curRows.length} rows already saved or have validation errors).`, "info");
          }
          const nextRows = curRows.map((r: any) => ({
            ...r,
            _selected: checked ? (!r._message && r._status !== "ok") : false,
          }));
          const nextSelectAll = checked && eligibleCount > 0;
          scopeRef.current = { ...scopeRef.current, ImportRows: nextRows, SelectAll: nextSelectAll };
          setScope((prev) => ({
            ...prev,
            ImportRows: nextRows,
            SelectAll: nextSelectAll,
          }));
          continue;
        } else if (controllerName === "ProductController" && shortFn === "ExportImportErrors") {
          const errs = Array.isArray(scopeRef.current?.ImportErrorRows) ? scopeRef.current.ImportErrorRows : [];
          if (errs.length > 0) {
            exportRowsToCsv(
              "product_import_errors.csv",
              ["Row", "Code", "Name", "Error Reason"],
              errs.map((r: any) => [r._excelRow ?? "", r.code ?? "", r.name ?? "", r._message ?? ""])
            );
          }
          continue;
        } else if (controllerName === "ProductController" && shortFn === "ImportSelected") {
          const cur = scopeRef.current;
          const allRows: any[] = Array.isArray(cur.ImportRows) ? cur.ImportRows : [];
          const selected = allRows.filter((r) => r._selected);
          if (selected.length === 0) {
            notify("Please select at least one valid product row to import.", "error");
            continue;
          }
          setScope((prev) => ({
            ...prev,
            Importing: true,
            ImportError: "",
            ImportInfo: `Importing ${selected.length} product(s)...`,
          }));
          try {
            const resp = await fetch("/api/products/import", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ rows: selected }),
            });
            const data = await resp.json();
            if (!resp.ok) {
              setScope((prev) => ({
                ...prev,
                Importing: false,
                ImportError: data?.detail || "Product import failed.",
                ImportInfo: "",
              }));
              continue;
            }
            const resMap = new Map<number, any>();
            for (const rr of data.results || []) {
              resMap.set(Number(rr._excelRow), rr);
            }
            const updatedRows = allRows.map((r) => {
              const hit = resMap.get(Number(r._excelRow));
              if (!hit) return r;
              return {
                ...r,
                _status: hit.status === "ok" ? "ok" : "error",
                _message: hit.message || "",
                _selected: hit.status === "ok" ? false : r._selected,
              };
            });
            const freshProds = await apiClient.quantoService("ProductsService", "Search", { Item: {} });
            const prodRows = Array.isArray(freshProds) ? freshProds : [];
            setScope((prev) => ({
              ...prev,
              Importing: false,
              ImportRows: updatedRows,
              ImportErrorRows: updatedRows.filter((r) => r._status === "error"),
              ImportInfo: `Import complete: ${data.imported} saved, ${data.skipped} skipped (duplicate), ${data.failed} failed.`,
              ImportError: data.failed > 0 ? `${data.failed} row(s) failed validation.` : "",
              SearchResult: prodRows,
              List: prodRows,
            }));
            if (data.imported > 0) {
              notify(`Imported ${data.imported} product(s) to database.`, "success");
            }
          } catch (err: any) {
            setScope((prev) => ({
              ...prev,
              Importing: false,
              ImportError: err?.message || "Import request failed.",
            }));
          }
          continue;
        } else if (controllerName === "SupplierController" && shortFn === "ShowImportDialog") {
          setScope((prev) => ({
            ...prev,
            ImportRows: [],
            ImportError: "",
            ImportInfo: "Select an Excel (.xlsx) or CSV (.csv) file containing Supplier columns (Code, Name, GSTIN, City, State, Mobile).",
            ImportProgress: 0,
            Importing: false,
            SelectAll: true,
            SelectedCount: () => {
              const rows = Array.isArray(scopeRef.current?.ImportRows) ? scopeRef.current.ImportRows : [];
              return rows.filter((r: any) => r._selected).length;
            },
          }));
          setActiveDialogId("ImportSuppliers");
          continue;
        } else if (controllerName === "SupplierController" && shortFn === "OnFileSelected") {
          const fileObj: File | undefined = localVars.__file;
          if (!fileObj) continue;
          const lower = fileObj.name.toLowerCase();
          if (!lower.endsWith(".xlsx") && !lower.endsWith(".xls") && !lower.endsWith(".csv")) {
            setScope((prev) => ({
              ...prev,
              ImportRows: [],
              ImportError: "Unsupported file format. Please choose a .xlsx or .csv file.",
              ImportInfo: "",
            }));
            continue;
          }
          setScope((prev) => ({
            ...prev,
            ImportError: "",
            ImportInfo: `Reading ${fileObj.name}...`,
            ImportRows: [],
          }));
          try {
            const b64 = await new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => resolve(String(reader.result || ""));
              reader.onerror = () => reject(new Error("Failed to read file."));
              reader.readAsDataURL(fileObj);
            });
            const resp = await fetch("/api/suppliers/import/parse", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ filename: fileObj.name, content_base64: b64 }),
            });
            const data = await resp.json();
            if (!resp.ok) {
              setScope((prev) => ({
                ...prev,
                ImportRows: [],
                ImportError: data?.detail || "Failed to parse file.",
                ImportInfo: "",
              }));
              continue;
            }
            const parsedRows: any[] = Array.isArray(data?.rows) ? data.rows : [];
            setScope((prev) => ({
              ...prev,
              ImportRows: parsedRows,
              SelectAll: parsedRows.length > 0 && parsedRows.every((r) => r._selected),
              ImportError: data.invalidRows > 0 ? `${data.invalidRows} row(s) have validation issues and were unchecked.` : "",
              ImportInfo: `Loaded ${data.totalRows} row(s) from ${fileObj.name} (header row ${data.headerRow}). Valid: ${data.validRows}.`,
            }));
          } catch (err: any) {
            setScope((prev) => ({
              ...prev,
              ImportRows: [],
              ImportError: err?.message || "Upload failed.",
              ImportInfo: "",
            }));
          }
          continue;
        } else if (controllerName === "SupplierController" && shortFn === "ToggleSelectAll") {
          const checked = Boolean(scopeRef.current?.SelectAll);
          const curRows: any[] = Array.isArray(scopeRef.current?.ImportRows) ? scopeRef.current.ImportRows : [];
          const eligibleCount = curRows.filter((r) => !r._message && r._status !== "ok").length;
          if (checked && eligibleCount === 0 && curRows.length > 0) {
            notify(`0 eligible rows to select (${curRows.length} rows already saved or have validation errors).`, "info");
          }
          const nextRows = curRows.map((r: any) => ({
            ...r,
            _selected: checked ? (!r._message && r._status !== "ok") : false,
          }));
          const nextSelectAll = checked && eligibleCount > 0;
          scopeRef.current = { ...scopeRef.current, ImportRows: nextRows, SelectAll: nextSelectAll };
          setScope((prev) => ({
            ...prev,
            ImportRows: nextRows,
            SelectAll: nextSelectAll,
          }));
          continue;
        } else if (controllerName === "SupplierController" && shortFn === "ImportSelected") {
          const cur = scopeRef.current;
          const allRows: any[] = Array.isArray(cur.ImportRows) ? cur.ImportRows : [];
          const selected = allRows.filter((r) => r._selected);
          if (selected.length === 0) {
            notify("Please select at least one valid supplier row to import.", "error");
            continue;
          }
          setScope((prev) => ({
            ...prev,
            Importing: true,
            ImportProgress: 0,
            ImportError: "",
            ImportInfo: `Importing ${selected.length} supplier(s)...`,
          }));
          try {
            const resp = await fetch("/api/suppliers/import", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ rows: selected }),
            });
            const data = await resp.json();
            if (!resp.ok) {
              setScope((prev) => ({
                ...prev,
                Importing: false,
                ImportError: data?.detail || "Supplier import failed.",
                ImportInfo: "",
              }));
              continue;
            }
            const resMap = new Map<number, any>();
            for (const rr of data.results || []) {
              resMap.set(Number(rr._excelRow), rr);
            }
            const updatedRows = allRows.map((r) => {
              const hit = resMap.get(Number(r._excelRow));
              if (!hit) return r;
              return {
                ...r,
                _status: hit.status === "ok" ? "ok" : "error",
                _message: hit.message || "",
                _selected: hit.status === "ok" ? false : r._selected,
              };
            });
            const freshSuppliers = await apiClient.quantoService("SupplierService", "Search", { Item: {} });
            const supRows = Array.isArray(freshSuppliers) ? freshSuppliers : [];
            setScope((prev) => ({
              ...prev,
              Importing: false,
              ImportProgress: selected.length,
              ImportRows: updatedRows,
              ImportInfo: `Import complete: ${data.imported} saved, ${data.skipped} skipped (duplicate), ${data.failed} failed.`,
              ImportError: data.failed > 0 ? `${data.failed} row(s) failed validation. Hover over "Failed" for details.` : "",
              SearchResult: supRows,
              List: supRows,
            }));
            if (data.imported > 0) {
              notify(`Imported ${data.imported} supplier(s) to database.`, "success");
            }
          } catch (err: any) {
            setScope((prev) => ({
              ...prev,
              Importing: false,
              ImportError: err?.message || "Import request failed.",
            }));
          }
          continue;
        } else if (controllerName === "LRInvoiceItemsController" && shortFn === "findLastPrice") {
          const cur = scopeRef.current;
          const szId = Number(cur.ItemDetails?.Details?.sizeid ?? 0);
          if (szId === -2 || szId === -3 || szId === -4) {
            if (activeDialogId === "MultiSize") {
              continue;
            }
            const pid = Number(cur.ProductSearch?.ProductID || cur.ItemDetails?.productid || 0);
            if (!pid) {
              notify("Please select a Product before opening Size Detail.", "error");
              continue;
            }
            const existingList = Array.isArray(cur.PopupList) ? cur.PopupList : [];
            const targetQty = Number(cur.ItemDetails?.buyingqty || 0);
            const totals = computePopupTotals(existingList, targetQty);
            setScope((prev) => ({
              ...prev,
              IsJump: szId === -2,
              isSizeGroup: szId === -4,
              isView: false,
              CanClear: true,
              PopupList: existingList,
              Created: totals.created,
              Total: totals.totalQty,
              TotalAmount: totals.totalAmount,
              sizeInfo: prev.sizeInfo || "",
              AllowChangePrice: Boolean(prev.AllowChangePrice),
            }));
            setActiveDialogId("MultiSize");
            continue;
          }
        } else if (controllerName === "LRInvoiceItemsController" && activeDialogId === "MultiSize" && shortFn === "CreateItems") {
          const cur = scopeRef.current;
          const rawSpec = String(cur.sizeInfo || "").trim();
          const parsed = parseJumpSizeSpec(rawSpec, Array.isArray(cur.SizeList) ? cur.SizeList : []);
          if (parsed.error) {
            notify(parsed.error, "error");
            continue;
          }
          const existing: any[] = Array.isArray(cur.PopupList) ? [...cur.PopupList] : [];
          const existingKeys = new Set(existing.map((r) => String(r.sizename || "").trim().toUpperCase()));
          const base = recomputeInvItem(
            { ...(cur.ItemDetails || createEmptyInvItem(1)) },
            cur.Invoice || {},
            cur.PurchaseTax || [],
            "tax"
          );
          const added: any[] = [];
          const skipped: string[] = [];
          for (const sz of parsed.sizes) {
            const key = sz.trim().toUpperCase();
            if (existingKeys.has(key)) {
              skipped.push(sz);
              continue;
            }
            existingKeys.add(key);
            added.push({
              sizename: sz,
              sizeid: -2,
              qty: 1,
              basebuyingprice: base.basebuyingprice ?? "",
              purchasediscount: base.purchasediscount ?? 0,
              purchasediscountpercentage: base.purchasediscountpercentage ?? 0,
              marginpercentage: base.marginpercentage ?? 0,
              sellingprice: base.sellingprice ?? "",
              mrp: base.mrp ?? base.sellingprice ?? "",
              salediscountpercentage: base.salediscountpercentage ?? 0,
              salediscount: base.salediscount ?? 0,
              finalprice: base.finalprice ?? base.sellingprice ?? "",
            });
          }
          const combined = [...existing, ...added];
          const targetQty = Number(cur.ItemDetails?.buyingqty || 0);
          const nextList =
            targetQty > 0 && combined.length > 0
              ? (() => {
                const shares = distributeQuantity(targetQty, combined.length);
                return combined.map((r, idx) => ({ ...r, qty: shares[idx] }));
              })()
              : combined;
          const totals = computePopupTotals(nextList, targetQty);
          setScope((prev) => ({
            ...prev,
            PopupList: nextList,
            Created: totals.created,
            Total: totals.totalQty,
            TotalAmount: totals.totalAmount,
            sizeInfo: "",
          }));
          if (skipped.length > 0) {
            notify(`Added ${added.length} size(s); skipped duplicate(s): ${skipped.join(", ")}`, "info");
          } else {
            notify(
              targetQty > 0
                ? `Generated ${added.length} size(s) and distributed ${totals.created}/${totals.totalQty}.`
                : `Generated ${added.length} size row(s).`,
              "success"
            );
          }
          continue;
        } else if (controllerName === "LRInvoiceItemsController" && activeDialogId === "MultiSize" && shortFn === "Delete") {
          const target = args[0] || localVars.item;
          setScope((prev) => {
            const list: any[] = Array.isArray(prev.PopupList) ? prev.PopupList : [];
            const nextList = list.filter((r) => r !== target && r.sizename !== target?.sizename);
            const targetQty = Number(prev.ItemDetails?.buyingqty || 0);
            const totals = computePopupTotals(nextList, targetQty);
            return { ...prev, PopupList: nextList, Created: totals.created, Total: totals.totalQty, TotalAmount: totals.totalAmount };
          });
          continue;
        } else if (controllerName === "LRInvoiceItemsController" && activeDialogId === "MultiSize" && shortFn === "Clear") {
          setScope((prev) => ({ ...prev, PopupList: [], Created: 0, Total: Number(prev.ItemDetails?.buyingqty || 0), TotalAmount: 0, sizeInfo: "" }));
          continue;
        } else if (
          controllerName === "LRInvoiceItemsController" &&
          activeDialogId === "MultiSize" &&
          ["QtyChanged", "PriceChanged", "SalePriceChanged", "MRPChanged", "salesdiscountpercentagechanged", "salesdiscountchanged", "finalpricechanged"].includes(shortFn)
        ) {
          const rowItem = args[0] || localVars.item;
          const modeMap: Record<string, any> = {
            PriceChanged: "cost",
            SalePriceChanged: "sale",
            MRPChanged: "mrp",
            salesdiscountpercentagechanged: "salediscount",
            salesdiscountchanged: "salediscount",
            finalpricechanged: "final",
          };
          setScope((prev) => {
            const list: any[] = Array.isArray(prev.PopupList) ? prev.PopupList : [];
            const nextList = list.map((r) => {
              if (r !== rowItem && r.sizename !== rowItem?.sizename) return r;
              if (shortFn === "QtyChanged") return { ...r, qty: rowItem?.qty ?? r.qty };
              return recomputeInvItem({ ...r, ...rowItem }, prev.Invoice || {}, prev.PurchaseTax || [], modeMap[shortFn] || "cost");
            });
            const targetQty = Number(prev.ItemDetails?.buyingqty || 0);
            const totals = computePopupTotals(nextList, targetQty);
            return { ...prev, PopupList: nextList, Created: totals.created, Total: totals.totalQty, TotalAmount: totals.totalAmount };
          });
          continue;
        } else if (controllerName === "LRInvoiceItemsController" && activeDialogId === "MultiSize" && shortFn === "IncreasePrice") {
          const cur = scopeRef.current;
          const list: any[] = Array.isArray(cur.PopupList) ? cur.PopupList : [];
          const res = applyJumpPriceAdjustment(list, String(cur.priceincrement || ""), cur.ItemDetails || {}, (row, mode) =>
            recomputeInvItem(row, cur.Invoice || {}, cur.PurchaseTax || [], mode as any)
          );
          if (res.error) {
            notify(res.error, "error");
            continue;
          }
          const targetQty = Number(cur.ItemDetails?.buyingqty || 0);
          const totals = computePopupTotals(res.next, targetQty);
          setScope((prev) => ({
            ...prev,
            PopupList: res.next,
            Created: totals.created,
            Total: totals.totalQty,
            TotalAmount: totals.totalAmount,
          }));
          notify("Prices adjusted by size range.", "success");
          continue;
        } else if (controllerName === "LRInvoiceItemsController" && activeDialogId === "MultiSize" && shortFn === "Validate") {
          const cur = scopeRef.current;
          const targetQty = Number(cur.ItemDetails?.buyingqty || 0);
          const v = validateSizeDetailRows(Array.isArray(cur.PopupList) ? cur.PopupList : [], targetQty);
          if (!v.valid) {
            notify(v.error || "Invalid size details.", "error");
          } else {
            const t = computePopupTotals(cur.PopupList || [], targetQty);
            notify(`Validated ${t.rowCount} size(s): ${t.created}/${t.totalQty}, Value: ${t.totalAmount.toFixed(2)}`, "success");
          }
          continue;
        } else if (controllerName === "LRInvoiceItemsController" && activeDialogId === "MultiSize" && shortFn === "Selected") {
          const cur = scopeRef.current;
          const list: any[] = Array.isArray(cur.PopupList) ? cur.PopupList : [];
          const targetQty = Number(cur.ItemDetails?.buyingqty || 0);
          const v = validateSizeDetailRows(list, targetQty);
          if (!v.valid) {
            notify(v.error || "Invalid size details.", "error");
            continue;
          }
          const pid = Number(cur.ProductSearch?.ProductID || cur.ItemDetails?.productid || 0);
          if (!pid) {
            notify("Please select a Product first.", "error");
            continue;
          }
          const allProds: any[] = cur.AllProductList || cur.ProductList || [];
          const prod = allProds.find((p) => Number(p.id) === pid);
          const brandObj = (cur.BrandName || []).find((b: any) => String(b.id) === String(cur.ItemDetails?.Details?.brandid));
          const colObj = (cur.ColorList || []).find((c: any) => String(c.id) === String(cur.ItemDetails?.Details?.colourid));
          const sizeListArr: any[] = Array.isArray(cur.SizeList) ? cur.SizeList : [];
          const existingItems: any[] = Array.isArray(cur.Invoice?.Lrinvoiceitems) ? [...cur.Invoice.Lrinvoiceitems] : [];
          let maxSno = existingItems.reduce((m, r) => Math.max(m, Number(r.sno || 0)), 0);
          const newRows: any[] = [];
          for (const szRow of list) {
            maxSno += 1;
            const realSizeName = String(szRow.sizename || szRow.size || "").trim();
            const matchedSizeObj = sizeListArr.find(
              (s: any) =>
                Number(s?.id) > 0 &&
                (String(s?.name || "").trim().toUpperCase() === realSizeName.toUpperCase() ||
                  String(s?.code || "").trim().toUpperCase() === realSizeName.toUpperCase())
            );
            const resolvedSizeId = matchedSizeObj ? matchedSizeObj.id : null;
            const computed = recomputeInvItem(
              {
                ...(cur.ItemDetails || {}),
                sno: maxSno,
                productid: pid,
                buyingqty: Number(szRow.qty || 0),
                basebuyingprice: szRow.basebuyingprice !== "" ? szRow.basebuyingprice : cur.ItemDetails?.basebuyingprice,
                sellingprice: szRow.sellingprice !== "" ? szRow.sellingprice : cur.ItemDetails?.sellingprice,
                mrp: szRow.mrp !== "" ? szRow.mrp : cur.ItemDetails?.mrp,
                salediscountpercentage: szRow.salediscountpercentage ?? cur.ItemDetails?.salediscountpercentage,
                salediscount: szRow.salediscount ?? cur.ItemDetails?.salediscount,
                finalprice: szRow.finalprice !== "" ? szRow.finalprice : cur.ItemDetails?.finalprice,
              },
              cur.Invoice || {},
              cur.PurchaseTax || [],
              "tax"
            );
            computed.Details = {
              ...(computed.Details || {}),
              productid: pid,
              productname: prod?.name || computed.Details?.productname || "",
              printingname: prod?.name || computed.Details?.printingname || "",
              sizeid: resolvedSizeId,
              sizename: realSizeName,
              size: realSizeName,
              brandname: brandObj?.name || "",
              colourname: colObj?.name || "",
            };
            computed.productname = computed.Details.productname;
            computed.sizeid = resolvedSizeId;
            computed.sizename = realSizeName;
            computed.size = realSizeName;
            computed.isjump = true;
            computed.size_details = list.map((x) => ({ sizename: x.sizename, qty: Number(x.qty || 0) }));
            computed.uniqueid = Date.now() + maxSno * 17 + Math.floor(Math.random() * 100);
            computed.IsEditItem = false;
            newRows.push(computed);
          }
          const nextItems = [...existingItems, ...newRows];
          const nextTotals = computeInvTotals(nextItems, cur.Invoice || {}, allProds);
          const nextInvoice = {
            ...(cur.Invoice || {}),
            Lrinvoiceitems: nextItems,
            baseamount: nextTotals.amount,
            discount: nextTotals.discount,
            taxamount: nextTotals.tax,
            totalamount: nextTotals.value,
            noofpieces: nextTotals.buyingqty,
          };
          setScope((prev) => ({
            ...prev,
            Invoice: nextInvoice,
            Total: nextTotals,
            PopupList: [],
            Created: 0,
            TotalAmount: 0,
            sizeInfo: "",
            ItemDetails: {
              ...createEmptyInvItem(maxSno + 1),
              productid: pid,
              hsncode: prev.ItemDetails?.hsncode,
              ptaxid: prev.ItemDetails?.ptaxid,
              taxid: prev.ItemDetails?.taxid,
              marginpercentage: prev.ItemDetails?.marginpercentage,
              Details: {
                ...(prev.ItemDetails?.Details || {}),
                productid: pid,
                sizeid: -2,
              },
            },
          }));
          setActiveDialogId(null);
          notify(`Applied ${newRows.length} Jump size row(s) (Total Qty: ${newRows.reduce((s, r) => s + Number(r.buyingqty || 0), 0)}).`, "success");
          continue;
        } else if (controllerName === "LRInvoiceItemsController" && (shortFn === "TryAddItem" || shortFn === "AddItem")) {
          const cur = scopeRef.current;
          const pid = Number(cur.ProductSearch?.ProductID || cur.ItemDetails?.productid || 0);
          if (!pid) {
            notify("Please select a Product first.", "error");
            continue;
          }
          const qty = Number(cur.ItemDetails?.buyingqty || 0);
          const szId = Number(cur.ItemDetails?.Details?.sizeid ?? 0);
          if (szId === -2 || szId === -3 || szId === -4) {
            const existingList = Array.isArray(cur.PopupList) ? cur.PopupList : [];
            const totals = computePopupTotals(existingList);
            setScope((prev) => ({
              ...prev,
              IsJump: szId === -2,
              isSizeGroup: szId === -4,
              isView: false,
              CanClear: true,
              PopupList: existingList,
              Created: totals.created,
              Total: totals.totalQty,
              TotalAmount: totals.totalAmount,
            }));
            setActiveDialogId("MultiSize");
            continue;
          }
          if (!qty || qty <= 0) {
            notify("Please enter a valid Qty (> 0).", "error");
            continue;
          }
          const wasEdit = Boolean(cur.ItemDetails?.IsEditItem);
          const computed = recomputeInvItem(
            { ...(cur.ItemDetails || {}), productid: pid },
            cur.Invoice || {},
            cur.PurchaseTax || [],
            "tax"
          );
          const allProds: any[] = cur.AllProductList || cur.ProductList || [];
          const prod = allProds.find((p) => Number(p.id) === pid);
          const sizeObj = (cur.SizeList || []).find((s: any) => String(s.id) === String(computed.Details?.sizeid));
          const brandObj = (cur.BrandName || []).find((b: any) => String(b.id) === String(computed.Details?.brandid));
          const colObj = (cur.ColorList || []).find((c: any) => String(c.id) === String(computed.Details?.colourid));
          computed.Details = {
            ...(computed.Details || {}),
            productid: pid,
            productname: prod?.name || computed.Details?.productname || "",
            printingname: prod?.name || computed.Details?.printingname || "",
            sizename: sizeObj?.name || "",
            brandname: brandObj?.name || "",
            colourname: colObj?.name || "",
          };
          computed.productname = computed.Details.productname;
          computed.sizename = computed.Details.sizename;

          const existingItems: any[] = Array.isArray(cur.Invoice?.Lrinvoiceitems) ? [...cur.Invoice.Lrinvoiceitems] : [];
          let nextItems: any[];
          if (wasEdit && computed._rowKey !== undefined) {
            nextItems = existingItems.map((it, idx) =>
              (it.uniqueid ?? idx) === computed._rowKey ? { ...computed, IsEditItem: false, _rowKey: undefined } : it
            );
          } else {
            computed.uniqueid = Date.now() + Math.floor(Math.random() * 1000);
            computed.IsEditItem = false;
            nextItems = [...existingItems, computed];
          }
          const nextTotals = computeInvTotals(nextItems, cur.Invoice || {}, allProds);
          const nextInvoice = {
            ...(cur.Invoice || {}),
            Lrinvoiceitems: nextItems,
            baseamount: nextTotals.amount,
            discount: nextTotals.discount,
            taxamount: nextTotals.tax,
            totalamount: nextTotals.value,
            noofpieces: nextTotals.buyingqty,
          };
          try {
            localStorage.setItem("quanto_lastsaved_inventory", JSON.stringify(nextInvoice));
          } catch {
            // ignore storage quota errors
          }
          const maxSno = nextItems.reduce((m, r) => Math.max(m, Number(r.sno || 0)), 0);
          const keepAttrs = {
            productid: computed.productid,
            hsncode: computed.hsncode,
            ptaxid: computed.ptaxid,
            taxid: computed.taxid,
            purchasetaxpercentage: computed.purchasetaxpercentage,
            salestaxpercentage: computed.salestaxpercentage,
            marginpercentage: computed.marginpercentage,
            Details: {
              ...(createEmptyInvItem(maxSno + 1).Details),
              productid: pid,
              productname: computed.Details.productname,
              brandid: computed.Details.brandid || 0,
              colourid: computed.Details.colourid || 0,
              patternid: computed.Details.patternid || 0,
              styleid: computed.Details.styleid || 0,
              fitid: computed.Details.fitid || 0,
              sleeveid: computed.Details.sleeveid || 0,
              typeid: computed.Details.typeid || 0,
              materialid: computed.Details.materialid || 0,
              sizeid: -2,
            },
          };
          setScope((prev) => ({
            ...prev,
            Invoice: nextInvoice,
            Total: nextTotals,
            ItemDetails: { ...createEmptyInvItem(maxSno + 1), ...keepAttrs },
          }));
          notify(wasEdit ? `Updated row #${computed.sno}` : `Added ${computed.Details.productname} (S.No ${computed.sno})`, "success");
        } else if (controllerName === "LRInvoiceItemsController" && shortFn === "CreateNew") {
          setScope((prev) => {
            const list = prev.Invoice?.Lrinvoiceitems || [];
            const maxSno = list.reduce((m: number, r: any) => Math.max(m, Number(r.sno || 0)), 0);
            return { ...prev, ItemDetails: createEmptyInvItem(maxSno + 1) };
          });
        } else if (controllerName === "LRInvoiceItemsController" && shortFn === "LastSaved") {
          try {
            const raw = localStorage.getItem("quanto_lastsaved_inventory");
            if (!raw) {
              notify("No last saved draft found.", "info");
              continue;
            }
            const parsed = JSON.parse(raw);
            const items = Array.isArray(parsed.Lrinvoiceitems) ? parsed.Lrinvoiceitems : [];
            const allProds = scopeRef.current.AllProductList || scopeRef.current.ProductList || [];
            const nextTotals = computeInvTotals(items, parsed, allProds);
            const maxSno = items.reduce((m: number, r: any) => Math.max(m, Number(r.sno || 0)), 0);
            setScope((prev) => ({
              ...prev,
              Invoice: parsed,
              Total: nextTotals,
              ItemDetails: createEmptyInvItem(maxSno + 1),
              ShowSearch: false,
            }));
            notify("Loaded last saved inventory session.", "success");
          } catch {
            notify("Unable to restore last saved session.", "error");
          }
        } else if (controllerName === "LRInvoiceItemsController" && shortFn === "ShowTax") {
          setScope((prev) => ({ ...prev, showtax: !prev.showtax }));
        } else if (controllerName === "LRInvoiceItemsController" && shortFn === "ManageAttribute") {
          setScope((prev) => ({
            ...prev,
            type: "PRODUCT",
            code: "",
            name: "",
            producttype: 0,
            purchasetaxid: 1,
            salestaxid: 1,
            barcodemode: 0,
            sellingmode: 1,
          }));
          setActiveDialogId("ManageAttribute");
        } else if (controllerName === "LRInvoiceItemsController" && shortFn === "ShowLastPriceInfo") {
          const pid = Number(scopeRef.current.ProductSearch?.ProductID || 0);
          if (pid > 0) {
            try {
              const priceRes: any = await apiClient.quantoService("PricecontrolService", "Search", { Item: { productid: pid } });
              setScope((prev) => ({
                ...prev,
                LastPrice: priceRes?.lastprice || prev.LastPrice || {},
                PopupList: Array.isArray(priceRes?.items) ? priceRes.items : [],
              }));
            } catch {
              // ignore
            }
          }
          setActiveDialogId("LastPriceInfo");
        } else if (controllerName === "LRInvoiceItemsController" && shortFn === "AllocatePOItems") {
          try {
            const poRows: any = await apiClient.quantoService("PurchaseorderService", "SearchPO", {
              Item: { productid: scopeRef.current.ProductSearch?.ProductID || 0 },
            });
            setScope((prev) => ({
              ...prev,
              PopupList: Array.isArray(poRows) ? poRows : [],
              buyingqty: Number(prev.ItemDetails?.buyingqty || 0),
              orderqty: 0,
            }));
          } catch {
            // ignore
          }
          setActiveDialogId("POAllocation");
        } else if (controllerName === "LRInvoiceItemsController" && shortFn === "DeleteInvoiceEntry") {
          const cur = scopeRef.current;
          const inv = cur.Invoice || {};
          if (!inv.id || Number(inv.id) <= 0) {
            notify("No saved invoice loaded to delete.", "info");
            continue;
          }
          if (!window.confirm(`Delete invoice ${inv.invoiceno || inv.invoiceentryno || inv.id}?`)) continue;
          try {
            await apiClient.quantoService("LrinvoiceService", "Delete", { id: inv.id });
            const fresh = await apiClient.quantoService("LrinvoiceService", "Search", cur.SearchCondition || {});
            const nextRows = Array.isArray(fresh) ? fresh : [];
            const resetInv = {
              ...(cur.InvoiceTemplate || {}),
              id: 0,
              companyid: cur.BuyingCompany?.[0]?.id || 1,
              suppliercompanyid: 0,
              supplierid: 0,
              suppliercompanyname: "",
              suppliergstno: "",
              invoiceno: "",
              invoicedate: new Date().toISOString().slice(0, 10),
              statusid: 1,
              Lrinvoicetaxitems: [],
              Lrinvoiceitems: [],
            };
            setScope((prev) => ({
              ...prev,
              Invoice: resetInv,
              Total: computeInvTotals([], resetInv, prev.AllProductList || prev.ProductList || []),
              ItemDetails: createEmptyInvItem(1),
              SearchResult: nextRows,
              List: nextRows,
            }));
            notify("Invoice entry deleted", "info");
          } catch (err: any) {
            notify(err?.message || "Delete failed", "error");
          }
        } else if (controllerName === "LRInvoiceItemsController" && ["UpdatePOList", "CheckProductEntryKey", "qtyenterkey", "OnCostEnterKey", "focusconditiononenter", "checkMRP", "mrpEnter", "FocusRqty", "FocusFinalPrice", "SetFocusByFlow", "SearchSKUDesign", "ValidateNewDesign", "SearchDesign"].includes(shortFn)) {
          // Focus / PO helper hooks cleanly handled without noise
        } else if (controllerName === "LRInvoiceItemsController" && shortFn === "SwitchPanel") {
          // Navigation.SetMode toggles ShowSearch cleanly
        } else if (controllerName === "SupplierPaymentController" && shortFn === "New") {
          const todayIso = new Date().toISOString().slice(0, 10);
          const spReset = createSupplierPaymentInit(todayIso);
          setSelectedGridRows([]);
          setSelectedRowKeys([]);
          setScope((prev) => ({
            ...prev,
            ...spReset,
            Navigation: buildNavObject("EDIT", (nm) =>
              setScope((p2) => ({ ...p2, ShowSearch: nm === "SEARCH", ShowNew: nm === "EDIT", Navigation: buildNavObject(nm, () => { }) }))
            ),
          }));
          continue;
        } else if (controllerName === "SupplierPaymentController" && shortFn === "SwitchPanel") {
          setSelectedGridRows([]);
          setSelectedRowKeys([]);
          setScope((prev) => {
            const nextSearch = !prev.ShowSearch;
            const todayIso = new Date().toISOString().slice(0, 10);
            const resetSp = createSupplierPaymentInit(todayIso);
            return {
              ...prev,
              ...resetSp,
              ShowSearch: nextSearch,
              ShowNew: !nextSearch,
              Navigation: buildNavObject(nextSearch ? "SEARCH" : "EDIT", (nm) =>
                setScope((p2) => ({ ...p2, ShowSearch: nm === "SEARCH", ShowNew: nm === "EDIT", Navigation: buildNavObject(nm, () => { }) }))
              ),
            };
          });
          continue;
        } else if (controllerName === "SupplierPaymentController" && shortFn === "SupplierCompanyChanged") {
          setScope((prev) => {
            const sp = { ...(prev.SupplierPayment || {}) };
            const list: any[] = Array.isArray(prev.SupplierCompanyList) ? prev.SupplierCompanyList : [];
            const matched = list.find((x) => String(x.id) === String(sp.suppliercompanyid));
            sp.supplierid = matched ? Number(matched.supplierid ?? matched.id ?? 0) : 0;
            return { ...prev, SupplierPayment: sp, HideSupplier: Number(sp.suppliercompanyid || 0) > 0 };
          });
          continue;
        } else if (controllerName === "SupplierPaymentController" && shortFn === "SearchItems") {
          const cur = scopeRef.current;
          const sp = cur.SupplierPayment || {};
          const dayMode = String(sp.daymode || "");
          const rowType = sp.summarytype === "JOBWORKER" ? 1 : 0;
          const reqItem = {
            companyid: Number(sp.companyid || 0),
            suppliercompanyid: Number(sp.suppliercompanyid || 0),
            ageranges: sp.ageranges || "",
            cityid: Number(sp.cityid || 0),
            agentid: Number(sp.agentid || 0),
            sectionid: Number(sp.sectionid || 0),
            duedebitnotes: dayMode === "FULLDUE",
            duefromdate: dayMode === "DUE" || dayMode === "FULLDUE" ? sp.duefromdate || null : null,
            duetodate: dayMode === "DUE" || dayMode === "FULLDUE" ? sp.duetodate || null : null,
            entryfromdate: dayMode === "ENTRY" ? sp.duefromdate || null : null,
            entrytodate: dayMode === "ENTRY" ? sp.duetodate || null : null,
            invfromdate: dayMode === "INVOICE" ? sp.duefromdate || null : null,
            invtodate: dayMode === "INVOICE" ? sp.duetodate || null : null,
            showmsme: sp.summarytype === "MSME",
            locationid: Number(sp.locationid || 0),
            rowtype: rowType,
          };
          setGridLoading(true);
          try {
            const raw: any = await apiClient.quantoService("SupplierpaymentService", "SearchPendingPayment", { Item: reqItem });
            const list = Array.isArray(raw) ? raw : [];
            const pendingRows = list.filter((f: any) => Number(f.totalamount || 0) - Number(f.paidamount || 0) > 0);
            const hideSup = Number(sp.suppliercompanyid || 0) > 0;
            const showDays = Boolean(sp.ageranges && String(sp.ageranges).length > 3);
            const totals = computePendingTotals(pendingRows);
            const summaryRows = buildSupplierSummaryRows(pendingRows, String(sp.summarytype || ""));
            setScope((prev) => ({
              ...prev,
              LoadPendinginvoice: pendingRows,
              SummaryRows: summaryRows,
              HideSupplier: hideSup,
              ShowDays: showDays,
              ShowPendingBills: pendingRows.length > 0,
              SearchCondition: { ...(prev.SearchCondition || {}), showSearchResult: true },
              ...totals,
              SupplierPayment: { ...(prev.SupplierPayment || {}), adjustableamount: totals.adjustableamount },
            }));
            if (pendingRows.length === 0) {
              notify("No pending supplier invoices found.", "info");
            }
          } catch (err: any) {
            notify(err?.message || "Failed to load pending payments", "error");
          } finally {
            setGridLoading(false);
          }
          continue;
        } else if (controllerName === "SupplierPaymentController" && shortFn === "Apply") {
          setScope((prev) => {
            const rawAmt = Number(prev.SupplierPayment?.adjustableamount || 0);
            if (!rawAmt) return prev;
            let remaining = rawAmt;
            const updated = (prev.LoadPendinginvoice || []).map((row: any) => {
              const bal = round2(Number(row.totalamount || 0) - Number(row.paidamount || 0));
              if (row.isdebitnote) {
                remaining = round2(remaining - bal);
                return { ...row, settlementamount: bal, fullvalue: bal > 0 };
              }
              if (remaining > 0) {
                const take = Math.min(bal, remaining);
                remaining = round2(remaining - take);
                return { ...row, settlementamount: take, fullvalue: take > 0 };
              }
              return row;
            });
            const totals = computePendingTotals(updated);
            return {
              ...prev,
              LoadPendinginvoice: updated,
              ...totals,
            };
          });
          continue;
        } else if (controllerName === "SupplierPaymentController" && shortFn === "Add2Plan") {
          const cur = scopeRef.current;
          const toPlan = (cur.LoadPendinginvoice || [])
            .filter((r: any) => Number(r.settlementamount || 0) !== 0)
            .map((r: any) => ({ ...r, plannedpayment: Number(r.settlementamount || 0) }));
          if (toPlan.length === 0) {
            notify("Select invoices or enter Amount before Add 2 Plan.", "info");
            continue;
          }
          try {
            const res: any = await apiClient.quantoService("SupplierpaymentService", "SetPlannedPayment", {
              Item: { pendinginvoices: toPlan, locationid: Number(cur.SupplierPayment?.locationid || 0) },
            });
            const planRows = Array.isArray(res) ? res : [];
            setScope((prev) => ({ ...prev, PlannedList: planRows, PlanningLoaded: true }));
            notify(`Updated payment plan (${toPlan.length} invoice(s)).`, "success");
          } catch (err: any) {
            notify(err?.message || "Failed to save planned payment", "error");
          }
          continue;
        } else if (controllerName === "SupplierPaymentController" && shortFn === "LoadPlanned") {
          const cur = scopeRef.current;
          setScope((prev) => ({ ...prev, ShowCreteria: false, PlanningLoaded: true }));
          try {
            const res: any = await apiClient.quantoService("SupplierpaymentService", "SearchPlannedPayment", {
              Item: { locationid: Number(cur.SupplierPayment?.locationid || 0) },
            });
            const planRows = Array.isArray(res) ? res : [];
            setScope((prev) => ({ ...prev, PlannedList: planRows, PlanningLoaded: true, ShowCreteria: false }));
          } catch (err: any) {
            notify(err?.message || "Failed to load planned payments", "error");
          }
          continue;
        } else if (controllerName === "SupplierPaymentController" && shortFn === "LoadPayament") {
          const cur = scopeRef.current;
          const sp = cur.SupplierPayment || {};
          if (!sp.suppliercompanyid || Number(sp.suppliercompanyid) === 0) {
            notify("Please select Supplier", "error");
            continue;
          }
          if (!sp.companyid || Number(sp.companyid) === 0) {
            notify("Please select Company", "error");
            continue;
          }
          const picked = (cur.LoadPendinginvoice || []).filter(
            (r: any) => Number(r.settlementamount || 0) !== 0 && String(r.suppliercompanyid) === String(sp.suppliercompanyid)
          );
          if (picked.length === 0) {
            notify("Please select the correct supplier and relevant invoices.", "error");
            continue;
          }
          const existingList: any[] = Array.isArray(sp.Supplierpaymentinvoice) ? [...sp.Supplierpaymentinvoice] : [];
          for (const invRow of picked) {
            const idx = existingList.findIndex(
              (x) => String(x.invoiceid) === String(invRow.lrinvoiceid) && String(x.invoicetype) === String(invRow.invoicetype)
            );
            const amt = invRow.isinvoice || invRow.isjobwork || invRow.iscreditnote ? Number(invRow.settlementamount || 0) : -Number(invRow.settlementamount || 0);
            const entryObj = {
              supplierid: Number(invRow.supplierid || sp.suppliercompanyid),
              invoiceid: invRow.lrinvoiceid,
              invoicetype: invRow.invoicetype,
              companyid: invRow.companyid,
              invoiceno: invRow.invoiceno,
              invoicedate: invRow.invoicedate,
              tdsamount: Number(invRow.tdsamount || 0),
              tdsledgerid: Number(invRow.tdsledgerid || 0),
              paidamount: round2(amt),
              taxamount: Number(invRow.taxamount || 0),
              discountamount: 0,
              discountamountpercent: 0,
              isinvoice: Boolean(invRow.isinvoice),
              isjobwork: Boolean(invRow.isjobwork),
              isdebitnote: Boolean(invRow.isdebitnote),
              iscreditnote: Boolean(invRow.iscreditnote),
              islrinvoicereturn: Boolean(invRow.isdebitnote),
              supplier: invRow.supplier || "",
              agentcommission: Number(invRow.agentcommission || 0),
              agentid: Number(invRow.agentid || 0),
              agentcommissionvalue: Number(invRow.agentcommissionvalue || 0),
              lrentryno: invRow.lrentryno || "",
              slipno: invRow.slipno || "",
              entrydate: invRow.entrydate || "",
            };
            if (idx >= 0) existingList[idx] = entryObj;
            else existingList.push(entryObj);
          }
          const totals = computePaymentFormTotals(existingList, sp.tdspercentage);
          setSelectedGridRows([]);
          setSelectedRowKeys([]);
          setScope((prev) => ({
            ...prev,
            SupplierPayment: {
              ...(prev.SupplierPayment || {}),
              supplierid: Number(sp.supplierid || sp.suppliercompanyid),
              Supplierpaymentinvoice: existingList,
              paidamount: prev.SupplierPayment?.paidamount || Math.round(totals.TotalInvoiceAmount - totals.TotalDiscountAmount - totals.TDSAmount),
            },
            SearchCondition: { ...(prev.SearchCondition || {}), showSearchResult: false },
            ...totals,
          }));
          continue;
        } else if (controllerName === "SupplierPaymentController" && shortFn === "ShowDiscount") {
          const inp = window.prompt("Enter Discount %:", "0");
          if (inp === null) continue;
          const pct = parseFloat(inp) || 0;
          setScope((prev) => {
            const list = (prev.SupplierPayment?.Supplierpaymentinvoice || []).map((row: any) => ({
              ...row,
              discountamountpercent: pct,
              discountamount: pct === 0 ? 0 : Math.round((Number(row.paidamount || 0) * pct) / 100),
            }));
            const totals = computePaymentFormTotals(list, prev.SupplierPayment?.tdspercentage);
            return {
              ...prev,
              SupplierPayment: { ...(prev.SupplierPayment || {}), Supplierpaymentinvoice: list },
              ...totals,
            };
          });
          continue;
        } else if (controllerName === "SupplierPaymentController" && shortFn === "AsssignPaidAmount") {
          setScope((prev) => ({
            ...prev,
            SupplierPayment: {
              ...(prev.SupplierPayment || {}),
              paidamount: Math.round(Number(prev.TotalInvoiceAmount || 0) - Number(prev.TotalDiscountAmount || 0) - Number(prev.TDSAmount || 0)),
            },
          }));
          continue;
        } else if (controllerName === "SupplierPaymentController" && shortFn === "tdspercentagechanged") {
          setScope((prev) => {
            const pct = parseFloat(prev.SupplierPayment?.tdspercentage) || 0;
            const list = prev.SupplierPayment?.Supplierpaymentinvoice || [];
            const totals = computePaymentFormTotals(list, pct);
            return {
              ...prev,
              SupplierPayment: { ...(prev.SupplierPayment || {}), tdsamount: totals.TDSAmount },
              ...totals,
            };
          });
          continue;
        } else if (controllerName === "SupplierPaymentController" && shortFn === "tdsamountchanged") {
          setScope((prev) => {
            const amt = parseFloat(prev.SupplierPayment?.tdsamount) || 0;
            const list = prev.SupplierPayment?.Supplierpaymentinvoice || [];
            const totals = computePaymentFormTotals(list, 0, amt);
            const netBase = totals.TotalInvoiceAmount - totals.TotalDiscountAmount;
            const pct = amt !== 0 && netBase > 0 ? round2((amt / netBase) * 100) : 0;
            return {
              ...prev,
              SupplierPayment: { ...(prev.SupplierPayment || {}), tdspercentage: pct, tdsamount: amt },
              ...totals,
            };
          });
          continue;
        } else if (controllerName === "SupplierPaymentController" && shortFn === "AddMultipleCheque") {
          setScope((prev) => {
            const sp = prev.SupplierPayment || {};
            const chqAmt = parseFloat(sp.chequeamount) || 0;
            if (chqAmt <= 0) return prev;
            const supObj = (prev.SupplierCompanyList || []).find((x: any) => String(x.id) === String(sp.suppliercompanyid));
            const nextChqs = [
              ...(sp.bankcheques || []),
              {
                bankid: sp.bankid || 1,
                chequedate: sp.chequedate || new Date().toISOString().slice(0, 10),
                chequeno: sp.referencedetail || "",
                amount: chqAmt,
                sourcetype: "SPMT",
                companyid: sp.companyid || 1,
                accountname: supObj?.name || "",
              },
            ];
            const totalChq = round2(nextChqs.reduce((s: number, c: any) => s + Number(c.amount || 0), 0));
            return {
              ...prev,
              TotalChequeAmount: totalChq,
              SupplierPayment: { ...sp, bankcheques: nextChqs, chequeamount: "" },
            };
          });
          continue;
        } else if (controllerName === "SupplierPaymentController" && shortFn === "DeleteItems") {
          if (selectedGridRows.length === 0) continue;
          setScope((prev) => {
            const sp = prev.SupplierPayment || {};
            const removeSet = new Set(selectedGridRows);
            const nextInvs = (sp.Supplierpaymentinvoice || []).filter((r: any) => !removeSet.has(r));
            const totals = computePaymentFormTotals(nextInvs, sp.tdspercentage);
            return {
              ...prev,
              PaymentSelectedCount: 0,
              SupplierPayment: { ...sp, Supplierpaymentinvoice: nextInvs },
              ...totals,
            };
          });
          setSelectedGridRows([]);
          setSelectedRowKeys([]);
          continue;
        } else if (controllerName === "SupplierPaymentController" && shortFn === "ManagePaymentItem") {
          const subAct = String(args[0] || "");
          const rowItem = args[1] || localVars?.item;
          if (subAct === "DeleteInvoice" && rowItem) {
            setScope((prev) => {
              const sp = prev.SupplierPayment || {};
              const nextInvs = (sp.Supplierpaymentinvoice || []).filter((r: any) => r !== rowItem);
              const totals = computePaymentFormTotals(nextInvs, sp.tdspercentage);
              return { ...prev, SupplierPayment: { ...sp, Supplierpaymentinvoice: nextInvs }, ...totals };
            });
          } else if (subAct === "Delete" && rowItem) {
            setScope((prev) => {
              const sp = prev.SupplierPayment || {};
              const nextChqs = (sp.bankcheques || []).filter((r: any) => r !== rowItem);
              const totalChq = round2(nextChqs.reduce((s: number, c: any) => s + Number(c.amount || 0), 0));
              return { ...prev, TotalChequeAmount: totalChq, SupplierPayment: { ...sp, bankcheques: nextChqs } };
            });
          } else if (subAct === "Edit" && rowItem?.id) {
            setGridLoading(true);
            try {
              const foundRows: any = await apiClient.quantoService("SupplierpaymentService", "Search", { Item: { id: rowItem.id } });
              const loaded = Array.isArray(foundRows) && foundRows.length > 0 ? foundRows[0] : rowItem;
              const invList = Array.isArray(loaded.Supplierpaymentinvoice) ? loaded.Supplierpaymentinvoice : [];
              const totals = computePaymentFormTotals(invList, loaded.tdspercentage, loaded.tdsamount);
              const chq0 = Array.isArray(loaded.bankcheques) && loaded.bankcheques.length === 1 ? loaded.bankcheques[0] : null;
              setScope((prev) => ({
                ...prev,
                SupplierPayment: {
                  ...loaded,
                  paymentdate: toInputDate(loaded.paymentdate) || new Date().toISOString().slice(0, 10),
                  chequedate: toInputDate(chq0?.chequedate || loaded.chequedate) || new Date().toISOString().slice(0, 10),
                  bankid: chq0?.bankid ?? loaded.bankid ?? "",
                  referencedetail: chq0?.chequeno ?? loaded.referencedetail ?? "",
                  paidamount: Number(loaded.paidamount || chq0?.amount || 0),
                  Supplierpaymentinvoice: invList,
                },
                TotalChequeAmount: Number(loaded.paymentmode) === 3 ? Number(loaded.paidamount || 0) : 0,
                ShowPendingBills: true,
                ShowSearch: false,
                ShowNew: true,
                SearchCondition: { ...(prev.SearchCondition || {}), showSearchResult: false },
                Navigation: buildNavObject("EDIT", (nm) =>
                  setScope((p2) => ({ ...p2, ShowSearch: nm === "SEARCH", ShowNew: nm === "EDIT", Navigation: buildNavObject(nm, () => { }) }))
                ),
                ...totals,
              }));
              notify(`Loaded Supplier Payment ${loaded.receiptno || ""}`, "info");
            } catch (err: any) {
              notify(err?.message || "Failed to load payment", "error");
            } finally {
              setGridLoading(false);
            }
          }
          continue;
        } else if (controllerName === "SupplierPaymentController" && shortFn === "DeletePayment") {
          const rowItem = args[0] || localVars?.item;
          if (!rowItem?.id || !window.confirm(`Delete Supplier Payment ${rowItem.receiptno || rowItem.id}?`)) continue;
          try {
            await apiClient.quantoService("SupplierpaymentService", "Delete", { id: rowItem.id });
            const fresh: any = await apiClient.quantoService("SupplierpaymentService", "Search", { Item: scopeRef.current.SearchCondition || {} });
            const nextRows = Array.isArray(fresh) ? fresh : [];
            setScope((prev) => ({ ...prev, SearchResult: nextRows, List: nextRows }));
            notify("Supplier Payment deleted.", "info");
          } catch (err: any) {
            notify(err?.message || "Delete failed", "error");
          }
          continue;
        } else if (controllerName === "SupplierPaymentController" && shortFn === "SaveAll") {
          const todayIso = new Date().toISOString().slice(0, 10);
          setScope((prev) => ({
            ...prev,
            Parent: { Locations: prev.Locations || [], PaymentModes: prev.PaymentModes || [], Banks: prev.Banks || [] },
            SupplierPayment: {
              ...(prev.SupplierPayment || {}),
              paymentdate: prev.SupplierPayment?.paymentdate || todayIso,
              instrumentdate: prev.SupplierPayment?.instrumentdate || todayIso,
              locationid: prev.SupplierPayment?.locationid || prev.Locations?.[0]?.id || 1,
              bankid: prev.SupplierPayment?.bankid || prev.Banks?.[0]?.id || 1,
            },
          }));
          setActiveDialogId("SaveAllDialog");
          continue;
        } else if (controllerName === "SupplierPaymentController" && (shortFn === "PrintCheuqeAdvice" || shortFn === "DownloadCheuqeAdvice")) {
          window.print();
          continue;
        } else if (controllerName === "SupplierPaymentController" && shortFn === "PublishAdviceConfirmation") {
          notify("Payment advice queued for supplier notification.", "info");
          continue;
        } else if (controllerName === "TransportPaymentController" && shortFn === "New") {
          const todayIso = new Date().toISOString().slice(0, 10);
          setSelectedGridRows([]);
          setSelectedRowKeys([]);
          setScope((prev) => ({
            ...prev,
            ...createTransportPaymentInit(todayIso),
            Navigation: {
              ...buildNavObject("EDIT", (nm) =>
                setScope((p2) => ({ ...p2, ShowSearch: nm === "SEARCH", ShowNew: nm === "EDIT", Navigation: { ...buildNavObject(nm, () => { }), delete: false, print: false } }))
              ),
              delete: false,
              print: false,
            },
          }));
          continue;
        } else if (controllerName === "TransportPaymentController" && shortFn === "SwitchPanel") {
          setSelectedGridRows([]);
          setSelectedRowKeys([]);
          setScope((prev) => {
            const nextSearch = !prev.ShowSearch;
            const todayIso = new Date().toISOString().slice(0, 10);
            const resetTp = createTransportPaymentInit(todayIso);
            return {
              ...prev,
              ...resetTp,
              ShowSearch: nextSearch,
              ShowNew: !nextSearch,
              Navigation: {
                ...buildNavObject(nextSearch ? "SEARCH" : "EDIT", (nm) =>
                  setScope((p2) => ({ ...p2, ShowSearch: nm === "SEARCH", ShowNew: nm === "EDIT", Navigation: { ...buildNavObject(nm, () => { }), delete: false, print: false } }))
                ),
                delete: false,
                print: false,
              },
            };
          });
          continue;
        } else if (controllerName === "TransportPaymentController" && shortFn === "SearchItems") {
          const tp = scopeRef.current.TransportPayment || {};
          setGridLoading(true);
          try {
            const raw: any = await apiClient.quantoService("TransportpaymentService", "SearchPendingPayment", {
              Item: {
                transportid: tp.transportid === "" ? 0 : Number(tp.transportid || 0),
                companyid: tp.companyid === "" ? 0 : Number(tp.companyid || 0),
                sourcemode: tp.sourcemode === "" ? null : Number(tp.sourcemode),
                fromdate: tp.fromdate || null,
                todate: tp.todate || null,
              },
            });
            const pendingRows = (Array.isArray(raw) ? raw : []).map((r: any) => ({ ...r, discountamount: r.discountamount ?? 0 }));
            const totals = computeTransportPendingTotals(pendingRows, tp.hastds ? tp.tdspercentage : 0);
            setScope((prev) => ({
              ...prev,
              LoadPendinginvoice: pendingRows,
              ShowPendingBills: pendingRows.length > 0,
              SearchCondition: { ...(prev.SearchCondition || {}), showSearchResult: pendingRows.length > 0 },
              ...totals,
              TransportPayment: { ...(prev.TransportPayment || {}), adjustableamount: totals.adjustableamount },
            }));
            if (pendingRows.length === 0) notify("No pending transport/LR bills found.", "info");
          } catch (err: any) {
            notify(err?.message || "Failed to load pending transport bills", "error");
          } finally {
            setGridLoading(false);
          }
          continue;
        } else if (controllerName === "TransportPaymentController" && shortFn === "Apply") {
          setScope((prev) => {
            let rem = Number(prev.TransportPayment?.adjustableamount || 0);
            if (!(rem > 0)) return prev;
            const updated = (prev.LoadPendinginvoice || []).map((row: any) => {
              const cap = round2(Number(row.loadingcharge || 0) + Number(row.frightcharge || 0) + Number(row.othercharges || 0) - Number(row.paidamount || 0));
              const cur = Number(row.settlementamount || 0) || 0;
              const avail = Math.max(0, round2(cap - cur));
              const add = Math.min(avail, rem);
              rem = round2(rem - add);
              const nextSettle = round2(cur + add);
              return { ...row, settlementamount: nextSettle, fullvalue: nextSettle > 0 };
            });
            const totals = computeTransportPendingTotals(updated, prev.TransportPayment?.hastds ? prev.TransportPayment?.tdspercentage : 0);
            return {
              ...prev,
              LoadPendinginvoice: updated,
              ...totals,
              TransportPayment: { ...(prev.TransportPayment || {}), adjustableamount: totals.adjustableamount },
            };
          });
          continue;
        } else if (controllerName === "TransportPaymentController" && shortFn === "tdspercentagechanged") {
          setScope((prev) => {
            const pct = parseFloat(prev.TransportPayment?.tdspercentage) || 0;
            const tdsVal = pct !== 0 ? Math.round(((Number(prev.AddedAmount || 0) - Number(prev.DiscountAmount || 0)) * pct) / 100) : 0;
            return {
              ...prev,
              TDSAmount: tdsVal,
              TransportPayment: { ...(prev.TransportPayment || {}), tdsamount: tdsVal },
            };
          });
          continue;
        } else if (controllerName === "TransportPaymentController" && shortFn === "AddMultipleCheque") {
          setScope((prev) => {
            const tp = prev.TransportPayment || {};
            const amt = parseFloat(tp.chequeamount) || 0;
            if (amt <= 0) return prev;
            const trObj = (prev.Transports || []).find((t: any) => String(t.id) === String(tp.transportid));
            const nextChqs = [
              ...(tp.bankcheques || []),
              {
                bankid: tp.bankid || 1,
                chequedate: tp.chequedate || new Date().toISOString().slice(0, 10),
                chequeno: tp.referencedetail || "",
                amount: amt,
                sourcetype: "TPMT",
                companyid: tp.companyid || 1,
                accountname: trObj?.name || "",
              },
            ];
            return {
              ...prev,
              TotalChequeAmount: round2(nextChqs.reduce((s: number, c: any) => s + Number(c.amount || 0), 0)),
              TransportPayment: { ...tp, bankcheques: nextChqs, chequeamount: "" },
            };
          });
          continue;
        } else if (controllerName === "TransportPaymentController" && shortFn === "ManagePaymentItem") {
          const subAct = String(args[0] || "");
          const rowItem = args[1] || localVars?.item;
          if (subAct === "Delete" && rowItem && rowItem.chequeno !== undefined) {
            setScope((prev) => {
              const tp = prev.TransportPayment || {};
              const nextChqs = (tp.bankcheques || []).filter((c: any) => c !== rowItem);
              return {
                ...prev,
                TotalChequeAmount: round2(nextChqs.reduce((s: number, c: any) => s + Number(c.amount || 0), 0)),
                TransportPayment: { ...tp, bankcheques: nextChqs },
              };
            });
          } else if (subAct === "Delete" && rowItem?.id) {
            if (!window.confirm(`Do you want to delete ${rowItem.receiptno || rowItem.id}?`)) continue;
            try {
              await apiClient.quantoService("TransportpaymentService", "Delete", { id: rowItem.id });
              const fresh: any = await apiClient.quantoService("TransportpaymentService", "Search", { Item: scopeRef.current.SearchCondition || {} });
              const nextRows = Array.isArray(fresh) ? fresh : [];
              setScope((prev) => ({ ...prev, SearchResult: nextRows, List: nextRows }));
              notify("Transport Payment deleted.", "info");
            } catch (err: any) {
              notify(err?.message || "Delete failed", "error");
            }
          } else if (subAct === "Edit" && rowItem?.id) {
            setGridLoading(true);
            try {
              const res: any = await apiClient.quantoService("TransportpaymentService", "Search", { Item: { id: rowItem.id } });
              const loaded = Array.isArray(res) && res.length > 0 ? res[0] : rowItem;
              const pendingRows = (Array.isArray(loaded.Transportpaymentinvoice) ? loaded.Transportpaymentinvoice : []).map((x: any) => ({
                ...x,
                settlementamount: Number(x.paidamount || 0),
                paidamount: 0,
                fullvalue: true,
              }));
              const totals = computeTransportPendingTotals(pendingRows, loaded.hastds ? loaded.tdspercentage : 0);
              setScope((prev) => ({
                ...prev,
                TransportPayment: {
                  ...loaded,
                  paymentdate: toInputDate(loaded.paymentdate) || new Date().toISOString().slice(0, 10),
                  chequedate: toInputDate(loaded.chequedate) || "",
                },
                LoadPendinginvoice: pendingRows,
                ...totals,
                ShowSearch: false,
                ShowNew: true,
                Navigation: {
                  ...buildNavObject("EDIT", (nm) =>
                    setScope((p2) => ({ ...p2, ShowSearch: nm === "SEARCH", ShowNew: nm === "EDIT", Navigation: { ...buildNavObject(nm, () => { }), delete: false, print: false } }))
                  ),
                  delete: false,
                  print: false,
                },
              }));
              notify(`Loaded Transport Payment ${loaded.receiptno || ""}`, "info");
            } catch (err: any) {
              notify(err?.message || "Load failed", "error");
            } finally {
              setGridLoading(false);
            }
          }
          continue;
        } else if (controllerName === "CustomerPaymentController" && shortFn === "New") {
          const todayIso = new Date().toISOString().slice(0, 10);
          setSelectedGridRows([]);
          setSelectedRowKeys([]);
          setScope((prev) => ({
            ...prev,
            ...createCustomerPaymentInit(todayIso),
            Navigation: { ...buildNavObject("EDIT", () => { }), delete: false, print: false },
          }));
          continue;
        } else if (controllerName === "CustomerPaymentController" && shortFn === "SwitchPanel") {
          setSelectedGridRows([]);
          setSelectedRowKeys([]);
          setScope((prev) => {
            const nextSearch = !prev.ShowSearch;
            const todayIso = new Date().toISOString().slice(0, 10);
            const resetCp = createCustomerPaymentInit(todayIso);
            return {
              ...prev,
              ...resetCp,
              ShowSearch: nextSearch,
              ShowNew: !nextSearch,
              Navigation: {
                ...buildNavObject(nextSearch ? "SEARCH" : "EDIT", (nm) =>
                  setScope((p2) => ({ ...p2, ShowSearch: nm === "SEARCH", ShowNew: nm === "EDIT", Navigation: { ...buildNavObject(nm, () => { }), delete: false, print: false } }))
                ),
                delete: false,
                print: false,
              },
            };
          });
          continue;
        } else if (controllerName === "CustomerPaymentController" && shortFn === "BacktoLoadPayament") {
          setScope((prev) => ({ ...prev, ShowInvoice: true, ShowPayment: false }));
          continue;
        } else if (controllerName === "CustomerPaymentController" && shortFn === "ShowCustomerDialog") {
          setScope((prev) => ({
            ...prev,
            name: prev.SearchPaymentCondition?.customername || "",
            contactno: "",
            area: "",
            hasgst: false,
            gstno: "",
            PopupList: [],
            Customer: null,
          }));
          setActiveDialogId("SearchCustomer");
          continue;
        } else if (controllerName === "CustomerPaymentController" && activeDialogId === "SearchCustomer" && shortFn === "Search") {
          const cur = scopeRef.current;
          try {
            const rows: any = await apiClient.quantoService("CustomerService", "Search", {
              Item: { name: cur.name || args[0] || "", area: cur.area || args[1] || "", mobileno: cur.contactno || "", gstno: cur.gstno || "" },
            });
            setScope((prev) => ({ ...prev, PopupList: Array.isArray(rows) ? rows : [] }));
          } catch (err: any) {
            notify(err?.message || "Customer search failed", "error");
          }
          continue;
        } else if (controllerName === "CustomerPaymentController" && activeDialogId === "SearchCustomer" && shortFn === "Create") {
          const cur = scopeRef.current;
          try {
            const created: any = await apiClient.quantoService("CustomerService", "Save", {
              Item: { name: cur.name || "", area: cur.area || "", mobileno: cur.contactno || "", gstno: cur.gstno || "" },
            });
            if (created?.id) {
              setScope((prev) => ({
                ...prev,
                SearchPaymentCondition: { ...(prev.SearchPaymentCondition || {}), customerid: created.id, customername: created.name },
                SearchCondition: { ...(prev.SearchCondition || {}), customerid: created.id, customername: created.name },
              }));
              setActiveDialogId(null);
              notify(`Created customer ${created.name}`, "success");
            }
          } catch (err: any) {
            notify(err?.message || "Customer creation failed", "error");
          }
          continue;
        } else if (controllerName === "CustomerPaymentController" && activeDialogId === "SearchCustomer" && shortFn === "Select") {
          const cur = scopeRef.current;
          const picked = cur.Customer || (cur.PopupList || []).find((x: any) => x.selected) || (cur.PopupList || [])[0];
          if (picked?.id) {
            setScope((prev) => ({
              ...prev,
              SearchPaymentCondition: { ...(prev.SearchPaymentCondition || {}), customerid: picked.id, customername: picked.name },
              SearchCondition: { ...(prev.SearchCondition || {}), customerid: picked.id, customername: picked.name },
            }));
          }
          setActiveDialogId(null);
          continue;
        } else if (controllerName === "CustomerPaymentController" && shortFn === "SearchItems") {
          const cur = scopeRef.current;
          const spc = cur.SearchPaymentCondition || {};
          const billNo = String(spc.BillNo || "").trim();
          const custId = Number(spc.customerid || 0);
          if (!billNo && custId === 0) {
            notify("Please select customer for payment", "info");
            continue;
          }
          setGridLoading(true);
          try {
            const res: any = await apiClient.quantoService("CustomerinvoiceService", "Search", { item: { ...spc, showpending: true } });
            const list = Array.isArray(res) ? res : [];
            if (list.length === 0) {
              setScope((prev) => ({ ...prev, LoadPendinginvoice: [], PendingGridActive: false, TotalPending: 0 }));
              notify("There is no pending payment for the given customer", "info");
              continue;
            }
            const isBillBased = Boolean(billNo);
            const mapped = list.map((r: any) => {
              const rem = round2(Number(r.receivable || 0) - Number(r.paid || 0) - Number(r.discount || 0));
              return {
                ...r,
                paidcustomerinvoiceid: r.paidcustomerinvoiceid ?? r.id,
                fullvalue: isBillBased,
                settlementamount: isBillBased ? rem : 0,
                discountamount: 0,
              };
            });
            const cp = cur.CustomerPayment || {};
            const totals = computeCustomerCollectionTotals(mapped, Boolean(cp.hastds), Boolean(cp.tdsexclusive), cp.tdspercentage);
            setScope((prev) => ({
              ...prev,
              BillBased: isBillBased,
              PendingGridActive: true,
              ShowInvoice: true,
              LoadPendinginvoice: mapped,
              SearchPaymentCondition: {
                ...(prev.SearchPaymentCondition || {}),
                customerid: isBillBased ? mapped[0].customerid : prev.SearchPaymentCondition?.customerid,
                customername: isBillBased ? mapped[0].customername : prev.SearchPaymentCondition?.customername,
                companyid: isBillBased ? mapped[0].companyid : prev.SearchPaymentCondition?.companyid,
              },
              CustomerPayment: isBillBased
                ? {
                  ...(prev.CustomerPayment || {}),
                  collectedat: 1,
                  paymentinfo: { ...(prev.CustomerPayment?.paymentinfo || {}), paidamount: totals.TotalPending, paymentmode: 2 },
                }
                : prev.CustomerPayment,
              ...totals,
            }));
          } catch (err: any) {
            notify(err?.message || "Failed to load pending customer bills", "error");
          } finally {
            setGridLoading(false);
          }
          continue;
        } else if (controllerName === "CustomerPaymentController" && shortFn === "SearchByReceiptNo") {
          const rcp = String(scopeRef.current.CustomerPayment?.receiptno || "").trim();
          if (!rcp) continue;
          try {
            const rows: any = await apiClient.quantoService("CustomerpaymentService", "Search", { item: { receiptno: rcp } });
            if (Array.isArray(rows) && rows.length === 1) {
              invokeAction("ManageSearchItem('Edit', row)", { row: rows[0] });
            } else {
              notify(`No receipt matching "${rcp}"`, "info");
            }
          } catch (err: any) {
            notify(err?.message || "Receipt search failed", "error");
          }
          continue;
        } else if (controllerName === "CustomerPaymentController" && shortFn === "UPIChanged") {
          setScope((prev) => {
            const cp = prev.CustomerPayment || {};
            const pi = { ...(cp.paymentinfo || {}) };
            const found = (prev.UPIProviderList || []).find((u: any) => String(u.id) === String(pi.upiproviderid));
            if (found?.additionalinfo?.parentid) pi.bankid = found.additionalinfo.parentid;
            return { ...prev, CustomerPayment: { ...cp, paymentinfo: pi } };
          });
          continue;
        } else if (controllerName === "CustomerPaymentController" && shortFn === "MachineChanged") {
          setScope((prev) => {
            const cp = prev.CustomerPayment || {};
            const pi = { ...(cp.paymentinfo || {}) };
            const found = (prev.SwippingList || []).find((u: any) => String(u.id) === String(pi.card_machineid));
            if (found?.additionalinfo?.parentid) pi.bankid = found.additionalinfo.parentid;
            return { ...prev, CustomerPayment: { ...cp, paymentinfo: pi } };
          });
          continue;
        } else if (controllerName === "CustomerPaymentController" && shortFn === "tdspercentagechanged") {
          setScope((prev) => {
            const cp = prev.CustomerPayment || {};
            const totals = computeCustomerCollectionTotals(
              prev.LoadPendinginvoice || [],
              Boolean(cp.hastds),
              Boolean(cp.tdsexclusive),
              cp.tdspercentage
            );
            return { ...prev, ...totals, CustomerPayment: { ...cp, tdsamount: totals.TDSAmount } };
          });
          continue;
        } else if (controllerName === "CustomerPaymentController" && shortFn === "tdsvaluechanged") {
          setScope((prev) => {
            const cp = prev.CustomerPayment || {};
            const manual = parseFloat(cp.tdsamount) || 0;
            const totals = computeCustomerCollectionTotals(
              prev.LoadPendinginvoice || [],
              Boolean(cp.hastds),
              Boolean(cp.tdsexclusive),
              cp.tdspercentage,
              manual
            );
            return { ...prev, ...totals };
          });
          continue;
        } else if (controllerName === "CustomerPaymentController" && shortFn === "CashChanged") {
          setScope((prev) => {
            const raw = prev.CustomerPayment?.paymentinfo?.paidamount;
            const amt = parseFloat(raw) || 0;
            return { ...prev, CustomerPayment: { ...(prev.CustomerPayment || {}), amount: amt } };
          });
          continue;
        } else if (controllerName === "CustomerPaymentController" && shortFn === "PrintSettilement") {
          notify(`Printing collection receipt ${scopeRef.current.LastPaymentNo || ""}`, "info");
          window.print();
          continue;
        } else if (controllerName === "CustomerPaymentController" && shortFn === "PrintPDF") {
          window.print();
          continue;
        } else if (controllerName === "CustomerPaymentController" && shortFn === "ManageSearchItem") {
          const subAct = String(args[0] || "");
          const rowItem = args[1] || localVars?.row || localVars?.item;
          if (subAct === "Delete" && rowItem?.id) {
            if (!window.confirm(`Do you want to delete ${rowItem.receiptno || rowItem.id}?`)) continue;
            try {
              await apiClient.quantoService("CustomerPaymentService", "Delete", { id: rowItem.id });
              const fresh: any = await apiClient.quantoService("CustomerpaymentService", "Search", { item: scopeRef.current.SearchCondition || {} });
              const nextRows = Array.isArray(fresh) ? fresh : [];
              setScope((prev) => ({ ...prev, SearchResult: nextRows, List: nextRows }));
              notify("Collection receipt deleted.", "info");
            } catch (err: any) {
              notify(err?.message || "Delete failed", "error");
            }
          } else if (subAct === "Edit" && rowItem?.id) {
            setGridLoading(true);
            try {
              const rows: any = await apiClient.quantoService("CustomerPaymentService", "Search", { Item: { id: rowItem.id } });
              const loaded = Array.isArray(rows) && rows.length > 0 ? rows[0] : rowItem;
              const pendingRows = (Array.isArray(loaded.Customerinvoice) ? loaded.Customerinvoice : []).map((x: any) => ({
                ...x,
                receivable: Number(x.paid || 0) + Number(x.discount || 0),
                paid: 0,
                discount: 0,
                settlementamount: Number(x.paid || 0),
                discountamount: Number(x.discount || 0),
                fullvalue: true,
              }));
              const totals = computeCustomerCollectionTotals(
                pendingRows,
                Boolean(loaded.hastds),
                Boolean(loaded.tdsexclusive),
                loaded.tdspercentage,
                Number(loaded.tdsamount || 0)
              );
              setScope((prev) => ({
                ...prev,
                CustomerPayment: {
                  ...loaded,
                  paidon: toInputDate(loaded.paidon) || new Date().toISOString().slice(0, 10),
                },
                LastPaymentID: loaded.id,
                LastPaymentNo: loaded.receiptno || "",
                SearchPaymentCondition: {
                  ...(prev.SearchPaymentCondition || {}),
                  customerid: loaded.customerid || "",
                  customername: loaded.customername || "",
                  companyid: loaded.companyid || "",
                },
                LoadPendinginvoice: pendingRows,
                PendingGridActive: true,
                ShowInvoice: true,
                ShowSearch: false,
                ShowNew: true,
                ...totals,
                Navigation: { ...buildNavObject("EDIT", () => { }), delete: false, print: false },
              }));
              notify(`Loaded collection receipt ${loaded.receiptno || ""}`, "info");
            } catch (err: any) {
              notify(err?.message || "Failed to load receipt", "error");
            } finally {
              setGridLoading(false);
            }
          }
          continue;
        } else if (controllerName === "VoucherController" && shortFn === "ShowLedgerCreation") {
          setScope((prev) => ({
            ...prev,
            LedgerDialogOpen: true,
            LedgerDraft: {
              id: 0,
              typeid: 10,
              displayname: "",
              contactperson: "",
              contactnumber: "",
              emailid: "",
              gstno: "",
              hsncode: "",
              billwise: false,
              taxpercentage: 0,
              taxmode: 0,
            },
          }));
          continue;
        } else if (controllerName === "VoucherController" && shortFn === "ShowLedger") {
          const itemArg = args[0] || {};
          const existing = (scopeRef.current.allledgerlist || []).find((l: any) => String(l.id) === String(itemArg.ledgerid));
          if (existing) {
            setScope((prev) => ({
              ...prev,
              LedgerDialogOpen: true,
              LedgerDraft: { ...existing },
            }));
          }
          continue;
        } else if (controllerName === "VoucherController" && shortFn === "AddNew") {
          const todayIso = new Date().toISOString().slice(0, 10);
          setScope((prev) => {
            const lists = loadVoucherLedgerLists(0, prev.allledgerlist || []);
            return {
              ...prev,
              Voucher: createEmptyVoucherEntity(todayIso),
              Voucheritems: createEmptyVoucherItem(todayIso),
              ShowNew: true,
              ShowSearch: false,
              ShowPrint: false,
              ItemwisePurchase: false,
              IsPartyLedger: true,
              AdjustmentLedgerType: -1,
              ShowVoucherGSTNo: false,
              VoucherGSTNo: "",
              ShowLedgerGSTNo: false,
              LedgerGSTNo: "",
              adjustmentlist: lists.adjustmentlist,
              ledgeritemlist: lists.ledgeritemlist,
              salespurchaseledgers: lists.salespurchaseledgers,
              Navigation: buildNavObject("EDIT", () => { }),
            };
          });
          continue;
        } else if (controllerName === "VoucherController" && shortFn === "Cancel") {
          setScope((prev) => ({
            ...prev,
            ShowNew: !prev.ShowNew,
            ShowSearch: Boolean(prev.ShowNew),
            ShowPrint: false,
            SearchCondition: { ...(prev.SearchCondition || {}), id: 0 },
            Navigation: buildNavObject(prev.ShowNew ? "SEARCH" : "EDIT", () => { }),
          }));
          continue;
        } else if (controllerName === "VoucherController" && shortFn === "VoucherTypeChanged") {
          const isEntry = Boolean(args[0]);
          const vtid = args[1];
          setScope((prev) => {
            const vtList: any[] = prev.refvouchertypelist || [];
            const matched = vtList.find((x) => String(x.id) === String(vtid));
            const typeId = matched ? Number(matched.typeid) : -1;
            if (!isEntry) {
              return {
                ...prev,
                SearchCondition: { ...(prev.SearchCondition || {}), vouchertypeid: vtid ?? "", vouchertype: matched ? typeId : "" },
              };
            }
            const lists = loadVoucherLedgerLists(typeId, prev.allledgerlist || []);
            const isParty = typeId === 14 || typeId === 18 || typeId === 33 || (typeId >= 3 && typeId <= 6);
            const curV = { ...(prev.Voucher || {}), vouchertype: typeId, vouchertypeid: vtid, crdr: lists.crdr };
            const ptObj = (prev.PurchaseType || []).find((p: any) => String(p.id) === String(curV.purchasetypeid));
            const itemwise = Boolean(ptObj?.additionalinfo?.voucherconfig?.itemwise);
            curV.attributes = {
              ...(curV.attributes || {}),
              hasrcm: Boolean(ptObj?.additionalinfo?.voucherconfig?.gstrcm),
              ...(Number(curV.id || 0) === 0 ? { dtds: false, dgst: false } : {}),
            };
            const recomputed = computeVoucherGstAndTotals(curV, prev.allledgerlist || []);
            return {
              ...prev,
              Voucher: recomputed,
              IsPartyLedger: isParty,
              ItemwisePurchase: itemwise,
              adjustmentlist: lists.adjustmentlist,
              ledgeritemlist: lists.ledgeritemlist,
              salespurchaseledgers: lists.salespurchaseledgers,
            };
          });
          continue;
        } else if (controllerName === "VoucherController" && shortFn === "PurchaeTypeChanged") {
          setScope((prev) => {
            const curV = { ...(prev.Voucher || {}) };
            const ptObj = (prev.PurchaseType || []).find((p: any) => String(p.id) === String(curV.purchasetypeid));
            const itemwise = Boolean(ptObj?.additionalinfo?.voucherconfig?.itemwise);
            curV.attributes = { ...(curV.attributes || {}), hasrcm: Boolean(ptObj?.additionalinfo?.voucherconfig?.gstrcm) };
            return {
              ...prev,
              ItemwisePurchase: itemwise,
              Voucher: computeVoucherGstAndTotals(curV, prev.allledgerlist || []),
            };
          });
          continue;
        } else if (controllerName === "VoucherController" && (shortFn === "SetInterstate" || shortFn === "setadjustmentledgertype")) {
          setScope((prev) => {
            const curV = { ...(prev.Voucher || {}) };
            const adj = (prev.adjustmentlist || []).find((l: any) => String(l.id) === String(curV.adjustmentledgerid));
            const comp = (prev.Company || []).find((c: any) => String(c.id) === String(curV.companyid));
            const compTin = String(comp?.tinanddate || comp?.gstno || "");
            const adjGst = String(adj?.gstno || "");
            curV.isinterstate = Boolean(compTin && adjGst && compTin.slice(0, 2) !== adjGst.slice(0, 2));
            if (adj?.billwise) curV.bwise = adj.typeid;
            curV.attributes = { ...(curV.attributes || {}), ledgertype: adj?.typeid ?? 0 };
            return {
              ...prev,
              AdjustmentLedgerType: adj ? Number(adj.typeid || -1) : -1,
              VoucherGSTNo: adjGst,
              ShowVoucherGSTNo: Boolean(adjGst),
              Voucher: computeVoucherGstAndTotals(curV, prev.allledgerlist || []),
            };
          });
          continue;
        } else if (controllerName === "VoucherController" && shortFn === "LedgerChanged") {
          const cur = scopeRef.current;
          if (String(cur.Voucheritems?.ledgerid) === "-1") {
            invokeAction("Save()");
            continue;
          }
          setScope((prev) => {
            const vi = { ...(prev.Voucheritems || {}) };
            const ldg = (prev.ledgeritemlist || []).find((l: any) => String(l.id) === String(vi.ledgerid));
            let nextAmt = vi.amount;
            if (ldg) {
              if (Number(ldg.typeid) === 30) {
                const s = (prev.Voucher?.voucheritems || []).reduce((acc: number, it: any) => acc + (Number(it.amount || 0) || 0), 0);
                nextAmt = String(Math.round((Math.round(s) - s) * 100) / 100);
              } else if (Number(ldg.typeid) === 16 && Number(ldg.taxpercentage || 0) > 0) {
                let nonTax = 0;
                let taxSum = 0;
                for (const it of prev.Voucher?.voucheritems || []) {
                  const refL = (prev.ledgeritemlist || []).find((l: any) => String(l.id) === String(it.ledgerid));
                  if (Number(refL?.typeid) === 16) taxSum += Number(it.amount || 0) || 0;
                  else nonTax += Number(it.amount || 0) || 0;
                }
                const pct = Number(ldg.taxpercentage || 0);
                if ([3, 4, 5].includes(Number(ldg.taxmode))) nextAmt = String(Math.round(((nonTax * pct) / 100) * 100) / 100);
                else if (Number(ldg.taxmode) === 2) nextAmt = String(Math.round(((taxSum * pct) / 100) * 100) / 100);
              }
            }
            return {
              ...prev,
              LedgerType: ldg?.typeid || 0,
              LedgerGSTNo: ldg?.gstno || "",
              ShowLedgerGSTNo: Boolean(ldg?.gstno),
              Voucheritems: { ...vi, amount: nextAmt },
            };
          });
          continue;
        } else if (controllerName === "VoucherController" && shortFn === "VoucheritemsAmount") {
          setScope((prev) => {
            const vi = { ...(prev.Voucheritems || {}) };
            const r = Number(vi.rate || 0) || 0;
            const q = Number(vi.qty || 0) || 0;
            return { ...prev, Voucheritems: { ...vi, amount: Math.round(q * r * 100) / 100 } };
          });
          continue;
        } else if (controllerName === "VoucherController" && shortFn === "AddItem") {
          const cur = scopeRef.current;
          const vi = cur.Voucheritems || {};
          const amt = parseFloat(String(vi.amount ?? ""));
          if (Number.isNaN(amt)) {
            notify("Please enter the amount", "info");
            continue;
          }
          const ldg = (cur.allledgerlist || []).find((l: any) => String(l.id) === String(vi.ledgerid));
          if (!ldg) {
            notify("Please select the ledger", "info");
            continue;
          }
          const curItems: any[] = cur.Voucher?.voucheritems || [];
          if (Number(ldg.typeid) === 16) {
            if (curItems.some((x) => String(x.ledgerid) === String(vi.ledgerid))) {
              notify(`${ldg.displayname} already added.`, "info");
              continue;
            }
            if ([3, 4, 5].includes(Number(ldg.taxmode)) && curItems.length === 0) {
              notify("Tax can't be added as first item", "info");
              continue;
            }
          }
          const todayIso = new Date().toISOString().slice(0, 10);
          const newEntry = {
            ledgerid: ldg.id,
            amount: amt,
            rate: parseFloat(String(vi.rate || 0)) || 0,
            qty: parseFloat(String(vi.qty || 0)) || 0,
            attributes: {
              customerid: ldg.customerid || 0,
              supplierid: ldg.supplierid || 0,
              ledgertype: ldg.typeid,
              hasgst: Boolean(ldg.attributes?.hasgst),
              hastds: Boolean(ldg.attributes?.hastds),
              ledgertdsid: ldg.attributes?.ledgertdsid || 0,
              banktransfermode: vi.attributes?.banktransfermode || "",
              bankreference: vi.attributes?.bankreference || "",
              bankdate: vi.attributes?.bankdate || todayIso,
            },
            isactive: true,
            iscredit: false,
            version: 1,
          };
          setScope((prev) => {
            const curV = { ...(prev.Voucher || {}), voucheritems: [...(prev.Voucher?.voucheritems || []), newEntry] };
            return {
              ...prev,
              Voucher: computeVoucherGstAndTotals(curV, prev.allledgerlist || []),
              Voucheritems: createEmptyVoucherItem(todayIso),
              LedgerGSTNo: "",
              ShowLedgerGSTNo: false,
            };
          });
          continue;
        } else if (controllerName === "VoucherController" && shortFn === "ManageItem") {
          const mode = String(args[0] || "");
          const itemArg = args[1];
          setScope((prev) => {
            const list = [...(prev.Voucher?.voucheritems || [])];
            const idx = list.indexOf(itemArg);
            if (idx >= 0) list.splice(idx, 1);
            const curV = { ...(prev.Voucher || {}), voucheritems: list };
            return {
              ...prev,
              Voucheritems: mode === "Edit" && itemArg ? { ...itemArg } : prev.Voucheritems,
              Voucher: computeVoucherGstAndTotals(curV, prev.allledgerlist || []),
            };
          });
          continue;
        } else if (controllerName === "VoucherController" && shortFn === "ChangeTaxStatus") {
          const kind = String(args[0] || "");
          const flag = Boolean(args[1]);
          setScope((prev) => {
            const curV = { ...(prev.Voucher || {}) };
            curV.attributes = {
              ...(curV.attributes || {}),
              ...(kind === "TDS" ? { dtds: flag } : {}),
              ...(kind === "GST" ? { dgst: flag } : {}),
            };
            return { ...prev, Voucher: computeVoucherGstAndTotals(curV, prev.allledgerlist || []) };
          });
          continue;
        } else if (controllerName === "VoucherController" && (shortFn === "PrintVoucher" || shortFn === "PrintSelectedVouchers")) {
          const target = args[0] && typeof args[0] === "object" ? args[0] : scopeRef.current.LastVoucher || scopeRef.current.Voucher;
          notify(`Prepared print for voucher ${target?.voucherno || args[0] || ""}`, "info");
          continue;
        } else if (controllerName === "VoucherController" && shortFn === "ManageSearchItem") {
          const mode = String(args[0] || "");
          const row = args[1];
          if (mode === "Delete" && row?.id) {
            if (!window.confirm(`Do you want to delete ${row.ledger || row.voucherno || "this voucher"}?`)) continue;
            setGridLoading(true);
            try {
              await apiClient.quantoService("VoucherService", "Delete", { Item: { id: row.id } });
              const rawRows = await apiClient.quantoService("VoucherService", "Search", { Item: scopeRef.current.SearchCondition || {} });
              const curS = scopeRef.current;
              const nextRows = Array.isArray(rawRows)
                ? buildVoucherSearchRows(rawRows, curS.allledgerlist || [], curS.PurchaseType || [], curS.Location || [], curS.refvouchertypelist || [], curS.ExpandedVoucherIds || {})
                : [];
              setScope((prev) => ({ ...prev, SearchResult: nextRows, List: nextRows }));
              notify("Successfully deleted voucher", "info");
            } catch (err: any) {
              notify(err?.message || "Delete failed", "error");
            } finally {
              setGridLoading(false);
            }
          } else if (mode === "Edit" && row?.id) {
            setGridLoading(true);
            try {
              const found = await apiClient.quantoService("VoucherService", "Search", { Item: { id: row.id } });
              if (Array.isArray(found) && found.length === 1) {
                const loaded = found[0];
                const curS = scopeRef.current;
                const lists = loadVoucherLedgerLists(loaded.vouchertype, curS.allledgerlist || []);
                const adj = lists.adjustmentlist.find((l: any) => String(l.id) === String(loaded.adjustmentledgerid));
                const vHydrated = computeVoucherGstAndTotals(
                  {
                    ...loaded,
                    voucherdate: toInputDate(loaded.voucherdate) || loaded.voucherdate,
                    vouchertypeid: loaded.vouchertypeid <= 0 && loaded.vouchertype > 0 ? -loaded.vouchertype : loaded.vouchertypeid,
                    crdr: loaded.adjustmentcredit ? 1 : 2,
                  },
                  curS.allledgerlist || []
                );
                setScope((prev) => ({
                  ...prev,
                  Voucher: vHydrated,
                  Voucheritems: createEmptyVoucherItem(new Date().toISOString().slice(0, 10)),
                  ShowNew: true,
                  ShowSearch: false,
                  AdjustmentLedgerType: adj ? Number(adj.typeid || -1) : -1,
                  VoucherGSTNo: adj?.gstno || "",
                  ShowVoucherGSTNo: Boolean(adj?.gstno),
                  IsPartyLedger: [14, 18, 33, 3, 4, 5, 6].includes(Number(loaded.vouchertype)),
                  adjustmentlist: lists.adjustmentlist,
                  ledgeritemlist: lists.ledgeritemlist,
                  salespurchaseledgers: lists.salespurchaseledgers,
                  Navigation: buildNavObject("EDIT", () => { }),
                }));
                notify(`Loaded voucher ${loaded.voucherno || ""}`, "info");
              }
            } catch (err: any) {
              notify(err?.message || "Failed to load voucher", "error");
            } finally {
              setGridLoading(false);
            }
          }
          continue;
        } else if (controllerName === "PettiCashManagementController" && shortFn === "ShowLedgerCreation") {
          setScope((prev) => ({
            ...prev,
            LedgerDialogOpen: true,
            LedgerDraft: {
              id: 0,
              typeid: 17,
              displayname: "",
              contactperson: "",
              contactnumber: "",
              emailid: "",
              gstno: "",
              hsncode: "",
            },
          }));
          continue;
        } else if (controllerName === "PettiCashManagementController" && shortFn === "SearchPettyCash") {
          const cur = scopeRef.current;
          const sc = cur.SearchCondition || {};
          if (!sc.ledgerid || Number(sc.ledgerid) === 0) {
            notify("Please select Cash Ledger", "info");
            continue;
          }
          setGridLoading(true);
          try {
            const payloadItem = {
              ...sc,
              id: args[0] && Number(args[0]) > 0 ? Number(args[0]) : 0,
              attributes: { counterid: sc.counterid || 0 },
            };
            const res: any = await apiClient.quantoService("VoucherService", "SearchPettyCash", {
              Item: payloadItem,
            });
            const vObj = res?.voucher || { voucheritems: [] };
            const itemsList = Array.isArray(vObj.voucheritems) ? vObj.voucheritems : [];
            const openingBase = Number(res?.opening || 0) + Number(res?.cashwithdraw || 0) - Number(res?.cashdeposit || 0) + Number(res?.cashincome || 0) - Number(res?.cashexpense || 0);
            const totals = computePettyCashTotalsFromItems(
              openingBase,
              Number(res?.cashwithdraw || 0),
              Number(res?.cashdeposit || 0),
              Number(res?.cashincome || 0),
              Number(res?.cashexpense || 0),
              itemsList
            );
            setScope((prev) => ({
              ...prev,
              AllowEnter: true,
              Voucher: { ...vObj, voucheritems: itemsList },
              SearchCondition: {
                ...(prev.SearchCondition || {}),
                voucherdate: vObj.voucherdate || sc.voucherdate || new Date().toISOString().slice(0, 10),
                employeeid: vObj.employeeid || sc.employeeid || "",
                yesterdayopening: Number(res?.opening || 0),
                opening: openingBase,
                ...totals,
              },
            }));
            notify("Petty cash register loaded", "info");
          } catch (err: any) {
            notify(err?.message || "Failed to load petty cash", "error");
          } finally {
            setGridLoading(false);
          }
          continue;
        } else if (controllerName === "PettiCashManagementController" && shortFn === "SavePettyCash") {
          const cur = scopeRef.current;
          const sc = cur.SearchCondition || {};
          const v = { ...(cur.Voucher || { voucheritems: [] }) };
          v.adjustmentledgerid = sc.ledgerid;
          v.locationid = sc.locationid;
          v.employeeid = sc.employeeid;
          v.companyid = sc.companyid;
          v.attributes = { ...(v.attributes || {}), counterid: sc.counterid || 0 };
          v.voucherdate = sc.voucherdate || new Date().toISOString().slice(0, 10);
          v.sourceid = 1;
          let tot = 0;
          let adjCredit = true;
          for (const vi of v.voucheritems || []) {
            tot += vi.iscredit ? -(Number(vi.amount || 0) || 0) : Number(vi.amount || 0) || 0;
          }
          if (tot < 0) {
            tot = Math.abs(tot);
            adjCredit = false;
          }
          v.amount = tot;
          v.adjustmentcredit = adjCredit;
          try {
            const saved: any = await apiClient.quantoService("VoucherService", "SavePettyCash", { Item: v });
            notify("PettyCash Saved Successfully!", "success");
            setScope((prev) => ({
              ...prev,
              Voucher: { ...saved, voucheritems: saved?.voucheritems || v.voucheritems || [] },
            }));
          } catch (err: any) {
            notify(err?.message || "Save failed", "error");
          }
          continue;
        } else if (controllerName === "PettiCashManagementController" && shortFn === "ledgerchanged") {
          setScope((prev) => {
            const ldg = (prev.AllLedgers || []).find((l: any) => String(l.id) === String(prev.vouchertransaction?.ledgerid));
            return {
              ...prev,
              IsBankTransaction: Boolean(ldg && (Number(ldg.typeid) === 7 || Number(ldg.typeid) === 19)),
            };
          });
          continue;
        } else if (controllerName === "PettiCashManagementController" && (shortFn === "AddVoucherTransaction" || shortFn === "Focuscrdr")) {
          if (shortFn === "Focuscrdr" && String(args[0] || "") === "all") continue;
          const cur = scopeRef.current;
          if (!cur.Voucher) {
            notify("Please create voucher by click (+) button", "info");
            continue;
          }
          const vt = cur.vouchertransaction || {};
          const ldg = (cur.AllLedgers || []).find((l: any) => String(l.id) === String(vt.ledgerid));
          if (!ldg) {
            if (shortFn === "AddVoucherTransaction") notify("Please select the ledger", "info");
            continue;
          }
          const cr = parseFloat(String(vt.credit || 0)) || 0;
          const dr = parseFloat(String(vt.debit || 0)) || 0;
          if (cr > 0 && dr > 0) {
            notify("Can't allow credit / debit at the same time", "info");
            continue;
          }
          if (cr === 0 && dr === 0) {
            if (shortFn === "AddVoucherTransaction") notify("Please enter either credit or debit", "info");
            continue;
          }
          const isCr = cr > 0;
          const amt = isCr ? cr : dr;
          const newItem = {
            ledgerid: ldg.id,
            amount: amt,
            isactive: true,
            version: 1,
            iscredit: isCr,
            attributes: { ledgertype: ldg.typeid, narration: vt.narration || "" },
          };
          setScope((prev) => {
            const nextItems = [...(prev.Voucher?.voucheritems || []), newItem];
            const sc = prev.SearchCondition || {};
            const totals = computePettyCashTotalsFromItems(Number(sc.opening || 0), 0, 0, 0, 0, nextItems);
            return {
              ...prev,
              Voucher: { ...(prev.Voucher || {}), voucheritems: nextItems },
              vouchertransaction: { id: 0, ledgerid: vt.ledgerid, narration: "", debit: 0, credit: 0 },
              SearchCondition: { ...sc, ...totals },
            };
          });
          continue;
        } else if (controllerName === "PettiCashManagementController" && shortFn === "Report") {
          const modeArg = String(args[0] || "detail");
          if (modeArg === "pdf") {
            notify("Prepared Petty Cash PDF report", "info");
            continue;
          }
          const cur = scopeRef.current;
          const sc = { ...(cur.SearchCondition || {}), type: modeArg };
          setGridLoading(true);
          try {
            const res: any = await apiClient.quantoService("VoucherService", "SearchPettyCashReport", { Item: sc });
            const openingVal = Number(res?.opening || 0);
            const cashDep = Number(res?.cashdeposit || 0);
            const cashWith = Number(res?.cashwithdraw || 0);
            const cashInc = Number(res?.cashincome || 0);
            const cashExp = Number(res?.cashexpense || 0);
            const closingVal = openingVal + (cashInc + cashWith) - (cashDep + cashExp);
            setScope((prev) => ({
              ...prev,
              CanDownload: true,
              SearchCondition: sc,
              ReportItems: Array.isArray(res?.items) ? res.items : [],
              Report: {
                yesterdayopening: Math.abs(openingVal),
                yesterdayopeningcrdr: openingVal >= 0 ? "Cr" : "Dr",
                cashdeposit: cashDep,
                cashwithdraw: cashWith,
                cashincome: cashInc,
                cashexpense: cashExp,
                closing: Math.abs(closingVal),
                closingcrdr: closingVal >= 0 ? "Cr" : "Dr",
              },
            }));
          } catch (err: any) {
            notify(err?.message || "Failed to load report", "error");
          } finally {
            setGridLoading(false);
          }
          continue;
        } else if (controllerName === "ChequeBoxController" && shortFn === "SwitchPanel") {
          setScope((prev) => ({
            ...prev,
            ShowSearch: !prev.ShowSearch,
            ChequeBox: createEmptyChequeBox(),
          }));
          continue;
        } else if (controllerName === "ChequeBoxController" && shortFn === "Clear") {
          setScope((prev) => ({
            ...prev,
            ChequeBox: createEmptyChequeBox(),
          }));
          continue;
        } else if (controllerName === "ChequeBoxController" && shortFn === "SearchChequeList") {
          setGridLoading(true);
          try {
            const rows: any = await apiClient.quantoService("BankchequetransactionService", "Search", {
              Item: scopeRef.current.SearchCondition || {},
            });
            setScope((prev) => ({
              ...prev,
              ChequeGridVisible: true,
              SearchResult: Array.isArray(rows) ? rows : [],
            }));
          } catch (err: any) {
            notify(err?.message || "Search failed", "error");
          } finally {
            setGridLoading(false);
          }
          continue;
        } else if (controllerName === "ChequeBoxController" && shortFn === "ManageList") {
          const target = args[0] || {};
          const nextStatus = Number(args[1] ?? 0);
          try {
            const updated: any = await apiClient.quantoService("BankchequetransactionService", "Update", {
              Item: { ...target, status: nextStatus },
            });
            setScope((prev) => ({
              ...prev,
              SearchResult: (prev.SearchResult || []).map((r: any) =>
                String(r.id) === String(target.id) ? { ...r, ...(updated || {}), status: nextStatus } : r
              ),
            }));
            notify("Cheque status updated", "info");
          } catch (err: any) {
            notify(err?.message || "Failed to update cheque status", "error");
          }
          continue;
        } else if (controllerName === "ChequeBoxController" && shortFn === "ChangeStatus") {
          const nextStatus = Number(args[0] ?? 2);
          const ids = selectedGridRows.map((r) => r.id).filter(Boolean);
          if (ids.length === 0) continue;
          try {
            await apiClient.quantoService("BankchequetransactionService", "ChangeStatus", {
              Item: { ids, status: nextStatus },
            });
            const idSet = new Set(ids.map((x) => String(x)));
            setScope((prev) => ({
              ...prev,
              SearchResult: (prev.SearchResult || []).map((r: any) =>
                idSet.has(String(r.id)) ? { ...r, status: nextStatus } : r
              ),
            }));
            notify(`Updated ${ids.length} cheque(s)`, "success");
          } catch (err: any) {
            notify(err?.message || "Bulk status update failed", "error");
          }
          continue;
        } else if (
          controllerName === "ChequeBoxController" &&
          (shortFn === "Download" || shortFn === "Print" || shortFn === "ChequePDFDownload")
        ) {
          if (shortFn === "Download" && selectedGridRows.length > 0) {
            exportRowsToCsv(
              "cheque-book.csv",
              ["ledgername", "chequeno", "chequedate", "accountname", "amount", "status"],
              selectedGridRows.map((r) => [r.ledgername || "", r.chequeno || "", r.chequedate || "", r.accountname || "", r.amount || 0, r.status ?? 0])
            );
          } else {
            notify(`Prepared ${shortFn} for ${selectedGridRows.length} selected cheque(s)`, "info");
          }
          continue;
        } else if (controllerName === "DayBookController" && shortFn === "SearchDaybook") {
          setGridLoading(true);
          try {
            const cur = scopeRef.current;
            const sc = cur.SearchCondition || {};
            const rawDb: any = await apiClient.quantoService("VoucherService", "SearchDayBook", { Item: sc });
            const built = buildDayBookState(rawDb, cur.refvouchertypelist || [], cur.ExpandedDaybookIds || {});
            setScope((prev) => ({
              ...prev,
              ...built,
              ShowLedgerPrint: Boolean(sc.ledgerid && Number(sc.ledgerid) > 0),
            }));
          } catch (err: any) {
            notify(err?.message || "Daybook search failed", "error");
          } finally {
            setGridLoading(false);
          }
          continue;
        } else if (controllerName === "DayBookController" && shortFn === "PrintLedger") {
          notify("Prepared Ledger PDF print preview", "info");
          continue;
        } else if (controllerName === "TrailBalanceController" && shortFn === "SearchTrailBalance") {
          setGridLoading(true);
          try {
            const cur = scopeRef.current;
            const sc = cur.SearchCondition || {};
            const rawTb: any = await apiClient.quantoService("VoucherService", "TrialBalance", { Item: sc });
            const built = buildTrialBalanceState(rawTb, {});
            setScope((prev) => ({
              ...prev,
              ExpandedTrialBalanceIds: {},
              ...built,
            }));
          } catch (err: any) {
            notify(err?.message || "Trial Balance search failed", "error");
          } finally {
            setGridLoading(false);
          }
          continue;
        } else if (controllerName === "TallyIntegrationController") {
          const cur = scopeRef.current;
          const sc = cur.SearchCondition || {};
          const tallySearchMap: Record<string, { ep: string; sumFirstLedgerOnly: boolean }> = {
            SearchPurchase: { ep: "CreatePurchaseVouchers", sumFirstLedgerOnly: true },
            SearchPayment: { ep: "CreatePaymentVouchers", sumFirstLedgerOnly: true },
            SearchBOMPurchase: { ep: "CreateBOMPurchaseVouchers", sumFirstLedgerOnly: true },
            SearchPurchaseReturn: { ep: "CreatePurchaseReturnVouchers", sumFirstLedgerOnly: false },
            SearchBOMPurchaseReturn: { ep: "CreateBOMPurchaseReturnVouchers", sumFirstLedgerOnly: false },
            SearchCreditPayment: { ep: "CreateCreditPaymentVouchers", sumFirstLedgerOnly: false },
            SearchPettyCash: { ep: "CreatePettycashVouchers", sumFirstLedgerOnly: false },
            SearchSales: { ep: "CreateSalesVouchers", sumFirstLedgerOnly: false },
          };
          if (shortFn === "ChangeReport") {
            setScope((prev) => ({
              ...prev,
              PurchaseResult: [],
              PurchaseReturnResult: [],
              SalesResult: [],
              Vouchers: [],
              ledgers: [],
              narration: "",
              totalvalue: 0,
              selectall: false,
            }));
            continue;
          }
          if (shortFn === "LocationChanged") {
            const locId = cur.reporttype === "PURCHASE" ? sc.entrylocationid : sc.locationid;
            const locObj = (cur.AllLocation || cur.Location || []).find((l: any) => String(l.id) === String(locId));
            const tCfg = locObj?.additionalinfo?.locationconfig;
            setScope((prev) => {
              const nextCv = { ...(prev.CurrentVoucher || {}) };
              if (tCfg?.tallycompany) nextCv.company = tCfg.tallycompany;
              if (tCfg?.tallyserver && String(tCfg.tallyserver).includes(":")) {
                const [m, p] = String(tCfg.tallyserver).split(":");
                nextCv.machine = m;
                nextCv.port = p;
              }
              return { ...prev, CurrentVoucher: nextCv };
            });
            continue;
          }
          if (shortFn === "selectallchanged") {
            const checked = Boolean(args[0] ?? cur.selectall);
            setScope((prev) => ({
              ...prev,
              selectall: checked,
              Vouchers: (prev.Vouchers || []).map((v: any) => ({ ...v, selected: checked })),
            }));
            continue;
          }
          if (shortFn === "ShowLedgers") {
            const itemObj = (args[0] && typeof args[0] === "object" ? args[0] : localVars.item) || {};
            setScope((prev) => ({
              ...prev,
              ledgers: Array.isArray(itemObj.ledgers) ? itemObj.ledgers : [],
              narration: String(itemObj.narration || ""),
              SelectedTallyVoucher: itemObj,
            }));
            continue;
          }
          if (shortFn === "ShowCustomerDialog") {
            try {
              const custList = await apiClient.quantoService("ReferencelistService", "CUSTOMER", {});
              setScope((prev) => ({
                ...prev,
                PopupList: Array.isArray(custList) ? custList : [],
                name: sc.customername || "",
                contactno: "",
                area: "",
                gstno: "",
                hasgst: false,
              }));
            } catch {
              setScope((prev) => ({ ...prev, PopupList: [] }));
            }
            setActiveDialogId("SearchCustomer");
            continue;
          }
          if (shortFn === "Transfer2Tally" || shortFn === "Transfer2Tally4Delete") {
            const selectedVouchers = (cur.Vouchers || []).filter((v: any) => v.selected);
            if (selectedVouchers.length === 0) {
              notify("Please select at least one voucher to transfer", "error");
              continue;
            }
            try {
              const ep = shortFn === "Transfer2Tally4Delete" ? "Transfer2Tally4Delete" : "Transfer2Tally";
              const res: any = await apiClient.quantoService("TallyService", ep, {
                item: {
                  company: cur.CurrentVoucher?.company || "",
                  machine: cur.CurrentVoucher?.machine || "",
                  port: cur.CurrentVoucher?.port || "",
                  vouchers: selectedVouchers,
                },
              });
              notify(res?.message || "Transfer success", "info");
            } catch (err: any) {
              notify(err?.message || "Transfer failed", "error");
            }
            continue;
          }
          const searchSpec = tallySearchMap[shortFn];
          if (searchSpec) {
            try {
              const res: any = await apiClient.quantoService("TallyService", searchSpec.ep, {
                item: sc,
              });
              const vList: any[] = Array.isArray(res?.vouchers)
                ? res.vouchers.map((v: any) => ({ ...v, selected: v.selected !== false }))
                : [];
              let tot = 0;
              for (const v of vList) {
                const ldgs = Array.isArray(v.ledgers) ? v.ledgers : [];
                if (searchSpec.sumFirstLedgerOnly) {
                  tot += Number(ldgs[0]?.Value || 0);
                } else {
                  for (const lv of ldgs) {
                    if (Number(lv?.Value || 0) > 0) tot += Number(lv.Value || 0);
                  }
                }
              }
              setScope((prev) => ({
                ...prev,
                CurrentVoucher: res || prev.CurrentVoucher,
                Vouchers: vList,
                totalvalue: tot,
                selectall: vList.length > 0,
                ledgers: vList[0]?.ledgers || [],
                narration: vList[0]?.narration || "",
              }));
              if (vList.length === 0) {
                notify("No vouchers found for selected criteria", "info");
              }
            } catch (err: any) {
              notify(err?.message || "Tally search failed", "error");
            }
            continue;
          }
        } else if (controllerName === "CompanyController") {
          const cur = scopeRef.current;
          if (shortFn === "ShowAllCompany" || shortFn === "Search") {
            try {
              const cRes: any = await apiClient.quantoService("CompanyService", "Search", {
                Item: cur.SearchCondition || {},
              });
              const rows = Array.isArray(cRes) ? cRes : [];
              setScope((prev) => ({
                ...prev,
                SearchResult: rows,
              }));
            } catch (err: any) {
              notify(err?.message || "Failed to load companies", "error");
            }
            continue;
          }
          if (shortFn === "ShowTallyConfig") {
            const clicked = (args[0] && typeof args[0] === "object" ? args[0] : localVars.item) || {};
            setScope((prev) => {
              const nextList = (prev.SearchResult || []).map((v: any) => ({
                ...v,
                style:
                  String(v.id) === String(clicked.id)
                    ? { "background-color": "lightgrey", color: "orangered" }
                    : {},
              }));
              const chosen = nextList.find((v: any) => String(v.id) === String(clicked.id)) || clicked;
              return {
                ...prev,
                SearchResult: nextList,
                Company: {
                  ...chosen,
                  tallyconfig: {
                    companyname: "",
                    machine: "",
                    port: "",
                    configuration: {},
                    ...(chosen.tallyconfig || {}),
                  },
                },
                tallyconfigtype: "PURCHASE",
              };
            });
            continue;
          }
          if (shortFn === "Save") {
            const comp = { ...(cur.Company || {}) };
            if (!comp || !String(comp.name || "").trim()) {
              notify("Please select a company and fill out companyname", "error");
              continue;
            }
            let portalRecords = Array.isArray(cur.SearchResult) && cur.SearchResult.length > 0 ? cur.SearchResult : [];
            if (portalRecords.length === 0) {
              try {
                const liveCos = await apiClient.quantoRef("COMPANY");
                if (Array.isArray(liveCos)) portalRecords = liveCos;
              } catch {
                portalRecords = [];
              }
            }
            const portalGstins = extractPortalGstinsFromRecords(portalRecords, comp.id);
            const rawCompGst = comp.tinanddate ?? comp.gstno ?? "";
            const gstCheck = validateGstinWithPortal(rawCompGst, portalGstins, true);
            if (!gstCheck.valid) {
              setScope((prev) => ({ ...prev, ErrorMessage: gstCheck.error }));
              notify(gstCheck.error, "error");
              continue;
            }
            comp.tinanddate = gstCheck.normalized;
            comp.gstno = gstCheck.normalized;
            try {
              const saved: any = await apiClient.quantoService("CompanyService", "Save", {
                Item: comp,
                securitytoken: "String content",
              });
              if (saved && saved.id > 0) {
                refCache.clear();
                clearDraftForRoute(activeRouteRef.current);
                let freshCompanyRows: any[] | null = null;
                try {
                  const resList = await apiClient.quantoService("CompanyService", "Search", cur.SearchCondition || {});
                  if (Array.isArray(resList)) freshCompanyRows = resList;
                } catch {
                  freshCompanyRows = null;
                }
                const wasEditComp = Number(comp.id || 0) > 0;
                const matchedFresh = freshCompanyRows?.find((v: any) => String(v.id) === String(saved.id));
                const styledSaved = {
                  ...(matchedFresh || saved),
                  style: { "background-color": "lightgrey", color: "orangered" },
                };
                markCleanOnNextRenderRef.current = true;
                notify("Company Saved Successfully.!", "success");
                setScope((prev) => {
                  const prevRows = freshCompanyRows
                    ? freshCompanyRows.map((v: any) =>
                      String(v.id) === String(saved.id) ? styledSaved : v
                    )
                    : Array.isArray(prev.SearchResult)
                      ? [...prev.SearchResult]
                      : [];
                  if (!freshCompanyRows) {
                    const existingIdx = prevRows.findIndex((v: any) => String(v.id) === String(saved.id));
                    if (existingIdx >= 0) prevRows[existingIdx] = styledSaved;
                    else prevRows.push(styledSaved);
                  }
                  return {
                    ...prev,
                    ErrorMessage: "",
                    Company: wasEditComp ? styledSaved : { id: 0, name: "", code: "" },
                    SearchResult: prevRows,
                    List: prevRows,
                  };
                });
                void syncFromApi?.();
              } else {
                const errMsg = saved?.ErrorMessage || "Failed to save configuration";
                setScope((prev) => ({ ...prev, ErrorMessage: errMsg }));
                notify(errMsg, "error");
              }
            } catch (err: any) {
              const errMsg = err?.message || "Save failed";
              setScope((prev) => ({ ...prev, ErrorMessage: errMsg }));
              notify(errMsg, "error");
            }
            continue;
          }
          if (shortFn === "New") {
            setScope((prev) => ({
              ...prev,
              ErrorMessage: "",
              Company: {
                id: 0,
                name: "",
                code: "",
                billingname: "",
                contactno: "",
                contactperson: "",
                address: "",
                pincode: "",
                emailid: "",
                tinanddate: "",
                gstno: "",
                servers: [],
                tallyconfig: { companyname: "", machine: "", port: "", configuration: {} },
              },
              ShowSearch: false,
              ShowNew: true,
              Navigation: buildNavObject("EDIT", (nm) =>
                setScope((p2) => ({ ...p2, ShowSearch: nm === "SEARCH", ShowNew: nm === "EDIT" }))
              ),
            }));
            continue;
          }
          if (shortFn === "ManageSearchItem") {
            const actType = String(args[0] || "Edit").toLowerCase();
            const row = (args[1] && typeof args[1] === "object" ? args[1] : localVars.item) || {};
            if (actType === "delete" && row.id) {
              if (!window.confirm(`Delete company ${row.name || row.id}?`)) continue;
              try {
                await apiClient.quantoService("CompanyService", "Delete", { Item: { id: row.id } });
                setScope((prev) => ({
                  ...prev,
                  SearchResult: (prev.SearchResult || []).filter((r: any) => String(r.id) !== String(row.id)),
                }));
                notify("Company deleted", "info");
              } catch (err: any) {
                notify(err?.message || "Delete failed", "error");
              }
              continue;
            }
            if (row && typeof row === "object") {
              setScope((prev) => ({
                ...prev,
                ErrorMessage: "",
                Company: {
                  ...row,
                  servers: Array.isArray(row.servers) ? row.servers : [],
                  tallyconfig: {
                    companyname: "",
                    machine: "",
                    port: "",
                    configuration: {},
                    ...(row.tallyconfig || {}),
                  },
                },
                ShowSearch: false,
                ShowNew: true,
                Navigation: buildNavObject("EDIT", (nm) =>
                  setScope((p2) => ({ ...p2, ShowSearch: nm === "SEARCH", ShowNew: nm === "EDIT" }))
                ),
              }));
              notify(`Loaded company ${row.name || ""}`, "info");
            }
            continue;
          }
          if (shortFn === "AddServer") {
            setScope((prev) => ({
              ...prev,
              Company: {
                ...(prev.Company || {}),
                servers: [...(prev.Company?.servers || []), { ipaddress: "", isprimary: false }],
              },
            }));
            continue;
          }
          if (shortFn === "RemoveServer") {
            const targetSrv = args[0] ?? localVars.item;
            setScope((prev) => ({
              ...prev,
              Company: {
                ...(prev.Company || {}),
                servers: (prev.Company?.servers || []).filter((s: any) => s !== targetSrv),
              },
            }));
            continue;
          }
          if (shortFn === "SearchCode") {
            const codeKind = Number(args[0] || 1);
            try {
              if (codeKind === 1) {
                const sups = await apiClient.quantoRef("SUPPLIER");
                const cVal = String(cur.Company?.company_as_suppliercode || "").trim().toLowerCase();
                const hit = (Array.isArray(sups) ? sups : []).find(
                  (s: any) => String(s.code || "").toLowerCase() === cVal || String(s.name || "").toLowerCase() === cVal
                );
                setScope((prev) => ({
                  ...prev,
                  Company: { ...(prev.Company || {}), suppliername: hit?.name || prev.Company?.suppliername || "" },
                }));
              } else {
                const custs = await apiClient.quantoRef("CUSTOMER");
                const cVal = String(cur.Company?.company_as_customercode || "").trim().toLowerCase();
                const hit = (Array.isArray(custs) ? custs : []).find(
                  (c: any) => String(c.code || "").toLowerCase() === cVal || String(c.name || "").toLowerCase() === cVal
                );
                setScope((prev) => ({
                  ...prev,
                  Company: { ...(prev.Company || {}), customername: hit?.name || prev.Company?.customername || "" },
                }));
              }
            } catch {
              // ignore lookup failure
            }
            continue;
          }
          if (shortFn === "SwitchPanel") {
            const nextSearch = !cur.ShowSearch;
            if (nextSearch) {
              try {
                const cRes: any = await apiClient.quantoService("CompanyService", "Search", { Item: cur.SearchCondition || {} });
                const rows = Array.isArray(cRes) ? cRes : [];
                setScope((prev) => ({
                  ...prev,
                  SearchResult: rows,
                  ShowSearch: true,
                  ShowNew: false,
                  Navigation: buildNavObject("SEARCH", (nm) =>
                    setScope((p2) => ({ ...p2, ShowSearch: nm === "SEARCH", ShowNew: nm === "EDIT" }))
                  ),
                }));
              } catch {
                setScope((prev) => ({ ...prev, ShowSearch: true, ShowNew: false }));
              }
            } else {
              setScope((prev) => ({
                ...prev,
                ShowSearch: false,
                ShowNew: true,
                Navigation: buildNavObject("EDIT", (nm) =>
                  setScope((p2) => ({ ...p2, ShowSearch: nm === "SEARCH", ShowNew: nm === "EDIT" }))
                ),
              }));
            }
            continue;
          }
        } else if (controllerName === "CustomerController") {
          const cur = scopeRef.current;
          if (shortFn === "New") {
            setScope((prev) => ({
              ...prev,
              ErrorMessage: "",
              Customer: {
                id: 0,
                customertype: 1,
                name: "",
                mobileno: "",
                alternatecontactno: "",
                emailid: "",
                area: "",
                cityid: prev.City?.[0]?.id || 1,
                stateid: prev.State?.[0]?.id || 1,
                countryid: prev.Country?.[0]?.id || 1,
                address: "",
                pincode: "",
                gstno: "",
                tinanddate: "",
                isactive: true,
                familymembers: [],
                addresslist: [],
              },
              ShowSearch: false,
              ShowNew: true,
              Navigation: buildNavObject("EDIT", (nm) =>
                setScope((p2) => ({ ...p2, ShowSearch: nm === "SEARCH", ShowNew: nm === "EDIT" }))
              ),
            }));
            continue;
          }
          if (shortFn === "Search" || shortFn === "SwitchPanel") {
            const nextSearch = shortFn === "SwitchPanel" ? !cur.ShowSearch : true;
            if (shortFn === "SwitchPanel" && !nextSearch) {
              setScope((prev) => ({
                ...prev,
                ShowSearch: false,
                ShowNew: true,
                Navigation: buildNavObject("EDIT", (nm) =>
                  setScope((p2) => ({ ...p2, ShowSearch: nm === "SEARCH", ShowNew: nm === "EDIT" }))
                ),
              }));
              continue;
            }
            setGridLoading(true);
            try {
              const rows: any = await apiClient.quantoService("CustomerService", "Search", {
                Item: cur.SearchCondition || {},
              });
              const list = Array.isArray(rows) ? rows : [];
              setScope((prev) => ({
                ...prev,
                SearchResult: list,
                List: list,
                ShowSearch: shortFn === "SwitchPanel" ? true : prev.ShowSearch,
                ShowNew: shortFn === "SwitchPanel" ? false : prev.ShowNew,
                ...(shortFn === "SwitchPanel"
                  ? {
                    Navigation: buildNavObject("SEARCH", (nm) =>
                      setScope((p2) => ({ ...p2, ShowSearch: nm === "SEARCH", ShowNew: nm === "EDIT" }))
                    ),
                  }
                  : {}),
              }));
            } catch (err: any) {
              notify(err?.message || "Customer search failed", "error");
            } finally {
              setGridLoading(false);
            }
            continue;
          }
          if (shortFn === "Save") {
            const cust = { ...(cur.Customer || {}) };
            if (!String(cust.name || "").trim()) {
              notify("Customer Name is required", "error");
              continue;
            }
            const rawCustGst = cust.gstno ?? cust.tinanddate ?? "";
            const gstCheck = validateGstinFormat(rawCustGst, false);
            if (!gstCheck.valid) {
              setScope((prev) => ({ ...prev, ErrorMessage: gstCheck.error }));
              notify(gstCheck.error, "error");
              continue;
            }
            if (gstCheck.normalized) {
              cust.gstno = gstCheck.normalized;
              cust.tinanddate = gstCheck.normalized;
            }
            setGridLoading(true);
            try {
              const saved: any = await apiClient.quantoService("CustomerService", "Save", { Item: cust });
              const savedRow = saved?.Item || saved || cust;
              const fresh: any = await apiClient.quantoService("CustomerService", "Search", { Item: cur.SearchCondition || {} });
              const list = Array.isArray(fresh) ? fresh : [savedRow];
              setScope((prev) => ({
                ...prev,
                ErrorMessage: "",
                Customer: { ...savedRow },
                SearchResult: list,
                List: list,
              }));
              notify(`Customer ${savedRow.name || ""} saved to SQLite.`, "success");
            } catch (err: any) {
              const errMsg = err?.message || "Failed to save customer";
              setScope((prev) => ({ ...prev, ErrorMessage: errMsg }));
              notify(errMsg, "error");
            } finally {
              setGridLoading(false);
            }
            continue;
          }
          if (shortFn === "ManageSearchItem") {
            const actType = String(args[0] || "Edit").toLowerCase();
            const row = (args[1] && typeof args[1] === "object" ? args[1] : localVars.item) || {};
            if (actType === "delete" && row.id) {
              if (!window.confirm(`Delete customer ${row.name || row.id}?`)) continue;
              try {
                await apiClient.quantoService("CustomerService", "Delete", { Item: { id: row.id } });
                setScope((prev) => ({
                  ...prev,
                  SearchResult: (prev.SearchResult || []).filter((r: any) => String(r.id) !== String(row.id)),
                }));
                notify("Customer deleted", "info");
              } catch (err: any) {
                notify(err?.message || "Delete failed", "error");
              }
              continue;
            }
            if (row && typeof row === "object") {
              setScope((prev) => ({
                ...prev,
                ErrorMessage: "",
                Customer: { ...row },
                ShowSearch: false,
                ShowNew: true,
                Navigation: buildNavObject("EDIT", (nm) =>
                  setScope((p2) => ({ ...p2, ShowSearch: nm === "SEARCH", ShowNew: nm === "EDIT" }))
                ),
              }));
              notify(`Loaded customer ${row.name || ""}`, "info");
            }
            continue;
          }
        } else if (controllerName === "GSTInboxController") {
          const cur = scopeRef.current;
          if (shortFn === "Save" || shortFn === "SaveGSTConfiguration") {
            const gi = { ...(cur.GSTInbox || {}) };
            const portalRecords = Array.isArray(cur.Company) ? cur.Company : [];
            const portalGstins = extractPortalGstinsFromRecords(portalRecords, gi.companyid);
            const rawGst = gi.gstno ?? gi.tinanddate ?? "";
            const gstCheck = validateGstinWithPortal(rawGst, portalGstins, true);
            if (!gstCheck.valid) {
              notify(gstCheck.error, "error");
              continue;
            }
            gi.gstno = gstCheck.normalized;
            gi.tinanddate = gstCheck.normalized;
            try {
              const saved: any = await apiClient.quantoService("Gst_InboxService", "Save", { Item: gi });
              const row = saved?.Item || saved || gi;
              setScope((prev) => ({ ...prev, GSTInbox: row }));
              notify("GST Configuration saved.", "success");
            } catch (err: any) {
              notify(err?.message || "Failed to save GST configuration", "error");
            }
            continue;
          }
        } else if (controllerName === "BrandController" && (shortFn === "New" || shortFn === "AddMargin" || shortFn === "RemoveMargin")) {
          if (shortFn === "New") {
            setScope((prev) => ({
              ...prev,
              ErrorMessage: "",
              Brand: { ...(ctrlSchema.scopeObjects?.Entity || {}), isactive: true, marginlist: [] },
              ShowSearch: false,
              ShowNew: true,
            }));
          } else if (shortFn === "AddMargin") {
            const cur = scopeRef.current;
            setScope((prev) => ({
              ...prev,
              Brand: {
                ...(prev.Brand || {}),
                marginlist: [
                  ...(Array.isArray(prev.Brand?.marginlist) ? prev.Brand.marginlist : []),
                  { productid: cur.productid || 0, margin: cur.margin ?? 0 },
                ],
              },
            }));
          } else if (shortFn === "RemoveMargin") {
            const targetItem = args[0] ?? localVars.item;
            setScope((prev) => ({
              ...prev,
              Brand: {
                ...(prev.Brand || {}),
                marginlist: (prev.Brand?.marginlist || []).filter((x: any) => x !== targetItem),
              },
            }));
          }
          continue;
        } else if (controllerName === "ProductController" && (shortFn === "New" || shortFn === "ProductTypeChanged")) {
          if (shortFn === "New") {
            setScope((prev) => ({
              ...prev,
              ErrorMessage: "",
              Products: {
                id: 0,
                code: "",
                name: "",
                hsncode: "",
                producttype: 0,
                barcodemode: 0,
                sellingmode: 1,
                discountmode: 4,
                isactive: true,
                attributes: {},
                producttax: [],
                margins: [],
              },
              ShowSearch: false,
              ShowNew: true,
            }));
          }
          continue;
        } else if (controllerName === "TaxController" && (shortFn === "New" || shortFn === "taxpercentagechanged")) {
          if (shortFn === "New") {
            setScope((prev) => ({
              ...prev,
              ErrorMessage: "",
              Tax: { id: 0, code: "", name: "", type: 1, isactive: true, taxitems: [] },
              TaxItem: { taxpercentage: 0, cgst: 0, sgst: 0, igst: 0 },
              ShowSearch: false,
              ShowNew: true,
            }));
          } else if (shortFn === "taxpercentagechanged") {
            const pct = Number(args[0] ?? scopeRef.current.Tax?.taxpercentage ?? 0) || 0;
            const half = round2(pct / 2);
            setScope((prev) => ({
              ...prev,
              TaxItem: {
                ...(prev.TaxItem || {}),
                taxpercentage: pct,
                cgst: half,
                sgst: half,
                igst: pct,
              },
            }));
          }
          continue;
        } else if (controllerName === "ItemController" && (shortFn === "New" || shortFn === "preparesellingname" || shortFn === "produtchanged")) {
          if (shortFn === "New") {
            setScope((prev) => ({
              ...prev,
              ErrorMessage: "",
              Item: { ...(ctrlSchema.scopeObjects?.Entity || {}), isactive: true },
              ShowSearch: false,
              ShowNew: true,
            }));
          } else if (shortFn === "preparesellingname") {
            const cur = scopeRef.current;
            const prod = (cur.Products || []).find((p: any) => String(p.id) === String(cur.Item?.productid));
            if (prod && !String(cur.Item?.sellingname || "").trim()) {
              setScope((prev) => ({
                ...prev,
                Item: {
                  ...(prev.Item || {}),
                  sellingname: prod.name || "",
                  printingname: prev.Item?.printingname || prod.name || "",
                },
              }));
            }
          }
          continue;
        } else if (controllerName === "OpningBalanceController") {
          const cur = scopeRef.current;
          if (shortFn === "New") {
            setScope((prev) => ({
              ...prev,
              ShowSearch: true,
              OpeningBalance: {
                id: 0,
                ledgertype: 0,
                ledgerid: "",
                financeyear: new Date().getFullYear(),
                opening: "",
                closing: "",
                contactno: "",
              },
            }));
            continue;
          }
          if (shortFn === "SwitchPanel") {
            const nextShow = !cur.ShowSearch;
            let refreshed: any[] = cur.SearchResult || [];
            if (!nextShow) {
              try {
                const resOb: any = await apiClient.quantoService("OpeningbalancesService", "Search", {
                  Item: cur.SearchRequest || {},
                });
                if (Array.isArray(resOb)) refreshed = resOb;
              } catch {
                // keep existing
              }
            }
            setScope((prev) => ({
              ...prev,
              ShowSearch: nextShow,
              SearchResult: refreshed,
            }));
            continue;
          }
          if (shortFn === "SaveOpeningBalance") {
            try {
              const saved: any = await apiClient.quantoService("OpeningbalancesService", "Save", {
                Item: cur.OpeningBalance || {},
                securitytoken: "String content",
              });
              if (saved && saved.id > 0) {
                const resOb: any = await apiClient.quantoService("OpeningbalancesService", "Search", {
                  Item: cur.SearchRequest || {},
                });
                notify(`Opening Balance Saved (${saved.OpeningBalanceno || saved.id})`, "info");
                setScope((prev) => ({
                  ...prev,
                  OpeningBalance: saved,
                  SearchResult: Array.isArray(resOb) ? resOb : prev.SearchResult,
                }));
              } else {
                notify(saved?.ErrorMessage || "Save failed", "error");
              }
            } catch (err: any) {
              notify(err?.message || "Save failed", "error");
            }
            continue;
          }
          if (shortFn === "SearchOrders" || shortFn === "SearchCustomer") {
            try {
              const resOb: any = await apiClient.quantoService("OpeningbalancesService", "Search", {
                Item: {
                  ...(cur.SearchRequest || {}),
                  financeyear: cur.OpeningBalance?.contactno || "",
                },
              });
              setScope((prev) => ({
                ...prev,
                SearchResult: Array.isArray(resOb) ? resOb : [],
              }));
            } catch (err: any) {
              notify(err?.message || "Search failed", "error");
            }
            continue;
          }
          if (shortFn === "ManageOrderList") {
            const clicked = (args[0] && typeof args[0] === "object" ? args[0] : localVars.item) || {};
            setScope((prev) => ({
              ...prev,
              ShowSearch: true,
              OpeningBalance: { ...clicked },
            }));
            continue;
          }
        } else if (controllerName === "SupplierController") {
          const handled = await dispatchSupplierAction(
            shortFn,
            args,
            localVars,
            scopeRef.current,
            setScope,
            notify,
            setGridLoading,
            selectedGridRows,
            setActiveTabMap,
            buildNavObject,
            () => {
              refCache.clear();
              clearDraftForRoute(activeRouteRef.current);
              void syncFromApi?.();
            },
            (id) => setActiveDialogId(id),
            () => setActiveDialogId(null)
          );
          if (handled) continue;
        } else if (controllerName === "ReferencelistController") {
          const handled = await dispatchReferencelistAction(
            shortFn,
            args,
            localVars,
            scopeRef.current,
            setScope,
            notify,
            setGridLoading,
            selectedGridRows,
            () => {
              setSelectedRowKeys([]);
              setSelectedGridRows([]);
            },
            (attrType) => {
              if (attrType) refCache.delete(attrType.toUpperCase());
              else refCache.clear();
              clearDraftForRoute(activeRouteRef.current);
              void syncFromApi?.();
            }
          );
          if (handled) continue;
        } else if (controllerName === "UserController") {
          const handled = await dispatchUserControllerAction(
            shortFn,
            args,
            localVars,
            scopeRef.current,
            setScope,
            notify,
            setGridLoading,
            selectedGridRows,
            buildNavObject,
            (id) => setActiveDialogId(id),
            syncFromApi
          );
          if (handled) continue;
        } else if (STORE_CONTROLLER_NAMES.has(controllerName)) {
          const handled = await dispatchStoreAction(
            controllerName,
            shortFn,
            args,
            localVars,
            scopeRef.current,
            setScope,
            notify,
            setGridLoading,
            selectedGridRows,
            (id) => setActiveDialogId(id)
          );
          if (handled) continue;
        } else if (ANALYTICAL_CONTROLLER_NAMES.has(controllerName)) {
          const handled = await dispatchAnalyticalAction(
            controllerName,
            shortFn,
            args,
            localVars,
            scopeRef.current,
            setScope,
            notify,
            setGridLoading,
            (gid) => (gid ? selectedRowsByGrid[gid.toLowerCase()] || selectedGridRows : selectedGridRows),
            setActiveDialogId,
            navigate
          );
          if (handled) continue;
        } else if (controllerName === "DirectEntryController" && shortFn === "New") {
          const cur = scopeRef.current;
          const todayIso = new Date().toISOString().slice(0, 10);
          const resetInv = {
            id: 0,
            ptype: cur.Invoice?.ptype ?? 0,
            pono: "",
            lrno: "",
            lrdate: todayIso,
            entrydate: todayIso,
            invoicedate: todayIso,
            invoiceno: "",
            bundles: "",
            noofbundle: 0,
            noofpieces: 0,
            companyid: cur.BuyingCompany?.[0]?.id || 1,
            retaillocationid: cur.RetialLocations?.[0]?.id || 1,
            transportid: cur.Transport?.[0]?.id || 0,
            suppliercompanyid: 0,
            supplierid: 0,
            isinterstatesale: false,
            isinclusivediscount: false,
            billvalue: 0,
            otheramount: 0,
            taxamount: 0,
            purchasediscountpercentage: 0,
            purchasediscount: 0,
            baseamount: 0,
            grossamount: 0,
            discount: 0,
            totalamount: 0,
            statusid: 1,
            isdirectpurchase: true,
            Lrinvoicetaxitems: [],
            Lrinvoiceitems: [],
          };
          setScope((prev) => ({
            ...prev,
            Invoice: resetInv,
            ItemDetails: createEmptyInvItem(1),
            ProductSearch: { ProductID: 0, SearchItemName: "", currentInvoiceID: "", ptype: resetInv.ptype },
            InvoiceTaxItem: {
              taxcode: prev.PurchaseTax?.[0]?.code || "1_0",
              taxid: prev.PurchaseTax?.[0]?.id || 1,
              taxpercentage: prev.PurchaseTax?.[0]?.taxpercentage || 5,
              taxablevalue: "",
              discount: "",
              taxamount: "",
            },
            Total: computeInvTotals([], resetInv, prev.ProductList || []),
            ShowSearch: false,
          }));
        } else if (controllerName === "DirectEntryController" && shortFn === "CompanyChanged") {
          const cur = scopeRef.current;
          const cid = Number(cur.Invoice?.companyid || 1);
          try {
            const le = await apiClient.quantoService("LrinvoiceService", "LastEntry", { companyid: cid });
            setScope((prev) => ({ ...prev, LastEntryNo: typeof le === "string" && le.trim() ? `Last Entry No: ${le.trim()}` : "" }));
          } catch {
            // ignore
          }
        } else if (controllerName === "DirectEntryController" && shortFn === "SupplierChanged") {
          const cur = scopeRef.current;
          const sid = cur.Invoice?.suppliercompanyid;
          const sup = (cur.SupplierCompany || []).find((s: any) => String(s.id) === String(sid));
          const comp = (cur.BuyingCompany || []).find((c: any) => String(c.id) === String(cur.Invoice?.companyid));
          const supGst = sup?.gstno || sup?.gst || "";
          const coGst = comp?.gstno || "";
          const interstate = Boolean(supGst && coGst && supGst.slice(0, 2) !== coGst.slice(0, 2));
          setScope((prev) => ({
            ...prev,
            Invoice: {
              ...(prev.Invoice || {}),
              supplierid: sup?.supplierid || sup?.id || 0,
              lrsupplierid: sup?.supplierid || sup?.id || 0,
              isinterstatesale: interstate,
            },
          }));
        } else if (controllerName === "DirectEntryController" && shortFn === "SearchPO") {
          const cur = scopeRef.current;
          const pono = String(cur.Invoice?.pono || "").trim();
          try {
            const poRows: any = await apiClient.quantoService("PurchaseorderService", "Search", { Item: { pono } });
            const list: any[] = Array.isArray(poRows) ? poRows : [];
            if (list.length >= 1) {
              const chosen = list[0];
              const sup = (cur.SupplierCompany || []).find((s: any) => String(s.id) === String(chosen.supplierid) || String(s.supplierid) === String(chosen.supplierid));
              setScope((prev) => ({
                ...prev,
                CurrentPO: chosen,
                Invoice: {
                  ...(prev.Invoice || {}),
                  pono: chosen.pono || prev.Invoice?.pono || "",
                  companyid: chosen.companyid || prev.Invoice?.companyid || 1,
                  transportid: chosen.transportid || prev.Invoice?.transportid || 0,
                  supplierid: chosen.supplierid || 0,
                  suppliercompanyid: sup?.id || chosen.supplierid || 0,
                },
              }));
              notify(`Loaded PO ${chosen.pono}`, "success");
            } else {
              notify(pono ? `No PO found for "${pono}"` : "No open Purchase Orders found", "info");
            }
          } catch {
            notify("PO lookup failed", "error");
          }
        } else if (controllerName === "DirectEntryController" && shortFn === "taxablevaluechanged") {
          setScope((prev) => {
            const taxes: any[] = prev.PurchaseTax || [];
            const tItem = { ...(prev.InvoiceTaxItem || {}) };
            const picked = taxes.find((t) => String(t.code) === String(tItem.taxcode)) || taxes[0];
            const pct = Number(picked?.taxpercentage ?? 0);
            const val = Number(tItem.taxablevalue || 0) || 0;
            const parsedDisc = parseDpDiscountExpr(tItem.discount, val, Boolean(prev.Invoice?.isinclusivediscount));
            const netBase = Math.max(0, parsedDisc.taxable - parsedDisc.amount);
            const taxAmt = round2((netBase * pct) / 100);
            return {
              ...prev,
              InvoiceTaxItem: {
                ...tItem,
                taxid: picked?.id || 1,
                taxpercentage: pct,
                taxamount: val === 0 && !tItem.taxablevalue ? "" : taxAmt,
              },
            };
          });
        } else if (controllerName === "DirectEntryController" && shortFn === "AddTaxItem") {
          const cur = scopeRef.current;
          const taxes: any[] = cur.PurchaseTax || [];
          const tItem = cur.InvoiceTaxItem || {};
          const picked = taxes.find((t) => String(t.code) === String(tItem.taxcode)) || taxes[0];
          const val = Number(tItem.taxablevalue || 0) || 0;
          if (!val && !tItem.taxamount) {
            notify("Enter a Taxable Value before adding tax row.", "error");
            continue;
          }
          const parsedDisc = parseDpDiscountExpr(tItem.discount, val, Boolean(cur.Invoice?.isinclusivediscount));
          const pct = Number(picked?.taxpercentage ?? 0);
          const calcTax = tItem.taxamount !== "" && tItem.taxamount !== undefined
            ? Number(tItem.taxamount || 0)
            : round2((Math.max(0, parsedDisc.taxable - parsedDisc.amount) * pct) / 100);
          const row = {
            taxid: picked?.id || 1,
            type: picked?.type ?? 0,
            percentage: pct,
            display: picked?.type && picked.type !== 0 ? picked.name : `${pct}%`,
            amounton: round2(parsedDisc.taxable),
            discount: round2(parsedDisc.amount),
            discountpercentage: parsedDisc.pct,
            taxamount: round2(calcTax),
            isactive: true,
            netamount: round2(parsedDisc.taxable + calcTax - parsedDisc.amount),
            style: picked?.type && picked.type !== 0 ? { backgroundColor: "#e2e8f0" } : {},
          };
          const nextTaxItems = [...(cur.Invoice?.Lrinvoicetaxitems || []), row];
          const nextInv = recomputeDpInvoiceTaxTotals({ ...(cur.Invoice || {}), Lrinvoicetaxitems: nextTaxItems });
          setScope((prev) => ({
            ...prev,
            Invoice: nextInv,
            InvoiceTaxItem: {
              taxcode: picked?.code || prev.PurchaseTax?.[0]?.code || "1_0",
              taxid: picked?.id || 1,
              taxpercentage: pct,
              taxablevalue: "",
              discount: "",
              taxamount: "",
            },
            ItemDetails: {
              ...(prev.ItemDetails || {}),
              purchasediscountpercentage: nextInv.purchasediscountpercentage || 0,
            },
          }));
          notify("Tax slab added", "success");
        } else if (controllerName === "DirectEntryController" && shortFn === "ComputeTaxTotal") {
          setScope((prev) => ({
            ...prev,
            Invoice: recomputeDpInvoiceTaxTotals(prev.Invoice || {}),
          }));
        } else if (controllerName === "DirectEntryController" && shortFn === "DeleteArrayItem") {
          const targetRow = args[0];
          setScope((prev) => {
            const nextTaxItems = (prev.Invoice?.Lrinvoicetaxitems || []).filter((x: any) => x !== targetRow);
            const nextInv = recomputeDpInvoiceTaxTotals({ ...(prev.Invoice || {}), Lrinvoicetaxitems: nextTaxItems });
            return { ...prev, Invoice: nextInv };
          });
        } else if (controllerName === "DirectEntryController" && shortFn === "EditArrayItem") {
          setScope((prev) => ({ ...prev, editingDpTaxItem: args[0], type: args[0]?.type ?? 0 }));
          setActiveDialogId("ChooseTaxType");
        } else if (controllerName === "DirectEntryController" && shortFn === "producttypeChange") {
          // View switches cleanly via Invoice.ptype
        } else if (controllerName === "DirectEntryController" && (shortFn === "productChange" || shortFn === "gproductChange")) {
          const cur = scopeRef.current;
          const pid = Number(cur.ProductSearch?.ProductID || 0);
          const prod = (cur.ProductList || []).find((p: any) => Number(p.id) === pid);
          if (prod) {
            const invTaxes: any[] = cur.Invoice?.Lrinvoicetaxitems || [];
            const defaultTaxId = prod.purchasetaxid || invTaxes[0]?.taxid || 1;
            const pdPct = Number(cur.Invoice?.purchasediscountpercentage || 0) || 0;
            const nextDet = recomputeInvItem(
              {
                ...(cur.ItemDetails || createEmptyInvItem(1)),
                productid: prod.id,
                hsncode: prod.hsncode || prod.hsn || "",
                ptaxid: defaultTaxId,
                taxid: defaultTaxId,
                purchasediscountpercentage: pdPct,
                marginpercentage:
                  cur.ItemDetails?.marginpercentage !== "" && cur.ItemDetails?.marginpercentage !== undefined
                    ? cur.ItemDetails.marginpercentage
                    : prod.margin ?? 25,
                Details: {
                  ...(cur.ItemDetails?.Details || {}),
                  productid: prod.id,
                  productname: prod.name,
                  printingname: prod.printingname || prod.name,
                  sizeid: cur.ItemDetails?.Details?.sizeid || (prod.sellingmode === 3 ? -3 : -2),
                },
              },
              cur.Invoice || {},
              cur.purchaseTaxActual || cur.PurchaseTax || [],
              "tax"
            );
            setScope((prev) => ({ ...prev, ItemDetails: nextDet }));
          }
        } else if (
          controllerName === "DirectEntryController" &&
          ["fixTax", "taxChange", "marginChanged", "sellingpriceChange", "mrpChange", "salediscountChanged", "purchasediscountpercentagechanged", "purchasediscountchanged"].includes(shortFn)
        ) {
          const modeMap: Record<string, any> = {
            fixTax: "cost",
            taxChange: "tax",
            marginChanged: "margin",
            sellingpriceChange: "sale",
            mrpChange: "mrp",
            salediscountChanged: "salediscount",
            purchasediscountpercentagechanged: "pdPercent",
            purchasediscountchanged: "pdValue",
          };
          const mode = modeMap[shortFn] || "cost";
          setScope((prev) => ({
            ...prev,
            ItemDetails: recomputeInvItem(
              prev.ItemDetails || {},
              prev.Invoice || {},
              prev.purchaseTaxActual || prev.PurchaseTax || [],
              mode
            ),
          }));
        } else if (controllerName === "DirectEntryController" && shortFn === "AddItem") {
          const cur = scopeRef.current;
          const pid = Number(cur.ProductSearch?.ProductID || cur.ItemDetails?.productid || 0);
          if (!pid) {
            notify("Please select a Product first.", "error");
            continue;
          }
          const qty = Number(cur.ItemDetails?.buyingqty || 0);
          if (!qty || qty <= 0) {
            notify("Please enter a valid Qty (> 0).", "error");
            continue;
          }
          const existingItems: any[] = Array.isArray(cur.Invoice?.Lrinvoiceitems) ? [...cur.Invoice.Lrinvoiceitems] : [];
          const wasEdit = Boolean(cur.ItemDetails?.IsEditItem);
          const dupSno = !wasEdit && existingItems.some((it) => Number(it.sno) === Number(cur.ItemDetails?.sno));
          if (dupSno) {
            notify("Please enter a different S.No (duplicate S.No).", "error");
            continue;
          }
          const taxList = cur.purchaseTaxActual || cur.PurchaseTax || [];
          const pdFallback =
            (cur.ItemDetails?.purchasediscountpercentage === undefined || cur.ItemDetails?.purchasediscountpercentage === "" || Number(cur.ItemDetails?.purchasediscountpercentage) === 0) &&
              Number(cur.Invoice?.purchasediscountpercentage || 0) > 0
              ? Number(cur.Invoice.purchasediscountpercentage)
              : cur.ItemDetails?.purchasediscountpercentage || 0;
          const computed = recomputeInvItem(
            {
              ...(cur.ItemDetails || {}),
              productid: pid,
              ptaxid: cur.ItemDetails?.ptaxid || cur.ItemDetails?.taxid || 1,
              taxid: cur.ItemDetails?.taxid || cur.ItemDetails?.ptaxid || 1,
              purchasediscountpercentage: pdFallback,
            },
            cur.Invoice || {},
            taxList,
            "tax"
          );
          const allProds: any[] = cur.AllProductList || cur.ProductList || [];
          const prod = allProds.find((p) => Number(p.id) === pid);
          const sizeObj = (cur.SizeList || []).find((s: any) => String(s.id) === String(computed.Details?.sizeid));
          const brandObj = (cur.BrandName || []).find((b: any) => String(b.id) === String(computed.Details?.brandid));
          const colObj = (cur.ColorList || []).find((c: any) => String(c.id) === String(computed.Details?.colourid));
          computed.Details = {
            ...(computed.Details || {}),
            productid: pid,
            productname: prod?.name || computed.Details?.productname || "",
            printingname: prod?.name || computed.Details?.printingname || "",
            sizename: sizeObj?.name || "",
            brandname: brandObj?.name || "",
            colourname: colObj?.name || "",
          };
          computed.productname = computed.Details.productname;
          computed.sizename = computed.Details.sizename;
          computed.grossLineAmount = round2(Number(computed.amount || 0) + Number(computed.purchasetotaldiscount || 0));

          let nextItems: any[];
          if (wasEdit && computed._rowKey !== undefined) {
            nextItems = existingItems.map((it, idx) =>
              (it.uniqueid ?? idx) === computed._rowKey ? { ...computed, IsEditItem: false, _rowKey: undefined } : it
            );
          } else {
            computed.uniqueid = Date.now() + Math.floor(Math.random() * 1000);
            computed.IsEditItem = false;
            nextItems = [...existingItems, computed];
          }
          const nextTotals = computeInvTotals(nextItems, cur.Invoice || {}, allProds);
          nextTotals.purchasediscount = nextTotals.discount;
          let nextTaxItems = Array.isArray(cur.Invoice?.Lrinvoicetaxitems) ? [...cur.Invoice.Lrinvoicetaxitems] : [];
          if (Number(cur.Invoice?.ptype) === 3) {
            const taxPct = Number(computed.purchasetaxpercentage || 0);
            const taxId = computed.taxid || 1;
            const existingSlab = nextTaxItems.find((t) => String(t.taxid) === String(taxId) && Number(t.percentage) === taxPct && Number(t.type) === 1);
            if (existingSlab) {
              existingSlab.amounton = round2(Number(existingSlab.amounton || 0) + Number(computed.amount || 0));
              existingSlab.discount = round2(Number(existingSlab.discount || 0) + Number(computed.purchasetotaldiscount || 0));
              existingSlab.taxamount = round2(Number(existingSlab.taxamount || 0) + Number(computed.purchasetax || 0));
              existingSlab.netamount = round2(Number(existingSlab.amounton) + Number(existingSlab.taxamount));
            } else {
              nextTaxItems.push({
                taxid: taxId,
                type: 1,
                percentage: taxPct,
                display: `${taxPct}%`,
                amounton: round2(Number(computed.amount || 0)),
                discount: round2(Number(computed.purchasetotaldiscount || 0)),
                taxamount: round2(Number(computed.purchasetax || 0)),
                isactive: true,
                netamount: round2(Number(computed.amount || 0) + Number(computed.purchasetax || 0)),
              });
            }
          }
          const nextInv = recomputeDpInvoiceTaxTotals({
            ...(cur.Invoice || {}),
            Lrinvoiceitems: nextItems,
            Lrinvoicetaxitems: nextTaxItems,
            baseamount: nextTotals.buyingprice,
            grossamount: round2(nextTotals.amount + nextTotals.discount),
            discount: nextTotals.discount,
          });
          if (nextTaxItems.length === 0) {
            nextInv.totalamount = round2(nextTotals.amount + nextTotals.tax + Number(nextInv.otheramount || 0));
          }
          try {
            localStorage.setItem("quanto_lastsaved_directpurchase", JSON.stringify(nextInv));
          } catch {
            // ignore
          }
          const maxSno = nextItems.reduce((m, r) => Math.max(m, Number(r.sno || 0)), 0);
          const keepAttrs = {
            productid: computed.productid,
            hsncode: computed.hsncode,
            ptaxid: computed.ptaxid,
            taxid: computed.taxid,
            marginpercentage: computed.marginpercentage,
            Details: {
              ...(createEmptyInvItem(maxSno + 1).Details),
              productid: pid,
              productname: computed.Details.productname,
              brandid: computed.Details.brandid || 0,
              colourid: computed.Details.colourid || 0,
              sizeid: -2,
            },
          };
          setScope((prev) => ({
            ...prev,
            Invoice: nextInv,
            Total: nextTotals,
            ItemDetails: { ...createEmptyInvItem(maxSno + 1), ...keepAttrs },
          }));
          notify(wasEdit ? `Updated item #${computed.sno}` : `Added ${computed.Details.productname} (S.No ${computed.sno})`, "success");
        } else if (controllerName === "DirectEntryController" && shortFn === "LastSaved") {
          try {
            const raw = localStorage.getItem("quanto_lastsaved_directpurchase");
            if (!raw) {
              notify("No last saved draft found.", "info");
              continue;
            }
            const parsed = JSON.parse(raw);
            const items = Array.isArray(parsed.Lrinvoiceitems) ? parsed.Lrinvoiceitems : [];
            const allProds = scopeRef.current.AllProductList || scopeRef.current.ProductList || [];
            const nextTotals = computeInvTotals(items, parsed, allProds);
            nextTotals.purchasediscount = nextTotals.discount;
            const maxSno = items.reduce((m: number, r: any) => Math.max(m, Number(r.sno || 0)), 0);
            setScope((prev) => ({
              ...prev,
              Invoice: parsed,
              Total: nextTotals,
              ItemDetails: createEmptyInvItem(maxSno + 1),
              ShowSearch: false,
            }));
            notify("Loaded last saved Direct Purchase draft.", "success");
          } catch {
            notify("Unable to restore last saved session.", "error");
          }
        } else if (controllerName === "DirectEntryController" && shortFn === "ManageAttribute") {
          setScope((prev) => ({ ...prev, type: "PRODUCT", code: "", name: "" }));
          setActiveDialogId("ManageAttribute");
        } else if (controllerName === "DirectEntryController" && shortFn === "PrintDirect") {
          window.print();
        } else if (controllerName === "DirectEntryController" && ["SwitchPanel", "CheckFocus", "findLastPrice", "CheckTaxValue", "SerialNoEntered", "productItemChange"].includes(shortFn)) {
          // Clean inline helpers without spurious toast noise
        } else if (controllerName === "LRPOGrnController" && shortFn === "ToggleDetails") {
          setScope((prev) => ({ ...prev, ShowDetails: !prev.ShowDetails }));
        } else if (controllerName === "LRPOGrnController" && shortFn === "SupplierChanged") {
          const cur = scopeRef.current;
          const sid = cur.Invoice?.suppliercompanyid;
          const sup =
            (cur.SupplierCompany || []).find((s: any) => String(s.id) === String(sid)) ||
            (cur.SupplierList || []).find((s: any) => String(s.id) === String(sid));
          let poOrders: any[] = cur.OrderItems || [];
          if (sid && Number(sid) > 0) {
            try {
              const poRes = await apiClient.quantoService("PurchaseorderService", "SearchMyPendingPO", {
                Item: { supplierid: sup?.supplierid || sid },
              });
              if (Array.isArray(poRes)) poOrders = poRes;
            } catch {
              // ignore offline pending PO lookup
            }
          } else {
            poOrders = [];
          }
          setScope((prev) => ({
            ...prev,
            OrderItems: poOrders,
            Invoice: {
              ...(prev.Invoice || {}),
              supplierid: sup?.supplierid || sup?.id || 0,
              suppliercompanyname: sup?.name || "",
              suppliercityname: sup?.city || sup?.cityname || "",
              suppliergstno: sup?.gstno || sup?.gstin || sup?.gst || "",
            },
          }));
        } else if (controllerName === "LRPOGrnController" && shortFn === "productChange") {
          const cur = scopeRef.current;
          const pid = Number(cur.ProductSearch?.ProductID || 0);
          const allProds: any[] = cur.AllProductList || cur.ProductList || [];
          const prod = allProds.find((p) => Number(p.id) === pid);
          if (prod) {
            const updated = recomputeInvItem(
              {
                ...(cur.ItemDetails || {}),
                productid: prod.id,
                hsncode: prod.hsncode || prod.hsn_code || "5007",
                ptaxid: prod.purchasetaxid || 1,
                taxid: prod.salestaxid || prod.purchasetaxid || 1,
                purchasetaxpercentage: prod.gst_rate ?? 5,
                basebuyingprice: Number(cur.ItemDetails?.basebuyingprice || 0) || Number(prod.cost_price || 0),
                mrp: Number(cur.ItemDetails?.mrp || 0) || Number(prod.mrp || prod.selling_price || 0),
                sellingprice: Number(cur.ItemDetails?.sellingprice || 0) || Number(prod.selling_price || 0),
                Details: {
                  ...(cur.ItemDetails?.Details || {}),
                  productid: prod.id,
                  productname: prod.name || "",
                },
              },
              cur.Invoice || {},
              cur.purchaseTaxActual || cur.PurchaseTax || [],
              "cost"
            );
            setScope((prev) => ({ ...prev, ItemDetails: updated }));
          }
        } else if (controllerName === "LRPOGrnController" && shortFn === "costChanged") {
          setScope((prev) => ({
            ...prev,
            ItemDetails: recomputeInvItem(
              prev.ItemDetails || {},
              prev.Invoice || {},
              prev.purchaseTaxActual || prev.PurchaseTax || [],
              "cost"
            ),
          }));
        } else if (controllerName === "LRPOGrnController" && shortFn === "AddItem") {
          const cur = scopeRef.current;
          const pid = Number(cur.ProductSearch?.ProductID || cur.ItemDetails?.productid || 0);
          if (!pid) {
            notify("Please select a Product first.", "error");
            continue;
          }
          const qty = Number(cur.ItemDetails?.buyingqty || 0);
          if (!qty || qty <= 0) {
            notify("Please enter a valid Qty (> 0).", "error");
            continue;
          }
          const taxList = cur.purchaseTaxActual || cur.PurchaseTax || [];
          const computed = recomputeInvItem(
            {
              ...(cur.ItemDetails || {}),
              productid: pid,
              ptaxid: cur.ItemDetails?.ptaxid || cur.ItemDetails?.taxid || 1,
              taxid: cur.ItemDetails?.taxid || cur.ItemDetails?.ptaxid || 1,
            },
            cur.Invoice || {},
            taxList,
            "tax"
          );
          const allProds: any[] = cur.AllProductList || cur.ProductList || [];
          const prod = allProds.find((p) => Number(p.id) === pid);
          const sizeObj = (cur.SizeList || []).find((s: any) => String(s.id) === String(computed.Details?.sizeid));
          const colObj = (cur.ColorList || []).find((c: any) => String(c.id) === String(computed.Details?.colourid));
          computed.Details = {
            ...(computed.Details || {}),
            productid: pid,
            productname: prod?.name || computed.Details?.productname || "",
            sizename: sizeObj?.name || "",
            colourname: colObj?.name || "",
          };
          computed.productname = computed.Details.productname;
          computed.Name = computed.Details.productname;

          const existingItems: any[] = Array.isArray(cur.Invoice?.Lrinvoiceitems) ? [...cur.Invoice.Lrinvoiceitems] : [];
          const wasEdit = Boolean(cur.ItemDetails?.IsEditItem);
          let nextItems: any[];
          if (wasEdit && computed._rowKey !== undefined) {
            nextItems = existingItems.map((it, idx) =>
              (it.uniqueid ?? idx) === computed._rowKey ? { ...computed, IsEditItem: false, _rowKey: undefined } : it
            );
          } else {
            computed.sno = existingItems.length + 1;
            computed.uniqueid = Date.now() + Math.floor(Math.random() * 1000);
            computed.IsEditItem = false;
            nextItems = [...existingItems, computed];
          }
          const nextTotals = computeInvTotals(nextItems, cur.Invoice || {}, allProds);
          const nextTaxList = buildGrnTaxBreakdown(nextItems, cur.Invoice || {});
          const nextInv = {
            ...(cur.Invoice || {}),
            Lrinvoiceitems: nextItems,
            baseamount: nextTotals.amount,
            discount: nextTotals.discount,
            taxamount: nextTotals.tax,
            totalamount: nextTotals.value,
            noofpieces: nextTotals.buyingqty,
          };
          const maxSno = nextItems.reduce((m, r) => Math.max(m, Number(r.sno || 0)), 0);
          setScope((prev) => ({
            ...prev,
            Invoice: nextInv,
            Total: nextTotals,
            TaxList: nextTaxList,
            ShowDetails: true,
            ItemDetails: createEmptyInvItem(maxSno + 1),
          }));
          notify(wasEdit ? `Updated GRN item #${computed.sno}` : `Added ${computed.productname} to GRN`, "success");
        } else if (controllerName === "LRPOGrnController" && shortFn === "AllocatePOItems") {
          const cur = scopeRef.current;
          try {
            const poRows: any = await apiClient.quantoService("PurchaseorderService", "SearchPO", {
              Item: { supplierid: cur.Invoice?.suppliercompanyid || 0 },
            });
            setScope((prev) => ({
              ...prev,
              PopupList: Array.isArray(poRows) ? poRows : [],
              buyingqty: Number(prev.Total?.buyingqty || 0),
              orderqty: 0,
            }));
          } catch {
            // ignore
          }
          setActiveDialogId("POAllocation");
        } else if (controllerName === "LRPOGrnController" && shortFn === "QtyChanged") {
          setScope((prev) => ({
            ...prev,
            orderqty: (prev.PopupList || []).reduce((s: number, r: any) => s + (Number(r.qty || 0) || 0), 0),
          }));
        } else if (controllerName === "LRPOGrnController" && shortFn === "SetMargin") {
          if (selectedGridRows.length === 0) {
            notify("Select one or more GRN items first.", "info");
            continue;
          }
          setActiveDialogId("ChooseMargin");
        } else if (controllerName === "LRPOGrnController" && shortFn === "Clear") {
          const cur = scopeRef.current;
          const todayIso = new Date().toISOString().slice(0, 10);
          const freshInv = {
            ...(cur.InvoiceTemplate || {}),
            id: 0,
            companyid: cur.BuyingCompany?.[0]?.id || 1,
            suppliercompanyid: 0,
            supplierid: 0,
            suppliercompanyname: "",
            suppliercityname: "",
            suppliergstno: "",
            invoiceentryno: "",
            invoiceno: "",
            lrentryno: "",
            invoicedate: todayIso,
            entrydate: todayIso,
            noofbundle: 0,
            noofpieces: 0,
            baseamount: 0,
            discount: 0,
            taxamount: 0,
            otheramount: 0,
            additionalamount: 0,
            additionaltax: 0,
            totalamount: 0,
            statusid: 0,
            Lrinvoiceitems: [],
            Lrinvoicetaxitems: [],
          };
          setSelectedGridRows([]);
          setSelectedRowKeys([]);
          setScope((prev) => ({
            ...prev,
            Invoice: freshInv,
            Total: computeInvTotals([], freshInv, prev.AllProductList || prev.ProductList || []),
            TaxList: [],
            OrderItems: [],
            ItemDetails: createEmptyInvItem(1),
            ProductSearch: { ...(prev.ProductSearch || {}), ProductID: null },
            selectedcount: 0,
            ShowSearch: false,
            ShowNew: true,
            ShowDetails: true,
          }));
          notify("Ready for new GRN entry.", "info");
        } else if (controllerName === "LRPOGrnController" && shortFn === "LastSaved") {
          try {
            let parsed: any = null;
            const raw = localStorage.getItem("quanto_lastsaved_lrpogrn");
            if (raw) {
              parsed = JSON.parse(raw);
            } else {
              const recent = await apiClient.quantoService("LrinvoiceService", "Search", {});
              if (Array.isArray(recent) && recent.length > 0) parsed = recent[0];
            }
            if (!parsed) {
              notify("No saved GRN record found.", "info");
              continue;
            }
            const items = Array.isArray(parsed.Lrinvoiceitems) ? parsed.Lrinvoiceitems : [];
            const allProds = scopeRef.current.AllProductList || scopeRef.current.ProductList || [];
            const nextTotals = computeInvTotals(items, parsed, allProds);
            const sup =
              (scopeRef.current.SupplierCompany || []).find((s: any) => String(s.id) === String(parsed.suppliercompanyid || parsed.supplierid)) ||
              (scopeRef.current.SupplierList || []).find((s: any) => String(s.id) === String(parsed.suppliercompanyid || parsed.supplierid));
            const hydratedInv = {
              ...parsed,
              entrydate: toInputDate(parsed.entrydate) || new Date().toISOString().slice(0, 10),
              invoicedate: toInputDate(parsed.invoicedate) || new Date().toISOString().slice(0, 10),
              suppliercompanyname: parsed.suppliercompanyname || parsed.suppliercompany || sup?.name || "",
              suppliercityname: parsed.suppliercityname || sup?.city || "",
              suppliergstno: parsed.suppliergstno || sup?.gstno || sup?.gstin || "",
              Lrinvoiceitems: items,
              Lrinvoicetaxitems: Array.isArray(parsed.Lrinvoicetaxitems) ? parsed.Lrinvoicetaxitems : [],
            };
            const maxSno = items.reduce((m: number, r: any) => Math.max(m, Number(r.sno || 0)), 0);
            setScope((prev) => ({
              ...prev,
              Invoice: hydratedInv,
              Total: nextTotals,
              TaxList: buildGrnTaxBreakdown(items, hydratedInv),
              ItemDetails: createEmptyInvItem(maxSno + 1),
              ShowSearch: false,
              ShowDetails: true,
            }));
            notify(`Loaded last saved GRN ${hydratedInv.invoiceno || hydratedInv.invoiceentryno || ""}`, "success");
          } catch {
            notify("Unable to load last saved GRN.", "error");
          }
        } else if (controllerName === "BarcodeController" && ["GenerateBarcode", "GenarateBarcodeMultiple"].includes(shortFn)) {
          const cur = scopeRef.current;
          const inv = cur.Invoice || {};
          if (!inv.id && (!Array.isArray(inv.Lrinvoiceitems) || inv.Lrinvoiceitems.length === 0)) {
            notify("Load an invoice via Search first.", "info");
            continue;
          }
          const isMulti = shortFn === "GenarateBarcodeMultiple";
          const checkedRows = selectedGridRows.length > 0 ? selectedGridRows : [];
          const singleArg = args[0];
          const targetItems = isMulti
            ? inv.Lrinvoiceitems || []
            : checkedRows.length > 0
              ? checkedRows
              : singleArg
                ? [singleArg]
                : cur.currentitem
                  ? [cur.currentitem]
                  : [];
          if (targetItems.length === 0) {
            notify("Please select at least one product row to generate barcodes.", "info");
            continue;
          }
          const targetItem = targetItems[0] || null;
          try {
            const genRes: any = await apiClient.quantoService(
              "StockService",
              isMulti ? "GenarateBarcodeMultiple" : "GenarateBarcode",
              {
                invoiceid: inv.id,
                selected_only: !isMulti,
                Item: targetItem,
                Items: targetItems,
              }
            );
            const resInv = genRes?.Invoice || inv;
            const norm = normalizeBarcodeInvoice(resInv, cur.SupplierCompany || cur.Suppliers || [], cur.BuyingCompany || []);
            if (genRes?.workflow) {
              publishTransportWorkflow(genRes.workflow);
              setWorkflowState(genRes.workflow);
            } else if (resInv.lrid) {
              const wfUpd = await refreshTransportWorkflow(4, resInv.lrid, resInv.id);
              if (wfUpd) setWorkflowState(wfUpd);
            }
            const nextCurr =
              !isMulti && targetItem
                ? norm.Lrinvoiceitems.find((x: any) => String(x.uniqueid ?? x.sno ?? x.id) === String(targetItem.uniqueid ?? targetItem.sno ?? targetItem.id)) || cur.currentitem
                : cur.currentitem;
            const selCount = Number(genRes?.selected ?? targetItems.length);
            const genCount = Number(genRes?.generated || 0);
            const skipCount = Number(genRes?.skipped || 0);
            const failList: any[] = Array.isArray(genRes?.failed_rows) ? genRes.failed_rows : [];
            const failCount = Number(genRes?.failed ?? failList.length);
            const allocatedList: string[] = Array.isArray(genRes?.allocated_barcodes) ? genRes.allocated_barcodes : [];
            const bcSummary = allocatedList.length > 0 ? ` (${allocatedList.slice(0, 5).join(", ")}${allocatedList.length > 5 ? "…" : ""})` : "";
            const statusMsg =
              failCount > 0
                ? `Selected: ${selCount} | Generated: ${genCount} | Failed: ${failCount}`
                : isMulti
                  ? `Generated barcodes for ${genCount} pending item(s)`
                  : `Selected: ${selCount} | Generated: ${genCount}${skipCount > 0 ? ` | Already had barcode: ${skipCount}` : ""}`;
            setScope((prev) => ({
              ...prev,
              Invoice: norm,
              currentitem: nextCurr,
              totalqty: norm.noofpieces,
              totalsalableqty: norm.generatedpieces,
              message: statusMsg,
            }));
            if (failCount > 0) {
              const failDetail = failList
                .slice(0, 3)
                .map((f: any) => `Row #${f.sno || "?"} (${f.productname || "Item"}): ${f.reason}`)
                .join("; ");
              notify(`${statusMsg}${bcSummary}. ${failDetail}`, genCount > 0 ? "info" : "error");
            } else {
              notify(`${statusMsg}${bcSummary}`, genCount > 0 ? "success" : "info");
            }
          } catch (err: any) {
            notify(err?.message || "Barcode generation failed", "error");
          }
        } else if (controllerName === "BarcodeController" && ["SaveMultiple", "UpdatePrice", "DeleteBarcode"].includes(shortFn)) {
          const cur = scopeRef.current;
          const inv = cur.Invoice || {};
          const itemsToAct = selectedGridRows.length > 0 ? selectedGridRows : cur.currentitem ? [cur.currentitem] : [];
          if (!inv.id || itemsToAct.length === 0) {
            notify("Select one or more items first.", "info");
            continue;
          }
          const endpointMap: Record<string, string> = {
            SaveMultiple: "SaveMultiple",
            UpdatePrice: "UpdatePrice",
            DeleteBarcode: "DeleteBarcode",
          };
          if (shortFn === "DeleteBarcode" && !window.confirm(`Remove barcode for ${itemsToAct.length} selected item(s)?`)) {
            continue;
          }
          try {
            const actRes: any = await apiClient.quantoService("LrinvoiceitemsService", endpointMap[shortFn], {
              invoiceid: inv.id,
              Items: itemsToAct,
            });
            const norm = normalizeBarcodeInvoice(actRes?.Invoice || inv, cur.SupplierCompany || cur.Suppliers || [], cur.BuyingCompany || []);
            const allBarcodesDone =
              Array.isArray(norm.Lrinvoiceitems) &&
              norm.Lrinvoiceitems.length > 0 &&
              norm.Lrinvoiceitems.every((li: any) => String(li.barcode || "").trim().length > 0);
            refCache.clear();
            clearDraftForRoute(activeRouteRef.current);
            setScope((prev) => ({
              ...prev,
              Invoice: norm,
              totalqty: norm.noofpieces,
              totalsalableqty: norm.generatedpieces,
              currentitem:
                cur.currentitem
                  ? norm.Lrinvoiceitems.find((x: any) => String(x.id) === String(cur.currentitem.id)) || null
                  : null,
            }));
            if (shortFn === "SaveMultiple" && allBarcodesDone) {
              const wfReset = await resetTransportWorkflowState();
              if (wfReset) setWorkflowState(wfReset);
              clientRequestIdRef.current = makeClientRequestId("lrwf");
              clearDraftForRoute("/lrentry");
              clearDraftForRoute("/invoice");
              clearDraftForRoute("/lrinvoiceitems");
              clearDraftForRoute("/barcode");
              void syncFromApi?.();
              notify("All barcodes saved! Transport Entry is refreshed for the next entry.", "success");
            } else {
              notify(`${shortFn} saved to SQLite.`, "success");
            }
          } catch (err: any) {
            notify(err?.message || "Operation failed", "error");
          }
        } else if (controllerName === "BarcodeController" && ["MRPChanged", "salediscountChanged", "finalpriceChanged"].includes(shortFn)) {
          const target = args[0] || scopeRef.current.currentitem;
          if (target) {
            const mrp = Number(target.mrp || 0) || 0;
            const discPct = Number(target.salediscountpercentage || 0) || 0;
            let salediscount = round2((mrp * discPct) / 100);
            let finalP = round2(Math.max(0, mrp - salediscount));
            if (shortFn === "finalpriceChanged") {
              finalP = Number(target.finalprice || mrp) || 0;
              salediscount = round2(Math.max(0, mrp - finalP));
            }
            const upd = { ...target, mrp, sellingprice: mrp, salediscount, finalprice: finalP };
            setScope((prev) => {
              const items = (prev.Invoice?.Lrinvoiceitems || []).map((li: any) =>
                String(li.id) === String(upd.id) ? { ...li, ...upd } : li
              );
              return {
                ...prev,
                currentitem: prev.currentitem && String(prev.currentitem.id) === String(upd.id) ? upd : prev.currentitem,
                Invoice: { ...(prev.Invoice || {}), Lrinvoiceitems: items },
              };
            });
          }
        } else if (controllerName === "BarcodeController" && ["PrintSelected", "PrintVendorInvoice", "PrintBarcode"].includes(shortFn)) {
          const cur = scopeRef.current;
          const isChoose = shortFn === "PrintSelected" && args[0] === false;
          if (isChoose) {
            const bList = (cur.Invoice?.Lrinvoiceitems || []).map((li: any, idx: number) => ({
              sno: li.sno || idx + 1,
              name: li.productname || li.Details?.productname || "",
              designid: li.designid || "",
              sizename: (cur.SizeList || []).find((s: any) => String(s.id) === String(li.Details?.sizeid))?.name || "",
              code: li.barcode || "",
              no: li.sno || idx + 1,
              qty: Number(li.buyingqty || 0),
              copy: Number(li.buyingqty || 1),
              selected: Boolean(li.barcode),
            }));
            setScope((prev) => ({ ...prev, BarcodeList: bList, TotalCopy: bList.filter((b: any) => b.selected).reduce((s: number, b: any) => s + Number(b.copy || 0), 0) }));
            setActiveDialogId("ChooseBarecodes");
          } else {
            window.print();
          }
        } else if (controllerName === "BarcodeController" && ["ResetPrint", "SizeChange", "Conversion2Bit", "Conversion", "Damaged", "CollectImage", "ShowDNCN"].includes(shortFn)) {
          const cur = scopeRef.current;
          const bList = (cur.Invoice?.Lrinvoiceitems || []).map((li: any, idx: number) => ({
            sno: li.sno || idx + 1,
            name: li.productname || li.Details?.productname || "",
            code: li.barcode || "",
            sizeid: li.Details?.sizeid ?? -2,
            qty: Number(li.buyingqty || 0),
            buyingqty: Number(li.buyingqty || 0),
            count: 0,
            selected: false,
            imageid: li.imgid || "",
          }));
          const dialogMap: Record<string, string> = {
            ResetPrint: "ResetBarecodes",
            SizeChange: "ChooseSize",
            Conversion2Bit: "ChooseBit",
            Conversion: "BitConversion",
            Damaged: "DNCNDialog",
            ShowDNCN: "DNCNDialog",
            CollectImage: "UploadImage",
          };
          setScope((prev) => ({ ...prev, BarcodeList: bList, PopupList: bList }));
          if (dialogMap[shortFn] && ngTemplates[dialogMap[shortFn]]) {
            setActiveDialogId(dialogMap[shortFn]);
          }
        } else if (controllerName === "IssueLRController" && shortFn === "AddLrItems") {
          const cur = scopeRef.current;
          const modeArg = typeof args[0] === "string" ? args[0] : "";
          const lrNoVal = String(cur.LrSearchCondition?.lrno || "").trim();
          const entryNoVal = String(cur.LrSearchCondition?.lrentryno || "").trim();
          if (modeArg === "lrno" && !lrNoVal) {
            notify("Please enter LR Number before clicking Add.", "error");
            continue;
          }
          if (modeArg === "entryno" && !entryNoVal) {
            notify("Please enter Entry Number before clicking Add.", "error");
            continue;
          }
          if (!lrNoVal && !entryNoVal) {
            notify("Please enter LR Number or Entry Number.", "error");
            continue;
          }
          const searchFilter =
            modeArg === "lrno"
              ? { lrno: lrNoVal }
              : modeArg === "entryno"
                ? { lrentryno: entryNoVal }
                : { ...(lrNoVal ? { lrno: lrNoVal } : {}), ...(entryNoVal ? { lrentryno: entryNoVal } : {}) };
          try {
            const lrMatches: any = await apiClient.quantoService("LrentryService", "Search", searchFilter);
            const list: any[] = Array.isArray(lrMatches) ? lrMatches : [];
            if (list.length === 0) {
              notify(
                modeArg === "entryno"
                  ? `No Transport Entry found matching Entry Number "${entryNoVal}".`
                  : `No Transport Entry found matching LR Number "${lrNoVal}".`,
                "error"
              );
              continue;
            }
            const existingList: any[] = Array.isArray(cur.IssueLR?.lrissuelist) ? [...cur.IssueLR.lrissuelist] : [];
            const matched =
              list.find(
                (r) =>
                  (modeArg === "lrno" && String(r.lrno || "").trim().toLowerCase() === lrNoVal.toLowerCase()) ||
                  (modeArg === "entryno" && String(r.lrentryno || "").trim().toLowerCase() === entryNoVal.toLowerCase())
              ) || list[0];
            const isDup = existingList.some(
              (ex) =>
                (matched.id && ex.id && Number(ex.id) === Number(matched.id)) ||
                (matched.lrentryno && String(ex.lrentryno || "").trim().toLowerCase() === String(matched.lrentryno).trim().toLowerCase()) ||
                (matched.lrno && String(ex.lrno || "").trim().toLowerCase() === String(matched.lrno).trim().toLowerCase())
            );
            if (isDup) {
              notify(`LR ${matched.lrno || matched.lrentryno} is already added to this Issue.`, "info");
              continue;
            }
            const nextLrList = [...existingList, matched];
            const totals = recomputeIssueLRTotals(nextLrList);
            setScope((prev) => ({
              ...prev,
              IssueLR: {
                ...(prev.IssueLR || {}),
                bookingofficeid: matched.transportid || prev.IssueLR?.bookingofficeid || 0,
                companyid: matched.lrcompanyid || prev.IssueLR?.companyid || 0,
                fromlocationid: matched.fromlocationid || prev.IssueLR?.fromlocationid || 0,
                ...totals,
                lrissuelist: nextLrList,
              },
              LrSearchCondition: {
                ...(prev.LrSearchCondition || {}),
                ...(modeArg === "lrno" ? { lrno: "" } : modeArg === "entryno" ? { lrentryno: "" } : { lrno: "", lrentryno: "" }),
              },
            }));
            notify(`Added ${matched.lrno || matched.lrentryno} to Transport Issue.`, "success");
          } catch (err: any) {
            notify(err?.message || "Failed to look up LR Entry", "error");
          }
        } else if (controllerName === "IssueLRController" && shortFn === "printDiv") {
          setScope((prev) => ({
            ...prev,
            PrintDocument: prev.IssueLR,
            Today: new Date().toISOString().slice(0, 10),
          }));
          window.print();
        } else if (controllerName === "OutwardsController" && shortFn === "FilterLocation") {
          // Preserve loaded warehouse/retail locations cleanly on company change
          setScope((prev) => ({
            ...prev,
            WHLocation: prev.WHLocation || [],
            RetailLocation: prev.RetailLocation || prev.Location || [],
          }));
        } else if (controllerName === "OutwardsController" && shortFn === "SearchStock") {
          const cur = scopeRef.current;
          const isDirect = Boolean(args[0]);
          const directBc = String(
            args[1] !== undefined ? args[1] || "" : cur.SearchCondition?.directbarcode || ""
          ).trim();
          if (isDirect && !directBc) {
            notify("Please enter a Barcode before clicking Add.", "error");
            continue;
          }
          setGridLoading(true);
          try {
            const reqPayload = isDirect
              ? { directbarcode: directBc }
              : { ...(cur.SearchCondition || {}) };
            const rows: any = await apiClient.quantoService("BundlesService", "SearchStock", reqPayload);
            const list: any[] = Array.isArray(rows) ? rows : [];
            if (isDirect) {
              const matched =
                list.find((r) => String(r.barcode || "").trim().toLowerCase() === directBc.toLowerCase()) ||
                list[0];
              if (!matched) {
                notify(`Barcode "${directBc}" not found in stock.`, "error");
                continue;
              }
              const existingItems: any[] = Array.isArray(cur.OutWards?.items) ? [...cur.OutWards.items] : [];
              const existingIdx = existingItems.findIndex(
                (it) => String(it.barcode || "").trim().toLowerCase() === String(matched.barcode || "").trim().toLowerCase()
              );
              let nextItems: any[];
              if (existingIdx >= 0) {
                if (cur.OutWards?.multiscan) {
                  nextItems = existingItems.map((it, idx) =>
                    idx === existingIdx
                      ? { ...it, iqty: Number(it.iqty ?? it.qty ?? 1) + 1 }
                      : it
                  );
                } else {
                  notify(`Barcode ${matched.barcode} is already added to Outward.`, "info");
                  continue;
                }
              } else {
                nextItems = [
                  ...existingItems,
                  { ...matched, iqty: Number(matched.iqty ?? matched.qty ?? 1) },
                ];
              }
              setScope((prev) => ({
                ...prev,
                OutWards: { ...(prev.OutWards || {}), items: nextItems },
                SearchCondition: { ...(prev.SearchCondition || {}), directbarcode: "" },
              }));
              notify(`Added ${matched.barcode} (${matched.printingname || "Item"}) to Outward.`, "success");
            } else {
              setOutwardSourceKeys([]);
              setOutwardSourceRows([]);
              setScope((prev) => ({
                ...prev,
                SearchResults: list,
              }));
              notify(
                list.length > 0
                  ? `Found ${list.length} stock record(s) in Source grid.`
                  : "No matching source stock records found.",
                list.length > 0 ? "success" : "info"
              );
            }
          } catch (err: any) {
            notify(err?.message || "Stock lookup failed", "error");
          } finally {
            setGridLoading(false);
          }
        } else if (controllerName === "OutwardsController" && shortFn === "PushItems") {
          const cur = scopeRef.current;
          const srcList: any[] = Array.isArray(cur.SearchResults) ? cur.SearchResults : [];
          const keySet = new Set(outwardSourceKeys);
          const picked =
            outwardSourceRows.length > 0
              ? outwardSourceRows
              : srcList.filter((r, i) => keySet.has(String(r.uniqueid ?? r.id ?? r.barcode ?? i)));
          if (picked.length === 0) {
            notify("Select one or more rows in the left Source table first.", "error");
            continue;
          }
          const curDest: any[] = Array.isArray(cur.OutWards?.items) ? [...cur.OutWards.items] : [];
          const destSet = new Set(curDest.map((d) => String(d.uniqueid ?? d.barcode ?? d.id)));
          let addedCount = 0;
          for (const row of picked) {
            const k = String(row.uniqueid ?? row.barcode ?? row.id);
            if (destSet.has(k)) continue;
            destSet.add(k);
            curDest.push({ ...row, iqty: Number(row.iqty ?? row.qty ?? 1) });
            addedCount += 1;
          }
          setOutwardSourceKeys([]);
          setOutwardSourceRows([]);
          setScope((prev) => ({
            ...prev,
            OutWards: { ...(prev.OutWards || {}), items: curDest },
          }));
          notify(
            addedCount > 0
              ? `Moved ${addedCount} item(s) to Outward grid.`
              : "Selected item(s) are already in the Outward grid.",
            addedCount > 0 ? "success" : "info"
          );
        } else if (controllerName === "OutwardsController" && shortFn === "RemoveItems") {
          setOutwardSourceKeys([]);
          setOutwardSourceRows([]);
          setScope((prev) => ({
            ...prev,
            SearchResults: [],
            SearchCondition: {
              ...(prev.SearchCondition || {}),
              supplierid: 0,
              addedfrom: "",
              addedto: "",
              productid: 0,
              brandid: 0,
              designcode: "",
              lrentryno: "",
            },
          }));
          notify("Cleared Source filters and Source table.", "info");
        } else if (controllerName === "OutwardsController" && shortFn === "PopItems") {
          const cur = scopeRef.current;
          const curItems: any[] = Array.isArray(cur.OutWards?.items) ? cur.OutWards.items : [];
          const directBc = String(cur.SearchCondition?.directbarcode || "").trim().toLowerCase();
          if (directBc) {
            const nextItems = curItems.filter((it) => String(it.barcode || "").trim().toLowerCase() !== directBc);
            if (nextItems.length === curItems.length) {
              setScope((prev) => ({
                ...prev,
                SearchCondition: { ...(prev.SearchCondition || {}), directbarcode: "" },
              }));
              notify(`Barcode "${cur.SearchCondition?.directbarcode}" not present in Outward grid; input cleared.`, "info");
            } else {
              setScope((prev) => ({
                ...prev,
                OutWards: { ...(prev.OutWards || {}), items: nextItems },
                SearchCondition: { ...(prev.SearchCondition || {}), directbarcode: "" },
              }));
              notify(`Removed barcode ${cur.SearchCondition?.directbarcode} from Outward grid.`, "success");
            }
            continue;
          }
          if (outwardDestKeys.length > 0) {
            const rmSet = new Set(outwardDestKeys);
            const nextItems = curItems.filter(
              (r, i) =>
                !rmSet.has(
                  String(
                    r.uniqueid ??
                    (r.id && Number(r.id) !== 0 ? r.id : undefined) ??
                    r.referenceid ??
                    r.lrentryno ??
                    r.entryno ??
                    i
                  )
                )
            );
            setOutwardDestKeys([]);
            setOutwardDestRows([]);
            setScope((prev) => ({
              ...prev,
              OutWards: { ...(prev.OutWards || {}), items: nextItems },
            }));
            notify(`Removed ${curItems.length - nextItems.length} row(s) from Outward grid.`, "success");
          } else {
            notify("Enter a Barcode or select row(s) in the right grid to remove.", "error");
          }
        } else if (controllerName === "OutwardsController" && shortFn === "SearchByCode") {
          const code = String(scopeRef.current.OutWards?.code || "").trim();
          if (!code) {
            notify("Please enter an Outward Code to search.", "error");
            continue;
          }
          setGridLoading(true);
          try {
            const rows: any = await apiClient.quantoService("BundlesService", "Search", { code });
            const list: any[] = Array.isArray(rows) ? rows : [];
            const match =
              list.find((r) => String(r.code || "").trim().toLowerCase() === code.toLowerCase()) || list[0];
            if (!match) {
              notify(`No Stock Outward found for Code "${code}".`, "info");
            } else {
              setOutwardDestKeys([]);
              setOutwardDestRows([]);
              setScope((prev) => ({
                ...prev,
                OutWards: {
                  ...match,
                  packedon: toInputDate(match.packedon) || prev.OutWards?.packedon,
                  items: Array.isArray(match.items) ? match.items : [],
                  cansave: match.cansave !== false,
                  candelete: true,
                  canreject: Number(match.status) !== 9,
                },
              }));
              notify(`Loaded Stock Outward ${match.code}.`, "success");
            }
          } catch (err: any) {
            notify(err?.message || "Code search failed", "error");
          } finally {
            setGridLoading(false);
          }
        } else if (controllerName === "OutwardsController" && shortFn === "LastSaved") {
          setGridLoading(true);
          try {
            const res: any = await apiClient.quantoService("BundlesService", "LastSaved", {});
            const item = res?.Item || res?.OutWards;
            if (!item) {
              notify("No previously saved Stock Outward found.", "info");
            } else {
              setOutwardDestKeys([]);
              setOutwardDestRows([]);
              setScope((prev) => ({
                ...prev,
                OutWards: {
                  ...item,
                  packedon: toInputDate(item.packedon) || prev.OutWards?.packedon,
                  items: Array.isArray(item.items) ? item.items : [],
                  cansave: item.cansave !== false,
                  candelete: true,
                  canreject: Number(item.status) !== 9,
                },
              }));
              notify(`Loaded last saved Stock Outward ${item.code || ""}.`, "success");
            }
          } catch (err: any) {
            notify(err?.message || "Failed to load Last Saved Outward", "error");
          } finally {
            setGridLoading(false);
          }
        } else if (controllerName === "OutwardsController" && shortFn === "Reject") {
          const curId = scopeRef.current.OutWards?.id;
          if (!curId) continue;
          if (!window.confirm("Reject this Stock Outward?")) continue;
          try {
            const res: any = await apiClient.quantoService("BundlesService", "Reject", { id: curId });
            if (res?.Item) {
              setScope((prev) => ({
                ...prev,
                OutWards: {
                  ...res.Item,
                  packedon: toInputDate(res.Item.packedon) || prev.OutWards?.packedon,
                  items: Array.isArray(res.Item.items) ? res.Item.items : prev.OutWards?.items || [],
                },
              }));
            }
            notify("Stock Outward marked Rejected.", "info");
          } catch (err: any) {
            notify(err?.message || "Reject failed", "error");
          }
        } else if (controllerName === "OutwardsController" && (shortFn === "PrintOW" || shortFn === "PrintPDF")) {
          const ow = scopeRef.current.OutWards || {};
          const items = Array.isArray(ow.items) ? ow.items : [];
          const totalqty = items.reduce((s: number, x: any) => s + Number(x.iqty ?? x.qty ?? 0), 0);
          setScope((prev) => ({
            ...prev,
            PrintDocument: { ...ow, emptyline: [] },
            PrintDocumentList: items,
            totalqty,
            Today: new Date().toISOString().slice(0, 10),
          }));
          window.print();
        } else if (controllerName === "PurchaseReturnController" && (shortFn === "ClearItems" || shortFn === "Clear")) {
          const curPr = scopeRef.current.PurchaseReturn || {};
          const curItems = curPr.Lrinvoicereturnitems || [];
          if ((!curPr.id || Number(curPr.id) === 0) && curItems.length > 0 && !window.confirm("Discard unsaved Purchase Return items and start a new Debit Note?")) {
            continue;
          }
          const todayIso = new Date().toISOString().slice(0, 10);
          const locs: any[] = Array.isArray(scopeRef.current.Locations) ? scopeRef.current.Locations : [];
          const whLoc = locs.find((l) => String(l.name || "").toLowerCase().includes("warehouse")) || locs[0];
          setSelectedGridRows([]);
          setSelectedRowKeys([]);
          setScope((prev) => ({
            ...prev,
            ErrorMessage: "",
            PurchaseReturn: {
              id: 0,
              returntype: 0,
              returnno: "",
              returndate: todayIso,
              mode: 0,
              locationid: whLoc?.id || 2,
              companyid: prev.Company?.[0]?.id || 1,
              supplierid: 0,
              suppliercompanyid: 0,
              shiptosupplierid: 0,
              agentid: 0,
              isinterstatesale: false,
              bundles: "",
              freight: 1,
              freighttaxid: 0,
              freightamt: 0,
              freighttaxamt: 0,
              packingcharge: 0,
              remarks: "",
              transportid: 0,
              lrno: "",
              lrdate: "",
              amount: 0,
              discount: 0,
              tax: 0,
              qty: 0,
              piece: 0,
              total: 0,
              cansave: true,
              Lrinvoicereturnitems: [],
              Lrinvoicereturngroups: [],
            },
            SearchInvoiceCondition: {
              mode: 1,
              barcode: "",
              returnqty: "",
              invoiceno: "",
              lrentryno: "",
              includebarcoded: false,
            },
            ShowSearch: false,
            ShowNew: true,
            Navigation: buildNavObject("EDIT", (nm) =>
              setScope((p2) => ({ ...p2, ShowSearch: nm === "SEARCH", ShowNew: nm === "EDIT" }))
            ),
          }));
          notify("Ready for new Purchase Return", "info");
        } else if (controllerName === "PurchaseReturnController" && shortFn === "LocationChanged") {
          setScope((prev) => ({ ...prev, ErrorMessage: "" }));
        } else if (controllerName === "PurchaseReturnController" && shortFn === "SearchItems") {
          const cur = scopeRef.current;
          const cond = cur.SearchInvoiceCondition || {};
          const qBc = String(cond.barcode || "").trim();
          const qInv = String(cond.invoiceno || "").trim();
          const qLr = String(cond.lrentryno || "").trim();
          if (!qBc && !qInv && !qLr) {
            notify("Please enter a Barcode before clicking Search.", "error");
            continue;
          }
          setGridLoading(true);
          try {
            const res: any = await apiClient.quantoService("LrinvoicereturnService", "SearchItems", cond);
            const foundList: any[] = Array.isArray(res?.Items) ? res.Items : res?.Item ? [res.Item] : [];
            if (foundList.length === 0) {
              notify(`No item found for Barcode "${qBc || qInv || qLr}".`, "error");
              continue;
            }
            const curPr = cur.PurchaseReturn || {};
            const curItems: any[] = Array.isArray(curPr.Lrinvoicereturnitems) ? [...curPr.Lrinvoicereturnitems] : [];
            let added = 0;
            for (const f of foundList) {
              const exIdx = curItems.findIndex(
                (it) => String(it.displaycode || it.barcode || "").trim().toLowerCase() === String(f.displaycode || f.barcode || "").trim().toLowerCase()
              );
              if (exIdx >= 0) {
                curItems[exIdx] = {
                  ...curItems[exIdx],
                  qty: round2(Number(curItems[exIdx].qty || 0) + Number(f.qty || 1)),
                };
              } else {
                curItems.push({ ...f, sno: curItems.length + 1 });
              }
              added += 1;
            }
            const nextPr = recomputePurchaseReturnState(curItems, curPr, cur.PurchaseTax || []);
            setScope((prev) => ({
              ...prev,
              PurchaseReturn: nextPr,
              SearchInvoiceCondition: { ...(prev.SearchInvoiceCondition || {}), barcode: "" },
              ErrorMessage: "",
            }));
            notify(`Added ${added} item(s) to Purchase Return.`, "success");
          } catch (err: any) {
            notify(err?.message || "Barcode search failed", "error");
          } finally {
            setGridLoading(false);
          }
        } else if (controllerName === "PurchaseReturnController" && shortFn === "CalculateTotal") {
          const cur = scopeRef.current;
          const curPr = cur.PurchaseReturn || {};
          const nextPr = recomputePurchaseReturnState(curPr.Lrinvoicereturnitems || [], curPr, cur.PurchaseTax || []);
          setScope((prev) => ({ ...prev, PurchaseReturn: nextPr }));
        } else if (controllerName === "PurchaseReturnController" && shortFn === "DeleteGroup") {
          const targetGrp = args[0];
          const cur = scopeRef.current;
          const curPr = cur.PurchaseReturn || {};
          const nextItems = (curPr.Lrinvoicereturnitems || []).filter(
            (it: any) => String(it.suppliername || "") !== String(targetGrp?.suppliername || "")
          );
          const nextPr = recomputePurchaseReturnState(nextItems, curPr, cur.PurchaseTax || []);
          setScope((prev) => ({ ...prev, PurchaseReturn: nextPr }));
          notify(`Removed items for supplier ${targetGrp?.suppliername || ""}`, "info");
        } else if (controllerName === "PurchaseReturnController" && (shortFn === "DownloadDebitNote" || shortFn === "PrintDebitNote")) {
          window.print();
        } else if (controllerName === "PurchaseReturnController" && shortFn === "UpdateTransports") {
          setActiveDialogId("UpdateLRInfo");
        } else if (controllerName === "PurchaseReturnController" && shortFn === "Update" && activeDialogId === "UpdateLRInfo") {
          const curPr = scopeRef.current.PurchaseReturn || {};
          try {
            const res: any = await apiClient.quantoService("LrinvoicereturnService", "UpdateLRInfo", { Item: curPr });
            if (res?.Item) {
              setScope((prev) => ({
                ...prev,
                PurchaseReturn: { ...(prev.PurchaseReturn || {}), ...res.Item },
              }));
            }
            setActiveDialogId(null);
            notify("LR & Transport info updated.", "success");
          } catch (err: any) {
            notify(err?.message || "Failed to update LR Info", "error");
          }
        } else if (controllerName === "PurchaseReturnController" && shortFn === "ChangeStatus") {
          const ids = selectedGridRows.map((r) => r.id).filter(Boolean);
          if (ids.length === 0) {
            notify("Select one or more rows first.", "info");
            continue;
          }
          const approveVal = Boolean(args[0]);
          await apiClient.quantoService("LrinvoicereturnService", "ChangeStatus", { ids, hasapprove: approveVal });
          const fresh = await apiClient.quantoService("LrinvoicereturnService", "Search", scopeRef.current.SearchCondition || {});
          const nextRows = Array.isArray(fresh) ? fresh : [];
          setScope((prev) => ({ ...prev, SearchResult: nextRows, List: nextRows }));
          notify(`${approveVal ? "Approved" : "Rejected"} ${ids.length} Purchase Return(s).`, "success");
        } else if (controllerName === "LREntryController" && shortFn === "AddSlide") {
          const cur = scopeRef.current;
          const slide = cur.Slide || {};
          const attType = String(slide.title || "").trim();
          const pending: any[] =
            Array.isArray(slide.pendingFiles) && slide.pendingFiles.length > 0
              ? slide.pendingFiles
              : slide.image
                ? [{ image: slide.image, filename: slide.filename || "attachment" }]
                : [];

          if (!attType) {
            const msg = "Please select an Attachment Type.";
            setScope((prev) => ({ ...prev, SlideFormError: msg }));
            notify(msg, "error");
            continue;
          }
          if (pending.length === 0) {
            const msg = "Please upload or capture an image/file first.";
            setScope((prev) => ({ ...prev, SlideFormError: msg }));
            notify(msg, "error");
            continue;
          }

          setScope((prev) => {
            const lr = { ...(prev.LREntry || {}) };
            const list: any[] = Array.isArray(lr.attachment) ? [...lr.attachment] : [];
            const editIdx = typeof slide.editingIndex === "number" ? slide.editingIndex : -1;
            if (editIdx >= 0 && editIdx < list.length) {
              list[editIdx] = {
                ...list[editIdx],
                title: attType,
                image: pending[0].image,
                filename: pending[0].filename || list[editIdx].filename || "attachment",
                isImage: String(pending[0].image || "").startsWith("data:image"),
              };
            } else {
              pending.forEach((pf, idx) => {
                list.push({
                  id: Date.now() + idx,
                  title: attType,
                  image: pf.image,
                  filename: pf.filename || `attachment-${list.length + 1}`,
                  isImage: String(pf.image || "").startsWith("data:image"),
                });
              });
            }
            lr.attachment = list;
            return {
              ...prev,
              LREntry: lr,
              Slide: { title: "", image: "", filename: "", pendingFiles: [], editingIndex: -1 },
              SlideFormError: "",
            };
          });
          notify(
            pending.length > 1 ? `Added ${pending.length} attachments` : "Attachment added",
            "success"
          );
        } else if (controllerName === "LREntryController" && shortFn === "ManagesearchSlideItem") {
          const subAct = String(args[0] || "");
          const target = args[1];
          setScope((prev) => {
            const lr = { ...(prev.LREntry || {}) };
            const list: any[] = Array.isArray(lr.attachment) ? [...lr.attachment] : [];
            if (subAct === "DeleteSlide") {
              lr.attachment = list.filter((it) => it !== target);
              return { ...prev, LREntry: lr };
            }
            if (subAct === "EditSlide" && target) {
              const idx = list.indexOf(target);
              return {
                ...prev,
                Slide: {
                  title: target.title || "",
                  image: target.image || "",
                  filename: target.filename || "",
                  pendingFiles: target.image ? [{ image: target.image, filename: target.filename || "" }] : [],
                  editingIndex: idx,
                },
                SlideFormError: "",
              };
            }
            return prev;
          });
        } else if (controllerName === "LREntryController" && shortFn === "GetLastSupplier") {
          const cur = scopeRef.current;
          const sid = cur.LREntry?.supplierid;
          const sup = (cur.Suppliers || []).find((s: any) => String(s.id) === String(sid));
          setScope((prev) => ({
            ...prev,
            LREntry: { ...(prev.LREntry || {}), SupplierGSTNo: sup?.gstno || "" },
          }));
        } else if (
          controllerName === "LREntryController" &&
          ["GetLastLRInfo", "CompanyChanged", "AgentChanged", "WarehouseChanged", "ShowLastEntryNo", "SwitchPanel"].includes(
            shortFn
          )
        ) {
          // Handled inline without spurious toast noise
        } else if (controllerName === "CourierController" && shortFn === "ChangeConfiguration") {
          const cur = scopeRef.current;
          const ctype = Number(cur.Courier?.type || 1);
          const isInward = ctype === 1 || ctype === 3;
          const nextMode = isInward ? 0 : 1;
          const nextStatusList = isInward ? cur.InwardStatus || [] : cur.OutwardStatus || [];
          const nextStatus = nextStatusList[0]?.id ?? (isInward ? 100 : 102);
          setScope((prev) => ({
            ...prev,
            Status: nextStatusList,
            CourierSetting: {
              ...(prev.CourierSetting || {}),
              inward: isInward,
              outward: !isInward,
              customerb2b: ctype === 6,
            },
            Courier: {
              ...(prev.Courier || {}),
              mode: nextMode,
              status: nextStatus,
            },
          }));
        } else if (controllerName === "CourierController" && shortFn === "ModeChanged") {
          const cur = scopeRef.current;
          const nextMode = Number(cur.Courier?.mode ?? 0);
          const nextStatusList = nextMode === 0 ? cur.InwardStatus || [] : cur.OutwardStatus || [];
          const nextStatus = nextStatusList[0]?.id ?? (nextMode === 0 ? 100 : 102);
          setScope((prev) => ({
            ...prev,
            Status: nextStatusList,
            Courier: { ...(prev.Courier || {}), status: nextStatus },
          }));
        } else if (controllerName === "CourierController" && (shortFn === "tamountchanged" || shortFn === "taxChanged")) {
          const cur = scopeRef.current;
          const c = { ...(cur.Courier || {}) };
          const w = Number(c.weight || 0);
          const r = Number(c.rate || 0);
          const taxList: any[] = Array.isArray(cur.purchaseTax) ? cur.purchaseTax : [];
          const taxObj = taxList.find((t) => String(t.id) === String(c.taxid));
          const taxPct = Number(taxObj?.percentage || 0);
          let base = w * r;
          if (shortFn === "tamountchanged" && String(args[0] || "") === "tax") {
            const taxAmt = Number(c.taxamount || 0);
            c.amount = Number((base + taxAmt).toFixed(2));
          } else if (shortFn === "tamountchanged" && String(args[0] || "") === "amount") {
            // Keep user-entered total amount
          } else {
            const taxAmt = Number(((base * taxPct) / 100).toFixed(2));
            c.taxamount = taxAmt;
            c.amount = Number((base + taxAmt).toFixed(2));
          }
          setScope((prev) => ({ ...prev, Courier: c }));
        } else if (controllerName === "CourierController" && shortFn === "SearchPOD") {
          const cur = scopeRef.current;
          const c = cur.Courier || {};
          const podList: any[] = Array.isArray(c.podlist) ? [...c.podlist] : [];
          const billNo = String(c.podnumber || "").trim() || `BILL-${podList.length + 1}`;
          const billAmt = Number(c.amount || 0).toFixed(2);
          podList.push({ billno: billNo, billamount: billAmt });
          setScope((prev) => ({
            ...prev,
            Courier: { ...(prev.Courier || {}), podlist: podList },
          }));
          notify(`Added POD bill ${billNo}`, "success");
        } else if (controllerName === "CourierController" && shortFn === "ManagesearchSlideItem") {
          const subAct = String(args[0] || "");
          const target = args[1];
          setScope((prev) => {
            const c = { ...(prev.Courier || {}) };
            if (subAct === "DeletePOD") {
              c.podlist = (c.podlist || []).filter((it: any) => it !== target);
            } else if (subAct === "DeleteSlide") {
              c.attachment = (c.attachment || []).filter((it: any) => it !== target);
            }
            return { ...prev, Courier: c };
          });
        } else if (controllerName === "CourierController" && shortFn === "ShowCustomerDialog") {
          const cur = scopeRef.current;
          const list = (Array.isArray(cur.Customers) && cur.Customers.length > 0
            ? cur.Customers
            : appState.customers.map((c, i) => ({
              id: c.apiId || i + 1,
              name: c.name,
              area: c.city,
              mobileno: c.mobile,
            }))
          ).map((c: any) => ({
            id: c.id,
            name: c.name,
            area: c.city || c.area || "",
            mobileno: c.mobile || c.mobileno || "",
            selected: false,
          }));
          setScope((prev) => ({ ...prev, PopupList: list, Customer: null }));
          setActiveDialogId("SearchCustomer");
        } else if (controllerName === "CourierController" && shortFn === "SearchCustomerPopup") {
          const cur = scopeRef.current;
          const qName = String(cur.name || "").trim().toLowerCase();
          const qMob = String(cur.contactno || "").trim().toLowerCase();
          const qArea = String(cur.area || "").trim().toLowerCase();
          const baseList = Array.isArray(cur.Customers) ? cur.Customers : [];
          const filtered = baseList
            .map((c: any) => ({
              id: c.id,
              name: c.name,
              area: c.city || c.area || "",
              mobileno: c.mobile || c.mobileno || "",
              selected: false,
            }))
            .filter(
              (c: any) =>
                (!qName || String(c.name).toLowerCase().includes(qName)) &&
                (!qMob || String(c.mobileno).toLowerCase().includes(qMob)) &&
                (!qArea || String(c.area).toLowerCase().includes(qArea))
            );
          setScope((prev) => ({ ...prev, PopupList: filtered }));
        } else if (
          (controllerName === "CourierController" || controllerName === "LREntryController") &&
          shortFn === "CaptureImage"
        ) {
          const selector =
            controllerName === "LREntryController"
              ? '.lrentry-upload-row input[type="file"]'
              : '.courier-attach-actions input[type="file"]';
          const fu = document.querySelector<HTMLInputElement>(selector);
          if (fu) fu.click();
          else notify("Use Upload to attach an image file", "info");
        } else if (controllerName === "ItemSearchController" && shortFn === "ItemHistory") {
          const cur = scopeRef.current;
          const bc = String(cur.SearchCondition?.barcode || "").trim();
          if (!bc) {
            notify("Please enter a Barcode to search.", "error");
            continue;
          }
          setGridLoading(true);
          try {
            const res: any = await apiClient.quantoService("WarehouseReportService", "ItemHistory", {
              Item: { ...(cur.SearchCondition || {}), barcode: bc },
            });
            if (!res || res.found === false) {
              setScope((prev) => ({ ...prev, result: null }));
              notify(res?.message || `No records found for barcode "${bc}".`, "info");
            } else {
              setScope((prev) => ({ ...prev, result: res }));
              notify(
                `Loaded ${res.stock?.barcode} (${res.stock?.productname || "Product"}) — Current Stock: ${res.stock?.current_stock ?? res.stock?.qty ?? 0}`,
                "success"
              );
            }
          } catch (err: any) {
            setScope((prev) => ({ ...prev, result: null }));
            notify(err?.message || "Item Locator search failed.", "error");
          } finally {
            setGridLoading(false);
          }
          continue;
        } else if (controllerName === "ItemSearchController" && shortFn === "Moveto") {
          const dest = String(args[0] || "").toLowerCase();
          if (dest === "invoice") navigate("/Invoice");
          else if (dest === "product") navigate("/Product");
          else if (dest === "barcode") navigate("/barcode");
          continue;
        } else if (controllerName === "ItemSearchController" && shortFn === "GetTransferHistory") {
          const cur = scopeRef.current;
          const hist = Array.isArray(cur.result?.stock_history) ? cur.result.stock_history : [];
          setScope((prev) => ({
            ...prev,
            result: prev.result ? { ...prev.result, transferHistories: hist } : prev.result,
          }));
          notify(`Loaded ${hist.length} stock movement record(s).`, "info");
          continue;
        } else if (controllerName === "CourierController" && shortFn === "SwitchPanel") {
          // Handled alongside Navigation.SetMode
        } else if (["Save", "SaveOnly", "SaveAndNext", "ValidateReturnAndSave"].includes(shortFn) || (shortFn === "Selected" && activeDialogId === null)) {
          const curScope = scopeRef.current;
          if (controllerName === "SalesOfferController" && curScope.IsSaleReturn) {
            const retItems: any[] = Array.isArray(curScope.BillItems) ? curScope.BillItems : [];
            if (retItems.length === 0) {
              notify("Please scan a return barcode or load a Return Bill No before saving.", "info");
              continue;
            }
            try {
              const saveRes: any = await apiClient.quantoService("SalesofferreturnService", "Save", {
                Item: {
                  ...(curScope.CurrentBill || {}),
                  returndate: new Date().toISOString().slice(0, 10),
                  particulars: curScope.CurrentBill?.customername || curScope.CurrentBill?.returnbillno || "Sales Return",
                  amount: Number(curScope.CurrentBill?.total || 0),
                  status: "Returned",
                  Billitems: retItems,
                },
              });
              const savedRet = saveRes?.Item || {};
              setScope((prev) => ({
                ...prev,
                BillItems: [],
                CurrentBill: {
                  ...(prev.CurrentBill || {}),
                  Billitems: [],
                  total: 0,
                  totalqty: 0,
                  totalpiece: 0,
                  discount: 0,
                  additionaldiscount: 0,
                  schemediscount: 0,
                  netamount: 0,
                  gst: 0,
                  returnbillno: "",
                  returnreasonid: "",
                },
              }));
              notify(`Sales Return ${savedRet.entryno || ""} saved to SQLite.`, "success");
            } catch (err: any) {
              notify(err?.message || "Sales Return save failed", "error");
            }
            continue;
          }
          const payload = { ...(curScope[entityName] || {}) };
          if (controllerName === "TaxController") {
            const curTaxItem = curScope.TaxItem || {};
            if (Number(curTaxItem.taxpercentage || 0) > 0 && (!Array.isArray(payload.taxitems) || payload.taxitems.length === 0)) {
              payload.taxitems = [{ ...curTaxItem }];
            }
            if (Array.isArray(payload.taxitems) && payload.taxitems.length > 0) {
              const firstSlab = payload.taxitems[0];
              payload.percentage = payload.percentage ?? Number(firstSlab.taxpercentage || 0);
              payload.cgst = payload.cgst ?? Number(firstSlab.cgst || 0);
              payload.sgst = payload.sgst ?? Number(firstSlab.sgst || 0);
              payload.igst = payload.igst ?? Number(firstSlab.igst || 0);
            } else if (curTaxItem.taxpercentage !== undefined) {
              payload.percentage = Number(curTaxItem.taxpercentage || 0);
              payload.cgst = Number(curTaxItem.cgst || 0);
              payload.sgst = Number(curTaxItem.sgst || 0);
              payload.igst = Number(curTaxItem.igst || 0);
            }
          }
          if (controllerName === "CourierController") {
            if (!payload.type || !payload.receivingcompanyid || !payload.companyid) {
              notify("Please select Type of Courier, Company, and Courier Company.", "error");
              continue;
            }
          }
          if (controllerName === "LREntryController") {
            if (curScope.SaveRequest) continue;
            if (!payload.lrcompanyid) {
              notify("Please select Company.", "error");
              continue;
            }
            if (!payload.modeofdelivery) {
              notify("Please select LR Mode.", "error");
              continue;
            }
            if (!String(payload.lrno || "").trim()) {
              notify("Please enter LR No.", "error");
              continue;
            }
            if (!String(payload.lrdate || "").trim()) {
              notify("Please select LR Date.", "error");
              continue;
            }
            if (!payload.supplierid) {
              notify("Please select Supplier.", "error");
              continue;
            }
            if (!payload.agentid) {
              notify("Please select Agent.", "error");
              continue;
            }
            if (!String(payload.lrentrydate || "").trim()) {
              notify("Please select LR Entry Date.", "error");
              continue;
            }
            const bdlVal = payload.noofbundels;
            const boxVal = payload.noofboxes;
            const pcsVal = payload.noofpieces;
            if (bdlVal === "" || bdlVal === null || bdlVal === undefined || Number(bdlVal) <= 0) {
              notify("No Of Bundles must be greater than 0.", "error");
              continue;
            }
            if (boxVal === "" || boxVal === null || boxVal === undefined || Number(boxVal) < 0) {
              notify("Please enter No Of Boxes (0 or more).", "error");
              continue;
            }
            if (pcsVal === "" || pcsVal === null || pcsVal === undefined || Number(pcsVal) <= 0) {
              notify("No Of Pieces must be greater than 0.", "error");
              continue;
            }
            payload.workflow_validate = true;
            payload.client_request_id = clientRequestIdRef.current;
          }
          if (controllerName === "InvoiceController") {
            if (curScope.SaveRequest) continue;
            const linkedLrId = curScope.Invoice?.lrid || workflowState?.active_lr_id || payload.lrid;
            if (!linkedLrId || Number(linkedLrId) <= 0) {
              notify("Complete Step 1 (Transport Entry) before saving Invoice Details.", "error");
              navigate("/LREntry");
              continue;
            }
            const existingDbInvId =
              Number(curScope.Invoice?.id || 0) > 0 && Number(curScope.Invoice?.id || 0) < 1_000_000_000
                ? Number(curScope.Invoice.id)
                : Number(payload.id || 0) > 0 && Number(payload.id || 0) < 1_000_000_000
                  ? Number(payload.id)
                  : 0;
            const queued: any[] = Array.isArray(curScope.Invoice?.Items) ? [...curScope.Invoice.Items] : [];
            const hasCurrentValid =
              Boolean(payload.companyid) &&
              Boolean(payload.suppliercompanyid) &&
              Boolean(String(payload.invoiceno || "").trim());
            if (!hasCurrentValid && queued.length === 0) {
              notify("Please fill required fields: Company, Supplier, and Invoice No.", "error");
              continue;
            }
            if (queued.length > 0 && !hasCurrentValid) {
              const firstQ = queued[0];
              Object.assign(payload, firstQ);
              payload.baseamount = round2(queued.reduce((s, q) => s + Number(q.baseamount || 0), 0));
              payload.discount = round2(queued.reduce((s, q) => s + Number(q.discount || 0), 0));
              payload.taxamount = round2(queued.reduce((s, q) => s + Number(q.taxamount || 0), 0));
              payload.totalamount = round2(queued.reduce((s, q) => s + Number(q.totalamount || 0), 0));
            }
            if (existingDbInvId > 0) {
              payload.id = existingDbInvId;
            } else if (Number(payload.id || 0) > 1_000_000_000) {
              payload.id = 0;
            }
            const preservedStep3Items =
              (Array.isArray(payload.Lrinvoiceitems) && payload.Lrinvoiceitems.length > 0 ? payload.Lrinvoiceitems : null) ||
              (Array.isArray(curScope.Invoice?.Lrinvoiceitems) && curScope.Invoice.Lrinvoiceitems.length > 0
                ? curScope.Invoice.Lrinvoiceitems
                : []);
            if (preservedStep3Items.length > 0) {
              payload.Lrinvoiceitems = preservedStep3Items;
            }
            if (!String(payload.invoicedate || "").trim()) {
              notify("Please select Invoice Date.", "error");
              continue;
            }
            if (!String(payload.entrydate || "").trim()) {
              notify("Please select Entry Date.", "error");
              continue;
            }
            if (String(payload.entrydate) < String(payload.invoicedate)) {
              notify("Entry Date should be greater than or equal to Invoice Date.", "error");
              continue;
            }
            if (
              Number(payload.totalamount || 0) <= 0 &&
              Number(payload.baseamount || 0) <= 0 &&
              (!Array.isArray(payload.Lrinvoicetaxitems) || payload.Lrinvoicetaxitems.length === 0) &&
              queued.length === 0
            ) {
              notify("Please add invoice amount/tax items (Total Amount > 0) before saving.", "error");
              continue;
            }
            if (curScope.companygst && curScope.suppliergst) {
              const shouldInterstate = curScope.suppliergst.slice(0, 2) !== curScope.companygst.slice(0, 2);
              if (Boolean(payload.isinterstatesale) !== shouldInterstate) {
                notify(
                  shouldInterstate
                    ? "Supplier from other state, please mark as Interstate."
                    : "Supplier from local state, please uncheck Interstate.",
                  "error"
                );
                continue;
              }
            }
            payload.lrid = Number(linkedLrId);
            payload.lrentryno = curScope.Invoice?.lrentryno || workflowState?.lr_summary?.lrentryno || payload.lrentryno || "";
            payload.lrno = curScope.Invoice?.lrnoInfo || curScope.Invoice?.lrno || payload.lrno || "";
            payload.lrnoInfo = curScope.Invoice?.lrnoInfo || payload.lrno;
            payload.lrexpense = curScope.Invoice?.lrexpense ?? workflowState?.lr_summary?.lrexpense ?? 0;
            payload.statusid = 2;
            payload.workflow_source = "lr_workflow";
            payload.client_request_id = clientRequestIdRef.current;
            if (hasCurrentValid && queued.length > 0) {
              const curSnap = { ...payload };
              delete (curSnap as any).Items;
              delete (curSnap as any).Lrinvoiceitems;
              const matchIdx = queued.findIndex(
                (q) =>
                  (payload.id && Number(q.id) === Number(payload.id)) ||
                  (payload.invoiceno && String(q.invoiceno || "").toLowerCase() === String(payload.invoiceno).toLowerCase())
              );
              if (matchIdx >= 0) queued[matchIdx] = { ...queued[matchIdx], ...curSnap };
              else if (queued.length === 1) queued[0] = { ...queued[0], ...curSnap };
              else queued.push(curSnap);
              payload.Items = queued;
            } else {
              const singleSnap = { ...payload };
              delete (singleSnap as any).Items;
              delete (singleSnap as any).Lrinvoiceitems;
              payload.Items = queued.length > 0 ? queued : [singleSnap];
            }
          }
          if (controllerName === "NonTextileSaleController") {
            const billItems: any[] = Array.isArray(curScope.billItems) ? curScope.billItems : [];
            if (billItems.length === 0) {
              notify("Please add at least one item before saving the Touch Sale bill.", "info");
              continue;
            }
            const itemsPayload = billItems
              .filter((x: any) => x.id || x.productid || x.productId)
              .map((x: any) => ({
                productid: Number(x.productid || x.id || x.productId),
                qty: Number(x.qty || 1),
                price: Number(x.price || 0),
                receivable: Number(x.receivable || 0),
              }));
            if (itemsPayload.length > 0 && apiConnected) {
              try {
                const saveRes: any = await apiClient.quantoService("BillService", "SaveTouchBill", {
                  Item: {
                    phoneno: curScope.customerPhone || "",
                    paymentmode: args[0] === true ? "cash" : String(args[0] || "") === "upi" ? "upi" : "card",
                    discount: 0,
                    Billitems: itemsPayload,
                  },
                });
                await syncFromApi();
                const savedBill = Array.isArray(saveRes?.Bills) && saveRes.Bills[0] ? saveRes.Bills[0] : {};
                setScope((prev) => ({
                  ...prev,
                  LastBill: {
                    id: savedBill.id || saveRes?.id || 0,
                    billno: savedBill.billno || `SVS-TS-${Date.now()}`,
                    total: savedBill.total ?? curScope.BillValue ?? 0,
                  },
                  billItems: [],
                  BillValue: 0,
                  BillQty: 0,
                  query: "",
                }));
                notify(`Touch Bill ${savedBill.billno || ""} saved cleanly to SQLite`, "success");
              } catch (err: any) {
                notify(err?.message || "SaveTouchBill failed", "error");
              }
              continue;
            }
          }
          try {
            // Domain POS bill persistence to Thari ERP SQLite /invoices
            if (
              (controllerName === "SalesOfferController" || controllerName === "POSInvoiceController") &&
              Array.isArray(curScope.BillItems) &&
              curScope.BillItems.length > 0
            ) {
              const itemsPayload = curScope.BillItems.filter((x: any) => x.productId).map((x: any) => ({
                product_id: Number(x.productId),
                quantity: Number(x.qty || 1),
                barcode: x.barcode || x.displaycode || undefined,
                unit_price: Number(x.etprice || x.price || 0) || undefined,
              }));
              if (itemsPayload.length > 0 && apiConnected) {
                const inv = await apiClient.createInvoice({
                  customer_id: Number(curScope.CurrentBill?.customerid || 0) || null,
                  items: itemsPayload,
                  discount: Number(curScope.CurrentBill?.discount || 0),
                  payment_mode: String(curScope.CurrentBill?.paymentmode || "upi").toLowerCase() as any,
                  allow_negative_stock: true,
                });
                await syncFromApi();
                setScope((prev) => ({
                  ...prev,
                  CurrentBill: { ...(prev.CurrentBill || {}), id: inv.id, billno: inv.bill_no },
                  lastBills: [
                    { k: inv.bill_no, billno: inv.bill_no, amount: inv.total, total: inv.total, info: prev.CurrentBill?.customername || "Counter" },
                    ...(prev.lastBills || []).slice(0, 4),
                  ],
                }));
                notify(`Bill ${inv.bill_no} saved cleanly to SQLite`, "success");
                continue;
              }
            }

            if (controllerName === "DirectEntryController") {
              const invPayload = { ...(curScope.Invoice || {}), isdirectpurchase: true };
              if (!invPayload.companyid || Number(invPayload.companyid) === 0) {
                notify("Please select Company.", "error");
                continue;
              }
              if (!invPayload.suppliercompanyid || Number(invPayload.suppliercompanyid) === 0) {
                notify("Please select Supplier.", "error");
                continue;
              }
              if (!String(invPayload.invoiceno || "").trim()) {
                notify("Please enter Invoice No.", "error");
                continue;
              }
              if (!String(invPayload.invoicedate || "").trim()) {
                notify("Please select Invoice Date.", "error");
                continue;
              }
              if (!Array.isArray(invPayload.Lrinvoiceitems) || invPayload.Lrinvoiceitems.length === 0) {
                notify("Add at least one purchase item (+) before saving.", "error");
                continue;
              }
              const supObj = (curScope.SupplierCompany || []).find((s: any) => String(s.id) === String(invPayload.suppliercompanyid));
              const compObj = (curScope.BuyingCompany || []).find((c: any) => String(c.id) === String(invPayload.companyid));
              const supGst = supObj?.gstno || supObj?.gst || "";
              const coGst = compObj?.gstno || "";
              if (supGst && coGst) {
                const sameState = supGst.slice(0, 2) === coGst.slice(0, 2);
                if (!sameState && !invPayload.isinterstatesale) {
                  notify("Different state supplier GSTIN — check IGST.", "error");
                  continue;
                }
                if (sameState && invPayload.isinterstatesale) {
                  notify("Same state supplier GSTIN — uncheck IGST.", "error");
                  continue;
                }
              }
              try {
                const saveRes: any = await apiClient.quantoService("LrinvoiceService", "SaveInvoiceItems", { Item: invPayload });
                const savedInv = saveRes?.Item || { ...invPayload, id: saveRes?.id || Date.now() };
                const freshRows = await apiClient.quantoService("LrinvoiceService", "Search", {});
                const nextRows = Array.isArray(freshRows) ? freshRows : [];
                const nextItems = Array.isArray(savedInv.Lrinvoiceitems) ? savedInv.Lrinvoiceitems : invPayload.Lrinvoiceitems;
                const allProds = curScope.AllProductList || curScope.ProductList || [];
                const nextTotals = computeInvTotals(nextItems, savedInv, allProds);
                nextTotals.purchasediscount = nextTotals.discount;
                try {
                  localStorage.setItem("quanto_lastsaved_directpurchase", JSON.stringify(savedInv));
                } catch {
                  // ignore
                }
                const maxSno = nextItems.reduce((m: number, r: any) => Math.max(m, Number(r.sno || 0)), 0);
                setScope((prev) => ({
                  ...prev,
                  Invoice: {
                    ...savedInv,
                    entrydate: toInputDate(savedInv.entrydate) || prev.Invoice?.entrydate,
                    invoicedate: toInputDate(savedInv.invoicedate) || prev.Invoice?.invoicedate,
                    lrdate: toInputDate(savedInv.lrdate) || prev.Invoice?.lrdate,
                    bundles: savedInv.bundles ?? savedInv.noofbundle ?? prev.Invoice?.bundles ?? "",
                  },
                  Total: nextTotals,
                  ItemDetails: createEmptyInvItem(maxSno + 1),
                  LastEntryNo: savedInv.invoiceentryno ? `Last Entry No: ${savedInv.invoiceentryno}` : prev.LastEntryNo,
                  SearchResult: nextRows,
                  List: nextRows,
                }));
                notify(`Direct Purchase ${savedInv.invoiceentryno || savedInv.invoiceno || ""} saved to SQLite.`, "success");
              } catch (err: any) {
                notify(err?.message || "Save failed", "error");
              }
              continue;
            }
            if (controllerName === "LRInvoiceItemsController") {
              if (curScope.SaveRequest) continue;
              const invPayload = { ...(curScope.Invoice || {}) };
              if (!invPayload.id || Number(invPayload.id) <= 0 || !invPayload.lrid) {
                notify("Complete Step 2 (Invoice Details) before saving Product Entry.", "error");
                continue;
              }
              let invItemsCheck: any[] = Array.isArray(invPayload.Lrinvoiceitems) ? [...invPayload.Lrinvoiceitems] : [];
              // If user edited a row in the form and clicked Save directly without clicking Check first, commit that edit
              if (curScope.ItemDetails?.IsEditItem) {
                const edDet = curScope.ItemDetails;
                const edPid = Number(curScope.ProductSearch?.ProductID || edDet.productid || 0);
                if (edPid > 0 && Number(edDet.buyingqty || 0) > 0) {
                  const allProdsEd: any[] = curScope.AllProductList || curScope.ProductList || [];
                  const edComp = recomputeInvItem(
                    { ...edDet, productid: edPid },
                    invPayload,
                    curScope.PurchaseTax || [],
                    "tax"
                  );
                  const edProd = allProdsEd.find((p: any) => Number(p.id) === edPid);
                  edComp.Details = {
                    ...(edComp.Details || {}),
                    productid: edPid,
                    productname: edProd?.name || edComp.Details?.productname || "",
                    printingname: edProd?.name || edComp.Details?.printingname || "",
                  };
                  edComp.productname = edComp.Details.productname;
                  edComp.IsEditItem = false;
                  const rk = edDet._rowKey;
                  invItemsCheck = invItemsCheck.map((it, idx) =>
                    (it.uniqueid ?? it.sno ?? idx) === rk ? { ...edComp, _rowKey: undefined } : it
                  );
                }
              }
              if (invItemsCheck.length === 0) {
                notify("Add at least one inventory item (+) before saving.", "error");
                continue;
              }
              if (invItemsCheck.some((it) => !it.productid || Number(it.buyingqty || 0) <= 0)) {
                notify("Every product row must have a Product and Qty > 0.", "error");
                continue;
              }
              invPayload.Lrinvoiceitems = invItemsCheck;
              invPayload.statusid = 2;
              invPayload.workflow_source = "lr_workflow";
              invPayload.client_request_id = clientRequestIdRef.current;
              setScope((prev) => ({ ...prev, SaveRequest: true }));
              try {
                const saveRes: any = await apiClient.quantoService("LrinvoiceService", "SaveInvoiceItems", { Item: invPayload });
                const savedInv = saveRes?.Item || { ...invPayload, id: saveRes?.id || Date.now() };
                clientRequestIdRef.current = makeClientRequestId("invitems");
                const freshRows = await apiClient.quantoService("LrinvoiceService", "Search", {});
                const nextRows = Array.isArray(freshRows) ? freshRows : [];
                const nextItems = Array.isArray(savedInv.Lrinvoiceitems) ? savedInv.Lrinvoiceitems : invPayload.Lrinvoiceitems;
                const allProds = curScope.AllProductList || curScope.ProductList || [];
                const nextTotals = computeInvTotals(nextItems, savedInv, allProds);
                try {
                  localStorage.setItem("quanto_lastsaved_inventory", JSON.stringify(savedInv));
                } catch {
                  // ignore
                }
                const maxSno = nextItems.reduce((m: number, r: any) => Math.max(m, Number(r.sno || 0)), 0);
                markCleanOnNextRenderRef.current = true;
                refCache.clear();
                clearDraftForRoute(activeRouteRef.current);
                setScope((prev) => ({
                  ...prev,
                  Invoice: { ...savedInv, statusid: 2, Lrinvoiceitems: nextItems },
                  Total: nextTotals,
                  ItemDetails: createEmptyInvItem(maxSno + 1),
                  SearchResult: nextRows,
                  List: nextRows,
                }));
                void syncFromApi?.();
                if (saveRes?.workflow) {
                  publishTransportWorkflow(saveRes.workflow);
                  setWorkflowState(saveRes.workflow);
                } else {
                  const wfUpd = await refreshTransportWorkflow(3, savedInv.lrid, savedInv.id);
                  if (wfUpd) setWorkflowState(wfUpd);
                }
                notify(`Product Entry for Invoice ${savedInv.invoiceno || ""} saved to SQLite.`, "success");
                if (args[0] === true) {
                  navigate("/barcode");
                }
              } catch (err: any) {
                notify(err?.message || "Save failed", "error");
              } finally {
                setScope((prev) => ({ ...prev, SaveRequest: false }));
              }
              continue;
            }
            if (controllerName === "LRPOGrnController") {
              const invPayload = { ...(curScope.Invoice || {}), is_grn: true };
              if (!invPayload.suppliercompanyid && !invPayload.supplierid) {
                notify("Please select Supplier before saving.", "error");
                continue;
              }
              const items: any[] = Array.isArray(invPayload.Lrinvoiceitems) ? invPayload.Lrinvoiceitems : [];
              const actionName = items.length > 0 ? "SaveInvoiceItems" : "Save";
              if (items.length === 0 && !String(invPayload.invoiceno || "").trim()) {
                notify("Please enter Invoice No or add at least one GRN item.", "error");
                continue;
              }
              try {
                const saveRes: any = await apiClient.quantoService("LrinvoiceService", actionName, { Item: invPayload });
                const savedInv = saveRes?.Item || { ...invPayload, id: saveRes?.id || Date.now() };
                const freshRows = await apiClient.quantoService("LrinvoiceService", "Search", {});
                const nextRows = Array.isArray(freshRows) ? freshRows : [];
                const nextItems = Array.isArray(savedInv.Lrinvoiceitems) ? savedInv.Lrinvoiceitems : items;
                const allProds = curScope.AllProductList || curScope.ProductList || [];
                const nextTotals = computeInvTotals(nextItems, savedInv, allProds);
                try {
                  localStorage.setItem("quanto_lastsaved_lrpogrn", JSON.stringify(savedInv));
                } catch {
                  // ignore storage errors
                }
                const maxSno = nextItems.reduce((m: number, r: any) => Math.max(m, Number(r.sno || 0)), 0);
                setScope((prev) => ({
                  ...prev,
                  Invoice: {
                    ...savedInv,
                    entrydate: toInputDate(savedInv.entrydate) || prev.Invoice?.entrydate,
                    invoicedate: toInputDate(savedInv.invoicedate) || prev.Invoice?.invoicedate,
                    Lrinvoiceitems: nextItems,
                  },
                  Total: nextTotals,
                  TaxList: buildGrnTaxBreakdown(nextItems, savedInv),
                  ItemDetails: createEmptyInvItem(maxSno + 1),
                  SearchResult: nextRows,
                  List: nextRows,
                }));
                notify(`GRN ${savedInv.invoiceno || savedInv.invoiceentryno || ""} saved to SQLite.`, "success");
                if (args[0] === true) {
                  navigate("/barcode");
                }
              } catch (err: any) {
                notify(err?.message || "Save failed", "error");
              }
              continue;
            }
            if (controllerName === "BarcodeController") {
              const itemToSave = args[0] || curScope.currentitem;
              const inv = curScope.Invoice || {};
              if (!inv.id || !itemToSave) {
                notify("Select an item row before saving.", "info");
                continue;
              }
              try {
                const saveRes: any = await apiClient.quantoService("LrinvoiceitemsService", "Save", {
                  invoiceid: inv.id,
                  Item: itemToSave,
                });
                const norm = normalizeBarcodeInvoice(
                  saveRes?.Invoice || inv,
                  curScope.SupplierCompany || curScope.Suppliers || [],
                  curScope.BuyingCompany || []
                );
                const allBarcodesDone =
                  Array.isArray(norm.Lrinvoiceitems) &&
                  norm.Lrinvoiceitems.length > 0 &&
                  norm.Lrinvoiceitems.every((li: any) => String(li.barcode || "").trim().length > 0);
                refCache.clear();
                clearDraftForRoute(activeRouteRef.current);
                setScope((prev) => ({
                  ...prev,
                  Invoice: norm,
                  totalqty: norm.noofpieces,
                  totalsalableqty: norm.generatedpieces,
                  currentitem: norm.Lrinvoiceitems.find((x: any) => String(x.id) === String(itemToSave.id)) || itemToSave,
                }));
                if (allBarcodesDone) {
                  const wfReset = await resetTransportWorkflowState();
                  if (wfReset) setWorkflowState(wfReset);
                  clientRequestIdRef.current = makeClientRequestId("lrwf");
                  clearDraftForRoute("/lrentry");
                  clearDraftForRoute("/invoice");
                  clearDraftForRoute("/lrinvoiceitems");
                  clearDraftForRoute("/barcode");
                  void syncFromApi?.();
                  notify("Barcode saved! All items complete — Transport Entry is refreshed for the next entry.", "success");
                } else {
                  notify("Barcode item saved to SQLite.", "success");
                }
              } catch (err: any) {
                notify(err?.message || "Save failed", "error");
              }
              continue;
            }
            if (controllerName === "IssueLRController") {
              const issuePayload = { ...(curScope.IssueLR || {}) };
              if (!issuePayload.collectingby || Number(issuePayload.collectingby) === 0) {
                notify("Please select Collected By.", "error");
                continue;
              }
              if (!String(issuePayload.issuedate || "").trim()) {
                notify("Please select Issue Date.", "error");
                continue;
              }
              const items: any[] = Array.isArray(issuePayload.lrissuelist) ? issuePayload.lrissuelist : [];
              if (items.length === 0) {
                notify("Please add at least one LR / Entry row before saving.", "error");
                continue;
              }
              try {
                const saveRes: any = await apiClient.quantoService("LrissueService", "Save", { Item: issuePayload });
                const savedIssue = saveRes?.Item || { ...issuePayload, id: saveRes?.id || Date.now() };
                const freshRows = await apiClient.quantoService("LrissueService", "Search", {});
                const nextRows = Array.isArray(freshRows) ? freshRows : [];
                const savedList = Array.isArray(savedIssue.lrissuelist) ? savedIssue.lrissuelist : items;
                setScope((prev) => ({
                  ...prev,
                  IssueLR: {
                    ...savedIssue,
                    issuedate: toInputDate(savedIssue.issuedate) || prev.IssueLR?.issuedate,
                    lrissuelist: savedList,
                    ...recomputeIssueLRTotals(savedList),
                  },
                  SearchResult: nextRows,
                  List: nextRows,
                }));
                notify(`Transport Issue ${savedIssue.issueno || ""} saved to SQLite.`, "success");
              } catch (err: any) {
                notify(err?.message || "Save failed", "error");
              }
              continue;
            }
            if (controllerName === "OutwardsController") {
              const ow = { ...(curScope.OutWards || {}) };
              if (!ow.packedon) {
                notify("Please select Date.", "error");
                continue;
              }
              if (!ow.companyid || Number(ow.companyid) === 0) {
                notify("Please select From Company.", "error");
                continue;
              }
              if (!ow.packedby || Number(ow.packedby) === 0) {
                notify("Please select Packed By.", "error");
                continue;
              }
              if (!ow.fromlocationid || Number(ow.fromlocationid) === 0) {
                notify("Please select From Location.", "error");
                continue;
              }
              if (!ow.tolocationid || Number(ow.tolocationid) === 0) {
                notify("Please select To Location.", "error");
                continue;
              }
              const items: any[] = Array.isArray(ow.items) ? ow.items : [];
              if (items.length === 0) {
                notify("Please add at least one stock item to the Outward grid before saving.", "error");
                continue;
              }
              try {
                const saveRes: any = await apiClient.quantoService("BundlesService", "Outward", { Item: ow });
                const savedOw = saveRes?.Item || saveRes?.OutWards || { ...ow, id: saveRes?.id || Date.now() };
                setScope((prev) => ({
                  ...prev,
                  OutWards: {
                    ...savedOw,
                    packedon: toInputDate(savedOw.packedon) || prev.OutWards?.packedon,
                    items: Array.isArray(savedOw.items) ? savedOw.items : items,
                    cansave: savedOw.cansave !== false,
                    candelete: true,
                    canreject: true,
                  },
                }));
                notify(`Stock Outward ${savedOw.code || ""} saved to SQLite.`, "success");
              } catch (err: any) {
                notify(err?.message || "Save failed", "error");
              }
              continue;
            }
            if (controllerName === "SupplierPaymentController") {
              const sp = { ...(curScope.SupplierPayment || {}) };
              if (activeDialogId === "SaveAllDialog") {
                const picked = (curScope.LoadPendinginvoice || [])
                  .filter((r: any) => Number(r.settlementamount || 0) !== 0)
                  .map((r: any) => ({
                    supplierid: Number(r.supplierid || r.suppliercompanyid || 0),
                    suppliercompanyid: Number(r.suppliercompanyid || r.supplierid || 0),
                    invoiceid: r.lrinvoiceid,
                    invoicetype: r.invoicetype,
                    companyid: r.companyid,
                    invoiceno: r.invoiceno,
                    invoicedate: r.invoicedate,
                    paidamount: r.isinvoice || r.isjobwork || r.iscreditnote ? Number(r.settlementamount || 0) : -Number(r.settlementamount || 0),
                    discountamount: 0,
                    isinvoice: Boolean(r.isinvoice),
                    isjobwork: Boolean(r.isjobwork),
                    isdebitnote: Boolean(r.isdebitnote),
                    iscreditnote: Boolean(r.iscreditnote),
                    islrinvoicereturn: Boolean(r.isdebitnote),
                    supplier: r.supplier || "",
                  }));
                if (picked.length === 0) {
                  notify("No selected invoices to save.", "error");
                  continue;
                }
                try {
                  const res: any = await apiClient.quantoService("SupplierpaymentService", "SaveAll", {
                    Item: { ...sp, Supplierpaymentinvoice: picked },
                  });
                  setActiveDialogId(null);
                  const todayIso = new Date().toISOString().slice(0, 10);
                  setScope((prev) => ({ ...prev, ...createSupplierPaymentInit(todayIso) }));
                  notify(`Saved ${res?.count || 1} supplier payment(s) to SQLite.`, "success");
                } catch (err: any) {
                  notify(err?.message || "SaveAll failed", "error");
                }
                continue;
              }
              const isMultiChq = Number(sp.paymentmode) === 3;
              const supObj = (curScope.SupplierCompanyList || []).find((x: any) => String(x.id) === String(sp.suppliercompanyid));
              const paidVal = isMultiChq ? Number(curScope.TotalChequeAmount || 0) : parseFloat(sp.paidamount || 0) || 0;
              if (paidVal <= 0 && (!Array.isArray(sp.Supplierpaymentinvoice) || sp.Supplierpaymentinvoice.length === 0)) {
                notify("Please enter Paid Amount or add invoices first.", "error");
                continue;
              }
              if (!sp.paymentdate) {
                notify("Please select Payment Date.", "error");
                continue;
              }
              if (!sp.suppliercompanyid || Number(sp.suppliercompanyid) === 0) {
                notify("Please select Supplier.", "error");
                continue;
              }
              if (!sp.companyid || Number(sp.companyid) === 0) {
                notify("Please select Company.", "error");
                continue;
              }
              const expectedPay = sp.tdsoninv
                ? round2(Number(curScope.TotalInvoiceAmount || 0) - Number(curScope.TotalDiscountAmount || 0))
                : round2(Number(curScope.TotalInvoiceAmount || 0) - Number(curScope.TotalDiscountAmount || 0) - Number(sp.tdsamount || 0));
              if (Array.isArray(sp.Supplierpaymentinvoice) && sp.Supplierpaymentinvoice.length > 0 && Math.abs(paidVal - expectedPay) > 1) {
                notify(`Paid Amount (${paidVal}) differs from Payable (${expectedPay}). Click Paid Amount fill button first.`, "error");
                continue;
              }
              const bankObj = (curScope.Banks || []).find((b: any) => String(b.id) === String(sp.bankid));
              const saveItem = {
                ...sp,
                supplierid: Number(sp.supplierid || sp.suppliercompanyid),
                paidamount: paidVal,
                bankname: bankObj?.name || "",
                bankcheques: isMultiChq
                  ? sp.bankcheques || []
                  : [{
                    bankid: Number(sp.bankid || 0),
                    chequedate: sp.chequedate || sp.paymentdate,
                    chequeno: sp.referencedetail || "",
                    amount: paidVal,
                    sourcetype: "SPMT",
                    companyid: Number(sp.companyid),
                    accountname: supObj?.name || "",
                  }],
              };
              try {
                const res: any = await apiClient.quantoService("SupplierpaymentService", "Save", { Item: saveItem });
                const receipt = res?.Item?.receiptno || res?.receiptno || "";
                const todayIso = new Date().toISOString().slice(0, 10);
                setScope((prev) => ({
                  ...prev,
                  ...createSupplierPaymentInit(todayIso),
                  Navigation: buildNavObject("EDIT", (nm) =>
                    setScope((p2) => ({ ...p2, ShowSearch: nm === "SEARCH", ShowNew: nm === "EDIT", Navigation: buildNavObject(nm, () => { }) }))
                  ),
                }));
                notify(`Successfully saved Supplier Payment${receipt ? ` (${receipt})` : ""}`, "success");
              } catch (err: any) {
                notify(err?.message || "Save failed", "error");
              }
              continue;
            }
            if (controllerName === "TransportPaymentController") {
              const tp = { ...(curScope.TransportPayment || {}) };
              const isMulti = Number(tp.paymentmode) === 3;
              const paidVal = isMulti ? Number(curScope.TotalChequeAmount || 0) : parseFloat(tp.paidamount || 0) || 0;
              if (paidVal <= 0) {
                notify("Please enter Paid Amount.", "error");
                continue;
              }
              if (!tp.paymentdate) {
                notify("Please select Payment Date.", "error");
                continue;
              }
              if (!tp.transportid || Number(tp.transportid) === 0) {
                notify("Please select Transport.", "error");
                continue;
              }
              if (!tp.companyid || Number(tp.companyid) === 0) {
                notify("Please select Company.", "error");
                continue;
              }
              const trObj = (curScope.Transports || []).find((t: any) => String(t.id) === String(tp.transportid));
              const invItems = (curScope.LoadPendinginvoice || [])
                .filter((i: any) => (i.id && Number(i.id) > 0) || Number(i.settlementamount || 0) > 0 || Number(i.discountamount || 0) > 0)
                .map((i: any) => ({
                  ...i,
                  transportid: Number(tp.transportid),
                  paidamount: Number(i.settlementamount || 0),
                  discountamount: Number(i.discountamount || 0),
                }));
              const saveItem = {
                ...tp,
                paidamount: paidVal,
                Transportpaymentinvoice: invItems,
                bankcheques: isMulti
                  ? tp.bankcheques || []
                  : [{
                    bankid: Number(tp.bankid || 0),
                    chequedate: tp.chequedate || tp.paymentdate,
                    chequeno: tp.referencedetail || "",
                    amount: paidVal,
                    sourcetype: "TPMT",
                    companyid: Number(tp.companyid),
                    accountname: trObj?.name || "",
                  }],
              };
              try {
                const res: any = await apiClient.quantoService("TransportpaymentService", "Save", { Item: saveItem });
                const receipt = res?.Item?.receiptno || res?.receiptno || "";
                const todayIso = new Date().toISOString().slice(0, 10);
                setScope((prev) => ({
                  ...prev,
                  ...createTransportPaymentInit(todayIso),
                  Navigation: {
                    ...buildNavObject("EDIT", (nm) =>
                      setScope((p2) => ({ ...p2, ShowSearch: nm === "SEARCH", ShowNew: nm === "EDIT", Navigation: { ...buildNavObject(nm, () => { }), delete: false, print: false } }))
                    ),
                    delete: false,
                    print: false,
                  },
                }));
                notify(`Successfully saved Transport Payment${receipt ? ` (${receipt})` : ""}`, "success");
              } catch (err: any) {
                notify(err?.message || "Save failed", "error");
              }
              continue;
            }
            if (controllerName === "CustomerPaymentController") {
              const cp = { ...(curScope.CustomerPayment || {}) };
              const pi = { ...(cp.paymentinfo || {}) };
              const picked = (curScope.LoadPendinginvoice || []).filter(
                (r: any) => Number(r.settlementamount || 0) !== 0 || Number(r.discountamount || 0) !== 0
              );
              if (picked.length === 0) {
                notify("Please allocate at least one bill amount before saving.", "error");
                continue;
              }
              const firstCompId = picked[0].companyid || curScope.SearchPaymentCondition?.companyid || 1;
              const firstCustId = picked[0].customerid || curScope.SearchPaymentCondition?.customerid || 0;
              if (picked.some((r: any) => String(r.customerid) !== String(firstCustId))) {
                notify("Can't collect payment for different customers in a single receipt!", "error");
                continue;
              }
              const paidAmt = parseFloat(pi.paidamount || cp.amount || 0) || 0;
              const rounding = Number(curScope.RoundingAmount || 0);
              const expected = round2(Number(curScope.AddedAmount || 0) - Number(curScope.TDSAmount || 0));
              if (paidAmt <= 0 && round2(paidAmt + rounding) !== expected) {
                notify("Please enter the Paid Amount.", "error");
                continue;
              }
              if (Math.abs(round2(paidAmt + rounding) - expected) > 1) {
                notify(`Entered Paid Amount (${paidAmt}) differs from Allocated payable (${expected}).`, "error");
                continue;
              }
              const invPayload = picked.map((r: any) => ({
                type: 4,
                paid: Number(r.settlementamount || 0),
                billid: r.billid,
                paidcustomerinvoiceid: r.paidcustomerinvoiceid ?? r.id,
                customerid: r.customerid,
                billno: r.billno,
                companyid: r.companyid,
                discount: Number(r.discountamount || 0),
                transactiondate: r.billdate || new Date().toISOString().slice(0, 10),
              }));
              const saveItem = {
                ...cp,
                companyid: Number(firstCompId),
                customerid: Number(firstCustId),
                customername: picked[0].customername || curScope.SearchPaymentCondition?.customername || "",
                amount: paidAmt,
                rounding,
                tdsamount: Number(curScope.TDSAmount || 0),
                paymentinfo: { ...pi, paidamount: paidAmt, payableamount: Number(curScope.TotalPending || 0) },
                Customerinvoice: invPayload,
              };
              try {
                const res: any = await apiClient.quantoService("CustomerpaymentService", "Save", { item: saveItem });
                const receiptNo = res?.receiptno || res?.Item?.receiptno || "";
                const savedId = res?.id || res?.Item?.id || 0;
                const todayIso = new Date().toISOString().slice(0, 10);
                setScope((prev) => ({
                  ...prev,
                  ...createCustomerPaymentInit(todayIso),
                  LastPaymentID: savedId,
                  LastPaymentNo: receiptNo,
                  Navigation: { ...buildNavObject("EDIT", () => { }), delete: false, print: false },
                }));
                notify(`Successfully saved receipt ${receiptNo}`, "success");
              } catch (err: any) {
                notify(err?.message || "Save failed", "error");
              }
              continue;
            }
            if (controllerName === "ChequeBoxController") {
              const cb = { ...(curScope.ChequeBox || {}) };
              if (!String(cb.chequeno || "").trim()) {
                notify("Please enter Cheque Number", "info");
                continue;
              }
              if (!cb.amount || Number(cb.amount) <= 0) {
                notify("Please enter Amount", "info");
                continue;
              }
              try {
                const saved: any = await apiClient.quantoService("BankchequetransactionService", "Save", {
                  Item: cb,
                });
                const isUpdate = Boolean(cb.id && Number(cb.id) > 0);
                setScope((prev) => ({
                  ...prev,
                  ChequeGridVisible: true,
                  ChequeBox: createEmptyChequeBox(),
                  SearchResult: isUpdate
                    ? (prev.SearchResult || []).map((r: any) => (String(r.id) === String(saved.id) ? saved : r))
                    : [...(prev.SearchResult || []), saved],
                }));
                notify("Cheque Details Saved Successfully!", "success");
              } catch (err: any) {
                notify(err?.message || "Save failed", "error");
              }
              continue;
            }
            if (controllerName === "VoucherController") {
              const v = { ...(curScope.Voucher || {}) };
              if (!v.voucherdate) {
                notify("Please enter the voucher date", "info");
                continue;
              }
              if (!v.employeeid || Number(v.employeeid) === 0) {
                notify("Please select relevant employee", "info");
                continue;
              }
              if (!v.companyid || Number(v.companyid) === 0) {
                notify("Please select relevant company", "info");
                continue;
              }
              if (!v.locationid || Number(v.locationid) === 0) {
                notify("Please select location", "info");
                continue;
              }
              if (v.vouchertype === undefined || v.vouchertype === null || v.vouchertypeid === "") {
                notify("Please select voucher type", "info");
                continue;
              }
              if (!v.adjustmentledgerid || Number(v.adjustmentledgerid) === 0) {
                notify("Please select party name", "info");
                continue;
              }
              if (!v.amount || Number(v.amount) === 0) {
                notify("Please enter the amount", "info");
                continue;
              }
              if (!Array.isArray(v.voucheritems) || v.voucheritems.length === 0) {
                notify("Please add ledgers to voucher", "info");
                continue;
              }
              const adjCredit = Number(v.crdr || 1) === 1;
              const itemsToSave = [...v.voucheritems];
              if (v.TaxInfo?.HasTax && Array.isArray(v.TaxInfo.TaxLedgers)) {
                itemsToSave.push(...v.TaxInfo.TaxLedgers);
              }
              const normalizedItems = itemsToSave.map((vi: any) => {
                const rawAmt = Number(vi.amount || 0) || 0;
                return rawAmt < 0
                  ? { ...vi, amount: Math.abs(rawAmt), iscredit: adjCredit }
                  : { ...vi, amount: rawAmt, iscredit: !adjCredit };
              });
              const saveItem = {
                ...v,
                adjustmentcredit: adjCredit,
                voucheritems: normalizedItems,
              };
              try {
                const res: any = await apiClient.quantoService("VoucherService", "Save", { item: saveItem });
                const todayIso = new Date().toISOString().slice(0, 10);
                const freshList = await apiClient.quantoService("VoucherService", "Search", { Item: curScope.SearchCondition || {} });
                const nextSearchRows = Array.isArray(freshList)
                  ? buildVoucherSearchRows(
                    freshList,
                    curScope.allledgerlist || [],
                    curScope.PurchaseType || [],
                    curScope.Location || [],
                    curScope.refvouchertypelist || [],
                    curScope.ExpandedVoucherIds || {}
                  )
                  : [];
                setScope((prev) => ({
                  ...prev,
                  LastVoucher: { ...res, crdr: v.crdr },
                  Voucher: {
                    ...createEmptyVoucherEntity(todayIso),
                    vouchertypeid: v.vouchertypeid,
                    vouchertype: v.vouchertype,
                    employeeid: v.employeeid,
                    companyid: v.companyid,
                    locationid: v.locationid,
                    crdr: v.crdr,
                  },
                  Voucheritems: createEmptyVoucherItem(todayIso),
                  SearchResult: nextSearchRows,
                  List: nextSearchRows,
                }));
                notify(`Successfully saved voucher ${res?.voucherno || ""}`, "success");
              } catch (err: any) {
                notify(err?.message || "Save failed", "error");
              }
              continue;
              continue;
            }
            if (controllerName === "PurchaseReturnController") {
              const pr = { ...(curScope.PurchaseReturn || {}) };
              if (!pr.companyid || Number(pr.companyid) === 0) {
                notify("Please select Company.", "error");
                continue;
              }
              if (!pr.locationid || Number(pr.locationid) === 0) {
                notify("Please select Stock Location.", "error");
                continue;
              }
              if (!pr.returndate) {
                notify("Please select Date.", "error");
                continue;
              }
              const items: any[] = Array.isArray(pr.Lrinvoicereturnitems) ? pr.Lrinvoicereturnitems : [];
              if (items.length === 0) {
                notify("Please add at least one item via Barcode Search before saving.", "error");
                continue;
              }
              try {
                const saveRes: any = await apiClient.quantoService("LrinvoicereturnService", "Save", { Item: pr });
                const savedPr = saveRes?.Item || { ...pr, id: saveRes?.id || Date.now() };
                const hydrated = recomputePurchaseReturnState(
                  Array.isArray(savedPr.Lrinvoicereturnitems) ? savedPr.Lrinvoicereturnitems : items,
                  {
                    ...savedPr,
                    returndate: toInputDate(savedPr.returndate) || curScope.PurchaseReturn?.returndate,
                    lrdate: toInputDate(savedPr.lrdate) || curScope.PurchaseReturn?.lrdate || "",
                    cansave: true,
                  },
                  curScope.PurchaseTax || []
                );
                const fresh = await apiClient.quantoService("LrinvoicereturnService", "Search", {});
                const nextRows = Array.isArray(fresh) ? fresh : [];
                setScope((prev) => ({
                  ...prev,
                  PurchaseReturn: hydrated,
                  SearchResult: nextRows,
                  List: nextRows,
                  ErrorMessage: `Saved ${savedPr.returnno || ""}`,
                }));
                notify(`Purchase Return ${savedPr.returnno || ""} saved to SQLite.`, "success");
              } catch (err: any) {
                notify(err?.message || "Save failed", "error");
              }
              continue;
            }
            if (controllerName === "SalesOfferReturnController") {
              const entry = { ...(curScope.SalesReturnEntry || {}) };
              const particulars = String(entry.particulars || "").trim();
              const numAmt = Number(entry.amount || 0);
              if (!particulars || !Number.isFinite(numAmt) || numAmt <= 0) {
                if (!activeDialogId) {
                  setActiveDialogId("SalesReturnEntryDialog");
                  notify("Enter Name / Particulars and positive Amount to save.", "info");
                } else {
                  notify("Name / Particulars and positive Amount are required.", "error");
                }
                continue;
              }
              const todayIso = new Date().toISOString().slice(0, 10);
              const existingCount = Array.isArray(curScope.SearchResult) ? curScope.SearchResult.length : 0;
              const autoEntryNo =
                String(entry.entryno || "").trim() ||
                `SR-2627-${String(existingCount + 1).padStart(4, "0")}`;
              const savePayload = {
                ...entry,
                entryno: autoEntryNo,
                returndate: toInputDate(entry.returndate) || todayIso,
                particulars,
                amount: round2(numAmt),
                status: String(entry.status || "Returned").trim() || "Returned",
              };
              const saveRes: any = await apiClient.quantoService("SalesofferreturnService", "Save", { Item: savePayload });
              const savedEntry = saveRes?.Item || { ...savePayload, id: saveRes?.id || Date.now() };
              const fresh = await apiClient.quantoService("SalesofferreturnService", "Search", {});
              const nextRows = Array.isArray(fresh) ? fresh : [savedEntry];
              setScope((prev) => ({
                ...prev,
                SalesReturnEntry: {
                  id: 0,
                  entryno: "",
                  returndate: todayIso,
                  particulars: "",
                  amount: "",
                  status: "Returned",
                },
                SearchResult: nextRows,
                List: nextRows,
              }));
              setActiveDialogId(null);
              notify(`Sales Return ${savedEntry.entryno || autoEntryNo} saved to SQLite.`, "success");
              continue;
            }
            if (controllerName === "NumberConfigurationController") {
              if (!payload.type) {
                notify("Please Select Number Type", "error");
                continue;
              }
              if (!payload.companyid || Number(payload.companyid) <= 0) {
                notify("Please Select the Company", "error");
                continue;
              }
              if (!payload.locationid || Number(payload.locationid) <= 0) {
                notify("Please Select the Location", "error");
                continue;
              }
              const isVoucherNum = payload.type === "voucher.voucherno";
              if (!isVoucherNum && (!payload.floorid || Number(payload.floorid) <= 0)) {
                notify("Please Select the Floor", "error");
                continue;
              }
              if (payload.prefixexpiry && (!payload.prefixvalidfrom || !payload.prefixexpiryon)) {
                notify("Please select Prefix Expiry From and To dates.", "error");
                continue;
              }
              if (payload.prefixexpiry && String(payload.prefixvalidfrom) > String(payload.prefixexpiryon)) {
                notify("Prefix Expiry From date must be on or before Expiry To date.", "error");
                continue;
              }
              if (payload.suffixexpiry && (!payload.suffixvalidfrom || !payload.suffixexpiryon)) {
                notify("Please select Suffix Expiry From and To dates.", "error");
                continue;
              }
              if (payload.suffixexpiry && String(payload.suffixvalidfrom) > String(payload.suffixexpiryon)) {
                notify("Suffix Expiry From date must be on or before Expiry To date.", "error");
                continue;
              }
              const matchedNum = (curScope.NumberType || []).find((nt: any) => String(nt.id) === String(payload.type));
              if (matchedNum) {
                payload.description = matchedNum.name;
              }
            }
            if (controllerName === "AgentController") {
              const rawAgGst = payload?.gstno ?? payload?.tinanddate ?? payload?.gstin ?? "";
              const agGstCheck = validateGstinFormat(rawAgGst, false);
              if (!agGstCheck.valid) {
                notify(agGstCheck.error, "error");
                continue;
              }
              if (agGstCheck.normalized) {
                payload.gstno = agGstCheck.normalized;
                payload.tinanddate = agGstCheck.normalized;
              }
            }
            if (curScope.SaveRequest) {
              notify("Save already in progress. Please wait...", "info");
              continue;
            }
            const wasEditingExisting = Boolean(
              payload.id !== undefined &&
              payload.id !== null &&
              payload.id !== "" &&
              Number(payload.id) > 0
            );
            setScope((prev) => ({ ...prev, SaveRequest: true }));
            try {
              const res: any = await apiClient.quantoService(serviceName, "Save", { Item: payload });
              if (res && res.success === false) {
                notify(res.ErrorMessage || res.message || "Save failed", "error");
                continue;
              }
              const savedRow = res?.Item || (res && res.id ? res : { ...payload, id: Date.now() });
              refCache.clear();
              clearDraftForRoute(activeRouteRef.current);
              if (controllerName === "CourierController") {
                const freshRows = await apiClient.quantoService("CourierService", "Search", {});
                const nextRows = Array.isArray(freshRows) ? freshRows : [];
                const hydratedCourier = {
                  ...savedRow,
                  receivedon: toInputDate(savedRow.receivedon),
                  senton: toInputDate(savedRow.senton),
                  poddate: toInputDate(savedRow.poddate),
                };
                markCleanOnNextRenderRef.current = true;
                setScope((prev) => ({
                  ...prev,
                  Courier: wasEditingExisting ? hydratedCourier : {},
                  SearchResult: nextRows,
                  List: nextRows,
                }));
                void syncFromApi?.();
                notify(`Courier ${savedRow.entryno || ""} saved to SQLite`, "success");
                continue;
              }
              if (controllerName === "LREntryController") {
                clientRequestIdRef.current = makeClientRequestId("lrwf");
                const freshRows = await apiClient.quantoService("LrentryService", "Search", {});
                const nextRows = Array.isArray(freshRows) ? freshRows : [];
                const hydratedLR = {
                  ...savedRow,
                  lrentrydate: toInputDate(savedRow.lrentrydate),
                  lrdate: toInputDate(savedRow.lrdate),
                  receiveddate: toInputDate(savedRow.receiveddate),
                  invoicedate: toInputDate(savedRow.invoicedate),
                  duedate: toInputDate(savedRow.duedate),
                  slipdate: toInputDate(savedRow.slipdate),
                  attachment: Array.isArray(savedRow.attachment) ? savedRow.attachment : [],
                };
                markCleanOnNextRenderRef.current = true;
                setScope((prev) => ({
                  ...prev,
                  SaveRequest: false,
                  LREntry: hydratedLR,
                  Slide: { title: "", image: "", filename: "", pendingFiles: [], editingIndex: -1 },
                  SlideFormError: "",
                  LastEntryNo: savedRow.lrentryno || prev.LastEntryNo,
                  LastEntryBundles: savedRow.noofbundels || prev.LastEntryBundles,
                  SearchResult: nextRows,
                  List: nextRows,
                }));
                if (res?.workflow) {
                  publishTransportWorkflow(res.workflow);
                  setWorkflowState(res.workflow);
                } else {
                  const wfUpd = await refreshTransportWorkflow(1, savedRow.id);
                  if (wfUpd) setWorkflowState(wfUpd);
                }
                notify(`Transport Entry ${savedRow.lrentryno || ""} saved to SQLite`, "success");
                if (shortFn === "SaveAndNext") {
                  navigate("/Invoice");
                }
                continue;
              }
              if (controllerName === "InvoiceController") {
                clientRequestIdRef.current = makeClientRequestId("invwf");
                const freshRows = await apiClient.quantoService("LrinvoiceService", "Search", {});
                const nextRows = Array.isArray(freshRows) ? freshRows : [];
                const isSaveNext = args[0] === true || shortFn === "SaveAndNext";
                const nextInvProducts = Array.isArray(savedRow.Lrinvoiceitems)
                  ? savedRow.Lrinvoiceitems
                  : Array.isArray(curScope.Invoice?.Lrinvoiceitems)
                    ? curScope.Invoice.Lrinvoiceitems
                    : [];
                const nextInvHist = Array.isArray(savedRow.Items) ? savedRow.Items : [];
                const nextInvoiceItem = {
                  ...savedRow,
                  entrydate: toInputDate(savedRow.entrydate),
                  invoicedate: toInputDate(savedRow.invoicedate),
                  Lrinvoicetaxitems: Array.isArray(savedRow.Lrinvoicetaxitems) ? savedRow.Lrinvoicetaxitems : [],
                  Lrinvoiceitems: nextInvProducts,
                };
                markCleanOnNextRenderRef.current = true;
                setScope((prev) => ({
                  ...prev,
                  SaveRequest: false,
                  InvoiceItem: nextInvoiceItem,
                  Invoice: {
                    ...(prev.Invoice || {}),
                    id: savedRow.id || prev.Invoice?.id || 0,
                    lrid: savedRow.lrid || prev.Invoice?.lrid || 0,
                    lrentryno: savedRow.lrentryno || prev.Invoice?.lrentryno || "",
                    lrno: savedRow.lrno || prev.Invoice?.lrno || "",
                    lrnoInfo: savedRow.lrnoInfo || savedRow.lrno || prev.Invoice?.lrnoInfo || "",
                    lrexpense: savedRow.lrexpense ?? prev.Invoice?.lrexpense ?? 0,
                    status: 202,
                    Items: nextInvHist.length > 0 ? nextInvHist : (prev.Invoice?.Items || []),
                    Lrinvoiceitems: nextInvProducts,
                  },
                  SearchResult: nextRows,
                  List: nextRows,
                }));
                if (res?.workflow) {
                  publishTransportWorkflow(res.workflow);
                  setWorkflowState(res.workflow);
                } else {
                  const wfUpd = await refreshTransportWorkflow(2, savedRow.lrid, savedRow.id);
                  if (wfUpd) setWorkflowState(wfUpd);
                }
                notify(`Invoice ${savedRow.invoiceentryno || savedRow.invoiceno || ""} saved to SQLite`, "success");
                if (isSaveNext) {
                  navigate("/LRInvoiceItems");
                }
                continue;
              }
              if (controllerName === "NumberConfigurationController") {
                const wasEditingExisting = Boolean(payload.id && Number(payload.id) > 0);
                const freshRows = await apiClient.quantoService("AutonumberService", "Search", scopeRef.current.SearchCondition || {});
                const nextRows = Array.isArray(freshRows) ? freshRows : [];
                markCleanOnNextRenderRef.current = true;
                setScope((prev) => ({
                  ...prev,
                  AutoNumber: createEmptyAutoNumberEntity(),
                  Location: wasEditingExisting ? (prev.AllLocations || []) : [],
                  Floors: [],
                  ShowSearch: wasEditingExisting,
                  ShowNew: !wasEditingExisting,
                  Navigation: buildNavObject(wasEditingExisting ? "SEARCH" : "EDIT", (nm) =>
                    setScope((p2) => ({ ...p2, ShowSearch: nm === "SEARCH", ShowNew: nm === "EDIT" }))
                  ),
                  SearchResult: nextRows,
                  List: nextRows,
                  ErrorMessage: "Number Configuration Saved Successfully.!",
                }));
                notify("Number Configuration Saved Successfully.!", "success");
                continue;
              }
              let freshRows: any[] | null = null;
              try {
                const searchRes = await apiClient.quantoService(
                  serviceName,
                  "Search",
                  curScope.SearchCondition || {}
                );
                if (Array.isArray(searchRes)) {
                  freshRows = searchRes;
                } else if (searchRes && Array.isArray((searchRes as any).data)) {
                  freshRows = (searchRes as any).data;
                }
              } catch {
                freshRows = null;
              }
              const persistedRow =
                (freshRows &&
                  savedRow?.id !== undefined &&
                  freshRows.find((r: any) => String(r.id) === String(savedRow.id))) ||
                savedRow;
              markCleanOnNextRenderRef.current = true;
              setScope((prev) => {
                const nextRows = freshRows
                  ? freshRows
                  : (() => {
                    const existing: any[] = Array.isArray(prev.SearchResult) ? [...prev.SearchResult] : [];
                    const idx = existing.findIndex((r) => r.id && String(r.id) === String(persistedRow.id));
                    if (idx >= 0) existing[idx] = persistedRow;
                    else existing.unshift(persistedRow);
                    return existing;
                  })();
                return {
                  ...prev,
                  [entityName]:
                    shortFn === "SaveAndNext" || !wasEditingExisting
                      ? {}
                      : persistedRow,
                  SearchResult: nextRows,
                  List: nextRows,
                };
              });
              void syncFromApi?.();
              notify(`Saved to ${serviceName} (SQLite)`, "success");
            } finally {
              setScope((prev) => ({ ...prev, SaveRequest: false }));
            }
          } catch (err: any) {
            notify(err?.message || "Save failed", "error");
          }
        } else if (shortFn === "SearchAutoCoding" || shortFn === "AddManualBillItem") {
          const cur = scopeRef.current;
          const code = String(cur.autoCoding?.code || "").trim();
          if (controllerName === "DeliveryController" || controllerName === "SettlementsController") {
            if (!code) {
              notify("Enter Bill No / Settlement No first.", "error");
              continue;
            }
            try {
              const invs = apiConnected ? await apiClient.listInvoices() : [];
              const found = invs.find(
                (x: any) => String(x.bill_no || "").toLowerCase() === code.toLowerCase() || String(x.id) === code
              );
              const fallbackBill = !found
                ? appState.bills.find((b) => String(b.billNo).toLowerCase() === code.toLowerCase())
                : null;
              if (!found && !fallbackBill) {
                notify(`No bill found matching "${code}"`, "info");
                continue;
              }
              const billNo = found ? found.bill_no : fallbackBill!.billNo;
              const amt = Number(found ? found.total : fallbackBill!.netAmount);
              const qty = Number(found ? (found.items || []).reduce((s: number, it: any) => s + Number(it.quantity || 1), 0) : fallbackBill!.items.length || 1);
              if (controllerName === "DeliveryController") {
                const nextBills = [...(cur.bills || []), { id: found?.id || Date.now(), billno: billNo, qty, amount: amt, receivable: amt, excluded: 0, status: 0 }];
                const totVal = nextBills.reduce((s, r) => s + Number(r.amount || 0), 0);
                setScope((prev) => ({
                  ...prev,
                  bills: nextBills,
                  TotalBillValue: totVal,
                  totalrecivedqty: nextBills.reduce((s, r) => s + Number(r.qty || 0), 0),
                  candeliver: true,
                  delivery: {
                    ...(prev.delivery || {}),
                    id: found?.id || 1,
                    customername: fallbackBill?.customerName || "Walk-in Customer",
                    contactno: "",
                  },
                  autoCoding: { code: "" },
                }));
              } else {
                const nextSet = [...(cur.Settlement?.Billsettlement || []), { id: found?.id || Date.now(), billno: billNo, receivable: amt, iscreditbill: false }];
                const totAmt = round2(nextSet.reduce((s, r) => s + Number(r.receivable || 0), 0));
                const paidAmt = round2(Number(cur.Settlement?.paidamount || 0));
                setScope((prev) => ({
                  ...prev,
                  Settlement: {
                    ...(prev.Settlement || {}),
                    Billsettlement: nextSet,
                    billamount: totAmt,
                    receivable: totAmt,
                    balanceamount: round2(totAmt - paidAmt),
                  },
                  autoCoding: { code: "" },
                }));
              }
              notify(`Added bill ${billNo}`, "success");
            } catch (err: any) {
              notify(err?.message || "Lookup failed", "error");
            }
          } else if (code) {
            await addBarcodeToPos(code);
          }
        } else if (shortFn === "SearchCustomer") {
          const ph = String(scopeRef.current.CurrentBill?.phoneno || "").trim();
          const c = appState.customers.find((cu) => cu.mobile === ph || cu.name.toLowerCase().includes(ph.toLowerCase()));
          if (c) {
            setScope((prev) => ({
              ...prev,
              CurrentBill: {
                ...(prev.CurrentBill || {}),
                customerid: c.apiId || 1,
                customername: c.name,
                rewardunit: c.loyaltyPoints,
              },
            }));
            notify(`Customer loaded: ${c.name}`, "success");
          } else {
            notify(`No customer found for "${ph}"`, "info");
          }
        } else if (fnName === "LRIssue") {
          navigate("/IssueLR");
        } else if (fnName === "LRReceipt") {
          navigate("/ReceiptLR");
        } else if (fnName === "LRInvoice" || fnName === "LRProducts" || fnName === "ProductBarcode") {
          const targetStep = fnName === "LRInvoice" ? 2 : fnName === "LRProducts" ? 3 : 4;
          const targetRoute = fnName === "LRInvoice" ? "/Invoice" : fnName === "LRProducts" ? "/LRInvoiceItems" : "/barcode";
          const selRow = selectedGridRows[0];
          if (selRow?.source_record_id) {
            const srcSvc = String(selRow.source_service || "").toLowerCase();
            if (srcSvc === "lrentryservice") {
              await selectTransportWorkflowState({ lr_id: Number(selRow.source_record_id) });
            } else if (srcSvc === "lrinvoiceservice") {
              await selectTransportWorkflowState({ invoice_id: Number(selRow.source_record_id) });
            }
          }
          const wfCheck = await refreshTransportWorkflow(targetStep);
          if (wfCheck && !wfCheck.allowed && wfCheck.redirect_route) {
            setWorkflowState(wfCheck);
            notify(wfCheck.reason || "Complete previous Transport Entry steps first.", "error");
            navigate(wfCheck.redirect_route);
          } else {
            if (wfCheck) setWorkflowState(wfCheck);
            navigate(targetRoute);
          }
        } else if (fnName === "LRPrice") {
          navigate("/LRInvoicePrice");
        } else if (fnName === "LRPOGrn") {
          navigate("/LRPOGrn");
        } else if (shortFn === "StatusChange") {
          const targetStatus = String(args[0] || "Working");
          const ids = selectedGridRows.map((r) => r.id).filter(Boolean);
          if (ids.length === 0) {
            notify("Select one or more rows using the checkboxes first.", "info");
          } else {
            try {
              await apiClient.quantoService("InboxService", "UpdateStatus", { ids, status: targetStatus });
              const rows = await apiClient.quantoService("InboxService", "Search", { Item: scopeRef.current.SearchRequest || {} });
              if (Array.isArray(rows)) {
                setScope((prev) => ({ ...prev, SearchResult: rows, List: rows, LRInboxList: rows }));
              }
              notify(`Updated ${ids.length} row(s) to ${targetStatus}`, "success");
            } catch (err: any) {
              notify(err?.message || "Status update failed", "error");
            }
          }
        } else if (
          controllerName === "LRInboxController" &&
          ["typechanged", "supplierchanged", "statuschanged"].includes(shortFn)
        ) {
          setGridLoading(true);
          try {
            const rows = await apiClient.quantoService("InboxService", "Search", {
              Item: scopeRef.current.SearchRequest || {},
            });
            if (Array.isArray(rows)) {
              setScope((prev) => ({ ...prev, SearchResult: rows, List: rows, ResultList: rows, LRInboxList: rows }));
            }
          } catch (err: any) {
            notify(err?.message || "Filter failed", "error");
          } finally {
            setGridLoading(false);
          }
        } else if (shortFn.startsWith("Search")) {
          if (shortFn === "SearchPO" && args[0] === true && ngTemplates["SearchPO"]) {
            setActiveDialogId("SearchPO");
            continue;
          }
          setGridLoading(true);
          try {
            const searchBody =
              controllerName === "LRInboxController" || controllerName === "SalesInboxController"
                ? { Item: scopeRef.current.SearchRequest || {} }
                : controllerName === "OutwardsController"
                  ? scopeRef.current.SearchOutwords || {}
                  : scopeRef.current.SearchCondition || {};
            const rows = await apiClient.quantoService(
              controllerName === "OutwardsController" ? "BundlesService" : serviceName,
              controllerName === "BarcodeController" ? "SearchBarcode" : "Search",
              searchBody
            );
            if (Array.isArray(rows)) {
              if (
                (controllerName === "LRInvoiceItemsController" ||
                  controllerName === "DirectEntryController" ||
                  controllerName === "LRPOGrnController" ||
                  controllerName === "BarcodeController") &&
                shortFn === "Search"
              ) {
                if (rows.length > 0) {
                  const inv = rows[0];
                  if (controllerName === "BarcodeController") {
                    const normInv = normalizeBarcodeInvoice(
                      inv,
                      scopeRef.current.SupplierCompany || scopeRef.current.Suppliers || [],
                      scopeRef.current.BuyingCompany || []
                    );
                    setSelectedGridRows([]);
                    setSelectedRowKeys([]);
                    setScope((prev) => ({
                      ...prev,
                      Invoice: {
                        ...normInv,
                        entrydate: toInputDate(inv.entrydate) || inv.entrydate || "",
                        invoicedate: toInputDate(inv.invoicedate) || inv.invoicedate || "",
                      },
                      currentitem: null,
                      hasselected: false,
                      SelectedRowCount: 0,
                      totalqty: normInv.noofpieces,
                      totalsalableqty: normInv.generatedpieces,
                      SearchResult: rows,
                      List: rows,
                      ShowSearch: false,
                      ShowNew: true,
                      Navigation: buildNavObject("EDIT", (nm) =>
                        setScope((p2) => ({ ...p2, ShowSearch: nm === "SEARCH", ShowNew: nm === "EDIT" }))
                      ),
                    }));
                    notify(`Loaded invoice ${normInv.invoiceno || normInv.invoiceentryno || ""} for barcode generation`, "success");
                  } else {
                    const invItems = Array.isArray(inv.Lrinvoiceitems) ? inv.Lrinvoiceitems : [];
                    const allProds: any[] = scopeRef.current.AllProductList || scopeRef.current.ProductList || [];
                    const nextTotals = computeInvTotals(invItems, inv, allProds);
                    nextTotals.purchasediscount = nextTotals.discount;
                    const maxSno = invItems.reduce((m: number, r: any) => Math.max(m, Number(r.sno || 0)), 0);
                    const matchedSup =
                      (scopeRef.current.SupplierCompany || []).find((s: any) => String(s.id) === String(inv.suppliercompanyid || inv.supplierid)) ||
                      (scopeRef.current.SupplierList || []).find((s: any) => String(s.id) === String(inv.suppliercompanyid || inv.supplierid));
                    setScope((prev) => ({
                      ...prev,
                      Invoice: {
                        ...inv,
                        entrydate: toInputDate(inv.entrydate) || prev.Invoice?.entrydate,
                        invoicedate: toInputDate(inv.invoicedate) || prev.Invoice?.invoicedate,
                        lrdate: toInputDate(inv.lrdate) || prev.Invoice?.lrdate,
                        bundles: inv.bundles ?? inv.noofbundle ?? inv.noofbundels ?? "",
                        suppliercompanyname: inv.suppliercompanyname || inv.suppliercompany || matchedSup?.name || "",
                        suppliercityname: inv.suppliercityname || matchedSup?.city || "",
                        suppliergstno: inv.suppliergstno || matchedSup?.gstno || matchedSup?.gstin || "",
                        Lrinvoiceitems: invItems,
                        Lrinvoicetaxitems: Array.isArray(inv.Lrinvoicetaxitems) ? inv.Lrinvoicetaxitems : [],
                      },
                      Total: nextTotals,
                      TaxList: controllerName === "LRPOGrnController" ? buildGrnTaxBreakdown(invItems, inv) : prev.TaxList,
                      ShowDetails: controllerName === "LRPOGrnController" ? true : prev.ShowDetails,
                      ItemDetails: createEmptyInvItem(maxSno + 1),
                      SearchResult: rows,
                      List: rows,
                      ShowSearch: false,
                      ShowNew: true,
                      Navigation: buildNavObject("EDIT", (nm) =>
                        setScope((p2) => ({ ...p2, ShowSearch: nm === "SEARCH", ShowNew: nm === "EDIT" }))
                      ),
                    }));
                    notify(`Loaded invoice ${inv.invoiceno || inv.invoiceentryno || ""}`, "success");
                  }
                } else {
                  setScope((prev) => ({ ...prev, SearchResult: [], List: [] }));
                  notify("No matching invoice records found.", "info");
                }
              } else if (controllerName === "SupplierPaymentController") {
                setScope((prev) => ({ ...prev, SearchResult: rows, List: rows, ResultList: rows }));
                notify(`Found ${rows.length} payment record(s)`, "info");
              } else if (controllerName === "TransportPaymentController") {
                setScope((prev) => ({ ...prev, SearchResult: rows, List: rows, ResultList: rows }));
                notify(`Found ${rows.length} transport payment record(s)`, "info");
              } else if (controllerName === "CustomerPaymentController") {
                setScope((prev) => ({ ...prev, SearchResult: rows, List: rows, ResultList: rows }));
                notify(`Found ${rows.length} collection record(s)`, "info");
              } else if (controllerName === "VoucherController") {
                const curS = scopeRef.current;
                const mapped = buildVoucherSearchRows(
                  rows,
                  curS.allledgerlist || [],
                  curS.PurchaseType || [],
                  curS.Location || [],
                  curS.refvouchertypelist || [],
                  curS.ExpandedVoucherIds || {}
                );
                setScope((prev) => ({ ...prev, SearchResult: mapped, List: mapped, ResultList: mapped }));
                notify(`Loaded ${rows.length} voucher record(s)`, "info");
              } else {
                setScope((prev) => ({ ...prev, SearchResult: rows, List: rows, ResultList: rows, LRInboxList: rows }));
                notify(`Loaded ${rows.length} record(s)`, "info");
              }
            }
          } catch (err: any) {
            notify(err?.message || "Search failed", "error");
          } finally {
            setGridLoading(false);
          }
        } else if (shortFn === "ManageSearchItem" || shortFn === "EditItem" || shortFn === "Edit") {
          const modeOrItem = args[0];
          const item = args[1] || modeOrItem;
          const act = typeof modeOrItem === "string" ? modeOrItem.toLowerCase() : "edit";
          if (controllerName === "IssueLRController" && item && typeof item === "object") {
            const cur = scopeRef.current;
            if (act === "removelr") {
              const nextList = (cur.IssueLR?.lrissuelist || []).filter(
                (r: any, idx: number) => r !== item && String(r.id ?? r.lrentryno ?? idx) !== String(item.id ?? item.lrentryno ?? -1)
              );
              const totals = recomputeIssueLRTotals(nextList);
              setScope((prev) => ({
                ...prev,
                IssueLR: {
                  ...(prev.IssueLR || {}),
                  ...totals,
                  lrissuelist: nextList,
                },
              }));
              notify(`Removed ${item.lrno || item.lrentryno || "LR item"} from list.`, "info");
              continue;
            }
            if (act === "delete" && item.id) {
              if (!window.confirm(`Delete Transport Issue ${item.issueno || item.id}?`)) continue;
              setGridLoading(true);
              try {
                await apiClient.quantoService("LrissueService", "Delete", { id: item.id });
                const fresh = await apiClient.quantoService("LrissueService", "Search", cur.SearchCondition || {});
                const nextRows = Array.isArray(fresh) ? fresh : [];
                setScope((prev) => ({ ...prev, SearchResult: nextRows, List: nextRows }));
                notify("Transport Issue deleted.", "info");
              } catch (err: any) {
                notify(err?.message || "Delete failed", "error");
              } finally {
                setGridLoading(false);
              }
              continue;
            }
            if (act === "edit") {
              const loadedList = Array.isArray(item.lrissuelist) ? item.lrissuelist : [];
              setScope((prev) => ({
                ...prev,
                IssueLR: {
                  ...item,
                  issuedate: toInputDate(item.issuedate) || prev.IssueLR?.issuedate,
                  lrissuelist: loadedList,
                  ...recomputeIssueLRTotals(loadedList),
                },
                ShowSearch: false,
                ShowNew: true,
                Navigation: buildNavObject("EDIT", (nm) =>
                  setScope((p2) => ({ ...p2, ShowSearch: nm === "SEARCH", ShowNew: nm === "EDIT" }))
                ),
              }));
              notify(`Loaded Transport Issue ${item.issueno || ""}`, "success");
              continue;
            }
          }
          if (
            (controllerName === "SalesOfferController" || controllerName === "POSInvoiceController") &&
            item &&
            typeof item === "object"
          ) {
            const cur = scopeRef.current;
            if (act === "delete") {
              if ("Charge" in item && "Name" in item) {
                const nextCharges = (cur.CurrentBill?.additionalchargeslist || []).filter((c: any) => c !== item);
                const addTot = round2(nextCharges.reduce((s: number, c: any) => s + Number(c.Amount || 0), 0));
                setScope((prev) => ({
                  ...prev,
                  CurrentBill: { ...(prev.CurrentBill || {}), additionalchargeslist: nextCharges, additionalcharges: addTot },
                }));
                notify(`Removed charge ${item.Name}`, "info");
                continue;
              }
              const nextItems = (cur.BillItems || cur.CurrentBill?.Billitems || []).filter(
                (r: any, idx: number) => r !== item && (r.barcode || idx) !== (item.barcode || -1)
              );
              const net = round2(nextItems.reduce((a: number, b: any) => a + Number(b.amount || 0), 0));
              const gst = round2(nextItems.reduce((a: number, b: any) => a + Number(b.amount || 0) * (Number(b.tax || 5) / 100), 0));
              const totalQty = nextItems.reduce((a: number, b: any) => a + Number(b.qty || 1), 0);
              setScope((prev) => ({
                ...prev,
                BillItems: nextItems,
                CurrentBill: {
                  ...(prev.CurrentBill || {}),
                  Billitems: nextItems,
                  total: round2(net + gst),
                  totalqty: totalQty,
                  totalpiece: totalQty,
                  netamount: round2(net + gst),
                  gst,
                },
              }));
              notify(`Removed item ${item.printingname || item.barcode || ""}`, "info");
              continue;
            }
            if (act === "edit") {
              const nextQty = Number(window.prompt(`Enter Qty for ${item.printingname || item.barcode}`, String(item.qty || 1)));
              if (!Number.isFinite(nextQty) || nextQty <= 0) continue;
              const nextItems = (cur.BillItems || cur.CurrentBill?.Billitems || []).map((r: any) => {
                if (r !== item) return r;
                const amt = round2(nextQty * Number(r.price || r.etprice || 0));
                return { ...r, qty: nextQty, amount: amt, receivable: amt };
              });
              const net = round2(nextItems.reduce((a: number, b: any) => a + Number(b.amount || 0), 0));
              const gst = round2(nextItems.reduce((a: number, b: any) => a + Number(b.amount || 0) * (Number(b.tax || 5) / 100), 0));
              const totalQty = nextItems.reduce((a: number, b: any) => a + Number(b.qty || 1), 0);
              setScope((prev) => ({
                ...prev,
                BillItems: nextItems,
                CurrentBill: {
                  ...(prev.CurrentBill || {}),
                  Billitems: nextItems,
                  total: round2(net + gst),
                  totalqty: totalQty,
                  totalpiece: totalQty,
                  netamount: round2(net + gst),
                  gst,
                },
              }));
              continue;
            }
          }
          if (
            (controllerName === "LRInvoiceItemsController" ||
              controllerName === "DirectEntryController" ||
              controllerName === "LRPOGrnController" ||
              controllerName === "BarcodeController") &&
            item &&
            typeof item === "object"
          ) {
            const cur = scopeRef.current;
            const allProds: any[] = cur.AllProductList || cur.ProductList || [];
            if (act === "delete") {
              const curItems: any[] = Array.isArray(cur.Invoice?.Lrinvoiceitems) ? cur.Invoice.Lrinvoiceitems : [];
              const rmIdx = curItems.findIndex(
                (r: any, idx: number) =>
                  r === item ||
                  (item.uniqueid !== undefined && item.uniqueid !== null && r.uniqueid === item.uniqueid) ||
                  (item.sno !== undefined && item.sno !== null && String(r.sno) === String(item.sno) && String(r.productid) === String(item.productid)) ||
                  (item._rowIdx !== undefined && idx === Number(item._rowIdx))
              );
              const nextItems = curItems.filter((_: any, idx: number) => idx !== (rmIdx >= 0 ? rmIdx : -999999));
              const nextTotals = computeInvTotals(nextItems, cur.Invoice || {}, allProds);
              nextTotals.purchasediscount = nextTotals.discount;
              const maxSno = nextItems.reduce((m: number, r: any) => Math.max(m, Number(r.sno || 0)), 0);
              setScope((prev) => ({
                ...prev,
                Invoice: {
                  ...(prev.Invoice || {}),
                  Lrinvoiceitems: nextItems,
                  baseamount: nextTotals.buyingprice,
                  grossamount: round2(nextTotals.amount + nextTotals.discount),
                  discount: nextTotals.discount,
                  taxamount: nextTotals.tax,
                  totalamount: round2(nextTotals.amount + nextTotals.tax + Number(prev.Invoice?.otheramount || 0)),
                  noofpieces: nextTotals.buyingqty,
                },
                Total: nextTotals,
                TaxList: controllerName === "LRPOGrnController" ? buildGrnTaxBreakdown(nextItems, cur.Invoice || {}) : prev.TaxList,
                ItemDetails: { ...(prev.ItemDetails || {}), sno: maxSno + 1 },
              }));
              notify(`Removed item row #${item.sno || ""}`, "info");
              continue;
            }
            if (act === "edit") {
              const curItems: any[] = Array.isArray(cur.Invoice?.Lrinvoiceitems) ? cur.Invoice.Lrinvoiceitems : [];
              const matchedIdx = curItems.findIndex(
                (r: any, idx: number) =>
                  r === item ||
                  (item.uniqueid !== undefined && item.uniqueid !== null && r.uniqueid === item.uniqueid) ||
                  (item.sno !== undefined && item.sno !== null && String(r.sno) === String(item.sno) && String(r.productid) === String(item.productid)) ||
                  (item._rowIdx !== undefined && idx === Number(item._rowIdx))
              );
              const sourceItem = matchedIdx >= 0 ? curItems[matchedIdx] : item;
              const rowKeyVal = sourceItem.uniqueid ?? sourceItem.sno ?? (matchedIdx >= 0 ? matchedIdx : 0);
              const editItem = {
                ...createEmptyInvItem(sourceItem.sno || 1),
                ...sourceItem,
                Details: { ...(createEmptyInvItem(1).Details), ...(sourceItem.Details || {}) },
                IsEditItem: true,
                _rowKey: rowKeyVal,
              };
              setScope((prev) => ({
                ...prev,
                ProductSearch: { ...(prev.ProductSearch || {}), ProductID: sourceItem.productid || sourceItem.Details?.productid || 0 },
                ItemDetails: editItem,
              }));
              notify(`Editing row #${sourceItem.sno || ""}`, "info");
              continue;
            }
            if (act === "editinvoice") {
              if (controllerName === "BarcodeController") {
                const normInv = normalizeBarcodeInvoice(
                  item,
                  cur.SupplierCompany || cur.Suppliers || [],
                  cur.BuyingCompany || []
                );
                setSelectedGridRows([]);
                setSelectedRowKeys([]);
                setScope((prev) => ({
                  ...prev,
                  Invoice: {
                    ...normInv,
                    entrydate: toInputDate(item.entrydate) || item.entrydate || "",
                    invoicedate: toInputDate(item.invoicedate) || item.invoicedate || "",
                  },
                  currentitem: null,
                  hasselected: false,
                  SelectedRowCount: 0,
                  totalqty: normInv.noofpieces,
                  totalsalableqty: normInv.generatedpieces,
                  ShowSearch: false,
                  ShowNew: true,
                  Navigation: buildNavObject("EDIT", (nm) =>
                    setScope((p2) => ({ ...p2, ShowSearch: nm === "SEARCH", ShowNew: nm === "EDIT" }))
                  ),
                }));
                if (item.lrid && item.id) {
                  const wfSel = await selectTransportWorkflowState({ lr_id: Number(item.lrid), invoice_id: Number(item.id) });
                  if (wfSel) setWorkflowState(wfSel);
                }
                notify(`Loaded invoice ${normInv.invoiceno || normInv.invoiceentryno || ""} for barcode generation`, "success");
                continue;
              }
              const invItems = Array.isArray(item.Lrinvoiceitems) ? item.Lrinvoiceitems : [];
              const nextTotals = computeInvTotals(invItems, item, allProds);
              nextTotals.purchasediscount = nextTotals.discount;
              const maxSno = invItems.reduce((m: number, r: any) => Math.max(m, Number(r.sno || 0)), 0);
              const matchedSup =
                (cur.SupplierCompany || []).find((s: any) => String(s.id) === String(item.suppliercompanyid || item.supplierid)) ||
                (cur.SupplierList || []).find((s: any) => String(s.id) === String(item.suppliercompanyid || item.supplierid));
              setScope((prev) => ({
                ...prev,
                Invoice: {
                  ...item,
                  entrydate: toInputDate(item.entrydate) || prev.Invoice?.entrydate,
                  invoicedate: toInputDate(item.invoicedate) || prev.Invoice?.invoicedate,
                  lrdate: toInputDate(item.lrdate) || prev.Invoice?.lrdate,
                  statusid: item.lrid ? 2 : item.statusid ?? 1,
                  bundles: item.bundles ?? item.noofbundle ?? item.noofbundels ?? "",
                  suppliercompanyname: item.suppliercompanyname || item.suppliercompany || matchedSup?.name || "",
                  suppliercityname: item.suppliercityname || matchedSup?.city || "",
                  suppliergstno: item.suppliergstno || matchedSup?.gstno || matchedSup?.gstin || "",
                  Lrinvoiceitems: invItems,
                  Lrinvoicetaxitems: Array.isArray(item.Lrinvoicetaxitems) ? item.Lrinvoicetaxitems : [],
                },
                Total: nextTotals,
                TaxList: controllerName === "LRPOGrnController" ? buildGrnTaxBreakdown(invItems, item) : prev.TaxList,
                ShowDetails: controllerName === "LRPOGrnController" ? true : prev.ShowDetails,
                ItemDetails: createEmptyInvItem(maxSno + 1),
                ShowSearch: false,
                ShowNew: true,
                Navigation: buildNavObject("EDIT", (nm) =>
                  setScope((p2) => ({ ...p2, ShowSearch: nm === "SEARCH", ShowNew: nm === "EDIT" }))
                ),
              }));
              if (item.lrid && item.id && controllerName !== "DirectEntryController" && controllerName !== "LRPOGrnController") {
                const wfSel = await selectTransportWorkflowState({ lr_id: Number(item.lrid), invoice_id: Number(item.id) });
                if (wfSel) setWorkflowState(wfSel);
              }
              notify(`Loaded invoice ${item.invoiceno || item.invoiceentryno || ""}`, "info");
              continue;
            }
            if (act === "deleteinvoice" && item.id) {
              if (!window.confirm(`Delete invoice ${item.invoiceno || item.invoiceentryno || item.id}?`)) continue;
              setGridLoading(true);
              try {
                await apiClient.quantoService("LrinvoiceService", "Delete", { id: item.id });
                const fresh = await apiClient.quantoService("LrinvoiceService", "Search", cur.SearchCondition || {});
                const nextRows = Array.isArray(fresh) ? fresh : [];
                setScope((prev) => ({ ...prev, SearchResult: nextRows, List: nextRows }));
                notify("Invoice deleted", "info");
              } catch (err: any) {
                notify(err?.message || "Delete failed", "error");
              } finally {
                setGridLoading(false);
              }
              continue;
            }
          }
          if (act === "delete" && item?.id) {
            if (controllerName === "NumberConfigurationController") {
              const curS = scopeRef.current;
              const locLabel = typeof curS.SearchLocation === "function"
                ? curS.SearchLocation(item.locationid, item.companyid)
                : "";
              const typeLabel = typeof curS.SearchNumberType === "function"
                ? curS.SearchNumberType(item.type, curS.NumberType || [])
                : (item.description || item.type || "");
              setScope((prev) => ({
                ...prev,
                AutoNumDeleteTarget: {
                  id: item.id,
                  name: item.name || typeLabel || `#${item.id}`,
                  description: typeLabel || item.description || item.type,
                  locationLabel: locLabel,
                  source: "row",
                },
              }));
              continue;
            }
            setGridLoading(true);
            try {
              await apiClient.quantoService(serviceName, "Delete", { id: item.id });
              if (controllerName === "LRInboxController" || controllerName === "CourierController") {
                const svcToRefresh = controllerName === "CourierController" ? "CourierService" : "InboxService";
                const refreshBody =
                  controllerName === "LRInboxController"
                    ? { Item: scopeRef.current.SearchRequest || {} }
                    : scopeRef.current.SearchCondition || {};
                const rows = await apiClient.quantoService(svcToRefresh, "Search", refreshBody);
                const nextRows = Array.isArray(rows) ? rows : [];
                setScope((prev) => ({
                  ...prev,
                  SearchResult: nextRows,
                  List: nextRows,
                  ResultList: nextRows,
                  LRInboxList: nextRows,
                }));
                setSelectedGridRows([]);
                setSelectedRowKeys([]);
              } else {
                setScope((prev) => ({
                  ...prev,
                  SearchResult: (prev.SearchResult || []).filter((r: any) => r.id !== item.id),
                }));
              }
              notify("Record deleted", "info");
            } catch (err: any) {
              notify(err?.message || "Delete failed", "error");
            } finally {
              setGridLoading(false);
            }
          } else if (item && typeof item === "object") {
            if (controllerName === "NumberConfigurationController") {
              let rec = item;
              try {
                const byIdRes: any = await apiClient.quantoService("AutonumberService", "Get", { id: item.id });
                if (byIdRes?.Item) rec = byIdRes.Item;
              } catch (err: any) {
                notify(err?.message || "Failed to load configuration record", "error");
                continue;
              }
              const coId = Number(rec.companyid || 0);
              const locId = Number(rec.locationid || 0);
              const locs = coId > 0 ? await apiClient.quantoRef("FULL-LOCATION", { companyid: coId }) : [];
              const fls = locId > 0 ? await apiClient.quantoRef("FLOOR", { locationid: locId }) : [];
              markCleanOnNextRenderRef.current = true;
              setScope((prev) => ({
                ...prev,
                Location: Array.isArray(locs) ? locs : [],
                Floors: Array.isArray(fls) ? fls : [],
                AutoNumber: {
                  ...createEmptyAutoNumberEntity(),
                  ...rec,
                  prefixvalidfrom: toInputDate(rec.prefixvalidfrom),
                  prefixexpiryon: toInputDate(rec.prefixexpiryon),
                  suffixvalidfrom: toInputDate(rec.suffixvalidfrom),
                  suffixexpiryon: toInputDate(rec.suffixexpiryon),
                },
                ShowSearch: false,
                ShowNew: true,
                Navigation: buildNavObject("EDIT", (nm) =>
                  setScope((p2) => ({ ...p2, ShowSearch: nm === "SEARCH", ShowNew: nm === "EDIT" }))
                ),
              }));
              notify(`Loaded ${rec.description || rec.type} (#${rec.id}) for editing`, "info");
              continue;
            }
            const hydratedItem =
              controllerName === "CourierController"
                ? {
                  ...item,
                  receivedon: toInputDate(item.receivedon),
                  senton: toInputDate(item.senton),
                  poddate: toInputDate(item.poddate),
                  podlist: Array.isArray(item.podlist) ? item.podlist : [],
                  attachment: Array.isArray(item.attachment) ? item.attachment : [],
                }
                : controllerName === "LREntryController"
                  ? (() => {
                    const sups: any[] = scopeRef.current?.Suppliers || [];
                    const matchedSup = sups.find((s) => String(s.id) === String(item.supplierid));
                    return {
                      ...item,
                      SupplierGSTNo: item.SupplierGSTNo || matchedSup?.gstno || "",
                      OLD_lrcompanyid: item.lrcompanyid,
                      OLD_supplierid: item.supplierid,
                      OLD_retaillocationid: item.retaillocationid,
                      lrentrydate: toInputDate(item.lrentrydate),
                      lrdate: toInputDate(item.lrdate),
                      receiveddate: toInputDate(item.receiveddate),
                      invoicedate: toInputDate(item.invoicedate),
                      duedate: toInputDate(item.duedate),
                      slipdate: toInputDate(item.slipdate),
                      attachment: Array.isArray(item.attachment) ? item.attachment : [],
                    };
                  })()
                  : controllerName === "InvoiceController"
                    ? {
                      ...item,
                      entrydate: toInputDate(item.entrydate),
                      invoicedate: toInputDate(item.invoicedate),
                      Lrinvoicetaxitems: Array.isArray(item.Lrinvoicetaxitems) ? item.Lrinvoicetaxitems : [],
                      Lrinvoiceitems: Array.isArray(item.Lrinvoiceitems) ? item.Lrinvoiceitems : [],
                    }
                    : controllerName === "SalesOfferReturnController"
                      ? {
                        ...item,
                        returndate: toInputDate(item.returndate) || new Date().toISOString().slice(0, 10),
                      }
                      : { ...item };
            markCleanOnNextRenderRef.current = true;
            setScope((prev) => ({
              ...prev,
              [entityName]: hydratedItem,
              ...(controllerName === "LREntryController"
                ? {
                  ShowSourceSupplier: Boolean(
                    (prev.Suppliers || []).find((s: any) => String(s.id) === String(item.supplierid))?.supportsourcesupplier
                  ),
                  Slide: { title: "", image: "", filename: "", pendingFiles: [], editingIndex: -1 },
                  SlideFormError: "",
                }
                : {}),
              ...(controllerName === "TaxController"
                ? {
                  TaxItem: Array.isArray(item.taxitems) && item.taxitems[0]
                    ? { ...item.taxitems[0] }
                    : {
                      taxpercentage: item.percentage ?? 0,
                      cgst: item.cgst ?? 0,
                      sgst: item.sgst ?? 0,
                      igst: item.igst ?? 0,
                    },
                }
                : {}),
              ...(controllerName === "InvoiceController"
                ? {
                  TaxItemError: "",
                  Invoice: {
                    ...(prev.Invoice || {}),
                    id: item.id || prev.Invoice?.id || 0,
                    lrid: item.lrid || prev.Invoice?.lrid || 0,
                    lrentryno: item.lrentryno || prev.Invoice?.lrentryno || "",
                    lrno: item.lrno || prev.Invoice?.lrno || "",
                    lrnoInfo: item.lrno || item.lrnoInfo || prev.Invoice?.lrnoInfo || "",
                    lrexpense: item.lrexpense ?? prev.Invoice?.lrexpense ?? 0,
                    status: 202,
                    Items: Array.isArray(item.Items)
                      ? item.Items.filter((x: any) => x && typeof x === "object" && !(x.productid && !x.invoiceno))
                      : [],
                    Lrinvoiceitems: Array.isArray(item.Lrinvoiceitems) ? item.Lrinvoiceitems : [],
                  },
                }
                : {}),
              ShowSearch: false,
              ShowNew: true,
              Navigation: buildNavObject("EDIT", (nm) =>
                setScope((p2) => ({ ...p2, ShowSearch: nm === "SEARCH", ShowNew: nm === "EDIT" }))
              ),
            }));
            if (controllerName === "LREntryController" && item.id) {
              const wfSel = await selectTransportWorkflowState({ lr_id: Number(item.id) });
              if (wfSel) setWorkflowState(wfSel);
            }
            if (controllerName === "InvoiceController" && item.lrid) {
              const wfSel = await selectTransportWorkflowState({ lr_id: Number(item.lrid), invoice_id: Number(item.id) });
              if (wfSel) setWorkflowState(wfSel);
            }
            if (controllerName === "SalesOfferReturnController") {
              setActiveDialogId("SalesReturnEntryDialog");
            }
          }
        } else if (shortFn === "Delete" || shortFn === "DeleteItem") {
          if (
            controllerName === "CourierController" ||
            controllerName === "LREntryController" ||
            controllerName === "InvoiceController" ||
            controllerName === "IssueLRController" ||
            controllerName === "OutwardsController" ||
            controllerName === "PurchaseReturnController"
          ) {
            const isLREntry = controllerName === "LREntryController";
            const isInvoice = controllerName === "InvoiceController";
            const isIssueLR = controllerName === "IssueLRController";
            const isOutward = controllerName === "OutwardsController";
            const isPR = controllerName === "PurchaseReturnController";
            const activeSvc = isLREntry
              ? "LrentryService"
              : isInvoice
                ? "LrinvoiceService"
                : isIssueLR
                  ? "LrissueService"
                  : isOutward
                    ? "BundlesService"
                    : isPR
                      ? "LrinvoicereturnService"
                      : "CourierService";
            const activeObj = scopeRef.current[entityName];
            const selectedIds = selectedGridRows.map((r) => r.id).filter(Boolean);
            const activeId = activeObj?.id;
            const idsToDelete = selectedIds.length > 0 ? selectedIds : activeId ? [activeId] : [];
            if (idsToDelete.length === 0) {
              notify(`Select a row or load a saved entry to delete.`, "info");
              continue;
            }
            if (!window.confirm(`Delete ${idsToDelete.length} record(s)?`)) continue;
            setGridLoading(true);
            try {
              await apiClient.quantoService(activeSvc, "Delete", { ids: idsToDelete });
              const fresh = await apiClient.quantoService(activeSvc, "Search", {});
              const nextRows = Array.isArray(fresh) ? fresh : [];
              const todayIso = new Date().toISOString().slice(0, 10);
              setScope((prev) => ({
                ...prev,
                [entityName]: idsToDelete.includes(prev[entityName]?.id)
                  ? isLREntry
                    ? {
                      id: 0,
                      lrcompanyid: 1,
                      modeofdelivery: 1,
                      lrdate: todayIso,
                      receiveddate: todayIso,
                      lrentrydate: todayIso,
                      invoicedate: todayIso,
                      noofbundels: "",
                      noofboxes: "",
                      noofpieces: "",
                      attachment: [],
                    }
                    : isInvoice
                      ? {
                        id: 0,
                        companyid: prev.BuyingCompany?.[0]?.id || 1,
                        suppliercompanyid: prev.SupplierCompany?.[0]?.id || 0,
                        entrydate: todayIso,
                        invoicedate: todayIso,
                        invoiceno: "",
                        noofpieces: 0,
                        noofbundle: 0,
                        baseamount: 0,
                        discount: 0,
                        plessvalue: 0,
                        plessdiscount: 0,
                        taxamount: 0,
                        grossamount: 0,
                        otheramount: 0,
                        totalamount: 0,
                        billvalue: 0,
                        expensepercentage: 0,
                        expenseperpiece: 0,
                        Lrinvoicetaxitems: [],
                      }
                      : isIssueLR
                        ? {
                          id: 0,
                          bookingofficeid: prev.BookingOffice?.[0]?.id || 1,
                          companyid: prev.Company?.[0]?.id || 1,
                          issueno: "",
                          collectingby: 0,
                          issuedate: todayIso,
                          fromlocationid: prev.City?.[0]?.id || 1,
                          receivinglocationid: prev.City?.[1]?.id || prev.City?.[0]?.id || 1,
                          noofbundels: 0,
                          noofboxes: 0,
                          noofpieces: 0,
                          frieghtcharges: 0,
                          weight: 0,
                          lrissuelist: [],
                        }
                        : {
                          id: 0,
                          entryno: "",
                          type: 1,
                          mode: 0,
                          status: 100,
                          receivedon: todayIso,
                          senton: todayIso,
                          poddate: todayIso,
                          podlist: [],
                          attachment: [],
                        }
                  : prev[entityName],
                SearchResult: nextRows,
                List: nextRows,
              }));
              setSelectedGridRows([]);
              setSelectedRowKeys([]);
              notify("Record(s) deleted", "info");
            } catch (err: any) {
              notify(err?.message || "Delete failed", "error");
            } finally {
              setGridLoading(false);
            }
            continue;
          }
          const targetItem = args[0] || scopeRef.current[entityName];
          if (controllerName === "NumberConfigurationController") {
            if (!targetItem?.id) {
              notify("Load a saved configuration via Search to delete.", "info");
              continue;
            }
            const curS = scopeRef.current;
            const locLabel = typeof curS.SearchLocation === "function"
              ? curS.SearchLocation(targetItem.locationid, targetItem.companyid)
              : "";
            const typeLabel = typeof curS.SearchNumberType === "function"
              ? curS.SearchNumberType(targetItem.type, curS.NumberType || [])
              : (targetItem.description || targetItem.type || "");
            setScope((prev) => ({
              ...prev,
              AutoNumDeleteTarget: {
                id: targetItem.id,
                name: targetItem.name || typeLabel || `#${targetItem.id}`,
                description: typeLabel || targetItem.description || targetItem.type,
                locationLabel: locLabel,
                source: "toolbar",
              },
            }));
            continue;
          }
          if (targetItem?.id) {
            await apiClient.quantoService(serviceName, "Delete", { id: targetItem.id });
            markCleanOnNextRenderRef.current = true;
            setScope((prev) => ({
              ...prev,
              [entityName]: {},
              SearchResult: (prev.SearchResult || []).filter((r: any) => r.id !== targetItem.id),
            }));
            notify("Record deleted", "info");
          }
        } else if (shortFn === "AddItem" || shortFn === "TryAddItem" || shortFn === "AddInvoice") {
          const cur = scopeRef.current;
          const row = { ...(cur.Item || cur.Detail || cur.TaxItem || { name: "Line Item", qty: 1, amount: 0 }), id: Date.now() };
          setScope((prev) => ({
            ...prev,
            Items: [...(prev.Items || []), row],
            voucheritems: [...(prev.voucheritems || []), row],
          }));
          notify("Line item added", "success");
        } else if (shortFn === "exporttoExcel") {
          if (controllerName === "TrailBalanceController") {
            const rows: any[] = scopeRef.current.SearchResult || [];
            const cols = ["Particulars", "Header", "Opening", "Debit", "Credit", "Closing Dr", "Closing Cr"];
            exportRowsToCsv(
              "TrialBalance.csv",
              cols,
              rows.map((r) => [
                r.displayname ?? "",
                r.headerDisplay ?? "",
                r.openingDisplay ?? "",
                r.debitVal ?? "",
                r.creditVal ?? "",
                r.closingDrVal ?? "",
                r.closingCrVal ?? "",
              ])
            );
            notify(`Exported ${rows.length} row(s) to CSV`, "success");
            continue;
          }
          const grnItems: any[] =
            (controllerName === "LRPOGrnController" || controllerName === "BarcodeController") && !scopeRef.current.ShowSearch
              ? scopeRef.current.Invoice?.Lrinvoiceitems || []
              : [];
          const rows: any[] = grnItems.length > 0 ? grnItems : scopeRef.current.SearchResult || [];
          const cols = rows[0] ? Object.keys(rows[0]) : ["id", "doc_no"];
          exportRowsToCsv(
            `${routeMeta?.state || "export"}.csv`,
            cols,
            rows.map((r) => cols.map((c) => r[c] ?? ""))
          );
          notify(`Exported ${rows.length} row(s) to CSV`, "success");
        } else if (shortFn.startsWith("Print") || shortFn.includes("PDF") || shortFn === "Download") {
          window.print();
        } else if (shortFn === "closeThisDialog" || shortFn === "CloseDialog") {
          setActiveDialogId(null);
        } else if (controllerName === "SalesInboxController" && shortFn === "ShowDelivery") {
          const preSelected = selectedGridRows.filter((r) => !r.handedtoid || Number(r.handedtoid) === 0);
          setScope((prev) => ({
            ...prev,
            EnableDelivery: true,
            SearchRequest: { ...(prev.SearchRequest || {}), statusid: 10 },
            HandOverList: (prev.HandOverList && prev.HandOverList.length > 0 ? prev.HandOverList : preSelected) || [],
          }));
        } else if (shortFn.startsWith("Show") || shortFn.startsWith("Manage") || shortFn.startsWith("Open")) {
          const keys = Object.keys(ngTemplates);
          const stripped = shortFn.replace(/^(Show|Manage|Open)/i, "").replace(/Dialog$/i, "").toLowerCase();
          const matchKey = keys.find((k) => k.toLowerCase().includes(stripped)) || keys[0];
          if (matchKey) {
            setActiveDialogId(matchKey);
          } else {
            notify(`${shortFn} triggered`, "info");
          }
        } else if (activeDialogId && (shortFn === "Selected" || shortFn === "Select" || shortFn === "Apply")) {
          if ((controllerName === "LRInvoiceItemsController" || controllerName === "DirectEntryController") && activeDialogId === "ManageAttribute") {
            const cur = scopeRef.current;
            const attrType = String(cur.type || "PRODUCT").toUpperCase();
            const attrName = String(cur.name || "").trim();
            if (!attrName) {
              notify("Please enter a Name for the attribute.", "error");
              continue;
            }
            try {
              const savedAttr: any = await apiClient.quantoService("ReferencelistService", "ManageAttribute", {
                Item: {
                  type: attrType,
                  code: cur.code || "",
                  name: attrName,
                  sellingmode: cur.sellingmode || 1,
                  barcodemode: cur.barcodemode || 0,
                  salestaxid: cur.salestaxid || 1,
                  purchasetaxid: cur.purchasetaxid || 1,
                  producttype: cur.producttype ?? 0,
                },
              });
              const refMap: Record<string, string[]> = {
                PRODUCT: ["ProductList", "AllProductList"],
                BRAND: ["BrandName"],
                SIZE: ["SizeList"],
                COLOUR: ["ColorList"],
                STYLE: ["StyleList"],
                PATTERN: ["PatternList"],
                MATERIAL: ["MaterialList"],
                TYPE: ["TypeList"],
                SLEEVE: ["SleeveList"],
                FIT: ["FitList"],
                SUPPLIER: ["SupplierCompany", "SupplierList", "Suppliers"],
                TRANSPORT: ["Transport"],
              };
              const targetProps = refMap[attrType] || [];
              refCache.delete(attrType);
              refCache.delete(`LIST-${attrType}`);
              refCache.delete("PRODUCTS");
              setScope((prev) => {
                const updated: Record<string, any> = { ...prev };
                for (const tp of targetProps) {
                  const arr = Array.isArray(prev[tp]) ? [...prev[tp]] : [];
                  if (savedAttr && !arr.some((x) => String(x.id) === String(savedAttr.id))) {
                    arr.push({
                      id: savedAttr.id,
                      name: savedAttr.name,
                      code: savedAttr.code,
                      hsncode: "5007",
                      producttype: savedAttr.producttype ?? 0,
                      purchasetaxid: savedAttr.purchasetaxid || 1,
                      salestaxid: savedAttr.salestaxid || 1,
                    });
                  }
                  updated[tp] = arr;
                }
                return updated;
              });
              notify(`Added ${attrType}: ${savedAttr?.name || attrName}`, "success");
              setActiveDialogId(null);
            } catch (err: any) {
              notify(err?.message || "Failed to save attribute", "error");
            }
            continue;
          }
          if (controllerName === "LRPOGrnController" && activeDialogId === "POAllocation") {
            const cur = scopeRef.current;
            const chosenPOs = (cur.PopupList || []).filter((p: any) => Number(p.qty || 0) > 0);
            if (chosenPOs.length === 0) {
              notify("Enter R.Qty (> 0) for at least one PO item.", "info");
              continue;
            }
            const existingItems: any[] = Array.isArray(cur.Invoice?.Lrinvoiceitems) ? [...cur.Invoice.Lrinvoiceitems] : [];
            const allProds: any[] = cur.AllProductList || cur.ProductList || [];
            const taxList = cur.purchaseTaxActual || cur.PurchaseTax || [];
            let nextSno = existingItems.length + 1;
            const addedItems = chosenPOs.map((po: any) => {
              const prod = allProds.find((pr) => Number(pr.id) === Number(po.productid)) || {};
              const cost = Number(po.price || prod.cost_price || 0);
              const qty = Number(po.qty || 0);
              const computed = recomputeInvItem(
                {
                  ...createEmptyInvItem(nextSno++),
                  productid: prod.id || po.productid || 0,
                  buyingqty: qty,
                  basebuyingprice: cost,
                  ptaxid: prod.purchasetaxid || 1,
                  taxid: prod.salestaxid || 1,
                  mrp: Number(prod.mrp || round2(cost * 1.4)),
                  sellingprice: Number(prod.selling_price || round2(cost * 1.4)),
                  designid: po.designid || "",
                  pono: po.pono || "",
                  Details: {
                    ...(createEmptyInvItem(1).Details),
                    productid: prod.id || po.productid || 0,
                    productname: po.description || prod.name || "PO Item",
                  },
                },
                cur.Invoice || {},
                taxList,
                "cost"
              );
              computed.productname = computed.Details.productname;
              computed.Name = computed.Details.productname;
              computed.orderqty = qty;
              computed.orderprice = cost;
              computed.orderdiff = 0;
              computed.uniqueid = Date.now() + Math.floor(Math.random() * 10000);
              return computed;
            });
            const mergedItems = [...existingItems, ...addedItems];
            const nextTotals = computeInvTotals(mergedItems, cur.Invoice || {}, allProds);
            const nextTaxList = buildGrnTaxBreakdown(mergedItems, cur.Invoice || {});
            setScope((prev) => ({
              ...prev,
              OrderItems: chosenPOs,
              Invoice: {
                ...(prev.Invoice || {}),
                pono: chosenPOs[0]?.pono || prev.Invoice?.pono || "",
                Lrinvoiceitems: mergedItems,
                baseamount: nextTotals.amount,
                discount: nextTotals.discount,
                taxamount: nextTotals.tax,
                totalamount: nextTotals.value,
                noofpieces: nextTotals.buyingqty,
              },
              Total: nextTotals,
              TaxList: nextTaxList,
              ShowDetails: true,
            }));
            notify(`Allocated ${addedItems.length} PO item(s) to GRN`, "success");
            setActiveDialogId(null);
            continue;
          }
          if (controllerName === "NonTextileSaleController" && activeDialogId === "PaymentConfigDialog") {
            const cur = scopeRef.current;
            const integ = cur.PaymentIntegration?.Integrater || {};
            const opts = Array.isArray(integ.Options) ? integ.Options.filter((o: any) => o.selected) : [];
            const nextCfg = {
              deviceid: cur.PaymentIntegration?.deviceid || "POS01",
              manualmode: Boolean(integ.manualmode),
              upiqrmode: Boolean(integ.upiqrmode),
              devicemode: Boolean(integ.devicemode),
              options: opts,
            };
            try {
              localStorage.setItem("DefaultPayment", JSON.stringify(nextCfg));
            } catch {
              // ignore quota error
            }
            setScope((prev) => ({ ...prev, PaymentConfig: nextCfg }));
            setActiveDialogId(null);
            notify("Payment configuration updated", "success");
            continue;
          }
          if (controllerName === "LRPOGrnController" && activeDialogId === "ChooseMargin") {
            const cur = scopeRef.current;
            const info = cur.MarginInfo || {};
            const selSet = new Set(selectedRowKeys);
            const items: any[] = Array.isArray(cur.Invoice?.Lrinvoiceitems) ? [...cur.Invoice.Lrinvoiceitems] : [];
            const taxList = cur.purchaseTaxActual || cur.PurchaseTax || [];
            const updatedItems = items.map((it, idx) => {
              const rowKey = String(it.uniqueid ?? it.id ?? idx);
              if (!selSet.has(rowKey) && !selectedGridRows.some((sr) => sr === it || (sr.uniqueid && sr.uniqueid === it.uniqueid))) {
                return it;
              }
              const nextIt = { ...it };
              if (info.ShowMargin && info.Margin !== "") {
                const mVal = Number(info.Margin) || 0;
                const curM = Number(nextIt.marginpercentage || 0);
                nextIt.marginpercentage = Number(info.MarginMode) === 2 ? curM + mVal : Number(info.MarginMode) === 3 ? Math.max(0, curM - mVal) : mVal;
              }
              if (info.ShowDiscount && info.Discount !== "") {
                const dVal = Number(info.Discount) || 0;
                const curD = Number(nextIt.salediscountpercentage || 0);
                nextIt.salediscountpercentage = Number(info.DiscountMode) === 2 ? curD + dVal : Number(info.DiscountMode) === 3 ? Math.max(0, curD - dVal) : dVal;
              }
              return recomputeInvItem(nextIt, cur.Invoice || {}, taxList, info.ShowMargin ? "margin" : "salediscount");
            });
            const allProds = cur.AllProductList || cur.ProductList || [];
            const nextTotals = computeInvTotals(updatedItems, cur.Invoice || {}, allProds);
            setScope((prev) => ({
              ...prev,
              Invoice: { ...(prev.Invoice || {}), Lrinvoiceitems: updatedItems },
              Total: nextTotals,
              TaxList: buildGrnTaxBreakdown(updatedItems, cur.Invoice || {}),
            }));
            notify("Updated pricing for selected GRN items.", "success");
            setActiveDialogId(null);
            continue;
          }
          if (controllerName === "NonTextileSaleController" && activeDialogId === "PaymentConfigDialog") {
            const cur = scopeRef.current;
            const integ = cur.PaymentIntegration?.Integrater || {};
            const opts = Array.isArray(integ.Options) ? integ.Options.filter((o: any) => o.selected) : [];
            const nextCfg = {
              deviceid: cur.PaymentIntegration?.deviceid || "POS01",
              manualmode: Boolean(integ.manualmode),
              upiqrmode: Boolean(integ.upiqrmode),
              devicemode: Boolean(integ.devicemode),
              options: opts,
            };
            try {
              localStorage.setItem("DefaultPayment", JSON.stringify(nextCfg));
            } catch {
              // ignore quota error
            }
            setScope((prev) => ({ ...prev, PaymentConfig: nextCfg }));
            setActiveDialogId(null);
            notify("Payment configuration updated", "success");
            continue;
          }
          if (controllerName === "BarcodeController" && activeDialogId === "ChooseBarecodes") {
            const chosen = (scopeRef.current.BarcodeList || []).filter((b: any) => b.selected);
            setActiveDialogId(null);
            if (chosen.length > 0) {
              notify(`Printing ${chosen.length} selected barcode(s)`, "success");
              window.print();
            } else {
              notify("Select at least one barcode to print.", "info");
            }
            continue;
          }
          if (controllerName === "BarcodeController" && activeDialogId === "ResetBarecodes") {
            const cur = scopeRef.current;
            try {
              await apiClient.quantoService("StockService", "ResetBarcodePrintCount", {
                invoiceid: cur.Invoice?.id,
                Items: cur.BarcodeList || [],
              });
              notify("Barcode print count reset.", "success");
            } catch (err: any) {
              notify(err?.message || "Reset failed", "error");
            }
            setActiveDialogId(null);
            continue;
          }
          if (controllerName === "NonTextileSaleController" && activeDialogId === "PaymentConfigDialog") {
            const cur = scopeRef.current;
            const integ = cur.PaymentIntegration?.Integrater || {};
            const opts = Array.isArray(integ.Options) ? integ.Options.filter((o: any) => o.selected) : [];
            const nextCfg = {
              deviceid: cur.PaymentIntegration?.deviceid || "POS01",
              manualmode: Boolean(integ.manualmode),
              upiqrmode: Boolean(integ.upiqrmode),
              devicemode: Boolean(integ.devicemode),
              options: opts,
            };
            try {
              localStorage.setItem("DefaultPayment", JSON.stringify(nextCfg));
            } catch {
              // ignore quota error
            }
            setScope((prev) => ({ ...prev, PaymentConfig: nextCfg }));
            setActiveDialogId(null);
            notify("Payment configuration updated", "success");
            continue;
          }
          if (controllerName === "BarcodeController" && ["ChooseSize", "ChooseBit", "BitConversion", "DNCNDialog"].includes(activeDialogId || "")) {
            const cur = scopeRef.current;
            const chosen = (cur.BarcodeList || []).filter((b: any) => b.selected);
            if (chosen.length > 0 && cur.Invoice?.id) {
              try {
                const updatedItems = (cur.Invoice.Lrinvoiceitems || []).map((li: any) => {
                  const m = chosen.find((c: any) => String(c.sno) === String(li.sno));
                  if (!m) return li;
                  return {
                    ...li,
                    buyingqty: Number(m.qty ?? li.buyingqty),
                    Details: { ...(li.Details || {}), sizeid: m.sizeid ?? li.Details?.sizeid },
                  };
                });
                const actRes: any = await apiClient.quantoService("LrinvoiceitemsService", "SaveMultiple", {
                  invoiceid: cur.Invoice.id,
                  Items: updatedItems,
                });
                const norm = normalizeBarcodeInvoice(
                  actRes?.Invoice || cur.Invoice,
                  cur.SupplierCompany || cur.Suppliers || [],
                  cur.BuyingCompany || []
                );
                setScope((prev) => ({
                  ...prev,
                  Invoice: norm,
                  totalqty: norm.noofpieces,
                  totalsalableqty: norm.generatedpieces,
                }));
                notify("Updated barcode items in SQLite.", "success");
              } catch (err: any) {
                notify(err?.message || "Update failed", "error");
              }
            }
            setActiveDialogId(null);
            continue;
          }
          if (controllerName === "NonTextileSaleController" && activeDialogId === "PaymentConfigDialog") {
            const cur = scopeRef.current;
            const integ = cur.PaymentIntegration?.Integrater || {};
            const opts = Array.isArray(integ.Options) ? integ.Options.filter((o: any) => o.selected) : [];
            const nextCfg = {
              deviceid: cur.PaymentIntegration?.deviceid || "POS01",
              manualmode: Boolean(integ.manualmode),
              upiqrmode: Boolean(integ.upiqrmode),
              devicemode: Boolean(integ.devicemode),
              options: opts,
            };
            try {
              localStorage.setItem("DefaultPayment", JSON.stringify(nextCfg));
            } catch {
              // ignore quota error
            }
            setScope((prev) => ({ ...prev, PaymentConfig: nextCfg }));
            setActiveDialogId(null);
            notify("Payment configuration updated", "success");
            continue;
          }
          if (controllerName === "CourierController" && activeDialogId === "SearchCustomer") {
            const cur = scopeRef.current;
            const chosen =
              cur.Customer ||
              (Array.isArray(cur.PopupList) ? cur.PopupList.find((x: any) => x.selected) : null);
            if (chosen) {
              setScope((prev) => ({
                ...prev,
                Courier: {
                  ...(prev.Courier || {}),
                  name: chosen.name,
                  customerid: chosen.id,
                },
              }));
              notify(`Customer selected: ${chosen.name}`, "success");
            }
          } else {
            notify("Selection applied", "success");
          }
          setActiveDialogId(null);
        } else if (controllerName === "OpeningcashController" && shortFn === "AmountChanged") {
          const item = args[0];
          setScope((prev) => {
            const list = [...(prev.OpeningBalance?.openingdinomination || [])];
            const updated = list.map((d: any) =>
              d === item || d.dinomination === item?.dinomination
                ? { ...d, amount: round2(Number(d.dinomination || 0) * Number(d.qty || 0)) }
                : d
            );
            const total = round2(updated.reduce((s: number, d: any) => s + Number(d.amount || 0), 0));
            return {
              ...prev,
              OpeningBalance: { ...(prev.OpeningBalance || {}), openingdinomination: updated, openingamount: total },
            };
          });
        } else if (controllerName === "OpeningcashController" && shortFn === "FilterCounter") {
          const cur = scopeRef.current;
          const allC = Array.isArray(cur.Counters) ? cur.Counters : [];
          const locId = cur.OpeningBalance?.locationid;
          const filtered = allC.filter((c: any) => !c.locationid || String(c.locationid) === String(locId));
          setScope((prev) => ({ ...prev, FilterdCounterList: filtered.length > 0 ? filtered : allC }));
        } else if (
          controllerName === "ClosingcashController" &&
          (shortFn === "AmountChanged" || shortFn === "TakenAmountChanged" || shortFn === "Edited")
        ) {
          const item = args[0];
          setScope((prev) => {
            const cb = { ...(prev.ClosingBalance || {}) };
            const recalc = (arr: any[]) =>
              (arr || []).map((d: any) =>
                d === item || d.dinomination === item?.dinomination
                  ? { ...d, amount: round2(Number(d.dinomination || 0) * Number(d.qty || 0)) }
                  : d
              );
            const cList = shortFn === "TakenAmountChanged" ? cb.closingdinomination || [] : recalc(cb.closingdinomination || []);
            const tList = shortFn === "TakenAmountChanged" ? recalc(cb.takendinomination || []) : cb.takendinomination || [];
            const closeTot = round2(cList.reduce((s: number, d: any) => s + Number(d.amount || 0), 0));
            const takenTot = round2(tList.reduce((s: number, d: any) => s + Number(d.amount || 0), 0));
            return {
              ...prev,
              ClosingBalance: {
                ...cb,
                closingdinomination: cList,
                takendinomination: tList,
                closingamount: round2(closeTot - Number(cb.expenses || 0)),
                takenamount: takenTot,
              },
            };
          });
        } else if (controllerName === "NonTextileSaleController" && shortFn === "keypressOnQuery") {
          const op = String(args[0] || "");
          const ch = String(args[1] || "");
          setScope((prev) => {
            const curQ = String(prev.query || "");
            const nextQ = op === "delete" ? "" : op === "backspace" ? curQ.slice(0, -1) : `${curQ}${ch === "Space" ? " " : ch}`;
            return { ...prev, query: nextQ };
          });
        } else if (controllerName === "NonTextileSaleController" && shortFn === "keypressOnPhone") {
          const op = String(args[0] || "");
          const ch = String(args[1] || "");
          setScope((prev) => {
            const curP = String(prev.customerPhone || "");
            const nextP = op === "delete" ? "" : op === "backspace" ? curP.slice(0, -1) : `${curP}${ch}`;
            return { ...prev, customerPhone: nextP };
          });
        } else if (controllerName === "NonTextileSaleController" && shortFn === "FilterCategory") {
          const grp = args[0]?.productgroup || "All";
          setScope((prev) => {
            const all = prev.AllProducts || prev.Products || [];
            const filtered = grp.toUpperCase() === "ALL" ? all : all.filter((p: any) => String(p.productgroup) === String(grp));
            return { ...prev, Products: filtered };
          });
        } else if (controllerName === "NonTextileSaleController" && shortFn === "Search") {
          const q = String(scopeRef.current.query || "").trim();
          if (q.startsWith("#")) {
            const bno = q.slice(1).trim();
            try {
              const foundRows: any = await apiClient.quantoService("BillService", "Search", { Item: { billno: bno, locationid: 1 } });
              if (Array.isArray(foundRows) && foundRows.length > 0) {
                const fb = foundRows[0];
                setScope((prev) => ({ ...prev, LastBill: { id: fb.id, billno: fb.billno, total: fb.total ?? fb.amount ?? 0 } }));
                notify(`Found bill ${fb.billno}`, "info");
              } else {
                notify(`No bill matching "${bno}"`, "info");
              }
            } catch (err: any) {
              notify(err?.message || "Bill lookup failed", "error");
            }
          } else if (q) {
            const ql = q.toLowerCase();
            const prods: any[] = scopeRef.current.Products || scopeRef.current.AllProducts || [];
            const hit = prods.find(
              (p) =>
                String(p.productname || "").toLowerCase().includes(ql) ||
                String(p.barcode || "").toLowerCase() === ql
            );
            if (hit) {
              await invokeAction("Addtobill(hit)", { hit });
              setScope((prev) => ({ ...prev, query: "" }));
            } else {
              notify(`No product matching "${q}"`, "info");
            }
          }
        } else if (controllerName === "NonTextileSaleController" && shortFn === "Hold") {
          const targetHold = args[0];
          setScope((prev) => {
            let nextHold = [...(prev.holdList || [])];
            let nextItems = [...(prev.billItems || [])];
            if (targetHold === undefined) {
              if (nextItems.length > 0) {
                nextHold.push({ did: nextItems.length, items: nextItems });
                nextItems = [];
                notify("Bill placed on Hold", "info");
              }
            } else {
              nextHold = nextHold.filter((h) => h !== targetHold).map((h) => ({ ...h, did: (h.items || []).length }));
              nextItems = Array.isArray(targetHold.items) ? targetHold.items : [];
              notify(`Restored held bill (${nextItems.length} items)`, "info");
            }
            const bv = round2(nextItems.reduce((s, x) => s + Number(x.receivable || 0), 0));
            const bq = nextItems.reduce((s, x) => s + Number(x.qty || 0), 0);
            return { ...prev, holdList: nextHold, billItems: nextItems, BillValue: bv, BillQty: bq };
          });
        } else if (controllerName === "NonTextileSaleController" && shortFn === "OutOfStock") {
          const enable = Boolean(args[0]);
          if (enable) {
            try {
              const oosRes: any = await apiClient.quantoService("StoretransactionService", "SearchOutOfStock", { Item: { type: "OutOfStock", locationid: 1, companyid: 1 } });
              const oosSet = new Set((oosRes?.OutOfStocks || []).map((id: any) => String(id)));
              setScope((prev) => {
                const updated = (prev.AllProducts || prev.Products || []).map((p: any) => ({
                  ...p,
                  outofstock: oosSet.has(String(p.productid || p.id)),
                }));
                const oosCount = updated.filter((p: any) => p.outofstock).length;
                return { ...prev, ShowOutOfStock: true, Products: updated, AllProducts: updated, OutOfStockCount: oosCount };
              });
            } catch {
              setScope((prev) => ({ ...prev, ShowOutOfStock: true }));
            }
          } else {
            setScope((prev) => ({ ...prev, ShowOutOfStock: false }));
          }
        } else if (controllerName === "NonTextileSaleController" && shortFn === "OutOfStockAll") {
          const grpObj = args[0];
          if (grpObj) {
            setScope((prev) => {
              const checked = Boolean(grpObj.outofstock);
              const targetGrp = String(grpObj.productgroup || "");
              const nextProds = (prev.AllProducts || prev.Products || []).map((p: any) =>
                targetGrp.toUpperCase() === "ALL" || String(p.productgroup) === targetGrp ? { ...p, outofstock: checked } : p
              );
              return { ...prev, Products: nextProds, AllProducts: nextProds, OutOfStockCount: nextProds.filter((p: any) => p.outofstock).length };
            });
          }
        } else if (controllerName === "NonTextileSaleController" && shortFn === "UpdateOutOfStock") {
          setScope((prev) => {
            const prods: any[] = prev.Products || prev.AllProducts || [];
            return { ...prev, OutOfStockCount: prods.filter((p) => p.outofstock).length };
          });
        } else if (controllerName === "NonTextileSaleController" && shortFn === "SaveOutOfStock") {
          const cur = scopeRef.current;
          const oosIds = (cur.Products || cur.AllProducts || [])
            .filter((p: any) => p.outofstock)
            .map((p: any) => Number(p.productid || p.id));
          try {
            await apiClient.quantoService("StoretransactionService", "SaveOutOfStock", {
              Item: { type: "OutOfStock", isactive: true, locationid: 1, companyid: 1, OutOfStocks: oosIds },
            });
            setScope((prev) => ({ ...prev, ShowOutOfStock: false, OutOfStockCount: oosIds.length }));
            notify(`Saved ${oosIds.length} Out Of Stock item(s) to SQLite`, "success");
          } catch (err: any) {
            notify(err?.message || "Failed saving Out Of Stock", "error");
          }
        } else if (controllerName === "NonTextileSaleController" && shortFn === "ShowPaymentConfig") {
          setActiveDialogId("PaymentConfigDialog");
        } else if (controllerName === "NonTextileSaleController" && shortFn === "DirectPrint") {
          window.print();
        } else if (
          controllerName === "NonTextileSaleController" &&
          ["Addtobill", "ChangeQty", "deleteitem", "clearBill"].includes(shortFn)
        ) {
          setScope((prev) => {
            let items: any[] = [...(prev.billItems || [])];
            const item = args[0];
            if (shortFn === "clearBill") {
              items = [];
            } else if (shortFn === "Addtobill" && item) {
              if (item.outofstock) {
                notify("Out of stock", "error");
                return prev;
              }
              const ex = items.find((x) => (x.productid || x.id) === (item.productid || item.id) || x.productname === item.productname);
              const unitP = Number(item.rate ?? item.price ?? 0);
              if (ex) {
                ex.qty = Number(ex.qty || 0) + 1;
                ex.receivable = round2(ex.qty * unitP);
              } else {
                items.push({ id: item.productid || item.id, productid: item.productid || item.id, productname: item.productname, qty: 1, price: unitP, receivable: unitP });
              }
            } else if (shortFn === "ChangeQty" && item) {
              const delta = Number(args[1] || 0);
              items = items
                .map((x) =>
                  x === item || x.id === item.id
                    ? { ...x, qty: Number(x.qty || 0) + delta, receivable: round2((Number(x.qty || 0) + delta) * Number(x.price || 0)) }
                    : x
                )
                .filter((x) => x.qty > 0);
            } else if (shortFn === "deleteitem" && item) {
              items = items.filter((x) => x !== item && x.id !== item.id);
            }
            const bv = round2(items.reduce((s, x) => s + Number(x.receivable || 0), 0));
            const bq = items.reduce((s, x) => s + Number(x.qty || 0), 0);
            return { ...prev, billItems: items, BillValue: bv, BillQty: bq, query: shortFn === "Addtobill" ? "" : prev.query };
          });
        } else if (controllerName === "NonTextileSaleController" && (shortFn === "UPIDialog" || shortFn === "ShowPaymentDialog")) {
          if ((scopeRef.current.billItems || []).length === 0) {
            notify("Please add an item first before payment.", "info");
            continue;
          }
          await invokeAction("Save('upi')");
        } else if (
          controllerName === "SettlementsController" &&
          ["CashChanged", "PaidChanged", "ManageDeleteItem", "ManageCredit"].includes(shortFn)
        ) {
          setScope((prev) => {
            const st = { ...(prev.Settlement || {}) };
            const pi = { ...(st.paymentinfo || {}) };
            let bs: any[] = [...(st.Billsettlement || [])];
            if (shortFn === "ManageDeleteItem" && args[1]) {
              bs = bs.filter((x) => x !== args[1]);
            } else if (shortFn === "ManageCredit" && args[1]) {
              bs = bs.map((x) => (x === args[1] ? { ...x, iscreditbill: true } : x));
            }
            const billAmt = round2(bs.reduce((s, x) => s + Number(x.receivable || 0), 0));
            const paid = round2(
              Number(pi.cash_paid || 0) +
              Number(pi.card_paid || 0) +
              Number(pi.upi_paid || 0) +
              Number(pi.adjustment_paid || 0) +
              Number(pi.discount_paid || 0)
            );
            return {
              ...prev,
              Settlement: {
                ...st,
                Billsettlement: bs,
                billamount: billAmt,
                receivable: billAmt,
                paidamount: paid,
                balanceamount: round2(billAmt - paid),
                paymentinfo: pi,
              },
            };
          });
        } else if (controllerName === "DeliveryController" && shortFn === "DeleteBill") {
          const item = args[0];
          setScope((prev) => {
            const nextBills = (prev.bills || []).filter((x: any) => x !== item);
            const totVal = round2(nextBills.reduce((s: number, r: any) => s + Number(r.amount || 0), 0));
            return { ...prev, bills: nextBills, TotalBillValue: totVal };
          });
        } else if (
          (controllerName === "SalesOfferController" || controllerName === "POSInvoiceController") &&
          shortFn === "AdditionalChargeItem_Changed"
        ) {
          setScope((prev) => {
            const ac = { ...(prev.AdditionalChargeItem || {}) };
            const chg = Number(ac.Charge || 0);
            const list = prev.AdditionalChargeList || [];
            const found = list.find((c: any) => String(c.id) === String(ac.ChargeID));
            const refTax = (prev.SalesTax || []).find((t: any) => String(t.id) === String(found?.referenceid));
            const pct = Number(refTax?.taxpercentage ?? refTax?.percentage ?? 5);
            const tax = round2((chg * pct) / 100);
            return {
              ...prev,
              AdditionalChargeItem: { ...ac, Name: found?.name || "Charge", Tax: tax, Amount: round2(chg + tax) },
            };
          });
        } else if (
          (controllerName === "SalesOfferController" || controllerName === "POSInvoiceController") &&
          shortFn === "AdditionalChargeItem_Add"
        ) {
          setScope((prev) => {
            const ac = prev.AdditionalChargeItem || {};
            if (!ac.ChargeID || Number(ac.Charge || 0) <= 0) return prev;
            const list = prev.AdditionalChargeList || [];
            const found = list.find((c: any) => String(c.id) === String(ac.ChargeID));
            const row = {
              ChargeID: ac.ChargeID,
              Name: found?.name || ac.Name || "Charge",
              Charge: Number(ac.Charge || 0),
              Tax: Number(ac.Tax || 0),
              Amount: Number(ac.Amount || ac.Charge || 0),
            };
            const nextList = [...(prev.CurrentBill?.additionalchargeslist || []), row];
            const addTot = round2(nextList.reduce((s: number, x: any) => s + Number(x.Amount || 0), 0));
            return {
              ...prev,
              AdditionalChargeItem: { ChargeID: 0, Charge: "", Tax: 0, Amount: 0 },
              CurrentBill: { ...(prev.CurrentBill || {}), additionalchargeslist: nextList, additionalcharges: addTot },
            };
          });
        } else if (
          (controllerName === "SalesOfferController" || controllerName === "POSInvoiceController") &&
          shortFn === "CustomerChanged"
        ) {
          setScope((prev) => {
            const cid = prev.CurrentBill?.customerid;
            const found = (prev.Customers || []).find((c: any) => String(c.id) === String(cid));
            return {
              ...prev,
              CurrentBill: {
                ...(prev.CurrentBill || {}),
                customername: found?.name || prev.CurrentBill?.customername || "",
                customergst: found?.gst || found?.gstno || "",
              },
            };
          });
        } else if (
          (controllerName === "SalesOfferController" || controllerName === "POSInvoiceController") &&
          (shortFn === "Print" || shortFn === "PrintPDF" || shortFn === "DownloadExcel")
        ) {
          window.print();
        } else if (
          (controllerName === "SalesOfferController" || controllerName === "POSInvoiceController") &&
          shortFn === "LastSaved"
        ) {
          const last = scopeRef.current.lastBills?.[0];
          notify(last ? `Last bill: ${last.billno} (₹${last.total})` : "No recent saved bill found in session.", "info");
        } else if (
          (controllerName === "SalesOfferController" || controllerName === "POSInvoiceController") &&
          shortFn === "TouchButton"
        ) {
          const mode = String(args[0] || "");
          if (mode === "customer") {
            const el = document.querySelector<HTMLElement>('[data-focusid="Barcode"], [data-focusid="customername"]');
            el?.focus();
          } else if (mode === "loyelty") {
            notify(`Customer Reward Points: ${scopeRef.current.CurrentBill?.rewardunit || 0}`, "info");
          } else if (mode === "return") {
            const el = document.querySelector<HTMLElement>('[data-focusid="returnbillno"], [data-focusid="autocoding"]');
            el?.focus();
            notify("Scan return item barcode or enter Return Bill No.", "info");
          } else if (mode === "remove") {
            setScope((prev) => ({ ...prev, BillItems: [], CurrentBill: { ...(prev.CurrentBill || {}), Billitems: [], total: 0, totalqty: 0 } }));
          }
        } else if (controllerName === "SalesInboxController" && shortFn === "addbill2inbox") {
          const billNo = window.prompt("Enter Bill No to add to B2B Sales Dashboard (or leave empty to open Dealer Sales):")?.trim();
          if (billNo) {
            try {
              await apiClient.quantoService("BillinboxService", "Save", {
                Item: {
                  billno: billNo,
                  billlocationid: 1,
                  status: 0,
                  billdate: new Date().toISOString().slice(0, 10),
                  billvalue: 0,
                  billqty: 0,
                  noofbundles: 0,
                  noofpieces: 0,
                  lrno: "",
                },
              });
              const fresh = await apiClient.quantoService("BillinboxService", "Search", {
                Item: scopeRef.current.SearchRequest || {},
              });
              const rows = Array.isArray(fresh) ? fresh : [];
              setScope((prev) => ({ ...prev, SearchResult: rows, List: rows, LRInboxList: rows }));
              notify(`Added ${billNo} to B2B Sales Dashboard`, "success");
            } catch (err: any) {
              notify(err?.message || "Failed adding bill to B2B dashboard", "error");
            }
          }
        } else if (controllerName === "SalesInboxController" && shortFn === "CreateHandover") {
          setScope((prev) => ({
            ...prev,
            CreateDelivery: true,
            HandOverList: [],
            SearchRequest: { ...(prev.SearchRequest || {}), handeddate: new Date().toISOString().slice(0, 10) },
          }));
        } else if (controllerName === "SalesInboxController" && shortFn === "Search4HandOver") {
          try {
            const sr = scopeRef.current.SearchRequest || {};
            const rows: any = await apiClient.quantoService("BillinboxService", "Search", {
              Item: { transportid: sr.transportid, handedtoid: sr.handedtoid, addedfrom: sr.addedfrom, addedto: sr.addedto, status: 10 },
            });
            setScope((prev) => ({ ...prev, HandOverList: Array.isArray(rows) ? rows : [] }));
          } catch (err: any) {
            notify(err?.message || "Handover search failed", "error");
          }
        } else if (controllerName === "SalesInboxController" && shortFn === "SaveBill4Handover") {
          const cur = scopeRef.current;
          const items = (cur.HandOverList || []).map((r: any) => ({
            ...r,
            handedtoid: cur.SearchRequest?.handedtoid || 1,
            handedoveron: new Date().toISOString().slice(0, 10),
          }));
          try {
            await apiClient.quantoService("BillinboxService", "SaveHandover", { Items: items });
            notify(`Saved ${items.length} handover record(s) to SQLite`, "success");
          } catch (err: any) {
            notify(err?.message || "Handover save failed", "error");
          }
        } else if (controllerName === "SalesInboxController" && shortFn === "statuschanged") {
          const nextStatus = Number(args[0] ?? 2);
          const items = selectedGridRows.map((r) => ({ ...r, status: nextStatus }));
          if (items.length === 0) {
            notify("Select rows first using the checkboxes.", "info");
            continue;
          }
          try {
            await apiClient.quantoService("BillinboxService", "UpdateStatus", { Items: items });
            const fresh = await apiClient.quantoService("BillinboxService", "Search", {
              Item: scopeRef.current.SearchRequest || {},
            });
            const rows = Array.isArray(fresh) ? fresh : [];
            setSelectedGridRows([]);
            setSelectedRowKeys([]);
            setScope((prev) => ({ ...prev, SearchResult: rows, List: rows, LRInboxList: rows, SelectedCount: 0, ApproveItem: null }));
            notify("Updated status in SQLite", "success");
          } catch (err: any) {
            notify(err?.message || "Status update failed", "error");
          }
        } else if (controllerName === "SalesInboxController" && shortFn === "publish") {
          const ent = scopeRef.current.entity;
          if (ent) {
            try {
              await apiClient.quantoService("BillinboxService", "Publish", { Item: ent });
              const fresh = await apiClient.quantoService("BillinboxService", "Search", {
                Item: scopeRef.current.SearchRequest || {},
              });
              const rows = Array.isArray(fresh) ? fresh : [];
              setScope((prev) => ({ ...prev, SearchResult: rows, List: rows, LRInboxList: rows }));
              setActiveDialogId(null);
              notify("Updated B2B invoice LR info", "success");
            } catch (err: any) {
              notify(err?.message || "Publish failed", "error");
            }
          }
        } else if (shortFn === "New") {
          const baseObj = ctrlSchema.scopeObjects?.[entityName] || ctrlSchema.scopeObjects?.Entity || {};
          setScope((prev) => ({
            ...prev,
            ErrorMessage: "",
            [entityName]: baseObj && typeof baseObj === "object" && !Array.isArray(baseObj) ? { ...baseObj } : {},
            ShowSearch: false,
            ShowNew: true,
            Navigation: buildNavObject("EDIT", (nm) =>
              setScope((p2) => ({ ...p2, ShowSearch: nm === "SEARCH", ShowNew: nm === "EDIT" }))
            ),
          }));
        } else {
          notify(`${shortFn} executed`, "info");
        }
      }
    },
    [controllerName, apiConnected, appState.customers, ngTemplates, activeDialogId, notify, syncFromApi, routeMeta, addBarcodeToPos, navigate, selectedGridRows, outwardSourceKeys, outwardSourceRows, outwardDestKeys, outwardDestRows]
  );

  // Recursive DOM-to-React renderer preserving real Quanto AdminLTE HTML structure
  const renderNode = useCallback(
    (node: ChildNode, localVars: ScopeObj, keyPrefix: string, parentTag = ""): React.ReactNode => {
      if (node.nodeType === Node.TEXT_NODE) {
        const text = node.textContent || "";
        if (["table", "thead", "tbody", "tfoot", "tr", "colgroup", "select"].includes(parentTag) && !text.trim()) {
          return null;
        }
        return interpolateText(text, { ...scope, ...localVars });
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return null;

      const el = node as Element;
      const tag = el.tagName.toLowerCase();
      if (tag === "script" || tag === "style") return null;

      const evalCtx: ScopeObj = { ...scope, ...localVars };

      // Check ng-if
      const ngIf = el.getAttribute("ng-if");
      if (ngIf && !evalAngularExpr(ngIf, evalCtx)) return null;

      // Handle ng-repeat
      const ngRepeat = el.getAttribute("ng-repeat");
      if (ngRepeat) {
        const spec = parseRepeatExpr(ngRepeat);
        if (spec) {
          let resolvedListExpr = spec.listExpr;
          const lDot = spec.listExpr.indexOf(".");
          const lRoot = lDot > 0 ? spec.listExpr.slice(0, lDot) : "";
          const parentRep = lRoot ? localVars.__repeatPaths?.[lRoot] : undefined;
          if (parentRep && lDot > 0) {
            resolvedListExpr = `${parentRep.listExpr}.${parentRep.index}.${spec.listExpr.slice(lDot + 1)}`;
          }
          let listVal = evalAngularExpr(spec.listExpr, evalCtx);
          if (spec.filterExpr && Array.isArray(listVal)) {
            const fMatch = spec.filterExpr.match(/^filter\s*:\s*([\s\S]+)$/i);
            if (fMatch) {
              const fVal = evalAngularExpr(fMatch[1], evalCtx);
              if (fVal && typeof fVal === "object") {
                listVal = listVal.filter((row: any) =>
                  Object.entries(fVal).every(([fk, fv]) => {
                    const needle = String(fv ?? "").trim().toLowerCase();
                    if (!needle) return true;
                    return String(row?.[fk] ?? "").toLowerCase().includes(needle);
                  })
                );
              } else if (typeof fVal === "string" && fVal.trim()) {
                const needle = fVal.trim().toLowerCase();
                listVal = listVal.filter((row: any) => JSON.stringify(row).toLowerCase().includes(needle));
              }
            }
          }
          const entries: [any, any][] = Array.isArray(listVal)
            ? listVal.map((v, i) => [i, v])
            : listVal && typeof listVal === "object"
              ? Object.entries(listVal)
              : [];
          return entries.map(([k, itemVal], idx) => {
            const nextVars: ScopeObj = {
              ...localVars,
              [spec.itemVar]: itemVal,
              $index: idx,
              ...(spec.keyVar ? { [spec.keyVar]: k } : {}),
              __repeatPaths: {
                ...(localVars.__repeatPaths || {}),
                [spec.itemVar]: { listExpr: resolvedListExpr, index: idx, rawItem: itemVal },
              },
            };
            const clone = el.cloneNode(true) as Element;
            clone.removeAttribute("ng-repeat");
            return renderNode(clone, nextVars, `${keyPrefix}-rep-${idx}`, parentTag);
          });
        }
      }

      // Visibility: ng-show / ng-hide
      let hidden = false;
      const ngShow = el.getAttribute("ng-show");
      const ngHide = el.getAttribute("ng-hide");
      if (
        controllerName === "PettiCashManagementController" &&
        tag === "div" &&
        ngShow === "finance_pettycashvoucher" &&
        (el.getAttribute("class") || "").trim() === "col-md-12"
      ) {
        hidden = !Boolean(scope.AllowEnter || scope.finance_pettycashvoucher);
      } else {
        if (ngShow !== null && !evalAngularExpr(ngShow, evalCtx)) hidden = true;
      }
      if (ngHide !== null && evalAngularExpr(ngHide, evalCtx)) hidden = true;

      // InfyGrid replacement for #gridContainer, #gridList, #taxgrid, #orderitems, igrid
      const elId = el.getAttribute("id") || "";
      const lowerElId = elId.toLowerCase();
      const hasIgrid = el.hasAttribute("igrid");
      const isGridContainerEl =
        ((lowerElId.includes("grid") || lowerElId.includes("grd") || lowerElId === "pendingcontainer" || hasIgrid) &&
          lowerElId !== "htmlgrid") ||
        (controllerName === "PettiCashManagementController" && lowerElId === "report") ||
        (controllerName === "PurchaseBudgetController" && (lowerElId === "prdcontainer" || lowerElId === "rptcontainer")) ||
        (controllerName === "ReOrderController" && lowerElId === "configcontainer");
      const isSReportCtrl =
        controllerName === "RetReportController" ||
        controllerName === "CouponSchemeController" ||
        controllerName === "CRMReportsController" ||
        controllerName === "AddOnsController";
      const sreportCols =
        isSReportCtrl && isGridContainerEl ? resolveReportGridColumns(pathname, elId, scope) : null;
      const supplierPayCols =
        controllerName === "SupplierPaymentController" && isGridContainerEl
          ? resolveSupplierPaymentGridCols(lowerElId, scope)
          : null;
      const transportPayCols =
        controllerName === "TransportPaymentController" && isGridContainerEl
          ? resolveTransportPaymentGridCols(lowerElId, scope)
          : null;
      const customerPayCols =
        controllerName === "CustomerPaymentController" && isGridContainerEl
          ? resolveCustomerPaymentGridCols(lowerElId)
          : null;
      const voucherCols =
        controllerName === "VoucherController" && isGridContainerEl
          ? resolveVoucherGridCols(scope.SearchCondition?.filtertype)
          : null;
      const pettyCashCols =
        controllerName === "PettiCashManagementController" && (lowerElId === "gridcontainer" || lowerElId === "report")
          ? resolvePettyCashGridCols(lowerElId, scope.SearchCondition?.type)
          : null;
      const chequeBoxCols =
        controllerName === "ChequeBoxController" && isGridContainerEl
          ? resolveChequeBoxGridCols(scope.SearchCondition)
          : null;
      const dayBookCols =
        controllerName === "DayBookController" && isGridContainerEl
          ? resolveDayBookGridCols()
          : null;
      const trailBalanceCols =
        controllerName === "TrailBalanceController" && isGridContainerEl
          ? resolveTrialBalanceGridCols()
          : null;
      const openingBalCols: GridColDef[] | null =
        controllerName === "OpningBalanceController" && isGridContainerEl
          ? [
            { kind: "AddReferenceColumn", field: "ledgertype", header: "LEDGER TYPE", width: 145, format: "", ref: "LedgerTypeList" },
            { kind: "AddSimpleColumn", field: "opening", header: "OPENING BALANCE", width: 145, format: "" },
            { kind: "AddSimpleColumn", field: "financeyear", header: "YEAR", width: 120, format: "" },
            { kind: "AddSimpleColumn", field: "closing", header: "OPENING BALANCE", width: 145, format: "" },
            { kind: "AddReferenceColumn", field: "ledgerid", header: "SUPPLIERS", width: 120, format: "", ref: "Suppliers" },
            { kind: "AddButtonColumn", field: "action", header: "Action", width: 95, format: "" },
          ]
          : null;
      const tailoringCols =
        controllerName === "TailoringOrderController" && isGridContainerEl
          ? resolveTailoringGridCols(lowerElId, scope.SearchCondition?.status, scope.ShowPayment)
          : null;
      const packBarcodeCols =
        controllerName === "PackBarcodeController" && lowerElId === "gridcontainer"
          ? resolvePackBarcodeHistoryCols()
          : null;
      const splitBarcodeCols =
        controllerName === "SplitBarcodeController" && (lowerElId === "gridcontainer" || lowerElId === "sgridcontainer")
          ? resolveSplitBarcodeGridCols()
          : null;
      const stockAuditCols =
        controllerName === "StockAdjustmentController" && (lowerElId === "gridcontainer" || lowerElId === "igrid")
          ? resolveStockAuditGridCols()
          : null;
      const promoSearchCols =
        controllerName === "PromotionController" && lowerElId === "sourcegrid"
          ? resolvePromotionSearchGridCols()
          : null;
      const storeTxCols =
        controllerName === "StoreTransactionController" && isGridContainerEl
          ? resolveStoreTransactionGridCols(lowerElId, scope.StoreEntry?.type)
          : null;
      const analyticalCols =
        ANALYTICAL_CONTROLLER_NAMES.has(controllerName) && isGridContainerEl
          ? resolveAnalyticalGridCols(controllerName, lowerElId, scope)
          : null;
      const referencelistCols =
        controllerName === "ReferencelistController" && lowerElId === "gridcontainer"
          ? resolveReferencelistGridCols()
          : null;
      const schemaGrids = ctrlSchema.gridContainers || {};
      const matchedCols =
        (sreportCols && sreportCols.length > 0 ? sreportCols : null) ||
        (supplierPayCols && supplierPayCols.length > 0 ? supplierPayCols : null) ||
        (transportPayCols && transportPayCols.length > 0 ? transportPayCols : null) ||
        (customerPayCols && customerPayCols.length > 0 ? customerPayCols : null) ||
        (voucherCols && voucherCols.length > 0 ? voucherCols : null) ||
        (pettyCashCols && pettyCashCols.length > 0 ? pettyCashCols : null) ||
        (chequeBoxCols && chequeBoxCols.length > 0 ? chequeBoxCols : null) ||
        (dayBookCols && dayBookCols.length > 0 ? dayBookCols : null) ||
        (trailBalanceCols && trailBalanceCols.length > 0 ? trailBalanceCols : null) ||
        (openingBalCols && openingBalCols.length > 0 ? openingBalCols : null) ||
        (tailoringCols && tailoringCols.length > 0 ? tailoringCols : null) ||
        (packBarcodeCols && packBarcodeCols.length > 0 ? packBarcodeCols : null) ||
        (splitBarcodeCols && splitBarcodeCols.length > 0 ? splitBarcodeCols : null) ||
        (stockAuditCols && stockAuditCols.length > 0 ? stockAuditCols : null) ||
        (promoSearchCols && promoSearchCols.length > 0 ? promoSearchCols : null) ||
        (storeTxCols && storeTxCols.length > 0 ? storeTxCols : null) ||
        (analyticalCols && analyticalCols.length > 0 ? analyticalCols : null) ||
        (referencelistCols && referencelistCols.length > 0 ? referencelistCols : null) ||
        (elId && schemaGrids[elId]) ||
        (isGridContainerEl && (ctrlSchema.allGridCols || []).length > 0
          ? ctrlSchema.allGridCols
          : controllerName === "SalesOfferReturnController" && lowerElId === "gridcontainer"
            ? []
            : null);

      if (matchedCols && tag === "div" && el.children.length === 0) {
        const lowerId = elId.toLowerCase();
        if (
          (controllerName === "TailoringOrderController" && lowerId === "gridinboxcontainer" && !scope.InboxSearched) ||
          (controllerName === "TailoringOrderController" && lowerId === "paymentcontainer") ||
          (controllerName === "StoreTransactionController" && lowerId === "gridcontainer" && !scope.SearchGridActive) ||
          (controllerName === "StoreTransactionController" &&
            (lowerId === "gridsummarycontainer" || lowerId === "gridwalikincontainer") &&
            !scope.WalkinSummaryActive) ||
          (controllerName === "ChequeBoxController" && !scope.ChequeGridVisible) ||
          (controllerName === "CustomerPaymentController" &&
            lowerId === "pendingcontainer" &&
            !scope.PendingGridActive &&
            (!Array.isArray(scope.LoadPendinginvoice) || scope.LoadPendinginvoice.length === 0)) ||
          (lowerId === "gridcontainer" &&
            (controllerName === "LRPOGrnController" ||
              controllerName === "DirectEntryController" ||
              controllerName === "LRInvoiceItemsController" ||
              controllerName === "BarcodeController" ||
              controllerName === "ReceiveGoodsController" ||
              controllerName === "PurchaseReturnController")) ||
          (lowerId === "searchgridcontainer" &&
            (controllerName === "IssueLRController" || controllerName === "ReceiptLRController")) ||
          (lowerId === "searchgrid" && controllerName === "OutwardsController") ||
          ((lowerId === "lastbilltable" || lowerId === "additionalchargelist") &&
            controllerName === "SalesOfferController") ||
          (lowerId === "gridcontainer" &&
            controllerName === "SalesOfferController" &&
            Boolean(scope.IsSaleReturn) &&
            (scope.CurrentBill?.Billitems || scope.BillItems || []).length === 0)
        ) {
          return null;
        }
        const filteredCols =
          controllerName === "ProductController" && lowerId === "gridcontainer"
            ? [
              { kind: "AddReferenceColumn", field: "producttype", header: "Product Type", width: 105, format: "", ref: "ProductType" },
              { kind: "AddSimpleColumn", field: "code", header: "Code", width: 90, format: "" },
              { kind: "AddSimpleColumn", field: "name", header: "Name", width: 260, format: "" },
              { kind: "AddReferenceColumn", field: "salestaxid", header: "Sales Tax", width: 120, format: "", ref: "Sales" },
              { kind: "AddReferenceColumn", field: "purchasetaxid", header: "Purchase Tax", width: 130, format: "", ref: "Purchase" },
              { kind: "AddReferenceColumn", field: "sellingmode", header: "Selling Mode", width: 100, format: "", ref: "SellingMode" },
              { kind: "AddReferenceColumn", field: "pricingmode", header: "Pricing Mode", width: 105, format: "", ref: "PricingMode" },
              { kind: "AddReferenceColumn", field: "productgroup", header: "Group", width: 120, format: "", ref: "ProductGroups" },
              { kind: "AddReferenceColumn", field: "salescounterid", header: "Sales Counter", width: 140, format: "", ref: "SalesCounter" },
              { kind: "AddReferenceColumn", field: "discountmode", header: "Discount", width: 170, format: "", ref: "Discount" },
              { kind: "AddFormatedColumn", field: "discountvalue", header: "Discount Value", width: 105, format: "N2" },
              { kind: "AddButtonColumn", field: "action", header: "ACTION", width: 85, format: "" },
              { kind: "Column", field: "hsncode", header: "HSN Code", width: 95, format: "" },
            ]
            : controllerName === "LRInboxController"
              ? matchedCols.filter((c) => !["lrcompanyid", "entrylocationid"].includes(c.field.toLowerCase()))
              : controllerName === "CourierController"
                ? matchedCols.filter((c) =>
                  ["entryno", "type", "mode", "date", "receivingcompanyid", "companyid", "name", "podnumber", "action"].includes(
                    c.field.toLowerCase()
                  )
                )
                : controllerName === "InvoiceController" && lowerId.includes("invoicedetail")
                  ? matchedCols.filter((c) =>
                    ["productid", "buyingprice", "buyingqty", "purchasediscount", "sellingprice", "mrp", "amount"].includes(
                      c.field.toLowerCase()
                    )
                  )
                  : controllerName === "LRInvoiceItemsController" && lowerId === "gridlist"
                    ? [
                      { kind: "AddSimpleColumn", field: "sno", header: "S.No", width: 38, format: "" },
                      { kind: "AddSimpleColumn", field: "productname", header: "Product", width: 120, format: "" },
                      { kind: "AddReferenceColumn", field: "brandid", header: "Brand", width: 72, format: "" },
                      { kind: "AddReferenceColumn", field: "sizeid", header: "Size", width: 65, format: "" },
                      { kind: "AddReferenceColumn", field: "colourid", header: "Colour", width: 65, format: "" },
                      { kind: "AddSimpleColumn", field: "designid", header: "Design", width: 62, format: "" },
                      { kind: "AddSimpleColumn", field: "hsncode", header: "HSN", width: 58, format: "" },
                      { kind: "AddFormatedColumn", field: "buyingqty", header: "Qty", width: 46, format: "N2" },
                      { kind: "AddFormatedColumn", field: "basebuyingprice", header: "Cost", width: 56, format: "N2" },
                      { kind: "AddFormatedColumn", field: "marginpercentage", header: "Mgn%", width: 48, format: "N2" },
                      { kind: "AddFormatedColumn", field: "sellingprice", header: "Sale", width: 56, format: "N2" },
                      { kind: "AddFormatedColumn", field: "mrp", header: "MRP", width: 56, format: "N2" },
                      { kind: "AddFormatedColumn", field: "salediscountpercentage", header: "Dist%", width: 46, format: "N2" },
                      { kind: "AddFormatedColumn", field: "finalprice", header: "Final", width: 56, format: "N2" },
                      { kind: "AddFormatedColumn", field: "amount", header: "Amount", width: 68, format: "N2" },
                      { kind: "AddButtonColumn", field: "action", header: "Action", width: 64, format: "" },
                    ]
                    : controllerName === "DirectEntryController" && lowerId === "editablegrid"
                      ? [
                        { kind: "AddSimpleColumn", field: "sno", header: "S.No", width: 42, format: "" },
                        { kind: "AddSimpleColumn", field: "productname", header: "Product", width: 135, format: "" },
                        ...(Number(scope.Invoice?.ptype ?? 0) === 0 || Number(scope.Invoice?.ptype ?? 0) === 3
                          ? [{ kind: "AddReferenceColumn", field: "brandid", header: "Brand", width: 85, format: "" }]
                          : [{ kind: "AddSimpleColumn", field: "serialno", header: "UAN/GLN", width: 95, format: "" }]),
                        { kind: "AddReferenceColumn", field: "sizeid", header: "Size", width: 72, format: "" },
                        { kind: "AddReferenceColumn", field: "colourid", header: "Colour", width: 72, format: "" },
                        { kind: "AddSimpleColumn", field: "designid", header: "Design", width: 72, format: "" },
                        { kind: "AddFormatedColumn", field: "buyingqty", header: "Qty", width: 52, format: "N2" },
                        { kind: "AddFormatedColumn", field: "basebuyingprice", header: "Cost", width: 62, format: "N2" },
                        { kind: "AddFormatedColumn", field: "purchasediscount", header: "Discount", width: 62, format: "N2" },
                        { kind: "AddFormatedColumn", field: "marginpercentage", header: "Margin%", width: 58, format: "N2" },
                        { kind: "AddFormatedColumn", field: "sellingprice", header: "Price", width: 65, format: "N2" },
                        { kind: "AddFormatedColumn", field: "grossLineAmount", header: "Amount", width: 78, format: "N2" },
                        { kind: "AddButtonColumn", field: "action", header: "Action", width: 68, format: "" },
                      ]
                      : controllerName === "DirectEntryController" && lowerId === "gridcontainer"
                        ? [
                          { kind: "AddReferenceColumn", field: "suppliercompanyid", header: "Supplier", width: 140, format: "" },
                          { kind: "AddFormatedColumn", field: "entrydate", header: "Entry Date", width: 92, format: "dd-MM-yyyy" },
                          { kind: "AddSimpleColumn", field: "invoiceentryno", header: "Entry No", width: 100, format: "" },
                          { kind: "AddSimpleColumn", field: "invoiceno", header: "Invoice No", width: 110, format: "" },
                          { kind: "AddFormatedColumn", field: "invoicedate", header: "Invoice Date", width: 92, format: "dd-MM-yyyy" },
                          { kind: "AddFormatedColumn", field: "noofbundle", header: "Bundles", width: 65, format: "N0" },
                          { kind: "AddFormatedColumn", field: "baseamount", header: "Gross", width: 85, format: "N2" },
                          { kind: "AddFormatedColumn", field: "taxamount", header: "Tax", width: 80, format: "N2" },
                          { kind: "AddFormatedColumn", field: "totalamount", header: "Total", width: 90, format: "N2" },
                          { kind: "AddButtonColumn", field: "action", header: "ACTION", width: 95, format: "" },
                        ]
                        : controllerName === "LRPOGrnController" && lowerId === "gridlist"
                          ? [
                            { kind: "AddSimpleColumn", field: "sno", header: "S.No", width: 42, format: "" },
                            { kind: "AddSimpleColumn", field: "productname", header: "Product", width: 130, format: "" },
                            { kind: "AddReferenceColumn", field: "sizeid", header: "Size", width: 70, format: "" },
                            { kind: "AddReferenceColumn", field: "colourid", header: "Colour", width: 70, format: "" },
                            { kind: "AddFormatedColumn", field: "purchasetaxpercentage", header: "Tax %", width: 58, format: "N2" },
                            { kind: "AddFormatedColumn", field: "buyingqty", header: "Qty", width: 55, format: "N2" },
                            { kind: "AddFormatedColumn", field: "basebuyingprice", header: "Cost", width: 65, format: "N2" },
                            { kind: "AddFormatedColumn", field: "mrp", header: "MRP", width: 65, format: "N2" },
                            { kind: "AddFormatedColumn", field: "sellingprice", header: "Price", width: 65, format: "N2" },
                            { kind: "AddFormatedColumn", field: "amount", header: "Amount", width: 80, format: "N2" },
                            { kind: "AddButtonColumn", field: "action", header: "Action", width: 68, format: "" },
                          ]
                          : controllerName === "BarcodeController" && lowerId === "gridlist"
                            ? [
                              { kind: "AddSimpleColumn", field: "sno", header: "S.No", width: 42, format: "" },
                              { kind: "AddSimpleColumn", field: "productname", header: "Product Name", width: 155, format: "" },
                              { kind: "AddReferenceColumn", field: "sizeid", header: "Size", width: 52, format: "" },
                              { kind: "AddSimpleColumn", field: "designid", header: "Design", width: 92, format: "" },
                              { kind: "AddFormatedColumn", field: "buyingqty", header: "Qty", width: 44, format: "N0" },
                              { kind: "AddFormatedColumn", field: "basebuyingprice", header: "Cost", width: 66, format: "N2" },
                              { kind: "AddFormatedColumn", field: "marginpercentage", header: "Margin", width: 56, format: "N2" },
                              { kind: "AddFormatedColumn", field: "sellingprice", header: "Price", width: 66, format: "N2" },
                              { kind: "AddFormatedColumn", field: "salediscountpercentage", header: "Disc%", width: 52, format: "N2" },
                              { kind: "AddFormatedColumn", field: "salediscount", header: "Disc", width: 60, format: "N2" },
                              { kind: "AddFormatedColumn", field: "mrp", header: "MRP", width: 66, format: "N2" },
                              { kind: "AddFormatedColumn", field: "finalprice", header: "Final", width: 66, format: "N2" },
                              { kind: "AddFormatedColumn", field: "sellableqty", header: "Gnrd", width: 48, format: "N0" },
                              { kind: "AddSimpleColumn", field: "barcode", header: "Barcode", width: 108, format: "" },
                              { kind: "AddButtonColumn", field: "action", header: "ACTION", width: 62, format: "" },
                            ]
                            : controllerName === "IssueLRController" && lowerId === "gridcontainer"
                              ? [
                                { kind: "AddReferenceColumn", field: "supplierid", header: "Supplier Name", width: 126, format: "" },
                                { kind: "AddReferenceColumn", field: "fromlocationid", header: "From Location", width: 88, format: "" },
                                { kind: "AddSimpleColumn", field: "lrentryno", header: "Entry No", width: 64, format: "" },
                                { kind: "AddSimpleColumn", field: "lrno", header: "LR No", width: 54, format: "" },
                                { kind: "AddFormatedColumn", field: "lrdate", header: "LR Date", width: 64, format: "dd-MM-yyyy" },
                                { kind: "AddFormatedColumn", field: "noofbundels", header: "No of Bundle", width: 80, format: "N2" },
                                { kind: "AddFormatedColumn", field: "noofboxes", header: "No of Boxes", width: 76, format: "N2" },
                                { kind: "AddFormatedColumn", field: "noofpieces", header: "No of Pieces", width: 78, format: "N2" },
                                { kind: "AddFormatedColumn", field: "weight", header: "Weight", width: 54, format: "N2" },
                                { kind: "AddFormatedColumn", field: "totalamount", header: "Amount", width: 60, format: "N2" },
                                { kind: "AddButtonColumn", field: "action", header: "ACTION", width: 54, format: "" },
                              ]
                              : controllerName === "OutwardsController" && lowerId === "sourcegrid"
                                ? [
                                  { kind: "AddSimpleColumn", field: "barcode", header: "Barcode", width: 82, format: "" },
                                  { kind: "AddSimpleColumn", field: "printingname", header: "Name", width: 118, format: "" },
                                  { kind: "AddSimpleColumn", field: "sizename", header: "Size", width: 46, format: "" },
                                  { kind: "AddSimpleColumn", field: "suppliername", header: "Supplier", width: 102, format: "" },
                                  { kind: "AddSimpleColumn", field: "lrreference", header: "LR.Ref", width: 66, format: "" },
                                  { kind: "AddFormatedColumn", field: "buyingprice", header: "Cost", width: 58, format: "N0" },
                                  { kind: "AddFormatedColumn", field: "qty", header: "Qty", width: 54, format: "N0" },
                                ]
                                : controllerName === "OutwardsController" && lowerId === "destinationgrid"
                                  ? [
                                    { kind: "AddSimpleColumn", field: "barcode", header: "Barcode", width: 76, format: "" },
                                    { kind: "AddSimpleColumn", field: "printingname", header: "Name", width: 92, format: "" },
                                    { kind: "AddSimpleColumn", field: "sizename", header: "Size", width: 42, format: "" },
                                    { kind: "AddSimpleColumn", field: "suppliername", header: "Supplier", width: 88, format: "" },
                                    { kind: "AddSimpleColumn", field: "lrreference", header: "LR.Ref", width: 58, format: "" },
                                    { kind: "AddFormatedColumn", field: "buyingprice", header: "Cost", width: 54, format: "N0" },
                                    { kind: "AddFormatedColumn", field: "qty", header: "Qty", width: 42, format: "N0" },
                                    { kind: "Column", field: "iqty", header: "Accepted", width: 58, format: "" },
                                  ]
                                  : controllerName === "PurchaseReturnController" && lowerId === "gridcontaineritems"
                                    ? [
                                      { kind: "AddSimpleColumn", field: "sno", header: "S.No", width: 44, format: "" },
                                      { kind: "AddSimpleColumn", field: "displaycode", header: "Barcode", width: 92, format: "" },
                                      { kind: "AddSimpleColumn", field: "invoiceno", header: "Inv.No", width: 86, format: "" },
                                      { kind: "AddReferenceColumn", field: "productid", header: "Product", width: 195, format: "" },
                                      { kind: "AddSimpleColumn", field: "designid", header: "Design", width: 86, format: "" },
                                      { kind: "Column", field: "qty", header: "Qty", width: 66, format: "N2" },
                                      { kind: "Column", field: "rate", header: "Rate", width: 74, format: "N2" },
                                      { kind: "Column", field: "discountpercentage", header: "Discount %", width: 78, format: "N2" },
                                      { kind: "Column", field: "taxpercentage", header: "Tax %", width: 66, format: "N2" },
                                      { kind: "AddFormatedColumn", field: "tax", header: "Tax", width: 68, format: "N2" },
                                      { kind: "Column", field: "discount", header: "Discount", width: 76, format: "N2" },
                                      { kind: "AddFormatedColumn", field: "amount", header: "Amount", width: 92, format: "N2" },
                                    ]
                                    : controllerName === "SalesOfferReturnController" && lowerId === "gridcontainer"
                                      ? [
                                        { kind: "AddSimpleColumn", field: "entryno", header: "Entry No", width: 335, format: "" },
                                        { kind: "AddFormatedColumn", field: "returndate", header: "Date", width: 307, format: "dd-MM-yyyy" },
                                        { kind: "AddSimpleColumn", field: "particulars", header: "Name / Particulars", width: 502, format: "" },
                                        { kind: "AddFormatedColumn", field: "amount", header: "Amount", width: 307, format: "N2" },
                                        { kind: "AddSimpleColumn", field: "status", header: "Status", width: 280, format: "" },
                                      ]
                                      : (controllerName === "POSInvoiceController" || controllerName === "SalesOfferController") && lowerId === "gridcontainer"
                                        ? [
                                          { kind: "AddSimpleColumn", field: "sno", header: "S.No", width: 44, format: "" },
                                          { kind: "AddButtonColumn", field: "action", header: "Action", width: 68, format: "" },
                                          { kind: "AddSimpleColumn", field: "displaycode", header: "Barcode", width: 100, format: "" },
                                          { kind: "AddSimpleColumn", field: "printingname", header: "Product", width: 220, format: "" },
                                          { kind: "AddFormatedColumn", field: "etprice", header: "Price", width: 80, format: "N2" },
                                          { kind: "AddFormatedColumn", field: "taxpercentage", header: "Tax %", width: 62, format: "N2" },
                                          { kind: "AddFormatedColumn", field: "qty", header: "Qty", width: 62, format: "N2" },
                                          { kind: "AddFormatedColumn", field: "discount", header: "Discount", width: 76, format: "N2" },
                                          { kind: "AddFormatedColumn", field: "adddiscount", header: "Additional Discount", width: 118, format: "N2" },
                                          { kind: "AddFormatedColumn", field: "discountpercentage", header: "%", width: 56, format: "N2" },
                                          { kind: "AddFormatedColumn", field: "receivable", header: "Amount", width: 90, format: "N2" },
                                          { kind: "AddSimpleColumn", field: "salesmanname", header: "Salesman", width: 130, format: "" },
                                        ]
                                        : controllerName === "POSInvoiceController" && lowerId === "additionalchargelist"
                                          ? [
                                            { kind: "AddSimpleColumn", field: "Name", header: "Type", width: 72, format: "" },
                                            { kind: "AddFormatedColumn", field: "Charge", header: "Taxable", width: 52, format: "N2" },
                                            { kind: "AddFormatedColumn", field: "Tax", header: "Tax", width: 42, format: "N2" },
                                            { kind: "AddFormatedColumn", field: "Amount", header: "Amount", width: 54, format: "N2" },
                                            { kind: "AddButtonColumn", field: "Delete", header: "", width: 22, format: "" },
                                          ]
                                          : controllerName === "SalesInboxController" && lowerId === "gridcontainer"
                                            ? [
                                              { kind: "AddCustomColumn", field: "haseinvoice", header: "", width: 28, format: "" },
                                              { kind: "AddCustomColumn", field: "haseway", header: "", width: 28, format: "" },
                                              { kind: "AddReferenceColumn", field: "billlocationid", header: "Bill Location", width: 96, format: "" },
                                              { kind: "AddReferenceColumn", field: "status", header: "Status", width: 88, format: "" },
                                              { kind: "AddSimpleColumn", field: "customername", header: "Customer Name", width: 138, format: "" },
                                              { kind: "AddSimpleColumn", field: "billno", header: "Invoice No", width: 94, format: "" },
                                              { kind: "AddFormatedColumn", field: "billdate", header: "Invoice Date", width: 78, format: "dd-MM-yyyy" },
                                              { kind: "AddFormatedColumn", field: "billvalue", header: "Invoice Amout", width: 82, format: "N2" },
                                              { kind: "AddFormatedColumn", field: "billqty", header: "Invoice Qty", width: 78, format: "N2" },
                                              { kind: "AddSimpleColumn", field: "lrno", header: "LR No", width: 88, format: "" },
                                              { kind: "AddFormatedColumn", field: "lrdate", header: "LR Date", width: 76, format: "dd-MM-yyyy" },
                                              { kind: "AddReferenceColumn", field: "tolocationid", header: "Delivery City", width: 96, format: "" },
                                              { kind: "AddReferenceColumn", field: "transportid", header: "Transport", width: 124, format: "" },
                                              { kind: "AddFormatedColumn", field: "noofbundles", header: "No of Bundle", width: 76, format: "N2" },
                                              { kind: "AddFormatedColumn", field: "noofpieces", header: "No of Pieces", width: 76, format: "N2" },
                                              { kind: "AddReferenceColumn", field: "packedby", header: "Packed By", width: 92, format: "" },
                                              { kind: "AddFormatedColumn", field: "packedon", header: "Delivered", width: 78, format: "dd-MM-yyyy" },
                                              { kind: "AddSimpleColumn", field: "ewb", header: "Eway", width: 76, format: "" },
                                              { kind: "AddSimpleColumn", field: "ackno", header: "E-Ack", width: 76, format: "" },
                                              { kind: "AddButtonColumn", field: "Print", header: "", width: 32, format: "" },
                                              { kind: "AddButtonColumn", field: "Manage", header: "", width: 32, format: "" },
                                              { kind: "AddButtonColumn", field: "Delivery Slip", header: "", width: 32, format: "" },
                                              { kind: "AddButtonColumn", field: "Edit", header: "", width: 32, format: "" },
                                            ]
                                            : controllerName === "SalesInboxController" && lowerId === "gridbilllistcontainer"
                                              ? [
                                                { kind: "AddButtonColumn", field: "Remove", header: "", width: 34, format: "" },
                                                { kind: "AddSimpleColumn", field: "customername", header: "Customer Name", width: 140, format: "" },
                                                { kind: "AddReferenceColumn", field: "billshipto", header: "Ship To", width: 120, format: "" },
                                                { kind: "AddSimpleColumn", field: "billno", header: "Invoice No", width: 95, format: "" },
                                                { kind: "AddFormatedColumn", field: "noofbundles", header: "No of Bundle", width: 80, format: "N2" },
                                                { kind: "AddFormatedColumn", field: "scanned", header: "Scanned", width: 72, format: "N2" },
                                                { kind: "AddFormatedColumn", field: "billdate", header: "Invoice Date", width: 80, format: "dd-MM-yyyy" },
                                                { kind: "AddSimpleColumn", field: "lrno", header: "LR No", width: 90, format: "" },
                                                { kind: "AddFormatedColumn", field: "lrdate", header: "LR Date", width: 80, format: "dd-MM-yyyy" },
                                                { kind: "AddReferenceColumn", field: "tolocationid", header: "Delivery City", width: 96, format: "" },
                                                { kind: "AddReferenceColumn", field: "transportid", header: "Transport", width: 120, format: "" },
                                              ]
                                              : controllerName === "SalesInboxController" && lowerId === "gridbillhandedcontainer"
                                                ? [
                                                  { kind: "AddButtonColumn", field: "Edit", header: "", width: 34, format: "" },
                                                  { kind: "AddSimpleColumn", field: "transportname", header: "Transport", width: 95, format: "" },
                                                  { kind: "AddSimpleColumn", field: "handoverperson", header: "Handedover", width: 95, format: "" },
                                                  { kind: "AddFormatedColumn", field: "handoveron", header: "Handed On", width: 78, format: "dd-MM-yyyy" },
                                                ]
                                                : (controllerName === "SalesOfferController" || controllerName === "POSInvoiceController") && lowerId === "gridcontainer"
                                                  ? (() => {
                                                    const seenH = new Set<string>();
                                                    return matchedCols.filter((c) => {
                                                      const hKey = String(c.header || c.field || "").trim().toLowerCase();
                                                      if (seenH.has(hKey)) return false;
                                                      seenH.add(hKey);
                                                      return true;
                                                    });
                                                  })()
                                                  : matchedCols;
        const gridRows: any[] =
          isSReportCtrl
            ? resolveReportGridRows(pathname, elId || "gridContainer", scope)
            : controllerName === "SupplierPaymentController"
              ? resolveSupplierPaymentGridRows(lowerId, scope)
              : controllerName === "TransportPaymentController"
                ? resolveTransportPaymentGridRows(lowerId, scope)
                : controllerName === "CustomerPaymentController"
                  ? resolveCustomerPaymentGridRows(lowerId, scope)
                  : controllerName === "PettiCashManagementController"
                    ? resolvePettyCashGridRows(lowerId, scope)
                    : controllerName === "StoreTransactionController"
                      ? lowerId === "gridsummarycontainer"
                        ? scope.WalkinSummaryList || []
                        : lowerId === "gridwalikincontainer"
                          ? scope.WalkinHourlyList || []
                          : scope.SearchResult || []
                      : ANALYTICAL_CONTROLLER_NAMES.has(controllerName)
                        ? resolveAnalyticalGridRows(controllerName, lowerId, scope)
                        : (controllerName === "LRInvoiceItemsController" && lowerId === "gridlist") ||
                          (controllerName === "LRPOGrnController" && lowerId === "gridlist") ||
                          (controllerName === "BarcodeController" && lowerId === "gridlist") ||
                          (controllerName === "DirectEntryController" && lowerId === "editablegrid")
                          ? (scope.Invoice?.Lrinvoiceitems || []).map((li: any) => ({
                            ...li,
                            ...(li.Details || {}),
                            productname: li.productname || li.Details?.productname || "",
                            grossLineAmount:
                              li.grossLineAmount !== undefined
                                ? li.grossLineAmount
                                : round2(Number(li.amount || 0) + Number(li.purchasetotaldiscount || 0)),
                          }))
                          : controllerName === "IssueLRController" && lowerId === "gridcontainer"
                            ? scope.IssueLR?.lrissuelist || []
                            : controllerName === "SalesInboxController" && lowerId === "gridbilllistcontainer"
                              ? scope.HandOverList || []
                              : controllerName === "SalesInboxController" && lowerId === "gridbillhandedcontainer"
                                ? []
                                : controllerName === "OutwardsController" && lowerId === "sourcegrid"
                                  ? scope.SearchResults || []
                                  : controllerName === "OutwardsController" && lowerId === "destinationgrid"
                                    ? scope.OutWards?.items || []
                                    : controllerName === "PurchaseReturnController" && lowerId === "gridcontaineritems"
                                      ? scope.PurchaseReturn?.Lrinvoicereturnitems || []
                                      : lowerId.includes("additionalcharge")
                                        ? scope.CurrentBill?.additionalchargeslist || []
                                        : lowerId.includes("invoicedetail")
                                          ? scope.ProductList || []
                                          : lowerId.includes("tax")
                                            ? scope.TaxList || []
                                            : lowerId.includes("order")
                                              ? scope.OrderItems || scope.Items || []
                                              : lowerId.includes("lastbill")
                                                ? scope.lastBills || []
                                                : controllerName === "SalesOfferController" ||
                                                  controllerName === "POSInvoiceController" ||
                                                  controllerName === "NonTextileSaleController"
                                                  ? scope.CurrentBill?.Billitems || scope.BillItems || []
                                                  : scope.SearchResult || scope.List || [];
        const spFooterTotals =
          controllerName === "SupplierPaymentController"
            ? resolveSupplierPaymentFooterTotals(lowerId, gridRows)
            : controllerName === "TransportPaymentController"
              ? resolveTransportPaymentFooterTotals(lowerId, gridRows)
              : controllerName === "VoucherController"
                ? resolveVoucherFooterTotals(gridRows)
                : controllerName === "PettiCashManagementController"
                  ? resolvePettyCashFooterTotals(lowerId, gridRows)
                  : controllerName === "ChequeBoxController"
                    ? resolveChequeBoxFooterTotals(gridRows)
                    : controllerName === "DayBookController"
                      ? resolveDayBookFooterTotals(gridRows)
                      : controllerName === "TrailBalanceController"
                        ? resolveTrialBalanceFooterTotals(gridRows)
                        : controllerName === "OpningBalanceController"
                          ? { opening: "", closing: "" }
                          : undefined;
        const issueFooterTotals: Record<string, string | number> | undefined =
          spFooterTotals ||
          (controllerName === "IssueLRController" && lowerId === "gridcontainer"
            ? {
              noofbundels: Number(scope.IssueLR?.noofbundels || 0),
              noofboxes: Number(scope.IssueLR?.noofboxes || 0),
              noofpieces: Number(scope.IssueLR?.noofpieces || 0),
              weight: Number(scope.IssueLR?.weight || 0),
              totalamount: Number(scope.IssueLR?.frieghtcharges || 0),
            }
            : controllerName === "SalesInboxController" && lowerId === "gridcontainer"
              ? {
                billvalue: gridRows.reduce((s, r) => s + Number(r.billvalue || 0), 0),
                billqty: gridRows.reduce((s, r) => s + Number(r.billqty || 0), 0),
                noofbundles: String(Math.round(gridRows.reduce((s, r) => s + Number(r.noofbundles || 0), 0))),
                noofpieces: String(Math.round(gridRows.reduce((s, r) => s + Number(r.noofpieces || 0), 0))),
              }
              : undefined);
        const activeSelectedKeys =
          controllerName === "OutwardsController" && lowerId === "sourcegrid"
            ? outwardSourceKeys
            : controllerName === "OutwardsController" && lowerId === "destinationgrid"
              ? outwardDestKeys
              : ANALYTICAL_CONTROLLER_NAMES.has(controllerName) && selectedKeysByGrid[lowerId]
                ? selectedKeysByGrid[lowerId]
                : selectedRowKeys;
        return (
          <div key={keyPrefix} style={hidden ? { display: "none" } : undefined}>
            <InfyGridView
              id={elId || "gridContainer"}
              columns={filteredCols}
              rows={gridRows}
              loading={gridLoading}
              refDictionaries={scope}
              enableSelection={
                controllerName === "SupplierPaymentController"
                  ? lowerId !== "gridinvoicecontainer" && lowerId !== "gridplancontainer"
                  : controllerName === "TransportPaymentController"
                    ? false
                    : controllerName === "CustomerPaymentController"
                      ? false
                      : controllerName === "VoucherController"
                        ? false
                        : controllerName === "DayBookController"
                          ? false
                          : controllerName === "TrailBalanceController"
                            ? false
                            : !(
                              (controllerName === "POSInvoiceController" && (lowerId === "gridcontainer" || lowerId === "additionalchargelist")) ||
                              (controllerName === "SalesOfferController" && lowerId === "gridcontainer")
                            )
              }
              selectedRowKeys={activeSelectedKeys}
              footerTotals={issueFooterTotals}
              emptyText={
                controllerName === "SupplierPaymentController" ||
                  controllerName === "TransportPaymentController" ||
                  controllerName === "CustomerPaymentController" ||
                  controllerName === "VoucherController" ||
                  controllerName === "PettiCashManagementController" ||
                  controllerName === "ChequeBoxController" ||
                  controllerName === "DayBookController" ||
                  controllerName === "TrailBalanceController" ||
                  controllerName === "OpningBalanceController" ||
                  (controllerName === "IssueLRController" && lowerId === "gridcontainer") ||
                  (controllerName === "ReOrderController" && lowerId === "gridcontainer") ||
                  controllerName === "POSInvoiceController" ||
                  controllerName === "SalesInboxController" ||
                  controllerName === "ReferencelistController"
                  ? ""
                  : undefined
              }
              compactFooter={
                controllerName === "SupplierPaymentController" ||
                controllerName === "TransportPaymentController" ||
                controllerName === "CustomerPaymentController" ||
                controllerName === "VoucherController" ||
                controllerName === "PettiCashManagementController" ||
                controllerName === "ChequeBoxController" ||
                controllerName === "DayBookController" ||
                controllerName === "TrailBalanceController" ||
                controllerName === "OpningBalanceController" ||
                (controllerName === "IssueLRController" && lowerId === "gridcontainer") ||
                (controllerName === "ReOrderController" && lowerId === "gridcontainer") ||
                controllerName === "POSInvoiceController" ||
                controllerName === "SalesInboxController" ||
                controllerName === "ReferencelistController"
              }
              hideFilterRow={
                (controllerName === "POSInvoiceController" && lowerId === "additionalchargelist") ||
                (controllerName === "PettiCashManagementController" && lowerId === "gridcontainer") ||
                controllerName === "OpningBalanceController"
              }
              hideFilterPlaceholders={
                controllerName === "SupplierPaymentController" ||
                controllerName === "TransportPaymentController" ||
                controllerName === "CustomerPaymentController" ||
                controllerName === "VoucherController" ||
                controllerName === "PettiCashManagementController" ||
                controllerName === "ChequeBoxController" ||
                controllerName === "DayBookController" ||
                controllerName === "TrailBalanceController" ||
                (controllerName === "IssueLRController" && lowerId === "gridcontainer") ||
                (controllerName === "ReOrderController" && lowerId === "gridcontainer") ||
                controllerName === "POSInvoiceController" ||
                controllerName === "SalesInboxController"
              }
              hideFilterFields={
                controllerName === "SupplierPaymentController" && lowerId === "gridinvoicecontainer"
                  ? ["invoicedate", "settlementamount"]
                  : controllerName === "TransportPaymentController" && lowerId === "gridinvoicecontainer"
                    ? ["settlementamount", "discountamount", "lrdate", "receivedon"]
                    : controllerName === "CustomerPaymentController" && lowerId === "pendingcontainer"
                      ? ["billdate", "settlementamount", "discountamount"]
                      : (controllerName === "VoucherController" || controllerName === "DayBookController") && lowerId === "gridcontainer"
                        ? ["grouping"]
                        : controllerName === "TrailBalanceController" && lowerId === "gridcontainer"
                          ? ["grouping", "__filler"]
                          : controllerName === "IssueLRController" && lowerId === "gridcontainer"
                            ? ["lrdate"]
                            : controllerName === "SalesInboxController" && lowerId === "gridcontainer"
                              ? ["billdate", "lrdate", "packedon"]
                              : controllerName === "ReferencelistController" && lowerId === "gridcontainer"
                                ? ["isactive", "action"]
                                : undefined
              }
              allowFilterFields={
                controllerName === "SupplierPaymentController" && lowerId === "gridinvoicecontainer"
                  ? ["sno", "fullvalue", "warning"]
                  : (controllerName === "TransportPaymentController" && lowerId === "gridinvoicecontainer") ||
                    (controllerName === "CustomerPaymentController" && lowerId === "pendingcontainer")
                    ? ["sno", "fullvalue"]
                    : controllerName === "VoucherController" && lowerId === "gridcontainer"
                      ? ["sno", "delete", "edit", "print"]
                      : undefined
              }
              checkboxFields={
                ((controllerName === "SupplierPaymentController" || controllerName === "TransportPaymentController") &&
                  lowerId === "gridinvoicecontainer") ||
                  (controllerName === "CustomerPaymentController" && lowerId === "pendingcontainer")
                  ? ["fullvalue"]
                  : controllerName === "ReferencelistController" && lowerId === "gridcontainer"
                    ? ["isactive"]
                    : controllerName === "SplitBarcodeController"
                      ? ["printselected"]
                      : undefined
              }
              checkboxCheckedMap={
                controllerName === "SplitBarcodeController"
                  ? {
                      printselected: (() => {
                        const rows = Array.isArray(scope.SplitRows) ? scope.SplitRows : Array.isArray(scope.SearchResult) ? scope.SearchResult : [];
                        return rows.length > 0 && rows.every((r: any) => Boolean(r?.printselected));
                      })(),
                    }
                  : undefined
              }
              onCheckboxHeaderToggle={
                controllerName === "SplitBarcodeController"
                  ? (_field, checked) => {
                      setScope((prev) => {
                        const rows = (Array.isArray(prev.SplitRows) ? prev.SplitRows : prev.SearchResult || []).map(
                          (r: any) => ({ ...r, printselected: checked })
                        );
                        return { ...prev, SplitRows: rows, SearchResult: rows };
                      });
                    }
                  : controllerName === "CustomerPaymentController" && lowerId === "pendingcontainer"
                  ? (_field, checked) => {
                    setScope((prev) => {
                      const cp = prev.CustomerPayment || {};
                      const updated = (prev.LoadPendinginvoice || []).map((row: any) => {
                        const maxAmt = Math.max(0, round2(Number(row.receivable || 0) - Number(row.paid || 0) - (Number(row.discountamount || 0) || 0)));
                        return { ...row, fullvalue: checked, settlementamount: checked ? maxAmt : 0 };
                      });
                      const totals = computeCustomerCollectionTotals(updated, Boolean(cp.hastds), Boolean(cp.tdsexclusive), cp.tdspercentage);
                      return { ...prev, LoadPendinginvoice: updated, ...totals };
                    });
                  }
                  : controllerName === "SupplierPaymentController" && lowerId === "gridinvoicecontainer"
                    ? (_field, checked) => {
                      setScope((prev) => {
                        const updated = (prev.LoadPendinginvoice || []).map((row: any) => ({
                          ...row,
                          fullvalue: checked,
                          settlementamount: checked
                            ? round2(Number(row.totalamount || 0) - Number(row.tdsamount || 0) - Number(row.paidamount || 0) - Number(row.agentcommissionvalue || 0))
                            : 0,
                        }));
                        const totals = computePendingTotals(updated);
                        return {
                          ...prev,
                          LoadPendinginvoice: updated,
                          ...totals,
                          SupplierPayment: { ...(prev.SupplierPayment || {}), adjustableamount: totals.adjustableamount },
                        };
                      });
                    }
                    : controllerName === "TransportPaymentController" && lowerId === "gridinvoicecontainer"
                      ? (_field, checked) => {
                        setScope((prev) => {
                          const updated = (prev.LoadPendinginvoice || []).map((row: any) => ({
                            ...row,
                            fullvalue: checked,
                            settlementamount: checked ? Math.max(0, round2(Number(row.totalamount || 0) - Number(row.paidamount || 0))) : 0,
                          }));
                          const totals = computeTransportPendingTotals(updated, prev.TransportPayment?.hastds ? prev.TransportPayment?.tdspercentage : 0);
                          return {
                            ...prev,
                            LoadPendinginvoice: updated,
                            ...totals,
                            TransportPayment: { ...(prev.TransportPayment || {}), adjustableamount: totals.adjustableamount },
                          };
                        });
                      }
                      : undefined
              }
              onCheckboxCellToggle={
                controllerName === "SplitBarcodeController"
                  ? (rowIdx, _field, checked) => {
                      setScope((prev) => {
                        const rows = [...(Array.isArray(prev.SplitRows) ? prev.SplitRows : prev.SearchResult || [])];
                        if (rows[rowIdx]) {
                          rows[rowIdx] = { ...rows[rowIdx], printselected: checked };
                        }
                        return { ...prev, SplitRows: rows, SearchResult: rows };
                      });
                    }
                  : controllerName === "CustomerPaymentController" && lowerId === "pendingcontainer"
                  ? (rowIdx, _field, checked) => {
                    setScope((prev) => {
                      const cp = prev.CustomerPayment || {};
                      const updated = [...(prev.LoadPendinginvoice || [])];
                      const row = updated[rowIdx];
                      if (!row) return prev;
                      const maxAmt = Math.max(0, round2(Number(row.receivable || 0) - Number(row.paid || 0) - (Number(row.discountamount || 0) || 0)));
                      updated[rowIdx] = { ...row, fullvalue: checked, settlementamount: checked ? maxAmt : 0 };
                      const totals = computeCustomerCollectionTotals(updated, Boolean(cp.hastds), Boolean(cp.tdsexclusive), cp.tdspercentage);
                      return { ...prev, LoadPendinginvoice: updated, ...totals };
                    });
                  }
                  : controllerName === "SupplierPaymentController" && lowerId === "gridinvoicecontainer"
                    ? (rowIdx, _field, checked) => {
                      setScope((prev) => {
                        const updated = [...(prev.LoadPendinginvoice || [])];
                        const row = updated[rowIdx];
                        if (!row) return prev;
                        const maxAmt = round2(Number(row.totalamount || 0) - Number(row.tdsamount || 0) - Number(row.paidamount || 0) - Number(row.agentcommissionvalue || 0));
                        updated[rowIdx] = { ...row, fullvalue: checked, settlementamount: checked ? maxAmt : 0 };
                        const totals = computePendingTotals(updated);
                        const nextAgent = checked && Number(row.agentid || 0) > 0 ? Number(row.agentid) : prev.SupplierPayment?.agentid || "";
                        return {
                          ...prev,
                          LoadPendinginvoice: updated,
                          ...totals,
                          SupplierPayment: {
                            ...(prev.SupplierPayment || {}),
                            agentid: Number(prev.SupplierPayment?.id || 0) === 0 ? nextAgent : prev.SupplierPayment?.agentid,
                            adjustableamount: totals.adjustableamount,
                          },
                        };
                      });
                    }
                    : controllerName === "TransportPaymentController" && lowerId === "gridinvoicecontainer"
                      ? (rowIdx, _field, checked) => {
                        setScope((prev) => {
                          const updated = [...(prev.LoadPendinginvoice || [])];
                          const row = updated[rowIdx];
                          if (!row) return prev;
                          const maxAmt = Math.max(0, round2(Number(row.totalamount || 0) - Number(row.paidamount || 0)));
                          updated[rowIdx] = { ...row, fullvalue: checked, settlementamount: checked ? maxAmt : 0 };
                          const totals = computeTransportPendingTotals(updated, prev.TransportPayment?.hastds ? prev.TransportPayment?.tdspercentage : 0);
                          return {
                            ...prev,
                            LoadPendinginvoice: updated,
                            ...totals,
                            TransportPayment: { ...(prev.TransportPayment || {}), adjustableamount: totals.adjustableamount },
                          };
                        });
                      }
                      : controllerName === "ReferencelistController" && lowerId === "gridcontainer"
                        ? (rowIdx, _field, checked) => {
                          const row = (scopeRef.current.SearchResult || [])[rowIdx];
                          if (!row || Number(row.id || 0) <= 0) return;
                          setScope((prev) => {
                            const updated = [...(prev.SearchResult || [])];
                            if (updated[rowIdx]) {
                              updated[rowIdx] = { ...updated[rowIdx], isactive: Boolean(checked), active: Boolean(checked) };
                            }
                            const next = { ...prev, SearchResult: updated, List: updated, ResultList: updated };
                            scopeRef.current = next;
                            return next;
                          });
                          apiClient
                            .quantoService("ReferencelistService", "Save", {
                              Item: {
                                id: Number(row.id),
                                type: row.type || scopeRef.current.domaintype || "",
                                code: row.code || "",
                                name: row.name || "",
                                sortingindex: Number(row.sortingindex || 0),
                                isactive: Boolean(checked),
                              },
                            })
                            .then(() => {
                              refCache.delete(String(row.type || scopeRef.current.domaintype || "").toUpperCase());
                              notify(`Attribute '${row.name}' ${checked ? "activated" : "deactivated"}.`, "success");
                              void fetchReferencelistRows(scopeRef.current, setScope, setGridLoading, notify);
                            })
                            .catch((err: any) => {
                              setScope((prev) => {
                                const reverted = [...(prev.SearchResult || [])];
                                if (reverted[rowIdx]) {
                                  reverted[rowIdx] = { ...reverted[rowIdx], isactive: !Boolean(checked), active: !Boolean(checked) };
                                }
                                return { ...prev, SearchResult: reverted, List: reverted, ResultList: reverted };
                              });
                              notify(err?.message || "Failed to update active status.", "error");
                            });
                        }
                        : undefined
              }
              editableFields={
                controllerName === "CustomerPaymentController" && lowerId === "pendingcontainer"
                  ? ["settlementamount", "discountamount"]
                  : controllerName === "SupplierPaymentController" && lowerId === "gridinvoicecontainer"
                    ? ["settlementamount"]
                    : controllerName === "TransportPaymentController" && lowerId === "gridinvoicecontainer"
                      ? ["settlementamount", "discountamount"]
                      : controllerName === "SupplierPaymentController" && lowerId === "gridsupplierpaymentinvoices"
                        ? ["discountamountpercent", "discountamount"]
                        : controllerName === "PurchaseReturnController" && lowerId === "gridcontaineritems"
                          ? ["designid", "qty", "rate", "discountpercentage", "taxpercentage", "discount"]
                          : controllerName === "AddOnsController" && lowerId === "gridproducts"
                            ? ["margin", "mstock"]
                            : controllerName === "ReOrderController" && lowerId === "configcontainer"
                              ? ["minro", "maxro"]
                              : controllerName === "PurchaseBudgetController" && lowerId === "gridcontainer"
                                ? ["budget"]
                                : controllerName === "PurchaseBudgetController" && lowerId === "prdcontainer"
                                  ? ["value", "percentage"]
                                  : controllerName === "StockAdjustmentController"
                                    ? ["addless"]
                                    : controllerName === "SplitBarcodeController"
                                      ? ["margin", "mrp"]
                                      : ["iqty"]
              }
              editOnlySelectedRows={controllerName === "StockAdjustmentController"}
              onCellEdit={
                controllerName === "SplitBarcodeController"
                  ? (rowIdx, field, val) => {
                      setScope((prev) => {
                        const rows = [...(Array.isArray(prev.SplitRows) ? prev.SplitRows : prev.SearchResult || [])];
                        const target = rows[rowIdx];
                        if (!target) return prev;
                        if (field.toLowerCase() === "margin") {
                          const raw = String(val ?? "").trim();
                          const origMrp = Number(target.orig_mrp ?? target.mrp ?? target.sellingprice ?? target.price ?? 0);
                          const pct = raw === "" || raw === "-" ? 0 : Number(raw);
                          const safePct = Number.isFinite(pct) ? pct : 0;
                          const changedMrp = Math.round(origMrp * (1 + safePct / 100) * 100) / 100;
                          rows[rowIdx] = {
                            ...target,
                            orig_mrp: origMrp,
                            margin: raw === "" || raw === "-" ? raw : safePct,
                            mrp: changedMrp,
                          };
                        } else if (field.toLowerCase() === "mrp") {
                          const raw = String(val ?? "").trim();
                          const origMrp = Number(target.orig_mrp ?? target.mrp ?? target.sellingprice ?? target.price ?? 0);
                          const parsed = raw === "" ? "" : Number(raw);
                          rows[rowIdx] = {
                            ...target,
                            orig_mrp: origMrp,
                            mrp: raw === "" ? "" : Number.isFinite(parsed) ? parsed : target.mrp,
                          };
                        } else {
                          rows[rowIdx] = { ...target, [field]: val };
                        }
                        return { ...prev, SplitRows: rows, SearchResult: rows };
                      });
                    }
                  : controllerName === "StockAdjustmentController"
                  ? (rowIdx, field, val) => {
                    setScope((prev) => {
                      const rows = Array.isArray(prev.SearchResult) ? [...prev.SearchResult] : [];
                      const target = rows[rowIdx];
                      if (!target) return prev;
                      if (field.toLowerCase() === "addless") {
                        const rawStr = String(val ?? "").trim();
                        const origQty = Number(target.orig_qty ?? target.qty ?? 0);
                        const numVal = rawStr === "" || rawStr === "-" ? 0 : Number(rawStr);
                        const safeAdj = Number.isFinite(numVal) ? numVal : 0;
                        const nextStock = Math.round((origQty + safeAdj) * 10000) / 10000;
                        rows[rowIdx] = {
                          ...target,
                          addless: rawStr === "" || rawStr === "-" ? rawStr : safeAdj,
                          stock: nextStock,
                        };
                      } else {
                        rows[rowIdx] = { ...target, [field]: val };
                      }
                      return { ...prev, SearchResult: rows, StockResult: rows };
                    });
                  }
                  : controllerName === "CustomerPaymentController" && lowerId === "pendingcontainer"
                    ? (rowIdx, field, val) => {
                      setScope((prev) => {
                        const cp = prev.CustomerPayment || {};
                        const updated = [...(prev.LoadPendinginvoice || [])];
                        const row = updated[rowIdx];
                        if (!row) return prev;
                        const bal = Math.max(0, round2(Number(row.receivable || 0) - Number(row.paid || 0)));
                        const nextRow = { ...row, [field]: val === "" ? "" : Math.max(0, Number(val) || 0) };
                        const dNum = Number(nextRow.discountamount || 0) || 0;
                        let sNum = Number(nextRow.settlementamount || 0) || 0;
                        if (sNum > bal - dNum) sNum = Math.max(0, round2(bal - dNum));
                        nextRow.settlementamount = val === "" && field === "settlementamount" ? "" : sNum;
                        nextRow.fullvalue = sNum > 0;
                        updated[rowIdx] = nextRow;
                        const totals = computeCustomerCollectionTotals(updated, Boolean(cp.hastds), Boolean(cp.tdsexclusive), cp.tdspercentage);
                        return { ...prev, LoadPendinginvoice: updated, ...totals };
                      });
                    }
                    : controllerName === "TransportPaymentController" && lowerId === "gridinvoicecontainer"
                      ? (rowIdx, field, val) => {
                        setScope((prev) => {
                          const updated = [...(prev.LoadPendinginvoice || [])];
                          const row = updated[rowIdx];
                          if (!row) return prev;
                          const maxAmt = Math.max(0, round2(Number(row.totalamount || 0) - Number(row.paidamount || 0)));
                          const nextRow = { ...row, [field]: val === "" ? "" : Math.max(0, Number(val) || 0) };
                          const sNum = Number(nextRow.settlementamount || 0) || 0;
                          const dNum = Number(nextRow.discountamount || 0) || 0;
                          if (sNum + dNum > maxAmt) {
                            nextRow.settlementamount = Math.max(0, round2(maxAmt - dNum));
                          }
                          nextRow.fullvalue = Number(nextRow.settlementamount || 0) > 0;
                          updated[rowIdx] = nextRow;
                          const totals = computeTransportPendingTotals(updated, prev.TransportPayment?.hastds ? prev.TransportPayment?.tdspercentage : 0);
                          return {
                            ...prev,
                            LoadPendinginvoice: updated,
                            ...totals,
                            TransportPayment: { ...(prev.TransportPayment || {}), adjustableamount: totals.adjustableamount },
                          };
                        });
                      }
                      : controllerName === "SupplierPaymentController" && lowerId === "gridinvoicecontainer"
                        ? (rowIdx, _field, val) => {
                          setScope((prev) => {
                            const updated = [...(prev.LoadPendinginvoice || [])];
                            const row = updated[rowIdx];
                            if (!row) return prev;
                            const maxAmt = round2(Number(row.totalamount || 0) - Number(row.tdsamount || 0) - Number(row.paidamount || 0) - Number(row.agentcommissionvalue || 0));
                            let numVal = val === "" ? 0 : Math.max(0, Number(val) || 0);
                            if (numVal > maxAmt) numVal = maxAmt;
                            updated[rowIdx] = { ...row, settlementamount: val === "" ? "" : numVal, fullvalue: numVal > 0 };
                            const totals = computePendingTotals(updated);
                            return {
                              ...prev,
                              LoadPendinginvoice: updated,
                              ...totals,
                              SupplierPayment: { ...(prev.SupplierPayment || {}), adjustableamount: totals.adjustableamount },
                            };
                          });
                        }
                        : controllerName === "SupplierPaymentController" && lowerId === "gridsupplierpaymentinvoices"
                          ? (rowIdx, field, val) => {
                            setScope((prev) => {
                              const sp = prev.SupplierPayment || {};
                              const list = [...(sp.Supplierpaymentinvoice || [])];
                              const row = list[rowIdx];
                              if (!row) return prev;
                              const amt = Number(row.paidamount || 0);
                              if (field.toLowerCase() === "discountamountpercent") {
                                const pct = parseFloat(val) || 0;
                                list[rowIdx] = {
                                  ...row,
                                  discountamountpercent: val === "" ? "" : pct,
                                  discountamount: pct === 0 ? 0 : Math.round((amt * pct) / 100),
                                };
                              } else {
                                const dAmt = parseFloat(val) || 0;
                                list[rowIdx] = {
                                  ...row,
                                  discountamount: val === "" ? "" : dAmt,
                                  discountamountpercent: amt > 0 ? round2((dAmt / amt) * 100) : 0,
                                };
                              }
                              const totals = computePaymentFormTotals(list, sp.tdspercentage);
                              return { ...prev, SupplierPayment: { ...sp, Supplierpaymentinvoice: list }, ...totals };
                            });
                          }
                          : controllerName === "AddOnsController" && lowerId === "gridproducts"
                            ? (rowIdx, field, val) => {
                              setScope((prev) => {
                                const list = Array.isArray(prev.margintargetdata) ? [...prev.margintargetdata] : [];
                                if (!list[rowIdx]) return prev;
                                list[rowIdx] = { ...list[rowIdx], [field]: val };
                                return { ...prev, margintargetdata: list };
                              });
                            }
                            : controllerName === "OutwardsController" && lowerId === "destinationgrid" && scope.OutWards?.cansave
                              ? (rowIdx, field, val) => {
                                setScope((prev) => {
                                  const list = Array.isArray(prev.OutWards?.items) ? [...prev.OutWards.items] : [];
                                  if (!list[rowIdx]) return prev;
                                  list[rowIdx] = { ...list[rowIdx], [field]: val === "" ? "" : Number(val) };
                                  return { ...prev, OutWards: { ...(prev.OutWards || {}), items: list } };
                                });
                              }
                              : controllerName === "PurchaseReturnController" && lowerId === "gridcontaineritems"
                                ? (rowIdx, field, val) => {
                                  setScope((prev) => {
                                    const curPr = prev.PurchaseReturn || {};
                                    const list = Array.isArray(curPr.Lrinvoicereturnitems) ? [...curPr.Lrinvoicereturnitems] : [];
                                    if (!list[rowIdx]) return prev;
                                    const parsedVal = field === "designid" ? String(val) : val === "" ? "" : Number(val);
                                    list[rowIdx] = { ...list[rowIdx], [field]: parsedVal };
                                    const nextPr = recomputePurchaseReturnState(
                                      list,
                                      curPr,
                                      prev.PurchaseTax || [],
                                      field === "discount" ? rowIdx : -1
                                    );
                                    return { ...prev, PurchaseReturn: nextPr };
                                  });
                                }
                                : controllerName === "ReOrderController" && lowerId === "configcontainer"
                                  ? (rowIdx, field, val) => {
                                    setScope((prev) => {
                                      const rules = [...(prev.ReOrder?.rules || [])];
                                      const activeList = rules.filter((r: any) => !r.isdeleted);
                                      const target = activeList[rowIdx];
                                      if (!target) return prev;
                                      const realIdx = rules.indexOf(target);
                                      if (realIdx >= 0) rules[realIdx] = { ...target, [field]: Number(val) || 0 };
                                      return { ...prev, ReOrder: { ...(prev.ReOrder || {}), rules } };
                                    });
                                  }
                                  : controllerName === "PurchaseBudgetController" && lowerId === "gridcontainer"
                                    ? (rowIdx, field, val) => {
                                      setScope((prev) => {
                                        const list = [...(prev.TotalEmployees || [])];
                                        if (!list[rowIdx]) return prev;
                                        list[rowIdx] = { ...list[rowIdx], [field]: Number(val) || 0, modified: true };
                                        return {
                                          ...prev,
                                          TotalEmployees: list,
                                          ModifiedCount: list.filter((e: any) => e.modified).length,
                                        };
                                      });
                                    }
                                    : controllerName === "PurchaseBudgetController" && lowerId === "prdcontainer"
                                      ? (rowIdx, field, val) => {
                                        setScope((prev) => {
                                          const emp = prev.CurrentEmployee;
                                          if (!emp) return prev;
                                          const bList = [...(emp.budgets || [])];
                                          if (!bList[rowIdx]) return prev;
                                          const num = Number(val) || 0;
                                          const bTotal = Number(emp.budget || 0);
                                          if (field === "value") {
                                            bList[rowIdx] = { ...bList[rowIdx], value: num, percentage: bTotal > 0 ? Number(((num / bTotal) * 100).toFixed(2)) : bList[rowIdx].percentage };
                                          } else {
                                            bList[rowIdx] = { ...bList[rowIdx], percentage: num, value: bTotal > 0 ? Math.round((bTotal * num) / 100) : bList[rowIdx].value };
                                          }
                                          const alloted = bList.reduce((s: number, b: any) => s + (Number(b.value) || 0), 0);
                                          const nextEmp = { ...emp, budgets: bList, alloted, modified: true };
                                          const nextAll = (prev.TotalEmployees || []).map((e: any) => (e.employeeid === nextEmp.employeeid ? nextEmp : e));
                                          return {
                                            ...prev,
                                            CurrentEmployee: nextEmp,
                                            TotalEmployees: nextAll,
                                            ModifiedCount: nextAll.filter((e: any) => e.modified).length,
                                          };
                                        });
                                      }
                                      : undefined
              }
              onSelectionChange={(keys, selected) => {
                if (controllerName === "SupplierPaymentController" && lowerId === "gridsummarycontainer") {
                  setSelectedRowKeys(keys);
                  setSelectedGridRows(selected);
                  const pickedGroups = new Set(selected.map((s) => String(s.groupid)));
                  const grpField = selected[0]?.groupfield || "suppliercompanyid";
                  setScope((prev) => {
                    const updated = (prev.LoadPendinginvoice || []).map((inv: any) => {
                      const match = pickedGroups.has(String(inv[grpField] ?? 0));
                      const maxAmt = round2(Number(inv.totalamount || 0) - Number(inv.paidamount || 0));
                      return { ...inv, fullvalue: match, settlementamount: match ? maxAmt : 0 };
                    });
                    const totals = computePendingTotals(updated);
                    return {
                      ...prev,
                      LoadPendinginvoice: updated,
                      ...totals,
                      SupplierPayment: { ...(prev.SupplierPayment || {}), adjustableamount: totals.adjustableamount },
                    };
                  });
                  return;
                }
                if (controllerName === "SupplierPaymentController" && lowerId === "gridsupplierpaymentinvoices") {
                  setSelectedRowKeys(keys);
                  setSelectedGridRows(selected);
                  setScope((prev) => ({ ...prev, PaymentSelectedCount: selected.length }));
                  return;
                }
                if (controllerName === "OutwardsController" && lowerId === "sourcegrid") {
                  setOutwardSourceKeys(keys);
                  setOutwardSourceRows(selected);
                  return;
                }
                if (controllerName === "OutwardsController" && lowerId === "destinationgrid") {
                  setOutwardDestKeys(keys);
                  setOutwardDestRows(selected);
                  return;
                }
                setSelectedRowKeys(keys);
                setSelectedGridRows(selected);
                setSelectedKeysByGrid((prev) => ({ ...prev, [lowerId]: keys }));
                setSelectedRowsByGrid((prev) => ({ ...prev, [lowerId]: selected }));
                setScope((prev) => {
                  const base: Record<string, any> = { ...prev, selectedcount: selected.length };
                  if (controllerName === "BarcodeController" && lowerId === "gridlist") {
                    base.SelectedRowCount = selected.length;
                    base.hasselected = selected.length > 0;
                    base.currentitem = selected.length > 0 ? selected[0] : null;
                  }
                  if (controllerName === "SalesInboxController" && lowerId === "gridcontainer") {
                    base.SelectedCount = selected.length;
                    base.ApproveItem = selected.length === 1 && Number(selected[0]?.status) === 1 ? selected[0] : null;
                  }
                  return base;
                });
              }}
              onRowEdit={(row) => {
                if (controllerName === "OpningBalanceController") {
                  invokeAction("ManageOrderList(item)", { item: row });
                  return;
                }
                if (controllerName === "SupplierPaymentController" && lowerId === "gridplancontainer") {
                  setScope((prev) => ({
                    ...prev,
                    SupplierPayment: {
                      ...(prev.SupplierPayment || {}),
                      suppliercompanyid: row.suppliercompanyid || row.supplierid || "",
                      supplierid: row.supplierid || row.suppliercompanyid || 0,
                      companyid: row.companyid || "",
                      locationid: row.locationid || "",
                      ageranges: "",
                      cityid: "",
                      sectionid: "",
                    },
                    HideSupplier: true,
                    ShowCreteria: true,
                  }));
                  invokeAction("SearchItems()");
                  return;
                }
                if (controllerName === "SupplierPaymentController" && lowerId === "gridcontainer") {
                  invokeAction("ManagePaymentItem('Edit', row)", { row });
                  return;
                }
                if (controllerName === "TransportPaymentController" && lowerId === "gridcontainer") {
                  invokeAction("ManagePaymentItem('Edit', row)", { row });
                  return;
                }
                if (controllerName === "CustomerPaymentController" && lowerId === "gridcontainer") {
                  invokeAction("ManageSearchItem('Edit', row)", { row });
                  return;
                }
                if (controllerName === "PettiCashManagementController" && lowerId === "gridcontainer") {
                  setScope((prev) => {
                    const nextItems = [...(prev.Voucher?.voucheritems || [])];
                    const rmIdx = Number(row._rowIdx ?? -1);
                    if (rmIdx >= 0) nextItems.splice(rmIdx, 1);
                    const sc = prev.SearchCondition || {};
                    const totals = computePettyCashTotalsFromItems(Number(sc.opening || 0), 0, 0, 0, 0, nextItems);
                    return {
                      ...prev,
                      Voucher: { ...(prev.Voucher || {}), voucheritems: nextItems },
                      vouchertransaction: {
                        id: row.id || 0,
                        ledgerid: row.ledgerid || "",
                        narration: row.attributes?.narration || row.narration || "",
                        debit: row.iscredit ? 0 : row.amount || 0,
                        credit: row.iscredit ? row.amount || 0 : 0,
                      },
                      SearchCondition: { ...sc, ...totals },
                    };
                  });
                  return;
                }
                if (controllerName === "LRInboxController") {
                  const rowLrId = Number(row.lrid || row.referenceid || row.source_record_id || 0);
                  const srcSvcLower = String(row.source_service || "").toLowerCase();
                  if ((Number(row.typeid) === 1 || srcSvcLower === "lrentryservice") && rowLrId > 0) {
                    selectTransportWorkflowState({ lr_id: rowLrId }).then((wfSel) => {
                      if (wfSel) setWorkflowState(wfSel);
                      navigate(`/LREntry?id=${rowLrId}`);
                    });
                    return;
                  }
                  setScope((prev) => ({
                    ...prev,
                    InboxFormError: "",
                    InboxEntry: {
                      ...row,
                      addedon: toInputDate(row.addedon),
                      lrdate: toInputDate(row.lrdate),
                      receiveddate: toInputDate(row.receiveddate),
                      invoicedate: toInputDate(row.invoicedate),
                    },
                  }));
                  setActiveDialogId("InboxEntryModal");
                  return;
                }
                if (controllerName === "SalesInboxController") {
                  setScope((prev) => ({
                    ...prev,
                    entity: {
                      ...row,
                      lrdate: toInputDate(row.lrdate) || new Date().toISOString().slice(0, 10),
                      packedon: toInputDate(row.packedon) || new Date().toISOString().slice(0, 10),
                    },
                    Parent: { Transports: prev.Transports || [], City: prev.City || [], Employees: prev.Employees || [] },
                  }));
                  if (ngTemplates["ManageLR"]) setActiveDialogId("ManageLR");
                  return;
                }
                if (controllerName === "DirectEntryController" && lowerId === "gridcontainer") {
                  invokeAction("ManageSearchItem('EditInvoice', row)", { row });
                  return;
                }
                if (controllerName === "LRInvoiceItemsController" && lowerId === "gridcontainer") {
                  invokeAction("ManageSearchItem('EditInvoice', row)", { row });
                  return;
                }
                if (controllerName === "LRPOGrnController" && lowerId === "gridcontainer") {
                  invokeAction("ManageSearchItem('EditInvoice', row)", { row });
                  return;
                }
                if (controllerName === "BarcodeController" && lowerId === "gridcontainer") {
                  invokeAction("ManageSearchItem('EditInvoice', row)", { row });
                  return;
                }
                if (controllerName === "IssueLRController" && lowerId === "gridcontainer") {
                  notify(`LR ${row.lrno || row.lrentryno || ""} — ${row.noofbundels || 0} bundles, ₹${row.totalamount || 0}`, "info");
                  return;
                }
                if (controllerName === "IssueLRController" && lowerId === "searchgridcontainer") {
                  invokeAction("ManageSearchItem('Edit', row)", { row });
                  return;
                }
                if (controllerName === "PurchaseReturnController" && lowerId === "gridcontainer") {
                  const nextPr = recomputePurchaseReturnState(
                    Array.isArray(row.Lrinvoicereturnitems) ? row.Lrinvoicereturnitems : [],
                    {
                      ...row,
                      returndate: toInputDate(row.returndate),
                      lrdate: toInputDate(row.lrdate),
                      cansave: true,
                    },
                    scopeRef.current.PurchaseTax || []
                  );
                  setScope((prev) => ({
                    ...prev,
                    PurchaseReturn: nextPr,
                    ShowSearch: false,
                    ShowNew: true,
                    Navigation: buildNavObject("EDIT", (nm) =>
                      setScope((p2) => ({ ...p2, ShowSearch: nm === "SEARCH", ShowNew: nm === "EDIT" }))
                    ),
                  }));
                  notify(`Loaded Purchase Return ${row.returnno || ""}`, "info");
                  return;
                }
                if (controllerName === "BarcodeController" && lowerId === "gridlist") {
                  setScope((prev) => ({
                    ...prev,
                    currentitem: row,
                    hasselected: true,
                    SelectedRowCount: 1,
                  }));
                  if (!row.barcode) {
                    invokeAction("GenerateBarcode(row)", { row });
                  } else {
                    notify(`Selected barcode item ${row.productname || row.sno} (${row.barcode})`, "info");
                  }
                  return;
                }
                if (controllerName === "PurchaseBudgetController" && lowerId === "gridcontainer") {
                  setScope((prev) => ({ ...prev, CurrentEmployee: row }));
                  return;
                }
                if (controllerName === "StoreTransactionController" && lowerId === "gridcontainer") {
                  setScope((prev) => ({
                    ...prev,
                    StoreEntry: { ...row },
                    SearchGridActive: false,
                    ShowSearch: false,
                    ShowNew: true,
                    Navigation: prev.Navigation
                      ? { ...prev.Navigation, create: true, save: true, delete: false, search: true, edit: false, searchentity: false, print: false }
                      : prev.Navigation,
                  }));
                  notify("Loaded Store Transaction for editing", "info");
                  return;
                }
                invokeAction("ManageSearchItem('Edit', row)", { row });
              }}
              onRowDelete={(row) => {
                if (controllerName === "SupplierPaymentController" && lowerId === "gridplancontainer") {
                  const invList = (row.invoicelist || []).map((x: any) => ({ ...x, plannedpayment: 0 }));
                  apiClient
                    .quantoService("SupplierpaymentService", "SetPlannedPayment", {
                      Item: { pendinginvoices: invList, locationid: scopeRef.current.SupplierPayment?.locationid || 0 },
                    })
                    .then((res: any) => {
                      setScope((prev) => ({ ...prev, PlannedList: Array.isArray(res) ? res : [] }));
                      notify("Removed from planned payments.", "info");
                    })
                    .catch((err: any) => notify(err?.message || "Delete plan failed", "error"));
                  return;
                }
                if (controllerName === "SupplierPaymentController" && lowerId === "gridcontainer") {
                  invokeAction("DeletePayment(row)", { row });
                  return;
                }
                if (controllerName === "TransportPaymentController" && lowerId === "gridcontainer") {
                  invokeAction("ManagePaymentItem('Delete', row)", { row });
                  return;
                }
                if (controllerName === "CustomerPaymentController" && lowerId === "gridcontainer") {
                  invokeAction("ManageSearchItem('Delete', row)", { row });
                  return;
                }
                if (controllerName === "PettiCashManagementController" && lowerId === "gridcontainer") {
                  setScope((prev) => {
                    const nextItems = [...(prev.Voucher?.voucheritems || [])];
                    const rmIdx = Number(row._rowIdx ?? -1);
                    if (rmIdx >= 0) nextItems.splice(rmIdx, 1);
                    const sc = prev.SearchCondition || {};
                    const totals = computePettyCashTotalsFromItems(Number(sc.opening || 0), 0, 0, 0, 0, nextItems);
                    return {
                      ...prev,
                      Voucher: { ...(prev.Voucher || {}), voucheritems: nextItems },
                      SearchCondition: { ...sc, ...totals },
                    };
                  });
                  return;
                }
                if (controllerName === "LRInboxController") {
                  const label = row.lrentryno || row.lrentrydetail || row.id;
                  if (!window.confirm(`Delete warehouse record ${label}?`)) return;
                } else if (controllerName === "CourierController") {
                  const label = row.entryno || row.podnumber || row.id;
                  if (!window.confirm(`Delete courier record ${label}?`)) return;
                } else if (controllerName === "LREntryController") {
                  const label = row.lrentryno || row.lrno || row.id;
                  if (!window.confirm(`Delete transport entry ${label}?`)) return;
                } else if (controllerName === "InvoiceController") {
                  const label = row.invoiceno || row.invoiceentryno || row.id;
                  if (!window.confirm(`Delete invoice ${label}?`)) return;
                } else if (controllerName === "DirectEntryController" && lowerId === "gridcontainer") {
                  invokeAction("ManageSearchItem('DeleteInvoice', row)", { row });
                  return;
                } else if (controllerName === "DirectEntryController" && lowerId === "editablegrid") {
                  invokeAction("ManageSearchItem('Delete', row)", { row });
                  return;
                } else if (controllerName === "LRInvoiceItemsController" && lowerId === "gridcontainer") {
                  invokeAction("ManageSearchItem('DeleteInvoice', row)", { row });
                  return;
                } else if (controllerName === "LRInvoiceItemsController" && lowerId === "gridlist") {
                  invokeAction("ManageSearchItem('Delete', row)", { row });
                  return;
                } else if (controllerName === "LRPOGrnController" && lowerId === "gridcontainer") {
                  invokeAction("ManageSearchItem('DeleteInvoice', row)", { row });
                  return;
                } else if (controllerName === "LRPOGrnController" && lowerId === "gridlist") {
                  invokeAction("ManageSearchItem('Delete', row)", { row });
                  return;
                } else if (controllerName === "BarcodeController" && lowerId === "gridcontainer") {
                  invokeAction("ManageSearchItem('DeleteInvoice', row)", { row });
                  return;
                } else if (controllerName === "BarcodeController" && lowerId === "gridlist") {
                  setScope((prev) => ({ ...prev, currentitem: row }));
                  invokeAction("DeleteBarcode()", { row });
                  return;
                } else if (controllerName === "IssueLRController" && lowerId === "gridcontainer") {
                  invokeAction("ManageSearchItem('RemoveLR', row)", { row });
                  return;
                } else if (controllerName === "IssueLRController" && lowerId === "searchgridcontainer") {
                  invokeAction("ManageSearchItem('Delete', row)", { row });
                  return;
                } else if (controllerName === "ReOrderController" && lowerId === "configcontainer") {
                  invokeAction("ManageItem('Delete', row)", { row });
                  return;
                } else if (controllerName === "StoreTransactionController" && lowerId === "gridcontainer") {
                  invokeAction("Delete(row)", { row });
                  return;
                }
                invokeAction("ManageSearchItem('Delete', row)", { row });
              }}
              onRowPrint={
                controllerName === "VoucherController"
                  ? (row) => {
                    invokeAction("PrintVoucher(row)", { row });
                  }
                  : undefined
              }
              onToggleExpand={
                controllerName === "VoucherController"
                  ? (row) => {
                    setScope((prev) => {
                      const nextExp = {
                        ...(prev.ExpandedVoucherIds || {}),
                        [String(row.id)]: !prev.ExpandedVoucherIds?.[String(row.id)],
                      };
                      const rawParents = (prev.SearchResult || []).filter((r: any) => r.parent !== false);
                      const rebuilt = buildVoucherSearchRows(
                        rawParents,
                        prev.allledgerlist || [],
                        prev.PurchaseType || [],
                        prev.Location || [],
                        prev.refvouchertypelist || [],
                        nextExp
                      );
                      return { ...prev, ExpandedVoucherIds: nextExp, SearchResult: rebuilt, List: rebuilt };
                    });
                  }
                  : controllerName === "DayBookController"
                    ? (row) => {
                      const uid = String(row.uid || `row_${row.id}`);
                      setScope((prev) => {
                        const nextExp = { ...(prev.ExpandedDaybookIds || {}), [uid]: !prev.ExpandedDaybookIds?.[uid] };
                        const rebuilt = buildDayBookState(prev.RawDaybookItems || [], prev.refvouchertypelist || [], nextExp);
                        return { ...prev, ExpandedDaybookIds: nextExp, ...rebuilt };
                      });
                    }
                    : controllerName === "TrailBalanceController"
                      ? (row) => {
                        const gKey = String(row.groupKey ?? row.ledgerid ?? "");
                        setScope((prev) => {
                          const nextExp = { ...(prev.ExpandedTrialBalanceIds || {}), [gKey]: !prev.ExpandedTrialBalanceIds?.[gKey] };
                          const rebuilt = buildTrialBalanceState(prev.RawTrialBalanceItems || [], nextExp);
                          return { ...prev, ExpandedTrialBalanceIds: nextExp, ...rebuilt };
                        });
                      }
                      : undefined
              }
              allExpanded={
                controllerName === "TrailBalanceController"
                  ? (scope.RawTrialBalanceItems || []).some((r: any) => Number(r.itemlevel || 0) === 0) &&
                  (scope.RawTrialBalanceItems || [])
                    .filter((r: any) => Number(r.itemlevel || 0) === 0)
                    .every((r: any) => Boolean(scope.ExpandedTrialBalanceIds?.[String(r.ledgerid ?? "")]))
                  : false
              }
              onHeaderToggleExpand={
                controllerName === "TrailBalanceController"
                  ? () => {
                    setScope((prev) => {
                      const raw = prev.RawTrialBalanceItems || [];
                      const parents = raw.filter((r: any) => Number(r.itemlevel || 0) === 0);
                      const currentlyAll = parents.length > 0 && parents.every((r: any) => Boolean(prev.ExpandedTrialBalanceIds?.[String(r.ledgerid ?? "")]));
                      const nextExp: Record<string, boolean> = {};
                      if (!currentlyAll) {
                        for (const p of parents) nextExp[String(p.ledgerid ?? "")] = true;
                      }
                      const rebuilt = buildTrialBalanceState(raw, nextExp);
                      return { ...prev, ExpandedTrialBalanceIds: nextExp, ...rebuilt };
                    });
                  }
                  : undefined
              }
              onChequeAction={
                controllerName === "ChequeBoxController"
                  ? (row, action) => {
                    if (action === "Edit") {
                      setScope((prev) => ({
                        ...prev,
                        ChequeBox: { ...row, chequedate: toInputDate(row.chequedate) || row.chequedate },
                        ShowSearch: true,
                      }));
                    } else if (action === "Rejected") {
                      invokeAction("ManageList(row, 4)", { row });
                    } else if (action === "Cancelled") {
                      invokeAction("ManageList(row, 3)", { row });
                    } else if (action === "Bounced") {
                      invokeAction("ManageList(row, 1)", { row });
                    }
                  }
                  : undefined
              }
            />
          </div>
        );
      }

      // Render file-upload custom tag cleanly
      if (tag === "file-upload") {
        const cls = el.getAttribute("class") || "btn-xs file-upload";
        const allowMultiple = el.getAttribute("multiple") === "true";
        const fileTypeAttr = (el.getAttribute("filetype") || "IMAGE").toUpperCase();
        const children = [...el.childNodes].map((ch, idx) =>
          renderNode(ch, localVars, `${keyPrefix}-fu-${idx}`)
        );
        return (
          <label
            key={keyPrefix}
            className={cls}
            style={{ cursor: "pointer", display: "inline-flex", alignItems: "center", margin: 0, ...(hidden ? { display: "none" } : {}) }}
          >
            <input
              type="file"
              accept={fileTypeAttr === "DATA" ? ".xlsx,.xls,.csv,.xml" : "image/*,.pdf,.xlsx,.xls,.doc,.docx"}
              multiple={allowMultiple}
              style={{ display: "none" }}
              onChange={async (e) => {
                const fileList = Array.from(e.target.files || []);
                if (fileList.length === 0) return;
                const readFileAsDataUrl = (f: File) =>
                  new Promise<{ image: string; filename: string }>((resolve) => {
                    const reader = new FileReader();
                    reader.onload = () => resolve({ image: String(reader.result || ""), filename: f.name });
                    reader.onerror = () => resolve({ image: "", filename: f.name });
                    reader.readAsDataURL(f);
                  });
                const loadedFiles = await Promise.all(fileList.map(readFileAsDataUrl));
                if (controllerName === "CourierController") {
                  setScope((prev) => {
                    const c = { ...(prev.Courier || {}) };
                    const list = Array.isArray(c.attachment) ? [...c.attachment] : [];
                    const imgType = prev.Slide?.title || "Invoice";
                    loadedFiles.forEach((lf) =>
                      list.push({ title: imgType, image: lf.image, filename: lf.filename })
                    );
                    c.attachment = list;
                    return {
                      ...prev,
                      Courier: c,
                      Slide: { ...(prev.Slide || {}), image: loadedFiles[0]?.image || "" },
                    };
                  });
                  notify(`Attached ${loadedFiles.map((f) => f.filename).join(", ")}`, "success");
                } else if (controllerName === "LREntryController") {
                  const joinedNames = loadedFiles.map((f) => f.filename).join(", ");
                  setScope((prev) => ({
                    ...prev,
                    Slide: {
                      ...(prev.Slide || {}),
                      image: loadedFiles[0]?.image || "",
                      filename: joinedNames,
                      pendingFiles: loadedFiles,
                    },
                    SlideFormError: "",
                  }));
                  notify(`Selected ${joinedNames}. Click ADD to attach.`, "info");
                } else if (controllerName === "LRPOGrnController") {
                  const rawFile = fileList[0];
                  const isTextData = /\.(csv|txt|tsv)$/i.test(rawFile.name);
                  if (isTextData) {
                    const txt = await rawFile.text();
                    const lines = txt.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
                    const cur = scopeRef.current;
                    const existing: any[] = Array.isArray(cur.Invoice?.Lrinvoiceitems) ? [...cur.Invoice.Lrinvoiceitems] : [];
                    const allProds: any[] = cur.AllProductList || cur.ProductList || [];
                    const taxList = cur.purchaseTaxActual || cur.PurchaseTax || [];
                    const parsedRows: any[] = [];
                    lines.forEach((ln, idx) => {
                      const cols = ln.split(",").map((c) => c.trim());
                      if (idx === 0 && isNaN(Number(cols[1] || cols[2] || ""))) return; // skip header row
                      const prodName = cols[0] || `Uploaded Item ${idx + 1}`;
                      const matchedProd = allProds.find((p) => String(p.name).toLowerCase() === prodName.toLowerCase()) || allProds[0];
                      const qty = Number(cols[1] || 1) || 1;
                      const cost = Number(cols[2] || matchedProd?.cost_price || 100) || 0;
                      const mrp = Number(cols[3] || round2(cost * 1.4)) || 0;
                      const sale = Number(cols[4] || mrp) || 0;
                      const computed = recomputeInvItem(
                        {
                          ...createEmptyInvItem(existing.length + parsedRows.length + 1),
                          productid: matchedProd?.id || 1,
                          buyingqty: qty,
                          basebuyingprice: cost,
                          mrp,
                          sellingprice: sale,
                          Details: {
                            ...(createEmptyInvItem(1).Details),
                            productid: matchedProd?.id || 1,
                            productname: matchedProd?.name || prodName,
                          },
                        },
                        cur.Invoice || {},
                        taxList,
                        "cost"
                      );
                      computed.productname = computed.Details.productname;
                      computed.Name = computed.Details.productname;
                      computed.uniqueid = Date.now() + idx;
                      parsedRows.push(computed);
                    });
                    if (parsedRows.length > 0) {
                      const merged = [...existing, ...parsedRows];
                      const nextTotals = computeInvTotals(merged, cur.Invoice || {}, allProds);
                      setScope((prev) => ({
                        ...prev,
                        Invoice: { ...(prev.Invoice || {}), Lrinvoiceitems: merged },
                        Total: nextTotals,
                        TaxList: buildGrnTaxBreakdown(merged, cur.Invoice || {}),
                        ShowDetails: true,
                      }));
                      notify(`Imported ${parsedRows.length} GRN item(s) from ${rawFile.name}`, "success");
                    } else {
                      notify(`Uploaded ${rawFile.name} (no data rows found)`, "info");
                    }
                  } else {
                    setScope((prev) => ({
                      ...prev,
                      Invoice: { ...(prev.Invoice || {}), uploadedFileName: rawFile.name },
                    }));
                    notify(`Uploaded file: ${rawFile.name}`, "success");
                  }
                } else if (controllerName === "PurchaseReturnController") {
                  const rawFile = fileList[0];
                  const isTextData = /\.(csv|txt|tsv)$/i.test(rawFile.name);
                  if (isTextData) {
                    const txt = await rawFile.text();
                    const tokens = txt
                      .split(/\r?\n/)
                      .map((l) => l.split(",")[0]?.trim())
                      .filter((t) => Boolean(t) && !/^(barcode|code|item)$/i.test(t));
                    const cur = scopeRef.current;
                    const curPr = cur.PurchaseReturn || {};
                    const items: any[] = Array.isArray(curPr.Lrinvoicereturnitems) ? [...curPr.Lrinvoicereturnitems] : [];
                    let imported = 0;
                    for (const bc of tokens) {
                      try {
                        const res: any = await apiClient.quantoService("LrinvoicereturnService", "SearchItems", { barcode: bc });
                        const f = Array.isArray(res?.Items) ? res.Items[0] : res?.Item;
                        if (f) {
                          items.push({ ...f, sno: items.length + 1 });
                          imported += 1;
                        }
                      } catch {
                        // ignore missing barcode in batch
                      }
                    }
                    const nextPr = recomputePurchaseReturnState(items, curPr, cur.PurchaseTax || []);
                    setScope((prev) => ({ ...prev, PurchaseReturn: nextPr }));
                    notify(`Imported ${imported} item(s) from ${rawFile.name}`, imported > 0 ? "success" : "info");
                  } else {
                    notify(`Uploaded file: ${rawFile.name}`, "info");
                  }
                } else if (controllerName === "PackBarcodeController") {
                  const rawFile = fileList[0];
                  const isTextData = /\.(csv|txt|tsv)$/i.test(rawFile.name);
                  if (isTextData) {
                    const txt = await rawFile.text();
                    const barcodes = txt
                      .split(/\r?\n/)
                      .map((l) => l.split(",")[0]?.trim())
                      .filter((t) => Boolean(t) && !/^(barcode|code|item)$/i.test(t));
                    const cur = scopeRef.current;
                    const locId = String(cur.SearchCondition?.mode) === "1" ? 0 : cur.SearchCondition?.locationid || 0;
                    const res: any = await apiClient.quantoService("WarehouseReportService", "SearchBarcodes", {
                      item: { barcodes, mode: 9, locationid: locId },
                    });
                    const found = Array.isArray(res) ? res : [];
                    if (found.length > 0) {
                      const nextItems = found.map((r: any) => ({
                        ...r,
                        productid: r.productid ?? r.id,
                        productname: r.productname ?? r.name ?? "",
                        buyingprice: r.buyingprice ?? r.cost ?? 0,
                        price: r.price ?? r.sellingprice ?? 0,
                        discount: r.discount ?? 0,
                        rstock: r.rstock ?? r.stockqty ?? 0,
                        qty: 1,
                      }));
                      setScope((prev) => ({ ...prev, ItemList: nextItems }));
                      notify(`Loaded ${nextItems.length} barcode(s) from ${rawFile.name}`, "success");
                    } else {
                      notify(`No matching barcodes in ${rawFile.name}`, "info");
                    }
                  } else {
                    notify(`Uploaded file: ${rawFile.name}`, "info");
                  }
                } else if (controllerName === "SupplierController") {
                  const rawFile = fileList[0];
                  const maxBytes = 5 * 1024 * 1024;
                  const extOk = /\.(png|jpe?g|gif|webp|bmp|pdf|docx?|xlsx?)$/i.test(rawFile.name);
                  if (!extOk) {
                    notify("Unsupported file type. Allowed: images, PDF, Word, Excel.", "error");
                    e.target.value = "";
                    return;
                  }
                  if (rawFile.size > maxBytes) {
                    notify("File exceeds 5 MB maximum size.", "error");
                    e.target.value = "";
                    return;
                  }
                  try {
                    const up = await apiClient.uploadQuantoFile(rawFile);
                    setScope((prev) => ({
                      ...prev,
                      Slide: {
                        ...(prev.Slide || {}),
                        image: up.fileKey,
                        filename: up.filename,
                        contenttype: up.contentType,
                      },
                    }));
                    notify(`Uploaded ${up.filename}. Click ADD to attach.`, "info");
                  } catch (err: any) {
                    notify(err?.message || "File upload failed", "error");
                  }
                } else if (controllerName === "CompanyController") {
                  const rawFile = fileList[0];
                  try {
                    const up = await apiClient.uploadQuantoFile(rawFile);
                    setScope((prev) => ({
                      ...prev,
                      Company: {
                        ...(prev.Company || {}),
                        logo: up.fileKey,
                      },
                    }));
                    notify(`Uploaded company logo: ${up.filename}`, "success");
                  } catch (err: any) {
                    notify(err?.message || "Logo upload failed", "error");
                  }
                } else {
                  notify(`Attached file: ${loadedFiles[0].filename}`, "success");
                }
                e.target.value = "";
              }}
            />
            {children}
          </label>
        );
      }

      // Render Angular Chart.js canvas as clean SVG chart
      if (tag === "canvas" && el.classList.contains("chart")) {
        const labels: string[] = Array.isArray(scope.labels) ? scope.labels : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
        const series: number[] = Array.isArray(scope.data?.[0])
          ? scope.data[0]
          : [92000, 118000, 105000, 142000, 165000, 184620];
        const maxVal = Math.max(1, ...series);
        return (
          <div key={keyPrefix} style={{ padding: "8px 4px" }}>
            <svg viewBox="0 0 420 150" style={{ width: "100%", height: 150, display: "block" }}>
              {series.map((val, i) => {
                const barW = Math.floor(360 / Math.max(1, series.length)) - 10;
                const x = 35 + i * (barW + 10);
                const h = Math.max(6, Math.round((val / maxVal) * 105));
                const y = 122 - h;
                return (
                  <g key={i}>
                    <rect x={x} y={y} width={barW} height={h} fill={i === series.length - 1 ? "#00a65a" : "#3c8dbc"} rx={2} />
                    <text x={x + barW / 2} y={138} fontSize={10} textAnchor="middle" fill="#555">
                      {labels[i] || `D${i + 1}`}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        );
      }

      // Map attributes
      const props: Record<string, any> = { key: keyPrefix };
      for (const attr of [...el.attributes]) {
        const an = attr.name.toLowerCase();
        if (an === "class" || an === "style" || an === "id" || an === "title" || an === "colspan" || an === "rowspan" || an === "href" || an === "src" || an === "type" || an === "placeholder" || an === "value" || an === "disabled" || an === "readonly" || an.startsWith("ng-") || an.startsWith("ui-") || an.startsWith("data-ng-") || an === "options" || an === "select2" || an === "datemodule" || an === "onkeyenter" || an === "focusid" || an === "focusonenter" || an === "back-button") {
          continue;
        }
        const reactKey = REACT_ATTR_MAP[an] || (SVG_TAGS.has(tag) ? an : undefined);
        if (reactKey) props[reactKey] = attr.value;
      }
      const rawClass = el.getAttribute("class") || "";
      const rawStyle = el.getAttribute("style") || "";
      const styleObj: React.CSSProperties = rawStyle ? parseInlineStyle(interpolateText(rawStyle, evalCtx)) : {};
      const ngStyleAttr = el.getAttribute("ng-style");
      if (ngStyleAttr) {
        const ngStyleVal = evalAngularExpr(ngStyleAttr, evalCtx);
        if (ngStyleVal && typeof ngStyleVal === "object") {
          for (const [kRaw, vVal] of Object.entries(ngStyleVal)) {
            if (!vVal) continue;
            const camel = kRaw.toLowerCase().replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
            (styleObj as any)[camel] = vVal;
          }
        }
      }

      // Tab pane active & ng-class handling
      let finalClass = rawClass;
      const ngClassAttr = el.getAttribute("ng-class");
      if (ngClassAttr) {
        const ngClassVal = evalAngularExpr(ngClassAttr, evalCtx);
        if (typeof ngClassVal === "string" && ngClassVal.trim()) {
          finalClass = `${finalClass} ${ngClassVal.trim()}`.trim();
        } else if (Array.isArray(ngClassVal)) {
          finalClass = `${finalClass} ${ngClassVal.filter(Boolean).join(" ")}`.trim();
        } else if (ngClassVal && typeof ngClassVal === "object") {
          const activeCls = Object.entries(ngClassVal)
            .filter(([, cond]) => Boolean(cond))
            .map(([cls]) => cls)
            .join(" ");
          if (activeCls) finalClass = `${finalClass} ${activeCls}`.trim();
        }
      }
      if (tag === "div" && rawClass.includes("content-wrapper") && controllerName === "POSInvoiceController") {
        finalClass = `${finalClass} posinv-page`.trim();
      }
      if (tag === "div" && rawClass.includes("content-wrapper") && controllerName === "SalesInboxController") {
        finalClass = `${finalClass} salesinbox-page`.trim();
      }
      if (tag === "div" && rawClass.includes("content-wrapper") && controllerName === "SupplierPaymentController") {
        finalClass = `${finalClass} supplierpayment-page`.trim();
      }
      if (tag === "div" && rawClass.includes("content-wrapper") && controllerName === "UserController") {
        finalClass = `${finalClass} user-page`.trim();
      }
      if (tag === "div" && rawClass.includes("content-wrapper") && controllerName === "TransportPaymentController") {
        finalClass = `${finalClass} transportpayment-page`.trim();
      }
      if (tag === "div" && rawClass.includes("content-wrapper") && controllerName === "CustomerPaymentController") {
        finalClass = `${finalClass} customerpayment-page`.trim();
      }
      if (tag === "div" && rawClass.includes("content-wrapper") && controllerName === "VoucherController") {
        finalClass = `${finalClass} voucher-page`.trim();
      }
      if (tag === "div" && rawClass.includes("content-wrapper") && controllerName === "PettiCashManagementController") {
        finalClass = `${finalClass} pettycash-page`.trim();
      }
      if (tag === "div" && rawClass.includes("content-wrapper") && controllerName === "ChequeBoxController") {
        finalClass = `${finalClass} chequebox-page`.trim();
      }
      if (tag === "div" && rawClass.includes("content-wrapper") && controllerName === "DayBookController") {
        finalClass = `${finalClass} daybook-page`.trim();
      }
      if (tag === "div" && rawClass.includes("content-wrapper") && controllerName === "TrailBalanceController") {
        finalClass = `${finalClass} trailbalance-page`.trim();
      }
      if (tag === "div" && rawClass.includes("content-wrapper") && controllerName === "TallyIntegrationController") {
        finalClass = `${finalClass} tallyintegration-page`.trim();
      }
      if (tag === "div" && rawClass.includes("content-wrapper") && controllerName === "NumberConfigurationController") {
        finalClass = `${finalClass} numberconfig-page`.trim();
      }
      if (
        tag === "div" &&
        rawClass.includes("content-wrapper") &&
        controllerName === "CompanyController" &&
        cleanTemplatePath.toLowerCase().includes("tallyconfig")
      ) {
        finalClass = `${finalClass} tallyconfig-page`.trim();
      }
      if (tag === "div" && rawClass.includes("content-wrapper") && controllerName === "OpningBalanceController") {
        finalClass = `${finalClass} openingbalance-page`.trim();
      }
      if (tag === "div" && rawClass.includes("content-wrapper") && controllerName === "SupplierController") {
        finalClass = `${finalClass} supplier-page`.trim();
      }
      if (tag === "div" && rawClass.includes("content-wrapper") && controllerName === "ReferencelistController") {
        finalClass = `${finalClass} referencelist-page`.trim();
      }
      if (tag === "div" && rawClass.includes("content-wrapper") && STORE_CONTROLLER_NAMES.has(controllerName)) {
        finalClass = `${finalClass} store-module-page`.trim();
      }
      if (tag === "div" && rawClass.includes("content-wrapper") && controllerName === "TailoringOrderController") {
        finalClass = `${finalClass} tailoringorder-page`.trim();
      }
      if (tag === "div" && rawClass.includes("content-wrapper") && controllerName === "PackBarcodeController") {
        finalClass = `${finalClass} packbarcode-page`.trim();
      }
      if (tag === "div" && rawClass.includes("content-wrapper") && controllerName === "StockAdjustmentController") {
        finalClass = `${finalClass} stockadj-page`.trim();
      }
      if (tag === "div" && rawClass.includes("content-wrapper") && controllerName === "PromotionController") {
        finalClass = `${finalClass} promotion-page`.trim();
      }
      if (tag === "div" && rawClass.includes("content-wrapper") && controllerName === "StoreTransactionController") {
        finalClass = `${finalClass} storetransaction-page`.trim();
      }
      if (tag === "div" && rawClass.includes("content-wrapper") && ANALYTICAL_CONTROLLER_NAMES.has(controllerName)) {
        finalClass = `${finalClass} analytical-page`.trim();
        if (controllerName === "ReOrderController" && Boolean(scope.ShowReport)) {
          finalClass = `${finalClass} reorderreport-page`.trim();
        }
      }
      if (rawClass.includes("tab-pane") && elId) {
        const firstTabKey = activeTabMap["default"];
        if (firstTabKey) {
          const isAct = elId === firstTabKey;
          finalClass = finalClass.replace(/\bactive\b/g, "").trim() + (isAct ? " active in" : "");
        }
      }
      if (tag === "li" && el.parentElement?.classList.contains("nav")) {
        const childTabLink = el.querySelector('a[data-toggle="tab"]');
        if (childTabLink) {
          const tabRawTarget =
            childTabLink.getAttribute("data-target") || childTabLink.getAttribute("href") || "";
          const firstTabKey = activeTabMap["default"];
          if (firstTabKey && tabRawTarget.startsWith("#")) {
            const isAct = tabRawTarget.slice(1) === firstTabKey;
            finalClass = finalClass.replace(/\bactive\b/g, "").trim() + (isAct ? " active" : "");
          }
        }
      }

      // Report hub accordion button + panel handling (matches original Reports/SReports/CRMReports/MFGReports script)
      const classTokens = finalClass.split(/\s+/).filter(Boolean);
      const isAccButton = tag === "button" && classTokens.includes("accordion") && !el.getAttribute("ng-click");
      const isAccPanel =
        tag === "div" &&
        classTokens.includes("panel") &&
        Boolean(el.previousElementSibling?.classList.contains("accordion"));
      if (isAccButton) {
        const siblings = el.parentElement ? [...el.parentElement.children] : [];
        const btnIdx = siblings.indexOf(el);
        const pPrefix = keyPrefix.includes("-") ? keyPrefix.slice(0, keyPrefix.lastIndexOf("-")) : keyPrefix;
        const accKey = `${pPrefix}-acc-${btnIdx}`;
        const isAccOpen = Boolean(openAccordions[accKey]);
        if (isAccOpen && !classTokens.includes("active")) {
          finalClass = `${finalClass} active`.trim();
        }
        props.type = "button";
        props.onClick = () => {
          setOpenAccordions((prev) => ({ ...prev, [accKey]: !prev[accKey] }));
        };
      } else if (isAccPanel && el.previousElementSibling) {
        const siblings = el.parentElement ? [...el.parentElement.children] : [];
        const btnIdx = siblings.indexOf(el.previousElementSibling);
        const pPrefix = keyPrefix.includes("-") ? keyPrefix.slice(0, keyPrefix.lastIndexOf("-")) : keyPrefix;
        const accKey = `${pPrefix}-acc-${btnIdx}`;
        const isAccOpen = Boolean(openAccordions[accKey]);
        finalClass = `${finalClass} quanto-acc-panel${isAccOpen ? " open" : ""}`.trim();
      }
      if (finalClass) Object.assign(props, mapCssClass(finalClass));

      if (
        tag === "div" &&
        classTokens.includes("input-group-addon") &&
        el.nextElementSibling?.hasAttribute("daterange")
      ) {
        styleObj.cursor = "pointer";
        props.onClick = (e: React.MouseEvent<HTMLDivElement>) => {
          e.stopPropagation();
          const inp = e.currentTarget.nextElementSibling?.querySelector("input");
          if (inp instanceof HTMLElement) inp.click();
        };
      }

      if (hidden) styleObj.display = "none";
      if (Object.keys(styleObj).length > 0) props.style = styleObj;

      if (elId) props.id = elId;
      const focusAttr = el.getAttribute("focusid");
      if (focusAttr) props["data-focusid"] = focusAttr;
      const titleAttr = el.getAttribute("title");
      if (titleAttr) props.title = interpolateText(titleAttr, evalCtx);
      const colSpan = el.getAttribute("colspan");
      if (colSpan) props.colSpan = Number(colSpan);
      const rowSpan = el.getAttribute("rowspan");
      if (rowSpan) props.rowSpan = Number(rowSpan);

      // Interactive link / tab / ui-sref
      const sref = el.getAttribute("ui-sref");
      const hrefAttr = el.getAttribute("href");
      const dataTargetAttr = el.getAttribute("data-target");
      const isBackBtn = el.hasAttribute("back-button");
      const dataToggle = el.getAttribute("data-toggle");
      const ngClick = el.getAttribute("ng-click");
      const tabTarget = dataToggle === "tab" ? (hrefAttr?.startsWith("#") ? hrefAttr : dataTargetAttr?.startsWith("#") ? dataTargetAttr : null) : null;

      if (tag === "a" && dataToggle === "tab" && tabTarget) {
        const targetId = tabTarget.slice(1);
        props.href = tabTarget;
        styleObj.cursor = styleObj.cursor || "pointer";
        props.onClick = (e: React.MouseEvent) => {
          e.preventDefault();
          setActiveTabMap((prev) => ({ ...prev, default: targetId }));
        };
      } else if (isBackBtn) {
        const backTarget = SREPORT_URLS.has(pathname.toLowerCase()) ? "/SReports" : (parentModule?.route || "/submenusub_wh");
        props.href = `#${backTarget}`;
        props.onClick = (e: React.MouseEvent) => {
          e.preventDefault();
          closeActiveScreen({ fallbackRoute: backTarget });
        };
      } else if (sref) {
        const st = sref.split("(")[0].trim();
        const foundRoute = QUANTO_ROUTES.find((r) => r.state.toLowerCase() === st.toLowerCase());
        const targetUrl = foundRoute?.url || `/${st}`;
        props.href = `#${targetUrl}`;
        props.onClick = (e: React.MouseEvent) => {
          e.preventDefault();
          navigate(targetUrl);
        };
      } else if (ngClick !== null) {
        const inpType = tag === "input" ? (el.getAttribute("type") || "text").toLowerCase() : "";
        const effNgClick =
          ngClick ||
          (controllerName === "UserController" && tag === "li" && el.parentElement?.classList.contains("breadcrumb")
            ? el.textContent?.trim() === "Delete"
              ? "DeleteUser()"
              : el.textContent?.trim() === "Print"
                ? "Print()"
                : ""
            : "");
        if (effNgClick && !(tag === "input" && (inpType === "checkbox" || inpType === "radio"))) {
          if (tag === "a") props.href = "#action";
          props.onClick = (e: React.MouseEvent) => {
            e.preventDefault();
            invokeAction(effNgClick, localVars);
          };
        }
      } else if (hrefAttr && tag === "a") {
        const resolvedHref = interpolateText(hrefAttr, evalCtx);
        props.href = /^File\/(Show|Thumbnail)\//i.test(resolvedHref)
          ? `/api/quanto/file/${resolvedHref.slice(5)}`
          : resolvedHref;
      }

      // Disabled / Readonly
      const ngDis = el.getAttribute("ng-disabled");
      const ngRo = el.getAttribute("ng-readonly");
      if (ngDis && evalAngularExpr(ngDis, evalCtx)) props.disabled = true;
      if (el.hasAttribute("disabled")) props.disabled = true;
      if (ngRo && evalAngularExpr(ngRo, evalCtx)) props.readOnly = true;
      if (el.hasAttribute("readonly")) props.readOnly = true;

      // Images
      if (tag === "img") {
        const src = el.getAttribute("ng-src") || el.getAttribute("src") || "";
        const resolved = interpolateText(src, evalCtx);
        if (/^File\/(Show|Thumbnail)\//i.test(resolved)) {
          props.src = `/api/quanto/file/${resolved.slice(5)}`;
        } else {
          props.src = resolved.startsWith("/") || resolved.startsWith("http") || resolved.startsWith("data:")
            ? resolved
            : `/${resolved}`;
        }
        props.alt = el.getAttribute("alt") || "";
        return React.createElement("img", props);
      }

      // Form inputs with ng-model
      const ngModel = el.getAttribute("ng-model") || el.getAttribute("data-ng-model");
      const ngChange = el.getAttribute("ng-change");
      const onKeyEnter = el.getAttribute("onkeyenter");

      if (tag === "input") {
        const dateRangeAttr = el.getAttribute("daterange");
        if (dateRangeAttr) {
          const [fromPath, toPath] = dateRangeAttr.split(",").map((s) => s.trim());
          const fromVal = String(getPath(evalCtx, fromPath) || "");
          const toVal = String(getPath(evalCtx, toPath) || "");
          const fmtSlash = (s: string) => {
            const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
            return m ? `${m[3]}/${m[2]}/${m[1]}` : s;
          };
          const displayVal =
            controllerName === "SalesInboxController" ||
              controllerName === "VoucherController" ||
              controllerName === "PettiCashManagementController" ||
              controllerName === "ChequeBoxController" ||
              controllerName === "DayBookController" ||
              controllerName === "TrailBalanceController" ||
              controllerName === "TallyIntegrationController"
              ? (fromVal || toVal ? `${fmtSlash(fromVal) || "..."} - ${fmtSlash(toVal) || "..."}` : "")
              : (fromVal || toVal ? `${fromVal || "..."} → ${toVal || "..."}` : "");
          const isOpen = dateRangePopoverKey === keyPrefix;
          const isRangeDisabled = Boolean((ngDis && evalAngularExpr(ngDis, evalCtx)) || el.hasAttribute("disabled"));
          const dropsUp = String(el.getAttribute("drops") || "").toLowerCase() === "up";
          const bareInputOnly =
            controllerName === "ReOrderController" ||
            controllerName === "CustomerPaymentController" ||
            controllerName === "VoucherController" ||
            controllerName === "PettiCashManagementController" ||
            controllerName === "ChequeBoxController" ||
            controllerName === "DayBookController" ||
            controllerName === "TrailBalanceController" ||
            controllerName === "TallyIntegrationController" ||
            ((controllerName === "SupplierPaymentController" || controllerName === "TransportPaymentController") &&
              !el.parentElement?.classList.contains("input-group"));
          return (
            <span key={keyPrefix} style={{ position: "relative", display: "inline-flex", width: "100%" }}>
              {bareInputOnly ? (
                <input
                  type="text"
                  className={rawClass || "form-control input-sm"}
                  readOnly
                  disabled={isRangeDisabled}
                  value={isRangeDisabled ? "" : displayVal}
                  style={{
                    cursor: isRangeDisabled ? "not-allowed" : "pointer",
                    backgroundColor: isRangeDisabled ? "#f3f4f6" : "#fff",
                  }}
                  onClick={() => {
                    if (!isRangeDisabled) setDateRangePopoverKey(isOpen ? null : keyPrefix);
                  }}
                />
              ) : (
                <div className="input-group input-group-sm" style={{ width: "100%" }}>
                  <span
                    className="input-group-addon"
                    style={{ padding: "3px 6px", cursor: isRangeDisabled ? "not-allowed" : "pointer" }}
                    onClick={() => {
                      if (!isRangeDisabled) setDateRangePopoverKey(isOpen ? null : keyPrefix);
                    }}
                  >
                    <i className="fa fa-calendar" />
                  </span>
                  <input
                    type="text"
                    className={rawClass || "form-control input-sm"}
                    readOnly
                    disabled={isRangeDisabled}
                    value={isRangeDisabled ? "" : displayVal}
                    placeholder={el.getAttribute("placeholder") || "DD-MM-YYYY - DD-MM-YYYY"}
                    style={{
                      cursor: isRangeDisabled ? "not-allowed" : "pointer",
                      backgroundColor: isRangeDisabled ? "#f3f4f6" : "#fff",
                    }}
                    onClick={() => {
                      if (!isRangeDisabled) setDateRangePopoverKey(isOpen ? null : keyPrefix);
                    }}
                  />
                </div>
              )}
              {isOpen && !isRangeDisabled && (
                <div
                  className="lrinbox-daterange-popover"
                  style={{
                    ...(dropsUp ? { bottom: "100%", top: "auto", marginBottom: 4 } : { top: "100%", marginTop: 4 }),
                    ...(controllerName === "DayBookController" || controllerName === "TrailBalanceController"
                      ? { right: 0, left: "auto" }
                      : { left: 0 }),
                    position: "absolute",
                    zIndex: 9999,
                  }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div style={{ display: "flex", gap: 6, marginBottom: 8 }}>
                    <div>
                      <label style={{ fontSize: 11, display: "block" }}>From</label>
                      <input
                        type="date"
                        className="form-control input-sm"
                        value={fromVal}
                        onChange={(e) => setScope((prev) => setPath(prev, fromPath, e.target.value))}
                      />
                    </div>
                    <div>
                      <label style={{ fontSize: 11, display: "block" }}>To</label>
                      <input
                        type="date"
                        className="form-control input-sm"
                        value={toVal}
                        onChange={(e) => setScope((prev) => setPath(prev, toPath, e.target.value))}
                      />
                    </div>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 4 }}>
                    <button
                      type="button"
                      className="btn btn-default btn-xs"
                      onClick={() => {
                        const today = new Date().toISOString().slice(0, 10);
                        setScope((prev) => setPath(setPath(prev, fromPath, today), toPath, today));
                        setDateRangePopoverKey(null);
                      }}
                    >
                      Today
                    </button>
                    <button
                      type="button"
                      className="btn btn-default btn-xs"
                      onClick={() => {
                        const end = new Date();
                        const start = new Date(Date.now() - 6 * 86400000);
                        setScope((prev) =>
                          setPath(setPath(prev, fromPath, start.toISOString().slice(0, 10)), toPath, end.toISOString().slice(0, 10))
                        );
                        setDateRangePopoverKey(null);
                      }}
                    >
                      Last 7 Days
                    </button>
                    <button
                      type="button"
                      className="btn btn-default btn-xs"
                      onClick={() => {
                        setScope((prev) => setPath(setPath(prev, fromPath, ""), toPath, ""));
                        setDateRangePopoverKey(null);
                      }}
                    >
                      Clear
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary btn-xs"
                      onClick={() => {
                        setDateRangePopoverKey(null);
                        if (controllerName === "DayBookController") {
                          setTimeout(() => invokeAction("SearchDaybook()"), 0);
                        } else if (controllerName === "TrailBalanceController") {
                          setTimeout(() => invokeAction("SearchTrailBalance()"), 0);
                        }
                      }}
                    >
                      Apply
                    </button>
                  </div>
                </div>
              )}
            </span>
          );
        }

        const rawType = (el.getAttribute("type") || "text").toLowerCase();
        const hasDateModule = el.hasAttribute("datemodule");
        props.type = hasDateModule && rawType === "text" ? "date" : rawType;
        const placeholder = el.getAttribute("placeholder");
        if (placeholder) props.placeholder = interpolateText(placeholder, evalCtx);

        if (ngModel) {
          const curVal = getPath(evalCtx, ngModel);
          const commitModelChange = (nextVal: any) => {
            const dotIdx = ngModel.indexOf(".");
            const rootKey = dotIdx > 0 ? ngModel.slice(0, dotIdx) : ngModel;
            const subPath = dotIdx > 0 ? ngModel.slice(dotIdx + 1) : "";
            const repMeta = localVars.__repeatPaths?.[rootKey];
            let nextLocalVars = localVars;
            if (repMeta && subPath) {
              let updatedRow: any;
              const arrNow = getPath(scopeRef.current, repMeta.listExpr);
              if (Array.isArray(arrNow)) {
                const foundNow = arrNow.indexOf(repMeta.rawItem);
                const targetNow = foundNow >= 0 ? foundNow : repMeta.index;
                const nextArrNow = [...arrNow];
                updatedRow = setPath(nextArrNow[targetNow] || {}, subPath, nextVal);
                nextArrNow[targetNow] = updatedRow;
                scopeRef.current = setPath(scopeRef.current, repMeta.listExpr, nextArrNow);
                nextLocalVars = { ...localVars, [rootKey]: updatedRow };
              }
              setScope((prev) => {
                const arr = getPath(prev, repMeta.listExpr);
                if (!Array.isArray(arr)) return prev;
                const foundIdx = arr.indexOf(repMeta.rawItem);
                const targetIdx = foundIdx >= 0 ? foundIdx : repMeta.index;
                const nextArr = [...arr];
                const nextRow = setPath(nextArr[targetIdx] || {}, subPath, nextVal);
                nextArr[targetIdx] = nextRow;
                let next = setPath(prev, repMeta.listExpr, nextArr);
                if (
                  repMeta.listExpr === "ImportRows" &&
                  subPath === "_selected" &&
                  (controllerName === "ProductController" || controllerName === "SupplierController")
                ) {
                  const eligible = nextArr.filter((r: any) => !r._message && r._status !== "ok");
                  const allChecked = eligible.length > 0 && eligible.every((r: any) => Boolean(r._selected));
                  next = { ...next, SelectAll: allChecked };
                }
                scopeRef.current = next;
                return next;
              });
            } else {
              scopeRef.current = setPath(scopeRef.current, ngModel, nextVal);
              setScope((prev) => {
                const next = setPath(prev, ngModel, nextVal);
                scopeRef.current = next;
                return next;
              });
            }
            if (ngChange) invokeAction(ngChange, nextLocalVars);
            return nextLocalVars;
          };

          if (rawType === "checkbox") {
            props.checked = Boolean(curVal);
            props.onChange = (e: React.ChangeEvent<HTMLInputElement>) => {
              const nextVarsAfterCommit = commitModelChange(e.target.checked);
              if (ngClick) invokeAction(ngClick, nextVarsAfterCommit);
            };
          } else if (rawType === "radio") {
            const ngValueAttr = el.getAttribute("ng-value");
            const rawValueAttr = el.getAttribute("value");
            const evalRadio = ngValueAttr !== null ? evalAngularExpr(ngValueAttr, evalCtx) : undefined;
            const radioRaw = ngValueAttr !== null && evalRadio !== undefined ? evalRadio : (rawValueAttr ?? "");
            const radioVal = String(radioRaw);
            props.name = el.getAttribute("name") || ngModel || keyPrefix;
            props.checked =
              curVal !== undefined &&
              curVal !== null &&
              curVal !== "" &&
              (ngValueAttr !== null || rawValueAttr !== null) &&
              String(curVal) === radioVal;
            props.value = radioVal;
            props.onChange = () => {
              commitModelChange(radioRaw);
            };
          } else {
            props.value = curVal === undefined || curVal === null ? "" : String(curVal);
            props.onChange = (e: React.ChangeEvent<HTMLInputElement>) => {
              commitModelChange(e.target.value);
            };
          }
        } else if (rawType === "file" && (elId === "supplierImportFile" || elId === "productImportFile")) {
          props.onChange = (e: React.ChangeEvent<HTMLInputElement>) => {
            const f = e.target.files?.[0];
            if (f) {
              invokeAction("OnFileSelected()", { ...localVars, __file: f });
            }
          };
        } else if (rawType !== "checkbox" && rawType !== "radio" && rawType !== "button" && rawType !== "submit") {
          const valAttr = el.getAttribute("value");
          if (valAttr !== null) {
            props.value = interpolateText(valAttr, evalCtx);
            props.onChange = (e: React.ChangeEvent<HTMLInputElement>) => {
              if (controllerName === "TallyIntegrationController" && valAttr.includes("CurrentVoucher.")) {
                const v = e.target.value;
                if (valAttr.includes("company")) {
                  setScope((prev) => ({ ...prev, CurrentVoucher: { ...(prev.CurrentVoucher || {}), company: v } }));
                } else if (valAttr.includes("machine")) {
                  const [m, p = ""] = v.split(":");
                  setScope((prev) => ({ ...prev, CurrentVoucher: { ...(prev.CurrentVoucher || {}), machine: m, port: p } }));
                }
              }
            };
          }
        }
        const focusOnEnter = el.getAttribute("focusonenter");
        if (focusOnEnter) props["data-focusonenter"] = focusOnEnter;
        if (onKeyEnter) {
          props.onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
            if (e.key === "Enter") {
              e.preventDefault();
              invokeAction(onKeyEnter, localVars);
            }
          };
        } else if (controllerName === "ReferencelistController" && ngModel === "searchtext") {
          props.onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
            if (e.key === "Enter") {
              e.preventDefault();
              invokeAction("Search()", localVars);
            }
          };
        } else if (rawType !== "submit" && rawType !== "button" && rawType !== "reset") {
          props.onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
            if (e.key === "Enter") {
              e.preventDefault();
              focusNextFormElement(e.currentTarget);
            }
          };
        }
        return React.createElement("input", props);
      }

      if (tag === "textarea") {
        const placeholder = el.getAttribute("placeholder");
        if (placeholder) props.placeholder = interpolateText(placeholder, evalCtx);
        if (elId === "txtdaysummary" && !ngModel) {
          props.value = String(scope.TextDaySummary ?? "");
          props.readOnly = true;
          props.style = { ...(props.style || {}), minHeight: 380 };
        }
        if (ngModel) {
          const curVal = getPath(evalCtx, ngModel);
          props.value = curVal === undefined || curVal === null ? "" : String(curVal);
          props.onChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
            const v = e.target.value;
            scopeRef.current = setPath(scopeRef.current, ngModel, v);
            setScope((prev) => {
              const next = setPath(prev, ngModel, v);
              scopeRef.current = next;
              return next;
            });
            if (ngChange) invokeAction(ngChange, localVars);
          };
        }
        return React.createElement("textarea", props);
      }

      if (tag === "select") {
        const optsAttr = el.getAttribute("options") || el.getAttribute("ng-options") || "";
        const parsedOpts = evalSelectOptions(optsAttr, evalCtx);
        const curVal = ngModel ? getPath(evalCtx, ngModel) : undefined;
        props.value = curVal === undefined || curVal === null ? "" : String(curVal);
        props.onChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
          const rawStr = e.target.value;
          const matched = parsedOpts.find((o) => String(o.value) === rawStr);
          const nextVal = matched ? matched.value : rawStr;
          if (ngModel) {
            scopeRef.current = setPath(scopeRef.current, ngModel, nextVal);
            setScope((prev) => {
              const next = setPath(prev, ngModel, nextVal);
              scopeRef.current = next;
              return next;
            });
          }
          if (ngChange) invokeAction(ngChange, localVars);
          if (
            controllerName === "LRInvoiceItemsController" &&
            ngModel === "ItemDetails.Details.sizeid" &&
            [-2, -3, -4].includes(Number(nextVal))
          ) {
            invokeAction("findLastPrice(true)", localVars);
          }
        };
        const selectFocusOnEnter = el.getAttribute("focusonenter");
        const selectOnKeyEnter = el.getAttribute("onkeyenter");
        if (selectFocusOnEnter) props["data-focusonenter"] = selectFocusOnEnter;
        props.onKeyDown = (e: React.KeyboardEvent<HTMLSelectElement>) => {
          if (e.key === "Enter") {
            e.preventDefault();
            e.stopPropagation();
            if (selectOnKeyEnter) {
              if (ngModel) {
                const rawVal = e.currentTarget.value;
                const matched = parsedOpts.find((o) => String(o.value) === String(rawVal));
                const resolvedVal = matched ? matched.value : rawVal;
                scopeRef.current = setPath(scopeRef.current, ngModel, resolvedVal);
              }
              invokeAction(selectOnKeyEnter, localVars);
              // If Jump/Cut/Size Group popup did not open, proceed to next field
              const szVal = Number(e.currentTarget.value);
              const isMultiSizeSelect =
                controllerName === "LRInvoiceItemsController" &&
                ngModel === "ItemDetails.Details.sizeid" &&
                (szVal === -2 || szVal === -3 || szVal === -4);
              if (!isMultiSizeSelect) {
                focusNextFormElement(e.currentTarget);
              }
            } else {
              focusNextFormElement(e.currentTarget);
            }
          }
        };
        const rawPlaceholder = (el.getAttribute("select2") || "").trim();
        if (controllerName === "NumberConfigurationController" && el.hasAttribute("select2")) {
          const isZeroValid = ngModel === "AutoNumber.floorid" && scopeRef.current?.AutoNumber?.type === "voucher.voucherno";
          const displayVal =
            curVal === undefined || curVal === null || (!isZeroValid && (curVal === 0 || curVal === "0"))
              ? ""
              : String(curVal);
          return (
            <SearchableSelect2
              key={keyPrefix}
              options={parsedOpts}
              value={displayVal}
              placeholder={ngModel === "AutoNumber.type" || ngModel === "SearchCondition.type" ? "" : "-- Select --"}
              disabled={Boolean(props.disabled)}
              style={props.style}
              focusId={focusAttr || ngModel || undefined}
              focusOnEnter={selectFocusOnEnter || undefined}
              onKeyEnter={
                selectOnKeyEnter
                  ? (chosenVal) => {
                    if (ngModel) {
                      scopeRef.current = setPath(scopeRef.current, ngModel, chosenVal);
                    }
                    invokeAction(selectOnKeyEnter, localVars);
                  }
                  : undefined
              }
              onChange={(nextVal) => {
                if (ngModel) {
                  scopeRef.current = setPath(scopeRef.current, ngModel, nextVal);
                  setScope((prev) => {
                    const next = setPath(prev, ngModel, nextVal);
                    scopeRef.current = next;
                    return next;
                  });
                }
                if (ngChange) invokeAction(ngChange, localVars);
              }}
            />
          );
        }
        const selectPlaceholder =
          controllerName === "TransportPaymentController" ||
            controllerName === "VoucherController" ||
            controllerName === "PettiCashManagementController" ||
            controllerName === "DayBookController" ||
            controllerName === "TrailBalanceController" ||
            controllerName === "PackBarcodeController" ||
            controllerName === "StockAdjustmentController" ||
            controllerName === "StoreTransactionController" ||
            controllerName === "ReferencelistController" ||
            (controllerName === "TallyIntegrationController" && ngModel !== "reporttype") ||
            (controllerName === "OpningBalanceController" && ngModel === "OpeningBalance.ledgerid") ||
            (controllerName === "ChequeBoxController" && ngModel !== "SearchCondition.status" && ngModel !== "ChequeBox.bankid") ||
            (controllerName === "CustomerPaymentController" &&
              ngModel !== "SearchPaymentCondition.customerid" &&
              ngModel !== "CustomerPayment.receivedby") ||
            (controllerName === "SupplierPaymentController" && !rawPlaceholder)
            ? ""
            : rawPlaceholder || "-- Select --";
        const omitEmptyOpt =
          (controllerName === "TallyIntegrationController" && ngModel === "reporttype") ||
          (controllerName === "OpningBalanceController" && ngModel === "SearchRequest.status" && rawPlaceholder === "Status");
        const childNodes =
          parsedOpts.length > 0
            ? [
              ...(!omitEmptyOpt
                ? [
                  <option key="_empty" value="">
                    {selectPlaceholder}
                  </option>,
                ]
                : []),
              ...parsedOpts.map((o, oi) => (
                <option key={`${oi}-${String(o.value)}`} value={String(o.value)}>
                  {o.label}
                </option>
              )),
            ]
            : [...el.childNodes].map((ch, ci) => renderNode(ch, localVars, `${keyPrefix}-opt-${ci}`));
        return React.createElement("select", props, childNodes);
      }

      if (tag === "button") {
        props.type = el.getAttribute("type") || "button";
      }

      if (VOID_TAGS.has(tag)) {
        return React.createElement(tag, props);
      }

      const renderTag = tag === "content" ? "span" : tag;

      const ngBind = el.getAttribute("ng-bind");
      if (ngBind) {
        const bound = evalAngularExpr(ngBind, evalCtx);
        return React.createElement(renderTag, props, bound === undefined || bound === null ? "" : String(bound));
      }

      const children: React.ReactNode[] = [];
      const rawChildren = [...el.childNodes];
      for (let ci = 0; ci < rawChildren.length; ci++) {
        const ch = rawChildren[ci];
        if (ch.nodeType === Node.ELEMENT_NODE && (ch as Element).hasAttribute("ng-repeat-start")) {
          const startEl = ch as Element;
          const repStartExpr = startEl.getAttribute("ng-repeat-start") || "";
          const blockEls: Element[] = [startEl];
          let endIdx = ci;
          while (endIdx + 1 < rawChildren.length) {
            endIdx++;
            const sib = rawChildren[endIdx];
            if (sib.nodeType === Node.ELEMENT_NODE) {
              blockEls.push(sib as Element);
              if ((sib as Element).hasAttribute("ng-repeat-end")) break;
            }
          }
          ci = endIdx;
          const spec = parseRepeatExpr(repStartExpr);
          if (spec) {
            const listVal = evalAngularExpr(spec.listExpr, evalCtx);
            const arr = Array.isArray(listVal) ? listVal : [];
            arr.forEach((itemVal, idx) => {
              const nextVars: ScopeObj = {
                ...localVars,
                [spec.itemVar]: itemVal,
                $index: idx,
                __repeatPaths: {
                  ...(localVars.__repeatPaths || {}),
                  [spec.itemVar]: { listExpr: spec.listExpr, index: idx, rawItem: itemVal },
                },
              };
              blockEls.forEach((bEl, bi) => {
                const clone = bEl.cloneNode(true) as Element;
                clone.removeAttribute("ng-repeat-start");
                clone.removeAttribute("ng-repeat-end");
                children.push(renderNode(clone, nextVars, `${keyPrefix}-rs-${ci}-${idx}-${bi}`, tag));
              });
            });
          }
        } else {
          children.push(renderNode(ch, localVars, `${keyPrefix}-${ci}`, tag));
        }
      }
      const fixedHeaderH =
        tag === "table" &&
          (controllerName === "PackBarcodeController" ||
            controllerName === "PromotionController" ||
            controllerName === "SupplierController" ||
            controllerName === "UserController" ||
            (ANALYTICAL_CONTROLLER_NAMES.has(controllerName) && lowerElId === "stockanalyser"))
          ? el.getAttribute("fixed-header")
          : null;
      if (fixedHeaderH) {
        const scrollCls =
          controllerName === "PromotionController"
            ? "promo-fixed-scroll"
            : controllerName === "PackBarcodeController"
              ? "pack-fixed-scroll"
              : controllerName === "SupplierController"
                ? "supplier-fixed-scroll"
                : controllerName === "UserController"
                  ? "user-fixed-scroll"
                  : "anal-fixed-scroll";
        return (
          <div
            key={keyPrefix}
            className={scrollCls}
            style={controllerName === "SupplierController" ? { maxHeight: fixedHeaderH } : { height: fixedHeaderH }}
          >
            {React.createElement(renderTag, { ...props, key: undefined }, children)}
          </div>
        );
      }
      if (tag === "form") {
        const prevSubmit = props.onSubmit;
        props.onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
          e.preventDefault();
          if (typeof prevSubmit === "function") prevSubmit(e);
        };
      }
      const renderedEl = React.createElement(renderTag, props, children);
      const currentWfStep = getTransportWorkflowStepForRoute(pathname);
      if (tag === "section" && finalClass.includes("content-header") && currentWfStep !== null) {
        const wfSteps = workflowState?.steps || {
          "1": { step: 1, key: "transport", route: "/LREntry", label: "Transport Entry", completed: false, unlocked: true },
          "2": { step: 2, key: "invoice", route: "/Invoice", label: "Invoice Details", completed: false, unlocked: false },
          "3": { step: 3, key: "products", route: "/LRInvoiceItems", label: "Product Entry", completed: false, unlocked: false },
          "4": { step: 4, key: "barcode", route: "/barcode", label: "Barcode Generation", completed: false, unlocked: false },
        };
        const lrRefLabel = workflowState?.lr_summary?.lrentryno || workflowState?.lr_summary?.lrno || "";
        const invRefLabel = workflowState?.invoice_summary?.invoiceno || "";
        return (
          <React.Fragment key={keyPrefix}>
            {renderedEl}
            <div className="quanto-lr-workflow-bar" role="navigation" aria-label="Transport Entry Workflow">
              <div className="quanto-lr-workflow-steps">
                {[1, 2, 3, 4].map((stNum, idx) => {
                  const st = wfSteps[String(stNum)] || {
                    step: stNum,
                    route: "/LREntry",
                    label: `Step ${stNum}`,
                    completed: false,
                    unlocked: stNum === 1,
                  };
                  const isCurrent = stNum === currentWfStep;
                  const isLocked = !st.unlocked;
                  const stateCls = isCurrent
                    ? "is-current"
                    : st.completed
                      ? "is-completed"
                      : isLocked
                        ? "is-locked"
                        : "is-unlocked";
                  return (
                    <React.Fragment key={stNum}>
                      {idx > 0 && <span className="quanto-lr-workflow-arrow"><i className="fa fa-angle-right" /></span>}
                      <button
                        type="button"
                        disabled={isLocked}
                        data-wf-step={stNum}
                        title={
                          isLocked
                            ? `Locked — Complete ${workflowState?.steps?.[String(workflowState.earliest_incomplete_step)]?.label || "previous step"} first`
                            : `Open Step ${stNum}: ${st.label}`
                        }
                        className={`quanto-lr-step-pill ${stateCls}`}
                        onClick={() => {
                          if (isLocked) {
                            notify(workflowState?.reason || "Complete previous workflow steps first.", "error");
                            return;
                          }
                          if (st.route && pathname.toLowerCase() !== st.route.toLowerCase()) {
                            navigate(st.route);
                          }
                        }}
                      >
                        <span className="quanto-lr-step-num">
                          {st.completed && !isCurrent ? <i className="fa fa-check" /> : isLocked ? <i className="fa fa-lock" /> : stNum}
                        </span>
                        <span className="quanto-lr-step-label">{st.label}</span>
                      </button>
                    </React.Fragment>
                  );
                })}
              </div>
              <div className="quanto-lr-workflow-refs">
                {lrRefLabel && (
                  <span className="quanto-lr-ref-chip" title="Active Transport Entry">
                    <i className="fa fa-truck" /> {lrRefLabel}
                  </span>
                )}
                {invRefLabel && (
                  <span className="quanto-lr-ref-chip is-inv" title="Active Invoice">
                    <i className="fa fa-file-text-o" /> {invRefLabel}
                  </span>
                )}
                <button
                  type="button"
                  className="btn btn-xs btn-default quanto-lr-new-wf-btn"
                  title="Start New Sequential Transport Entry"
                  onClick={async () => {
                    const wfReset = await resetTransportWorkflowState();
                    if (wfReset) setWorkflowState(wfReset);
                    clientRequestIdRef.current = makeClientRequestId("lrwf");
                    if (pathname.toLowerCase() !== "/lrentry") {
                      navigate("/LREntry");
                    } else {
                      invokeAction("Clear()");
                    }
                  }}
                >
                  <i className="fa fa-plus" /> New Workflow
                </button>
              </div>
            </div>
          </React.Fragment>
        );
      }
      return renderedEl;
    },
    [scope, ctrlSchema, activeTabMap, openAccordions, parentModule, navigate, invokeAction, selectedRowKeys, outwardSourceKeys, outwardDestKeys, dateRangePopoverKey, pathname, workflowState, notify]
  );

  // Active dialog DOM for ng-template popup
  const activeDialogElement = useMemo(() => {
    if (!activeDialogId || !ngTemplates[activeDialogId]) return null;
    const rawTpl =
      activeDialogId === "ChangeAttributeDialog"
        ? ngTemplates[activeDialogId].replace(/\bparent\./g, "")
        : ngTemplates[activeDialogId];
    const parser = new DOMParser();
    const doc = parser.parseFromString(rawTpl, "text/html");
    return doc.body;
  }, [activeDialogId, ngTemplates]);

  if (loading) {
    return (
      <div className="content-wrapper" style={{ padding: 24 }}>
        <div className="box box-primary">
          <div className="box-body text-center" style={{ padding: 30 }}>
            <i className="fa fa-spinner fa-spin fa-2x" style={{ color: "#003d55" }} />
            <div style={{ marginTop: 8, color: "#555" }}>Loading {routeMeta?.state} ({cleanTemplatePath})...</div>
          </div>
        </div>
      </div>
    );
  }

  if (reportBlocked) {
    return (
      <div className="content-wrapper">
        <section className="content-header">
          <h1>
            <a
              href={`#${parentModule?.route || "/submenusub_wh"}`}
              onClick={(e) => {
                e.preventDefault();
                navigate(parentModule?.route || "/submenusub_wh");
              }}
            >
              <i className="fa fa-arrow-left" style={{ fontSize: "large" }} />
            </a>
            {routeMeta?.state || "Report"}
          </h1>
        </section>
        <section className="content">
          <div className="box box-danger">
            <div className="box-body">
              <div className="alert alert-danger" style={{ marginBottom: 0 }}>
                <i className="fa fa-lock" /> <b>403 Forbidden:</b> Your current role (<code>{appState.user.role}</code>) does not have access to financial/analytical reports. Sign in as <code>admin@svs</code> or <code>accounts@svs</code>.
              </div>
            </div>
          </div>
        </section>
      </div>
    );
  }

  if (loadError || !mainDoc) {
    return (
      <div className="content-wrapper">
        <section className="content-header">
          <h1>
            <a
              href={`#${parentModule?.route || "/submenusub_wh"}`}
              onClick={(e) => {
                e.preventDefault();
                navigate(parentModule?.route || "/submenusub_wh");
              }}
            >
              <i className="fa fa-arrow-left" style={{ fontSize: "large" }} />
            </a>
            {routeMeta?.state || pathname}
          </h1>
          <ol className="breadcrumb">
            <li onClick={() => invokeAction("Clear()")}><a><i className="fa fa-file" />New</a></li>
            <li onClick={() => invokeAction("Save()")}><a><i className="fa fa-save" />Save</a></li>
            <li onClick={() => invokeAction("Search()")}><a><i className="fa fa-search" />Search</a></li>
          </ol>
        </section>
        <section className="content">
          <div className="box box-primary">
            <div className="box-body">
              <InfyGridView
                id="gridContainer"
                columns={ctrlSchema.allGridCols || []}
                rows={scope.SearchResult || []}
                refDictionaries={scope}
              />
            </div>
          </div>
        </section>
      </div>
    );
  }

  return (
    <>
      {[...mainDoc.body.childNodes].map((n, i) => renderNode(n, {}, `root-${i}`))}

      {/* Render exact ng-template dialog modal when triggered */}
      {activeDialogElement && (
        <div className="ngdialog-react-backdrop" onClick={() => setActiveDialogId(null)}>
          <div className="ngdialog-react-content" onClick={(e) => e.stopPropagation()}>
            {[...activeDialogElement.childNodes].map((n, i) => renderNode(n, {}, `dlg-${i}`))}
          </div>
        </div>
      )}

      {ANALYTICAL_CONTROLLER_NAMES.has(controllerName) && scope.RangePromptOpen && (
        <div
          className="ngdialog-react-backdrop"
          onClick={() => setScope((prev) => ({ ...prev, RangePromptOpen: false }))}
        >
          <div
            className="ngdialog-react-content"
            style={{ width: 420, maxWidth: "95vw", background: "#fff", padding: 14, borderRadius: 2 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid #ddd", paddingBottom: 6, marginBottom: 10 }}>
              <h4 style={{ margin: 0, fontSize: 13.5, fontWeight: 600 }}>
                Range — {scope.PendingRangeItem?.name || ""}
              </h4>
              <button
                type="button"
                className="btn btn-xs btn-default"
                onClick={() => setScope((prev) => ({ ...prev, RangePromptOpen: false }))}
              >
                ×
              </button>
            </div>
            <div className="form-group" style={{ marginBottom: 10 }}>
              <label className="control-label" style={{ display: "block", marginBottom: 4, fontSize: 12 }}>
                Enter range as Start-Incrementer-End
              </label>
              <input
                type="text"
                className="form-control input-sm"
                value={String(scope.RangePromptText || "")}
                placeholder="0-500-5000"
                onChange={(e) => setScope((prev) => ({ ...prev, RangePromptText: e.target.value }))}
              />
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 6 }}>
              <button
                type="button"
                className="btn btn-default btn-sm"
                onClick={() => setScope((prev) => ({ ...prev, RangePromptOpen: false }))}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => invokeAction("ConfirmRange()")}
              >
                Apply
              </button>
            </div>
          </div>
        </div>
      )}

      {(controllerName === "VoucherController" || controllerName === "PettiCashManagementController") && scope.LedgerDialogOpen && (
        <div
          className="ngdialog-react-backdrop"
          onClick={() => setScope((prev) => ({ ...prev, LedgerDialogOpen: false }))}
        >
          <div
            className="ngdialog-react-content"
            style={{ width: 520, maxWidth: "95vw", background: "#fff", padding: 14, borderRadius: 2 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid #ddd", paddingBottom: 6, marginBottom: 10 }}>
              <h4 style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>Create Ledger</h4>
              <button
                type="button"
                className="btn btn-xs btn-default"
                onClick={() => setScope((prev) => ({ ...prev, LedgerDialogOpen: false }))}
              >
                ×
              </button>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "130px 1fr", gap: 8, alignItems: "center", fontSize: 12 }}>
              <label style={{ margin: 0 }}>Type</label>
              <select
                className="form-control input-sm"
                value={String(scope.LedgerDraft?.typeid ?? 10)}
                onChange={(e) =>
                  setScope((prev) => ({
                    ...prev,
                    LedgerDraft: { ...(prev.LedgerDraft || {}), typeid: Number(e.target.value) },
                  }))
                }
              >
                {(scope.ItemTypes || []).map((t: any) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
              <label style={{ margin: 0 }}>Name *</label>
              <input
                type="text"
                className="form-control input-sm"
                value={String(scope.LedgerDraft?.displayname || "")}
                onChange={(e) =>
                  setScope((prev) => ({
                    ...prev,
                    LedgerDraft: { ...(prev.LedgerDraft || {}), displayname: e.target.value },
                  }))
                }
              />
              <label style={{ margin: 0 }}>Contact Person</label>
              <input
                type="text"
                className="form-control input-sm"
                value={String(scope.LedgerDraft?.contactperson || "")}
                onChange={(e) =>
                  setScope((prev) => ({
                    ...prev,
                    LedgerDraft: { ...(prev.LedgerDraft || {}), contactperson: e.target.value },
                  }))
                }
              />
              <label style={{ margin: 0 }}>Phone No</label>
              <input
                type="text"
                className="form-control input-sm"
                value={String(scope.LedgerDraft?.contactnumber || "")}
                onChange={(e) =>
                  setScope((prev) => ({
                    ...prev,
                    LedgerDraft: { ...(prev.LedgerDraft || {}), contactnumber: e.target.value },
                  }))
                }
              />
              <label style={{ margin: 0 }}>GST No</label>
              <input
                type="text"
                className="form-control input-sm"
                value={String(scope.LedgerDraft?.gstno || "")}
                onChange={(e) =>
                  setScope((prev) => ({
                    ...prev,
                    LedgerDraft: { ...(prev.LedgerDraft || {}), gstno: e.target.value },
                  }))
                }
              />
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 6, marginTop: 14 }}>
              <button
                type="button"
                className="btn btn-default btn-sm"
                onClick={() => setScope((prev) => ({ ...prev, LedgerDialogOpen: false }))}
              >
                Close
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={async () => {
                  const draft = { ...(scopeRef.current.LedgerDraft || {}) };
                  const ldgGstCheck = validateGstinFormat(draft.gstno, false);
                  if (!ldgGstCheck.valid) {
                    notify(ldgGstCheck.error, "error");
                    return;
                  }
                  if (ldgGstCheck.normalized) draft.gstno = ldgGstCheck.normalized;
                  try {
                    const saved: any = await apiClient.quantoService("LedgerService", "Save", {
                      item: draft,
                    });
                    setScope((prev) => {
                      const nextAll = [...(prev.allledgerlist || []).filter((l: any) => String(l.id) !== String(saved.id)), saved];
                      const vt = Number(prev.Voucher?.vouchertype || 0);
                      const lists = loadVoucherLedgerLists(vt, nextAll);
                      const isPettyCashType = Number(saved.typeid) === 13;
                      const isPettyItemType = [17, 18, 21, 22].includes(Number(saved.typeid));
                      return {
                        ...prev,
                        allledgerlist: nextAll,
                        LedgerList: nextAll,
                        adjustmentlist: lists.adjustmentlist,
                        ledgeritemlist: lists.ledgeritemlist,
                        salespurchaseledgers: lists.salespurchaseledgers,
                        ...(controllerName === "PettiCashManagementController"
                          ? {
                            CashLedgers: isPettyCashType ? [...(prev.CashLedgers || []), saved] : prev.CashLedgers,
                            ExpenseTypes: isPettyItemType ? [...(prev.ExpenseTypes || []), saved] : prev.ExpenseTypes,
                            AllLedgers: isPettyCashType ? prev.AllLedgers : [...(prev.AllLedgers || []), saved],
                          }
                          : {}),
                        LedgerDialogOpen: false,
                      };
                    });
                    notify(`Saved ledger ${saved.displayname}`, "success");
                  } catch (err: any) {
                    notify(err?.message || "Failed to save ledger", "error");
                  }
                }}
              >
                Save Ledger
              </button>
            </div>
          </div>
        </div>
      )}

      {controllerName === "NumberConfigurationController" && scope.AutoNumDeleteTarget && (
        <div
          className="quanto-unsaved-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="autonum-del-title"
          onClick={() => setScope((prev) => ({ ...prev, AutoNumDeleteTarget: null }))}
        >
          <div className="quanto-unsaved-dialog quanto-autonum-del-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="quanto-unsaved-header" id="autonum-del-title">
              <i className="fa fa-question-circle" style={{ color: "#dd4b39" }} />
              <span>Delete Number Configuration</span>
            </div>
            <div className="quanto-unsaved-body">
              Do you want to delete{" "}
              <b>{scope.AutoNumDeleteTarget.description || scope.AutoNumDeleteTarget.name}</b>
              {scope.AutoNumDeleteTarget.locationLabel ? ` (${scope.AutoNumDeleteTarget.locationLabel})` : ""}?{" "}
              <span style={{ color: "#64748b", fontSize: 12 }}>Record ID: #{scope.AutoNumDeleteTarget.id}</span>
            </div>
            <div className="quanto-unsaved-footer">
              <button
                type="button"
                className="btn btn-default btn-sm quanto-cancel-delete-btn"
                autoFocus
                onClick={() => setScope((prev) => ({ ...prev, AutoNumDeleteTarget: null }))}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger btn-sm quanto-confirm-delete-btn"
                onClick={async () => {
                  const tgt = scopeRef.current.AutoNumDeleteTarget;
                  if (!tgt?.id) return;
                  setGridLoading(true);
                  try {
                    await apiClient.quantoService("AutonumberService", "Delete", { id: tgt.id });
                    const freshRows = await apiClient.quantoService(
                      "AutonumberService",
                      "Search",
                      scopeRef.current.SearchCondition || {}
                    );
                    const nextRows = Array.isArray(freshRows) ? freshRows : [];
                    const deletedLoaded = Number(scopeRef.current.AutoNumber?.id || 0) === Number(tgt.id);
                    if (deletedLoaded) markCleanOnNextRenderRef.current = true;
                    setScope((prev) => ({
                      ...prev,
                      AutoNumDeleteTarget: null,
                      ...(deletedLoaded
                        ? { AutoNumber: createEmptyAutoNumberEntity(), Location: [], Floors: [] }
                        : {}),
                      SearchResult: nextRows,
                      List: nextRows,
                      ErrorMessage: "Successfully deleted",
                    }));
                    notify(`Deleted ${tgt.description || tgt.name} (#${tgt.id})`, "success");
                  } catch (err: any) {
                    setScope((prev) => ({ ...prev, AutoNumDeleteTarget: null }));
                    notify(err?.message || "Delete failed", "error");
                  } finally {
                    setGridLoading(false);
                  }
                }}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
