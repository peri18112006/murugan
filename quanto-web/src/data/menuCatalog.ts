export type ModuleKey =
  | "sub_wh"
  | "sub_mfg"
  | "sub_sales"
  | "sub_crm"
  | "sub_fin"
  | "sub_store"
  | "sub_hr"
  | "sub_anal"
  | "sub_pro"
  | "sub_set";

export interface SubMenuItem {
  id: string;
  title: string;
  subtitle: string;
  route: string;
  iconName: string;
  licenseFlag?: keyof LicenseFlags;
}

export interface ModuleCategory {
  key: ModuleKey;
  title: string;
  sidebarTitle: string;
  subtitle: string;
  iconSrc: string;
  route: string;
  accentColor: string;
  licenseFlag?: keyof LicenseFlags;
  items: SubMenuItem[];
}

export interface LicenseFlags {
  manufacture: boolean;
  payroll: boolean;
  jobwork: boolean;
  imagegallery: boolean;
  promotions: boolean;
  intray: boolean;
  finance: boolean;
  crm: boolean;
  purchaseorder: boolean;
  basicanalytical: boolean;
  advanceanalytical: boolean;
  tallyintegration: boolean;
  delivery: boolean;
}

export const MENU_ACCENT_COLORS = [
  "#2c3e50",
  "#95a5a6",
  "#8e44ad",
  "#f1c40f",
  "#27ae60",
  "#e67e22",
  "#2980b9",
  "#f39c12",
  "#c0392b",
  "#16a085",
  "#7f8c8d",
  "#e74c3c",
];

export const MODULE_CATALOG: ModuleCategory[] = [
  {
    key: "sub_wh",
    title: "Warehouse",
    sidebarTitle: "Warehouse",
    subtitle: "Inventory Management",
    iconSrc: "/assets/warehouse.png",
    route: "/submenusub_wh",
    accentColor: "#003d55",
    items: [
      { id: "LRInbox", title: "Dashboard", subtitle: "Warehouse Overview", route: "/LRInbox", iconName: "LayoutDashboard" },
      { id: "Courier", title: "Courier", subtitle: "Delivery Management", route: "/Courier", iconName: "Truck" },
      { id: "LREntry", title: "Transport Entry", subtitle: "LR Management", route: "/LREntry", iconName: "PackageCheck" },
      { id: "Invoice", title: "Invoice", subtitle: "LR Invoice", route: "/Invoice", iconName: "FileText" },
      { id: "LRInvoiceItems", title: "Inventory Entry", subtitle: "GRN Processing", route: "/LRInvoiceItems", iconName: "ClipboardList" },
      { id: "LRInvoicePrice", title: "Product Pricing", subtitle: "Margin & MRP", route: "/LRInvoicePrice", iconName: "IndianRupee" },
      { id: "DirectPurchase", title: "Direct Purchase", subtitle: "Purchase Entry", route: "/DirectPurchase", iconName: "ShoppingCart" },
      { id: "LRPOGrn", title: "GRN", subtitle: "Purchase Order", route: "/LRPOGrn", iconName: "FileCheck" },
      { id: "barcode", title: "Barcode", subtitle: "Generation", route: "/barcode", iconName: "Barcode" },
      { id: "IssueLR", title: "Transport Issue", subtitle: "Issue Entry", route: "/IssueLR", iconName: "ArrowUpCircle" },
      { id: "ReceiptLR", title: "Transport Receipt", subtitle: "Receipt Entry", route: "/ReceiptLR", iconName: "CheckCircle2" },
      { id: "Outward", title: "Stock Outward", subtitle: "Outward Entry", route: "/Outward", iconName: "Send" },
      { id: "ReceiveGoods", title: "Receive Goods", subtitle: "Goods Receipt", route: "/ReceiveGoods", iconName: "PackageOpen" },
      { id: "StockAdj", title: "Physical Stock", subtitle: "Stock Audit", route: "/StockAdj", iconName: "ScanLine" },
      { id: "PurchaseReturn", title: "Purchase Return", subtitle: "Return Entry", route: "/PurchaseReturn", iconName: "RotateCcw" },
      { id: "ItemSearch", title: "Stock Item", subtitle: "Item Locator", route: "/ItemSearch", iconName: "Search" },
      { id: "JobWorkSample", title: "JobWork", subtitle: "Sample", route: "/JobWorkSample", iconName: "Layers" },
      { id: "Reports", title: "Reports", subtitle: "Warehouse Reports", route: "/Reports", iconName: "BarChart3" },
    ],
  },
  {
    key: "sub_mfg",
    title: "Production",
    sidebarTitle: "Production",
    subtitle: "Manufacturing",
    iconSrc: "/assets/stiching.png",
    route: "/submenusub_mfg",
    accentColor: "#8e44ad",
    licenseFlag: "manufacture",
    items: [
      { id: "ComponentPO", title: "Component PO", subtitle: "Purchase Orders", route: "/ComponentPO", iconName: "FileText" },
      { id: "BOMConsumption", title: "BOM Consumption", subtitle: "Material Usage", route: "/BOMConsumption", iconName: "Layers" },
      { id: "bominvoice", title: "BOM Purchase", subtitle: "Purchase Invoice", route: "/bominvoice", iconName: "Receipt" },
      { id: "BOMPurchaseReturn", title: "BOM Return", subtitle: "Return Management", route: "/BOMPurchaseReturn", iconName: "RotateCcw" },
      { id: "BOMOutward", title: "BOM Outward", subtitle: "Outward Entry", route: "/BOMOutward", iconName: "Send" },
      { id: "BOMInward", title: "BOM Inward", subtitle: "Inward Entry", route: "/BOMInward", iconName: "PackageOpen" },
      { id: "workorder", title: "Work Order", subtitle: "Production Orders", route: "/workorder", iconName: "Hammer" },
      { id: "joborder", title: "Job Order", subtitle: "Job Management", route: "/joborder", iconName: "Wrench" },
      { id: "woinbox", title: "Work Order Inbox", subtitle: "Order Management", route: "/woinbox", iconName: "Inbox" },
      { id: "wogrn", title: "Work Order GRN", subtitle: "Goods Receipt", route: "/wogrn", iconName: "ClipboardCheck" },
      { id: "Mfgswatch", title: "Swatch/Folders", subtitle: "Sample Management", route: "/Mfgswatch", iconName: "Palette" },
      { id: "mfgsampleinbox", title: "Samples Inbox", subtitle: "Sample Management", route: "/mfgsampleinbox", iconName: "FolderOpen" },
      { id: "MfgTailoring", title: "Tailoring", subtitle: "Custom Fitting", route: "/MfgTailoring", iconName: "Scissors" },
      { id: "stockbinbox", title: "BIN Manager", subtitle: "Storage Management", route: "/stockbinbox", iconName: "Boxes" },
      { id: "skucreation", title: "Design SKU", subtitle: "Product Design", route: "/skucreation", iconName: "Sparkles" },
      { id: "bommaster", title: "Component Master", subtitle: "BOM Components", route: "/bommaster", iconName: "Cpu" },
      { id: "BinStorage", title: "BIN Configuration", subtitle: "Storage Setup", route: "/BinStorage", iconName: "Settings2" },
      { id: "UniqueSequence", title: "Unique Sequence", subtitle: "Sequence Management", route: "/UniqueSequence", iconName: "Hash" },
      { id: "MGRReflist", title: "Configuration", subtitle: "System Setup", route: "/MGRReflist", iconName: "Sliders" },
      { id: "MFGReports", title: "Reports", subtitle: "Manufacturing Reports", route: "/MFGReports", iconName: "BarChart3" },
      { id: "GatePass", title: "Gate Pass", subtitle: "Gate Pass", route: "/GatePass", iconName: "ShieldCheck" },
    ],
  },
  {
    key: "sub_sales",
    title: "Sales",
    sidebarTitle: "Sales",
    subtitle: "Retail Management",
    iconSrc: "/assets/sale.png",
    route: "/submenusub_sales",
    accentColor: "#27ae60",
    items: [
      { id: "SalesOffer", title: "POS Sales", subtitle: "Point of Sale", route: "/SalesOffer", iconName: "ShoppingBag" },
      { id: "SalesOfferReturn", title: "POS Sales Return", subtitle: "Return Management", route: "/SalesOfferReturn", iconName: "RotateCcw" },
      { id: "POSInvoice", title: "Dealer Sales Invoice", subtitle: "Invoice Management", route: "/POSInvoice", iconName: "FileText" },
      { id: "POSInvoiceReturn", title: "Dealer Invoice Return", subtitle: "Invoice Returns", route: "/POSInvoiceReturn", iconName: "Undo2" },
      { id: "NonTextileSale", title: "Touch Sales", subtitle: "Quick Sales", route: "/NonTextileSale", iconName: "Tablet" },
      { id: "Settlements", title: "Settlement", subtitle: "Payment Settlement", route: "/Settlements", iconName: "Wallet" },
      { id: "Delivery", title: "Delivery", subtitle: "Delivery Management", route: "/Delivery", iconName: "Truck" },
      { id: "GiftDelivery", title: "Gift Delivery", subtitle: "Gift Management", route: "/GiftDelivery", iconName: "Gift" },
      { id: "GiftDeliveryIssue", title: "Gift Delivery Issue", subtitle: "Issue Management", route: "/GiftDeliveryIssue", iconName: "PackageCheck" },
      { id: "GiftCouponIssue", title: "Gift Coupon Issue", subtitle: "Coupon Management", route: "/GiftCouponIssue", iconName: "Ticket" },
      { id: "Alteration", title: "Alteration", subtitle: "Modification Service", route: "/Alteration", iconName: "Scissors" },
      { id: "BulkSaleOffer", title: "Sales on Approval", subtitle: "Approval Sales", route: "/BulkSaleOffer", iconName: "ShoppingCart" },
      { id: "ItemSearch", title: "Stock Item Locator", subtitle: "Item Search", route: "/ItemSearch", iconName: "Search" },
      { id: "Openingcash", title: "Cash Opening", subtitle: "Cash Management", route: "/Openingcash", iconName: "Coins" },
      { id: "Closingcash", title: "Cash Closing", subtitle: "End of Day", route: "/Closingcash", iconName: "Lock" },
      { id: "EmpSticker", title: "Employee Sticker", subtitle: "Employee Management", route: "/EmpSticker", iconName: "BadgeCheck" },
      { id: "PromotionStatus", title: "Promotion Activator", subtitle: "Promotion Management", route: "/PromotionStatus", iconName: "Percent" },
      { id: "SalesInbox", title: "B2B Sales Inbox", subtitle: "Business Orders", route: "/SalesInbox", iconName: "Inbox" },
      { id: "SReports", title: "Reports", subtitle: "Sales Reports", route: "/SReports", iconName: "BarChart3" },
    ],
  },
  {
    key: "sub_crm",
    title: "CRM",
    sidebarTitle: "CRM",
    subtitle: "Customer Relations",
    iconSrc: "/assets/crm6.png",
    route: "/submenusub_crm",
    accentColor: "#2980b9",
    items: [
      { id: "Customer", title: "Customer", subtitle: "Customer Master", route: "/Customer", iconName: "Users" },
      { id: "CustomerAdvManager", title: "Customer Orders", subtitle: "Order Management", route: "/CustomerAdvManager", iconName: "ClipboardList" },
      { id: "BillPrint", title: "Bill Print", subtitle: "Print Management", route: "/BillPrint", iconName: "Printer" },
      { id: "LoyaltyMgmt", title: "Loyalty Management", subtitle: "Rewards Program", route: "/LoyaltyMgmt", iconName: "Award" },
      { id: "GiftVoucher", title: "Gift Voucher", subtitle: "Voucher Management", route: "/GiftVoucher", iconName: "Ticket" },
      { id: "Coupon", title: "Gift Coupon", subtitle: "Coupon Management", route: "/Coupon", iconName: "Tags" },
      { id: "PriceList", title: "Price List", subtitle: "Customer Pricing", route: "/PriceList", iconName: "ListOrdered" },
      { id: "CRMAnalyser", title: "CRM Analyser", subtitle: "Customer Analytics", route: "/CRMAnalyser", iconName: "PieChart" },
      { id: "SendSMS", title: "Send SMS", subtitle: "Communication", route: "/SendSMS", iconName: "MessageSquare" },
      { id: "FBDashboard", title: "Feedback Dashboard", subtitle: "Customer Feedback", route: "/FBDashboard", iconName: "Smile" },
      { id: "FBQuestion", title: "Feedback Questions", subtitle: "Question Management", route: "/FBQuestion", iconName: "HelpCircle" },
      { id: "FBReport", title: "Feedback Report", subtitle: "Feedback Analytics", route: "/FBReport", iconName: "BarChart2" },
      { id: "FBConfig", title: "Feedback Form Config", subtitle: "Form Setup", route: "/FBConfig", iconName: "Settings2" },
      { id: "CustomerDivert", title: "Customer Divert", subtitle: "Customer Routing", route: "/CustomerDivert", iconName: "GitBranch" },
      { id: "LeadManagement", title: "Lead Management", subtitle: "Lead Tracking", route: "/LeadManagement", iconName: "Target" },
      { id: "CRMConfig", title: "Self Registration", subtitle: "Customer Registration", route: "/CRMConfig", iconName: "UserPlus" },
    ],
  },
  {
    key: "sub_fin",
    title: "Finance",
    sidebarTitle: "Finance",
    subtitle: "Financial Management",
    iconSrc: "/assets/finance.png",
    route: "/submenusub_fin",
    accentColor: "#16a085",
    items: [
      { id: "supplierpayment", title: "Supplier Payment", subtitle: "Payment Management", route: "/supplierpayment", iconName: "CreditCard" },
      { id: "transportpayment", title: "Transport Payment", subtitle: "Transport Finance", route: "/transportpayment", iconName: "Truck" },
      { id: "agentpayment", title: "Agent Payment", subtitle: "Agent Commission", route: "/agentpayment", iconName: "UserCheck" },
      { id: "customerpayment", title: "Credit Sale Collection", subtitle: "Collection Management", route: "/customerpayment", iconName: "Wallet" },
      { id: "customercreditnote", title: "Credit Note", subtitle: "Credit Adjustments", route: "/customercreditnote", iconName: "FileMinus" },
      { id: "gstinbox", title: "GST Inbox", subtitle: "Tax Management", route: "/gstinbox", iconName: "Landmark" },
      { id: "ledger", title: "Manage Ledger", subtitle: "Ledger Management", route: "/ledger", iconName: "BookOpen" },
      { id: "voucher", title: "Voucher Entry", subtitle: "Voucher Management", route: "/voucher", iconName: "Receipt" },
      { id: "petticash", title: "Petty Cash", subtitle: "Cash Management", route: "/petticash", iconName: "Coins" },
      { id: "ChequeBox", title: "Cheque Book", subtitle: "Cheque Management", route: "/ChequeBox", iconName: "FileSpreadsheet" },
      { id: "BRS", title: "BRS Book", subtitle: "Bank Reconciliation", route: "/BRS", iconName: "Scale" },
      { id: "daybook", title: "Daybook", subtitle: "Daily Transactions", route: "/daybook", iconName: "Calendar" },
      { id: "ledgerpayable", title: "Payable", subtitle: "Accounts Payable", route: "/ledgerpayable", iconName: "ArrowUpRight" },
      { id: "ledgerreceivable", title: "Receivable", subtitle: "Accounts Receivable", route: "/ledgerreceivable", iconName: "ArrowDownLeft" },
      { id: "trailbalance", title: "Trial Balance", subtitle: "Balance Verification", route: "/trailbalance", iconName: "Scale" },
      { id: "tradingaccount", title: "Trading Account", subtitle: "Trading Analysis", route: "/tradingaccount", iconName: "TrendingUp" },
      { id: "profitandloss", title: "Profit & Loss Account", subtitle: "P&L Analysis", route: "/profitandloss", iconName: "LineChart" },
      { id: "balancesheet", title: "Balance Sheet", subtitle: "Financial Position", route: "/balancesheet", iconName: "Landmark" },
      { id: "loanreconciliation", title: "Loan Reconciliation", subtitle: "Loan Management", route: "/loanreconciliation", iconName: "RefreshCw" },
      { id: "incentiveprocess", title: "Incentive Report", subtitle: "Incentive Management", route: "/incentiveprocess", iconName: "Award" },
      { id: "tallyintegration", title: "Tally Integration", subtitle: "Tally Sync", route: "/tallyintegration", iconName: "ArrowLeftRight" },
      { id: "oodointegration", title: "Odoo Integration", subtitle: "Odoo Sync", route: "/oodointegration", iconName: "Globe" },
      { id: "TallyConfig", title: "Tally Configuration", subtitle: "Tally Setup", route: "/TallyConfig", iconName: "Sliders" },
      { id: "OpeningBalance", title: "Opening Balance", subtitle: "Balance Setup", route: "/OpeningBalance", iconName: "Database" },
    ],
  },
  {
    key: "sub_store",
    title: "Store",
    sidebarTitle: "Store",
    subtitle: "Store Management",
    iconSrc: "/assets/purchase.png",
    route: "/submenusub_store",
    accentColor: "#e67e22",
    items: [
      { id: "Inward", title: "Stock Inward", subtitle: "Stock Receiving", route: "/Inward", iconName: "PackagePlus" },
      { id: "ReturnGoods", title: "Transfer Goods", subtitle: "Goods Transfer", route: "/ReturnGoods", iconName: "ArrowLeftRight" },
      { id: "SalesEdit", title: "Bill Edit", subtitle: "Sales Bill Edit", route: "/SalesEdit", iconName: "Edit" },
      { id: "TailoringOrder", title: "Tailoring Order", subtitle: "Tailoring Management", route: "/TailoringOrder", iconName: "Scissors" },
      { id: "SplitBarcode", title: "Split Barcode", subtitle: "Barcode Splitting", route: "/SplitBarcode", iconName: "Split" },
      { id: "PackBarcode", title: "Gift Pack Creation", subtitle: "Gift Packaging", route: "/PackBarcode", iconName: "Package" },
      { id: "LastBitBarcode", title: "Last Bit Conversion", subtitle: "Bit Conversion", route: "/LastBitBarcode", iconName: "Scissors" },
      { id: "PriceChanger", title: "Price Changer", subtitle: "Price Management", route: "/PriceChanger", iconName: "Tag" },
      { id: "StockManagement", title: "Stock Marker", subtitle: "Stock Marking", route: "/StockManagement", iconName: "BookmarkCheck" },
      { id: "MissingStock", title: "Direct Stock Entry", subtitle: "Stock Entry", route: "/MissingStock", iconName: "PlusSquare" },
      { id: "StockAdj", title: "Physical Stock Audit", subtitle: "Stock Audit", route: "/StockAdj", iconName: "ScanLine" },
      { id: "PromotionScheme", title: "Sale Promotion Scheme", subtitle: "Promotion Management", route: "/PromotionScheme", iconName: "Percent" },
      { id: "ProductRequestForm", title: "Purchase Request", subtitle: "Request Form", route: "/ProductRequestForm", iconName: "FilePlus" },
      { id: "ProductRequestQueue", title: "Purchase Request Queue", subtitle: "Request Queue", route: "/ProductRequestQueue", iconName: "ListChecks" },
      { id: "PurchaseOrder", title: "Purchase Order", subtitle: "Order Management", route: "/PurchaseOrder", iconName: "ShoppingCart" },
      { id: "StoreTransaction", title: "Store Transaction", subtitle: "Transaction Management", route: "/StoreTransaction", iconName: "Activity" },
      { id: "Dumping", title: "Dumping", subtitle: "Dump Management", route: "/Dumping", iconName: "Archive" },
      { id: "DailyPrice", title: "Daily Price", subtitle: "Price Management", route: "/DailyPrice", iconName: "IndianRupee" },
    ],
  },
  {
    key: "sub_hr",
    title: "HR",
    sidebarTitle: "HR",
    subtitle: "Human Resources",
    iconSrc: "/assets/hr.png",
    route: "/submenusub_hr",
    accentColor: "#c0392b",
    licenseFlag: "payroll",
    items: [
      { id: "Employee", title: "Employee", subtitle: "Employee Management", route: "/Employee", iconName: "Users" },
      { id: "EmployeeIncharge", title: "Employee Incharge", subtitle: "Incharge Management", route: "/EmployeeIncharge", iconName: "UserCog" },
      { id: "SalaryStructure", title: "Salary Structure", subtitle: "Salary Setup", route: "/SalaryStructure", iconName: "Layers" },
      { id: "SalaryManagement", title: "Salary Management", subtitle: "Salary Processing", route: "/SalaryManagement", iconName: "Wallet" },
      { id: "TagetManagement", title: "Target Management", subtitle: "Target Setting", route: "/TagetManagement", iconName: "Target" },
      { id: "IncrementManagement", title: "Increment Management", subtitle: "Salary Increments", route: "/IncrementManagement", iconName: "TrendingUp" },
      { id: "SalaryDeduction", title: "Salary Deduction", subtitle: "Deduction Management", route: "/SalaryDeduction", iconName: "MinusCircle" },
      { id: "PayrollProcessing", title: "Payroll Processing", subtitle: "Payroll Generation", route: "/PayrollProcessing", iconName: "Calculator" },
      { id: "EmployeeSalary", title: "Custom Payroll", subtitle: "Custom Processing", route: "/EmployeeSalary", iconName: "FileSpreadsheet" },
      { id: "AdditionalPayroll", title: "Additional Payroll", subtitle: "Additional Processing", route: "/AdditionalPayroll", iconName: "PlusCircle" },
      { id: "BonusProcessing", title: "Bonus Processing", subtitle: "Bonus Management", route: "/BonusProcessing", iconName: "Gift" },
      { id: "Advance", title: "Employee Advance", subtitle: "Advance Management", route: "/Advance", iconName: "Banknote" },
      { id: "PaySlip", title: "Pay Slip", subtitle: "Salary Slip", route: "/PaySlip", iconName: "Receipt" },
      { id: "ShiftAllocation", title: "Shift Allocation", subtitle: "Shift Management", route: "/ShiftAllocation", iconName: "Clock" },
      { id: "EmployeeLeave", title: "Employee Leave", subtitle: "Leave Management", route: "/EmployeeLeave", iconName: "CalendarOff" },
      { id: "PermissionSlip", title: "Permission/Leave Slip", subtitle: "Permission Management", route: "/PermissionSlip", iconName: "FileCheck" },
      { id: "holiday", title: "Holiday Master", subtitle: "Holiday Management", route: "/holiday", iconName: "Calendar" },
      { id: "empinout", title: "Employee In/Out", subtitle: "Attendance Management", route: "/empinout", iconName: "LogIn" },
      { id: "formgeneration", title: "Form Generation", subtitle: "Form Management", route: "/formgeneration", iconName: "FileText" },
      { id: "payrollreport", title: "Payroll Report", subtitle: "Payroll Analytics", route: "/payrollreport", iconName: "BarChart" },
      { id: "HRReport", title: "HR Report", subtitle: "HR Analytics", route: "/HRReport", iconName: "PieChart" },
      { id: "HRDashboard", title: "HR Dashboard", subtitle: "HR Overview", route: "/HRDashboard", iconName: "LayoutDashboard" },
      { id: "FineCalc", title: "Fine Calculation", subtitle: "Fine Management", route: "/FineCalc", iconName: "AlertCircle" },
      { id: "HRReflist", title: "Configuration", subtitle: "HR Configuration", route: "/HRReflist", iconName: "Settings" },
    ],
  },
  {
    key: "sub_anal",
    title: "Analytical",
    sidebarTitle: "Analytical",
    subtitle: "Data Analytics",
    iconSrc: "/assets/analytical.png",
    route: "/submenusub_anal",
    accentColor: "#2c3e50",
    items: [
      { id: "StockAnalyser", title: "360° Stock Analyzer", subtitle: "Stock Analytics", route: "/StockAnalyser", iconName: "PieChart" },
      { id: "PurchaseAnalyser", title: "360° Purchase Analyzer", subtitle: "Purchase Analytics", route: "/PurchaseAnalyser", iconName: "TrendingDown" },
      { id: "PRAnalyser", title: "360° Purchase Return", subtitle: "Return Analytics", route: "/PRAnalyser", iconName: "RotateCcw" },
      { id: "SalesAnalyser", title: "360° Sales Analyzer", subtitle: "Sales Analytics", route: "/SalesAnalyser", iconName: "BarChart3" },
      { id: "SalesComparer", title: "Sales Comparer", subtitle: "Sales Comparison", route: "/SalesComparer", iconName: "GitCompare" },
      { id: "SalesVsPurchase", title: "Sales Vs Purchase", subtitle: "Performance Analysis", route: "/SalesVsPurchase", iconName: "Activity" },
      { id: "SalesVsStock", title: "Sales Vs Stock", subtitle: "Inventory Analysis", route: "/SalesVsStock", iconName: "Layers" },
      { id: "StockMarkerAnalyser", title: "Stock Marker Analyzer", subtitle: "Marker Analysis", route: "/StockMarkerAnalyser", iconName: "Bookmark" },
      { id: "ReorderReport", title: "Reorder Status", subtitle: "Reorder Management", route: "/ReorderReport", iconName: "RefreshCw" },
      { id: "ReportBuilder", title: "Report Builder", subtitle: "Custom Reports", route: "/ReportBuilder", iconName: "Table" },
      { id: "PurchaseBudget", title: "Purchase Budget", subtitle: "Budget Management", route: "/PurchaseBudget", iconName: "Wallet" },
      { id: "PurchasePlanner", title: "Purchase Planner", subtitle: "Planning Management", route: "/PurchasePlanner", iconName: "CalendarRange" },
      { id: "SalesConversionAnalyser", title: "Revenue Generation", subtitle: "Revenue Analytics", route: "/SalesConversionAnalyser", iconName: "TrendingUp" },
    ],
  },
  {
    key: "sub_pro",
    title: "Masters",
    sidebarTitle: "Masters",
    subtitle: "Master Data",
    iconSrc: "/assets/product.png",
    route: "/submenusub_pro",
    accentColor: "#f39c12",
    items: [
      { id: "Product", title: "Product", subtitle: "Product Master", route: "/Product", iconName: "Shirt" },
      { id: "Brand", title: "Brand", subtitle: "Brand Master", route: "/Brand", iconName: "Award" },
      { id: "Tax", title: "Tax", subtitle: "Tax Master", route: "/Tax", iconName: "Percent" },
      { id: "Items", title: "Item", subtitle: "Item Master", route: "/Items", iconName: "Tag" },
      { id: "GlobalCode", title: "Global Code", subtitle: "Item Global Code", route: "/GlobalCode", iconName: "Globe" },
      { id: "supplier", title: "Supplier", subtitle: "Supplier Master", route: "/supplier", iconName: "Factory" },
      { id: "supplierproductgroups", title: "Trade Agreement", subtitle: "Vendor Agreement", route: "/supplierproductgroups", iconName: "Handshake" },
      { id: "Agent", title: "Agent", subtitle: "Agent Master", route: "/Agent", iconName: "UserCheck" },
      { id: "Transport", title: "Transport", subtitle: "Transport Master", route: "/Transport", iconName: "Truck" },
      { id: "Tailor", title: "Tailor", subtitle: "Tailor Master", route: "/Tailor", iconName: "Scissors" },
      { id: "Referencelist", title: "Attributes", subtitle: "System Configuration", route: "/Referencelist", iconName: "Sliders" },
      { id: "ProductReflist", title: "Product Attributes", subtitle: "Attribute Management", route: "/ProductReflist", iconName: "Tags" },
      { id: "AttributeMapping", title: "Attribute Filter", subtitle: "Filter Management", route: "/AttributeMapping", iconName: "Filter" },
    ],
  },
  {
    key: "sub_set",
    title: "Settings",
    sidebarTitle: "Setting",
    subtitle: "System Configuration",
    iconSrc: "/assets/settings.png",
    route: "/submenusub_set",
    accentColor: "#7f8c8d",
    items: [
      { id: "Company", title: "Company", subtitle: "Company Master", route: "/Company", iconName: "Building2" },
      { id: "IncentiveStatus", title: "Incentive Configuration", subtitle: "Incentive Setup", route: "/IncentiveStatus", iconName: "Award" },
      { id: "User", title: "User Management", subtitle: "User Setup", route: "/User", iconName: "Users" },
      { id: "NumberConfiguration", title: "Number Configuration", subtitle: "Number Setup", route: "/NumberConfiguration", iconName: "Hash" },
      { id: "ApplicationSettings", title: "Application Settings", subtitle: "App Configuration", route: "/ApplicationSettings", iconName: "Settings" },
      { id: "ReportConfiguration", title: "Printing Configuration", subtitle: "Print Setup", route: "/ReportConfiguration", iconName: "Printer" },
      { id: "Price", title: "Margin Controller", subtitle: "Margin Setup", route: "/Price", iconName: "IndianRupee" },
      { id: "ReorderConfiguration", title: "Reorder Configuration", subtitle: "Reorder Setup", route: "/ReorderConfiguration", iconName: "RefreshCw" },
      { id: "trace", title: "Log Trace", subtitle: "System Logs", route: "/trace", iconName: "ScrollText" },
      { id: "Schedular", title: "Scheduler", subtitle: "Task Scheduling", route: "/Schedular", iconName: "Clock" },
      { id: "datamigration", title: "Data Migration", subtitle: "Data Transfer", route: "/datamigration", iconName: "Database" },
      { id: "SystemCommand", title: "System Command", subtitle: "Application Commands", route: "/submenusub_set?commands=1", iconName: "Terminal" },
    ],
  },
];

