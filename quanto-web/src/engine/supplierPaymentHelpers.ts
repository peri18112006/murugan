import type { GridColDef } from "./InfyGridView";

const round2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;

export function createSupplierPaymentInit(todayIso: string) {
  return {
    HideSupplier: true,
    ShowEntryLocation: false,
    ShowDays: false,
    ShowCreteria: true,
    ShowPendingBills: false,
    ShowSearch: false,
    PlanningLoaded: false,
    PaymentApprovalByDues: false,
    PaymentSelectedCount: 0,
    SelectedCount: 0,
    selectedcount: 0,
    AddedAmount: 0,
    AddedTaxAmount: 0,
    AdjustedAmount: 0,
    TotalInvoiceAmount: 0,
    TotalTax: 0,
    TDSAmount: 0,
    TotalChequeAmount: 0,
    TotalDiscountAmount: 0,
    TotalAmount: 0,
    BalanceAmount: 0,
    LoadPendinginvoice: [] as any[],
    SummaryRows: [] as any[],
    PlannedList: [] as any[],
    SearchResult: [] as any[],
    List: [] as any[],
    SummaryList: [
      { id: "SUPPLIER", name: "Supplier" },
      { id: "JOBWORKER", name: "Job Worker" },
      { id: "AGE", name: "Age" },
      { id: "CITY", name: "City" },
      { id: "SECTION", name: "Section" },
      { id: "AGENT", name: "Agent" },
      { id: "MSME", name: "MSME" },
    ],
    SearchModes: [
      { id: 0, name: "Supplier Payment" },
      { id: 1, name: "Supplier Payment Summary" },
      { id: 2, name: "Agent Commission" },
      { id: 3, name: "Agent Commission Summary" },
    ],
    DisplayMode: [
      { id: "NORMAL", name: "Normal" },
      { id: "DETAIL", name: "Detail" },
    ],
    DayModes: [
      { id: "DUE", name: "Due Date" },
      { id: "FULLDUE", name: "Inv/DN Due" },
      { id: "INVOICE", name: "Invoice Date" },
      { id: "ENTRY", name: "Entry Date" },
      { id: "AGE", name: "Agewise" },
    ],
    PaymentModes: [
      { id: 0, name: "NEFT/RTGS" },
      { id: 1, name: "Cheque/DD" },
      { id: 2, name: "Cash" },
      { id: 3, name: "Multiple Cheque/DD" },
      { id: 4, name: "PDC" },
      { id: 5, name: "Pending" },
      { id: 9, name: "Bill Return" },
    ],
    SupplierPayment: {
      id: 0,
      mode: "NORMAL",
      daymode: "",
      companyid: "",
      locationid: "",
      suppliercompanyid: "",
      supplierid: 0,
      agentid: "",
      cityid: "",
      sectionid: "",
      summarytype: "",
      duefromdate: "",
      duetodate: "",
      ageranges: "",
      paymentmode: 0,
      paymentdate: todayIso,
      bankid: "",
      chequedate: todayIso,
      referencedetail: "",
      remarks: "",
      paidamount: 0,
      adjustableamount: "",
      chequeamount: "",
      tdspercentage: 0,
      tdsamount: 0,
      hastds: false,
      tdsoninv: false,
      Supplierpaymentinvoice: [] as any[],
      bankcheques: [] as any[],
    },
    SearchCondition: {
      searchmode: 0,
      companyid: "",
      locationid: "",
      supplierid: "",
      agentid: "",
      referencedetail: "",
      receiptno: "",
      invno: "",
      fromdate: "",
      todate: "",
      invfromdate: "",
      invtodate: "",
      includecity: false,
      includebankinfo: false,
      cityid: "",
      showSearchResult: true,
    },
  };
}

export function computePendingTotals(rows: any[]) {
  let TotalAmount = 0;
  let BalanceAmount = 0;
  let AddedAmount = 0;
  let AddedTaxAmount = 0;
  let AdjustedAmount = 0;
  let SelectedCount = 0;

  for (const r of rows) {
    const bal = Number(r.balanceamount ?? Number(r.totalamount || 0) - Number(r.paidamount || 0)) || 0;
    const isPlus = Boolean(r.isinvoice || r.isjobwork || r.iscreditnote);
    if (isPlus) {
      BalanceAmount += bal;
      TotalAmount += bal;
    } else {
      TotalAmount -= bal;
    }

    const settle = parseFloat(r.settlementamount);
    const cleanSettle = isNaN(settle) || settle < 0 ? 0 : Math.min(settle, Math.abs(Number(r.totalamount || 0) - Number(r.paidamount || 0)));
    if (cleanSettle !== 0) {
      SelectedCount += 1;
      if (isPlus) {
        AddedAmount += cleanSettle;
        AddedTaxAmount += Number(r.taxamount || 0);
      } else {
        AdjustedAmount += cleanSettle;
        AddedTaxAmount -= Number(r.taxamount || 0);
      }
    }
  }

  return {
    TotalAmount: round2(TotalAmount),
    BalanceAmount: round2(BalanceAmount),
    AddedAmount: round2(AddedAmount),
    AddedTaxAmount: round2(AddedTaxAmount),
    AdjustedAmount: round2(AdjustedAmount),
    SelectedCount,
    adjustableamount: SelectedCount > 0 ? Math.round(AddedAmount - AdjustedAmount) : "",
  };
}

export function computePaymentFormTotals(invoices: any[], tdsPct = 0, tdsAmtOverride?: number) {
  let TotalInvoiceAmount = 0;
  let TotalDiscountAmount = 0;
  let TotalTax = 0;
  for (const r of invoices) {
    TotalInvoiceAmount += Number(r.paidamount || 0);
    TotalDiscountAmount += Number(r.discountamount || 0);
    TotalTax += Number(r.taxamount || 0);
  }
  TotalInvoiceAmount = round2(TotalInvoiceAmount);
  TotalDiscountAmount = round2(TotalDiscountAmount);
  TotalTax = round2(TotalTax);

  let TDSAmount = 0;
  if (tdsAmtOverride !== undefined) {
    TDSAmount = round2(tdsAmtOverride);
  } else if (Number(tdsPct || 0) !== 0) {
    const taxable = TotalInvoiceAmount - (TotalDiscountAmount + TotalTax);
    TDSAmount = Math.round((taxable * Number(tdsPct)) / 100);
  }
  return { TotalInvoiceAmount, TotalDiscountAmount, TotalTax, TDSAmount };
}

export function buildSupplierSummaryRows(rows: any[], summaryType: string): any[] {
  if (!summaryType) return [];
  const field =
    summaryType === "SUPPLIER" || summaryType === "JOBWORKER"
      ? "suppliercompanyid"
      : summaryType === "AGE"
        ? "days"
        : summaryType === "CITY"
          ? "cityid"
          : summaryType === "SECTION"
            ? "sectionid"
            : summaryType === "AGENT"
              ? "agentid"
              : "suppliercompanyid";

  const map = new Map<string, any>();
  for (const r of rows) {
    const keyVal = r[field] ?? 0;
    const key = String(keyVal);
    if (!map.has(key)) {
      map.set(key, {
        id: key,
        groupid: keyVal,
        groupfield: field,
        balanceamount: 0,
        plannedpayment: 0,
        childrens: [],
      });
    }
    const g = map.get(key)!;
    const bal = Number(r.balanceamount || 0);
    const plan = Number(r.plannedpayment || 0);
    g.balanceamount = round2(g.balanceamount + (r.isdebitnote ? -bal : bal));
    g.plannedpayment = round2(g.plannedpayment + (r.isdebitnote ? -plan : plan));
    g.childrens.push(r);
  }
  return [...map.values()];
}

export function resolveSupplierPaymentGridCols(lowerId: string, scope: Record<string, any>): GridColDef[] {
  const sp = scope.SupplierPayment || {};
  const hideSup = scope.HideSupplier !== false;
  const isDetail = sp.mode === "DETAIL";

  if (lowerId === "gridinvoicecontainer") {
    const rows: any[] = Array.isArray(scope.LoadPendinginvoice) ? scope.LoadPendinginvoice : [];
    const hasTds = rows.some((r) => Number(r.tdsamount || 0) > 0);
    const daysField = sp.ageranges && String(sp.ageranges).length > 3 ? "days" : "ndays";
    const cols: GridColDef[] = [
      { kind: "AddSimpleColumn", field: "sno", header: "S.No", width: 34, format: "" },
    ];
    if (!hideSup) {
      cols.push({ kind: "AddReferenceColumn", field: "supplierid", header: "Supplier Name", width: 130, format: "", ref: "Suppliers" });
    }
    cols.push(
      { kind: "AddSimpleColumn", field: "invoiceno", header: "Inv. No", width: 62, format: "" },
      { kind: "AddSimpleColumn", field: "invoicetype", header: "Invoice Type", width: 76, format: "" },
      { kind: "AddFormatedColumn", field: "invoicedate", header: "Inv. Date", width: 58, format: "dd/MM/yyyy" }
    );
    if (isDetail) {
      cols.push(
        { kind: "AddSimpleColumn", field: "lrentryno", header: "Entry No", width: 82, format: "" },
        { kind: "AddSimpleColumn", field: "slipno", header: "Slip No", width: 78, format: "" },
        { kind: "AddFormatedColumn", field: "entrydate", header: "Ent. Date", width: 64, format: "dd/MM/yyyy" },
        { kind: "AddFormatedColumn", field: "duedate", header: "Due Date", width: 64, format: "dd/MM/yyyy" }
      );
    }
    cols.push(
      { kind: "AddFormatedColumn", field: daysField, header: "Days", width: 36, format: "N0" },
      { kind: "AddFormatedColumn", field: "invoicediscount", header: "Discount", width: 56, format: "N2", total: true },
      { kind: "AddFormatedColumn", field: "invdiscountpercentage", header: "%", width: 32, format: "" },
      { kind: "AddFormatedColumn", field: "totalamount", header: "Total", width: 68, format: "N2", total: true }
    );
    if (hasTds) {
      cols.push({ kind: "AddFormatedColumn", field: "tdsamount", header: "TDS", width: 62, format: "N2", total: true });
    }
    cols.push(
      { kind: "AddFormatedColumn", field: "paidamount", header: "Paid", width: 60, format: "N2", total: true },
      { kind: "AddFormatedColumn", field: "balanceamount", header: "Balance", width: 68, format: "N2", total: true }
    );
    if (hideSup) {
      cols.push({ kind: "AddFormatedColumn", field: "soldpercent", header: "Sold %", width: 46, format: "N2" });
    }
    cols.push({ kind: "AddCustomColumn", field: "fullvalue", header: "__CHECKBOX__", width: 32, format: "" });
    if (hideSup) {
      cols.push({ kind: "AddCustomColumn", field: "warning", header: "__WARNING__", width: 30, format: "" });
    }
    cols.push({ kind: "Column", field: "settlementamount", header: "Amount", width: 64, format: "" });
    return cols;
  }

  if (lowerId === "gridsummarycontainer") {
    const st = sp.summarytype || "SUPPLIER";
    const label = st === "AGE" ? "Days" : st === "CITY" ? "City" : st === "SECTION" ? "Section" : st === "AGENT" ? "Agent" : "Supplier";
    const refKey = st === "CITY" ? "City" : st === "SECTION" ? "Section" : st === "AGENT" ? "Agents" : st === "AGE" ? undefined : "SupplierCompanyList";
    return [
      { kind: "AddSimpleColumn", field: "sno", header: "S.No", width: 38, format: "" },
      refKey
        ? { kind: "AddReferenceColumn", field: "groupid", header: label, width: 140, format: "", ref: refKey }
        : { kind: "AddSimpleColumn", field: "groupid", header: label, width: 100, format: "" },
      { kind: "AddFormatedColumn", field: "balanceamount", header: "Balance", width: 84, format: "N2", total: true },
      { kind: "AddFormatedColumn", field: "plannedpayment", header: "Planned", width: 84, format: "N2", total: true },
    ];
  }

  if (lowerId === "gridplancontainer") {
    return [
      { kind: "AddSimpleColumn", field: "sno", header: "S.No", width: 38, format: "" },
      { kind: "AddReferenceColumn", field: "supplierid", header: "Supplier Name", width: 130, format: "", ref: "Suppliers" },
      { kind: "AddFormatedColumn", field: "balance", header: "Total", width: 68, format: "N2", total: true },
      { kind: "AddFormatedColumn", field: "amount", header: "Ready", width: 68, format: "N2", total: true },
      { kind: "AddFormatedColumn", field: "dn", header: "DN", width: 58, format: "N2", total: true },
      { kind: "AddButtonColumn", field: "action", header: "ACTION", width: 84, format: "" },
    ];
  }

  if (lowerId === "gridsupplierpaymentinvoices") {
    const cols: GridColDef[] = [{ kind: "AddSimpleColumn", field: "sno", header: "S.No", width: 42, format: "" }];
    if (!hideSup) {
      cols.push({ kind: "AddSimpleColumn", field: "supplier", header: "Supplier Name", width: 150, format: "" });
    }
    cols.push(
      { kind: "AddSimpleColumn", field: "invoiceno", header: "Inv. No", width: 96, format: "" },
      { kind: "AddSimpleColumn", field: "invoicetype", header: "Invoice Type", width: 84, format: "" },
      { kind: "AddFormatedColumn", field: "invoicedate", header: "Inv. Date", width: 88, format: "dd/MM/yyyy" },
      { kind: "Column", field: "discountamountpercent", header: "Discount %", width: 80, format: "" },
      { kind: "Column", field: "discountamount", header: "Discount", width: 80, format: "N2", total: true },
      { kind: "AddFormatedColumn", field: "paidamount", header: "Amount", width: 90, format: "N2", total: true }
    );
    return cols;
  }

  // Search grid (#gridContainer) per SearchCondition.searchmode
  const mode = Number(scope.SearchCondition?.searchmode || 0);
  if (mode === 1) {
    return [
      { kind: "AddSimpleColumn", field: "sno", header: "S.No", width: 42, format: "" },
      { kind: "AddReferenceColumn", field: "supplierid", header: "Supplier Name", width: 220, format: "", ref: "Suppliers" },
      { kind: "AddFormatedColumn", field: "paidamount", header: "Paid Amount", width: 120, format: "N2", total: true },
    ];
  }
  if (mode === 2) {
    return [
      { kind: "AddSimpleColumn", field: "sno", header: "S.No", width: 42, format: "" },
      { kind: "AddSimpleColumn", field: "agentname", header: "Agent", width: 160, format: "" },
      { kind: "AddSimpleColumn", field: "suppliername", header: "Supplier", width: 160, format: "" },
      { kind: "AddSimpleColumn", field: "receiptno", header: "Receipt No", width: 120, format: "" },
      { kind: "AddSimpleColumn", field: "invoiceno", header: "Invoice Nos", width: 140, format: "" },
      { kind: "AddFormatedColumn", field: "paymentdate", header: "Payment Date", width: 96, format: "dd/MM/yyyy" },
      { kind: "AddFormatedColumn", field: "paidamount", header: "Invoice Paid", width: 100, format: "N2", total: true },
      { kind: "AddFormatedColumn", field: "discountamount", header: "Invoice Discount", width: 90, format: "N2", total: true },
      { kind: "AddFormatedColumn", field: "agentcommissionvalue", header: "Commission", width: 90, format: "N2", total: true },
    ];
  }
  if (mode === 3) {
    return [
      { kind: "AddSimpleColumn", field: "sno", header: "S.No", width: 42, format: "" },
      { kind: "AddSimpleColumn", field: "agentname", header: "Agent", width: 200, format: "" },
      { kind: "AddSimpleColumn", field: "suppliername", header: "Supplier", width: 200, format: "" },
      { kind: "AddFormatedColumn", field: "agentcommissionvalue", header: "Commission", width: 100, format: "N2", total: true },
    ];
  }

  const cols: GridColDef[] = [
    { kind: "AddSimpleColumn", field: "sno", header: "S.No", width: 40, format: "" },
    { kind: "AddReferenceColumn", field: "supplierid", header: "Supplier Name", width: 170, format: "", ref: "Suppliers" },
    { kind: "AddFormatedColumn", field: "paymentdate", header: "Payment Date", width: 92, format: "dd/MM/yyyy" },
    { kind: "AddSimpleColumn", field: "receiptno", header: "Receipt No", width: 100, format: "" },
    { kind: "AddReferenceColumn", field: "paymentmode", header: "Payment Mode", width: 110, format: "", ref: "PaymentModes" },
    { kind: "AddSimpleColumn", field: "referencedetail", header: "Cheque/Ref Nos", width: 110, format: "" },
    { kind: "AddSimpleColumn", field: "invoicenos", header: "Invoice Nos", width: 120, format: "" },
    { kind: "AddFormatedColumn", field: "invoicetotal", header: "Amount", width: 90, format: "N2", total: true },
    { kind: "AddFormatedColumn", field: "debitnotetotal", header: "CN/DN Amount", width: 85, format: "N2", total: true },
    { kind: "AddFormatedColumn", field: "totaldiscount", header: "Discount", width: 76, format: "N2", total: true },
    { kind: "AddFormatedColumn", field: "tdsamount", header: "TDS", width: 70, format: "N2", total: true },
    { kind: "AddFormatedColumn", field: "paidamount", header: "Paid Amount", width: 95, format: "N2", total: true },
    { kind: "AddSimpleColumn", field: "createduser", header: "Created By", width: 80, format: "" },
    { kind: "AddSimpleColumn", field: "createdon", header: "Created On", width: 110, format: "" },
    { kind: "AddButtonColumn", field: "action", header: "Action", width: 90, format: "" },
  ];
  return cols;
}

export function resolveSupplierPaymentGridRows(lowerId: string, scope: Record<string, any>): any[] {
  if (lowerId === "gridinvoicecontainer") return Array.isArray(scope.LoadPendinginvoice) ? scope.LoadPendinginvoice : [];
  if (lowerId === "gridsummarycontainer") return Array.isArray(scope.SummaryRows) ? scope.SummaryRows : [];
  if (lowerId === "gridplancontainer") return Array.isArray(scope.PlannedList) ? scope.PlannedList : [];
  if (lowerId === "gridsupplierpaymentinvoices") return Array.isArray(scope.SupplierPayment?.Supplierpaymentinvoice) ? scope.SupplierPayment.Supplierpaymentinvoice : [];
  return Array.isArray(scope.SearchResult) ? scope.SearchResult : [];
}

export function resolveSupplierPaymentFooterTotals(lowerId: string, rows: any[]): Record<string, string | number> | undefined {
  if (lowerId === "gridinvoicecontainer") {
    if (rows.length === 0) {
      return {
        invoicediscount: 0,
        totalamount: "0",
        paidamount: 0,
        balanceamount: "0",
      };
    }
    const disc = round2(rows.reduce((s, r) => s + Number(r.invoicediscount || 0), 0));
    const tot = round2(rows.reduce((s, r) => s + (r.isdebitnote ? -Number(r.totalamount || 0) : Number(r.totalamount || 0)), 0));
    const paid = round2(rows.reduce((s, r) => s + Number(r.paidamount || 0), 0));
    const bal = round2(rows.reduce((s, r) => s + (r.isdebitnote ? -Number(r.balanceamount || 0) : Number(r.balanceamount || 0)), 0));
    const tds = round2(rows.reduce((s, r) => s + Number(r.tdsamount || 0), 0));
    return {
      invoicediscount: disc,
      totalamount: tot,
      tdsamount: tds,
      paidamount: paid,
      balanceamount: bal,
    };
  }
  return undefined;
}
