import type { GridColDef } from "./InfyGridView";

const round2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;

export function createCustomerPaymentInit(todayIso: string) {
  return {
    ShowInvoice: true,
    ShowPayment: false,
    ShowSearch: false,
    ShowPendingBills: true,
    PendingGridActive: false,
    FinanceEnabled: false,
    LastPaymentID: 0,
    LastPaymentNo: "",
    SaveRequest: false,
    BillBased: false,
    LocationName: "Main Showroom - Madurai",
    CounterName: "Counter-01",
    TotalPending: 0,
    AddedAmount: 0,
    TaxAmount: 0,
    TDSAmount: 0,
    DiscountedAmount: 0,
    RoundingAmount: 0,
    LoadPendinginvoice: [] as any[],
    SearchResult: [] as any[],
    List: [] as any[],
    PopupList: [] as any[],
    Customer: null as any,
    PaymentModes: [
      { id: 0, name: "Card" },
      { id: 2, name: "Cash" },
      { id: 3, name: "UPI" },
      { id: 4, name: "Cheque/DD" },
      { id: 5, name: "NEFT" },
      { id: 9, name: "Discount" },
    ],
    CollectedAt: [
      { id: 0, name: "Accounts Department" },
      { id: 1, name: "Settlement Counter" },
      { id: 2, name: "Collection Agent" },
    ],
    CustomerPayment: {
      id: 0,
      customerid: 0,
      customername: "",
      companyid: 0,
      locationid: 0,
      counterid: 1,
      collectedat: "",
      receivedby: "",
      paidon: todayIso,
      amount: 0,
      receiptno: "",
      billpaid: 0,
      billdiscount: 0,
      hastds: false,
      tdsexclusive: false,
      tdspercentage: 0,
      tdsamount: 0,
      rounding: 0,
      paymentinfo: {
        paymentmode: null as any,
        bankid: "",
        paidamount: "",
        upiproviderid: "",
        card_machineid: "",
        chequedate: todayIso,
        referencedetail: "",
        remarks: "",
      },
      Customerinvoice: [] as any[],
    },
    SearchPaymentCondition: {
      customerid: "",
      customername: "",
      companyid: "",
      locationid: "",
      fromdate: "",
      todate: "",
      BillNo: "",
      showpending: true,
    },
    SearchCondition: {
      customerid: 0,
      customername: "",
      receiptno: "",
      fromdate: "",
      todate: "",
      showbills: false,
      showSearchResult: true,
    },
  };
}

export function computeCustomerCollectionTotals(
  rows: any[],
  hastds: boolean,
  tdsexclusive: boolean,
  tdspercentage: any,
  tdsAmountManual?: number
) {
  let TotalPending = 0;
  let AddedAmount = 0;
  let TaxAmount = 0;
  let DiscountedAmount = 0;

  for (const r of rows) {
    const rec = Number(r.receivable || 0);
    const paid = Number(r.paid || 0);
    const disc = Number(r.discount || 0);
    TotalPending += rec - paid - disc;
    TaxAmount += Number(r.tax || 0);
    const sAmt = Math.max(0, Number(r.settlementamount || 0) || 0);
    const dAmt = Math.max(0, Number(r.discountamount || 0) || 0);
    AddedAmount += sAmt;
    DiscountedAmount += dAmt;
  }

  TotalPending = round2(TotalPending);
  AddedAmount = round2(AddedAmount);
  TaxAmount = round2(TaxAmount);
  DiscountedAmount = round2(DiscountedAmount);

  let TDSAmount = 0;
  if (tdsAmountManual !== undefined) {
    TDSAmount = round2(tdsAmountManual);
  } else if (hastds) {
    const pct = parseFloat(tdspercentage) || 0;
    if (pct !== 0) {
      TDSAmount = tdsexclusive
        ? Math.round(((AddedAmount - TaxAmount) * pct) / 100)
        : Math.round(((AddedAmount - DiscountedAmount) * pct) / 100);
    }
  }
  const RoundingAmount = round2(AddedAmount - TDSAmount - Math.round(AddedAmount - TDSAmount));

  return {
    TotalPending,
    AddedAmount,
    TaxAmount,
    DiscountedAmount,
    TDSAmount,
    RoundingAmount,
  };
}

export function resolveCustomerPaymentGridCols(lowerId: string): GridColDef[] {
  if (lowerId === "pendingcontainer") {
    return [
      { kind: "AddSimpleColumn", field: "sno", header: "S.No", width: 38, format: "" },
      { kind: "AddSimpleColumn", field: "billno", header: "Bill No", width: 92, format: "" },
      { kind: "AddFormatedColumn", field: "billdate", header: "Bill Date", width: 82, format: "dd-MM-yyyy" },
      { kind: "AddFormatedColumn", field: "receivable", header: "Billed", width: 82, format: "N2" },
      { kind: "AddFormatedColumn", field: "paid", header: "Paid", width: 76, format: "N2" },
      { kind: "AddFormatedColumn", field: "discount", header: "Discnt", width: 72, format: "N2" },
      { kind: "AddCustomColumn", field: "fullvalue", header: "__CHECKBOX__", width: 38, format: "" },
      { kind: "AddFormatedColumn", field: "balance", header: "Balance", width: 84, format: "N2", total: true },
      { kind: "Column", field: "settlementamount", header: "Amount", width: 80, format: "" },
      { kind: "Column", field: "discountamount", header: "Discount", width: 76, format: "" },
      { kind: "AddFormatedColumn", field: "newbalance", header: "New Balance", width: 92, format: "N2", total: true },
    ];
  }

  return [
    { kind: "AddSimpleColumn", field: "sno", header: "S.No", width: 38, format: "" },
    { kind: "AddReferenceColumn", field: "companyid", header: "COMPANY NAME", width: 120, format: "", ref: "BuyingCompany" },
    { kind: "AddSimpleColumn", field: "customername", header: "CUSTOMER", width: 170, format: "" },
    { kind: "AddSimpleColumn", field: "receiptno", header: "RECEIPT NO", width: 100, format: "" },
    { kind: "AddFormatedColumn", field: "paidon", header: "RECEIPT DATE", width: 90, format: "dd-MM-yyyy" },
    { kind: "AddSimpleColumn", field: "paymentmode", header: "PAYMENT MODE", width: 96, format: "" },
    { kind: "AddFormatedColumn", field: "amount", header: "AMOUNT", width: 88, format: "N2", total: true },
    { kind: "AddFormatedColumn", field: "tdsamount", header: "TDS", width: 70, format: "N2", total: true },
    { kind: "AddFormatedColumn", field: "discount", header: "DISCOUNT", width: 80, format: "N2", total: true },
    { kind: "AddSimpleColumn", field: "billnos", header: "BILL NO", width: 120, format: "" },
    { kind: "AddSimpleColumn", field: "receivedbyname", header: "RECEIVED BY", width: 100, format: "" },
    { kind: "AddSimpleColumn", field: "remarks", header: "REMARKS", width: 120, format: "" },
    { kind: "AddButtonColumn", field: "action", header: "ACTION", width: 100, format: "" },
  ];
}

export function resolveCustomerPaymentGridRows(lowerId: string, scope: Record<string, any>): any[] {
  if (lowerId === "pendingcontainer") {
    return (Array.isArray(scope.LoadPendinginvoice) ? scope.LoadPendinginvoice : []).map((r: any) => {
      const bal = round2(Number(r.receivable || 0) - Number(r.paid || 0) - Number(r.discount || 0));
      const settle = Number(r.settlementamount || 0) || 0;
      const disc = Number(r.discountamount || 0) || 0;
      return {
        ...r,
        balance: bal,
        newbalance: round2(bal - settle - disc),
      };
    });
  }
  return Array.isArray(scope.SearchResult) ? scope.SearchResult : [];
}
