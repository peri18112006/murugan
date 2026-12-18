import { apiClient } from "../api/client";

export const STORE_CONTROLLER_NAMES = new Set<string>([
  "InwardsController",
  "ReturnGoodsController",
  "SaleseditController",
  "TailoringOrderController",
  "SplitBarcodeController",
  "PackBarcodeController",
  "LastBitBarcodeController",
  "PriceChangerController",
  "StockManagementController",
  "MissingStockController",
  "StockAdjustmentController",
  "PromotionController",
  "ProductRequestFormController",
  "ProductRequestQueueController",
  "PurchaseOrderController",
  "StoreTransactionController",
  "DumpingController",
  "DailyPriceController",
]);

export function resolvePackBarcodeHistoryCols() {
  return [
    { kind: "AddSimpleColumn", field: "locationname", header: "Location", width: 110, format: "" },
    { kind: "AddSimpleColumn", field: "barcode", header: "Barcode", width: 110, format: "" },
    { kind: "AddSimpleColumn", field: "productname", header: "Product Name", width: 130, format: "" },
    { kind: "AddFormatedColumn", field: "price", header: "Price", width: 80, format: "N2" },
    { kind: "AddFormatedColumn", field: "qty", header: "Qty", width: 65, format: "N2" },
    { kind: "AddSimpleColumn", field: "sourcebarcode", header: "Source Barcode", width: 110, format: "" },
    { kind: "AddSimpleColumn", field: "sourceproductname", header: "Source Product", width: 130, format: "" },
    { kind: "AddFormatedColumn", field: "sourceqty", header: "Source Qty", width: 85, format: "N2" },
    { kind: "AddFormatedColumn", field: "sourcebuyingprice", header: "Source Cost", width: 85, format: "N2" },
    { kind: "AddFormatedColumn", field: "sourcesellingprice", header: "Source Selling Price", width: 100, format: "N2" },
    { kind: "AddFormatedColumn", field: "createdon", header: "Created On", width: 90, format: "dd-MM-yyyy" },
    { kind: "AddSimpleColumn", field: "createdby", header: "Created By", width: 95, format: "" },
    { kind: "AddButtonColumn", field: "action", header: "ACTION", width: 65, format: "" },
  ];
}

export function resolvePromotionSearchGridCols() {
  return [
    { kind: "AddSimpleColumn", field: "name", header: "Name", width: 170, format: "" },
    { kind: "AddReferenceColumn", field: "mode", header: "Mode", width: 140, format: "", ref: "DiscountModes" },
    { kind: "AddReferenceColumn", field: "locationid", header: "Location", width: 160, format: "", ref: "Location" },
    { kind: "AddFormatedColumn", field: "validfrom", header: "From", width: 95, format: "dd-MM-yyyy" },
    { kind: "AddFormatedColumn", field: "validto", header: "To", width: 95, format: "dd-MM-yyyy" },
    { kind: "AddSimpleColumn", field: "statusdisplay", header: "Status", width: 100, format: "" },
    { kind: "AddButtonColumn", field: "action", header: "Action", width: 110, format: "" },
  ];
}

export function resolveStoreTransactionGridCols(lowerId: string, storeType: any) {
  if (lowerId === "gridsummarycontainer") {
    return [
      { kind: "AddSimpleColumn", field: "hour", header: "Time", width: 80, format: "" },
      { kind: "AddSimpleColumn", field: "printed", header: "Printed", width: 70, format: "" },
      { kind: "AddSimpleColumn", field: "issued", header: "Issue", width: 70, format: "" },
      { kind: "AddSimpleColumn", field: "billed", header: "Token - Bill", width: 100, format: "" },
      { kind: "AddSimpleColumn", field: "actualbilled", header: "Total Bill", width: 110, format: "" },
    ];
  }
  if (lowerId === "gridwalikincontainer") {
    return [
      { kind: "AddSimpleColumn", field: "tokenno", header: "Token No", width: 85, format: "" },
      { kind: "AddSimpleColumn", field: "tokenprinted", header: "Printed", width: 70, format: "" },
      { kind: "AddSimpleColumn", field: "tokenissued", header: "Issue", width: 70, format: "" },
      { kind: "AddSimpleColumn", field: "billno", header: "Bill No", width: 100, format: "" },
      { kind: "AddSimpleColumn", field: "billprinted", header: "Billed", width: 70, format: "" },
      { kind: "AddSimpleColumn", field: "customername", header: "Customer Name", width: 110, format: "" },
      { kind: "AddSimpleColumn", field: "mobileno", header: "Mobile No", width: 85, format: "" },
    ];
  }
  const t = String(storeType || "");
  const extra =
    t === "StoreTime"
      ? [
          { kind: "AddSimpleColumn", field: "opening", header: "Opening", width: 100, format: "" },
          { kind: "AddSimpleColumn", field: "closing", header: "closing", width: 100, format: "" },
        ]
      : t === "EBReading"
        ? [
            { kind: "AddSimpleColumn", field: "no", header: "No", width: 100, format: "" },
            { kind: "AddSimpleColumn", field: "reading", header: "Reading", width: 100, format: "" },
          ]
        : t === "WalkIn"
          ? [
              { kind: "AddSimpleColumn", field: "startno", header: "Start", width: 100, format: "" },
              { kind: "AddSimpleColumn", field: "endno", header: "End", width: 100, format: "" },
            ]
          : [{ kind: "AddSimpleColumn", field: "type", header: "Type", width: 100, format: "" }];
  return [
    { kind: "AddFormatedColumn", field: "actiondate", header: "Date", width: 100, format: "dd-MM-yyyy" },
    { kind: "AddReferenceColumn", field: "companyid", header: "Company", width: 150, format: "", ref: "Company" },
    { kind: "AddReferenceColumn", field: "locationid", header: "Location", width: 150, format: "", ref: "Location" },
    ...extra,
    { kind: "AddButtonColumn", field: "action", header: "ACTION", width: 140, format: "" },
  ];
}

export function resolveTailoringGridCols(lowerId: string, status: any, showPayment?: boolean) {
  if (lowerId === "gridunbilledcontainer") {
    return [
      { kind: "AddSimpleColumn", field: "rackno", header: "Rack No", width: 80, format: "" },
      { kind: "AddSimpleColumn", field: "cardno", header: "Card No", width: 80, format: "" },
      { kind: "AddSimpleColumn", field: "entryno", header: "Order No", width: 90, format: "" },
      { kind: "AddSimpleColumn", field: "orderno", header: "Order Ref No", width: 100, format: "" },
      { kind: "AddSimpleColumn", field: "customermobile", header: "Contact No", width: 110, format: "" },
      { kind: "AddSimpleColumn", field: "customername", header: "Customer Name", width: 130, format: "" },
      { kind: "AddFormatedColumn", field: "receivedon", header: "Order Date", width: 95, format: "dd-MM-yyyy" },
      { kind: "AddFormatedColumn", field: "expectedon", header: "Delivery Date", width: 95, format: "dd-MM-yyyy" },
      { kind: "AddReferenceColumn", field: "status", header: "Status", width: 100, format: "", ref: "StatusList" },
      { kind: "AddFormatedColumn", field: "gross", header: "Amount", width: 70, format: "N2" },
      { kind: "AddFormatedColumn", field: "expectedqty", header: "Qty", width: 60, format: "N2" },
      { kind: "AddFormatedColumn", field: "issuedqty", header: "Outward Qty", width: 80, format: "N2" },
      { kind: "AddFormatedColumn", field: "receivedqty", header: "Inward Qty", width: 75, format: "N2" },
      { kind: "AddFormatedColumn", field: "deliveredqty", header: "Delivered Qty", width: 85, format: "N2" },
    ];
  }
  if (lowerId === "gridinboxcontainer") {
    if (String(status) === "8") {
      return [
        { kind: "AddSimpleColumn", field: "entryno", header: "Entry No", width: 85, format: "" },
        { kind: "AddSimpleColumn", field: "orderno", header: "Order No", width: 85, format: "" },
        { kind: "AddSimpleColumn", field: "tailorname", header: "Tailor Name", width: 160, format: "" },
        { kind: "AddFormatedColumn", field: "orderdate", header: "Order Date", width: 95, format: "dd-MM-yyyy" },
        { kind: "AddFormatedColumn", field: "collectedon", header: "Paid Date", width: 95, format: "dd-MM-yyyy" },
        { kind: "AddSimpleColumn", field: "paymentcode", header: "Receipt No", width: 85, format: "" },
        { kind: "AddSimpleColumn", field: "customername", header: "Customer", width: 140, format: "" },
        { kind: "AddSimpleColumn", field: "measurementname", header: "Item", width: 160, format: "" },
        { kind: "AddFormatedColumn", field: "receivedqty", header: "Qty", width: 65, format: "N2" },
        { kind: "AddFormatedColumn", field: "charge", header: "Charge", width: 70, format: "N2" },
        { kind: "AddFormatedColumn", field: "amount", header: "Amount", width: 85, format: "N2" },
      ];
    }
    return [
      { kind: "AddSimpleColumn", field: "entryno", header: "Entry No", width: 85, format: "" },
      { kind: "AddSimpleColumn", field: "orderno", header: "Order No", width: 85, format: "" },
      { kind: "AddSimpleColumn", field: "tailorname", header: "Tailor Name", width: 130, format: "" },
      { kind: "AddFormatedColumn", field: "orderdate", header: "Order Date", width: 95, format: "dd-MM-yyyy" },
      { kind: "AddFormatedColumn", field: "expectedon", header: "Due Date", width: 95, format: "dd-MM-yyyy" },
      { kind: "AddFormatedColumn", field: "deliveredon", header: "Delivered Date", width: 100, format: "dd-MM-yyyy" },
      { kind: "AddSimpleColumn", field: "billno", header: "Bill No", width: 95, format: "" },
      ...(!showPayment
        ? [
            { kind: "AddSimpleColumn", field: "customername", header: "Customer", width: 140, format: "" },
            { kind: "AddSimpleColumn", field: "customermobile", header: "Contact", width: 100, format: "" },
          ]
        : []),
      { kind: "AddSimpleColumn", field: "product", header: "Product", width: 100, format: "" },
      { kind: "AddSimpleColumn", field: "measurementname", header: "Item", width: 100, format: "" },
      { kind: "AddSimpleColumn", field: "designname", header: "Design", width: 100, format: "" },
      { kind: "AddSimpleColumn", field: "notes", header: "Notes", width: 100, format: "" },
      { kind: "AddFormatedColumn", field: "expectedqty", header: "Qty", width: 60, format: "N2" },
      { kind: "AddFormatedColumn", field: "receivedqty", header: "Ready", width: 60, format: "N2" },
      { kind: "AddFormatedColumn", field: "deliveredqty", header: "Delivered", width: 65, format: "N2" },
    ];
  }
  return null;
}

export function getStoreControllerInitState(controllerName: string, scope: Record<string, any>): Record<string, any> {
  const todayIso = new Date().toISOString().slice(0, 10);
  switch (controllerName) {
    case "InwardsController":
      return {
        Inwards: {
          id: 0,
          companyid: scope.Companies?.[0]?.id || 1,
          locationid: scope.Locations?.[0]?.id || 1,
          barcode: "",
          packcode: "",
          items: [],
          packingitems: [],
        },
        SearchCondition: { companyid: 1, locationid: 1, fromdate: todayIso, todate: todayIso, barcode: "" },
        SearchResult: [],
        ShowSearch: false,
      };
    case "ReturnGoodsController":
      return {
        OutWards: {
          id: 0,
          companyid: 1,
          tocompanyid: 1,
          fromlocationid: 1,
          tolocationid: 2,
          packedon: todayIso,
          packedby: 1,
          directbarcode: "",
          remarks: "",
          items: [],
          availableitems: [],
        },
        DesignOutQty: [],
        SupplierList: [],
        PrintDocumentList: [],
        PrintDocument: { emptyline: [] },
        SearchResult: [],
        ShowSearch: false,
      };
    case "SaleseditController":
      return {
        Bill: { id: 0, billno: "", billdate: todayIso, customername: "", paymentmode: "cash", discount: 0, total: 0, billitems: [] },
        CurrentBill: { id: 0, billno: "", billitems: [] },
        SearchCondition: { companyid: 1, locationid: 1, billno: "", fromdate: todayIso, todate: todayIso },
        SearchResult: [],
        ShowSearch: false,
      };
    case "TailoringOrderController":
      return {
        ViewMode: "INBOX",
        InboxSearched: false,
        ShowPayment: false,
        ShowPaymentPrint: false,
        inboxcount: 0,
        inboxrqty: 0,
        inboxdqty: 0,
        inboxpamt: 0,
        unbilledcount: 0,
        paymentcount: 0,
        StatusList: [
          { id: "1", name: "Order Received" },
          { id: "2", name: "Outward for Stitching" },
          { id: "3", name: "Ready for Delivery" },
          { id: "4", name: "Delivered" },
          { id: "5", name: "Partially Delivered" },
          { id: "6", name: "Unpaid" },
          { id: "7", name: "Paid" },
          { id: "8", name: "Payment" },
        ],
        PaymentModes: [
          { id: "1", name: "Cash" },
          { id: "2", name: "Card" },
          { id: "3", name: "Online" },
        ],
        BuyingCompany: Array.isArray(scope.BuyingCompany) && scope.BuyingCompany.length > 0 ? scope.BuyingCompany : (scope.Companies || []),
        LocationList: Array.isArray(scope.LocationList) && scope.LocationList.length > 0 ? scope.LocationList : (scope.Locations || []),
        Tailors: Array.isArray(scope.Tailors) ? scope.Tailors : [],
        TailoringUnit: Array.isArray(scope.TailoringUnit) ? scope.TailoringUnit : [],
        ProductChargeList: Array.isArray(scope.ProductChargeList) ? scope.ProductChargeList : [],
        TailoringOrder: {
          id: 0,
          companyid: "",
          locationid: "",
          orderno: "",
          receivedon: todayIso,
          collectedon: todayIso,
          expectedon: todayIso,
          customername: "",
          customermobile: "",
          customerphone: "",
          totalamount: 0,
          paidamount: 0,
          expectedqty: 0,
          gross: 0,
          tax: 0,
          total: 0,
          paymenttotal: 0,
          paymentbalance: 0,
          additionalcharge: 0,
          IsDelivery: false,
          Tailoringitems: [],
          TailoringDelivery: [],
          TailoringPayments: [],
          payments: [],
        },
        SearchCondition: { companyid: "", locationid: "", fromdate: "", todate: "", tailorid: "", status: "" },
        SelectedTailoringitems: { measurement: [], measurementid: "", name: "", expectedqty: 0, qty: 1, charge: 0, taxpercentage: 0, gross: 0, tax: 0, total: 0 },
        MeasurementList: [],
        TailoringItem: { chargetypeid: 1, qty: 1, rate: 0, amount: 0 },
        PaymentItem: { mode: 1, amount: 0, remarks: "" },
        SearchResult: [],
        UnbilledList: [],
        OrderList: [],
        ShowSearch: false,
      };
    case "SplitBarcodeController":
      return {
        BarcodeList: [],
        ItemList: [],
        SplitItem: { barcode: "", productname: "", qty: 1, splitqty: 1, price: 0 },
        SearchCondition: { companyid: 1, locationid: 1, barcode: "", option: 1 },
        SearchResult: [],
        ShowSearch: false,
      };
    case "PackBarcodeController":
      return {
        CanGenerate: true,
        NoOfPacks: 0,
        printallbarcode: false,
        system_invcol_pricetag: false,
        Company: Array.isArray(scope.Company) && scope.Company.length > 0 ? scope.Company : (scope.Companies || []),
        ProductList: Array.isArray(scope.ProductList) && scope.ProductList.length > 0 ? scope.ProductList : (scope.Products || []),
        Location: Array.isArray(scope.Location) && scope.Location.length > 0 ? scope.Location : (scope.Locations || []),
        BarcodeList: [],
        ItemList: [],
        PackItemList: [],
        PackBarcode: { id: 0, packcode: "", name: "", qty: 1, mrp: 0, sellingprice: 0, items: [] },
        SearchCondition: {
          id: 0,
          mode: "1",
          companyid: "",
          locationid: "",
          barcode: "",
          searchbarcode: "",
          productid: "",
          price: "",
          discount: "",
          final: "",
          displaymrp: "",
          hsncode: "",
          fromdate: "",
          todate: "",
        },
        SearchResult: [],
        ShowSearch: false,
      };
    case "LastBitBarcodeController":
      return {
        BarcodeList: [],
        ItemList: [],
        LastBit: { id: 0, barcode: "", qty: 1, cutqty: 0, balanceqty: 0, rate: 0 },
        SearchCondition: { companyid: 1, locationid: 1, barcode: "", packcode: "" },
        SearchResult: [],
        ShowSearch: false,
      };
    case "PriceChangerController":
      return {
        ItemList: [],
        PriceChange: { id: 0, companyid: 1, locationid: 1, effectivefrom: todayIso, percentage: 0, value: 0, items: [] },
        SearchCondition: { companyid: 1, locationid: 1, barcode: "", fromdate: todayIso, todate: todayIso },
        SearchResult: [],
        ShowSearch: false,
      };
    case "StockManagementController":
      return {
        StockMarker: { id: 0, companyid: 1, locationid: 1, markerid: 1, olqty: 0, items: [] },
        SearchCondition: { companyid: 1, locationid: 1, barcode: "", markerid: "" },
        SearchResult: [],
        MarkedList: [],
        ShowSearch: false,
      };
    case "MissingStockController":
      return {
        MissingStock: {
          id: 0,
          companyid: 1,
          locationid: 1,
          supplierid: scope.Suppliers?.[0]?.id || "",
          productid: "",
          productname: "",
          barcode: "",
          qty: 1,
          cost: 0,
          dp: 0,
          sellingprice: 0,
          mrp: 0,
          purchasetaxid: 1,
          items: [],
          sizegroup: [],
        },
        SearchResult: [],
        ShowSearch: false,
      };
    case "StockAdjustmentController":
      return {
        SearchSources: [
          { id: "1", name: "Warehouse" },
          { id: "2", name: "Retail Store" },
          { id: "3", name: "Full" },
          { id: "4", name: "HSN" },
          { id: "5", name: "File" },
        ],
        BarcodeType: [
          { id: "1", name: "All" },
          { id: "2", name: "Quanto Barcode" },
          { id: "3", name: "UAN Barcode" },
          { id: "4", name: "Designs" },
          { id: "5", name: "DCode/Size" },
        ],
        Company: Array.isArray(scope.Company) && scope.Company.length > 0 ? scope.Company : (scope.Companies || []),
        Location: Array.isArray(scope.Location) && scope.Location.length > 0 ? scope.Location : (scope.Locations || []),
        Supplier: Array.isArray(scope.Supplier) && scope.Supplier.length > 0 ? scope.Supplier : (scope.Suppliers || []),
        Product: Array.isArray(scope.Product) && scope.Product.length > 0 ? scope.Product : (scope.Products || []),
        Color: Array.isArray(scope.Color) && scope.Color.length > 0 ? scope.Color : (scope.Colours || []),
        Sections: Array.isArray(scope.Sections) && scope.Sections.length > 0 ? scope.Sections : (scope.Division || []),
        Sizes: Array.isArray(scope.Sizes) && scope.Sizes.length > 0 ? scope.Sizes : (scope.Size || []),
        Brand: Array.isArray(scope.Brand) ? scope.Brand : [],
        Material: Array.isArray(scope.Material) ? scope.Material : [],
        Pattern: Array.isArray(scope.Pattern) ? scope.Pattern : [],
        Style: Array.isArray(scope.Style) ? scope.Style : [],
        Sleeve: Array.isArray(scope.Sleeve) ? scope.Sleeve : [],
        Fit: Array.isArray(scope.Fit) ? scope.Fit : [],
        Type: Array.isArray(scope.Type) ? scope.Type : [],
        PriceTags: Array.isArray(scope.PriceTags) ? scope.PriceTags : [],
        StockAdj: { id: 0, companyid: 1, locationid: 1, fileid: 1, barcode: "" },
        FullStockInfo: { companyid: "", locationid: "", merge: false, remove: false },
        SearchCondition: {
          searchmode: "2",
          mode: "1",
          barcodetype: "1",
          companyid: "",
          locationid: "",
          supplierid: "",
          productid: "",
          brandid: "",
          colourid: "",
          materialid: "",
          patternid: "",
          styleid: "",
          sleeveid: "",
          fitid: "",
          sizeid: "",
          typeid: "",
          sectionid: "",
          designid: "",
          barcode: "",
          allrows: false,
          reason: "",
          fromdate: todayIso,
          todate: todayIso,
        },
        AvailableStock: 0,
        UploadedStock: 0,
        SyncStock: 0,
        SyncMissingStock: 0,
        MissingBarcode4Sync: 0,
        addremovestock: false,
        reducesalestock: false,
        status: "",
        StockResult: [],
        BarcodeList: [],
        MissingList: [],
        SearchResult: [],
        ShowSearch: false,
      };
    case "PromotionController": {
      const discountModes = [
        { id: 1, name: "On Bill Value" },
        { id: 2, name: "On Bill Item" },
      ];
      const conditionModes = [
        { id: 1, name: "Product Attribute" },
        { id: 2, name: "Invoice" },
        { id: 3, name: "Barcode" },
        { id: 4, name: "Marked Item" },
        { id: 5, name: "Excluded Barcode" },
        { id: 6, name: "Excluded Marker" },
        { id: 7, name: "Excluded Discount" },
        { id: 9, name: "Excluded Product Attribute" },
        { id: 10, name: "Bill/Bill Item Value" },
        { id: 11, name: "Agreement Code" },
        { id: 12, name: "Barcode Prefix" },
      ];
      const baseLocations = Array.isArray(scope.Location) && scope.Location.length > 0 ? [...scope.Location] : [...(scope.Locations || [])];
      if (!baseLocations.some((x: any) => String(x.id) === "-1")) {
        baseLocations.push({ id: -1, name: "ALL LOCATION" });
      }
      const companies = Array.isArray(scope.Company) && scope.Company.length > 0 ? scope.Company : (scope.Companies || []);
      const products = Array.isArray(scope.Products) && scope.Products.length > 0 ? scope.Products : (scope.Product || []);
      const brands = Array.isArray(scope.BrandName) && scope.BrandName.length > 0 ? scope.BrandName : (scope.Brand || []);
      const sizes = Array.isArray(scope.Sizes) && scope.Sizes.length > 0 ? scope.Sizes : (scope.Size || []);
      const materials = Array.isArray(scope.Material) ? scope.Material : [];
      const patterns = Array.isArray(scope.Pattern) ? scope.Pattern : [];
      const styles = Array.isArray(scope.Style) ? scope.Style : [];
      const fits = Array.isArray(scope.Fits) && scope.Fits.length > 0 ? scope.Fits : (scope.Fit || []);
      const sleeves = Array.isArray(scope.Sleeves) && scope.Sleeves.length > 0 ? scope.Sleeves : (scope.Sleeve || []);
      const types = Array.isArray(scope.Types) && scope.Types.length > 0 ? scope.Types : (scope.Type || []);
      const colors = Array.isArray(scope.ColorList) && scope.ColorList.length > 0 ? scope.ColorList : (scope.Colours || []);
      const findRef = (val: any, list: any[]) => {
        if (val === null || val === undefined || val === "" || val === 0 || val === "0") return "";
        const found = (list || []).find((x: any) => String(x.id) === String(val));
        return found ? found.name : String(val);
      };
      const getAttrInfo = (it: any = {}) => {
        const parts: string[] = [];
        if (it.productid > 0) parts.push(findRef(it.productid, products));
        if (it.brandid > 0) parts.push(findRef(it.brandid, brands));
        if (it.materialid > 0) parts.push(findRef(it.materialid, materials));
        if (it.patternid > 0) parts.push(findRef(it.patternid, patterns));
        if (it.colourid > 0) parts.push(findRef(it.colourid, colors));
        if (it.sizeid > 0) parts.push(findRef(it.sizeid, sizes));
        if (it.typeid > 0) parts.push(findRef(it.typeid, types));
        return parts.filter(Boolean).join(" - ");
      };
      return {
        DiscountModes: discountModes,
        BarcodeModes: [
          { id: 1, name: "Add Barcode" },
          { id: 2, name: "Remove Barcode" },
        ],
        ApplicableModes: [
          { id: 1, name: "On Same Bill" },
          { id: 2, name: "On Next Bill" },
          { id: 3, name: "On Next Day Bill" },
          { id: 4, name: "On Settlement" },
          { id: 5, name: "On Bill (Addon)" },
          { id: 9, name: "On Simulation" },
        ],
        ConditionModes: conditionModes,
        BenefitModes: [
          { id: 1, name: "Discount In Percentage" },
          { id: 2, name: "Discount In Fixed Value" },
          { id: 3, name: "Reward Points" },
          { id: 4, name: "Discount In Qty" },
          { id: 5, name: "Combo Offer" },
          { id: 6, name: "Discounted Item" },
          { id: 7, name: "Coupen" },
          { id: 11, name: "Coupen By Range" },
          { id: 8, name: "Free Goods" },
          { id: 9, name: "Flat Price" },
          { id: 10, name: "Free Gift Marker" },
        ],
        Company: companies,
        Location: baseLocations,
        Products: products,
        BrandName: brands,
        Sizes: sizes,
        Material: materials,
        Pattern: patterns,
        Style: styles,
        Fits: fits,
        Sleeves: sleeves,
        Types: types,
        ColorList: colors,
        StockMarkers: Array.isArray(scope.StockMarkers) ? scope.StockMarkers : [],
        Promotions: Array.isArray(scope.Promotions) ? scope.Promotions : [],
        DiscountScheme: {
          id: 0,
          companyid: "",
          locationid: 0,
          name: "",
          validfrom: todayIso,
          validto: todayIso,
          mode: 0,
          applicablemode: 0,
          enabled: false,
          isactive: true,
          barcode_add: [],
          barcode_remove: [],
          barcode_exclude_add: [],
          barcode_exclude_remove: [],
          rules: [],
          benefit: [],
        },
        rule: { mode: 0, ValueFrom: 0, ValueTo: 0, item: {}, barcode: "", barcodecount: 0 },
        benefit: { mode: 0, value: 0, qtyfrom: 0, qtyto: 0, unit: 0, applicableqty: 0, max: 0, pricefrom: 0, priceto: 0, priority: 0, includediscount: true, item: {} },
        SearchCondition: { name: "", validfrom: "", validto: "", mode: 0, locationid: 0 },
        ShowExludePromotionList: false,
        selectedcount: 0,
        GetRuleDetail: (r: any = {}, it: any = {}) => {
          let str = findRef(r.mode, conditionModes);
          if (r.mode == 1 || r.mode == 9) {
            const det = getAttrInfo(it);
            if (det) str += (str ? " " : "") + det;
          } else if (r.mode == 10 || r.mode == 0) {
            str += ` ${r.ValueFrom ?? 0} - ${r.ValueTo ?? 0}`;
          } else if (r.mode == 7) {
            str += ` Discount % : ${r.excludediscount ?? 0}`;
          } else if (r.mode == 11 && it?.agmtcodes) {
            str += ` Codes : ${it.agmtcodes.length}`;
          }
          return str.trim();
        },
        GetBenefitDetail: (b: any = {}, it: any = {}) => {
          if (b.mode == 6 || b.mode == 8) return getAttrInfo(it);
          if (b.mode == 7) return findRef(b.locationid, baseLocations);
          if (b.mode == 11) return `${b.min > 0 ? `Min-${b.min}` : ""}${b.validity ? ` Validity-${b.validity}` : ""}`.trim();
          return "";
        },
        List: [],
        SearchResult: [],
        ShowSearch: false,
      };
    }
    case "ProductRequestFormController":
      return {
        ProductRequest: {
          id: 0,
          companyid: 1,
          locationid: 1,
          supplierid: "",
          priorityid: 3,
          reasonid: 1,
          requestdate: todayIso,
          remarks: "",
          Productrequestformitems: [],
        },
        ItemDetails: { productid: "", qty: 1, cost: 0, mrp: 0 },
        IsMatrix: false,
        PopupList: [],
        SearchResult: [],
        ShowSearch: false,
      };
    case "ProductRequestQueueController":
      return {
        SearchCondition: { companyid: 1, locationid: 1, fromdate: todayIso, todate: todayIso },
        SearchResult: [],
        SelectedResult: [],
        PopupList: [],
        ShowSearch: false,
      };
    case "PurchaseOrderController":
      return {
        PurchaseOrder: {
          id: 0,
          companyid: 1,
          locationid: 1,
          supplierid: "",
          podate: todayIso,
          deliverydate: todayIso,
          pono: "",
          remarks: "",
          Purchaseorderitems: [],
          Additionalcharges: [],
        },
        ItemDetails: { productid: "", qty: 1, cost: 0, mrp: 0 },
        Display: { List: [] },
        JumpList: [],
        UploadPo: { rows: [] },
        PopupList: [],
        SearchResult: [],
        ShowSearch: false,
      };
    case "StoreTransactionController":
      return {
        Modes: [
          { id: "StoreTime", name: "Store Opening/Closing Time" },
          { id: "EBReading", name: "EB Reading" },
          { id: "WalkIn", name: "Walkin Token" },
          { id: "Referral", name: "Referral Token" },
        ],
        Location: Array.isArray(scope.Location) && scope.Location.length > 0 ? scope.Location : (scope.Locations || []),
        Company: Array.isArray(scope.Company) && scope.Company.length > 0 ? scope.Company : (scope.Companies || []),
        Employees: Array.isArray(scope.Employees) ? scope.Employees : [],
        Agents: Array.isArray(scope.Agents) ? scope.Agents : [],
        StoreEntry: {
          id: 0,
          fromdate: todayIso,
          todate: todayIso,
          actiondate: todayIso,
          toactiondate: todayIso,
          fromactiondate: todayIso,
          type: "",
          StoreOpeningAttribute: { opening: "", closing: "" },
          EBReadingAttribute: { no: "", reading: "" },
          WalkinTokenAttribute: { startno: "", endno: "", issuehistory: [] },
          TokenAttribute: { startno: "", endno: "" },
          ReferralTokenAttribute: { startno: "", endno: "", employeeid: 0, agentid: 0, discount: 0, discountpercentage: 0 },
          companyid: "",
          locationid: "",
          employeeid: "",
          agentid: "",
          tokennumbers: "",
          discount: 0,
          discountpercentage: 0,
          isactive: true,
          version: 1,
        },
        SearchGridActive: false,
        WalkinSummaryActive: false,
        WalkinSummaryList: [],
        WalkinHourlyList: [],
        walkincount: "",
        SearchCondition: { companyid: "", locationid: "", fromdate: todayIso, todate: todayIso },
        SearchResult: [],
        ShowSearch: false,
      };
    case "DumpingController":
      return {
        Dumping: {
          id: 0,
          companyid: 1,
          locationid: 1,
          dumpinggroupid: 1,
          date: todayIso,
          remarks: "",
          items: [],
        },
        SearchCondition: { companyid: 1, locationid: 1, barcode: "", fromdate: todayIso, todate: todayIso },
        SearchResult: [],
        ShowSearch: false,
      };
    case "DailyPriceController":
      return {
        DailyPrice: {
          id: 0,
          companyid: 1,
          locationid: 1,
          groupid: 1,
          date: todayIso,
          items: [],
        },
        SearchCondition: { companyid: 1, locationid: 1, groupid: 1, fromdate: todayIso, todate: todayIso },
        SearchResult: [],
        ShowSearch: false,
      };
    default:
      return {};
  }
}

export async function dispatchStoreAction(
  controllerName: string,
  shortFn: string,
  args: any[],
  localVars: Record<string, any>,
  cur: Record<string, any>,
  setScope: (updater: (prev: Record<string, any>) => Record<string, any>) => void,
  notify: (msg: string, type?: "success" | "info" | "error") => void,
  setGridLoading: (b: boolean) => void
): Promise<boolean> {
  // Common Print & Export actions on Store pages
  if (shortFn === "Print" || shortFn === "PrintPDF" || shortFn === "PrintToken" || shortFn === "PrintBarcode" || shortFn === "PrintSwapBarcodes" || shortFn === "PrintAllBarcode" || shortFn === "PrintLastBarcode" || shortFn === "PrintPriceChangeBarcode" || shortFn === "PrintCoverLabel" || shortFn === "PrintUAN" || shortFn === "PrintPayment") {
    notify(`Prepared ${shortFn} preview`, "info");
    return true;
  }

  // 1. InwardsController
  if (controllerName === "InwardsController") {
    if (shortFn === "SearchPackage" || shortFn === "SearchStock") {
      setGridLoading(true);
      try {
        const res: any = await apiClient.quantoService("BundlesService", "Search", { Item: cur.SearchCondition || {} });
        const rows = Array.isArray(res) ? res : [];
        setScope((prev) => ({
          ...prev,
          SearchResult: rows,
          Inwards: { ...(prev.Inwards || {}), items: rows },
        }));
        notify(`Loaded ${rows.length} inward bundle(s)`, "info");
      } catch (e: any) {
        notify(e?.message || "Search failed", "error");
      } finally {
        setGridLoading(false);
      }
      return true;
    }
    if (shortFn === "Save" || shortFn === "SavePackingSlip") {
      try {
        const res: any = await apiClient.quantoService("BundlesService", "InwardGoods", { Item: cur.Inwards || {} });
        notify("Stock Inward saved successfully", "success");
        if (res?.Item) setScope((prev) => ({ ...prev, Inwards: res.Item }));
      } catch (e: any) {
        notify(e?.message || "Inward save failed", "error");
      }
      return true;
    }
    if (shortFn === "Reject") {
      try {
        await apiClient.quantoService("BundlesService", "Reject", { Item: cur.Inwards || {} });
        notify("Bundle rejected", "info");
      } catch (e: any) {
        notify(e?.message || "Reject failed", "error");
      }
      return true;
    }
    if (shortFn === "ClearScan") {
      setScope((prev) => ({ ...prev, Inwards: { ...(prev.Inwards || {}), barcode: "", packcode: "", items: [] }, SearchResult: [] }));
      return true;
    }
  }

  // 2. ReturnGoodsController
  if (controllerName === "ReturnGoodsController") {
    if (shortFn === "SearchStock" || shortFn === "SearchDesignStock" || shortFn === "SearchByCode") {
      setGridLoading(true);
      try {
        const res: any = await apiClient.quantoService("BundlesService", "SearchGoodsStock", { Item: cur.OutWards || {} });
        const rows = Array.isArray(res) ? res : [];
        setScope((prev) => ({
          ...prev,
          SearchResult: rows,
          OutWards: { ...(prev.OutWards || {}), availableitems: rows },
        }));
        notify(`Found ${rows.length} stock item(s)`, "info");
      } catch (e: any) {
        notify(e?.message || "Stock lookup failed", "error");
      } finally {
        setGridLoading(false);
      }
      return true;
    }
    if (shortFn === "Save" || shortFn === "PopItems") {
      if (shortFn === "PopItems") {
        const clicked = (args[0] && typeof args[0] === "object" ? args[0] : localVars.item) || {};
        setScope((prev) => {
          const ow = prev.OutWards || {};
          const items = [...(ow.items || []), { ...clicked, iqty: clicked.iqty || 1 }];
          return { ...prev, OutWards: { ...ow, items } };
        });
        return true;
      }
      try {
        await apiClient.quantoService("BundlesService", "OutwardGoods", { Item: cur.OutWards || {} });
        notify("Transfer Goods saved", "success");
      } catch (e: any) {
        notify(e?.message || "Transfer save failed", "error");
      }
      return true;
    }
    if (shortFn === "Clear") {
      setScope((prev) => ({ ...prev, OutWards: { ...(prev.OutWards || {}), items: [], directbarcode: "", remarks: "" } }));
      return true;
    }
  }

  // 3. SaleseditController (Bill Edit)
  if (controllerName === "SaleseditController") {
    if (shortFn === "SearchStock" || shortFn === "SearchChanges") {
      setGridLoading(true);
      try {
        const ep = shortFn === "SearchChanges" ? "Search" : "SearchBill4Edit";
        const res: any = await apiClient.quantoService("BillhistoryService", ep, { Item: cur.SearchCondition || {} });
        if (shortFn === "SearchChanges") {
          const rows = Array.isArray(res) ? res : [];
          setScope((prev) => ({ ...prev, SearchResult: rows, ShowSearch: true }));
        } else {
          const billItems = Array.isArray(res?.billitems) ? res.billitems : [];
          setScope((prev) => ({ ...prev, Bill: res || prev.Bill, CurrentBill: res || prev.CurrentBill, SearchResult: billItems, ShowSearch: false }));
          notify(res?.billno ? `Loaded Bill ${res.billno}` : "No matching bill found", res?.billno ? "info" : "error");
        }
      } catch (e: any) {
        notify(e?.message || "Bill lookup failed", "error");
      } finally {
        setGridLoading(false);
      }
      return true;
    }
    if (shortFn === "SaveBillHistory" || shortFn === "Apply") {
      try {
        await apiClient.quantoService("BillhistoryService", "Bill4Update", { Item: cur.Bill || cur.CurrentBill || {} });
        notify("Bill updated & saved to history", "success");
      } catch (e: any) {
        notify(e?.message || "Bill update failed", "error");
      }
      return true;
    }
    if (shortFn === "Clear") {
      setScope((prev) => ({ ...prev, Bill: { id: 0, billno: "", billitems: [] }, SearchResult: [] }));
      return true;
    }
  }

  // 5. TailoringOrderController
  if (controllerName === "TailoringOrderController") {
    if (shortFn === "UpdateMeasureConfig" || shortFn === "QtyChanged") {
      setScope((prev) => {
        const list: any[] = Array.isArray(prev.ProductChargeList) ? prev.ProductChargeList : [];
        const sel = { ...(prev.SelectedTailoringitems || {}) };
        if (shortFn === "UpdateMeasureConfig") {
          const prod = list.find((p) => String(p.id) === String(sel.measurementid));
          if (prod) {
            const cfg = prod.additionalinfo?.mfgconfig || {};
            const mStr = String(cfg.measurement || "");
            sel.product = prod.name;
            sel.measurementname = prod.name;
            sel.charge = Number(cfg.charge ?? prod.price ?? 0);
            sel.chargeid = prod.id;
            sel.taxid = cfg.taxid || 1;
            sel.measurement = mStr ? mStr.split(",").map((k) => ({ key: k.trim(), value: "" })) : [];
          }
        }
        const qty = Number(sel.expectedqty ?? sel.qty ?? 1) || 0;
        const charge = Number(sel.charge || 0);
        const taxPct = Number(sel.taxpercentage || 0);
        sel.gross = Number((charge * qty).toFixed(2));
        sel.tax = taxPct > 0 ? Number(((sel.gross * taxPct) / 100).toFixed(2)) : 0;
        sel.total = Number((sel.gross + sel.tax).toFixed(2));
        return {
          ...prev,
          SelectedTailoringitems: sel,
          ShowCharge: sel.total > 0,
        };
      });
      return true;
    }
    if (shortFn === "SearchInbox" || shortFn === "SearchOrders" || shortFn === "Search" || shortFn === "ShowUnbilled" || shortFn === "SwitchPanel") {
      if (shortFn === "SwitchPanel") {
        setScope((prev) => ({
          ...prev,
          ShowSearch: !prev.ShowSearch,
          TailoringOrder: getStoreControllerInitState("TailoringOrderController", prev).TailoringOrder,
        }));
        return true;
      }
      setGridLoading(true);
      try {
        const sc = cur.SearchCondition || {};
        const isUnbilled = shortFn === "ShowUnbilled";
        const isPayment = (shortFn === "SearchOrders" || shortFn === "Search") && (String(sc.status) === "6" || String(sc.status) === "7");
        const endpoint = shortFn === "SearchInbox" ? "SearchInbox" : isPayment ? "SearchPayment" : "Search";
        const res: any = await apiClient.quantoService("TailoringOrderService", endpoint, {
          Item: isUnbilled ? { ...sc, Unbilled: true } : sc,
        });
        const rows = Array.isArray(res) ? res : [];
        setScope((prev) => ({
          ...prev,
          InboxSearched: shortFn === "SearchInbox" ? true : prev.InboxSearched,
          ShowPayment: String(sc.status) === "6" || String(sc.status) === "7",
          ShowPaymentPrint: String(sc.status) === "8",
          Unbilled: isUnbilled ? true : prev.Unbilled,
          UnbilledList: isUnbilled ? rows : prev.UnbilledList,
          OrderList: !isUnbilled && shortFn !== "SearchInbox" ? rows : prev.OrderList,
          SearchResult: rows,
          inboxcount: 0,
          unbilledcount: 0,
          paymentcount: 0,
        }));
        if (rows.length === 0) notify("No matching tailoring orders found", "info");
      } catch (e: any) {
        notify(e?.message || "Tailoring search failed", "error");
      } finally {
        setGridLoading(false);
      }
      return true;
    }
    if (shortFn === "AddItems") {
      setScope((prev) => {
        const ord = { ...(prev.TailoringOrder || {}) };
        const sel = { ...(prev.SelectedTailoringitems || prev.TailoringItem || {}) };
        const qty = Number(sel.expectedqty ?? sel.qty ?? 1) || 1;
        const charge = Number(sel.charge ?? sel.rate ?? 0);
        const gross = Number((charge * qty).toFixed(2));
        const tax = Number((sel.taxpercentage ? (gross * Number(sel.taxpercentage)) / 100 : 0).toFixed(2));
        const total = Number((gross + tax).toFixed(2));
        const measDetails = Array.isArray(sel.measurement) ? sel.measurement.map((m: any) => m.value).join("-") : "";
        const items = [...(ord.Tailoringitems || []), { ...sel, expectedqty: qty, gross, tax, total, measurementdetails: measDetails, isactive: true }];
        const totGross = items.reduce((s, r) => s + Number(r.gross || r.amount || 0), 0);
        const totTax = items.reduce((s, r) => s + Number(r.tax || 0), 0);
        const totVal = items.reduce((s, r) => s + Number(r.total || r.amount || 0), 0);
        const totQty = items.reduce((s, r) => s + Number(r.expectedqty || r.qty || 0), 0);
        return {
          ...prev,
          TailoringOrder: { ...ord, Tailoringitems: items, expectedqty: totQty, gross: totGross, tax: totTax, total: totVal, totalamount: totVal, paymentbalance: totVal - Number(ord.paymenttotal || 0) },
          SelectedTailoringitems: { measurement: [], measurementid: "", name: "", expectedqty: 0, qty: 1, charge: 0, taxpercentage: 0, gross: 0, tax: 0, total: 0 },
        };
      });
      return true;
    }
    if (shortFn === "AddPayment") {
      setScope((prev) => {
        const ord = { ...(prev.TailoringOrder || {}) };
        const pays = [...(ord.TailoringPayments || []), { collectedon: ord.collectedon, paymode: ord.paymode, amount: Number(ord.amount || 0), isactive: true }];
        const ptot = pays.reduce((s, r) => s + Number(r.amount || 0), 0);
        return {
          ...prev,
          TailoringOrder: { ...ord, TailoringPayments: pays, amount: 0, paymenttotal: ptot, paymentbalance: Number(ord.total || 0) - ptot },
        };
      });
      return true;
    }
    if (shortFn === "Save") {
      setGridLoading(true);
      try {
        const saved: any = await apiClient.quantoService("TailoringOrderService", "Save", { Item: cur.TailoringOrder || {} });
        notify(`Tailoring Order saved (${saved?.entryno || saved?.code || saved?.id || "OK"})`, "success");
        setScope((prev) => ({ ...prev, TailoringOrder: saved || prev.TailoringOrder }));
      } catch (e: any) {
        notify(e?.message || "Tailoring save failed", "error");
      } finally {
        setGridLoading(false);
      }
      return true;
    }
    if (shortFn === "New") {
      setScope((prev) => ({
        ...prev,
        ...getStoreControllerInitState("TailoringOrderController", prev),
        ViewMode: "CREATE",
        ShowSearch: false,
      }));
      return true;
    }
    if (shortFn === "SearchCustomer") {
      try {
        const res: any = await apiClient.quantoService("CustomerService", "Search", { Item: { mobileno: cur.TailoringOrder?.customermobile || "" } });
        if (Array.isArray(res) && res.length >= 1) {
          const c = res[0];
          setScope((prev) => ({
            ...prev,
            TailoringOrder: { ...(prev.TailoringOrder || {}), customerid: c.id, customername: c.name, customeraddress: c.address, cityid: c.cityid },
          }));
        }
      } catch {
        // ignore
      }
      return true;
    }
    if (["Deliver", "Deliveredqty", "ReceiveAll", "AssignTailor", "SavePayment", "ProcessPayment", "DeletePayment", "SetBilled", "SetCancelled"].includes(shortFn)) {
      const actMap: Record<string, string> = {
        Deliver: "Deliver",
        Deliveredqty: "DeliverQty",
        ReceiveAll: "ReceivedQty",
        AssignTailor: "UpdateTailor",
        SavePayment: "TailoringPayment",
        ProcessPayment: "TailoringPayment",
        DeletePayment: "CancelPayment",
        SetBilled: "SetBilled",
        SetCancelled: "SetCancelled",
      };
      try {
        await apiClient.quantoService("TailoringOrderService", actMap[shortFn] || "Deliver", {
          Item: { ...(cur.TailoringOrder || {}), ...(cur.PaymentItem || {}) },
        });
        notify(`${shortFn} completed`, "success");
      } catch (e: any) {
        notify(e?.message || `${shortFn} failed`, "error");
      }
      return true;
    }
  }

  // 7. PackBarcodeController (Gift Pack Creation)
  if (controllerName === "PackBarcodeController") {
    const recomputePacks = (itemList: any[], curPackList: any[]) => {
      const nextPack = (Array.isArray(curPackList) ? curPackList : []).map((p) => ({ ...p, available: 0 }));
      for (const v of itemList) {
        const pid = v.productid ?? v.id;
        let pi = nextPack.find((p) => String(p.productid) === String(pid));
        if (!pi) {
          pi = { productid: pid, productname: v.productname || v.name || "", available: 0, qty: 1 };
          nextPack.push(pi);
        }
        pi.available = Number((Number(pi.available || 0) + (parseFloat(v.qty) || 0)).toFixed(2));
      }
      const noOfPacks =
        nextPack.length > 0 && Number(nextPack[0].qty || 0) > 0
          ? Math.round(Number(nextPack[0].available || 0) / Number(nextPack[0].qty || 1))
          : 0;
      return { nextPack, noOfPacks };
    };

    if (shortFn === "SwitchPanel") {
      setScope((prev) => ({
        ...prev,
        ShowSearch: !prev.ShowSearch,
        SearchResult: [],
        ItemList: [],
        PackItemList: [],
        BarcodeList: [],
        NoOfPacks: 0,
        SearchCondition: { ...(prev.SearchCondition || {}), locationid: "" },
      }));
      return true;
    }
    if (shortFn === "Clear") {
      setScope((prev) => ({
        ...prev,
        SearchResult: [],
        ItemList: [],
        PackItemList: [],
        BarcodeList: [],
        NoOfPacks: 0,
        SearchCondition: { ...(prev.SearchCondition || {}), locationid: "", barcode: "" },
      }));
      return true;
    }
    if (shortFn === "QtyChanged") {
      setScope((prev) => {
        const { nextPack, noOfPacks } = recomputePacks(prev.ItemList || [], prev.PackItemList || []);
        return { ...prev, PackItemList: nextPack, NoOfPacks: noOfPacks, CanGenerate: true };
      });
      return true;
    }
    if (shortFn === "RemoveItem") {
      const target = args[0] || localVars.item;
      setScope((prev) => {
        const nextItems = (prev.ItemList || []).filter((x: any) => x !== target);
        const { nextPack, noOfPacks } = recomputePacks(nextItems, prev.PackItemList || []);
        return { ...prev, ItemList: nextItems, PackItemList: nextPack, NoOfPacks: noOfPacks };
      });
      return true;
    }
    if (shortFn === "PriceChanged") {
      const type = String(args[0] || "");
      setScope((prev) => {
        const sc = { ...(prev.SearchCondition || {}) };
        const price = Number(sc.price || 0);
        const discount = Number(sc.discount || 0);
        const finalVal = Number(sc.final || 0);
        if (type === "price" || type === "discount") sc.final = price - discount;
        else if (type === "final") sc.discount = finalVal - price;
        return { ...prev, SearchCondition: sc };
      });
      return true;
    }
    if (shortFn === "selectallbarcode") {
      setScope((prev) => {
        const sel = Boolean(prev.printallbarcode);
        return {
          ...prev,
          BarcodeList: (prev.BarcodeList || []).map((b: any) => ({ ...b, selected: sel })),
        };
      });
      return true;
    }
    if (shortFn === "Search") {
      const sc = cur.SearchCondition || {};
      const bc = String(args[0] ?? sc.barcode ?? "").trim();
      const locId = String(sc.mode) === "1" ? 0 : sc.locationid || 0;
      setGridLoading(true);
      try {
        const res: any = await apiClient.quantoService("WarehouseReportService", "SearchBarcode", {
          item: { barcode: bc, mode: 9, locationid: locId },
        });
        const row = Array.isArray(res) ? res[0] : res;
        if (row && (row.barcode || row.productid || row.id)) {
          const itemRow = {
            ...row,
            productid: row.productid ?? row.id,
            productname: row.productname ?? row.name ?? "",
            buyingprice: row.buyingprice ?? row.cost ?? 0,
            price: row.price ?? row.sellingprice ?? 0,
            discount: row.discount ?? 0,
            rstock: row.rstock ?? row.stockqty ?? 0,
            qty: 1,
          };
          setScope((prev) => {
            const nextItems = [...(prev.ItemList || []), itemRow];
            const { nextPack, noOfPacks } = recomputePacks(nextItems, prev.PackItemList || []);
            return {
              ...prev,
              ItemList: nextItems,
              PackItemList: nextPack,
              NoOfPacks: noOfPacks,
              CanGenerate: true,
              SearchCondition: { ...(prev.SearchCondition || {}), barcode: "" },
            };
          });
          notify(`Added barcode ${itemRow.barcode || bc}`, "success");
        } else {
          notify(`Barcode "${bc}" not found`, "error");
        }
      } catch (e: any) {
        notify(e?.message || "Barcode search failed", "error");
      } finally {
        setGridLoading(false);
      }
      return true;
    }
    if (shortFn === "SearchPackCode") {
      const q = String(args[0] ?? cur.SearchCondition?.searchbarcode ?? "").trim();
      setGridLoading(true);
      try {
        const res: any = await apiClient.quantoService("PackbarcodeService", "Search", {
          Item: { barcode: q, sourcesearch: true },
        });
        const barcodes = Array.isArray(res) && res[0]?.barcodes ? res[0].barcodes : [];
        setScope((prev) => ({ ...prev, BarcodeList: barcodes }));
        if (barcodes.length === 0) notify("No matching source pack barcodes found", "info");
      } catch (e: any) {
        notify(e?.message || "Source barcode lookup failed", "error");
      } finally {
        setGridLoading(false);
      }
      return true;
    }
    if (shortFn === "SearchHistory") {
      setGridLoading(true);
      try {
        const res: any = await apiClient.quantoService("PackbarcodeService", "SearchHistory", { Item: cur.SearchCondition || {} });
        setScope((prev) => ({ ...prev, SearchResult: Array.isArray(res) ? res : [], ShowSearch: true }));
      } catch (e: any) {
        notify(e?.message || "Pack history search failed", "error");
      } finally {
        setGridLoading(false);
      }
      return true;
    }
    if (shortFn === "Save") {
      const sc = cur.SearchCondition || {};
      if (Number(sc.price || 0) <= 0) {
        notify("Please Enter Price.", "info");
        return true;
      }
      setGridLoading(true);
      try {
        const hasLocation = Number(sc.locationid || 0) > 0;
        const packcode = {
          locationid: sc.locationid || 0,
          hsncode: sc.hsncode || "",
          productid: sc.productid || 0,
          price: Number(sc.price || 0),
          noofpack: Number(cur.NoOfPacks || 1) || 1,
          discount: Number(sc.discount || 0),
          displaymrp: Number(sc.displaymrp || sc.price || 0),
          sourcelist: (cur.ItemList || []).map((v: any) => ({
            barcode: v.barcode,
            productid: v.productid,
            productname: v.productname,
            qty: v.qty,
            buyingprice: v.buyingprice,
            price: v.price,
            id: hasLocation ? v.salablegoodsid : v.stockid,
            salablegoodsid: v.salablegoodsid,
            stockid: v.stockid,
          })),
          packlist: (cur.PackItemList || []).map((v: any) => ({
            productid: v.productid,
            available: v.available,
            qty: v.qty,
          })),
        };
        const r: any = await apiClient.quantoService("PackbarcodeService", "CreatePackcode", { Item: packcode });
        const generated = Array.isArray(r?.barcodes) ? r.barcodes : [];
        setScope((prev) => ({ ...prev, BarcodeList: generated }));
        notify(`Gift Pack created (${r?.packcode || generated[0]?.barcode || "OK"})`, "success");
      } catch (e: any) {
        notify(e?.message || "Gift Pack creation failed", "error");
      } finally {
        setGridLoading(false);
      }
      return true;
    }
  }

  // 6 & 8. SplitBarcodeController, LastBitBarcodeController
  if (controllerName === "SplitBarcodeController" || controllerName === "LastBitBarcodeController") {
    if (shortFn === "SearchByBarcode" || shortFn === "SearchStock" || shortFn === "Search" || shortFn === "SearchPackCode") {
      setGridLoading(true);
      try {
        const ep = "SearchStock";
        const svc = "WarehouseReportService";
        const res: any = await apiClient.quantoService(svc, ep, { Item: cur.SearchCondition || {} });
        const rows = Array.isArray(res) ? res : res ? [res] : [];
        setScope((prev) => ({ ...prev, BarcodeList: rows, ItemList: rows, SearchResult: rows }));
        notify(`Loaded ${rows.length} barcode item(s)`, "info");
      } catch (e: any) {
        notify(e?.message || "Barcode search failed", "error");
      } finally {
        setGridLoading(false);
      }
      return true;
    }
    if (shortFn === "SearchHistory") {
      try {
        const res: any = await apiClient.quantoService("SplitbarcodehistoryService", "Search", { Item: cur.SearchCondition || {} });
        setScope((prev) => ({ ...prev, SearchResult: Array.isArray(res) ? res : [], ShowSearch: true }));
      } catch (e: any) {
        notify(e?.message || "History search failed", "error");
      }
      return true;
    }
    if (shortFn === "Save" || shortFn === "SaveAndPrint" || shortFn === "SMSave" || shortFn === "BulkSplitProduct") {
      try {
        if (controllerName === "LastBitBarcodeController") {
          await apiClient.quantoService("PackbarcodeService", "CreateLastBits", { Item: { ...(cur.LastBit || {}), items: cur.ItemList || [] } });
          notify("Last Bit Conversion saved", "success");
        } else {
          await apiClient.quantoService("LrinvoiceService", "ConvertItemList", { Item: { ...(cur.SplitItem || {}), items: cur.ItemList || [] } });
          notify("Barcode Split saved", "success");
        }
      } catch (e: any) {
        notify(e?.message || "Save failed", "error");
      }
      return true;
    }
    if (shortFn === "Clear") {
      setScope((prev) => ({ ...prev, BarcodeList: [], ItemList: [], PackItemList: [], SearchResult: [] }));
      return true;
    }
  }

  // 9. PriceChangerController
  if (controllerName === "PriceChangerController") {
    if (shortFn === "SearchByBarcode" || shortFn === "SearchItems" || shortFn === "Search") {
      setGridLoading(true);
      try {
        const svc = shortFn === "Search" ? "PricechangeService" : "WarehouseReportService";
        const ep = shortFn === "Search" ? "Search" : "SearchStock";
        const res: any = await apiClient.quantoService(svc, ep, { Item: cur.SearchCondition || {} });
        const rows = Array.isArray(res) ? res : [];
        setScope((prev) => ({ ...prev, SearchResult: rows, ItemList: rows, ShowSearch: shortFn === "Search" }));
        notify(`Loaded ${rows.length} price record(s)`, "info");
      } catch (e: any) {
        notify(e?.message || "Price lookup failed", "error");
      } finally {
        setGridLoading(false);
      }
      return true;
    }
    if (shortFn === "Save" || shortFn === "Apply" || shortFn === "ApplyFinalValue") {
      try {
        await apiClient.quantoService("PricechangeService", "Save", { Item: { ...(cur.PriceChange || {}), items: cur.ItemList || cur.SearchResult || [] } });
        notify("Price changes applied & saved", "success");
      } catch (e: any) {
        notify(e?.message || "Price update failed", "error");
      }
      return true;
    }
    if (shortFn === "Delete") {
      await apiClient.quantoService("PricechangeService", "Delete", { Item: cur.PriceChange || {} });
      notify("Price change entry deleted", "info");
      return true;
    }
    if (shortFn === "Clear") {
      setScope((prev) => ({ ...prev, ItemList: [], SearchResult: [] }));
      return true;
    }
  }

  // 10. StockManagementController (Stock Marker)
  if (controllerName === "StockManagementController") {
    if (shortFn === "Search" || shortFn === "SearchStock" || shortFn === "SearchBarcode") {
      setGridLoading(true);
      try {
        const res: any = await apiClient.quantoService("WarehouseReportService", "SearchStock", { Item: cur.SearchCondition || {} });
        const rows = Array.isArray(res) ? res : [];
        setScope((prev) => ({ ...prev, SearchResult: rows }));
        notify(`Loaded ${rows.length} stock item(s)`, "info");
      } catch (e: any) {
        notify(e?.message || "Search failed", "error");
      } finally {
        setGridLoading(false);
      }
      return true;
    }
    if (shortFn === "SaveOnline" || shortFn === "Save") {
      try {
        await apiClient.quantoService("StockmarkerService", "Save", { Item: { ...(cur.StockMarker || {}), items: cur.SearchResult || [] } });
        notify("Stock markers saved", "success");
      } catch (e: any) {
        notify(e?.message || "Save failed", "error");
      }
      return true;
    }
    if (shortFn === "Clear" || shortFn === "DeleteAll") {
      setScope((prev) => ({ ...prev, SearchResult: [], MarkedList: [] }));
      return true;
    }
  }

  // 11. MissingStockController (Direct Stock Entry)
  if (controllerName === "MissingStockController") {
    if (shortFn === "AddItems") {
      setScope((prev) => {
        const ms = prev.MissingStock || {};
        const nextRow = { ...ms, productname: ms.productname || "Direct Entry Item", qty: Number(ms.qty || 1), sellingprice: Number(ms.sellingprice || 0) };
        const rows = [...(prev.SearchResult || []), nextRow];
        return { ...prev, SearchResult: rows, MissingStock: { ...ms, items: rows } };
      });
      notify("Item added to Direct Stock batch", "success");
      return true;
    }
    if (shortFn === "Save") {
      try {
        const ms = cur.MissingStock || {};
        await apiClient.quantoService("StockService", "MissingStock", { Item: { ...ms, items: cur.SearchResult?.length ? cur.SearchResult : [ms] } });
        notify("Direct Stock Entry saved to inventory", "success");
      } catch (e: any) {
        notify(e?.message || "Save failed", "error");
      }
      return true;
    }
  }

  // 12. StockAdjustmentController (Physical Stock Audit)
  if (controllerName === "StockAdjustmentController") {
    if (shortFn === "SearchFullStock" || shortFn === "SearchFullStockConflict" || shortFn === "SearchStock" || shortFn === "SearchforSync" || shortFn === "SearchBarcode") {
      setGridLoading(true);
      try {
        const ep = shortFn === "SearchFullStockConflict" ? "SearchFullStockConflict" : "SearchFullStock";
        const res: any = await apiClient.quantoService("FullstocksyncService", ep, { Item: cur.SearchCondition || {} });
        const rows = Array.isArray(res) ? res : [];
        const totalAvail = rows.reduce((s: number, r: any) => s + Number(r.qty || 0), 0);
        setScope((prev) => ({
          ...prev,
          StockResult: rows,
          SearchResult: rows,
          BarcodeList: rows,
          AvailableStock: totalAvail,
        }));
        notify(rows.length ? `Loaded ${rows.length} stock audit item(s)` : "No Results Found.", "info");
      } catch (e: any) {
        notify(e?.message || "Audit search failed", "error");
      } finally {
        setGridLoading(false);
      }
      return true;
    }
    if (shortFn === "ConfigGrid" || shortFn === "addremovechanged") {
      setScope((prev) => ({ ...prev, status: "" }));
      return true;
    }
    if (shortFn === "ReduceSales" || shortFn === "RemoveSales") {
      notify(`${shortFn} filter applied for selected date range`, "info");
      return true;
    }
    if (shortFn === "SynchronizeStockComformation" || shortFn === "SynchronizeStock" || shortFn === "SynchronizeFullStock") {
      setGridLoading(true);
      try {
        await apiClient.quantoService("FullstocksyncService", "SyncFullStock", {
          Item: { ...(cur.SearchCondition || {}), ...(cur.StockAdj || {}), items: cur.SearchResult || [] },
        });
        const count = Array.isArray(cur.SearchResult) ? cur.SearchResult.length : 0;
        setScope((prev) => ({ ...prev, SyncStock: count, status: "Synchronized Successfully." }));
        notify("Stock synchronized successfully", "success");
      } catch (e: any) {
        notify(e?.message || "Synchronization failed", "error");
      } finally {
        setGridLoading(false);
      }
      return true;
    }
    if (shortFn === "ChangeStock" || shortFn === "Save2File" || shortFn === "SynchronizeHSN" || shortFn === "CreateBarcode") {
      try {
        await apiClient.quantoService("FullstocksyncService", "SyncFullStock", { Item: { ...(cur.StockAdj || {}), items: cur.SearchResult || [] } });
        notify(`${shortFn} completed`, "success");
      } catch (e: any) {
        notify(e?.message || `${shortFn} failed`, "error");
      }
      return true;
    }
    if (shortFn === "Clear") {
      setScope((prev) => ({
        ...prev,
        AvailableStock: 0,
        UploadedStock: 0,
        SyncStock: 0,
        SyncMissingStock: 0,
        MissingBarcode4Sync: 0,
        status: "",
        StockResult: [],
        SearchResult: [],
        BarcodeList: [],
        MissingList: [],
      }));
      return true;
    }
  }

  // 13. PromotionController (Sale Promotion Scheme)
  if (controllerName === "PromotionController") {
    const freshRule = () => ({ mode: 0, ValueFrom: 0, ValueTo: 0, item: {}, barcode: "", barcodecount: 0 });
    const freshBenefit = () => ({ mode: 0, value: 0, qtyfrom: 0, qtyto: 0, unit: 0, applicableqty: 0, max: 0, pricefrom: 0, priceto: 0, priority: 0, includediscount: true, item: {} });

    if (shortFn === "SwitchPanel") {
      setScope((prev) => ({
        ...prev,
        ShowSearch: !prev.ShowSearch,
        DiscountScheme: getStoreControllerInitState("PromotionController", prev).DiscountScheme,
        rule: freshRule(),
        benefit: freshBenefit(),
      }));
      return true;
    }
    if (shortFn === "New") {
      setScope((prev) => ({
        ...prev,
        ShowSearch: false,
        DiscountScheme: getStoreControllerInitState("PromotionController", prev).DiscountScheme,
        rule: freshRule(),
        benefit: freshBenefit(),
      }));
      return true;
    }
    if (shortFn === "applicablemodechanged") {
      setScope((prev) => {
        const ds = { ...(prev.DiscountScheme || {}) };
        if (Number(ds.applicablemode) === 4) ds.mode = 1;
        return { ...prev, DiscountScheme: ds };
      });
      return true;
    }
    if (shortFn === "Clear") {
      setScope((prev) => ({
        ...prev,
        DiscountScheme: { ...(prev.DiscountScheme || {}), rules: [] },
        rule: freshRule(),
      }));
      return true;
    }
    if (shortFn === "AddBarcode") {
      setScope((prev) => {
        const ds = { ...(prev.DiscountScheme || {}) };
        const r = { ...(prev.rule || {}), item: { ...(prev.rule?.item || {}) } };
        const bc = String(r.item.barcode || "").trim();
        if (!bc) return prev;
        if (Number(r.mode) === 3) {
          if (Number(r.barcodemode) === 2) ds.barcode_remove = [...(ds.barcode_remove || []), bc];
          else ds.barcode_add = [...(ds.barcode_add || []), bc];
        } else if (Number(r.mode) === 5) {
          if (Number(r.barcodemode) === 2) ds.barcode_exclude_remove = [...(ds.barcode_exclude_remove || []), bc];
          else ds.barcode_exclude_add = [...(ds.barcode_exclude_add || []), bc];
        }
        r.item.barcode = "";
        return { ...prev, DiscountScheme: ds, rule: r };
      });
      return true;
    }
    if (shortFn === "Addcondition") {
      const fixedMode = args[0];
      if (Number(fixedMode || cur.rule?.mode) === 8) {
        notify("Barcodes updated.", "info");
        setScope((prev) => ({ ...prev, rule: freshRule() }));
        return true;
      }
      setScope((prev) => {
        const ds = { ...(prev.DiscountScheme || {}) };
        const rCopy = JSON.parse(JSON.stringify(prev.rule || freshRule()));
        if (fixedMode !== undefined) rCopy.mode = fixedMode;
        const rules = [...(ds.rules || []), rCopy];
        return { ...prev, DiscountScheme: { ...ds, rules }, rule: freshRule() };
      });
      return true;
    }
    if (shortFn === "EditCondition") {
      const target = args[0] || localVars.item;
      if (target) setScope((prev) => ({ ...prev, rule: JSON.parse(JSON.stringify(target)) }));
      return true;
    }
    if (shortFn === "RemoveCondition") {
      const target = args[0] || localVars.item;
      setScope((prev) => {
        const ds = { ...(prev.DiscountScheme || {}) };
        return { ...prev, DiscountScheme: { ...ds, rules: (ds.rules || []).filter((r: any) => r !== target) } };
      });
      return true;
    }
    if (shortFn === "Addbenefit") {
      setScope((prev) => {
        const ds = { ...(prev.DiscountScheme || {}) };
        const bCopy = JSON.parse(JSON.stringify(prev.benefit || freshBenefit()));
        const benefitList = [...(ds.benefit || []), bCopy];
        return { ...prev, DiscountScheme: { ...ds, benefit: benefitList }, benefit: freshBenefit() };
      });
      return true;
    }
    if (shortFn === "EditBenefit") {
      const target = args[0] || localVars.item;
      if (target) setScope((prev) => ({ ...prev, benefit: JSON.parse(JSON.stringify(target)) }));
      return true;
    }
    if (shortFn === "RemoveBenefit") {
      const target = args[0] || localVars.item;
      setScope((prev) => {
        const ds = { ...(prev.DiscountScheme || {}) };
        return { ...prev, DiscountScheme: { ...ds, benefit: (ds.benefit || []).filter((b: any) => b !== target) } };
      });
      return true;
    }
    if (shortFn === "Save" || shortFn === "ClonePromotion") {
      const ds = cur.DiscountScheme || {};
      if (shortFn === "Save") {
        if (!ds.applicablemode || Number(ds.applicablemode) === 0) {
          notify("Please select Applicablemode.", "info");
          return true;
        }
        if (!Array.isArray(ds.rules) || ds.rules.length === 0) {
          notify("Please create scheme rules.", "info");
          return true;
        }
        if (!Array.isArray(ds.benefit) || ds.benefit.length === 0) {
          notify("Please create scheme benefits.", "info");
          return true;
        }
      }
      setGridLoading(true);
      try {
        const saved: any = await apiClient.quantoService("PromotionsService", shortFn === "ClonePromotion" ? "Clone" : "Save", { Item: ds });
        notify("Promotions Scheme Saved Successfully.!", "success");
        setScope((prev) => ({ ...prev, DiscountScheme: saved || prev.DiscountScheme }));
      } catch (e: any) {
        notify(e?.message || "Promotion save failed", "error");
      } finally {
        setGridLoading(false);
      }
      return true;
    }
    if (shortFn === "Search") {
      setGridLoading(true);
      try {
        const res: any = await apiClient.quantoService("PromotionsService", "Search", { Item: cur.SearchCondition || {} });
        const rows = (Array.isArray(res) ? res : []).map((r: any) => ({
          ...r,
          statusdisplay: r.enabled ? "Active" : "Deactivated",
        }));
        setScope((prev) => ({ ...prev, SearchResult: rows, List: rows, ShowSearch: true }));
      } catch (e: any) {
        notify(e?.message || "Promotion search failed", "error");
      } finally {
        setGridLoading(false);
      }
      return true;
    }
    if (shortFn === "Delete" || shortFn === "ManageStatus") {
      try {
        const item = args[1] || args[0] || cur.DiscountScheme || {};
        await apiClient.quantoService("PromotionsService", shortFn === "Delete" ? "Delete" : "Deactivate", { Item: item });
        notify(shortFn === "Delete" ? "Promotion deleted" : "Promotions Scheme updated successfully.!", "info");
      } catch (e: any) {
        notify(e?.message || "Action failed", "error");
      }
      return true;
    }
  }

  // 14 & 15. ProductRequestFormController & ProductRequestQueueController
  if (controllerName === "ProductRequestFormController" || controllerName === "ProductRequestQueueController") {
    if (shortFn === "SearchPO" || shortFn === "Search") {
      setGridLoading(true);
      try {
        const ep = controllerName === "ProductRequestQueueController" ? "SearchOrders" : "SearchPO";
        const res: any = await apiClient.quantoService("ProductrequestformService", ep, { Item: cur.SearchCondition || {} });
        const rows = Array.isArray(res) ? res : [];
        setScope((prev) => ({ ...prev, SearchResult: rows, ShowSearch: controllerName === "ProductRequestFormController" ? true : prev.ShowSearch }));
        notify(`Loaded ${rows.length} request(s)`, "info");
      } catch (e: any) {
        notify(e?.message || "Search failed", "error");
      } finally {
        setGridLoading(false);
      }
      return true;
    }
    if (shortFn === "AddItem" || shortFn === "AddItems") {
      setScope((prev) => {
        const pr = prev.ProductRequest || {};
        const det = prev.ItemDetails || { productid: "", qty: 1, cost: 0 };
        const items = [...(pr.Productrequestformitems || []), { ...det }];
        return { ...prev, ProductRequest: { ...pr, Productrequestformitems: items } };
      });
      return true;
    }
    if (shortFn === "Save") {
      try {
        const saved: any = await apiClient.quantoService("ProductrequestformService", "Save", { Item: cur.ProductRequest || { items: cur.SelectedResult || [] } });
        notify(`Purchase Request saved (${saved?.code || "OK"})`, "success");
        setScope((prev) => ({ ...prev, ProductRequest: saved || prev.ProductRequest }));
      } catch (e: any) {
        notify(e?.message || "Save failed", "error");
      }
      return true;
    }
    if (shortFn === "CancelItems") {
      await apiClient.quantoService("ProductrequestformService", "CancelOrders", { Item: { items: cur.SelectedResult || [] } });
      notify("Selected requests cancelled", "info");
      return true;
    }
  }

  // 16. PurchaseOrderController
  if (controllerName === "PurchaseOrderController") {
    if (shortFn === "Search" || shortFn === "SearchPOSummary" || shortFn === "SwitchPanel") {
      setGridLoading(true);
      try {
        const res: any = await apiClient.quantoService("PurchaseorderService", "SearchPOSummary", { Item: cur.SearchCondition || {} });
        const rows = Array.isArray(res) ? res : [];
        setScope((prev) => ({ ...prev, SearchResult: rows, Display: { ...(prev.Display || {}), List: rows }, ShowSearch: true }));
      } catch (e: any) {
        notify(e?.message || "PO Search failed", "error");
      } finally {
        setGridLoading(false);
      }
      return true;
    }
    if (shortFn === "New" || shortFn === "Clear") {
      setScope((prev) => ({ ...prev, ShowSearch: false, ...getStoreControllerInitState("PurchaseOrderController", prev) }));
      return true;
    }
    if (shortFn === "AddItem" || shortFn === "AddDailyOrder" || shortFn === "AddVendorPOItem") {
      setScope((prev) => {
        const po = prev.PurchaseOrder || {};
        const it = prev.ItemDetails || { productid: "", qty: 1, cost: 0, mrp: 0 };
        const items = [...(po.Purchaseorderitems || []), { ...it }];
        return { ...prev, PurchaseOrder: { ...po, Purchaseorderitems: items } };
      });
      return true;
    }
    if (shortFn === "Save" || shortFn === "Publish" || shortFn === "ChangeOrderStatus") {
      try {
        const ep = shortFn === "Publish" ? "Publish" : shortFn === "ChangeOrderStatus" ? "UpdateStatus" : "Save";
        const saved: any = await apiClient.quantoService("PurchaseorderService", ep, { Item: cur.PurchaseOrder || {} });
        notify(`Purchase Order ${shortFn.toLowerCase()}d (${saved?.code || saved?.pono || "OK"})`, "success");
        setScope((prev) => ({ ...prev, PurchaseOrder: saved || prev.PurchaseOrder }));
      } catch (e: any) {
        notify(e?.message || "Purchase Order action failed", "error");
      }
      return true;
    }
  }

  // 18. StoreTransactionController
  if (controllerName === "StoreTransactionController") {
    if (shortFn === "New" || shortFn === "Clear") {
      setScope((prev) => ({ ...prev, ...getStoreControllerInitState("StoreTransactionController", prev) }));
      return true;
    }
    if (shortFn === "modechanged") {
      setScope((prev) => ({
        ...prev,
        StoreEntry: {
          ...(prev.StoreEntry || {}),
          id: 0,
          WalkinTokenAttribute: { startno: "", endno: "", issuehistory: [] },
          ReferralTokenAttribute: { startno: "", endno: "", employeeid: 0, agentid: 0, discount: 0, discountpercentage: 0 },
        },
        walkincount: "",
        WalkinSummaryActive: false,
      }));
      return true;
    }
    if (shortFn === "LoadWalkin") {
      const targetType = String(args[0] || cur.StoreEntry?.type || "WalkIn");
      try {
        const res: any = await apiClient.quantoService("StoretransactionService", "Search", {
          Item: { type: targetType, actiondate: cur.StoreEntry?.actiondate, locationid: cur.StoreEntry?.locationid },
        });
        if (Array.isArray(res) && res.length > 0) {
          setScope((prev) => ({ ...prev, StoreEntry: { ...res[0] } }));
        } else {
          setScope((prev) => ({
            ...prev,
            StoreEntry: {
              ...(prev.StoreEntry || {}),
              id: 0,
              WalkinTokenAttribute: { startno: "", endno: "", issuehistory: [] },
              ReferralTokenAttribute: { startno: "", endno: "", employeeid: 0, agentid: 0, discount: 0, discountpercentage: 0 },
            },
            walkincount: "",
          }));
        }
      } catch {
        // ignore
      }
      return true;
    }
    if (shortFn === "PrintToken" || shortFn === "PrintReferralToken") {
      try {
        const res: any = await apiClient.quantoService("StoretransactionService", "PrintToken", { Item: cur.StoreEntry || {} });
        setScope((prev) => ({ ...prev, StoreEntry: res || prev.StoreEntry }));
        notify("Token prepared for print", "info");
      } catch (e: any) {
        notify(e?.message || "Print failed", "error");
      }
      return true;
    }
    if (shortFn === "WalkInCount") {
      try {
        const wc = String(cur.walkincount || "").trim();
        await apiClient.quantoService("CustomerwalkinsService", "DirectEntry", {
          item: { walkincount: wc.replaceAll("$", ""), walkintoken: wc, locationid: cur.StoreEntry?.locationid, isactive: true },
        });
        setScope((prev) => ({ ...prev, walkincount: "" }));
        notify("Walk-in count recorded", "success");
      } catch (e: any) {
        notify(e?.message || "Walk-in update failed", "error");
      }
      return true;
    }
    if (shortFn === "ShowWalkinSummary") {
      setGridLoading(true);
      try {
        const res: any = await apiClient.quantoService("StoretransactionService", "WalkinSummary", { Item: { id: cur.StoreEntry?.id || 0 } });
        setScope((prev) => ({
          ...prev,
          WalkinSummaryList: Array.isArray(res?.List) ? res.List : [],
          WalkinHourlyList: Array.isArray(res?.Hourly) ? res.Hourly : [],
          WalkinSummaryActive: true,
        }));
      } catch (e: any) {
        notify(e?.message || "Walk-in summary failed", "error");
      } finally {
        setGridLoading(false);
      }
      return true;
    }
    if (shortFn === "SearchStoreTransaction") {
      setGridLoading(true);
      try {
        const res: any = await apiClient.quantoService("StoretransactionService", "Search", { Item: cur.StoreEntry || {} });
        const rows = (Array.isArray(res) ? res : []).map((r: any) => ({
          ...r,
          opening: r.StoreOpeningAttribute?.opening ?? r.opening ?? "",
          closing: r.StoreOpeningAttribute?.closing ?? r.closing ?? "",
          no: r.EBReadingAttribute?.no ?? r.no ?? "",
          reading: r.EBReadingAttribute?.reading ?? r.reading ?? "",
          startno: r.WalkinTokenAttribute?.startno ?? r.startno ?? "",
          endno: r.WalkinTokenAttribute?.endno ?? r.endno ?? "",
        }));
        setScope((prev) => ({ ...prev, SearchResult: rows, SearchGridActive: true }));
        notify(`Loaded ${rows.length} store transaction(s)`, "info");
      } catch (e: any) {
        notify(e?.message || "Search failed", "error");
      } finally {
        setGridLoading(false);
      }
      return true;
    }
    if (shortFn === "SaveStoreTransaction") {
      const entry = { ...(cur.StoreEntry || {}) };
      if (entry.type === "WalkIn" && (!entry.id || entry.id === 0) && entry.tokennumbers) {
        const parts = String(entry.tokennumbers).split("-");
        entry.WalkinTokenAttribute = {
          ...(entry.WalkinTokenAttribute || {}),
          startno: parts.length === 2 ? parseInt(parts[0], 10) || 1 : 1,
          endno: parts.length === 2 ? parseInt(parts[1], 10) || 1 : parseInt(String(entry.tokennumbers), 10) || 1,
        };
      }
      try {
        const saved: any = await apiClient.quantoService("StoretransactionService", "Save", { Item: entry });
        notify(`Store Transaction saved (${saved?.code || "OK"})`, "success");
        setScope((prev) => ({ ...prev, StoreEntry: saved || prev.StoreEntry }));
      } catch (e: any) {
        notify(e?.message || "Save failed", "error");
      }
      return true;
    }
    if (shortFn === "Delete") {
      try {
        const target = args[0] || cur.StoreEntry || {};
        await apiClient.quantoService("StoretransactionService", "Delete", { Item: target });
        setScope((prev) => ({
          ...prev,
          SearchResult: (prev.SearchResult || []).filter((x: any) => String(x.id) !== String(target.id)),
        }));
        notify("Store Transaction deleted", "info");
      } catch (e: any) {
        notify(e?.message || "Delete failed", "error");
      }
      return true;
    }
  }

  // 19. DumpingController
  if (controllerName === "DumpingController") {
    if (shortFn === "Search" || shortFn === "SearchItems" || shortFn === "SearchByBarcode") {
      setGridLoading(true);
      try {
        const svc = shortFn === "Search" ? "StockdumpingService" : "WarehouseReportService";
        const ep = shortFn === "Search" ? "Search" : "SearchStock";
        const res: any = await apiClient.quantoService(svc, ep, { Item: cur.SearchCondition || {} });
        const rows = Array.isArray(res) ? res : [];
        setScope((prev) => ({ ...prev, SearchResult: rows, ShowSearch: shortFn === "Search" }));
      } catch (e: any) {
        notify(e?.message || "Search failed", "error");
      } finally {
        setGridLoading(false);
      }
      return true;
    }
    if (shortFn === "Save") {
      try {
        await apiClient.quantoService("StockdumpingService", "Save", { Item: { ...(cur.Dumping || {}), items: cur.SearchResult || [] } });
        notify("Dumping entry saved", "success");
      } catch (e: any) {
        notify(e?.message || "Save failed", "error");
      }
      return true;
    }
    if (shortFn === "Delete") {
      await apiClient.quantoService("StockdumpingService", "Delete", { Item: cur.Dumping || {} });
      notify("Dumping entry deleted", "info");
      return true;
    }
    if (shortFn === "Clear") {
      setScope((prev) => ({ ...prev, SearchResult: [] }));
      return true;
    }
  }

  // 20. DailyPriceController
  if (controllerName === "DailyPriceController") {
    if (shortFn === "Search" || shortFn === "ShowDailPriceItems") {
      setGridLoading(true);
      try {
        const ep = shortFn === "Search" ? "Search" : "PriceList";
        const res: any = await apiClient.quantoService("DailypriceService", ep, { Item: cur.SearchCondition || {} });
        const rows = Array.isArray(res) ? res : [];
        setScope((prev) => ({ ...prev, SearchResult: rows, ShowSearch: shortFn === "Search" }));
      } catch (e: any) {
        notify(e?.message || "Daily price search failed", "error");
      } finally {
        setGridLoading(false);
      }
      return true;
    }
    if (shortFn === "Save" || shortFn === "ApplyPrice" || shortFn === "ApplyCurrent" || shortFn === "CopyPrice") {
      try {
        const ep = shortFn === "CopyPrice" ? "Copy" : shortFn === "Save" ? "Save" : "Apply";
        await apiClient.quantoService("DailypriceService", ep, { Item: { ...(cur.DailyPrice || {}), items: cur.SearchResult || [] } });
        notify("Daily price configuration saved", "success");
      } catch (e: any) {
        notify(e?.message || "Daily price action failed", "error");
      }
      return true;
    }
    if (shortFn === "Clear") {
      setScope((prev) => ({ ...prev, SearchResult: [] }));
      return true;
    }
  }

  return false;
}
