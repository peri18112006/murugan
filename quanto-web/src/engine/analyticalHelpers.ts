import { apiClient } from "../api/client";
import type { GridColDef } from "./InfyGridView";
import { exportRowsToCsv } from "../utils/format";

export const ANALYTICAL_CONTROLLER_NAMES = new Set<string>([
  "StockAnalyserController",
  "PurchaseAnalyserController",
  "PurchaseReturnAnalyserController",
  "SalesAnalyserController",
  "SalesCompareAnalyserController",
  "SalesVsPurchaseController",
  "SalesVsStockController",
  "StockMarkerAnalyserController",
  "SalesConversionAnalyserController",
  "ReOrderController",
  "ReportBuilderController",
  "PurchaseBudgetController",
  "PurchasePlannerController",
]);

export const ANALYSER_NINE_CONTROLLERS = new Set<string>([
  "StockAnalyserController",
  "PurchaseAnalyserController",
  "PurchaseReturnAnalyserController",
  "SalesAnalyserController",
  "SalesCompareAnalyserController",
  "SalesVsPurchaseController",
  "SalesVsStockController",
  "StockMarkerAnalyserController",
  "SalesConversionAnalyserController",
]);

export interface AnalyserOptionItem {
  id: number;
  name: string;
  type: number; // 0=Range, 1=String, 2=Long, 3=Date, 4=Decimal
  role: number;
  coption?: string;
  style?: Record<string, string>;
}

const STYLE_UNSELECTED: Record<string, string> = { color: "black", "background-color": "white" };
const STYLE_SELECTED: Record<string, string> = { color: "white", "background-color": "coral", "font-size": "13px" };

export const BASE_ANALYSER_OPTIONS: AnalyserOptionItem[] = [
  { id: 40, name: "AGENT", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 33, name: "BARCODE", type: 1, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 117, name: "BARCODE GROUP", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 202, name: "BARCODED ON", type: 3, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 1, name: "BRAND", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 6, name: "COLOUR", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 49, name: "COMPANY", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 107, name: "DEALER RATE", type: 4, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 108, name: "DEALER RATE RANGE", type: 0, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 11, name: "DESIGN", type: 1, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 14, name: "DISCOUNT RATE", type: 4, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 19, name: "DISCOUNT RATE RANGE", type: 0, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 99, name: "FIT", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 103, name: "GLN NO", type: 1, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 34, name: "HSN CODE", type: 1, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 23, name: "INVOICE DATE", type: 3, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 22, name: "INVOICE NO", type: 1, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 105, name: "ITEM", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 110, name: "JOB WORKER", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 21, name: "LRENTRY NO", type: 1, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 4, name: "MATERIAL", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 3, name: "PATTERN", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 114, name: "PRICE TAG", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 0, name: "PRODUCT", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 98, name: "PRODUCT CODE", type: 1, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 50, name: "PRODUCT GROUP", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 84, name: "PURCHASE DATE", type: 3, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 26, name: "PURCHASE MONTH", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 13, name: "PURCHASE RATE", type: 4, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 18, name: "PURCHASE RATE RANGE", type: 0, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 82, name: "PURCHASE TAX", type: 4, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 25, name: "PURCHASE YEAR", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 39, name: "RETAIL MARGIN RANGE", type: 0, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 38, name: "SALE MARGIN RANGE", type: 0, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 12, name: "SALE RATE", type: 4, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 16, name: "SALE RATE RANGE", type: 0, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 35, name: "SALES TAX", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 8, name: "SECTION", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 125, name: "SHELF AGE RANGE", type: 0, role: 2, style: { ...STYLE_UNSELECTED } },
  { id: 2, name: "SIZE", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 100, name: "SLEEVE", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 94, name: "SOURCE SUPPLIER", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 17, name: "STOCK AGE RANGE", type: 0, role: 2, style: { ...STYLE_UNSELECTED } },
  { id: 10, name: "STOCK LOCATION", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 5, name: "STYLE", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 30, name: "SUPPLIER", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 32, name: "SUPPLIER CITY", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 102, name: "TAX PERCENTAGE", type: 4, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 7, name: "TYPE", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
];

// Exact 62 Sales Analyser categories in original Quanto order
export const SALES_ANALYSER_OPTIONS: AnalyserOptionItem[] = [
  { id: 40, name: "AGENT", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 33, name: "BARCODE", type: 1, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 117, name: "BARCODE GROUP", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 203, name: "BILL DATE", type: 3, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 204, name: "BILL NO", type: 1, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 205, name: "BILL TYPE", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 1, name: "BRAND", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 6, name: "COLOUR", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 49, name: "COMPANY", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 206, name: "COUNTER", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 11, name: "DESIGN", type: 1, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 14, name: "DISCOUNT RATE", type: 4, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 19, name: "DISCOUNT RATE RANGE", type: 0, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 99, name: "FIT", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 207, name: "FLOOR", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 103, name: "GLN NO", type: 1, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 34, name: "HSN CODE", type: 1, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 23, name: "INVOICE DATE", type: 3, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 22, name: "INVOICE NO", type: 1, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 105, name: "ITEM", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 110, name: "JOB WORKER", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 21, name: "LRENTRY NO", type: 1, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 38, name: "MARGIN RANGE", type: 0, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 4, name: "MATERIAL", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 3, name: "PATTERN", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 114, name: "PRICE TAG", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 0, name: "PRODUCT", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 98, name: "PRODUCT CODE", type: 1, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 50, name: "PRODUCT GROUP", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 84, name: "PURCHASE DATE", type: 3, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 26, name: "PURCHASE MONTH", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 13, name: "PURCHASE RATE", type: 4, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 18, name: "PURCHASE RATE RANGE", type: 0, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 25, name: "PURCHASE YEAR", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 39, name: "RETAIL MARGIN RANGE", type: 0, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 208, name: "RETURN REASON", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 209, name: "SALE AREA", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 72, name: "SALE LOCATION", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 210, name: "SALE MONTH", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 211, name: "SALE MONTH DAY", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 212, name: "SALE PRICE", type: 4, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 12, name: "SALE RATE", type: 4, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 16, name: "SALE RATE RANGE", type: 0, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 213, name: "SALE REASON", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 214, name: "SALE WEEK DAY", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 215, name: "SALE YEAR", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 216, name: "SALES MAN", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 35, name: "SALES TAX", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 217, name: "SEASON", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 8, name: "SECTION", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 218, name: "SELLING MODE", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 2, name: "SIZE", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 100, name: "SLEEVE", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 219, name: "SOLD RATE RANGE", type: 0, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 94, name: "SOURCE SUPPLIER", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 17, name: "STOCK AGE RANGE", type: 0, role: 2, style: { ...STYLE_UNSELECTED } },
  { id: 10, name: "STOCK LOCATION", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 5, name: "STYLE", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 30, name: "SUPPLIER", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 32, name: "SUPPLIER CITY", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 102, name: "TAX PERCENTAGE", type: 4, role: 0, style: { ...STYLE_UNSELECTED } },
  { id: 7, name: "TYPE", type: 2, role: 0, style: { ...STYLE_UNSELECTED } },
];

export const ANALYSER_ENDPOINT_MAP: Record<string, { action: string; directType: string; exportTitle: string }> = {
  StockAnalyserController: { action: "StockAnalyser", directType: "STOCKANALYSER", exportTitle: "Stock" },
  PurchaseAnalyserController: { action: "PurchaseAnalyser", directType: "PURCHASEANALYSER", exportTitle: "Purchase Analyser" },
  PurchaseReturnAnalyserController: { action: "PurchaseReturnAnalyser", directType: "PRANALYSER", exportTitle: "Debit Note" },
  SalesAnalyserController: { action: "SalesAnalyser", directType: "SALESANALYSER", exportTitle: "Sales Analyser" },
  SalesCompareAnalyserController: { action: "SalesCompareAnalyser", directType: "SALESCOMPAREANALYSER", exportTitle: "Sales Comparer" },
  SalesVsPurchaseController: { action: "SalesVsPurchaseAnalyser", directType: "SALESVSPURCHASEANALYSER", exportTitle: "Sales Vs Purchase" },
  SalesVsStockController: { action: "SalesVsStockAnalyser", directType: "SALESANALYSER", exportTitle: "Sales Vs Stock" },
  StockMarkerAnalyserController: { action: "StockMarker", directType: "STOCKMARKER", exportTitle: "Stock Marker Analyser" },
  SalesConversionAnalyserController: { action: "ConversionAnalyser", directType: "SALESCONVERSIONANALYSER", exportTitle: "Sales Conversion" },
};

const GROUP_COLUMNS_BASE = [
  { id: "", name: "None" },
  { id: "Product", name: "Product" },
  { id: "Brand", name: "Brand" },
  { id: "Style", name: "Style" },
  { id: "Pattern", name: "Pattern" },
  { id: "Size", name: "Size" },
  { id: "Colour", name: "Colour" },
  { id: "Type", name: "Type" },
  { id: "Fit", name: "Fit" },
  { id: "Sleeve", name: "Sleeve" },
  { id: "Design", name: "Design" },
];

const RB_ATTR_ROWS = [
  { id: 0, name: "PRODUCT", selected: false, role: "ALL", ref: "PRODUCTS" },
  { id: 1, name: "BRAND", selected: false, role: "ALL", ref: "BRAND" },
  { id: 2, name: "SIZE", selected: false, role: "ALL", ref: "SIZE" },
  { id: 3, name: "PATTERN", selected: false, role: "ALL", ref: "PATTERN" },
  { id: 4, name: "MATERIAL", selected: false, role: "ALL", ref: "MATERIAL" },
  { id: 5, name: "STYLE", selected: false, role: "ALL", ref: "STYLE" },
  { id: 6, name: "COLOUR", selected: false, role: "ALL", ref: "COLOUR" },
  { id: 7, name: "TYPE", selected: false, role: "ALL", ref: "TYPE" },
  { id: 8, name: "SECTION", selected: false, role: "ALL", ref: "DIVISION" },
  { id: 11, name: "DESIGN", selected: false, role: "ALL", ref: "" },
  { id: 30, name: "SUPPLIER", selected: false, role: "ALL", ref: "SUPPLIER" },
  { id: 33, name: "BARCODE", selected: false, role: "ALL", ref: "" },
  { id: 34, name: "HSN CODE", selected: false, role: "ALL", ref: "" },
];

const RB_FIELD_ROWS = [
  { id: 41, name: "PURCHASE QTY", selected: false, role: "PURCHASE" },
  { id: 43, name: "PURCHASE VALUE", selected: false, role: "PURCHASE" },
  { id: 42, name: "SALE QTY", selected: false, role: "SALES" },
  { id: 44, name: "SALE VALUE", selected: false, role: "SALES" },
  { id: 63, name: "STOCK QTY", selected: false, role: "STOCK" },
  { id: 64, name: "STOCK VALUE", selected: false, role: "STOCK" },
  { id: 97, name: "STOCK SALE VALUE", selected: false, role: "STOCK" },
  { id: 69, name: "RETURN QTY", selected: false, role: "DEBIT NOTE" },
  { id: 70, name: "RETURN VALUE", selected: false, role: "DEBIT NOTE" },
  { id: 71, name: "MARGIN", selected: false, role: "ALL" },
];

const RB_AGG_ROWS = [
  { id: 1, name: "SUM(QTY)", selected: false },
  { id: 2, name: "SUM(VALUE)", selected: false },
  { id: 3, name: "AVG(RATE)", selected: false },
  { id: 4, name: "COUNT(ITEMS)", selected: false },
];

export function getAnalyticalControllerInitState(controllerName: string, scope: Record<string, any>): Record<string, any> {
  const todayIso = new Date().toISOString().slice(0, 10);

  if (ANALYSER_NINE_CONTROLLERS.has(controllerName)) {
    const baseOpts =
      controllerName === "SalesAnalyserController"
        ? SALES_ANALYSER_OPTIONS
        : controllerName === "StockAnalyserController"
          ? (() => {
              const seen = new Set<number>(BASE_ANALYSER_OPTIONS.map((o) => o.id));
              const extra = SALES_ANALYSER_OPTIONS.filter((o) => !seen.has(o.id));
              return [...BASE_ANALYSER_OPTIONS, ...extra].sort((a, b) => a.name.localeCompare(b.name));
            })()
          : BASE_ANALYSER_OPTIONS;
    return {
      Options: baseOpts.map((o) => ({ ...o, style: { ...STYLE_UNSELECTED } })),
      PrimarySelected: null,
      SecondarySelected: [],
      SecondaryName: [],
      SecondaryCondtions: [],
      Range: null,
      ShowImage: false,
      CanDesignImage: false,
      SupportDesignImage: controllerName === "SalesVsPurchaseController" || controllerName === "SalesVsStockController",
      IsCoverDays: false,
      ReportList: Array.isArray(scope.ReportList) ? scope.ReportList : [],
      SearchResult: [],
      ReportResult: { columns: [], additionalcolumns: [], items: [] },
      GroupResult: { Columns: [], Groups: [], ResultGroups: [], Items: [] },
      ImageResult: { columns: [], additionalcolumns: [], items: [] },
      reportid: 0,
      filter_name: false,
      filter_name_value: "",
      filter_name_style: "fa-plus",
      filter_value: false,
      filter_value_value: "",
      filter_value_style: "fa-plus",
      filter_all_value: true,
      filter_all_style: "fa-asterisk",
      SHOWVALUE: true,
      GroupColumns: [...GROUP_COLUMNS_BASE],
      Report: {
        id: 0,
        Title: "",
        Description: "",
        SecondaryCondtions: [],
        GroupCoumn: "",
        Mode: "Save",
        ResultColumn: { qty: true, value: true, margin: false },
        Column: {
          All: false,
          Product: false,
          Brand: false,
          Style: false,
          Pattern: false,
          Size: false,
          Colour: false,
          Type: false,
          Fit: false,
          Sleeve: false,
          Design: false,
        },
      },
      RowCount: "3",
      ColumnCount: "2",
      DetailPosition: "1",
      ImageMode: "1",
      SearchCondition: {
        reporttype: controllerName === "StockAnalyserController" ? "3" : "1",
        locationid: scope.Location?.[0]?.id || 0,
        warehouselocationid: 1,
        fromdate: todayIso,
        todate: todayIso,
        fromdatecompare: todayIso,
        todatecompare: todayIso,
        PrimaryCondtion: 0,
        PrimaryRange: null,
        SecondaryCondtions: [],
        Columns: [],
        ColumnIndex: [],
        AdditionalColumns: [],
        GroupColumn: "",
        ShowAnalyis: true,
        ShowReport: false,
        ShowGroup: false,
      },
      ReportCondition: {
        Columns: [],
        ColumnIndex: [],
        AdditionalColumns: [],
        GroupColumn: "",
        ResultColumn: { qty: true, value: true, margin: false },
      },
    };
  }

  if (controllerName === "ReOrderController") {
    const todayIso = new Date().toISOString().slice(0, 10);
    const isReportRoute =
      String(scope.Title || "").toLowerCase() === "reorderreport" ||
      (typeof window !== "undefined" && String(window.location.hash || "").toLowerCase().includes("reorderreport"));
    return {
      DisplayMode: "Summary",
      DisplayModeList: [
        { id: "Summary", name: "Summary" },
        { id: "Detail", name: "Detail" },
        { id: "Matrix", name: "Matrix" },
        { id: "Upload", name: "Upload" },
        { id: "Change Matrix", name: "Change Matrix" },
      ],
      PriorityList: [
        { id: 0, name: "Low" },
        { id: 1, name: "Medium" },
        { id: 2, name: "High" },
        { id: 3, name: "Critical" },
      ],
      CoreOptionList: [
        { id: 1, name: "All" },
        { id: 2, name: "Core" },
        { id: 3, name: "Non-Core" },
      ],
      IsReport: isReportRoute,
      IsOnCheck: false,
      ShowReport: isReportRoute,
      ShowSearch: false,
      system_supportglobalcode: false,
      SupportAttributeFilter: false,
      ReOrder: isReportRoute
        ? {
            productid: "",
            locationid: "",
            showall: false,
            sectionid: "",
            brandid: "",
            materialid: "",
            patternid: "",
            styleid: "",
            colorid: "",
            sizeid: "",
            typeid: "",
            salerange: false,
            salefromdate: todayIso,
            saletodate: todayIso,
            isactive: true,
            rules: [],
          }
        : { productid: 0, locationid: 1, counterid: 0, isactive: true, rules: [] },
      rule: {
        id: 0,
        productid: 0,
        supplierid: 0,
        brandid: 0,
        styleid: 0,
        patternid: 0,
        colourid: 0,
        materialid: 0,
        sizeid: 0,
        typeid: 0,
        designid: "",
        fromrate: 0,
        torate: 0,
        minro: 5,
        maxro: 20,
        priority: 1,
        description: "",
        onpurchaseprice: false,
        enable: true,
        isactive: true,
        globalcode: "",
        rangecode: "",
      },
      markeddeleted: [],
      Ranges: [],
      ConfiguredProducts: [],
      MatrixRows: [],
      ReorderResult: [],
      FilterText: "",
    };
  }

  if (controllerName === "ReportBuilderController") {
    return {
      ReportTypes: [
        { code: "SALES", name: "SALES" },
        { code: "STOCK", name: "STOCK" },
        { code: "PURCHASE", name: "PURCHASE" },
        { code: "DEBIT NOTE", name: "DEBIT NOTE" },
      ],
      DateRanges: [
        { code: "TODAY", name: "TODAY" },
        { code: "YESTERDAY", name: "YESTERDAY" },
        { code: "LAST7DAYS", name: "LAST 7 DAYS" },
        { code: "MONTH", name: "THIS MONTH" },
        { code: "LASTMONTH", name: "LAST MONTH" },
        { code: "YEAR", name: "THIS YEAR" },
        { code: "FINYEAR", name: "THIS FIN-YEAR" },
      ],
      reportmode: "STOCK",
      locationid: scope.Location?.[0]?.id || 0,
      fromdate: todayIso,
      todate: todayIso,
      defaultdate: true,
      defaultdatrange: "TODAY",
      reportid: -1,
      ReportList: Array.isArray(scope.ReportList) ? scope.ReportList : [{ id: -1, name: "New Report" }],
      frefattributes: RB_ATTR_ROWS.map((r) => ({ ...r })),
      frefbusiness: RB_FIELD_ROWS.map((r) => ({ ...r })),
      frefaggregate: RB_AGG_ROWS.map((r) => ({ ...r })),
      frefconditions: BASE_ANALYSER_OPTIONS.slice(0, 12).map((o) => ({ id: o.id, name: o.name, selected: false })),
      Options: BASE_ANALYSER_OPTIONS.map((o) => ({ ...o })),
      CurrentOption: { type: 2, defaultdate: true, defaultdatrange: "TODAY" },
      reporttype: 0,
      CreteriaList: [],
      creteriaid: "",
      creteriatext: "",
      creterianumberfrom: "",
      creterianumberto: "",
      creteriadate: todayIso,
      creteriadatefrom: todayIso,
      creteriadateto: todayIso,
      AddedCreteria: [],
      groupcolumn: "",
      allattribute: false,
      allbusiness: false,
      allaggregate: false,
      allsuppliers: false,
      ShowSearchResult: false,
      ShowPivot: false,
      DownloadDumpStatus: "Download Dump",
      currentresult: { columnlist: [], items: [] },
      GroupResult: null,
      GroupColumns: [...GROUP_COLUMNS_BASE],
      selectedcolumn: "",
      igrid: true,
    };
  }

  if (controllerName === "PurchaseBudgetController") {
    const rawPoTypes = Array.isArray(scope.Budgets) && scope.Budgets.length > 0 ? scope.Budgets : scope.POTypes || [];
    const budgets = rawPoTypes.filter((t: any) => t?.additionalinfo?.isonline !== false);
    const managers = Array.isArray(scope.PurchaseManager) ? scope.PurchaseManager : [];
    const prods = Array.isArray(scope.ProductList) && scope.ProductList.length > 0 ? scope.ProductList : scope.Product || [];
    return {
      ReportList: [
        { id: 1, name: "Budget Summary" },
        { id: 2, name: "Manager Summary" },
        { id: 3, name: "Product Summary" },
      ],
      ReportPage: false,
      ProductLoaded: true,
      HasConfig: false,
      Budgets: budgets,
      PurchaseManager: managers,
      ProductList: prods,
      ProductBudget: { budgetid: budgets[0]?.id ?? 0, productid: prods[0]?.id ?? 1 },
      SearchCondition: { reportid: 1, sfrom: todayIso, sto: todayIso, budgetids: [], managerids: [], productids: [] },
      TotalEmployees: [],
      CurrentEmployee: null,
      ModifiedCount: 0,
      ReportResult: [],
    };
  }

  if (controllerName === "PurchasePlannerController") {
    return {
      IsBrandBased: false,
      Options: [
        { id: 0, name: "PRODUCT", selected: false },
        { id: 1, name: "BRAND", selected: true },
        { id: 2, name: "SIZE", selected: false },
        { id: 3, name: "PATTERN", selected: false },
        { id: 4, name: "MATERIAL", selected: false },
        { id: 5, name: "STYLE", selected: false },
        { id: 6, name: "COLOUR", selected: false },
        { id: 7, name: "TYPE", selected: false },
        { id: 8, name: "SECTION", selected: false },
        { id: 11, name: "DESIGN", selected: false },
        { id: 18, name: "PRICE RANGE", selected: false },
        { id: 30, name: "SUPPLIER", selected: false },
      ],
      pricerange: { start: 0, increment: 500, end: 5000 },
      SearchCondition: {
        reporttype: "PRODUCT",
        productid: 0,
        productgroupid: 0,
        brandid: 0,
        sectionid: 0,
        supplierid: 0,
        suppliercityid: 0,
        locationid: 0,
        counterid: 0,
        fromdate: todayIso,
        todate: todayIso,
        primarycolumn: 0,
        secondarycolumn: 2,
        markup: 25,
        plandays: 15,
        rotation: 4,
        rotationdays: "90 days",
        columns: [],
      },
      GroupResult: { Columns: [], Groups: [], ResultGroups: [], Items: [] },
      igrid: null,
    };
  }

  return {};
}

export function resolveAnalyticalGridCols(controllerName: string, lowerId: string, scope: Record<string, any>): GridColDef[] | null {
  // 1. Report / Group View (#gridContainer) on the 9 Analyzers + PurchasePlanner
  if (lowerId === "gridcontainer" && (ANALYSER_NINE_CONTROLLERS.has(controllerName) || controllerName === "PurchasePlannerController")) {
    const grpResult = scope.GroupResult;
    const isGroup =
      controllerName === "PurchasePlannerController" ||
      (Boolean(scope.SearchCondition?.ShowGroup) && Array.isArray(grpResult?.Columns) && grpResult.Columns.length > 0);
    if (isGroup && Array.isArray(grpResult?.Columns)) {
      const cols: any[] = grpResult.Columns.map((c: any) => ({
        kind: "AddSimpleColumn",
        field: `col_${c.Index}`,
        header: c.Header || "Column",
        width: 140,
        format: "",
      }));
      const groups = Array.isArray(grpResult.Groups) ? grpResult.Groups : [];
      for (const g of groups) {
        const hdr = g.Header || "Group";
        if (controllerName === "PurchasePlannerController") {
          cols.push(
            { kind: "AddFormatedColumn", field: `grp_${g.Index}_oqty`, header: `${hdr} Sold`, width: 95, format: "N2", total: true },
            { kind: "AddFormatedColumn", field: `grp_${g.Index}_sqty`, header: `${hdr} Stock`, width: 95, format: "N2", total: true },
            { kind: "AddFormatedColumn", field: `grp_${g.Index}_cqty`, header: `${hdr} Order`, width: 95, format: "N2", total: true }
          );
        } else {
          if (scope.ReportCondition?.ResultColumn?.qty !== false) {
            cols.push({ kind: "AddFormatedColumn", field: `grp_${g.Index}_qty`, header: `${hdr} Qty`, width: 95, format: "N2", total: true });
          }
          if (scope.ReportCondition?.ResultColumn?.value !== false) {
            cols.push({ kind: "AddFormatedColumn", field: `grp_${g.Index}_buyingcost`, header: `${hdr} Val`, width: 105, format: "N2", total: true });
          }
        }
      }
      return cols;
    }

    if (controllerName !== "PurchasePlannerController") {
      const rep = scope.ReportResult || {};
      const colNames: string[] = Array.isArray(rep.columns) ? rep.columns : ["Product", "Brand"];
      const addlCols: any[] = Array.isArray(rep.additionalcolumns) ? rep.additionalcolumns : [];
      const cols: any[] = colNames.map((cn, idx) => ({
        kind: "AddSimpleColumn",
        field: `col_${idx}`,
        header: cn,
        width: 140,
        format: "",
      }));
      for (const ac of addlCols) {
        cols.push({ kind: "AddSimpleColumn", field: `col_${ac.index}`, header: ac.headername, width: 130, format: "" });
      }
      if (scope.ReportCondition?.ResultColumn?.qty !== false) {
        cols.push({ kind: "AddFormatedColumn", field: "qty", header: "Qty", width: 95, format: "N2", total: true });
      }
      if (scope.ReportCondition?.ResultColumn?.value !== false) {
        cols.push(
          { kind: "AddFormatedColumn", field: "buyingcost", header: "Cost Price", width: 110, format: "N2", total: true },
          { kind: "AddSimpleColumn", field: "percentage", header: "%", width: 80, format: "" },
          { kind: "AddFormatedColumn", field: "sellingprice", header: "Sale Price", width: 110, format: "N2", total: true }
        );
      }
      if (scope.ReportCondition?.ResultColumn?.margin) {
        cols.push({ kind: "AddFormatedColumn", field: "margin", header: "Margin", width: 100, format: "N2", total: true });
      }
      return cols;
    }
  }

  // 2. Primary Analyzer #gridResultContainer (9 Analyzers)
  if (lowerId === "gridresultcontainer" && ANALYSER_NINE_CONTROLLERS.has(controllerName)) {
    const baseDesc = { kind: "AddSimpleColumn", field: "name", header: "Description", width: 220, format: "" };
    switch (controllerName) {
      case "StockAnalyserController":
        return [
          baseDesc,
          { kind: "AddFormatedColumn", field: "qty", header: "Qty", width: 95, format: "N2", total: true },
          { kind: "AddFormatedColumn", field: "value", header: "Taxable", width: 110, format: "N2", total: true },
          { kind: "AddFormatedColumn", field: "buyingcost", header: "Cost Price", width: 110, format: "N2", total: true },
          { kind: "AddFormatedColumn", field: "svalue", header: "Sale Taxable", width: 110, format: "N2", total: true },
          { kind: "AddFormatedColumn", field: "sellingprice", header: "Sale Price", width: 110, format: "N2", total: true },
          { kind: "AddSimpleColumn", field: "percentage_str", header: "%", width: 80, format: "" },
          { kind: "AddSimpleColumn", field: "markup_str", header: "Mark UP %", width: 95, format: "" },
          { kind: "AddSimpleColumn", field: "markdown_str", header: "Mark DN %", width: 95, format: "" },
        ];
      case "PurchaseAnalyserController":
        return [
          baseDesc,
          { kind: "AddFormatedColumn", field: "qty", header: "Purchase Qty", width: 100, format: "N2", total: true },
          { kind: "AddFormatedColumn", field: "value", header: "Taxable", width: 105, format: "N2", total: true },
          { kind: "AddFormatedColumn", field: "cvalue", header: "Cost", width: 105, format: "N2", total: true },
          { kind: "AddFormatedColumn", field: "cqty", header: "Stock", width: 95, format: "N2", total: true },
          { kind: "AddFormatedColumn", field: "iqty", header: "Stock Taxable", width: 110, format: "N2", total: true },
          { kind: "AddFormatedColumn", field: "ivalue", header: "Stock Cost", width: 110, format: "N2", total: true },
          { kind: "AddFormatedColumn", field: "svalue", header: "Stock Gross", width: 110, format: "N2", total: true },
          { kind: "AddSimpleColumn", field: "markup_str", header: "Mark Up %", width: 95, format: "" },
        ];
      case "PurchaseReturnAnalyserController":
        return [
          baseDesc,
          { kind: "AddFormatedColumn", field: "qty", header: "Return Qty", width: 100, format: "N2", total: true },
          { kind: "AddFormatedColumn", field: "value", header: "Taxable", width: 105, format: "N2", total: true },
          { kind: "AddFormatedColumn", field: "cvalue", header: "Cost", width: 105, format: "N2", total: true },
          { kind: "AddFormatedColumn", field: "cqty", header: "Stock", width: 95, format: "N2", total: true },
          { kind: "AddFormatedColumn", field: "iqty", header: "Stock Taxable", width: 110, format: "N2", total: true },
          { kind: "AddFormatedColumn", field: "ivalue", header: "Stock Cost", width: 110, format: "N2", total: true },
          { kind: "AddFormatedColumn", field: "svalue", header: "Stock Gross", width: 110, format: "N2", total: true },
        ];
      case "SalesAnalyserController":
        return [
          baseDesc,
          { kind: "AddFormatedColumn", field: "qty", header: "Qty", width: 90, format: "N2", total: true },
          { kind: "AddFormatedColumn", field: "iqty", header: "Taxable", width: 105, format: "N2", total: true },
          { kind: "AddFormatedColumn", field: "value", header: "Sale Value", width: 110, format: "N2", total: true },
          { kind: "AddSimpleColumn", field: "percentage_str", header: "%", width: 75, format: "" },
          { kind: "AddFormatedColumn", field: "ivalue", header: "Stock Taxable", width: 110, format: "N2", total: true },
          { kind: "AddFormatedColumn", field: "cvalue", header: "Stock Cost", width: 105, format: "N2", total: true },
          { kind: "AddSimpleColumn", field: "markup_str", header: "Mark UP %", width: 90, format: "" },
          { kind: "AddSimpleColumn", field: "markdown_str", header: "Mark DN %", width: 90, format: "" },
        ];
      case "SalesCompareAnalyserController":
        return [
          baseDesc,
          { kind: "AddFormatedColumn", field: "qty", header: "P1 Qty", width: 90, format: "N2", total: true },
          { kind: "AddFormatedColumn", field: "value", header: "P1 Value", width: 105, format: "N2", total: true },
          { kind: "AddFormatedColumn", field: "iqty", header: "P1 Cost", width: 100, format: "N2", total: true },
          { kind: "AddFormatedColumn", field: "cqty", header: "P2 Qty", width: 90, format: "N2", total: true },
          { kind: "AddFormatedColumn", field: "cvalue", header: "P2 Value", width: 105, format: "N2", total: true },
          { kind: "AddFormatedColumn", field: "ivalue", header: "P2 Cost", width: 100, format: "N2", total: true },
          { kind: "AddSimpleColumn", field: "percentage_str", header: "%", width: 75, format: "" },
        ];
      case "SalesVsPurchaseController":
        return [
          baseDesc,
          { kind: "AddFormatedColumn", field: "qty", header: "Purch Qty", width: 95, format: "N2", total: true },
          { kind: "AddFormatedColumn", field: "value", header: "Purch Cost", width: 105, format: "N2", total: true },
          { kind: "AddFormatedColumn", field: "rqty", header: "Ret Qty", width: 85, format: "N2", total: true },
          { kind: "AddFormatedColumn", field: "iqty", header: "Sold(P) Qty", width: 95, format: "N2", total: true },
          { kind: "AddFormatedColumn", field: "sqty", header: "Tot Sale Qty", width: 100, format: "N2", total: true },
          { kind: "AddFormatedColumn", field: "svalue", header: "Tot Sale Val", width: 110, format: "N2", total: true },
          { kind: "AddFormatedColumn", field: "cqty", header: "Avail Qty", width: 95, format: "N2", total: true },
          { kind: "AddFormatedColumn", field: "cvalue", header: "Avail Cost", width: 105, format: "N2", total: true },
        ];
      case "SalesVsStockController":
        return [
          baseDesc,
          { kind: "AddFormatedColumn", field: "qty", header: "Sale Qty", width: 95, format: "N2", total: true },
          { kind: "AddFormatedColumn", field: "value", header: "Sale Value", width: 110, format: "N2", total: true },
          { kind: "AddSimpleColumn", field: "percentage_str", header: "%", width: 75, format: "" },
          { kind: "AddFormatedColumn", field: "iqty", header: "Stock Qty", width: 95, format: "N2", total: true },
          { kind: "AddFormatedColumn", field: "ivalue", header: "Stock Cost", width: 105, format: "N2", total: true },
          { kind: "AddFormatedColumn", field: "avalue", header: "Stock Value", width: 105, format: "N2", total: true },
          { kind: "AddSimpleColumn", field: "sellthrough_str", header: "Sell through %", width: 105, format: "" },
        ];
      case "StockMarkerAnalyserController":
        return [
          baseDesc,
          { kind: "AddFormatedColumn", field: "aqty", header: "Marked Qty", width: 95, format: "N2", total: true },
          { kind: "AddFormatedColumn", field: "ivalue", header: "Marked Cost", width: 105, format: "N2", total: true },
          { kind: "AddFormatedColumn", field: "qty", header: "Stock Qty", width: 95, format: "N2", total: true },
          { kind: "AddFormatedColumn", field: "value", header: "Stock Cost", width: 105, format: "N2", total: true },
          { kind: "AddFormatedColumn", field: "cqty", header: "Sale Qty", width: 95, format: "N2", total: true },
          { kind: "AddFormatedColumn", field: "svalue", header: "Sale Price", width: 105, format: "N2", total: true },
        ];
      case "SalesConversionAnalyserController":
        return [
          baseDesc,
          { kind: "AddFormatedColumn", field: "qty", header: "Sale Qty", width: 90, format: "N2", total: true },
          { kind: "AddFormatedColumn", field: "value", header: "Sale", width: 105, format: "N2", total: true },
          { kind: "AddFormatedColumn", field: "cvalue", header: "Cost", width: 100, format: "N2", total: true },
          { kind: "AddSimpleColumn", field: "percentage_str", header: "%", width: 75, format: "" },
          { kind: "AddFormatedColumn", field: "oqty", header: "Open Stk Qty", width: 100, format: "N2", total: true },
          { kind: "AddFormatedColumn", field: "ovalue", header: "Open Cost", width: 105, format: "N2", total: true },
          { kind: "AddFormatedColumn", field: "aqty", header: "Today Qty", width: 95, format: "N2", total: true },
          { kind: "AddFormatedColumn", field: "iqty", header: "Inward Qty", width: 95, format: "N2", total: true },
          { kind: "AddSimpleColumn", field: "markup_str", header: "Mark UP %", width: 90, format: "" },
        ];
    }
  }

  // 3. ReOrderController grids
  if (controllerName === "ReOrderController") {
    if (lowerId === "configcontainer") {
      return [
        { kind: "AddReferenceColumn", field: "supplierid", header: "Supplier", width: 140, format: "", ref: "Supplier" },
        { kind: "AddReferenceColumn", field: "brandid", header: "Brand", width: 110, format: "", ref: "Brand" },
        { kind: "AddReferenceColumn", field: "sizeid", header: "Size", width: 85, format: "", ref: "Sizes" },
        { kind: "AddSimpleColumn", field: "designid", header: "Design", width: 95, format: "" },
        { kind: "AddFormatedColumn", field: "fromrate", header: "From Rate", width: 85, format: "N2" },
        { kind: "AddFormatedColumn", field: "torate", header: "To Rate", width: 85, format: "N2" },
        { kind: "AddFormatedColumn", field: "minro", header: "Min RO", width: 75, format: "N2", total: true },
        { kind: "AddFormatedColumn", field: "maxro", header: "Max RO", width: 75, format: "N2", total: true },
        { kind: "AddButtonColumn", field: "action", header: "Action", width: 70, format: "" },
      ];
    }
    if (lowerId === "gridcontainer") {
      const cols: GridColDef[] = [
        { kind: "AddSimpleColumn", field: "sno", header: "S.No", width: 45, format: "" },
        { kind: "AddReferenceColumn", field: "locationid", header: "Location Name", width: 115, format: "", ref: "Location" },
        { kind: "AddReferenceColumn", field: "supplierid", header: "Supplier Name", width: 115, format: "", ref: "Supplier" },
        { kind: "AddReferenceColumn", field: "productid", header: "Product", width: 115, format: "", ref: "Product" },
        { kind: "AddReferenceColumn", field: "brandid", header: "Brand", width: 80, format: "", ref: "Brand" },
        { kind: "AddReferenceColumn", field: "patternid", header: "Pattern", width: 80, format: "", ref: "Pattern" },
        { kind: "AddReferenceColumn", field: "styleid", header: "Style", width: 80, format: "", ref: "Style" },
        { kind: "AddReferenceColumn", field: "colourid", header: "Colour", width: 80, format: "", ref: "Colors" },
        { kind: "AddReferenceColumn", field: "materialid", header: "Material", width: 80, format: "", ref: "Material" },
        { kind: "AddReferenceColumn", field: "typeid", header: "Type", width: 80, format: "", ref: "TypeList" },
        { kind: "AddReferenceColumn", field: "sizeid", header: "Size", width: 65, format: "", ref: "Sizes" },
        { kind: "AddSimpleColumn", field: "designid", header: "Design No", width: 80, format: "" },
        { kind: "AddSimpleColumn", field: "expect", header: "Stock Range", width: 90, format: "" },
        { kind: "AddSimpleColumn", field: "pricerange", header: "Price Range", width: 90, format: "" },
        { kind: "AddFormatedColumn", field: "retailstock", header: "Stock", width: 75, format: "N2", total: true },
        { kind: "AddFormatedColumn", field: "otherretailstock", header: "Other Store", width: 85, format: "N2", total: true },
        { kind: "AddFormatedColumn", field: "stock", header: "Warehouse", width: 85, format: "N2", total: true },
        { kind: "AddFormatedColumn", field: "shortage", header: "Shortage", width: 72, format: "N2", total: true },
        { kind: "AddFormatedColumn", field: "excess", header: "Excess", width: 68, format: "N2", total: true },
        { kind: "AddFormatedColumn", field: "orderqty", header: "Order Qty", width: 78, format: "N2", total: true },
      ];
      if (scope.ReOrder?.salerange) {
        cols.push({
          kind: "AddFormatedColumn",
          field: Number(scope.ReOrder?.locationid || 0) > 0 ? "sold" : "tsold",
          header: "Sold Qty",
          width: 78,
          format: "N2",
          total: true,
        });
      }
      cols.push(
        { kind: "AddSimpleColumn", field: "status", header: "Priority", width: 78, format: "" },
        { kind: "AddSimpleColumn", field: "stockstatus", header: "Status", width: 78, format: "" }
      );
      return cols;
    }
  }

  // 4. ReportBuilderController grids
  if (controllerName === "ReportBuilderController" && lowerId === "gridcontainer") {
    const colList = Array.isArray(scope.currentresult?.columnlist) ? scope.currentresult.columnlist : [];
    if (colList.length > 0) {
      return colList.map((c: any) => ({
        kind: c.isnumeric ? "AddFormatedColumn" : "AddSimpleColumn",
        field: c.field || `c_${c.index}`,
        header: c.name || "Column",
        width: c.isnumeric ? 110 : 150,
        format: c.isnumeric ? "N2" : "",
        total: Boolean(c.isnumeric),
      }));
    }
    return [
      { kind: "AddSimpleColumn", field: "c_0", header: "Attribute", width: 160, format: "" },
      { kind: "AddFormatedColumn", field: "c_1", header: "Value", width: 120, format: "N2" },
    ];
  }

  // 5. PurchaseBudgetController grids
  if (controllerName === "PurchaseBudgetController") {
    if (lowerId === "sbdggrid") return [{ kind: "AddSimpleColumn", field: "name", header: "Budgets", width: 190, format: "" }];
    if (lowerId === "smnggrid") return [{ kind: "AddSimpleColumn", field: "name", header: "Manager", width: 190, format: "" }];
    if (lowerId === "sprdgrid") return [{ kind: "AddSimpleColumn", field: "name", header: "Products", width: 190, format: "" }];
    if (lowerId === "gridcontainer") {
      return [
        { kind: "AddButtonColumn", field: "action", header: "", width: 55, format: "" },
        { kind: "AddSimpleColumn", field: "name", header: "Manager", width: 170, format: "" },
        { kind: "AddFormatedColumn", field: "budget", header: "Budget", width: 95, format: "N2", total: true },
        { kind: "AddFormatedColumn", field: "alloted", header: "Alloted", width: 95, format: "N2", total: true },
      ];
    }
    if (lowerId === "prdcontainer") {
      return [
        { kind: "AddReferenceColumn", field: "productid", header: "Products", width: 180, format: "", ref: "ProductList" },
        { kind: "AddFormatedColumn", field: "value", header: "Value", width: 95, format: "N2", total: true },
        { kind: "AddFormatedColumn", field: "percentage", header: "%", width: 80, format: "N2", total: true },
      ];
    }
    if (lowerId === "rptcontainer") {
      const rid = Number(scope.SearchCondition?.reportid || 1);
      const base = [{ kind: "AddSimpleColumn", field: "budgetname", header: "Budget", width: 120, format: "" }];
      if (rid >= 2) base.push({ kind: "AddSimpleColumn", field: "employee", header: "Manager", width: 130, format: "" });
      if (rid === 3) base.push({ kind: "AddSimpleColumn", field: "product", header: "Product", width: 140, format: "" });
      return [
        ...base,
        { kind: "AddFormatedColumn", field: "configbudget", header: "Total", width: 95, format: "N2", total: true },
        { kind: "AddFormatedColumn", field: "configbudgetproducts", header: "Products", width: 95, format: "N2", total: true },
        { kind: "AddFormatedColumn", field: "orderqty", header: "Ordered Qty", width: 95, format: "N2", total: true },
        { kind: "AddFormatedColumn", field: "receivedqty", header: "Received Qty", width: 95, format: "N2", total: true },
        { kind: "AddFormatedColumn", field: "ordervalue", header: "Ordered Value", width: 105, format: "N2", total: true },
        { kind: "AddFormatedColumn", field: "purchaseqty", header: "Purchase Qty", width: 95, format: "N2", total: true },
        { kind: "AddFormatedColumn", field: "purchasevalue", header: "Purchase Value", width: 105, format: "N2", total: true },
      ];
    }
  }

  return null;
}

export function resolveAnalyticalGridRows(controllerName: string, lowerId: string, scope: Record<string, any>): any[] {
  if (ANALYSER_NINE_CONTROLLERS.has(controllerName)) {
    if (lowerId === "gridresultcontainer") {
      const raw = Array.isArray(scope.SearchResult) ? scope.SearchResult : [];
      const totVal = raw.reduce((s, r) => s + Number(r.value || 0), 0);
      return raw.map((r: any, idx: number) => {
        const val = Number(r.value || 0);
        const sVal = Number(r.svalue || 0);
        const costU = Number(r.cvalue || r.buyingcost || r.value || 0);
        const sellU = Number(r.sellingprice || r.svalue || r.value || 0);
        const q = Number(r.qty || 0);
        const iq = Number(r.iqty || 0);
        let mkUp = "0%";
        let mkDn = "0%";
        if (costU > 0 && sellU > 0) {
          mkUp = `${(((sellU - costU) / costU) * 100).toFixed(2)}%`;
          mkDn = `${((1 - costU / sellU) * 100).toFixed(2)}%`;
        } else if (sVal > 0 && val > 0) {
          mkUp = `${(((sVal - val) / val) * 100).toFixed(2)}%`;
          mkDn = `${((1 - val / sVal) * 100).toFixed(2)}%`;
        }
        return {
          ...r,
          id: r.id ?? idx + 1,
          percentage_str: totVal > 0 ? `${((val / totVal) * 100).toFixed(2)}%` : "0.00%",
          markup_str: mkUp,
          markdown_str: mkDn,
          sellthrough_str: q + iq > 0 ? `${((q / (q + iq)) * 100).toFixed(2)}%` : "0.00%",
        };
      });
    }
    if (lowerId === "gridcontainer") {
      if (scope.SearchCondition?.ShowGroup && Array.isArray(scope.GroupResult?.Items)) {
        return scope.GroupResult.Items.map((it: any, idx: number) => {
          const flat: Record<string, any> = { id: it.id ?? idx + 1 };
          (it.String || []).forEach((sv: any, sIdx: number) => {
            flat[`col_${sIdx}`] = sv || "Un Assigned";
          });
          (it.GroupValues || []).forEach((gv: any, gIdx: number) => {
            flat[`grp_${gIdx}_qty`] = gv?.qty ?? 0;
            flat[`grp_${gIdx}_buyingcost`] = gv?.buyingcost ?? gv?.value ?? 0;
          });
          return flat;
        });
      }
      const items = Array.isArray(scope.ReportResult?.items) ? scope.ReportResult.items : [];
      const totBuy = items.reduce((s: number, r: any) => s + Number(r.buyingcost || 0), 0);
      return items.map((it: any, idx: number) => {
        const flat: Record<string, any> = {
          ...it,
          id: it.id ?? idx + 1,
          percentage: totBuy > 0 ? `${((Number(it.buyingcost || 0) / totBuy) * 100).toFixed(2)}%` : "0.00%",
          margin: Number((Number(it.svalue || 0) - Number(it.value || 0)).toFixed(2)),
        };
        (it.String || []).forEach((sv: any, sIdx: number) => {
          flat[`col_${sIdx}`] = sv ?? "";
        });
        return flat;
      });
    }
  }

  if (controllerName === "PurchasePlannerController" && lowerId === "gridcontainer") {
    const items = Array.isArray(scope.GroupResult?.Items) ? scope.GroupResult.Items : [];
    return items.map((it: any, idx: number) => {
      const flat: Record<string, any> = { id: it.id ?? idx + 1 };
      (it.String || []).forEach((sv: any, sIdx: number) => {
        flat[`col_${sIdx}`] = sv ?? "";
      });
      (it.GroupValues || []).forEach((gv: any, gIdx: number) => {
        flat[`grp_${gIdx}_oqty`] = gv?.oqty ?? 0;
        flat[`grp_${gIdx}_sqty`] = gv?.sqty ?? 0;
        flat[`grp_${gIdx}_cqty`] = gv?.cqty ?? 0;
      });
      return flat;
    });
  }

  if (controllerName === "ReOrderController") {
    if (lowerId === "configcontainer") return (scope.ReOrder?.rules || []).filter((r: any) => !r.isdeleted);
    if (lowerId === "gridcontainer") return scope.ReorderResult || [];
  }

  if (controllerName === "ReportBuilderController" && lowerId === "gridcontainer") {
    return Array.isArray(scope.currentresult?.items) ? scope.currentresult.items : [];
  }

  if (controllerName === "PurchaseBudgetController") {
    if (lowerId === "sbdggrid") return scope.Budgets || [];
    if (lowerId === "smnggrid") return scope.PurchaseManager || [];
    if (lowerId === "sprdgrid") return scope.ProductList || [];
    if (lowerId === "gridcontainer") return scope.TotalEmployees || [];
    if (lowerId === "prdcontainer") return scope.CurrentEmployee?.budgets || [];
    if (lowerId === "rptcontainer") return scope.ReportResult || [];
  }

  return [];
}

function buildAnalyserFilterList(
  cur: Record<string, any>,
  selectedRowsForCurrent: any[],
  forDialog = false
): { conds: any[]; names: string[]; ids: any[] } {
  const existing = JSON.parse(JSON.stringify(cur.SecondaryCondtions || []));
  const prim = cur.PrimarySelected;
  const selRows = Array.isArray(selectedRowsForCurrent) ? selectedRowsForCurrent : [];
  const ids = selRows.map((r) => r.id ?? r.name);
  const names = selRows.map((r) => r.name);
  if (prim && ids.length > 0) {
    const cond: any = {
      option: prim.id,
      type: prim.type,
      typeName: prim.name,
      primary: prim,
      range: cur.Range,
      nameList: names,
      customoption: prim.coption,
      ShowColumn: forDialog ? false : undefined,
    };
    if (prim.type === 3) cond.dateList = ids;
    else if (prim.type === 2) cond.longList = ids;
    else cond.stringList = ids;
    const dupIdx = existing.findIndex((c: any) => Number(c.option) === Number(prim.id));
    if (dupIdx >= 0) {
      existing[dupIdx] = cond;
    } else {
      existing.push(cond);
    }
  }
  return { conds: existing, names, ids };
}

// Track latest in-flight request sequence per controller to prevent stale responses overwriting newer selections
const _analyserReqSeq: Record<string, number> = {};

export async function dispatchAnalyticalAction(
  controllerName: string,
  shortFn: string,
  args: any[],
  localVars: Record<string, any>,
  cur: Record<string, any>,
  setScope: React.Dispatch<React.SetStateAction<Record<string, any>>>,
  notify: (msg: string, kind?: "success" | "error" | "info") => void,
  setGridLoading: (v: boolean) => void,
  getSelectedRows: (gridId?: string) => any[],
  setActiveDialogId: (id: string | null) => void,
  navigate: (to: string) => void
): Promise<boolean> {
  // === GROUP A: 9 Analyzers ===
  if (ANALYSER_NINE_CONTROLLERS.has(controllerName)) {
    const meta = ANALYSER_ENDPOINT_MAP[controllerName];

    const runSearch = async (overrideCur?: Record<string, any>) => {
      const stateToSend = overrideCur || cur;
      const prim = stateToSend.PrimarySelected;
      if (!prim) return;
      const seqId = (_analyserReqSeq[controllerName] || 0) + 1;
      _analyserReqSeq[controllerName] = seqId;
      setGridLoading(true);
      try {
        const condPayload = {
          ...(stateToSend.SearchCondition || {}),
          PrimaryCondtion: prim.id,
          CustomOption: prim.coption,
          PrimaryRange: stateToSend.Range,
          SecondaryCondtions: stateToSend.SecondaryCondtions || [],
          isreport: false,
        };
        const res: any = await apiClient.quantoService("AnalyserService", meta.action, { item: condPayload });
        if (_analyserReqSeq[controllerName] !== seqId) return;
        const rows = Array.isArray(res) ? res : [];
        if (rows.length === 0) notify("No Results Found.", "info");
        setScope((prev) => ({
          ...prev,
          ShowImage: prim.name === "BARCODE",
          SearchResult: rows,
          filter_name_value: "",
          filter_value_value: "",
        }));
      } catch (e: any) {
        if (_analyserReqSeq[controllerName] !== seqId) return;
        notify(e?.message || "Analyser query failed", "error");
      } finally {
        if (_analyserReqSeq[controllerName] === seqId) {
          setGridLoading(false);
        }
      }
    };

    if (shortFn === "headerclick") {
      const target = String(args[0] || "filter_name");
      if (target === "filter_name") {
        setScope((prev) => ({
          ...prev,
          filter_name: !prev.filter_name,
          filter_name_style: !prev.filter_name ? "fa-minus" : "fa-plus",
          filter_name_value: "",
        }));
      } else if (target === "filter_value") {
        setScope((prev) => ({
          ...prev,
          filter_value: !prev.filter_value,
          filter_value_style: !prev.filter_value ? "fa-minus" : "fa-plus",
          filter_value_value: "",
        }));
      }
      return true;
    }

    if (shortFn === "selected") {
      const item: AnalyserOptionItem = args[0] || localVars.item;
      if (!item) return true;
      if (item.id === 10 && String(cur.SearchCondition?.reporttype) === "0") {
        notify("Warehouse Don't have stock location.", "info");
        return true;
      }
      const selRows = getSelectedRows("gridresultcontainer");
      let nextSecondary = [...(cur.SecondaryCondtions || [])];
      if (cur.PrimarySelected && selRows.length > 0 && cur.PrimarySelected.id !== item.id) {
        nextSecondary = buildAnalyserFilterList(cur, selRows).conds;
      }
      if (item.type === 0 && !args[1]) {
        const defaultTxt =
          item.id === 17 || item.id === 125
            ? "0-30-180"
            : item.id === 38 || item.id === 39
              ? "0-10-100"
              : "0-500-5000";
        setScope((prev) => ({
          ...prev,
          PendingRangeItem: item,
          PendingSecondary: nextSecondary,
          RangePromptText: defaultTxt,
          RangePromptOpen: true,
        }));
        return true;
      }
      const nextRange = args[1] || null;
      const updatedOptions = (cur.Options || []).map((o: any) => ({
        ...o,
        style: o.id === item.id ? { ...STYLE_SELECTED } : { ...STYLE_UNSELECTED },
      }));
      const nextState = {
        ...cur,
        Options: updatedOptions,
        PrimarySelected: item,
        Range: nextRange,
        SecondaryCondtions: nextSecondary,
      };
      setScope((prev) => ({
        ...prev,
        ...nextState,
        RangePromptOpen: false,
      }));
      await runSearch(nextState);
      return true;
    }

    if (shortFn === "ConfirmRange") {
      const item: AnalyserOptionItem = cur.PendingRangeItem;
      if (!item) {
        setScope((prev) => ({ ...prev, RangePromptOpen: false }));
        return true;
      }
      const rawTxt = String(cur.RangePromptText || "").trim();
      const dashParts = rawTxt.split("-");
      const commaParts = rawTxt.split(",");
      const parsedRange =
        dashParts.length === 3
          ? { start: Number(dashParts[0]) || 0, incrementor: Math.max(1, Number(dashParts[1]) || 500), end: Number(dashParts[2]) || 5000 }
          : commaParts.length >= 2
            ? { start: 0, incrementor: 0, end: 0, direct: rawTxt }
            : { start: 0, incrementor: 500, end: 5000 };
      const updatedOptions = (cur.Options || []).map((o: any) => ({
        ...o,
        style: o.id === item.id ? { ...STYLE_SELECTED } : { ...STYLE_UNSELECTED },
      }));
      const nextState = {
        ...cur,
        Options: updatedOptions,
        PrimarySelected: item,
        Range: parsedRange,
        SecondaryCondtions: cur.PendingSecondary || cur.SecondaryCondtions || [],
      };
      setScope((prev) => ({
        ...prev,
        ...nextState,
        RangePromptOpen: false,
      }));
      await runSearch(nextState);
      return true;
    }

    if (shortFn === "history") {
      const histItem = args[0] ?? localVars.item;
      const histIdx = Number(args[1] ?? localVars.$index ?? -1);
      if (!histItem) {
        await dispatchAnalyticalAction(controllerName, "Clear", [], localVars, cur, setScope, notify, setGridLoading, getSelectedRows, setActiveDialogId, navigate);
        return true;
      }
      const nextSecondary = (cur.SecondaryCondtions || []).slice(0, Math.max(0, histIdx));
      const prim = histItem.primary || (cur.Options || []).find((o: any) => o.id === histItem.option);
      const updatedOptions = (cur.Options || []).map((o: any) => ({
        ...o,
        style: prim && o.id === prim.id ? { ...STYLE_SELECTED } : { ...STYLE_UNSELECTED },
      }));
      const nextState = {
        ...cur,
        Options: updatedOptions,
        PrimarySelected: prim,
        SecondaryCondtions: nextSecondary,
        Range: histItem.range || null,
        SearchCondition: { ...(cur.SearchCondition || {}), ShowAnalyis: true, ShowReport: false, ShowGroup: false },
      };
      setScope((prev) => ({ ...prev, ...nextState }));
      await runSearch(nextState);
      return true;
    }

    if (shortFn === "Search" || shortFn === "LoadSales") {
      if (!cur.PrimarySelected) {
        const firstOpt = (cur.Options || [])[0];
        if (firstOpt) {
          return dispatchAnalyticalAction(controllerName, "selected", [firstOpt], localVars, cur, setScope, notify, setGridLoading, getSelectedRows, setActiveDialogId, navigate);
        }
      }
      await runSearch();
      return true;
    }

    if (shortFn === "Clear") {
      setScope((prev) => ({
        ...prev,
        ...getAnalyticalControllerInitState(controllerName, prev),
        ReportList: prev.ReportList || [],
      }));
      return true;
    }

    if (shortFn === "StepBack") {
      const sec = Array.isArray(cur.SecondaryCondtions) ? [...cur.SecondaryCondtions] : [];
      if (sec.length === 0) {
        return dispatchAnalyticalAction(controllerName, "Back", [], localVars, cur, setScope, notify, setGridLoading, getSelectedRows, setActiveDialogId, navigate);
      }
      const popped = sec.pop();
      const prim = popped?.primary || (cur.Options || []).find((o: any) => o.id === popped?.option) || cur.PrimarySelected;
      const updatedOptions = (cur.Options || []).map((o: any) => ({
        ...o,
        style: prim && o.id === prim.id ? { ...STYLE_SELECTED } : { ...STYLE_UNSELECTED },
      }));
      const nextState = {
        ...cur,
        Options: updatedOptions,
        PrimarySelected: prim,
        SecondaryCondtions: sec,
        Range: popped?.range || null,
        SearchCondition: { ...(cur.SearchCondition || {}), ShowAnalyis: true, ShowReport: false, ShowGroup: false },
      };
      setScope((prev) => ({ ...prev, ...nextState }));
      await runSearch(nextState);
      return true;
    }

    if (shortFn === "Back") {
      setScope((prev) => ({
        ...prev,
        SearchCondition: { ...(prev.SearchCondition || {}), ShowAnalyis: true, ShowReport: false, ShowGroup: false },
      }));
      return true;
    }

    if (shortFn === "ShowSaveDialog") {
      const selRows = getSelectedRows("gridresultcontainer");
      const existingReport = args[0];
      const { conds } = buildAnalyserFilterList(cur, selRows, true);
      const groupCols = [...GROUP_COLUMNS_BASE];
      for (const c of conds) {
        if (!GROUP_COLUMNS_BASE.some((g) => g.id.toLowerCase() === String(c.typeName || "").toLowerCase())) {
          groupCols.push({ id: `$${c.typeName}`, name: c.typeName });
        }
      }
      setScope((prev) => ({
        ...prev,
        SecondaryCondtions: conds,
        GroupColumns: groupCols,
        Report: existingReport
          ? { ...existingReport, SecondaryCondtions: existingReport.SecondaryCondtions || conds }
          : {
              id: 0,
              Title: "",
              Description: "",
              SecondaryCondtions: conds,
              GroupCoumn: "",
              Mode: "Save",
              ResultColumn: { qty: true, value: true, margin: false },
              Column: { All: false, Product: true, Brand: true, Style: false, Pattern: false, Size: false, Colour: false, Type: false, Fit: false, Sleeve: false, Design: false },
            },
      }));
      setActiveDialogId("SaveReport");
      return true;
    }

    if (shortFn === "ShowImageDialog") {
      const selRows = getSelectedRows("gridresultcontainer");
      const { conds } = buildAnalyserFilterList(cur, selRows, true);
      setScope((prev) => ({ ...prev, SecondaryCondtions: conds }));
      setActiveDialogId("ImageReport");
      return true;
    }

    if (shortFn === "SelectAll") {
      const checked = Boolean(args[0] ?? cur.Report?.Column?.All);
      setScope((prev) => ({
        ...prev,
        Report: {
          ...(prev.Report || {}),
          Column: {
            All: checked,
            Product: checked,
            Brand: checked,
            Style: checked,
            Pattern: checked,
            Size: checked,
            Colour: checked,
            Type: checked,
            Fit: checked,
            Sleeve: checked,
            Design: checked,
          },
        },
      }));
      return true;
    }

    if (shortFn === "DeleteItem") {
      const target = args[0] || localVars.item;
      setScope((prev) => ({
        ...prev,
        SecondaryCondtions: (prev.SecondaryCondtions || []).filter((x: any) => x !== target),
        Report: {
          ...(prev.Report || {}),
          SecondaryCondtions: (prev.Report?.SecondaryCondtions || []).filter((x: any) => x !== target),
        },
      }));
      return true;
    }

    if (shortFn === "Save") {
      const rpt = {
        ...(cur.Report || {}),
        reporttype: cur.SearchCondition?.reporttype,
        PrimaryCondtion: cur.PrimarySelected?.id ?? 0,
        PrimaryRange: cur.Range,
        SecondaryCondtions: cur.SecondaryCondtions || cur.Report?.SecondaryCondtions || [],
      };
      if (!String(rpt.Title || "").trim()) {
        notify("Please enter a Report Title", "error");
        return true;
      }
      try {
        const saved: any = await apiClient.quantoService("ReferencelistService", "SaveDirect", {
          Item: {
            id: rpt.id || 0,
            type: meta.directType,
            name: rpt.Title,
            code: meta.directType,
            data: JSON.stringify(rpt),
          },
        });
        setScope((prev) => {
          const list = [...(prev.ReportList || [])];
          const idx = list.findIndex((x: any) => String(x.id) === String(saved.id));
          if (idx >= 0) list[idx] = saved;
          else list.push(saved);
          return { ...prev, ReportList: list, reportid: saved.id };
        });
        setActiveDialogId(null);
        notify("Saved Successfully.!", "success");
      } catch (e: any) {
        notify(e?.message || "Save failed", "error");
      }
      return true;
    }

    if (shortFn === "Delete") {
      const rid = Number(cur.Report?.id || cur.reportid || 0);
      if (rid > 0) {
        await apiClient.quantoService("ReferencelistService", "Delete", { Item: { id: rid } });
        setScope((prev) => ({
          ...prev,
          ReportList: (prev.ReportList || []).filter((x: any) => Number(x.id) !== rid),
          reportid: 0,
        }));
        setActiveDialogId(null);
        notify("Deleted Successfully.!", "info");
      }
      return true;
    }

    if (shortFn === "ShowCurrentReport") {
      const found = (cur.ReportList || []).find((x: any) => Number(x.id) === Number(cur.reportid));
      if (!found?.data) {
        notify("Please select a saved report", "info");
        return true;
      }
      const parsed = JSON.parse(found.data);
      const prim = (cur.Options || []).find((o: any) => o.id === parsed.PrimaryCondtion) || cur.Options?.[0];
      const updatedOptions = (cur.Options || []).map((o: any) => ({
        ...o,
        style: prim && o.id === prim.id ? { ...STYLE_SELECTED } : { ...STYLE_UNSELECTED },
      }));
      const nextState = {
        ...cur,
        Options: updatedOptions,
        PrimarySelected: prim,
        Range: parsed.PrimaryRange || null,
        SecondaryCondtions: parsed.SecondaryCondtions || [],
        SearchCondition: {
          ...(cur.SearchCondition || {}),
          reporttype: parsed.reporttype != null ? String(parsed.reporttype) : cur.SearchCondition?.reporttype,
        },
      };
      setScope((prev) => ({ ...prev, ...nextState }));
      await runSearch(nextState);
      return true;
    }

    if (shortFn === "ShowReport") {
      const rpt = cur.Report || {};
      const colFlags = rpt.Column || {};
      const cols: string[] = [];
      for (const k of ["Product", "Brand", "Style", "Pattern", "Size", "Colour", "Fit", "Sleeve", "Type", "Design"]) {
        if (colFlags[k]) cols.push(k);
      }
      if (cols.length === 0) cols.push("Product", "Brand");
      const addlCols = (cur.SecondaryCondtions || []).filter((x: any) => x.ShowColumn).map((x: any) => x.typeName);
      const grpCol = String(rpt.GroupCoumn || "").trim();
      const repCond = {
        ...(cur.SearchCondition || {}),
        Columns: cols,
        ColumnIndex: cols.map((_, i) => i),
        GroupColumn: grpCol,
        ResultColumn: rpt.ResultColumn || { qty: true, value: true, margin: false },
        AdditionalColumns: addlCols,
        PrimaryCondtion: cur.PrimarySelected?.id ?? 0,
        PrimaryRange: cur.Range,
        SecondaryCondtions: cur.SecondaryCondtions || [],
        isreport: true,
      };
      setGridLoading(true);
      try {
        const res: any = await apiClient.quantoService("AnalyserService", meta.action, { item: repCond });
        setActiveDialogId(null);
        if (grpCol) {
          setScope((prev) => ({
            ...prev,
            ReportCondition: repCond,
            GroupResult: res,
            SearchCondition: { ...(prev.SearchCondition || {}), ShowReport: false, ShowAnalyis: false, ShowGroup: true },
          }));
        } else {
          setScope((prev) => ({
            ...prev,
            ReportCondition: repCond,
            ReportResult: res,
            GroupResult: { Columns: [], Groups: [], ResultGroups: [], Items: [] },
            SearchCondition: { ...(prev.SearchCondition || {}), ShowReport: true, ShowAnalyis: false, ShowGroup: false },
          }));
        }
      } catch (e: any) {
        notify(e?.message || "Report generation failed", "error");
      } finally {
        setGridLoading(false);
      }
      return true;
    }

    if (shortFn === "DownloadReport") {
      const pdfId: any = await apiClient.quantoService("AnalyserService", "ImagePDFGeneration", { item: cur.Report || {} });
      window.open(`/api/quanto/service/AnalyserService/ImagePDFGeneration/${pdfId}`, "_blank");
      return true;
    }

    if (shortFn === "closeThisDialog") {
      setActiveDialogId(null);
      return true;
    }

    if (shortFn === "SortField") {
      const field = String(args[0] || "value");
      setScope((prev) => ({
        ...prev,
        SearchResult: [...(prev.SearchResult || [])].sort((a: any, b: any) => Number(b[field] || 0) - Number(a[field] || 0)),
      }));
      return true;
    }

    if (shortFn === "exporttoExcel" || shortFn === "exportExcel") {
      const title = String(args[1] || meta.exportTitle || "Analyser").replace(/\s+/g, "_");
      const inReportView = Boolean(cur.SearchCondition?.ShowReport || cur.SearchCondition?.ShowGroup);
      const gridId = inReportView ? "gridcontainer" : "gridresultcontainer";
      const cols = resolveAnalyticalGridCols(controllerName, gridId, cur) || [];
      const rows = resolveAnalyticalGridRows(controllerName, gridId, cur);
      exportRowsToCsv(
        `${title}.csv`,
        cols.map((c: any) => c.header || c.field),
        rows.map((r: any) => cols.map((c: any) => r[c.field] ?? ""))
      );
      notify(`Exported ${rows.length} row(s) to ${title}.csv`, "success");
      return true;
    }
  }

  // === GROUP B: ReOrderController ===
  if (controllerName === "ReOrderController") {
    if (shortFn === "ModeChanged") {
      if (cur.DisplayMode === "Change Matrix") {
        notify("Matrix configuration ready for selected Product & Location", "info");
      }
      return true;
    }
    if (shortFn === "SearchRO") {
      const pid = Number(args[0] ?? cur.ReOrder?.productid ?? 0);
      const lid = Number(args[1] ?? cur.ReOrder?.locationid ?? 1);
      if (!pid) return true;
      setGridLoading(true);
      try {
        const res: any = await apiClient.quantoService("ReorderrulesService", "Search", { Item: { productid: pid, locationid: lid } });
        setScope((prev) => ({ ...prev, ReOrder: { ...(prev.ReOrder || {}), productid: pid, locationid: lid, rules: Array.isArray(res) ? res : [] } }));
      } finally {
        setGridLoading(false);
      }
      return true;
    }
    if (shortFn === "SearchReorders") {
      setGridLoading(true);
      try {
        const res: any = await apiClient.quantoService("ReorderrulesService", "SearchConfiguredProducts", { Item: { locationid: cur.ReOrder?.locationid || 0 } });
        setScope((prev) => ({ ...prev, ConfiguredProducts: Array.isArray(res) ? res : [] }));
        notify(`Found ${Array.isArray(res) ? res.length : 0} configured product(s)`, "info");
      } finally {
        setGridLoading(false);
      }
      return true;
    }
    if (shortFn === "Add") {
      if (!cur.ReOrder?.productid) {
        notify("Please select a Product first", "error");
        return true;
      }
      const nextRule = { ...(cur.rule || {}), id: 0, productid: cur.ReOrder.productid, locationid: cur.ReOrder.locationid || 1 };
      setScope((prev) => ({
        ...prev,
        ReOrder: { ...(prev.ReOrder || {}), rules: [...(prev.ReOrder?.rules || []), nextRule] },
      }));
      notify("Reorder rule added — click Save All to persist", "info");
      return true;
    }
    if (shortFn === "ManageItem" && args[0] === "Delete") {
      const row = args[1] || localVars.row;
      setScope((prev) => ({
        ...prev,
        markeddeleted: row?.id > 0 ? [...(prev.markeddeleted || []), row.id] : prev.markeddeleted || [],
        ReOrder: { ...(prev.ReOrder || {}), rules: (prev.ReOrder?.rules || []).filter((x: any) => x !== row) },
      }));
      return true;
    }
    if (shortFn === "Save" || shortFn === "SaveMatrix") {
      try {
        const res: any = await apiClient.quantoService("ReorderrulesService", "SaveAll", {
          Item: { ...(cur.ReOrder || {}), deleted: cur.markeddeleted || [] },
        });
        setScope((prev) => ({ ...prev, markeddeleted: [], ReOrder: { ...(prev.ReOrder || {}), rules: res?.rules || prev.ReOrder?.rules || [] } }));
        notify("Re Order Saved Successfully.!", "success");
      } catch (e: any) {
        notify(e?.message || "Save failed", "error");
      }
      return true;
    }
    if (shortFn === "Report" || shortFn === "ReportItems") {
      setGridLoading(true);
      try {
        const ro = cur.ReOrder || {};
        const ep = shortFn === "ReportItems" ? "ReportItems" : "Report";
        const fromCheckBtn = Boolean(args[2]);
        const reqItem = {
          productid: Number((args[0] !== undefined ? args[0] : ro.productid) || 0),
          locationid: Number((args[1] !== undefined ? args[1] : ro.locationid) || 0),
          sectionid: Number(ro.sectionid || 0),
          brandid: Number(ro.brandid || 0),
          materialid: Number(ro.materialid || 0),
          patternid: Number(ro.patternid || 0),
          styleid: Number(ro.styleid || 0),
          colourid: Number(ro.colorid || ro.colourid || 0),
          sizeid: Number(ro.sizeid || 0),
          typeid: Number(ro.typeid || 0),
          showall: Boolean(ro.showall),
          salerange: Boolean(ro.salerange),
          salefromdate: ro.salefromdate || "",
          saletodate: ro.saletodate || "",
        };
        const res: any = await apiClient.quantoService("ReorderrulesService", ep, {
          Item: reqItem,
        });
        const list = (Array.isArray(res) ? res : []).map((r: any, idx: number) => ({
          ...r,
          sno: r.sno ?? idx + 1,
        }));
        setScope((prev) => ({
          ...prev,
          ReorderResult: list,
          ShowReport: true,
          IsOnCheck: fromCheckBtn ? true : Boolean(prev.IsOnCheck),
        }));
      } catch (e: any) {
        notify(e?.message || "Failed to load reorder status", "error");
      } finally {
        setGridLoading(false);
      }
      return true;
    }
    if (shortFn === "Back") {
      setScope((prev) => ({ ...prev, ShowReport: false, IsOnCheck: false }));
      return true;
    }
    if (shortFn === "Convert2PO") {
      const rows = getSelectedRows("gridcontainer");
      const sel = (rows.length > 0 ? rows : cur.ReorderResult || []).filter((x: any) => Number(x.orderqty || 0) > 0);
      if (sel.length === 0) {
        notify("No reorder items with Order Qty > 0", "info");
      } else {
        notify(`Prepared ${sel.length} reorder item(s) for PO Builder`, "success");
      }
      navigate("/POBuilder");
      return true;
    }
    if (shortFn === "exportExcel") {
      const gridId = cur.ShowReport ? "gridcontainer" : "configcontainer";
      const fileBase = String(args[1] || (cur.ShowReport ? "reorder" : "configuration"));
      const cols = resolveAnalyticalGridCols(controllerName, gridId, cur) || [];
      const rows = resolveAnalyticalGridRows(controllerName, gridId, cur);
      exportRowsToCsv(`${fileBase}.csv`, cols.map((c: any) => c.header), rows.map((r: any) => cols.map((c: any) => r[c.field] ?? "")));
      notify(`Exported ${rows.length} row(s)`, "success");
      return true;
    }
  }

  // === GROUP C: ReportBuilderController ===
  if (controllerName === "ReportBuilderController") {
    if (shortFn === "reportmodechanged") {
      const mode = String(cur.reportmode || "STOCK").toUpperCase();
      setScope((prev) => ({
        ...prev,
        frefbusiness: RB_FIELD_ROWS.filter((f) => f.role === "ALL" || f.role === mode).map((f) => ({ ...f })),
      }));
      return true;
    }
    if (shortFn === "SelectAll") {
      const targetArrName = args[0] === cur.frefattributes ? "frefattributes" : args[0] === cur.frefbusiness ? "frefbusiness" : args[0] === cur.frefaggregate ? "frefaggregate" : "frefconditions";
      const checked = Boolean(args[1]);
      setScope((prev) => ({
        ...prev,
        [targetArrName]: (prev[targetArrName] || []).map((x: any) => ({ ...x, selected: checked })),
      }));
      return true;
    }
    if (shortFn === "ChangeCreteriaList") {
      const optId = Number(args[0] ?? cur.reporttype ?? 0);
      const opt = (cur.Options || []).find((o: any) => o.id === optId) || { id: optId, name: "OPTION", type: 1 };
      let list: any[] = [];
      if (opt.name === "PRODUCT") list = cur.Product || [];
      else if (opt.name === "BRAND") list = cur.Brand || [];
      else if (opt.name === "SIZE") list = cur.Sizes || [];
      else if (opt.name === "SUPPLIER") list = cur.Suppliers || [];
      else if (opt.name === "STOCK LOCATION" || opt.name === "LOCATION") list = cur.Location || [];
      setScope((prev) => ({
        ...prev,
        CurrentOption: { ...opt, defaultdate: true, defaultdatrange: "TODAY" },
        CreteriaList: list,
      }));
      return true;
    }
    if (shortFn === "Add") {
      const opt = cur.CurrentOption || { id: 0, name: "FILTER", type: 1 };
      let valLabel = cur.creteriatext || "";
      if (opt.type === 2) {
        const hit = (cur.CreteriaList || []).find((x: any) => String(x.id) === String(cur.creteriaid));
        valLabel = hit?.name || String(cur.creteriaid || "");
      } else if (opt.type === 4) {
        valLabel = `${cur.creterianumberfrom || 0} - ${cur.creterianumberto || 0}`;
      }
      setScope((prev) => ({
        ...prev,
        AddedCreteria: [...(prev.AddedCreteria || []), { option: opt.id, type: opt.type, display: `${opt.name}: ${valLabel}`, value: valLabel }],
      }));
      return true;
    }
    if (shortFn === "ManageItem" && args[0] === "Delete") {
      const item = args[1] || localVars.item;
      setScope((prev) => ({ ...prev, AddedCreteria: (prev.AddedCreteria || []).filter((x: any) => x !== item) }));
      return true;
    }
    if (shortFn === "GenerateReport" || shortFn === "Load") {
      if (!cur.reportmode) {
        notify("Please select a Source", "error");
        return true;
      }
      setGridLoading(true);
      try {
        const attrs = (cur.frefattributes || []).filter((x: any) => x.selected).map((x: any) => x.name);
        const fields = (cur.frefbusiness || []).filter((x: any) => x.selected).map((x: any) => x.name);
        const aggs = (cur.frefaggregate || []).filter((x: any) => x.selected).map((x: any) => x.name);
        const res: any = await apiClient.quantoService("AnalyserService", "GenerateReportBuilder", {
          item: {
            reportmode: cur.reportmode,
            locationid: cur.locationid,
            fromdate: cur.fromdate,
            todate: cur.todate,
            attributes: attrs,
            fields,
            aggregators: aggs,
            criteria: cur.AddedCreteria || [],
          },
        });
        setScope((prev) => ({ ...prev, currentresult: res, ShowSearchResult: true, ShowPivot: false }));
      } catch (e: any) {
        notify(e?.message || "Report Builder query failed", "error");
      } finally {
        setGridLoading(false);
      }
      return true;
    }
    if (shortFn === "Pivot" || shortFn === "DynamicPivot") {
      setScope((prev) => ({ ...prev, ShowPivot: !prev.ShowPivot }));
      notify(cur.ShowPivot ? "Switched to table view" : "Pivot matrix enabled", "info");
      return true;
    }
    if (shortFn === "Save" || shortFn === "ShowSaveDialog") {
      const title = window.prompt("Enter Report Name:", "Custom Report") || "";
      if (!title.trim()) return true;
      const cfg = {
        reportmode: cur.reportmode,
        attributes: cur.frefattributes,
        fields: cur.frefbusiness,
        aggregators: cur.frefaggregate,
        criteria: cur.AddedCreteria,
      };
      const saved: any = await apiClient.quantoService("ReferencelistService", "SaveDirect", {
        Item: { id: Number(cur.reportid) > 0 ? Number(cur.reportid) : 0, type: "REPORTBUILDER", name: title.trim(), code: "REPORTBUILDER", data: JSON.stringify(cfg) },
      });
      setScope((prev) => ({
        ...prev,
        ReportList: [...(prev.ReportList || []).filter((x: any) => x.id !== saved.id), saved],
        reportid: saved.id,
      }));
      notify("Report configuration saved", "success");
      return true;
    }
    if (shortFn === "LoadReport") {
      const found = (cur.ReportList || []).find((x: any) => Number(x.id) === Number(cur.reportid));
      if (found?.data) {
        const d = JSON.parse(found.data);
        setScope((prev) => ({
          ...prev,
          reportmode: d.reportmode || prev.reportmode,
          frefattributes: d.attributes || prev.frefattributes,
          frefbusiness: d.fields || prev.frefbusiness,
          frefaggregate: d.aggregators || prev.frefaggregate,
          AddedCreteria: d.criteria || [],
        }));
        notify(`Loaded "${found.name}"`, "info");
      }
      return true;
    }
    if (shortFn === "DeleteReport") {
      const rid = Number(cur.reportid || 0);
      if (rid > 0) {
        await apiClient.quantoService("ReferencelistService", "Delete", { Item: { id: rid } });
        setScope((prev) => ({ ...prev, ReportList: (prev.ReportList || []).filter((x: any) => Number(x.id) !== rid), reportid: -1 }));
        notify("Deleted report configuration", "info");
      }
      return true;
    }
    if (shortFn === "DownloadDump") {
      await apiClient.quantoService("AnalyserService", "ProcessReportBuilder", { item: { reportmode: cur.reportmode } });
      setScope((prev) => ({ ...prev, DownloadDumpStatus: "Dump Ready" }));
      notify("Data dump processed", "success");
      return true;
    }
    if (shortFn === "exporttoExcel") {
      const cols = resolveAnalyticalGridCols(controllerName, "gridcontainer", cur) || [];
      const rows = resolveAnalyticalGridRows(controllerName, "gridcontainer", cur);
      exportRowsToCsv("report_builder.csv", cols.map((c: any) => c.header), rows.map((r: any) => cols.map((c: any) => r[c.field] ?? "")));
      return true;
    }
  }

  // === GROUP D1: PurchaseBudgetController ===
  if (controllerName === "PurchaseBudgetController") {
    if (shortFn === "Search") {
      const bid = Number(cur.ProductBudget?.budgetid ?? 0);
      setGridLoading(true);
      try {
        const res: any = await apiClient.quantoService("PurchasebudgetService", "Search", { item: { budgetid: bid } });
        const savedList = Array.isArray(res) ? res : [];
        const merged = (cur.PurchaseManager || []).map((mgr: any) => {
          const hit = savedList.find((x: any) => Number(x.employeeid) === Number(mgr.id));
          return hit ? { ...hit, name: mgr.name } : { employeeid: mgr.id, name: mgr.name, isactive: true, budgetid: bid, alloted: 0, budget: 0, budgets: [], version: 0 };
        });
        setScope((prev) => ({ ...prev, TotalEmployees: merged, CurrentEmployee: merged[0] || null, ModifiedCount: 0 }));
      } finally {
        setGridLoading(false);
      }
      return true;
    }
    if (shortFn === "AddProduct") {
      if (!cur.CurrentEmployee) {
        notify("Click Go! and select a Manager first", "error");
        return true;
      }
      const pid = Number(cur.ProductBudget?.productid || cur.ProductList?.[0]?.id || 1);
      const nextEmp = {
        ...cur.CurrentEmployee,
        modified: true,
        budgets: [...(cur.CurrentEmployee.budgets || []), { productid: pid, value: 0, percentage: 0 }],
      };
      setScope((prev) => ({
        ...prev,
        CurrentEmployee: nextEmp,
        TotalEmployees: (prev.TotalEmployees || []).map((e: any) => (e.employeeid === nextEmp.employeeid ? nextEmp : e)),
        ModifiedCount: (prev.ModifiedCount || 0) + 1,
      }));
      return true;
    }
    if (shortFn === "Save") {
      const changed = (cur.TotalEmployees || []).filter((e: any) => e.modified);
      const toSave = changed.length > 0 ? changed : cur.TotalEmployees || [];
      await apiClient.quantoService("PurchasebudgetService", "SaveAll", { items: toSave });
      notify("Purchase budget saved successfully", "success");
      setScope((prev) => ({ ...prev, ModifiedCount: 0 }));
      return true;
    }
    if (shortFn === "ShowConfig") {
      setScope((prev) => ({ ...prev, ReportPage: !prev.ReportPage }));
      return true;
    }
    if (shortFn === "Report") {
      const bIds = getSelectedRows("sbdggrid").map((x: any) => x.id);
      const mIds = getSelectedRows("smnggrid").map((x: any) => x.id);
      const pIds = getSelectedRows("sprdgrid").map((x: any) => x.id);
      setGridLoading(true);
      try {
        const res: any = await apiClient.quantoService("PurchasebudgetService", "Report", {
          item: { ...(cur.SearchCondition || {}), budgetids: bIds, managerids: mIds, productids: pIds },
        });
        setScope((prev) => ({ ...prev, ReportResult: Array.isArray(res) ? res : [] }));
      } finally {
        setGridLoading(false);
      }
      return true;
    }
  }

  // === GROUP D2: PurchasePlannerController ===
  if (controllerName === "PurchasePlannerController") {
    if (shortFn === "rotatiochanged") {
      const rot = parseFloat(String(cur.SearchCondition?.rotation || 0));
      setScope((prev) => ({
        ...prev,
        SearchCondition: { ...(prev.SearchCondition || {}), rotationdays: !isNaN(rot) && rot > 0 ? `${Math.round(360 / rot)} days` : "" },
      }));
      return true;
    }
    if (shortFn === "ProductChange") {
      return true;
    }
    if (shortFn === "Search") {
      setGridLoading(true);
      try {
        const cols = (cur.Options || [])
          .filter((o: any) => o.selected && o.id !== Number(cur.SearchCondition?.primarycolumn) && o.id !== Number(cur.SearchCondition?.secondarycolumn))
          .map((o: any) => o.name);
        const res: any = await apiClient.quantoService("AnalyserService", "PurchasePlanner", {
          item: { ...(cur.SearchCondition || {}), columns: cols },
        });
        setScope((prev) => ({ ...prev, GroupResult: res || { Columns: [], Groups: [], ResultGroups: [], Items: [] }, igrid: true }));
      } catch (e: any) {
        notify(e?.message || "Purchase Planner failed", "error");
      } finally {
        setGridLoading(false);
      }
      return true;
    }
    if (shortFn === "Convert2PO") {
      notify("Purchase plan transferred to PO Builder", "success");
      navigate("/POBuilder");
      return true;
    }
    if (shortFn === "exporttoExcel") {
      const cols = resolveAnalyticalGridCols(controllerName, "gridcontainer", cur) || [];
      const rows = resolveAnalyticalGridRows(controllerName, "gridcontainer", cur);
      exportRowsToCsv("purchase_plan.csv", cols.map((c: any) => c.header), rows.map((r: any) => cols.map((c: any) => r[c.field] ?? "")));
      return true;
    }
  }

  return false;
}
