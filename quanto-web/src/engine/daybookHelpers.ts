import type { GridColDef } from "./InfyGridView";

export const DAYBOOK_VOUCHER_TYPES = [
  { id: -1, typeid: 1, name: "Payment" },
  { id: -2, typeid: 2, name: "Receipt" },
  { id: -3, typeid: 3, name: "Purchase" },
  { id: -4, typeid: 4, name: "Sales" },
  { id: -5, typeid: 5, name: "Credit Note" },
  { id: -6, typeid: 6, name: "Debit Note" },
  { id: -7, typeid: 7, name: "Contra" },
  { id: -8, typeid: 8, name: "Journal Cr" },
  { id: -9, typeid: 9, name: "Cash Deposit" },
  { id: -10, typeid: 10, name: "Cash Widhrawal" },
  { id: -11, typeid: 11, name: "Main Cash to Petty Cash" },
  { id: -12, typeid: 12, name: "Petty Cash to Main Cash" },
  { id: -13, typeid: 13, name: "Cash Counter Expense" },
  { id: -14, typeid: 14, name: "Advance Payment" },
  { id: -15, typeid: 15, name: "Petty Cash Expense" },
  { id: -16, typeid: 16, name: "Journal Dr" },
  { id: -101, typeid: 4, name: "Customer Sales" },
  { id: -102, typeid: 4, name: "Cusotmer Sales Return" },
  { id: -103, typeid: 4, name: "Counter Sales" },
  { id: -104, typeid: 4, name: "Counter Sales Return" },
  { id: -105, typeid: 3, name: "Purchase Inventory" },
  { id: -106, typeid: 3, name: "Purchase Return" },
  { id: -107, typeid: 2, name: "Credit Payment" },
  { id: -108, typeid: 1, name: "Supplier Payment" },
];

export function createDayBookInit(todayIso: string): Record<string, any> {
  return {
    ShowLedgerPrint: false,
    ShowClosingBalance: false,
    ClosingBalance: { debit: "", credit: "", crdr: "Dr", amount: 0 },
    refvouchertypelist: DAYBOOK_VOUCHER_TYPES,
    Company: [],
    Ledgers: [],
    Locations: [],
    ExpandedDaybookIds: {},
    RawDaybookItems: [],
    SearchResult: [],
    SearchCondition: {
      ledgerid: "",
      locationid: "",
      companyid: "",
      fromdate: todayIso,
      todate: todayIso,
    },
  };
}

export function resolveDayBookGridCols(): GridColDef[] {
  return [
    { kind: "AddSimpleColumn", field: "grouping", header: "", width: 34, format: "" },
    { kind: "AddSimpleColumn", field: "vouchertypeDisplay", header: "Voucher", width: 105, format: "" },
    { kind: "AddFormatedColumn", field: "DateDisplay", header: "Date", width: 92, format: "dd-MM-yyyy" },
    { kind: "AddSimpleColumn", field: "NO", header: "Voucher No", width: 95, format: "" },
    { kind: "AddSimpleColumn", field: "ledger", header: "Particular", width: 340, format: "" },
    { kind: "AddFormatedColumn", field: "Debit", header: "Debit", width: 95, format: "N2", total: true },
    { kind: "AddFormatedColumn", field: "Credit", header: "Credit", width: 95, format: "N2", total: true },
  ];
}

function fmtIndian2(n: number): string {
  return Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function buildDayBookState(
  rawItems: any[],
  refVoucherTypes: any[],
  expandedMap: Record<string, boolean>
) {
  const list = Array.isArray(rawItems) ? [...rawItems] : [];
  let showClosing = false;
  let closingObj: any = { debit: "", credit: "", crdr: "Dr", amount: 0 };

  if (list.length > 0 && Number(list[list.length - 1]?.id) === -2) {
    const cb = list.pop();
    showClosing = true;
    const amtStr = fmtIndian2(Math.abs(Number(cb.amount || 0)));
    closingObj = {
      ...cb,
      credit: cb.crdr === "Cr" ? `${amtStr}Cr` : "",
      debit: cb.crdr === "Dr" ? `${amtStr}Dr` : "",
    };
  }

  // Group child rows under headers matching DayBookController.BuildGrid
  const rows: any[] = [];
  let curParent: any = null;
  for (const row of list) {
    const isHdr = Boolean(row.isheader);
    const uid = String(row.uid || `row_${row.id || rows.length}`);
    const vtObj = refVoucherTypes.find((v) => String(v.id) === String(row.vouchertype) || String(v.typeid) === String(Math.abs(Number(row.vouchertype || 0))));
    const amt = Number(row.amount || 0);
    const numVal: number | string = Number(row.id) === -2 ? "" : amt;
    const mapped = {
      ...row,
      parent: isHdr,
      vouchertypeDisplay: isHdr ? (vtObj?.name || row.vouchertypename || "") : "",
      DateDisplay: isHdr ? (row.date || "") : "",
      NO: isHdr ? (row.no || "") : "",
      ledger: row.ledger || "",
      Debit: row.id === -2 ? "" : row.crdr === "Dr" ? numVal : "",
      Credit: row.id === -2 ? "" : row.crdr === "Cr" ? numVal : "",
      DebitNum: row.id === -2 || row.crdr !== "Dr" ? 0 : amt,
      CreditNum: row.id === -2 || row.crdr !== "Cr" ? 0 : amt,
      collapsed: !expandedMap[uid],
      child: [] as any[],
    };
    if (isHdr) {
      curParent = mapped;
      rows.push(mapped);
    } else if (curParent) {
      curParent.child.push(mapped);
      if (expandedMap[String(curParent.uid || `row_${curParent.id}`)]) {
        rows.push(mapped);
      }
    } else {
      rows.push(mapped);
    }
  }

  return {
    ShowClosingBalance: showClosing,
    ClosingBalance: closingObj,
    RawDaybookItems: rawItems,
    SearchResult: rows,
  };
}

export function resolveDayBookFooterTotals(rows: any[]): Record<string, string | number> {
  const parents = (rows || []).filter((r) => r.parent !== false && Number(r.id) !== -1 && Number(r.id) !== -2);
  if (parents.length === 0) {
    return { Debit: "0", Credit: "0" };
  }
  const dr = parents.reduce((s, r) => s + (Number(r.DebitNum || 0) || 0), 0);
  const cr = parents.reduce((s, r) => s + (Number(r.CreditNum || 0) || 0), 0);
  return {
    Debit: dr === 0 ? "0" : fmtIndian2(dr),
    Credit: cr === 0 ? "0" : fmtIndian2(cr),
  };
}
