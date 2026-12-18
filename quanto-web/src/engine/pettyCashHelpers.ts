import type { GridColDef } from "./InfyGridView";

export function createPettyCashInit(todayIso: string): Record<string, any> {
  return {
    ShowSearch: false,
    AllowEnter: false,
    CanDownload: false,
    IsBankTransaction: false,
    finance_pettycashvoucher: false,
    CashLedgers: [],
    AllLedgers: [],
    ExpenseTypes: [],
    Company: [],
    Locations: [],
    Counter: [],
    Employee: [],
    Voucher: null,
    vouchertransaction: {
      id: 0,
      ledgerid: "",
      narration: "",
      debit: 0,
      credit: 0,
    },
    Report: {
      yesterdayopening: 0,
      yesterdayopeningcrdr: "Cr",
      cashdeposit: 0,
      cashwithdraw: 0,
      cashincome: 0,
      cashexpense: 0,
      closing: 0,
      closingcrdr: "Cr",
    },
    ReportItems: [],
    SearchCondition: {
      id: 0,
      ledgerid: "",
      companyid: "",
      locationid: "",
      counterid: "",
      employeeid: "",
      voucherdate: "",
      fromdate: todayIso,
      todate: todayIso,
      yesterdayopening: 0,
      opening: 0,
      closing: 0,
      expense: 0,
      income: 0,
      cashwithdraw: 0,
      cashdeposit: 0,
      cashincome: 0,
      cashexpense: 0,
      type: "detail",
    },
    LedgerDialogOpen: false,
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
  };
}

export function resolvePettyCashGridCols(elId: string, reportType?: string): GridColDef[] {
  const lower = elId.toLowerCase();
  if (lower === "report") {
    const isDetail = String(reportType || "detail").toLowerCase() === "detail";
    const cols: GridColDef[] = [];
    if (isDetail) {
      cols.push({ kind: "AddFormatedColumn", field: "date", header: "Date", width: 100, format: "dd-MM-yyyy" });
    }
    cols.push({ kind: "AddSimpleColumn", field: "ledger", header: "Ledger", width: 180, format: "" });
    if (isDetail) {
      cols.push({ kind: "AddSimpleColumn", field: "narr", header: "Narration", width: 220, format: "" });
    }
    cols.push(
      { kind: "AddFormatedColumn", field: "debit", header: "Debit", width: 95, format: "N2", total: true },
      { kind: "AddFormatedColumn", field: "credit", header: "Credit", width: 95, format: "N2", total: true }
    );
    return cols;
  }

  return [
    { kind: "AddSimpleColumn", field: "ledgername", header: "Ledger", width: 280, format: "" },
    { kind: "AddSimpleColumn", field: "narration", header: "Narration", width: 280, format: "" },
    { kind: "AddFormatedColumn", field: "debit", header: "Debit", width: 80, format: "N2", total: true },
    { kind: "AddFormatedColumn", field: "credit", header: "Credit", width: 80, format: "N2", total: true },
    { kind: "AddButtonColumn", field: "Delete", header: "", width: 35, format: "" },
    { kind: "AddButtonColumn", field: "Edit", header: "", width: 35, format: "" },
  ];
}

export function resolvePettyCashGridRows(elId: string, scope: Record<string, any>): any[] {
  const lower = elId.toLowerCase();
  if (lower === "report") {
    return Array.isArray(scope.ReportItems) ? scope.ReportItems : [];
  }
  const allLedgers: any[] = Array.isArray(scope.AllLedgers) ? scope.AllLedgers : [];
  const items: any[] = Array.isArray(scope.Voucher?.voucheritems) ? scope.Voucher.voucheritems : [];
  return items.map((vi: any, idx: number) => {
    const lObj = allLedgers.find((l) => String(l.id) === String(vi.ledgerid));
    const amt = Number(vi.amount || 0) || 0;
    const isCr = Boolean(vi.iscredit);
    return {
      ...vi,
      _rowIdx: idx,
      ledgername: lObj?.displayname || vi.ledgername || `Ledger ${vi.ledgerid}`,
      narration: vi.attributes?.narration || vi.narration || "",
      debit: isCr ? "" : amt,
      credit: isCr ? amt : "",
    };
  });
}

export function resolvePettyCashFooterTotals(elId: string, rows: any[]): Record<string, string | number> {
  if (!Array.isArray(rows) || rows.length === 0) {
    return { debit: "0", credit: "0" };
  }
  const dr = rows.reduce((s, r) => s + (Number(r.debit || 0) || 0), 0);
  const cr = rows.reduce((s, r) => s + (Number(r.credit || 0) || 0), 0);
  return {
    debit: dr === 0 ? "0" : dr.toFixed(2),
    credit: cr === 0 ? "0" : cr.toFixed(2),
  };
}

export function computePettyCashTotalsFromItems(
  opening: number,
  cashwithdrawBase: number,
  cashdepositBase: number,
  cashincomeBase: number,
  cashexpenseBase: number,
  items: any[]
) {
  let cw = cashwithdrawBase;
  let cd = cashdepositBase;
  let ci = cashincomeBase;
  let ce = cashexpenseBase;
  let inc = 0;
  let exp = 0;
  for (const it of items || []) {
    const amt = Number(it.amount || 0) || 0;
    const lt = Number(it.attributes?.ledgertype || 0);
    if (it.iscredit) {
      if (lt === 7) cw += amt;
      else if ([17, 18, 14, 21, 22].includes(lt)) inc += amt;
      else ci += amt;
    } else {
      if (lt === 7) cd += amt;
      else if ([17, 18, 21, 14, 22].includes(lt)) exp += amt;
      else ce += amt;
    }
  }
  const closing = opening + cw + ci + inc - cd - ce - exp;
  return {
    cashwithdraw: cw,
    cashdeposit: cd,
    cashincome: ci,
    cashexpense: ce,
    income: inc,
    expense: exp,
    closing,
  };
}
