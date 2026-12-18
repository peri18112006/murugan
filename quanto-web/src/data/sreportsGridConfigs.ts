// Auto-generated exact column & API registry for all 74 #/SReports screens from Quanto RetReportController/CouponSchemeController/CRMReportsController/AddOnsController.
import type { GridColDef } from "../engine/InfyGridView";

export interface ReportColDef extends GridColDef {
  ref?: string;
  total?: boolean;
}

export const SREPORT_URLS = new Set<string>([
  "/salesreport",
  "/unsettled",
  "/salesmanrep",
  "/salesmandetrep",
  "/salesmargin",
  "/saleregister",
  "/barcoderep",
  "/cancelledbill",
  "/daysalesreport",
  "/saleagewise",
  "/bulkbill",
  "/estimatebillreport",
  "/deliveryreport",
  "/alterationreport",
  "/schemedetails",
  "/salessnapshot",
  "/textdaysummary",
  "/settlement",
  "/cashierwisesettlement",
  "/settlementdetail",
  "/settlementsummary",
  "/creditsalesummary",
  "/advancesummary",
  "/settlementreconcilation",
  "/settlementdaysummary",
  "/openingclosingrep",
  "/salestaxsummary",
  "/salestax",
  "/salessplit",
  "/saleshsn",
  "/salessplitup",
  "/gstrreport",
  "/customerpaymentrep",
  "/creditnotereport",
  "/settlementcouponissuereport",
  "/couponissuereport",
  "/couponreport",
  "/voucherreport",
  "/rewardreport",
  "/giftissuereport",
  "/customerbday",
  "/customeranniversary",
  "/customeractivity",
  "/feedbackreport",
  "/inactivecustomer",
  "/schedulelog",
  "/daysummary",
  "/swipingmach",
  "/emistatement",
  "/ecstatement",
  "/billitemdetails",
  "/salesanalysis",
  "/salevsset",
  "/salevsstock",
  "/stockpurchasesale",
  "/retailstock",
  "/retailshelfstock",
  "/retailstockage",
  "/missingstockrep",
  "/stockmarkerrep",
  "/pcrep",
  "/stockauditrep",
  "/splitbarcodereport",
  "/additionaldisc",
  "/additionalcashdisc",
  "/incsection",
  "/incemployee",
  "/employeedet",
  "/empadvsummary",
  "/b2bsales",
  "/b2btax",
  "/b2bsalessplit",
  "/b2bsaleshsn",
  "/addon_targetwithmargin"
]);

export const STATIC_REPORT_GRIDS: Record<string, ReportColDef[]> = {
  "SearchDaySales": [
    {
      "kind": "AddSimpleColumn",
      "field": "name",
      "header": "Detail",
      "width": 250,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "value",
      "header": "Value",
      "width": 100,
      "format": ""
    }
  ],
  "EMIStatementConfig": [
    {
      "kind": "AddFormatedColumn",
      "field": "settlementdate",
      "header": "Date",
      "width": 100,
      "format": "dd-MM-yyyy"
    },
    {
      "kind": "AddReferenceColumn",
      "field": "locationid",
      "header": "Branch Name",
      "width": 120,
      "format": "",
      "ref": "Location"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "customername",
      "header": "Customer Name",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "customergst",
      "header": "Customer GST",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "customeraddress",
      "header": "Customer Address",
      "width": 140,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "billno",
      "header": "Bill No",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "barcode",
      "header": "IMEI",
      "width": 140,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "productname",
      "header": "Product",
      "width": 140,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "loanprovider",
      "header": "Ledger",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "loanreferenceno",
      "header": "Ledger Ref.No",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "qty",
      "header": "Qty",
      "width": 60,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "receivable",
      "header": "Bill Amount",
      "width": 120,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_cash",
      "header": "Cash Amount",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_card",
      "header": "Card Amount",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_upi",
      "header": "UPI Amount",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "loanamount",
      "header": "Loan Amount",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_credit",
      "header": "Credit Amount",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_voucher",
      "header": "Voucher Amount",
      "width": 100,
      "format": "N2",
      "total": true
    }
  ],
  "ECStatementConfig": [
    {
      "kind": "AddReferenceColumn",
      "field": "locationid",
      "header": "Branch Name",
      "width": 120,
      "format": "",
      "ref": "Location"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "transferin",
      "header": "Transfer In",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "transferout",
      "header": "Transfer Out",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "topup",
      "header": "TopUp",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "recharged",
      "header": "Recharged",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "balance",
      "header": "Balance",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "rate",
      "header": "Sale Value",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_cash",
      "header": "Cash Amount",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_card",
      "header": "Card Amount",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_upi",
      "header": "UPI Amount",
      "width": 100,
      "format": "N2",
      "total": true
    }
  ],
  "BillItemDetailsConfig": [
    {
      "kind": "AddFormatedColumn",
      "field": "billdate",
      "header": "Bill Date",
      "width": 100,
      "format": "dd-MM-yyyy"
    },
    {
      "kind": "AddReferenceColumn",
      "field": "locationid",
      "header": "Branch Name",
      "width": 120,
      "format": "",
      "ref": "Location"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "customername",
      "header": "Customer Name",
      "width": 140,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "customergstno",
      "header": "Customer GST",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "customeraddress",
      "header": "Customer Address",
      "width": 140,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "billno",
      "header": "Bill No",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "barcode",
      "header": "IMEI",
      "width": 140,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "productname",
      "header": "Product",
      "width": 140,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "qty",
      "header": "Qty",
      "width": 60,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "price",
      "header": "Sale Price",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "buyingprice",
      "header": "Cost Price",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "discount",
      "header": "Discount",
      "width": 60,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "additionaldiscount",
      "header": "Addln.Discount",
      "width": 60,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "receivable",
      "header": "Receivable",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "taxable",
      "header": "Taxable",
      "width": 60,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "taxpercentage",
      "header": "Tax %",
      "width": 60,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "cgst",
      "header": "CGST",
      "width": 60,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "sgst",
      "header": "SGST",
      "width": 60,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "igst",
      "header": "IGST",
      "width": 60,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "tax",
      "header": "Total Tax",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "billvalue",
      "header": "Bill Value",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "settlementdate",
      "header": "Paid On",
      "width": 100,
      "format": "dd-MM-yyyy"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "settlementcode",
      "header": "Settlement Code",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "loanprovider",
      "header": "Ledger",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "loanreferenceno",
      "header": "Ledger Ref.No",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "receivable",
      "header": "Bill Amount",
      "width": 120,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_cash",
      "header": "Cash Amount",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_card",
      "header": "Card Amount",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_upi",
      "header": "UPI Amount",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "loanamount",
      "header": "Loan Amount",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_credit",
      "header": "Credit Amount",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_voucher",
      "header": "Voucher Amount",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "marginvalue",
      "header": "Margin",
      "width": 80,
      "format": "N2",
      "total": true
    }
  ],
  "SchemeDetailConfig": [
    {
      "kind": "AddReferenceColumn",
      "field": "locationid",
      "header": "Location Name",
      "width": 100,
      "format": "",
      "ref": "Location",
      "total": true
    },
    {
      "kind": "AddSimpleColumn",
      "field": "productname",
      "header": "Product Name",
      "width": 150,
      "format": "",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "billdate",
      "header": "Bill Date",
      "width": 100,
      "format": "dd-MM-yyyy",
      "total": true
    }
  ],
  "SettlementSMachineConfig": [
    {
      "kind": "AddReferenceColumn",
      "field": "bankid",
      "header": "Swiping Machine",
      "width": 100,
      "format": "",
      "ref": "BankList"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "employeename",
      "header": "TID",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "counter",
      "header": "Bill No",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "customername",
      "header": "Customer Name",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "receiptdate",
      "header": "Bill Date",
      "width": 100,
      "format": "dd-MM-yyyy"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "receivable",
      "header": "Bill Amount",
      "width": 120,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_card",
      "header": "Card Amount",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_upi",
      "header": "UPI Amount",
      "width": 100,
      "format": "N2",
      "total": true
    }
  ],
  "ShelfStockSummaryConfig": [
    {
      "kind": "AddSimpleColumn",
      "field": "suppliername",
      "header": "Supplier Name",
      "width": 150,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "suppliercity",
      "header": "Supplier City",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "agentname",
      "header": "Agent",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "brandname",
      "header": "Brand",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddReferenceColumn",
      "field": "sectionid",
      "header": "Section",
      "width": 120,
      "format": "",
      "ref": "SalesCounter"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "productname",
      "header": "Product Name",
      "width": 150,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "designid",
      "header": "Design",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "sizename",
      "header": "Size",
      "width": 60,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "colourname",
      "header": "Colour",
      "width": 90,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "iqty",
      "header": "Purchase Qty",
      "width": 60,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "returnqty",
      "header": "Return Qty",
      "width": 60,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "oqty",
      "header": "Sale Qty",
      "width": 60,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "whqty",
      "header": "WH Qty",
      "width": 60,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "retailqty",
      "header": "Store Qty",
      "width": 60,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "buyingprice",
      "header": "Last Purchase Rate",
      "width": 80,
      "format": "N2"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "price",
      "header": "Last Sale Rate",
      "width": 80,
      "format": "N2"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "stockpercentage",
      "header": "Stock %",
      "width": 60,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "salespercentage",
      "header": "Sales %",
      "width": 60,
      "format": "N2",
      "total": true
    }
  ],
  "ShelfStockDetailConfig": [
    {
      "kind": "AddSimpleColumn",
      "field": "agentname",
      "header": "Agent Name",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "suppliername",
      "header": "Supplier Name",
      "width": 150,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "suppliercity",
      "header": "Supplier City",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "barcode",
      "header": "Barcode",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "brandname",
      "header": "Brand",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "designid",
      "header": "Design",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "productname",
      "header": "Product Name",
      "width": 150,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "sizename",
      "header": "Size",
      "width": 60,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "iqty",
      "header": "Purchase Qty",
      "width": 60,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "returnqty",
      "header": "Return Qty",
      "width": 60,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "oqty",
      "header": "Sale Qty",
      "width": 60,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "whqty",
      "header": "WH Qty",
      "width": 60,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "retailqty",
      "header": "Store Qty",
      "width": 60,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "basebuyingprice",
      "header": "Cost Price",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "rowexpense",
      "header": "Exp %",
      "width": 60,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "dealerprice",
      "header": "Dealer Price",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "price",
      "header": "Sale Price",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "stockage",
      "header": "Age(days",
      "width": 90,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "lrentryno",
      "header": "Entry No",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "entrydate",
      "header": "Entry Date",
      "width": 80,
      "format": "dd-MM-yyyy"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "invoiceno",
      "header": "Invoice No",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "invoicedate",
      "header": "Invoice Date",
      "width": 80,
      "format": "dd-MM-yyyy"
    },
    {
      "kind": "AddReferenceColumn",
      "field": "sectionid",
      "header": "Section",
      "width": 120,
      "format": "",
      "ref": "SalesCounter"
    },
    {
      "kind": "AddReferenceColumn",
      "field": "productgroupid",
      "header": "Product Group",
      "width": 100,
      "format": "",
      "ref": "ProductGroups"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "materialname",
      "header": "Material",
      "width": 90,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "patternname",
      "header": "Pattern",
      "width": 90,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "stylename",
      "header": "Style",
      "width": 90,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "colourname",
      "header": "Colour",
      "width": 90,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "typename",
      "header": "Type",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "fitname",
      "header": "Fit",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "sleevename",
      "header": "Sleeve",
      "width": 90,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "agentcity",
      "header": "Agent City",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "hsncode",
      "header": "HSN Code",
      "width": 60,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "pdiscoutpercent",
      "header": "P.Discount%",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "pdiscout",
      "header": "P.Discount",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "buyingprice",
      "header": "Taxable Cost",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "ptaxpercent",
      "header": "P.Tax%",
      "width": 60,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "taxvalue",
      "header": "Tax Value",
      "width": 60,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "ibuyingprice",
      "header": "Net Price",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "discount",
      "header": "Discount",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "price",
      "header": "MRP",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "salestaxpercent",
      "header": "S.Tax%",
      "width": 60,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "salestaxamount",
      "header": "S.Tax",
      "width": 60,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "stockholdingperiod",
      "header": "Holding Period",
      "width": 80,
      "format": "N2"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "dealermarginpercentage",
      "header": "D.Margin %",
      "width": 60,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "dealermargin",
      "header": "D.Margin",
      "width": 60,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "netmarginpercent",
      "header": "Margin %",
      "width": 60,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "margin",
      "header": "Margin",
      "width": 60,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "stockpercentage",
      "header": "Stock %",
      "width": 60,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "salespercentage",
      "header": "Sales %",
      "width": 60,
      "format": "N2",
      "total": true
    }
  ],
  "AgeStockConfig": [
    {
      "kind": "AddReferenceColumn",
      "field": "productid",
      "header": "Product",
      "width": 150,
      "format": "",
      "ref": "Product"
    },
    {
      "kind": "AddReferenceColumn",
      "field": "sectionid",
      "header": "Section",
      "width": 150,
      "format": "",
      "ref": "SalesCounter"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "age1qty",
      "header": "Age1",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "age2qty",
      "header": "Age2",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "age3qty",
      "header": "Age3",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "age4qty",
      "header": "Age4",
      "width": 100,
      "format": "N2",
      "total": true
    }
  ],
  "SearchSalesTaxFullSummary": [
    {
      "kind": "AddReferenceColumn",
      "field": "companyid",
      "header": "Company",
      "width": 150,
      "format": "",
      "ref": "Company"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "taxpercentage",
      "header": "TAX %",
      "width": 100,
      "format": "N2"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "amount",
      "header": "TAXABLE",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "sgst",
      "header": "SGST",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "cgst",
      "header": "CGST",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "igst",
      "header": "IGST",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "taxamount",
      "header": "TAX",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "total",
      "header": "TOTAL",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "ramount",
      "header": "TAXABLE",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "rsgst",
      "header": "SGST",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "rcgst",
      "header": "CGST",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "rigst",
      "header": "IGST",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "rtaxamount",
      "header": "TAX",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "rtotal",
      "header": "TOTAL",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "samount",
      "header": "TAXABLE",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "ssgst",
      "header": "SGST",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "scgst",
      "header": "CGST",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "sigst",
      "header": "IGST",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "staxamount",
      "header": "TAX",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "stotal",
      "header": "TOTAL",
      "width": 100,
      "format": "N2",
      "total": true
    }
  ],
  "OpeningClosingConfig": [
    {
      "kind": "AddReferenceColumn",
      "field": "locationid",
      "header": "Location",
      "width": 100,
      "format": "",
      "ref": "Location"
    },
    {
      "kind": "AddReferenceColumn",
      "field": "counterid",
      "header": "Counter",
      "width": 90,
      "format": "",
      "ref": "Counter"
    },
    {
      "kind": "AddReferenceColumn",
      "field": "cashierid",
      "header": "Cashier",
      "width": 100,
      "format": "",
      "ref": "Employees"
    },
    {
      "kind": "AddReferenceColumn",
      "field": "paidbyemployeeid",
      "header": "Paid By",
      "width": 100,
      "format": "",
      "ref": "Employees"
    },
    {
      "kind": "AddReferenceColumn",
      "field": "receivedbyemployeid",
      "header": "Received By",
      "width": 100,
      "format": "",
      "ref": "Employees"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paidon",
      "header": "Paid On",
      "width": 100,
      "format": "dd-MM-yyyy"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "returnedon",
      "header": "Returned On",
      "width": 90,
      "format": "dd-MM-yyyy"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "openingamount",
      "header": "Opening Amt",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "takenamount",
      "header": "Taken Amount",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "closingamount",
      "header": "Cash Entered",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "closingcollected",
      "header": "Cash Collected",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "closingdifference",
      "header": "Cash Difference",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "cardamount",
      "header": "Card Entered",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "cardcollected",
      "header": "Card Collected",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "carddifference",
      "header": "Card Difference",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "upiamount",
      "header": "UPI Entered",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "upicollected",
      "header": "UPI Collected",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "upidifference",
      "header": "UPI Difference",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "creditnotereceived",
      "header": "Credit Note Rec",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "creditnoteissued",
      "header": "Credit Note Issued",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "expenses",
      "header": "Expenses Amt",
      "width": 80,
      "format": "N2",
      "total": true
    }
  ],
  "AdvanceCollectionConfig": [
    {
      "kind": "AddReferenceColumn",
      "field": "companyid",
      "header": "Company",
      "width": 180,
      "format": "",
      "ref": "Company"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "location",
      "header": "Location",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "employeename",
      "header": "Cashier",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "customername",
      "header": "Customer",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddReferenceColumn",
      "field": "mode",
      "header": "Payment Mode",
      "width": 80,
      "format": "",
      "ref": "PaymentModes"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_cash",
      "header": "Cash",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_card",
      "header": "Bank Transfer",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_upi",
      "header": "UPI",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_voucher",
      "header": "Cheque/DD",
      "width": 100,
      "format": "N2",
      "total": true
    }
  ],
  "CreditSaleCollectionConfig": [
    {
      "kind": "AddReferenceColumn",
      "field": "companyid",
      "header": "Company",
      "width": 180,
      "format": "",
      "ref": "Company"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "location",
      "header": "Location",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "counter",
      "header": "Counter",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "employeename",
      "header": "Cashier",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "customername",
      "header": "Customer",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "customerphoneno",
      "header": "Mobile No",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "receiptdate",
      "header": "Payment On",
      "width": 80,
      "format": "dd-MM-yyyy"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "count",
      "header": "Count",
      "width": 80,
      "format": "N0",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "receivable",
      "header": "Amount",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "discount",
      "header": "Discount",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddReferenceColumn",
      "field": "mode",
      "header": "Payment Mode",
      "width": 80,
      "format": "",
      "ref": "CreditPaymentModes"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "billno",
      "header": "BIll Nos",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_cash",
      "header": "Cash",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_card",
      "header": "Bank Transfer",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_upi",
      "header": "UPI",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_voucher",
      "header": "Cheque/DD",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "adjustment_paid",
      "header": "Others",
      "width": 100,
      "format": "N2",
      "total": true
    }
  ],
  "SalesManGroupConfig": [
    {
      "kind": "AddFormatedColumn",
      "field": "billdate",
      "header": "BILL DATE",
      "width": 100,
      "format": "dd/MM/yyyy"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "billno",
      "header": "BILL NO",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "barcode",
      "header": "BARCODE",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "productname",
      "header": "PRODUCT",
      "width": 180,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "salesmencode",
      "header": "SALESMAN CODE",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "salesmenname",
      "header": "SALESMAN NAME",
      "width": 180,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "supervisorcode",
      "header": "SUPERVISOR CODE",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "supervisorname",
      "header": "SUPERVISOR NAME",
      "width": 180,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "markername",
      "header": "MARKER",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "saleqty",
      "header": "SALE QTY",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "salevalue",
      "header": "SALE VALUE",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "superqty",
      "header": "SUPER QTY",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "supervalue",
      "header": "SUPER VALUE",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "salesmenincentive",
      "header": "SALESMAN INCENTIVE",
      "width": 120,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "supervisorincentive",
      "header": "SUPERVISOR INCENTIVE",
      "width": 120,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "salesmenmarkerincentive",
      "header": "SALESMAN MARKER INC.",
      "width": 130,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "supervisormarkerincentive",
      "header": "SUPERVISOR MARKER INC.",
      "width": 140,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "salesmenbarcodeincentive",
      "header": "SALESMAN BARCODE INC.",
      "width": 140,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "supervisorbarcodeincentive",
      "header": "SUPERVISOR BARCODE INC.",
      "width": 140,
      "format": "N2",
      "total": true
    }
  ],
  "RewardConsumptionConfig": [
    {
      "kind": "AddSimpleColumn",
      "field": "location",
      "header": "Location",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "customer",
      "header": "Customer Name",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "mobileno",
      "header": "Mobile",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "remarks",
      "header": "Loyalty No",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "billno",
      "header": "Bill No",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "billdate",
      "header": "Bill Date",
      "width": 120,
      "format": "dd-MM-yyyy hh:mm a"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "saleqty",
      "header": "Sale Qty",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "saletax",
      "header": "Sale Tax",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "discount",
      "header": "Discount",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "addlndiscount",
      "header": "Addln. Discount",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "amount",
      "header": "Net Amount",
      "width": 120,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "taxable",
      "header": "New Rewards",
      "width": 120,
      "format": "N2",
      "total": true
    }
  ],
  "AdvanceSummaryConfig": [
    {
      "kind": "AddSimpleColumn",
      "field": "employeecode",
      "header": "EMPLOYEE CODE",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "name",
      "header": "EMPLOYEE NAME",
      "width": 230,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "description",
      "header": "DESCRIPTION",
      "width": 230,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "openingamt",
      "header": "OPENING",
      "width": 180,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid",
      "header": "EMPLOYEE RECEIVED",
      "width": 180,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "receivable",
      "header": "EMPLOYEE PAID",
      "width": 180,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "pendingamt",
      "header": "BALANCE",
      "width": 180,
      "format": "N2",
      "total": true
    }
  ],
  "SalesBillTaxValidation": [
    {
      "kind": "AddSimpleColumn",
      "field": "description",
      "header": "Tax %",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "billincludetax",
      "header": "Bill Value",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "taxableamount",
      "header": "Taxable Amount",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "tax",
      "header": "Tax Value",
      "width": 90,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "taxdiff",
      "header": "Tax Difference",
      "width": 100,
      "format": "N2",
      "total": true
    }
  ],
  "SalesBillWiseTaxSplit": [
    {
      "kind": "AddFormatedColumn",
      "field": "serial",
      "header": "S.No",
      "width": 40,
      "format": "N0"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "location",
      "header": "Location",
      "width": 150,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "customer",
      "header": "Name",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "productname",
      "header": "GST NO",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "mobileno",
      "header": "Mobile",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "sizename",
      "header": "City",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "billno",
      "header": "Bill No",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "billdate",
      "header": "Bill Date",
      "width": 120,
      "format": "dd-MM-yyyy"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "saleqty",
      "header": "Sale Qty",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "saletax",
      "header": "Sale Tax",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "discount",
      "header": "Discount",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "addlndiscount",
      "header": "Addln. Discount",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "taxable",
      "header": "Taxable Amount",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "rounding",
      "header": "Rounding",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "amount",
      "header": "Net Amount",
      "width": 120,
      "format": "N2",
      "total": true
    }
  ],
  "SalesBillNoConfig": [
    {
      "kind": "AddSimpleColumn",
      "field": "prefix",
      "header": "Prefix",
      "width": 150,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "start",
      "header": "Start",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "end",
      "header": "End",
      "width": 150,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "cancelledbills",
      "header": "Cancelled",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "normalbill",
      "header": "Sales",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "billnosummary",
      "header": "Total",
      "width": 120,
      "format": ""
    }
  ],
  "SalesConfig": [
    {
      "kind": "AddSimpleColumn",
      "field": "location",
      "header": "Location",
      "width": 150,
      "format": "",
      "total": true
    },
    {
      "kind": "AddReferenceColumn",
      "field": "billtype",
      "header": "Bill Type",
      "width": 80,
      "format": "",
      "ref": "BillType",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "saleqty",
      "header": "Sale Qty",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "total",
      "header": "Gross Value",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "discount",
      "header": "Discount",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "addlndiscount",
      "header": "Addln. Discount",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "schemediscount",
      "header": "Scheme Discount",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "taxable",
      "header": "Taxable Amount",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "saletax",
      "header": "Sale Tax",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "rounding",
      "header": "Rounding",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "amount",
      "header": "Net Amount",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddButtonColumn",
      "field": "action",
      "header": "Download",
      "width": 60,
      "format": "Xlsx"
    }
  ],
  "SalesSnapshotConfig": [
    {
      "kind": "AddSimpleColumn",
      "field": "reportname",
      "header": "Report Name",
      "width": 180,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "qty",
      "header": "Qty",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "discount",
      "header": "Discount",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "additionaldiscount",
      "header": "Addln. Discount",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "tax",
      "header": "Tax",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "taxableamount",
      "header": "Taxable",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "rounding",
      "header": "Rounding",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "netsales",
      "header": "Net Sales",
      "width": 120,
      "format": "N2",
      "total": true
    }
  ],
  "CreditSalesTaxConfig": [
    {
      "kind": "AddFormatedColumn",
      "field": "billdate",
      "header": "Bill Date",
      "width": 120,
      "format": "dd-MM-yyyy"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "billno",
      "header": "Bill No",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "customername",
      "header": "Customer Name",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "mobileno",
      "header": "Mobile No",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "area",
      "header": "Area",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "taxpercentage",
      "header": "Tax Percentage",
      "width": 100,
      "format": "N2"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "cgst",
      "header": "CGST",
      "width": 120,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "sgst",
      "header": "SGST",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "amount",
      "header": "Amount",
      "width": 100,
      "format": "N2",
      "total": true
    }
  ],
  "SalesMarginConfig": [
    {
      "kind": "AddFormatedColumn",
      "field": "billdate",
      "header": "Sale Date",
      "width": 120,
      "format": "dd-MM-yyyy"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "location",
      "header": "Location",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "billcount",
      "header": "Bill Count",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "rate",
      "header": "Cost Price",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "rounding",
      "header": "Gr.Sale Value",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "discount",
      "header": "Discount",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "taxable",
      "header": "Taxable Value",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "saletax",
      "header": "Tax Value",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "amount",
      "header": "Net Sale Value",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "total",
      "header": "Margin Amount",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "addlndiscount",
      "header": "Margin %",
      "width": 100,
      "format": "N2"
    }
  ],
  "SearchSalesTaxHSNSummaryConfig": [
    {
      "kind": "AddReferenceColumn",
      "field": "companyid",
      "header": "Company",
      "width": 150,
      "format": "",
      "ref": "Company"
    },
    {
      "kind": "AddReferenceColumn",
      "field": "locationid",
      "header": "Location",
      "width": 150,
      "format": "",
      "ref": "Location"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "customername",
      "header": "Customer Name",
      "width": 150,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "gstno",
      "header": "GST NO",
      "width": 140,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "placeofsupply",
      "header": "Place Of Supply",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "billno",
      "header": "Bill No",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "billdate",
      "header": "Sale Date",
      "width": 120,
      "format": "dd-MM-yyyy"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "printingname",
      "header": "Product",
      "width": 150,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "hsncode",
      "header": "HSN",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "taxpercentage",
      "header": "TAX %",
      "width": 100,
      "format": "N2"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "amount",
      "header": "SALE VALUE",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "qty",
      "header": "Qty",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "sgst",
      "header": "SGST",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "igst",
      "header": "IGST",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "taxamount",
      "header": "TOTAL TAX",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "total",
      "header": "GRAND TOTAL",
      "width": 100,
      "format": "N2",
      "total": true
    }
  ],
  "SalesTaxDetailConfig": [
    {
      "kind": "AddReferenceColumn",
      "field": "companyid",
      "header": "Company",
      "width": 150,
      "format": "",
      "ref": "Company"
    },
    {
      "kind": "AddReferenceColumn",
      "field": "locationid",
      "header": "Location",
      "width": 150,
      "format": "",
      "ref": "Location"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "customername",
      "header": "Customer Name",
      "width": 150,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "billdate",
      "header": "Sale Date",
      "width": 120,
      "format": "dd-MM-yyyy"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "taxpercentage",
      "header": "TAX %",
      "width": 100,
      "format": "N2"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "amount",
      "header": "SALE VALUE",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "sgst",
      "header": "SGST",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "igst",
      "header": "IGST",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "taxamount",
      "header": "TOTAL TAX",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "total",
      "header": "GRAND TOTAL",
      "width": 100,
      "format": "N2",
      "total": true
    }
  ],
  "SalesTaxSummaryConfig": [
    {
      "kind": "AddFormatedColumn",
      "field": "billdate",
      "header": "SALE DATE",
      "width": 150,
      "format": "dd-MM-yyyy"
    },
    {
      "kind": "AddReferenceColumn",
      "field": "companyid",
      "header": "Company",
      "width": 150,
      "format": "",
      "ref": "Company"
    },
    {
      "kind": "AddReferenceColumn",
      "field": "locationid",
      "header": "Location",
      "width": 150,
      "format": "",
      "ref": "Location"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "amount",
      "header": "SALE VALUE",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "taxamount",
      "header": "TOTAL TAX",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "total",
      "header": "GRAND TOTAL",
      "width": 100,
      "format": "N2",
      "total": true
    }
  ],
  "InvoicewiseSalesConfig": [
    {
      "kind": "AddSimpleColumn",
      "field": "billno",
      "header": "SALE BILL",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "billdate",
      "header": "SALE DATE",
      "width": 100,
      "format": "dd-MM-yyyy"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "customername",
      "header": "PRODUCT",
      "width": 150,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "area",
      "header": "MATERIAL",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "mobileno",
      "header": "HSNCODE",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "qty",
      "header": "QTY",
      "width": 80,
      "format": "N2"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "rate",
      "header": "RATE",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "amount",
      "header": "TAXABLE AMT",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "taxpercentage",
      "header": "TAX %",
      "width": 100,
      "format": "N2"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "sgst",
      "header": "SGST",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "igst",
      "header": "IGST",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "total",
      "header": "SALE VALUE",
      "width": 100,
      "format": "N2",
      "total": true
    }
  ],
  "ProductConfig": [
    {
      "kind": "AddReferenceColumn",
      "field": "companyid",
      "header": "Company",
      "width": 150,
      "format": "",
      "ref": "Company"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "location",
      "header": "Location",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "printingname",
      "header": "Product",
      "width": 180,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "qtytotal",
      "header": "Qty",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "discount",
      "header": "Discount",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "receivetotal",
      "header": "Amount",
      "width": 120,
      "format": "N2",
      "total": true
    }
  ],
  "SalesRetConfig": [
    {
      "kind": "AddSimpleColumn",
      "field": "billno",
      "header": "Bill No",
      "width": 180,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "employeename",
      "header": "Biller",
      "width": 150,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "counter",
      "header": "Counter",
      "width": 150,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "billdate",
      "header": "Return Date",
      "width": 150,
      "format": "dd-MM-yyyy"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "barcode",
      "header": "Barcode",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "itemname",
      "header": "Detail",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "rate",
      "header": "Rate",
      "width": 150,
      "format": "",
      "total": true
    },
    {
      "kind": "AddSimpleColumn",
      "field": "saleqty",
      "header": "Qty",
      "width": 150,
      "format": "",
      "total": true
    },
    {
      "kind": "AddSimpleColumn",
      "field": "saletax",
      "header": "Tax",
      "width": 150,
      "format": "",
      "total": true
    },
    {
      "kind": "AddSimpleColumn",
      "field": "discount",
      "header": "Discount",
      "width": 150,
      "format": "",
      "total": true
    },
    {
      "kind": "AddSimpleColumn",
      "field": "amount",
      "header": "Amount",
      "width": 150,
      "format": "",
      "total": true
    }
  ],
  "AdDiscConfig": [
    {
      "kind": "AddSimpleColumn",
      "field": "location",
      "header": "Location",
      "width": 180,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "counter",
      "header": "Counter",
      "width": 150,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "employeename",
      "header": "Biller",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "employeename",
      "header": "Cashier",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "additionaldiscount",
      "header": "Discount",
      "width": 150,
      "format": "N2",
      "total": true
    }
  ],
  "SettlementDaySummaryConfig": [
    {
      "kind": "AddSimpleColumn",
      "field": "companyname",
      "header": "Company",
      "width": 180,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "locationname",
      "header": "Location",
      "width": 180,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "settlementon",
      "header": "Date",
      "width": 100,
      "format": "dd-MM-yyyy"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_cash",
      "header": "Cash",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_card",
      "header": "Card",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_upi",
      "header": "UPI",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_credit",
      "header": "Credit",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_voucher",
      "header": "Vouchar",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_adjustment",
      "header": "Adjustment",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_discount",
      "header": "Discount",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_refund",
      "header": "Refund",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "total",
      "header": "Total",
      "width": 100,
      "format": "N2",
      "total": true
    }
  ],
  "SettlementReconcilationConfig": [
    {
      "kind": "AddSimpleColumn",
      "field": "code",
      "header": "Code",
      "width": 130,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "employ",
      "header": "Emplyoee",
      "width": 180,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "createdon",
      "header": "Paid On",
      "width": 120,
      "format": "dd-MM-yyyy hh:mm a"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "bank",
      "header": "Bank",
      "width": 180,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "bankinvoiceno",
      "header": "Invoice",
      "width": 180,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_card",
      "header": "Card",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_upi",
      "header": "UPI",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paidamount",
      "header": "Amount",
      "width": 100,
      "format": "N2",
      "total": true
    }
  ],
  "SettlementSummaryConfig": [
    {
      "kind": "AddSimpleColumn",
      "field": "companyname",
      "header": "Company",
      "width": 180,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_cash",
      "header": "Cash",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_card",
      "header": "Card",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_upi",
      "header": "UPI",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_credit",
      "header": "Credit",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_voucher",
      "header": "Vouchar",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_adjustment",
      "header": "Adjustment",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_discount",
      "header": "Discount",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_refund",
      "header": "Refund",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "total",
      "header": "Total",
      "width": 100,
      "format": "N2",
      "total": true
    }
  ],
  "DaySalesSummaryConfig": [
    {
      "kind": "AddSimpleColumn",
      "field": "companyname",
      "header": "COMPANY",
      "width": 180,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "billcount",
      "header": "BILL COUNT",
      "width": 60,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "totalsales",
      "header": "TOTAL SALES",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "billerdiscount",
      "header": "BILLER DISCOUNT",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "returnbills",
      "header": "EXCHANGE BILL",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "returnvalue",
      "header": "EXCHANGE VALUE",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "cancelbills",
      "header": "CANCEL BILL",
      "width": 60,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "cancelvalue",
      "header": "CANCEL VALUE",
      "width": 60,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "approvedbills",
      "header": "APP. BILL",
      "width": 60,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "approvedvalue",
      "header": "APP. VALUE",
      "width": 60,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "cashsales",
      "header": "CASH",
      "width": 90,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "cardsales",
      "header": "CARD",
      "width": 90,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "upisales",
      "header": "UPI",
      "width": 90,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "creditsales",
      "header": "CREDIT",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "cashierdiscount",
      "header": "CASHIER DISCOUNT",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "cashieradjustment",
      "header": "ADJUSTMENT",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "cashrefund",
      "header": "REFUND",
      "width": 60,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "totalcollection",
      "header": "TOTAL COLLECTION",
      "width": 100,
      "format": "N2",
      "total": true
    }
  ],
  "SettlementConfig": [
    {
      "kind": "AddFormatedColumn",
      "field": "receiptdate",
      "header": "Date",
      "width": 100,
      "format": "dd-MM-yyyy"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "location",
      "header": "LOCATION",
      "width": 150,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "counter",
      "header": "COUNTER",
      "width": 100,
      "format": "",
      "total": true
    },
    {
      "kind": "AddSimpleColumn",
      "field": "employeename",
      "header": "CASHIER",
      "width": 150,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "counter",
      "header": "COUNTER",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_cash",
      "header": "CASH",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_card",
      "header": "CARD",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_upi",
      "header": "UPI",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_credit",
      "header": "CREDIT",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_voucher",
      "header": "VOUCHAR",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "adjustment_paid",
      "header": "ADJUSTMENT",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "discount",
      "header": "DISCOUNT",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "return_cash",
      "header": "RETURN",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "creditnote_refund",
      "header": "CREDIT NOTE",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "totalsale",
      "header": "TOTAL SALE",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "totalcollection",
      "header": "COLLECTION",
      "width": 100,
      "format": "N2",
      "total": true
    }
  ],
  "SettlementDetailConfig": [
    {
      "kind": "AddSimpleColumn",
      "field": "location",
      "header": "Location",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "counter",
      "header": "Counter",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "employeename",
      "header": "Cashier Name",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "receiptdate",
      "header": "Settlement On",
      "width": 100,
      "format": "dd-MM-yyyy hh:mm a"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "receiptno",
      "header": "Set No",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "billno",
      "header": "Bill No",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "receivable",
      "header": "Receivable",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paidamount",
      "header": "Paid",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_cash",
      "header": "Cash",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_card",
      "header": "Card",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_upi",
      "header": "UPI",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_cheque",
      "header": "Cheque",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_neft",
      "header": "NEFT/RTGS",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddSimpleColumn",
      "field": "card_no",
      "header": "Card No",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddReferenceColumn",
      "field": "bankid",
      "header": "Bank",
      "width": 120,
      "format": "",
      "ref": "BankList"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_credit",
      "header": "Credit",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_voucher",
      "header": "Vouchar",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "adjustment_paid",
      "header": "Adjustment",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "discount",
      "header": "Discount",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "discountpercent",
      "header": "Discount %",
      "width": 80,
      "format": "N2"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "discount_adjusted",
      "header": "Cashier Discount Adjusted",
      "width": 120,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "cashierdiscountpercent",
      "header": "Cashier Discount %",
      "width": 80,
      "format": "N2"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "discountapprovedby",
      "header": "Cashier Discount Approvedby",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "discountremark",
      "header": "Discount Remark",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "return_cash",
      "header": "Return",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddButtonColumn",
      "field": "action",
      "header": "Action",
      "width": 80,
      "format": "Cancel"
    }
  ],
  "CancelledBillConfig": [
    {
      "kind": "AddSimpleColumn",
      "field": "location",
      "header": "Location",
      "width": 150,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "counter",
      "header": "Counter",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "employeename",
      "header": "Biller",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "billno",
      "header": "Bill No",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "billdate",
      "header": "Bill Date",
      "width": 100,
      "format": "dd-MM-yyyy"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "customer",
      "header": "Customer Name",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "mobileno",
      "header": "Mobile No",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "itemname",
      "header": "Bill Type",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "saleqty",
      "header": "Qty",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "saletax",
      "header": "Tax",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "discount",
      "header": "Discount",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "amount",
      "header": "Amount",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddSimpleColumn",
      "field": "displaytext",
      "header": "Bill Status",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "returnbillno",
      "header": "Adj.Bill No",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "returnreason",
      "header": "Return Reason",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "remarks",
      "header": "Remarks",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "modifiedemployeename",
      "header": "Updated By",
      "width": 100,
      "format": ""
    }
  ],
  "BulkBillConfig": [
    {
      "kind": "AddSimpleColumn",
      "field": "counter",
      "header": "Counter",
      "width": 120,
      "format": "",
      "total": true
    }
  ],
  "EstimateBillConfig": [
    {
      "kind": "AddSimpleColumn",
      "field": "counter",
      "header": "Counter",
      "width": 120,
      "format": "",
      "total": true
    }
  ],
  "DeliveryConfig": [
    {
      "kind": "AddSimpleColumn",
      "field": "location",
      "header": "Location",
      "width": 150,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "counter",
      "header": "Bill Counter",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "billno",
      "header": "Bill No",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "billdate",
      "header": "Bill Date",
      "width": 120,
      "format": "dd/MM/yyyy hh:mm:ss"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "qty",
      "header": "Qty",
      "width": 60,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "amount",
      "header": "Net Amount",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddSimpleColumn",
      "field": "deliverycounter",
      "header": "Delivery Counter",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddReferenceColumn",
      "field": "status",
      "header": "Status",
      "width": 100,
      "format": "",
      "ref": "DeliveryStatus"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "receivedby",
      "header": "Received By",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "receivedon",
      "header": "Received on",
      "width": 120,
      "format": "dd/MM/yyyy hh:mm:ss"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "verifiedby",
      "header": "Verified By",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "verifiedon",
      "header": "Verified On",
      "width": 120,
      "format": "dd/MM/yyyy hh:mm:ss"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "deliveredby",
      "header": "Delivered By",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "deliveredon",
      "header": "Delivered On",
      "width": 120,
      "format": "dd/MM/yyyy hh:mm:ss"
    }
  ],
  "DeliveryStatusConfig": [
    {
      "kind": "AddSimpleColumn",
      "field": "location",
      "header": "Location",
      "width": 180,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "billno",
      "header": "Bill No",
      "width": 150,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "receivedon",
      "header": "Received Date",
      "width": 100,
      "format": "dd-MM-yyyy"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "deliveredon",
      "header": "Delivered Date",
      "width": 100,
      "format": "dd-MM-yyyy"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "receivedon",
      "header": "Return Date",
      "width": 100,
      "format": "dd-MM-yyyy"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "qty",
      "header": "Qty",
      "width": 100,
      "format": "",
      "total": true
    },
    {
      "kind": "AddSimpleColumn",
      "field": "amount",
      "header": "Amount",
      "width": 100,
      "format": "",
      "total": true
    }
  ],
  "AlterationConfig": [
    {
      "kind": "AddSimpleColumn",
      "field": "location",
      "header": "Location",
      "width": 150,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "billno",
      "header": "Bill No",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "qty",
      "header": "Qty",
      "width": 60,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddSimpleColumn",
      "field": "deliverycounter",
      "header": "Delivery Counter",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "statusstring",
      "header": "Status",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "receivedby",
      "header": "Received By",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "receivedon",
      "header": "Received on",
      "width": 120,
      "format": "dd/MM/yyyy hh:mm:ss"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "deliveredby",
      "header": "Delivered By",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "deliveredon",
      "header": "Delivered On",
      "width": 120,
      "format": "dd/MM/yyyy hh:mm:ss"
    }
  ],
  "SalesVoidConfig": [
    {
      "kind": "AddSimpleColumn",
      "field": "counter",
      "header": "Counter",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "biller",
      "header": "Biller",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "glncode",
      "header": "EAN No",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "barcode",
      "header": "Barcode",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "mrp",
      "header": "MRP",
      "width": 80,
      "format": "N2"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "qty",
      "header": "Qty",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddSimpleColumn",
      "field": "productname",
      "header": "Product",
      "width": 150,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "hsncode",
      "header": "HSNCode",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "suppliername",
      "header": "SupplierName",
      "width": 150,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "invoiceno",
      "header": "Invoice No",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "invoicedate",
      "header": "Invoice Date",
      "width": 120,
      "format": "dd/MM/yyyy"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "measure",
      "header": "Measure",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "brandname",
      "header": "Brand Name",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "stylename",
      "header": "Style Name",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "patternname",
      "header": "Pattern",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "designid",
      "header": "Design",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "sizename",
      "header": "Size Name",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "colourname",
      "header": "Colour Name",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "materialname",
      "header": "Material Name",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "typename",
      "header": "Type Name",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "billno",
      "header": "Bill No",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "billdate",
      "header": "Bill Date",
      "width": 100,
      "format": "dd/MM/yyyy"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "mrpvalue",
      "header": "MRP Value",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "buyingprice",
      "header": "Taxable Value(CP",
      "width": 90,
      "format": "",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "taxoncostprice",
      "header": "Tax Value(CP",
      "width": 90,
      "format": "",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "ibuyingprice",
      "header": "Cost Value",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "taxableamount",
      "header": "Taxable (SP",
      "width": 90,
      "format": "",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "tax",
      "header": "Tax (SP",
      "width": 90,
      "format": "",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "receivable",
      "header": "Sale Value",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "discount",
      "header": "Discount",
      "width": 80,
      "format": "N2",
      "total": true
    }
  ],
  "SalesBarcodeConfig": [
    {
      "kind": "AddSimpleColumn",
      "field": "companyname",
      "header": "Company",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "locationname",
      "header": "Location",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "itbuscode",
      "header": "Item Code",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "glncode",
      "header": "EAN No",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "barcode",
      "header": "Barcode",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "productname",
      "header": "Product",
      "width": 150,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "sectionname",
      "header": "Section",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "hsncode",
      "header": "HSNCode",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "suppliername",
      "header": "SupplierName",
      "width": 150,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "invoiceno",
      "header": "Invoice No",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "invoicedate",
      "header": "Invoice Date",
      "width": 120,
      "format": "dd/MM/yyyy"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "measure",
      "header": "Measure",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "brandname",
      "header": "Brand Name",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "stylename",
      "header": "Style Name",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "patternname",
      "header": "Pattern",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "designid",
      "header": "Design",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "sizename",
      "header": "Size Name",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "colourname",
      "header": "Colour Name",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "materialname",
      "header": "Material Name",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "typename",
      "header": "Type Name",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "billno",
      "header": "Bill No",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "billdate",
      "header": "Bill Date",
      "width": 100,
      "format": "dd/MM/yyyy"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "customername",
      "header": "Customer",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "gstno",
      "header": "GST No",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddReferenceColumn",
      "field": "posid",
      "header": "POS",
      "width": 100,
      "format": "",
      "ref": "States"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "mrp",
      "header": "MRP",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "qty",
      "header": "Qty",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "mrpvalue",
      "header": "MRP Value",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "buyingprice",
      "header": "Taxable Value(CP",
      "width": 90,
      "format": "",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "taxoncostprice",
      "header": "Tax Value(CP",
      "width": 90,
      "format": "",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "ibuyingprice",
      "header": "Cost Value",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "taxpercentage",
      "header": "Tax %",
      "width": 80,
      "format": "N2"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "igsttaxpercentage",
      "header": "IGST %",
      "width": 80,
      "format": "N2"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "cgsttaxpercentage",
      "header": "CGST %",
      "width": 80,
      "format": "N2"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "sgsttaxpercentage",
      "header": "SGST %",
      "width": 80,
      "format": "N2"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "taxableamount",
      "header": "Taxable (SP",
      "width": 90,
      "format": "",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "igst",
      "header": "IGST",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "cgst",
      "header": "CGST",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "sgst",
      "header": "SGST",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "tax",
      "header": "Tax (SP",
      "width": 90,
      "format": "",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "grossvalue",
      "header": "Gross Value",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "discount",
      "header": "Discount",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "discountpercent",
      "header": "Discount %",
      "width": 80,
      "format": "N2"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "addlndiscount",
      "header": "Addln Discount",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "addlndiscountpercent",
      "header": "Addln Discount %",
      "width": 80,
      "format": "N2"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "schemediscount",
      "header": "Scheme Discount",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "schemediscountpercent",
      "header": "Scheme Discount %",
      "width": 80,
      "format": "N2"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "totaldiscount",
      "header": "Tot.Discount",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "totaldiscountpercent",
      "header": "Tot.Discount %",
      "width": 80,
      "format": "N2"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "receivable",
      "header": "Sale Value",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddSimpleColumn",
      "field": "returnreason",
      "header": "Return Reason",
      "width": 100,
      "format": ""
    }
  ],
  "SalesHSNSummaryConfig": [
    {
      "kind": "AddSimpleColumn",
      "field": "hsncode",
      "header": "HSN CODE",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "productname",
      "header": "PRODUCT NAME",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "unit",
      "header": "UNIT",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "taxable",
      "header": "TAXABLE VALUE",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "taxpercentage",
      "header": "Tax%",
      "width": 60,
      "format": "N2"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "tax",
      "header": "TAX",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "igst",
      "header": "IGST",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "cgst",
      "header": "CGST",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "sgst",
      "header": "SGST",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "qty",
      "header": "TOTAL QTY",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "value",
      "header": "TOTAL VALUE",
      "width": 100,
      "format": "N2",
      "total": true
    }
  ],
  "MissingStockConfig": [
    {
      "kind": "AddSimpleColumn",
      "field": "location",
      "header": "LOCATION",
      "width": 150,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "barcode",
      "header": "BARCODE",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "glncode",
      "header": "GLN CODE",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "suppliername",
      "header": "SUPPLIER NAME",
      "width": 150,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "invoiceno",
      "header": "INVOICE NO",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "invoicedate",
      "header": "INVOICE DATE",
      "width": 100,
      "format": "dd/MM/yyyy"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "itemname",
      "header": "PRODUCT NAME",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "buyingprice",
      "header": "BUYING PRICE",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "price",
      "header": "SELLING PRICE",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "iqty",
      "header": "QTY",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "whqty",
      "header": "STOCK",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "discount",
      "header": "DISCOUNT",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "employeename",
      "header": "CREATED BY",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "createdon",
      "header": "CREATED ON",
      "width": 120,
      "format": "dd/MM/yyyy"
    }
  ],
  "StockMarkerConfig": [
    {
      "kind": "AddSimpleColumn",
      "field": "barcode",
      "header": "Barcode",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "suppliername",
      "header": "Supplier",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "productname",
      "header": "Product",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "brandname",
      "header": "Brand",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "sizename",
      "header": "Size",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "markedqty",
      "header": "Stock When",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "qty",
      "header": "Stock Current",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddSimpleColumn",
      "field": "materialname",
      "header": "Material",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "patternname",
      "header": "Pattern",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "stylename",
      "header": "Style",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "colourname",
      "header": "Colour",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "typename",
      "header": "Type",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "hsncode",
      "header": "HSN Code",
      "width": 100,
      "format": ""
    }
  ],
  "CustomerPaymentConfig": [
    {
      "kind": "AddSimpleColumn",
      "field": "customername",
      "header": "CUSTOMER NAME",
      "width": 150,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "mobileno",
      "header": "MOBILE NO",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "gstno",
      "header": "GST NO",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "area",
      "header": "AREA",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "credit",
      "header": "BILL AMT",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "discount",
      "header": "DISCOUNT",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid",
      "header": "PAID",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "balance",
      "header": "BALANCE",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddSimpleColumn",
      "field": "billno",
      "header": "BILL NO",
      "width": 100,
      "format": ""
    }
  ],
  "CustomerCreditNoteConfig": [
    {
      "kind": "AddSimpleColumn",
      "field": "vouchertype",
      "header": "TYPE",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "issuedbyname",
      "header": "ISSUED BY",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "countername",
      "header": "COUNTER NAME",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "issuetocustomername",
      "header": "ISSUE TO",
      "width": 150,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "issuetomobileno",
      "header": "MOBILE NO",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "vouchervalue",
      "header": "CREDIT AMOUNT",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "validfrom",
      "header": "ISSUED ON",
      "width": 80,
      "format": "dd/MM/yyyy"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "validto",
      "header": "VALID UPTO",
      "width": 80,
      "format": "dd/MM/yyyy"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "vouchercode",
      "header": "CODE",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "billno",
      "header": "CLAIMED BILL NO",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "billdate",
      "header": "C.BILL DATE",
      "width": 80,
      "format": "dd/MM/yyyy"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "customername",
      "header": "C.BILLED TO",
      "width": 150,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "mobileno",
      "header": "C.MOBILE NO",
      "width": 80,
      "format": ""
    }
  ],
  "SMMatrixIncentive": [
    {
      "kind": "AddSimpleColumn",
      "field": "employeecode",
      "header": "EMPLOYEE CODE",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "employeename",
      "header": "EMPLOYEE NAME",
      "width": 180,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "floor",
      "header": "FLOOR",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "section",
      "header": "SECTION",
      "width": 120,
      "format": ""
    }
  ],
  "SalesManConfig": [
    {
      "kind": "AddFormatedColumn",
      "field": "billdate",
      "header": "BILL DATE",
      "width": 100,
      "format": "dd/MM/yyyy"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "billdate",
      "header": "BILL DATE",
      "width": 100,
      "format": "dd/MM/yyyy"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "employeecode",
      "header": "EMPLOYEE CODE",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "section",
      "header": "SECTION",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "billno",
      "header": "BILL NO",
      "width": 80,
      "format": "",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "discount",
      "header": "DISCOUNT",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "additionaldiscount",
      "header": "GROSS VALUE",
      "width": 100,
      "format": "N2",
      "total": true
    }
  ],
  "SalesManDetailConfig": [
    {
      "kind": "AddSimpleColumn",
      "field": "employeecode",
      "header": "EMP CODE",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "employeename",
      "header": "EMPLOYEE NAME",
      "width": 160,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "floor",
      "header": "EMP.FLOOR",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "section",
      "header": "EMP.SECTION",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "billno",
      "header": "BILL NO",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "billdate",
      "header": "BILL DATE",
      "width": 100,
      "format": "dd/MM/yyyy"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "barcode",
      "header": "BARCODE",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "countername",
      "header": "SALE COUNTER",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "productname",
      "header": "PRODUCT NAME",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "invoicedate",
      "header": "INVOICE DATE",
      "width": 100,
      "format": "dd/MM/yyyy"
    },
    {
      "kind": "AddReferenceColumn",
      "field": "salescounterid",
      "header": "SECTION",
      "width": 120,
      "format": "",
      "ref": "SalesCounter"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "brandname",
      "header": "BRAND",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "stylename",
      "header": "STYLE",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "sizename",
      "header": "SIZE",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "lastbitqty",
      "header": "LAST BIT QTY",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "qty",
      "header": "SALE QTY",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "price",
      "header": "PRICE",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "discount",
      "header": "DISCOUNT",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "additionaldiscount",
      "header": "ADDLN.DISCOUNT",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddSimpleColumn",
      "field": "schemename",
      "header": "SCHEME NAME",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "schemediscount",
      "header": "SCH.DISCOUNT",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddSimpleColumn",
      "field": "markername",
      "header": "MARKER NAME",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "taxableamount",
      "header": "TAXABLE AMT",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "tax",
      "header": "TAX AMT",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "amount",
      "header": "SALE VALUE",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "incentive",
      "header": "* Incentive",
      "width": 100,
      "format": "N2",
      "total": true
    }
  ],
  "StockConfig": [
    {
      "kind": "AddReferenceColumn",
      "field": "locationid",
      "header": "Location",
      "width": 120,
      "format": "",
      "ref": "Location"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "suppliername",
      "header": "Supplier Name",
      "width": 150,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "createdon",
      "header": "Stock Date",
      "width": 100,
      "format": "dd/MM/yyyy"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "barcode",
      "header": "Barcode",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "glncode",
      "header": "GLN Code",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "itbuscode",
      "header": "Item Code",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "itemname",
      "header": "Item Name",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "hsncode",
      "header": "HSN Code",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddReferenceColumn",
      "field": "productgroupid",
      "header": "Product Group",
      "width": 100,
      "format": "",
      "ref": "ProductGroups"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "productname",
      "header": "Product",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "iqty",
      "header": "In.Qty",
      "width": 60,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "oqty",
      "header": "Sold Qty",
      "width": 60,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "dqty",
      "header": "DM. Qty",
      "width": 60,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "qty",
      "header": "Stock",
      "width": 60,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "stockage",
      "header": "Age(days",
      "width": 90,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "stockholdingperiod",
      "header": "Holding Period",
      "width": 80,
      "format": "N2"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "buyingprice",
      "header": "Taxable Cost",
      "width": 80,
      "format": "N2"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "ibuyingprice",
      "header": "Cost Price",
      "width": 80,
      "format": "N2"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "taxvalue",
      "header": "Tax Price",
      "width": 80,
      "format": "N2"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "mrp",
      "header": "MRP",
      "width": 80,
      "format": "N2"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "price",
      "header": "Price",
      "width": 80,
      "format": "N2"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "discount",
      "header": "Discount",
      "width": 80,
      "format": "N2"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "discountpercentage",
      "header": "Discount %",
      "width": 80,
      "format": "N2"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "dealerprice",
      "header": "Dealer Price",
      "width": 80,
      "format": "N2"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "margin",
      "header": "Margin",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "taxablevalue",
      "header": "Taxable Value",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "stockvalue",
      "header": "Cost Value",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "salevalue",
      "header": "Sale Value",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddReferenceColumn",
      "field": "sectionid",
      "header": "Section",
      "width": 120,
      "format": "",
      "ref": "SalesCounter"
    },
    {
      "kind": "AddReferenceColumn",
      "field": "brandid",
      "header": "Brand",
      "width": 90,
      "format": "",
      "ref": "Brand"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "designid",
      "header": "Design",
      "width": 90,
      "format": ""
    },
    {
      "kind": "AddReferenceColumn",
      "field": "materialid",
      "header": "Material",
      "width": 90,
      "format": "",
      "ref": "Material"
    },
    {
      "kind": "AddReferenceColumn",
      "field": "patternid",
      "header": "Pattern",
      "width": 90,
      "format": "",
      "ref": "Pattern"
    },
    {
      "kind": "AddReferenceColumn",
      "field": "styleid",
      "header": "Style",
      "width": 90,
      "format": "",
      "ref": "Style"
    },
    {
      "kind": "AddReferenceColumn",
      "field": "colourid",
      "header": "Colour",
      "width": 90,
      "format": "",
      "ref": "Colour"
    },
    {
      "kind": "AddReferenceColumn",
      "field": "sizeid",
      "header": "Size",
      "width": 60,
      "format": "",
      "ref": "Sizes"
    },
    {
      "kind": "AddReferenceColumn",
      "field": "typeid",
      "header": "Type",
      "width": 60,
      "format": "",
      "ref": "Type"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "pricetagname",
      "header": "PriceTag",
      "width": 60,
      "format": ""
    }
  ],
  "InwardConfig": [
    {
      "kind": "AddSimpleColumn",
      "field": "code",
      "header": "Package No",
      "width": 120,
      "format": "",
      "total": true
    },
    {
      "kind": "AddReferenceColumn",
      "field": "supplierid",
      "header": "Supplier",
      "width": 300,
      "format": "",
      "ref": "Supplier",
      "total": true
    }
  ],
  "InwardDetailsConfig": [
    {
      "kind": "AddReferenceColumn",
      "field": "supplierid",
      "header": "Supplier",
      "width": 300,
      "format": "",
      "ref": "Supplier"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "lrreference",
      "header": "LR Reference No",
      "width": 180,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "barcode",
      "header": "Barcode",
      "width": 170,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "printingname",
      "header": "Printing Name",
      "width": 250,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "iqty",
      "header": "Qty",
      "width": 130,
      "format": "",
      "total": true
    }
  ],
  "SalesSettlementConfig": [
    {
      "kind": "AddReferenceColumn",
      "field": "locationid",
      "header": "Location",
      "width": 180,
      "format": "",
      "ref": "AllLocation"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "billno",
      "header": "Bill No",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "billdate",
      "header": "Bill Date",
      "width": 100,
      "format": "dd-MM-yyyy"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "mobileno",
      "header": "Customer No",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "customername",
      "header": "Customer Name",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "grossvalue",
      "header": "Bill Gross",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "billdiscount",
      "header": "Bill Discount",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "billamount",
      "header": "Bill Amount",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddSimpleColumn",
      "field": "settlementno",
      "header": "Set No",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "settlementdate",
      "header": "Set Date",
      "width": 120,
      "format": "dd-MM-yyyy"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid",
      "header": "Paid",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "cash",
      "header": "Cash",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "card",
      "header": "Card",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "upi",
      "header": "UPI",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "paid_credit",
      "header": "Credit",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "adjustment_paid",
      "header": "Adjustment",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "discount",
      "header": "Discount",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "return_cash",
      "header": "Return",
      "width": 100,
      "format": "N2",
      "total": true
    }
  ],
  "SalesStokConfig": [
    {
      "kind": "AddSimpleColumn",
      "field": "suppliername",
      "header": "Supplier",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "productname",
      "header": "Product",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "design",
      "header": "Design",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "cost",
      "header": "Cost",
      "width": 120,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "stockqty",
      "header": "Stock Qty",
      "width": 120,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "stockvalue",
      "header": "Stock Value",
      "width": 120,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "salesqty",
      "header": "Sales Qty",
      "width": 120,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "salesvalue",
      "header": "Sales Value",
      "width": 120,
      "format": "N2",
      "total": true
    }
  ],
  "SalesStokPurchaseConfig": [
    {
      "kind": "AddSimpleColumn",
      "field": "locationname",
      "header": "Location",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "suppliername",
      "header": "Supplier",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "brandname",
      "header": "Brand",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "productname",
      "header": "Product",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "design",
      "header": "Design",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "cost",
      "header": "Cost",
      "width": 120,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "purchaseqty",
      "header": "Purchase Qty",
      "width": 120,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "purchasevalue",
      "header": "Purchase Value",
      "width": 120,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "salesqty",
      "header": "Sales Qty",
      "width": 120,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "salesvalue",
      "header": "Sales Value",
      "width": 120,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "stockqty",
      "header": "Stock Qty",
      "width": 120,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "stockvalue",
      "header": "Stock Value",
      "width": 120,
      "format": "N2",
      "total": true
    }
  ],
  "SalesAnalysisCnfig": [
    {
      "kind": "AddReferenceColumn",
      "field": "supplierid",
      "header": "Supplier",
      "width": 150,
      "format": "",
      "ref": "Supplier"
    },
    {
      "kind": "AddReferenceColumn",
      "field": "sourcesupplierid",
      "header": "Source Supplier",
      "width": 150,
      "format": "",
      "ref": "Supplier"
    },
    {
      "kind": "AddReferenceColumn",
      "field": "suppliercityid",
      "header": "Supplier City",
      "width": 150,
      "format": "",
      "ref": "City"
    },
    {
      "kind": "AddReferenceColumn",
      "field": "sectionid",
      "header": "Section",
      "width": 120,
      "format": "",
      "ref": "Section"
    },
    {
      "kind": "AddReferenceColumn",
      "field": "agentid",
      "header": "Agent",
      "width": 150,
      "format": "",
      "ref": "Agent"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "barcode",
      "header": "Barcode",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "glncode",
      "header": "GLN Code",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "productname",
      "header": "Product Name",
      "width": 150,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "brandname",
      "header": "Brand",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "materialname",
      "header": "Material",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "patternname",
      "header": "Pattern",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "stylename",
      "header": "Style",
      "width": 150,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "sizename",
      "header": "Size",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "designid",
      "header": "Design",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "qty",
      "header": "Qty",
      "width": 80,
      "format": "N",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "taxvalue",
      "header": "Tax",
      "width": 80,
      "format": "N",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "discount",
      "header": "Discount",
      "width": 100,
      "format": "N",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "addlndiscount",
      "header": "Addin.Discount",
      "width": 100,
      "format": "N",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "schemediscount",
      "header": "Sch.Discount",
      "width": 100,
      "format": "N",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "grosssalevalue",
      "header": "Sale Value",
      "width": 100,
      "format": "N",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "netsalevalue",
      "header": "Taxable SP",
      "width": 100,
      "format": "N",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "taxvalue",
      "header": "Tax SP",
      "width": 100,
      "format": "N",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "price",
      "header": "Act. Total SP",
      "width": 100,
      "format": "N",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "stockvalue",
      "header": "Taxable CP",
      "width": 100,
      "format": "N",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "ibuyingprice",
      "header": "Tax CP",
      "width": 100,
      "format": "N",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "istockvalue",
      "header": "Total CP",
      "width": 100,
      "format": "N",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "marginpercentage",
      "header": "Markup",
      "width": 50,
      "format": "N"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "markdown",
      "header": "Markdown",
      "width": 70,
      "format": "N"
    }
  ],
  "StockAuditConfig": [
    {
      "kind": "AddFormatedColumn",
      "field": "modifiedon",
      "header": "Audited On",
      "width": 150,
      "format": "dd-MM-yyyy hh:mm a"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "empname",
      "header": "Modified By",
      "width": 160,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "productname",
      "header": "Product Name",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "barcode",
      "header": "Barcode",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "price",
      "header": "Price*",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "discount",
      "header": "Discount*",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "currentqty",
      "header": "Current QTY",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "whenqty",
      "header": "Old QTY",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "auditqty",
      "header": "Audit QTY",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "auditvalue",
      "header": "Audit Value",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddSimpleColumn",
      "field": "reason",
      "header": "Reason",
      "width": 120,
      "format": ""
    }
  ],
  "StockSplitConfig": [
    {
      "kind": "AddFormatedColumn",
      "field": "createdon",
      "header": "Created On",
      "width": 150,
      "format": "dd-MM-yyyy hh:mm a"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "createdemployee",
      "header": "Created by",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "barcode",
      "header": "Source Barcode",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "newbarcode",
      "header": "New barcode",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "noofqtyeachbarcode",
      "header": "Split Qty",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "stockqty",
      "header": "Stock Qty",
      "width": 80,
      "format": "N2",
      "total": true
    }
  ],
  "PriceChangeConfig": [
    {
      "kind": "AddSimpleColumn",
      "field": "locationname",
      "header": "Location",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "createdon",
      "header": "Created On",
      "width": 150,
      "format": "dd-MM-yyyy hh:mm a"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "empname",
      "header": "Created By",
      "width": 150,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "reason",
      "header": "Reason",
      "width": 150,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "printingname",
      "header": "Product Name",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "sectionname",
      "header": "Section",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "barcode",
      "header": "Barcode",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "stockqty",
      "header": "Stock",
      "width": 80,
      "format": "N2"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "buyingprice",
      "header": "Cost Price",
      "width": 80,
      "format": "N2"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "totalcost",
      "header": "Total Cost",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "odealerprice",
      "header": "O.Dealer Price",
      "width": 90,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "oprice",
      "header": "O.Price",
      "width": 90,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "odiscount",
      "header": "O.Discount",
      "width": 90,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "nprice",
      "header": "N.Price",
      "width": 90,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "ndiscount",
      "header": "N.Discount",
      "width": 90,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "changevalue",
      "header": "Difference Amt",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "totalchangevalue",
      "header": "Margin Diff Amt",
      "width": 80,
      "format": "N2",
      "total": true
    }
  ],
  "IncentiveConfig": [
    {
      "kind": "AddSimpleColumn",
      "field": "sectionname",
      "header": "SECTION",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "qty",
      "header": "SALE QTY",
      "width": 80,
      "format": "",
      "total": true
    },
    {
      "kind": "AddSimpleColumn",
      "field": "amount",
      "header": "INCENTIVE AMOUNT",
      "width": 150,
      "format": "",
      "total": true
    },
    {
      "kind": "AddSimpleColumn",
      "field": "employeename",
      "header": "EMPLOYEE NAME",
      "width": 150,
      "format": "",
      "total": true
    }
  ],
  "EmployeeConfig": [
    {
      "kind": "AddSimpleColumn",
      "field": "employeecode",
      "header": "EMP ID",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "name",
      "header": "Name",
      "width": 250,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "gender",
      "header": "Gender",
      "width": 50,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "dateofbirth",
      "header": "Date Of Birth",
      "width": 100,
      "format": "dd-MM-yyyy"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "grosspay",
      "header": "Gross Salary",
      "width": 100,
      "format": "N2"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "dateofjoining",
      "header": "Date Of Joining",
      "width": 100,
      "format": "dd-MM-yyyy"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "bloodgroup",
      "header": "Blood Group",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "caste",
      "header": "Caste",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "religion",
      "header": "Religion",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "emailid",
      "header": "EmailId",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "contactno",
      "header": "Contact No",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "personal.aadharno ",
      "header": "Aadhar No",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "pfandesi.pfno ",
      "header": "PF No",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "pfandesi.pfuan ",
      "header": "PF UAN",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "pfandesi.esino",
      "header": "ESI No",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddReferenceColumn",
      "field": "floorid",
      "header": "Floor",
      "width": 100,
      "format": "",
      "ref": "Floors"
    },
    {
      "kind": "AddReferenceColumn",
      "field": "sectionid",
      "header": "Section",
      "width": 100,
      "format": "",
      "ref": "Section"
    },
    {
      "kind": "AddReferenceColumn",
      "field": "desingnationid",
      "header": "Desingnation",
      "width": 100,
      "format": "",
      "ref": "Designations"
    },
    {
      "kind": "AddReferenceColumn",
      "field": "locationid",
      "header": "Locations",
      "width": 100,
      "format": "",
      "ref": "Locations"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "emppresentaddress",
      "header": "Present Address",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "emppermanentaddress",
      "header": "Permanent Address",
      "width": 100,
      "format": ""
    }
  ],
  "SalesTaxConfig": [
    {
      "kind": "AddFormatedColumn",
      "field": "billdate",
      "header": "Bill Date",
      "width": 120,
      "format": "dd-MM-yyyy"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "billno",
      "header": "Bill No",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "rounding",
      "header": "Rounding",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "totalvalue",
      "header": "Total",
      "width": 100,
      "format": "N2",
      "total": true
    }
  ],
  "SearchDaySummary": [
    {
      "kind": "AddSimpleColumn",
      "field": "name",
      "header": "Detail",
      "width": 250,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "value",
      "header": "Value",
      "width": 100,
      "format": ""
    }
  ],
  "SalesValidateBarcodeConfig": [
    {
      "kind": "AddFormatedColumn",
      "field": "qty",
      "header": "Qty",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "vqty",
      "header": "Scanned",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddSimpleColumn",
      "field": "glncode",
      "header": "EAN No",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "barcode",
      "header": "Barcode",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "productname",
      "header": "Product",
      "width": 150,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "sectionname",
      "header": "Section",
      "width": 150,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "suppliername",
      "header": "SupplierName",
      "width": 150,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "invoiceno",
      "header": "Invoice No",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "invoicedate",
      "header": "Invoice Date",
      "width": 120,
      "format": "dd/MM/yyyy"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "measure",
      "header": "Measure",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "brandname",
      "header": "Brand Name",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "stylename",
      "header": "Style Name",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "patternname",
      "header": "Pattern",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "designid",
      "header": "Design",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "sizename",
      "header": "Size Name",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "colourname",
      "header": "Colour Name",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "materialname",
      "header": "Material Name",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "typename",
      "header": "Type Name",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "billno",
      "header": "Bill No",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "billdate",
      "header": "Bill Date",
      "width": 100,
      "format": "dd/MM/yyyy"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "mrp",
      "header": "MRP",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "mrpvalue",
      "header": "MRP Value",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "receivable",
      "header": "Sale Value",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "discount",
      "header": "Discount",
      "width": 80,
      "format": "N2",
      "total": true
    }
  ],
  "SearchGiftIssue": [
    {
      "kind": "AddFormatedColumn",
      "field": "receivedon",
      "header": "Voucher On",
      "width": 80,
      "format": "dd-MM-yyyy",
      "total": true
    },
    {
      "kind": "AddSimpleColumn",
      "field": "issuedby",
      "header": "I. EMP",
      "width": 80,
      "format": ""
    }
  ],
  "SalesHSNConfig": [
    {
      "kind": "AddSimpleColumn",
      "field": "customer",
      "header": "CUSTOMER NAME",
      "width": 180,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "hsncode",
      "header": "HSN CODE",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "productname",
      "header": "PRODUCT NAME",
      "width": 180,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "measure",
      "header": "MEASURE",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "city",
      "header": "CITY",
      "width": 180,
      "format": ""
    }
  ],
  "CouponReportConfig": [
    {
      "kind": "AddSimpleColumn",
      "field": "name",
      "header": "Scheme Name",
      "width": 180,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "issuelocation",
      "header": "Issue Location",
      "width": 150,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "issuecounter",
      "header": "Issue Counter",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "vouchercode",
      "header": "Code",
      "width": 150,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "vouchervalue",
      "header": "Voucher Value",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddSimpleColumn",
      "field": "issuetocustomername",
      "header": "Issue to",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "issuetomobileno",
      "header": "Issue to Mobile",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "validfrom",
      "header": "Valid From",
      "width": 80,
      "format": "dd-MM-yyyy"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "validto",
      "header": "Valid To",
      "width": 80,
      "format": "dd-MM-yyyy"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "billno",
      "header": "Bill No",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "billdate",
      "header": "Bill Date",
      "width": 80,
      "format": "dd-MM-yyyy"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "billvalue",
      "header": "Bill Value",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "discount",
      "header": "Discount",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddSimpleColumn",
      "field": "mobileno",
      "header": "Mobile No",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "customername",
      "header": "Customer Name",
      "width": 150,
      "format": ""
    }
  ],
  "VoucherReportConfig": [
    {
      "kind": "AddSimpleColumn",
      "field": "vouchertypename",
      "header": "Voucher Type",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "issuedon",
      "header": "Issued On",
      "width": 80,
      "format": "dd-MM-yyyy"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "issuelocationname",
      "header": "Issue Location",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "issuecountername",
      "header": "Issue Counter",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "issuetono",
      "header": "Issue To No",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "vouchercode",
      "header": "Code",
      "width": 140,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "validfrom",
      "header": "Valid from",
      "width": 80,
      "format": "dd-MM-yyyy"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "validto",
      "header": "Valid upto",
      "width": 80,
      "format": "dd-MM-yyyy"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "vouchervalue",
      "header": "Value",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "claim",
      "header": "Claimed",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddSimpleColumn",
      "field": "settlementcode",
      "header": "Settlement Code",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "settlementon",
      "header": "Settlement On",
      "width": 80,
      "format": "dd-MM-yyyy"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "location",
      "header": "Settlement Location",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "settlementcountername",
      "header": "Settlement Counter",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "mobileno",
      "header": "Mobile No",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "name",
      "header": "Customer Name",
      "width": 120,
      "format": ""
    }
  ],
  "CouponIssueReportConfig": [
    {
      "kind": "AddSimpleColumn",
      "field": "issuelocation",
      "header": "Location",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "countername",
      "header": "Counter",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "customername",
      "header": "Customer",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "vouchercode",
      "header": "Coupon Code",
      "width": 140,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "schemename",
      "header": "Scheme Name",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "vouchervalue",
      "header": "Coupon Value",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "issuedon",
      "header": "Issued On",
      "width": 80,
      "format": "dd-MM-yyyy"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "validfrom",
      "header": "Valid From",
      "width": 80,
      "format": "dd-MM-yyyy"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "validto",
      "header": "Valid Upto",
      "width": 80,
      "format": "dd-MM-yyyy"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "billno",
      "header": "Settlement Code#",
      "width": 100,
      "format": ""
    }
  ],
  "SettlementCouponIssueReportConfig": [
    {
      "kind": "AddSimpleColumn",
      "field": "customername",
      "header": "Location",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "countername",
      "header": "Counter",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "name",
      "header": "Coupon ID",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "issuedbyname",
      "header": "Issued By",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "vouchercode",
      "header": "Coupon Code",
      "width": 140,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "vouchervalue",
      "header": "Coupon Value",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "issuedon",
      "header": "Issued On",
      "width": 80,
      "format": "dd-MM-yyyy"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "validfrom",
      "header": "Valid From",
      "width": 80,
      "format": "dd-MM-yyyy"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "validto",
      "header": "Valid Upto",
      "width": 80,
      "format": "dd-MM-yyyy"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "billno",
      "header": "Bill No",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "billdate",
      "header": "Bill Date",
      "width": 80,
      "format": "dd-MM-yyyy"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "discount",
      "header": "Discount",
      "width": 100,
      "format": "N2",
      "total": true
    }
  ],
  "BirthDayConfig": [
    {
      "kind": "AddSimpleColumn",
      "field": "name",
      "header": "Kids Name",
      "width": 200,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "mobileno",
      "header": "Mobile No",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddReferenceColumn",
      "field": "gender",
      "header": "Gender",
      "width": 60,
      "format": "",
      "ref": "Gender"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "dateofbirth",
      "header": "Date of Birth",
      "width": 100,
      "format": "dd-MM-yyyy"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "marriagedate",
      "header": "Marriage Date",
      "width": 100,
      "format": "dd-MM-yyyy"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "gstno",
      "header": "GST NO",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "pincode",
      "header": "Pin Code",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "area",
      "header": "Area",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "loyelty",
      "header": "Point",
      "width": 60,
      "format": "N2"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "address",
      "header": "Address",
      "width": 200,
      "format": ""
    }
  ],
  "SMSLogConfig": [
    {
      "kind": "AddSimpleColumn",
      "field": "name",
      "header": "Message Type",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "description",
      "header": "Message Name",
      "width": 150,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "message",
      "header": "Message",
      "width": 350,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "mobileno",
      "header": "Mobile No",
      "width": 120,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "actionon",
      "header": "Action On",
      "width": 100,
      "format": "dd-MM-yyyy"
    }
  ],
  "MyCustomerConfig": [
    {
      "kind": "AddSimpleColumn",
      "field": "name",
      "header": "Customer Name",
      "width": 200,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "mobileno",
      "header": "Mobile No",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddReferenceColumn",
      "field": "gender",
      "header": "Gender",
      "width": 60,
      "format": "",
      "ref": "Gender"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "dateofbirth",
      "header": "Date of Birth",
      "width": 100,
      "format": "dd-MM-yyyy"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "marriagedate",
      "header": "Marriage Date",
      "width": 100,
      "format": "dd-MM-yyyy"
    },
    {
      "kind": "AddReferenceColumn",
      "field": "religionid",
      "header": "Religion",
      "width": 80,
      "format": "",
      "ref": "Religions"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "gstno",
      "header": "GST NO",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "pincode",
      "header": "Pin Code",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "area",
      "header": "Area",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddReferenceColumn",
      "field": "cityid",
      "header": "City",
      "width": 100,
      "format": "",
      "ref": "Cities"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "address",
      "header": "Address",
      "width": 200,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "loyelty",
      "header": "Point",
      "width": 60,
      "format": "N2"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "billvalue",
      "header": "Total Pur.Value",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "totalbills",
      "header": "No of Bills",
      "width": 60,
      "format": "N2",
      "total": true
    }
  ],
  "TopCustomerConfig": [
    {
      "kind": "AddSimpleColumn",
      "field": "name",
      "header": "CUSTOMER NAME",
      "width": 250,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "mobileno",
      "header": "MOBILE NO",
      "width": 150,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "area",
      "header": "AREA",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "billvalue",
      "header": "BILLVALUE",
      "width": 150,
      "format": "",
      "total": true
    },
    {
      "kind": "AddSimpleColumn",
      "field": "totalbills",
      "header": "TOTAL BILLS",
      "width": 100,
      "format": "",
      "total": true
    }
  ],
  "FrequentCustomerConfig": [
    {
      "kind": "AddSimpleColumn",
      "field": "name",
      "header": "Customer Name",
      "width": 200,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "mobileno",
      "header": "Mobile No",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "dateofbirth",
      "header": "Date of Birth",
      "width": 100,
      "format": "dd-MM-yyyy"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "gstno",
      "header": "GST NO",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddReferenceColumn",
      "field": "cityid",
      "header": "City",
      "width": 100,
      "format": "",
      "ref": "Cities"
    },
    {
      "kind": "AddFormatedColumn",
      "field": "billvalue",
      "header": "First Pur.Value",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "totalbills",
      "header": "First Pur.Bills",
      "width": 60,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "billvalue2",
      "header": "Second Date Value",
      "width": 100,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "totalbills2",
      "header": "Second Date Bills",
      "width": 60,
      "format": "N2",
      "total": true
    }
  ],
  "FeedbackConfig": [
    {
      "kind": "AddSimpleColumn",
      "field": "name",
      "header": "Customer Name",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "mobileno",
      "header": "Mobile No",
      "width": 100,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "billno",
      "header": "Bill No",
      "width": 90,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "createdon",
      "header": "Date",
      "width": 120,
      "format": "dd-MM-yyyy"
    },
    {
      "kind": "AddSimpleColumn",
      "field": "feedback",
      "header": "Feedback Given By Customer",
      "width": 300,
      "format": ""
    }
  ],
  "SectionChanged": [
    {
      "kind": "AddSimpleColumn",
      "field": "sno",
      "header": "S.No",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "name",
      "header": "Produt",
      "width": 80,
      "format": ""
    }
  ],
  "ReportTargetMargin": [
    {
      "kind": "AddSimpleColumn",
      "field": "sno",
      "header": "S.No",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddSimpleColumn",
      "field": "productname",
      "header": "Product",
      "width": 80,
      "format": ""
    },
    {
      "kind": "AddFormatedColumn",
      "field": "configstock",
      "header": "F.Stock",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "stockqty",
      "header": "C.Stock",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "targetqty",
      "header": "Target",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "salesqty",
      "header": "Sales",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "targetivalue",
      "header": "Target Value",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "saleivalue",
      "header": "Sales Value",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "salesicost",
      "header": "Sold Cost",
      "width": 80,
      "format": "N2",
      "total": true
    },
    {
      "kind": "AddFormatedColumn",
      "field": "configmargin",
      "header": "Benchmark",
      "width": 80,
      "format": "N2",
      "total": true
    }
  ]
};

// Exact route -> default config mapping
export const ROUTE_DEFAULT_CONFIG: Record<string, string> = {
  "/salesreport": "SalesConfig",
  "/b2bsales": "SalesConfig",
  "/unsettled": "SalesConfig",
  "/salesmanrep": "SalesManConfig",
  "/salesmandetrep": "SalesManDetailConfig",
  "/salesmargin": "SalesMarginConfig",
  "/saleregister": "InvoicewiseSalesConfig",
  "/barcoderep": "SalesBarcodeConfig",
  "/cancelledbill": "CancelledBillConfig",
  "/daysalesreport": "DaySalesSummaryConfig",
  "/saleagewise": "AgeStockConfig",
  "/bulkbill": "BulkBillConfig",
  "/estimatebillreport": "EstimateBillConfig",
  "/deliveryreport": "DeliveryConfig",
  "/alterationreport": "AlterationConfig",
  "/schemedetails": "SchemeDetailConfig",
  "/salessnapshot": "SalesSnapshotConfig",
  "/settlement": "SettlementConfig",
  "/cashierwisesettlement": "SettlementDetailConfig",
  "/settlementdetail": "SettlementDetailConfig",
  "/settlementsummary": "SettlementSummaryConfig",
  "/creditsalesummary": "CreditSaleCollectionConfig",
  "/advancesummary": "AdvanceCollectionConfig",
  "/settlementreconcilation": "SettlementReconcilationConfig",
  "/settlementdaysummary": "SettlementDaySummaryConfig",
  "/openingclosingrep": "OpeningClosingConfig",
  "/salestaxsummary": "SearchSalesTaxFullSummary",
  "/salestax": "SalesTaxConfig",
  "/b2btax": "SalesTaxConfig",
  "/salessplit": "SalesTaxSummaryConfig",
  "/b2bsalessplit": "SalesTaxSummaryConfig",
  "/saleshsn": "SalesHSNSummaryConfig",
  "/b2bsaleshsn": "SalesHSNSummaryConfig",
  "/customerpaymentrep": "CustomerPaymentConfig",
  "/creditnotereport": "CustomerCreditNoteConfig",
  "/settlementcouponissuereport": "SettlementCouponIssueReportConfig",
  "/couponissuereport": "CouponIssueReportConfig",
  "/couponreport": "CouponReportConfig",
  "/voucherreport": "VoucherReportConfig",
  "/rewardreport": "RewardConsumptionConfig",
  "/giftissuereport": "SearchGiftIssue",
  "/customerbday": "BirthDayConfig",
  "/customeranniversary": "BirthDayConfig",
  "/customeractivity": "MyCustomerConfig",
  "/feedbackreport": "FeedbackConfig",
  "/inactivecustomer": "FrequentCustomerConfig",
  "/schedulelog": "SMSLogConfig",
  "/swipingmach": "SettlementSMachineConfig",
  "/emistatement": "EMIStatementConfig",
  "/ecstatement": "ECStatementConfig",
  "/billitemdetails": "BillItemDetailsConfig",
  "/salesanalysis": "SalesAnalysisCnfig",
  "/salevsset": "SalesSettlementConfig",
  "/salevsstock": "SalesStokConfig",
  "/stockpurchasesale": "SalesStokPurchaseConfig",
  "/retailstock": "StockConfig",
  "/retailshelfstock": "ShelfStockSummaryConfig",
  "/retailstockage": "AgeStockConfig",
  "/missingstockrep": "MissingStockConfig",
  "/stockmarkerrep": "StockMarkerConfig",
  "/pcrep": "PriceChangeConfig",
  "/stockauditrep": "StockAuditConfig",
  "/splitbarcodereport": "StockSplitConfig",
  "/additionaldisc": "AdDiscConfig",
  "/additionalcashdisc": "AdDiscConfig",
  "/incsection": "IncentiveConfig",
  "/incemployee": "IncentiveConfig",
  "/employeedet": "EmployeeConfig",
  "/empadvsummary": "AdvanceSummaryConfig",
  "/addon_targetwithmargin": "ReportTargetMargin",
};

export interface SReportActionMeta {
  service: string;
  action: string;
  resultKey: string;
  configName?: string;
}

export const SREPORT_SEARCH_ACTIONS: Record<string, SReportActionMeta> = {
  SearchSales: { service: "RetailReportService", action: "SearchSales", resultKey: "SalesResult", configName: "SalesConfig" },
  SeachUnSettled: { service: "RetailReportService", action: "SearchUnsettledSales", resultKey: "SalesResult", configName: "SalesConfig" },
  SearchSummaryMobile: { service: "RetailReportService", action: "SearchSales", resultKey: "LocationSummary" },
  SearchSalesman: { service: "RetailReportService", action: "SearchSalesmanSales", resultKey: "SalesmanResult", configName: "SalesManConfig" },
  SMMatrixIncentive: { service: "RetailReportService", action: "SearchSalesmanSales", resultKey: "SalesmanResult", configName: "SMMatrixIncentive" },
  SearchSalesmanDetail: { service: "RetailReportService", action: "SearchSalesmanDetailSales", resultKey: "SalesmanDetailResult", configName: "SalesManDetailConfig" },
  SearchSalesMargin: { service: "RetailReportService", action: "SearchSalesMargin", resultKey: "SalesMarginResult", configName: "SalesMarginConfig" },
  SearchInvoicewiseSales: { service: "RetailReportService", action: "SearchInvoicewiseSales", resultKey: "InvoicewiseSalesResult", configName: "InvoicewiseSalesConfig" },
  SearchSalesBarcode: { service: "RetailReportService", action: "SearchSalesBarcode", resultKey: "SalesBarcodeResult", configName: "SalesBarcodeConfig" },
  SearchVoidBarcode: { service: "RetailReportService", action: "SearchSalesVoid", resultKey: "SalesBarcodeResult", configName: "SalesVoidConfig" },
  SearchCancelledBill: { service: "RetailReportService", action: "SearchCancelledBill", resultKey: "CancelledBillResult", configName: "CancelledBillConfig" },
  SearchDaySales: { service: "RetailReportService", action: "SearchDaySalesSummary", resultKey: "SearchResult", configName: "DaySalesSummaryConfig" },
  SearchSalesAgewiseSummary: { service: "RetailReportService", action: "SearchAgeStock", resultKey: "StockResult", configName: "AgeStockConfig" },
  SearchSalesAgewiseDetail: { service: "RetailReportService", action: "SearchAgeStock", resultKey: "StockResult", configName: "AgeStockConfig" },
  SearchSalesAgewise: { service: "RetailReportService", action: "SearchAgeStock", resultKey: "StockResult", configName: "AgeStockConfig" },
  SearchBulkBill: { service: "RetailReportService", action: "SearchBulkBill", resultKey: "BulkBillResult", configName: "BulkBillConfig" },
  SearchEstimateBill: { service: "RetailReportService", action: "SearchEstimateBill", resultKey: "EstimateBillResult", configName: "EstimateBillConfig" },
  SearchDeliveryReport: { service: "RetailReportService", action: "SearchDelivery", resultKey: "DeliveryResult", configName: "DeliveryConfig" },
  SearchAlterationReport: { service: "RetailReportService", action: "SearchAlteration", resultKey: "DeliveryResult", configName: "AlterationConfig" },
  SearchSchemeDetails: { service: "MobileReportService", action: "SearchSchemeDetails", resultKey: "SchemeDetailList", configName: "SchemeDetailConfig" },
  SearchSalesSnapshot: { service: "RetailReportService", action: "SearchSalesSnapshot", resultKey: "SalesResult", configName: "SalesSnapshotConfig" },
  SearchTextDaySummary: { service: "RetailReportService", action: "TextDaySummary", resultKey: "TextDaySummary" },
  SearchTextAllTransaction: { service: "RetailReportService", action: "SearchTextAllTransaction", resultKey: "TextDaySummary" },
  SearchSettlement: { service: "RetailReportService", action: "SearchSettlement", resultKey: "SettlementResult", configName: "SettlementConfig" },
  SearchCashierSettlementDetail: { service: "RetailReportService", action: "SearchSettlementDetail", resultKey: "SettlementDetailResult", configName: "SettlementDetailConfig" },
  SearchSettlementDetail: { service: "RetailReportService", action: "SearchSettlementDetail", resultKey: "SettlementDetailResult", configName: "SettlementDetailConfig" },
  SearchSettlementSummary: { service: "RetailReportService", action: "SettlementSummaryByCompany", resultKey: "SettlementSummaryResult", configName: "SettlementSummaryConfig" },
  SearchCreditSaleCollection: { service: "CustomerpaymentService", action: "SearchCreditSaleCollection", resultKey: "CreditSaleCollectionResult", configName: "CreditSaleCollectionConfig" },
  SearchAdvanceCollection: { service: "CustomerorderService", action: "SearchAdvanceCollection", resultKey: "AdvanceCollectionResult", configName: "AdvanceCollectionConfig" },
  SearchSettlementReconcilation: { service: "RetailReportService", action: "SearchSettlementReconcilation", resultKey: "SettlementReconcilationResult", configName: "SettlementReconcilationConfig" },
  SearchSettlementDaySummary: { service: "RetailReportService", action: "SettlementSummaryByDay", resultKey: "SettlementDaySummaryResult", configName: "SettlementDaySummaryConfig" },
  SearchOpeningClosing: { service: "RetailReportService", action: "SearchOpeningClosing", resultKey: "OpeningClosing", configName: "OpeningClosingConfig" },
  SearchSalesTaxFullSummary: { service: "RetailReportService", action: "SearchSalesTaxFullSummary", resultKey: "SalesTaxSummaryResult", configName: "SearchSalesTaxFullSummary" },
  SearchSalesTax: { service: "RetailReportService", action: "SearchSalesTax", resultKey: "SalesTaxResult", configName: "SalesTaxConfig" },
  SearchSalesTaxSummary: { service: "RetailReportService", action: "SearchSalesTaxSummary", resultKey: "SalesTaxSummaryResult", configName: "SalesTaxSummaryConfig" },
  SearchSalesTaxHSNSummary: { service: "RetailReportService", action: "SearchSalesTaxHSNSummary", resultKey: "SalesTaxSummaryResult", configName: "SearchSalesTaxHSNSummaryConfig" },
  SearchSalesHSN: { service: "RetailReportService", action: "SearchSalesHSN", resultKey: "SalesHSNResult", configName: "SalesHSNSummaryConfig" },
  SearchSalesSplitUp: { service: "RetailReportService", action: "SearchSalesTax", resultKey: "SalesTaxResult" },
  SearchCustomerPayment: { service: "RetailReportService", action: "SearchCustomerPayment", resultKey: "CustomerPaymentResult", configName: "CustomerPaymentConfig" },
  SearchCustomerCreditNote: { service: "CouponService", action: "SearchCustomerCreditNote", resultKey: "CustomerCreditNoteResult", configName: "CustomerCreditNoteConfig" },
  SearchCouponIssueReport: { service: "CouponService", action: "SearchCouponIssue", resultKey: "CouponIssueResult", configName: "CouponIssueReportConfig" },
  SearchCouponConsumption: { service: "CouponService", action: "SearchCouponConsumption", resultKey: "SearchResult", configName: "CouponReportConfig" },
  SearchVoucherConsumption: { service: "CouponService", action: "SearchVoucherConsumption", resultKey: "ConsumptionResult", configName: "VoucherReportConfig" },
  SearchRewardConsumption: { service: "RetailReportService", action: "SearchRewardConsumption", resultKey: "RewardConsumptionResult", configName: "RewardConsumptionConfig" },
  SearchGiftIssue: { service: "DeliveryService", action: "Report", resultKey: "SearchResult", configName: "SearchGiftIssue" },
  SearchBirthday: { service: "CustomerService", action: "SearchBirthday", resultKey: "SearchResult", configName: "BirthDayConfig" },
  SearchAnniversary: { service: "CustomerService", action: "SearchBirthday", resultKey: "SearchResult", configName: "BirthDayConfig" },
  SearchMyCustomers: { service: "CustomerService", action: "SearchMyCustomer", resultKey: "CustomerList", configName: "MyCustomerConfig" },
  SearchFeedback: { service: "CustomerwalkinsService", action: "Search", resultKey: "FeedbackList", configName: "FeedbackConfig" },
  SearchFrequentInactive: { service: "CustomerService", action: "SearchInactiveCustomers", resultKey: "FrequentCustomerList", configName: "FrequentCustomerConfig" },
  SearchSMSLog: { service: "CustomerService", action: "SearchSMSLog", resultKey: "SMSLogList", configName: "SMSLogConfig" },
  SearchSettlementSMachine: { service: "MobileReportService", action: "SearchSettlementSMachine", resultKey: "SettlementResult", configName: "SettlementSMachineConfig" },
  SearchEMIStatement: { service: "MobileReportService", action: "SearchEMIStatement", resultKey: "SalesResult", configName: "EMIStatementConfig" },
  SearchECStatement: { service: "MobileReportService", action: "SearchECStatement", resultKey: "SalesResult", configName: "ECStatementConfig" },
  SearchBillItemDetails: { service: "MobileReportService", action: "SearchBillItemDetails", resultKey: "SalesResult", configName: "BillItemDetailsConfig" },
  SearchSalesAnalysis: { service: "RetailReportService", action: "SearchSalesAnalysis", resultKey: "SalesAnalysisResult", configName: "SalesAnalysisCnfig" },
  SearchSaleVsSettlement: { service: "RetailReportService", action: "SearchSaleVsSettlement", resultKey: "SaleVsSettlementResult", configName: "SalesSettlementConfig" },
  SearchSaleVsStock: { service: "RetailReportService", action: "SearchSaleVsStock", resultKey: "SearchSaleVsStockResult", configName: "SalesStokConfig" },
  SearchSalesVsPurchaseVsStock: { service: "RetailReportService", action: "SearchSaleVsPurchaseVsStock", resultKey: "SearchSaleVsStockResult", configName: "SalesStokPurchaseConfig" },
  SearchStock: { service: "RetailReportService", action: "SearchStock", resultKey: "StockResult", configName: "StockConfig" },
  SearchShelfStockSummary: { service: "RetailReportService", action: "SearchShelfStock", resultKey: "StockResult", configName: "ShelfStockSummaryConfig" },
  SearchShelfStockDetail: { service: "RetailReportService", action: "SearchShelfStock", resultKey: "StockResult", configName: "ShelfStockDetailConfig" },
  SearchAgeStock: { service: "RetailReportService", action: "SearchAgeStock", resultKey: "StockResult", configName: "AgeStockConfig" },
  MissingStock: { service: "RetailReportService", action: "SearchMissingStock", resultKey: "MissingStockResult", configName: "MissingStockConfig" },
  StockMarker: { service: "RetailReportService", action: "StockMarker", resultKey: "StockMarkerList", configName: "StockMarkerConfig" },
  SearchPriceChange: { service: "RetailReportService", action: "SearchPriceChange", resultKey: "PriceChangerList", configName: "PriceChangeConfig" },
  SearchStockAudit: { service: "RetailReportService", action: "SearchStockAudit", resultKey: "StockAuditList", configName: "StockAuditConfig" },
  SearchSplitDetails: { service: "RetailReportService", action: "SearchSplitDetails", resultKey: "StockAuditList", configName: "StockSplitConfig" },
  SearchAdditionalDiscount: { service: "RetailReportService", action: "SearchAdditionalDiscount", resultKey: "BillwiseDiscountList", configName: "AdDiscConfig" },
  SearchIncentives: { service: "RetailReportService", action: "SearchIncentive", resultKey: "Incentives", configName: "IncentiveConfig" },
  SearchEmployeeDetail: { service: "EmployeeService", action: "Search", resultKey: "SearchResult", configName: "EmployeeConfig" },
  SearchPendingAdvanceSummary: { service: "EmployeesalaryscheduleService", action: "SearchAdvanceSummary", resultKey: "SearchResult", configName: "AdvanceSummaryConfig" },
  ReportTargetMargin: { service: "AddondataService", action: "ReportTargetMargin", resultKey: "SearchResult", configName: "ReportTargetMargin" },
};

const addSNo = (cols: ReportColDef[]): ReportColDef[] => [
  { kind: "AddSimpleColumn", field: "sno", header: "S.No", width: 48, format: "" },
  ...cols.filter((c) => c.field !== "sno"),
];

export function resolveReportGridColumns(
  pathname: string,
  gridId: string,
  scope: Record<string, any>
): ReportColDef[] {
  const path = pathname.toLowerCase();
  const lowerId = gridId.toLowerCase();
  const sc = scope.SearchCondition || {};

  if (path === "/addon_targetwithmargin" && lowerId === "gridproducts") {
    return [
      { kind: "AddSimpleColumn", field: "sno", header: "S.No", width: 65, format: "" },
      { kind: "AddSimpleColumn", field: "name", header: "Produt", width: 120, format: "" },
      { kind: "Column", field: "margin", header: "Margin", width: 75, format: "" },
      { kind: "Column", field: "mstock", header: "Stock", width: 75, format: "" },
    ];
  }

  const activeCfg = String(scope.activeReportConfig || ROUTE_DEFAULT_CONFIG[path] || "");
  const mode = String(sc.mode ?? "1");

  if (path === "/salesreport" || path === "/b2bsales" || path === "/unsettled") {
    const effMode = path === "/unsettled" ? "6" : mode;
    if (effMode === "66") {
      return [
        { kind: "AddSimpleColumn", field: "name", header: "Detail", width: 250, format: "" },
        { kind: "AddSimpleColumn", field: "value", header: "Value", width: 120, format: "" },
      ];
    }
    if (effMode === "7") return STATIC_REPORT_GRIDS.SalesBillNoConfig || [];
    if (effMode === "8") return STATIC_REPORT_GRIDS.SalesBillTaxValidation || [];
    if (effMode === "12") {
      return addSNo([
        { kind: "AddSimpleColumn", field: "location", header: "Location", width: 130, format: "" },
        { kind: "AddSimpleColumn", field: "customer", header: "Name", width: 110, format: "" },
        { kind: "AddSimpleColumn", field: "productname", header: "GST NO", width: 115, format: "" },
        { kind: "AddSimpleColumn", field: "mobileno", header: "Mobile", width: 95, format: "" },
        { kind: "AddSimpleColumn", field: "sizename", header: "City", width: 100, format: "" },
        { kind: "AddSimpleColumn", field: "billno", header: "Bill No", width: 110, format: "" },
        { kind: "AddFormatedColumn", field: "billdate", header: "Bill Date", width: 105, format: "dd-MM-yyyy" },
        { kind: "AddFormatedColumn", field: "saleqty", header: "Sale Qty", width: 80, format: "N2", total: true },
        { kind: "AddFormatedColumn", field: "saletax", header: "Sale Tax", width: 90, format: "N2", total: true },
        { kind: "AddFormatedColumn", field: "discount", header: "Discount", width: 90, format: "N2", total: true },
        { kind: "AddFormatedColumn", field: "addlndiscount", header: "Addln. Discount", width: 95, format: "N2", total: true },
        { kind: "AddFormatedColumn", field: "taxable", header: "Taxable Amount", width: 105, format: "N2", total: true },
        { kind: "AddFormatedColumn", field: "rounding", header: "Rounding", width: 80, format: "N2", total: true },
        { kind: "AddFormatedColumn", field: "amount", header: "Net Amount", width: 110, format: "N2", total: true },
      ]);
    }
    const cols: ReportColDef[] = [];
    if (effMode === "1") cols.push({ kind: "AddSimpleColumn", field: "location", header: "Location", width: 150, format: "" });
    else if (effMode === "10") cols.push({ kind: "AddSimpleColumn", field: "location", header: "Company", width: 150, format: "" });
    else if (effMode === "2") {
      cols.push(
        { kind: "AddFormatedColumn", field: "billdate", header: "Bill Date", width: 110, format: "dd-MM-yyyy" },
        { kind: "AddSimpleColumn", field: "serialno", header: "Day", width: 80, format: "" },
        { kind: "AddFormatedColumn", field: "billcount", header: "Bills", width: 80, format: "N0", total: true }
      );
    } else if (effMode === "3") {
      cols.push(
        { kind: "AddSimpleColumn", field: "location", header: "Location", width: 140, format: "" },
        { kind: "AddSimpleColumn", field: "counter", header: "Counter", width: 100, format: "" },
        { kind: "AddSimpleColumn", field: "employeename", header: "Biller", width: 120, format: "" },
        { kind: "AddFormatedColumn", field: "billcount", header: "Bills", width: 80, format: "N0", total: true }
      );
    } else if (effMode === "4" || effMode === "6" || effMode === "11" || effMode === "13") {
      if (!scope.isb2b) {
        cols.push(
          { kind: "AddSimpleColumn", field: "location", header: "Location", width: 120, format: "" },
          { kind: "AddSimpleColumn", field: "counter", header: "Counter", width: 80, format: "" },
          { kind: "AddSimpleColumn", field: "employeename", header: "Biller", width: 120, format: "" }
        );
        if (effMode === "11") {
          cols.push(
            { kind: "AddSimpleColumn", field: "approvedby", header: "Approved by", width: 100, format: "" },
            { kind: "AddSimpleColumn", field: "modifiedemployeename", header: "Cashier Alt.", width: 100, format: "" }
          );
        }
      }
      if (scope.isb2b || effMode === "4") {
        cols.push(
          { kind: "AddSimpleColumn", field: "modifiedemployeename", header: "Modified By.", width: 100, format: "" },
          { kind: "AddSimpleColumn", field: "salerefname", header: "Sales Rep. By", width: 100, format: "" }
        );
      }
      cols.push(
        { kind: "AddSimpleColumn", field: "customer", header: "Customer Name", width: 120, format: "" },
        { kind: "AddSimpleColumn", field: "productname", header: "GST NO", width: 115, format: "" },
        { kind: "AddSimpleColumn", field: "mobileno", header: "Mobile", width: 100, format: "" },
        { kind: "AddSimpleColumn", field: "sizename", header: "Customer City", width: 95, format: "" },
        { kind: "AddSimpleColumn", field: "placeofsupply", header: "Place Of Supply", width: 115, format: "" },
        { kind: "AddSimpleColumn", field: "billno", header: "Bill No", width: 115, format: "" },
        { kind: "AddFormatedColumn", field: "billdate", header: "Bill Date", width: 125, format: "dd-MM-yyyy hh:mm a" }
      );
      if (scope.isb2b) {
        cols.push(
          { kind: "AddFormatedColumn", field: "journalqty", header: "CGST", width: 80, format: "N2", total: true },
          { kind: "AddFormatedColumn", field: "balanceqty", header: "SGST", width: 80, format: "N2", total: true },
          { kind: "AddFormatedColumn", field: "billedqty", header: "IGST", width: 80, format: "N2", total: true }
        );
      } else {
        cols.push(
          { kind: "AddReferenceColumn", field: "billtype", header: "Bill Type", width: 90, format: "", ref: "BillType" },
          { kind: "AddSimpleColumn", field: "remarks", header: "Bill Remarks", width: 100, format: "" }
        );
      }
    } else if (effMode === "5") {
      cols.push(
        { kind: "AddSimpleColumn", field: "counter", header: "Counter", width: 110, format: "" },
        { kind: "AddSimpleColumn", field: "employeename", header: "Biller", width: 130, format: "" },
        { kind: "AddSimpleColumn", field: "billno", header: "Bill No", width: 115, format: "" },
        { kind: "AddFormatedColumn", field: "billdate", header: "Bill Date", width: 125, format: "dd-MM-yyyy hh:mm a" },
        { kind: "AddReferenceColumn", field: "billtype", header: "Bill Type", width: 100, format: "", ref: "BillType" },
        { kind: "AddSimpleColumn", field: "barcode", header: "Barcode", width: 100, format: "" },
        { kind: "AddSimpleColumn", field: "serialno", header: "UAN No", width: 110, format: "" },
        { kind: "AddFormatedColumn", field: "rate", header: "Rate", width: 90, format: "N2", total: true },
        { kind: "AddSimpleColumn", field: "suppliername", header: "Supplier", width: 120, format: "" },
        { kind: "AddSimpleColumn", field: "itemname", header: "Product", width: 120, format: "" }
      );
    }
    cols.push({ kind: "AddFormatedColumn", field: "saleqty", header: "Sale Qty", width: 80, format: "N2", total: true });
    if (effMode === "4") cols.push({ kind: "AddFormatedColumn", field: "total", header: "Gross Value", width: 90, format: "N2", total: true });
    cols.push(
      { kind: "AddFormatedColumn", field: "discount", header: "Discount", width: 85, format: "N2", total: true },
      { kind: "AddFormatedColumn", field: "addlndiscount", header: "Addln. Discount", width: 95, format: "N2", total: true },
      { kind: "AddFormatedColumn", field: "taxable", header: "Taxable Amount", width: 95, format: "N2", total: true },
      { kind: "AddFormatedColumn", field: "saletax", header: "Sale Tax", width: 85, format: "N2", total: true },
      { kind: "AddFormatedColumn", field: "rounding", header: "Rounding", width: 80, format: "N2", total: true },
      { kind: "AddFormatedColumn", field: "amount", header: "Net Amount", width: 105, format: "N2", total: true }
    );
    return addSNo(cols);
  }

  if (path === "/salestax" || path === "/b2btax") {
    const dynamicTaxes = Array.isArray(scope.SalesTaxResult?.taxList) ? scope.SalesTaxResult.taxList : [];
    const cols: ReportColDef[] = [{ kind: "AddFormatedColumn", field: "billdate", header: "Bill Date", width: 120, format: "dd-MM-yyyy" }];
    if (sc.showdetail) {
      cols.push(
        { kind: "AddSimpleColumn", field: "billno", header: "Bill No", width: 100, format: "" },
        { kind: "AddSimpleColumn", field: "statecode", header: "ST.Code", width: 90, format: "" },
        { kind: "AddSimpleColumn", field: "isinterstate", header: "IGST", width: 70, format: "" }
      );
    }
    for (let i = 0; i < dynamicTaxes.length; i++) {
      cols.push({ kind: "AddFormatedColumn", field: `tax_col_${i}`, header: dynamicTaxes[i].title || `Tax ${i + 1}`, width: 100, format: "N2", total: true });
    }
    if (dynamicTaxes.length === 0) {
      cols.push(
        { kind: "AddFormatedColumn", field: "taxable", header: "Taxable", width: 100, format: "N2", total: true },
        { kind: "AddFormatedColumn", field: "cgst", header: "CGST", width: 90, format: "N2", total: true },
        { kind: "AddFormatedColumn", field: "sgst", header: "SGST", width: 90, format: "N2", total: true },
        { kind: "AddFormatedColumn", field: "igst", header: "IGST", width: 90, format: "N2", total: true }
      );
    }
    if (!sc.showdetail) cols.push({ kind: "AddFormatedColumn", field: "rounding", header: "Rounding", width: 80, format: "N2", total: true });
    cols.push({ kind: "AddFormatedColumn", field: "totalvalue", header: "Total", width: 110, format: "N2", total: true });
    return addSNo(cols);
  }

  if (path === "/salestaxsummary") {
    return addSNo([
      { kind: "AddReferenceColumn", field: "companyid", header: "Company", width: 150, format: "", ref: "Company" },
      { kind: "AddFormatedColumn", field: "taxpercentage", header: "TAX %", width: 90, format: "N2" },
      { kind: "AddFormatedColumn", field: "amount", header: "TAXABLE", width: 100, format: "N2", total: true },
      { kind: "AddFormatedColumn", field: "sgst", header: "SGST", width: 90, format: "N2", total: true },
      { kind: "AddFormatedColumn", field: "cgst", header: "CGST", width: 90, format: "N2", total: true },
      { kind: "AddFormatedColumn", field: "igst", header: "IGST", width: 90, format: "N2", total: true },
      { kind: "AddFormatedColumn", field: "taxamount", header: "TAX", width: 90, format: "N2", total: true },
      { kind: "AddFormatedColumn", field: "total", header: "TOTAL", width: 100, format: "N2", total: true },
      { kind: "AddFormatedColumn", field: "ramount", header: "RET.TAXABLE", width: 100, format: "N2", total: true },
      { kind: "AddFormatedColumn", field: "rtaxamount", header: "RET.TAX", width: 90, format: "N2", total: true },
      { kind: "AddFormatedColumn", field: "rtotal", header: "RET.TOTAL", width: 100, format: "N2", total: true },
    ]);
  }

  if (path === "/giftissuereport") {
    if (mode === "3") {
      return addSNo([
        { kind: "AddFormatedColumn", field: "receivedon", header: "Voucher On", width: 90, format: "dd-MM-yyyy" },
        { kind: "AddSimpleColumn", field: "categoryname", header: "CATEGORY", width: 110, format: "" },
        { kind: "AddFormatedColumn", field: "voucherqty", header: "Voucher Qty", width: 90, format: "N2", total: true },
        { kind: "AddFormatedColumn", field: "issueqty", header: "Gift Qty", width: 90, format: "N2", total: true },
      ]);
    }
    if (mode === "4") {
      return addSNo([
        { kind: "AddFormatedColumn", field: "receivedon", header: "Voucher On", width: 90, format: "dd-MM-yyyy" },
        { kind: "AddSimpleColumn", field: "categoryname", header: "CATEGORY", width: 110, format: "" },
        { kind: "AddSimpleColumn", field: "barcode", header: "BARCODE", width: 100, format: "" },
        { kind: "AddSimpleColumn", field: "giftproduct", header: "GIFT", width: 110, format: "" },
        { kind: "AddFormatedColumn", field: "voucherqty", header: "Issued Qty", width: 90, format: "N2", total: true },
      ]);
    }
    return addSNo([
      { kind: "AddFormatedColumn", field: "receivedon", header: "Voucher On", width: 90, format: "dd-MM-yyyy" },
      { kind: "AddSimpleColumn", field: "voucherno", header: "VOUCHER NO", width: 95, format: "" },
      { kind: "AddSimpleColumn", field: "voucheredby", header: "V. EMP", width: 90, format: "" },
      { kind: "AddFormatedColumn", field: "settlementon", header: "SET. Date", width: 90, format: "dd-MM-yyyy" },
      { kind: "AddSimpleColumn", field: "settlementcode", header: "SET. CODE", width: 95, format: "" },
      { kind: "AddSimpleColumn", field: "billno", header: "BILL NO", width: 90, format: "" },
      { kind: "AddSimpleColumn", field: "counter", header: "COUNTER", width: 100, format: "" },
      { kind: "AddSimpleColumn", field: "categoryname", header: "CATEGORY", width: 100, format: "" },
      { kind: "AddSimpleColumn", field: "barcode", header: "BARCODE", width: 100, format: "" },
      { kind: "AddSimpleColumn", field: "giftproduct", header: "GIFT", width: 100, format: "" },
      { kind: "AddFormatedColumn", field: "billamount", header: "Bill Value", width: 90, format: "N2" },
      { kind: "AddFormatedColumn", field: "giftvalue", header: "Gift Value", width: 90, format: "N2" },
      { kind: "AddFormatedColumn", field: "giftqty", header: "Gift Qty", width: 80, format: "N2" },
      { kind: "AddSimpleColumn", field: "issuedby", header: "I. EMP", width: 85, format: "" },
    ]);
  }

  if (path === "/salesanalysis") {
    const cols: ReportColDef[] = [];
    if (sc.supplier) cols.push({ kind: "AddReferenceColumn", field: "supplierid", header: "Supplier", width: 140, format: "", ref: "Supplier" });
    if (sc.sourcesupplier) cols.push({ kind: "AddReferenceColumn", field: "sourcesupplierid", header: "Source Supplier", width: 140, format: "", ref: "Supplier" });
    if (sc.issuppliercity) cols.push({ kind: "AddReferenceColumn", field: "suppliercityid", header: "Supplier City", width: 130, format: "", ref: "City" });
    if (sc.section) cols.push({ kind: "AddReferenceColumn", field: "sectionid", header: "Section", width: 120, format: "", ref: "Section" });
    if (sc.agent) cols.push({ kind: "AddReferenceColumn", field: "agentid", header: "Agent", width: 130, format: "", ref: "Agent" });
    if (sc.isbarcode) cols.push({ kind: "AddSimpleColumn", field: "barcode", header: "Barcode", width: 100, format: "" });
    if (sc.isgln) cols.push({ kind: "AddSimpleColumn", field: "glncode", header: "GLN Code", width: 100, format: "" });
    if (sc.product !== false) cols.push({ kind: "AddSimpleColumn", field: "productname", header: "Product Name", width: 150, format: "" });
    if (sc.brand) cols.push({ kind: "AddSimpleColumn", field: "brandname", header: "Brand", width: 100, format: "" });
    if (sc.material) cols.push({ kind: "AddSimpleColumn", field: "materialname", header: "Material", width: 100, format: "" });
    if (sc.pattern) cols.push({ kind: "AddSimpleColumn", field: "patternname", header: "Pattern", width: 100, format: "" });
    if (sc.style) cols.push({ kind: "AddSimpleColumn", field: "stylename", header: "Style", width: 130, format: "" });
    if (sc.size) cols.push({ kind: "AddSimpleColumn", field: "sizename", header: "Size", width: 90, format: "" });
    if (sc.design) cols.push({ kind: "AddSimpleColumn", field: "designid", header: "Design", width: 100, format: "" });
    cols.push(
      { kind: "AddFormatedColumn", field: "qty", header: "Qty", width: 80, format: "N2", total: true },
      { kind: "AddFormatedColumn", field: "taxvalue", header: "Tax", width: 80, format: "N2", total: true },
      { kind: "AddFormatedColumn", field: "discount", header: "Discount", width: 90, format: "N2", total: true },
      { kind: "AddFormatedColumn", field: "addlndiscount", header: "Addin.Discount", width: 100, format: "N2", total: true },
      { kind: "AddFormatedColumn", field: "schemediscount", header: "Sch.Discount", width: 100, format: "N2", total: true },
      { kind: "AddFormatedColumn", field: "grosssalevalue", header: "Sale Value", width: 100, format: "N2", total: true },
      { kind: "AddFormatedColumn", field: "netsalevalue", header: "Taxable SP", width: 100, format: "N2", total: true },
      { kind: "AddFormatedColumn", field: "taxvalue", header: "Tax SP", width: 90, format: "N2", total: true },
      { kind: "AddFormatedColumn", field: "price", header: "Act. Total SP", width: 100, format: "N2", total: true },
      { kind: "AddFormatedColumn", field: "stockvalue", header: "Taxable CP", width: 100, format: "N2", total: true },
      { kind: "AddFormatedColumn", field: "ibuyingprice", header: "Tax CP", width: 90, format: "N2", total: true },
      { kind: "AddFormatedColumn", field: "istockvalue", header: "Total CP", width: 100, format: "N2", total: true },
      { kind: "AddFormatedColumn", field: "marginpercentage", header: "Markup", width: 70, format: "N2" },
      { kind: "AddFormatedColumn", field: "markdown", header: "Markdown", width: 75, format: "N2" }
    );
    return addSNo(cols);
  }

  if (path === "/salessplit" || path === "/b2bsalessplit") {
    if (activeCfg === "SearchSalesTaxHSNSummaryConfig") return addSNo(STATIC_REPORT_GRIDS.SearchSalesTaxHSNSummaryConfig || []);
    return addSNo(STATIC_REPORT_GRIDS.SalesTaxDetailConfig || []);
  }

  if (path === "/customerbday" || path === "/customeranniversary") {
    const base = STATIC_REPORT_GRIDS.BirthDayConfig || [];
    return addSNo(
      base.map((c) =>
        c.field === "name" ? { ...c, header: sc.forkids ? "Kids Name" : "Customer Name" } : c
      )
    );
  }

  if (path === "/saleshsn" || path === "/b2bsaleshsn") {
    const base = STATIC_REPORT_GRIDS.SalesHSNSummaryConfig || [];
    return addSNo(sc.showdetail ? base.filter((c) => c.field !== "productname") : base);
  }

  const base = STATIC_REPORT_GRIDS[activeCfg];
  if (base && base.length > 0) {
    // Prefix S.No for reports using EnableSerial unless EmployeeConfig / AdvanceSummary / BillNo / TaxValidation
    const noSerial = new Set(["EmployeeConfig", "AdvanceSummaryConfig", "SalesBillNoConfig", "SalesBillTaxValidation", "ReportTargetMargin"]);
    return noSerial.has(activeCfg) ? base : addSNo(base);
  }
  return [];
}

export function resolveReportGridRows(
  pathname: string,
  gridId: string,
  scope: Record<string, any>
): any[] {
  const path = pathname.toLowerCase();
  const lowerId = gridId.toLowerCase();
  if (path === "/addon_targetwithmargin" && lowerId === "gridproducts") {
    return Array.isArray(scope.margintargetdata) ? scope.margintargetdata : [];
  }
  if (path === "/salesreport" || path === "/b2bsales" || path === "/unsettled" || path === "/salessnapshot" || path === "/emistatement" || path === "/ecstatement" || path === "/billitemdetails") {
    if (String(scope.SearchCondition?.mode) === "66" && Array.isArray(scope.DaySummary?.Items)) {
      return scope.DaySummary.Items;
    }
    return Array.isArray(scope.SalesResult) ? scope.SalesResult : [];
  }
  if (path === "/salesmanrep") return Array.isArray(scope.SalesmanResult) ? scope.SalesmanResult : [];
  if (path === "/salesmandetrep") return Array.isArray(scope.SalesmanDetailResult) ? scope.SalesmanDetailResult : [];
  if (path === "/salesmargin") return Array.isArray(scope.SalesMarginResult) ? scope.SalesMarginResult : [];
  if (path === "/saleregister") return Array.isArray(scope.InvoicewiseSalesResult) ? scope.InvoicewiseSalesResult : [];
  if (path === "/barcoderep") return Array.isArray(scope.SalesBarcodeResult) ? scope.SalesBarcodeResult : [];
  if (path === "/cancelledbill") return Array.isArray(scope.CancelledBillResult) ? scope.CancelledBillResult : [];
  if (path === "/daysalesreport") return Array.isArray(scope.SearchResult) ? scope.SearchResult : [];
  if (path === "/bulkbill") return Array.isArray(scope.BulkBillResult) ? scope.BulkBillResult : [];
  if (path === "/estimatebillreport") return Array.isArray(scope.EstimateBillResult) ? scope.EstimateBillResult : [];
  if (path === "/deliveryreport" || path === "/alterationreport") return Array.isArray(scope.DeliveryResult) ? scope.DeliveryResult : [];
  if (path === "/schemedetails") return Array.isArray(scope.SchemeDetailList) ? scope.SchemeDetailList : [];
  if (path === "/settlement" || path === "/swipingmach") return Array.isArray(scope.SettlementResult) ? scope.SettlementResult : [];
  if (path === "/cashierwisesettlement" || path === "/settlementdetail") return Array.isArray(scope.SettlementDetailResult) ? scope.SettlementDetailResult : [];
  if (path === "/settlementsummary") return Array.isArray(scope.SettlementSummaryResult) ? scope.SettlementSummaryResult : [];
  if (path === "/creditsalesummary") return Array.isArray(scope.CreditSaleCollectionResult) ? scope.CreditSaleCollectionResult : [];
  if (path === "/advancesummary") return Array.isArray(scope.AdvanceCollectionResult) ? scope.AdvanceCollectionResult : [];
  if (path === "/settlementreconcilation") return Array.isArray(scope.SettlementReconcilationResult) ? scope.SettlementReconcilationResult : [];
  if (path === "/settlementdaysummary") return Array.isArray(scope.SettlementDaySummaryResult) ? scope.SettlementDaySummaryResult : [];
  if (path === "/openingclosingrep") return Array.isArray(scope.OpeningClosing) ? scope.OpeningClosing : [];
  if (path === "/salestaxsummary" || path === "/salessplit" || path === "/b2bsalessplit") return Array.isArray(scope.SalesTaxSummaryResult) ? scope.SalesTaxSummaryResult : [];
  if (path === "/salestax" || path === "/b2btax") return Array.isArray(scope.SalesTaxResult?.taxbreakup) ? scope.SalesTaxResult.taxbreakup : Array.isArray(scope.SalesTaxResult) ? scope.SalesTaxResult : [];
  if (path === "/saleshsn" || path === "/b2bsaleshsn") return Array.isArray(scope.SalesHSNResult) ? scope.SalesHSNResult : [];
  if (path === "/customerpaymentrep") return Array.isArray(scope.CustomerPaymentResult) ? scope.CustomerPaymentResult : [];
  if (path === "/creditnotereport") return Array.isArray(scope.CustomerCreditNoteResult) ? scope.CustomerCreditNoteResult : [];
  if (path === "/settlementcouponissuereport" || path === "/couponissuereport") return Array.isArray(scope.CouponIssueResult) ? scope.CouponIssueResult : [];
  if (path === "/voucherreport") return Array.isArray(scope.ConsumptionResult) ? scope.ConsumptionResult : [];
  if (path === "/rewardreport") return Array.isArray(scope.RewardConsumptionResult) ? scope.RewardConsumptionResult : [];
  if (path === "/customeractivity") return Array.isArray(scope.CustomerList) ? scope.CustomerList : [];
  if (path === "/feedbackreport") return Array.isArray(scope.FeedbackList) ? scope.FeedbackList : [];
  if (path === "/inactivecustomer") return Array.isArray(scope.FrequentCustomerList) ? scope.FrequentCustomerList : [];
  if (path === "/schedulelog") return Array.isArray(scope.SMSLogList) ? scope.SMSLogList : [];
  if (path === "/salesanalysis") return Array.isArray(scope.SalesAnalysisResult) ? scope.SalesAnalysisResult : [];
  if (path === "/salevsset") return Array.isArray(scope.SaleVsSettlementResult) ? scope.SaleVsSettlementResult : [];
  if (path === "/salevsstock" || path === "/stockpurchasesale") return Array.isArray(scope.SearchSaleVsStockResult) ? scope.SearchSaleVsStockResult : [];
  if (path === "/retailstock" || path === "/retailshelfstock" || path === "/retailstockage" || path === "/saleagewise") return Array.isArray(scope.StockResult) ? scope.StockResult : [];
  if (path === "/missingstockrep") return Array.isArray(scope.MissingStockResult) ? scope.MissingStockResult : [];
  if (path === "/stockmarkerrep") return Array.isArray(scope.StockMarkerList) ? scope.StockMarkerList : [];
  if (path === "/pcrep") return Array.isArray(scope.PriceChangerList) ? scope.PriceChangerList : [];
  if (path === "/stockauditrep" || path === "/splitbarcodereport") return Array.isArray(scope.StockAuditList) ? scope.StockAuditList : [];
  if (path === "/additionaldisc" || path === "/additionalcashdisc") {
    return scope.SearchCondition?.billerwise ? (scope.BillwiseDiscountList || []) : (scope.SettlementwiseDiscountList || []);
  }
  if (path === "/incsection" || path === "/incemployee") return Array.isArray(scope.Incentives) ? scope.Incentives : [];
  return Array.isArray(scope.SearchResult) ? scope.SearchResult : [];
}
