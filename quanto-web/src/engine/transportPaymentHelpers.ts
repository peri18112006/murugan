import type { GridColDef } from "./InfyGridView";

const round2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;

export function createTransportPaymentInit(todayIso: string) {
  return {
    ShowSearch: false,
    ShowNew: true,
    ShowPendingBills: false,
    ShowEntryLocation: false,
    AddedAmount: 0,
    LoadingCharges: 0,
    OtherCharges: 0,
    DiscountAmount: 0,
    TDSAmount: 0,
    TotalInvoiceAmount: 0,
    TotalChequeAmount: 0,
    TotalDiscountAmount: 0,
    BalanceAmount: 0,
    AdjustedAmount: 0,
    LoadPendinginvoice: [] as any[],
    SearchResult: [] as any[],
    List: [] as any[],
    SourceModes: [
      { id: 0, name: "Transport" },
      { id: 1, name: "Courier" },
    ],
    PaymentModes: [
      { id: 0, name: "NEFT/RTGS" },
      { id: 1, name: "Cheque/DD" },
      { id: 2, name: "Cash" },
      { id: 3, name: "Multiple Cheque/DD" },
      { id: 4, name: "PDC" },
    ],
    TransportPayment: {
      id: 0,
      sourcemode: "",
      companyid: "",
      locationid: "",
      transportid: "",
      fromdate: "",
      todate: "",
      paymentdate: todayIso,
      paymentmode: "",
      bankid: "",
      chequedate: "",
      referencedetail: "",
      paidamount: 0,
      chequeamount: "",
      remarks: "",
      adjustableamount: "",
      hastds: false,
      tdspercentage: 0,
      tdsamount: 0,
      supplierid: 0,
      suppliercompanyid: 0,
      Transportpaymentinvoice: [] as any[],
      bankcheques: [] as any[],
    },
    SearchCondition: {
      sourcemode: "",
      transportid: "",
      fromdate: "",
      todate: "",
      receiptno: "",
      supplierid: 0,
      lrinvoiceno: "",
      showSearchResult: true,
    },
  };
}

export function computeTransportPendingTotals(rows: any[], tdsPct = 0) {
  let AddedAmount = 0;
  let LoadingCharges = 0;
  let OtherCharges = 0;
  let DiscountAmount = 0;
  let BalanceAmount = 0;

  for (const r of rows) {
    const tot = Number(r.totalamount || 0);
    const paid = Number(r.paidamount || 0);
    const maxPayable = Math.max(0, round2(tot - paid));
    BalanceAmount += Number(r.frightcharge || 0) - paid;
    const disc = Math.max(0, Number(r.discountamount || 0) || 0);
    DiscountAmount += disc;
    const rawSettle = Number(r.settlementamount || 0) || 0;
    const settle = Math.min(Math.max(0, rawSettle), maxPayable);
    if (settle > 0) {
      AddedAmount += settle;
      LoadingCharges += Number(r.loadingcharge || 0);
      OtherCharges += Number(r.othercharges || 0);
    }
  }

  AddedAmount = round2(AddedAmount);
  LoadingCharges = round2(LoadingCharges);
  OtherCharges = round2(OtherCharges);
  DiscountAmount = round2(DiscountAmount);
  BalanceAmount = round2(BalanceAmount);
  const tdsVal = Number(tdsPct || 0) !== 0 ? Math.round(((AddedAmount - DiscountAmount) * Number(tdsPct)) / 100) : 0;

  return {
    AddedAmount,
    LoadingCharges,
    OtherCharges,
    DiscountAmount,
    BalanceAmount,
    TDSAmount: tdsVal,
    adjustableamount: AddedAmount > 0 ? AddedAmount : "",
  };
}

export function resolveTransportPaymentGridCols(lowerId: string, scope: Record<string, any>): GridColDef[] {
  const tp = scope.TransportPayment || {};
  if (lowerId === "gridinvoicecontainer") {
    const showTransportCol = !tp.transportid || Number(tp.transportid) <= 0;
    const cols: GridColDef[] = [
      { kind: "AddSimpleColumn", field: "sno", header: "S.No", width: 34, format: "" },
      { kind: "AddCustomColumn", field: "fullvalue", header: "__CHECKBOX__", width: 28, format: "" },
      { kind: "Column", field: "settlementamount", header: "Amount", width: 58, format: "" },
      { kind: "Column", field: "discountamount", header: "Discount", width: 58, format: "" },
    ];
    if (showTransportCol) {
      cols.push({ kind: "AddSimpleColumn", field: "transportname", header: "Transport", width: 108, format: "" });
    }
    cols.push(
      { kind: "AddSimpleColumn", field: "supplier", header: "Supplier", width: 108, format: "" },
      { kind: "AddSimpleColumn", field: "lrno", header: "LR.No", width: 70, format: "" },
      { kind: "AddSimpleColumn", field: "lrentryno", header: "Entry No", width: 82, format: "" },
      { kind: "AddSimpleColumn", field: "invoiceno", header: "Invoice No", width: 82, format: "" },
      { kind: "AddSimpleColumn", field: "fromlocation", header: "From", width: 78, format: "" },
      { kind: "AddFormatedColumn", field: "loadingcharge", header: "Loading", width: 58, format: "N2", total: true },
      { kind: "AddFormatedColumn", field: "frightcharge", header: "Fright", width: 58, format: "N2", total: true },
      { kind: "AddFormatedColumn", field: "othercharges", header: "Other", width: 58, format: "N2", total: true },
      { kind: "AddFormatedColumn", field: "taxamount", header: "Tax Amount", width: 72, format: "N2", total: true },
      { kind: "AddFormatedColumn", field: "noofboxesreceived", header: "Boxs", width: 46, format: "N2", total: true },
      { kind: "AddFormatedColumn", field: "noofbundelsreceived", header: "Bundle", width: 52, format: "N2", total: true },
      { kind: "AddFormatedColumn", field: "chargedweight", header: "Weight", width: 68, format: "N2", total: true },
      { kind: "AddFormatedColumn", field: "lrdate", header: "LR Date", width: 74, format: "dd/MM/yyyy" },
      { kind: "AddFormatedColumn", field: "receivedon", header: "LR Rec Date", width: 76, format: "dd/MM/yyyy" },
      { kind: "AddSimpleColumn", field: "lrreceiptno", header: "LR Recpt No", width: 78, format: "" },
      { kind: "AddFormatedColumn", field: "paidamount", header: "Paid", width: 70, format: "N2", total: true }
    );
    return cols;
  }

  return [
    { kind: "AddSimpleColumn", field: "sno", header: "S.No", width: 40, format: "" },
    { kind: "AddReferenceColumn", field: "transportid", header: "Transport", width: 170, format: "", ref: "Transports" },
    { kind: "AddReferenceColumn", field: "sourcemode", header: "Transport Mode", width: 105, format: "", ref: "SourceModes" },
    { kind: "AddSimpleColumn", field: "receiptno", header: "Receipt No", width: 100, format: "" },
    { kind: "AddFormatedColumn", field: "paymentdate", header: "Payment Date", width: 95, format: "dd-MM-yyyy" },
    { kind: "AddReferenceColumn", field: "paymentmode", header: "Payment Mode", width: 115, format: "", ref: "PaymentModes" },
    { kind: "AddSimpleColumn", field: "referencedetail", header: "Ref.No", width: 100, format: "" },
    { kind: "AddSimpleColumn", field: "lrentrynos", header: "Entry No", width: 110, format: "" },
    { kind: "AddFormatedColumn", field: "paidamount", header: "Amount", width: 95, format: "N2", total: true },
    { kind: "AddButtonColumn", field: "action", header: "ACTION", width: 110, format: "" },
  ];
}

export function resolveTransportPaymentGridRows(lowerId: string, scope: Record<string, any>): any[] {
  if (lowerId === "gridinvoicecontainer") {
    return Array.isArray(scope.LoadPendinginvoice) ? scope.LoadPendinginvoice : [];
  }
  return Array.isArray(scope.SearchResult) ? scope.SearchResult : [];
}

export function resolveTransportPaymentFooterTotals(lowerId: string, rows: any[]): Record<string, string | number> | undefined {
  if (lowerId === "gridinvoicecontainer") {
    const sum = (f: string) => round2(rows.reduce((s, r) => s + Number(r[f] || 0), 0));
    return {
      loadingcharge: sum("loadingcharge"),
      frightcharge: sum("frightcharge"),
      othercharges: sum("othercharges"),
      taxamount: sum("taxamount"),
      noofboxesreceived: sum("noofboxesreceived"),
      noofbundelsreceived: sum("noofbundelsreceived"),
      chargedweight: sum("chargedweight"),
      paidamount: sum("paidamount"),
    };
  }
  return undefined;
}
