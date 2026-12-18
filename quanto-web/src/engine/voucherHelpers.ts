import type { GridColDef } from "./InfyGridView";

export const VOUCHER_FILTER_TYPES = [
  { id: 0, name: "All" },
  { id: 1, name: "Detail" },
  { id: 2, name: "Duplicate" },
  { id: 9, name: "Filter" },
];

export const VOUCHER_TRANSFER_MODES = [
  { id: 1, name: "NEFT" },
  { id: 2, name: "CHEQUE" },
  { id: 3, name: "DD" },
];

export const VOUCHER_REF_TYPES = [
  { id: 0, typeid: 0, name: "Cash Voucher" },
  { id: -1, typeid: 1, name: "Payment" },
  { id: -2, typeid: 2, name: "Receipt" },
  { id: -3, typeid: 3, name: "Purchase" },
  { id: -4, typeid: 4, name: "Sales" },
  { id: -5, typeid: 5, name: "Credit Note" },
  { id: -6, typeid: 6, name: "Debit Note" },
  { id: -7, typeid: 7, name: "Contra Cr" },
  { id: -17, typeid: 17, name: "Contra Dr" },
  { id: -8, typeid: 8, name: "Journal Cr" },
  { id: -16, typeid: 16, name: "Journal Dr" },
  { id: -14, typeid: 14, name: "Advance Payment" },
  { id: -18, typeid: 18, name: "Advance Refund" },
  { id: -15, typeid: 15, name: "Petty Cash Expense" },
  { id: -33, typeid: 33, name: "Purchase Order" },
  { id: -9, typeid: 9, name: "Cash Deposit" },
  { id: -10, typeid: 10, name: "Cash Widhrawal" },
  { id: -11, typeid: 11, name: "Main Cash to Petty Cash" },
  { id: -12, typeid: 12, name: "Petty Cash to Main Cash" },
  { id: -13, typeid: 13, name: "Cash Counter Expense" },
  { id: -99, typeid: 99, name: "EOD Posting" },
];

export const LEDGER_ITEM_TYPES = [
  { id: 1, name: "Capital" },
  { id: 2, name: "Fixed asset" },
  { id: 19, name: "Current asset" },
  { id: 3, name: "Libalities" },
  { id: 20, name: "Current Liablities" },
  { id: 4, name: "Direct Income" },
  { id: 5, name: "Direct Expense" },
  { id: 6, name: "Cash-In-Hand" },
  { id: 7, name: "Bank Account" },
  { id: 8, name: "Stock-In-Hand" },
  { id: 9, name: "Indirect Incomes" },
  { id: 10, name: "Indirect Expenses" },
  { id: 11, name: "Sundry Debtors" },
  { id: 12, name: "Sundry Creditors" },
  { id: 13, name: "Petty Cash" },
  { id: 14, name: "Sales" },
  { id: 15, name: "Purchase" },
  { id: 16, name: "Tax & Duties" },
  { id: 17, name: "Petty Cash Direct Expense" },
  { id: 18, name: "Petty Cash In-Direct Expense" },
  { id: 21, name: "Petty Cash Direct Income" },
  { id: 22, name: "Petty Cash In-Direct Income" },
  { id: 30, name: "Rounding" },
];

export function round2V(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function createEmptyTaxInfo() {
  return {
    TaxLedgers: [] as any[],
    TaxList: [] as any[],
    IGSTPercentage: 0,
    CGSTPercentage: 0,
    SGSTPercentage: 0,
    TDSPercentage: 0,
    IGSTTax: 0,
    CGSTTax: 0,
    SGSTTax: 0,
    TDSTax: 0,
    GSTTax: 0,
    HasTax: false,
    TDSTotalTransaction: 0,
    TDSSingleValue: 0,
    TDSTotalValue: 0,
    TDSReason: "",
    TDSExist: false,
  };
}

export function createEmptyVoucherEntity(todayIso: string) {
  return {
    id: 0,
    vouchertype: 0,
    vouchertypeid: "" as any,
    voucherdate: todayIso,
    voucherno: "",
    employeeid: "" as any,
    companyid: "" as any,
    locationid: "" as any,
    purchasetypeid: "" as any,
    adjustmentledgerid: "" as any,
    narration: "",
    adjustmentcredit: false,
    amount: 0,
    isactive: true,
    isinterstate: false,
    voucheritems: [] as any[],
    paytype: 1,
    crdr: 1,
    paybyid: 0,
    attributes: {
      dgst: false,
      dtds: false,
      hasrcm: false,
      hasinv: false,
      invoiceno: "",
      invoicedate: todayIso,
      banktransfermode: "",
      bankreference: "",
      bankdate: todayIso,
      saledatefrom: todayIso,
      saledateto: todayIso,
      invledgerid: "",
    },
    TaxInfo: createEmptyTaxInfo(),
  };
}

export function createEmptyVoucherItem(todayIso: string) {
  return {
    id: 0,
    voucherid: 0,
    iscredit: 0,
    ledgerid: "" as any,
    amount: "" as any,
    rate: "" as any,
    qty: "" as any,
    isactive: true,
    attributes: {
      banktransfermode: "",
      bankreference: "",
      bankdate: todayIso,
    },
  };
}

export function createVoucherInit(todayIso: string): Record<string, any> {
  return {
    ShowNew: false,
    ShowPrint: false,
    PrintCount: 0,
    ItemwisePurchase: false,
    IsPartyLedger: true,
    AdjustmentLedgerType: -1,
    ShowVoucherGSTNo: false,
    VoucherGSTNo: "",
    ShowLedgerGSTNo: false,
    LedgerGSTNo: "",
    LedgerType: 0,
    LastVoucher: null,
    FilterTypes: VOUCHER_FILTER_TYPES,
    TransferModes: VOUCHER_TRANSFER_MODES,
    refvouchertypelist: VOUCHER_REF_TYPES,
    ItemTypes: LEDGER_ITEM_TYPES,
    allledgerlist: [],
    LedgerList: [],
    adjustmentlist: [],
    ledgeritemlist: [],
    salespurchaseledgers: [],
    PurchaseType: [],
    Company: [],
    Location: [],
    Employee: [],
    SearchResult: [],
    ExpandedVoucherIds: {},
    Voucher: createEmptyVoucherEntity(todayIso),
    Voucheritems: createEmptyVoucherItem(todayIso),
    SearchCondition: {
      id: 0,
      vouchertype: 0,
      vouchertypeid: "",
      filtertype: "",
      filterledgerid: "",
      amountfrom: "",
      amountto: "",
      companyid: "",
      locationid: "",
      voucherno: "",
      voucherdate: todayIso,
      fromdate: todayIso,
      todate: todayIso,
    },
    LedgerDialogOpen: false,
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
  };
}

export function resolveVoucherGridCols(filterType: any): GridColDef[] {
  const ft = Number(filterType || 0);
  const cols: GridColDef[] = [
    { kind: "AddSimpleColumn", field: "grouping", header: "", width: 32, format: "" },
    { kind: "AddSimpleColumn", field: "sno", header: "S.No", width: 45, format: "" },
    { kind: "AddSimpleColumn", field: "locationname", header: "Location", width: 125, format: "" },
    { kind: "AddSimpleColumn", field: "voucherlabel", header: "Voucher", width: 95, format: "" },
    { kind: "AddFormatedColumn", field: "voucherdate", header: "Date", width: 78, format: "dd-MM-yyyy" },
    { kind: "AddSimpleColumn", field: "voucherno", header: "No", width: 98, format: "" },
  ];

  if (ft === 2) {
    cols.push(
      { kind: "AddFormatedColumn", field: "invdate", header: "Inv.Date", width: 70, format: "dd-MM-yyyy" },
      { kind: "AddSimpleColumn", field: "invno", header: "Inv.No", width: 70, format: "" }
    );
  }

  cols.push(
    { kind: "AddSimpleColumn", field: "ledger", header: "Detail", width: 220, format: "" },
    { kind: "AddFormatedColumn", field: "Debit", header: "Debit", width: 68, format: "N2", total: true },
    { kind: "AddFormatedColumn", field: "Credit", header: "Credit", width: 68, format: "N2", total: true }
  );

  if (ft === 1) {
    cols.push(
      { kind: "AddSimpleColumn", field: "purchasetype", header: "Purchase Type", width: 140, format: "" },
      { kind: "AddSimpleColumn", field: "narration", header: "Narration", width: 260, format: "" }
    );
  } else {
    if (ft === 2) {
      cols.push({ kind: "AddSimpleColumn", field: "narration", header: "Narration", width: 260, format: "" });
    }
    cols.push(
      { kind: "AddButtonColumn", field: "Delete", header: "", width: 36, format: "" },
      { kind: "AddButtonColumn", field: "Edit", header: "", width: 36, format: "" },
      { kind: "AddButtonColumn", field: "Print", header: "", width: 36, format: "" }
    );
  }

  cols.push(
    { kind: "AddSimpleColumn", field: "createdDisplay", header: "Created", width: 190, format: "" },
    { kind: "AddSimpleColumn", field: "modifiedDisplay", header: "Modified", width: 190, format: "" }
  );

  return cols;
}

export function resolveVoucherFooterTotals(rows: any[]): Record<string, string | number> {
  const parents = (rows || []).filter((r) => r.parent !== false);
  if (parents.length === 0) {
    return { Debit: "0", Credit: "0" };
  }
  const dr = parents.reduce((s, r) => s + (Number(r.Debit || 0) || 0), 0);
  const cr = parents.reduce((s, r) => s + (Number(r.Credit || 0) || 0), 0);
  return {
    Debit: dr === 0 ? "0" : dr.toFixed(2),
    Credit: cr === 0 ? "0" : cr.toFixed(2),
  };
}

function fmtShortDate(raw: any): string {
  if (!raw) return "";
  const s = String(raw).trim();
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) {
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const m = months[Math.max(0, Number(iso[2]) - 1)] || iso[2];
    return `${iso[3]}-${m}-${iso[1]}`;
  }
  return s;
}

export function loadVoucherLedgerLists(vouchertypeRaw: any, allLedgers: any[], disableAuto = false) {
  const n = Number(vouchertypeRaw ?? 0);
  const crdr = [6, 4, 2, 16, 17, 19].includes(n) ? 2 : 1;
  if (disableAuto || n === 0) {
    const withEov = [...allLedgers, { id: -1, typeid: -1, displayname: "-End Of Voucher-" }];
    return { crdr, adjustmentlist: allLedgers, ledgeritemlist: withEov, salespurchaseledgers: allLedgers };
  }
  const adj: any[] = [];
  const items: any[] = [];
  const spLedgers: any[] = [];

  for (const f of allLedgers) {
    const tid = Number(f.typeid || 0);
    if (tid === 30) {
      items.push(f);
      continue;
    }
    switch (n) {
      case 1:
        if ([12, 5, 10, 2, 20, 1, 16, 17, 18].includes(tid) || (tid === 11 && f.customerid > 0) || (tid === 12 && f.supplierid > 0)) {
          items.push(f);
        } else if ([6, 7, 9, 22, 4, 21, 13].includes(tid)) {
          adj.push(f);
        } else if (tid === 19) {
          adj.push(f);
          items.push(f);
        }
        break;
      case 2:
        if ([6, 7, 13, 19].includes(tid)) adj.push(f);
        else if ([4, 21, 9, 22, 1, 11, 12, 20].includes(tid)) items.push(f);
        break;
      case 3:
      case 33:
        if (tid === 15) spLedgers.push(f);
        if ([12, 6, 7, 19].includes(tid)) adj.push(f);
        else if ([15, 16, 8, 5, 10, 2, 20, 3, 17, 18].includes(tid)) items.push(f);
        break;
      case 4:
        if (tid === 14) spLedgers.push(f);
        if ([11, 7, 6, 19].includes(tid)) adj.push(f);
        else if ([14, 16, 4, 21, 9, 22, 8].includes(tid)) items.push(f);
        break;
      case 5:
        if (tid === 11) adj.push(f);
        else if ([14, 16, 4, 21, 9, 22].includes(tid)) items.push(f);
        break;
      case 6:
        if (tid === 12) adj.push(f);
        else if ([15, 16, 8, 5, 10, 17, 18].includes(tid)) items.push(f);
        break;
      case 7:
      case 17:
        if (tid === 6 || tid === 7) {
          adj.push(f);
          items.push(f);
        }
        break;
      case 8:
      case 16:
        if (![6, 8, 13, 14, 15].includes(tid)) {
          adj.push(f);
          items.push(f);
        }
        break;
      case 9:
        if (tid === 6) adj.push(f);
        else if (tid === 7) items.push(f);
        break;
      case 10:
        if (tid === 7) adj.push(f);
        else if (tid === 6) items.push(f);
        break;
      case 11:
        if (tid === 6) adj.push(f);
        else if (tid === 13) items.push(f);
        break;
      case 12:
        if (tid === 13) adj.push(f);
        else if (tid === 6) items.push(f);
        break;
      case 13:
      case 15:
        if ([12, 5, 10, 2, 20, 1, 17, 18, 19].includes(tid)) items.push(f);
        else if ([6, 7, 19, 9, 22, 4, 21, 13].includes(tid)) adj.push(f);
        break;
      case 14:
      case 18:
        if ([6, 7, 19, 13].includes(tid)) adj.push(f);
        else if (tid === 11 || tid === 12) items.push(f);
        break;
      default:
        adj.push(f);
        items.push(f);
    }
  }
  items.push({ id: -1, typeid: -1, displayname: "-End Of Voucher-" });
  return { crdr, adjustmentlist: adj, ledgeritemlist: items, salespurchaseledgers: spLedgers };
}

export function computeVoucherGstAndTotals(voucher: any, allLedgers: any[]) {
  const taxInfo = createEmptyTaxInfo();
  const nextItems = Array.isArray(voucher?.voucheritems) ? voucher.voucheritems.map((x: any) => ({ ...x })) : [];
  const dgst = Boolean(voucher?.attributes?.dgst);
  const hasrcm = Boolean(voucher?.attributes?.hasrcm);
  const isInter = Boolean(voucher?.isinterstate);
  let baseAmount = 0;
  let hasInv = false;

  for (const vi of nextItems) {
    const ldg = allLedgers.find((l) => String(l.id) === String(vi.ledgerid));
    const amt = Number(vi.amount || 0) || 0;
    baseAmount += amt;
    if (Number(ldg?.typeid || vi.attributes?.ledgertype || 0) === 8) hasInv = true;
    if (ldg?.attributes?.hasgst && !dgst) {
      if (isInter) {
        const ig = allLedgers.find((l) => String(l.id) === String(ldg.attributes.ledgerigstid));
        if (ig) {
          const taxAmt = Math.round((amt * Number(ig.taxpercentage || 0)) / 100);
          taxInfo.TaxLedgers.push({
            ledgerid: ig.id,
            taxable: amt,
            taxpercentage: ig.taxpercentage,
            taxtype: "IGST",
            isactive: true,
            iscredit: false,
            hastax: true,
            amount: taxAmt,
            attributes: { ledgertype: ig.typeid, hasgst: true },
          });
          taxInfo.IGSTPercentage = Number(ig.taxpercentage || 0);
          taxInfo.IGSTTax += taxAmt;
        }
      } else {
        const cg = allLedgers.find((l) => String(l.id) === String(ldg.attributes.ledgercgstid));
        const sg = allLedgers.find((l) => String(l.id) === String(ldg.attributes.ledgersgstid));
        if (cg) {
          const cAmt = Math.round((amt * Number(cg.taxpercentage || 0)) / 100);
          taxInfo.TaxLedgers.push({
            ledgerid: cg.id,
            taxable: amt,
            taxpercentage: cg.taxpercentage,
            taxtype: "CGST",
            isactive: true,
            iscredit: false,
            hastax: true,
            amount: cAmt,
            attributes: { ledgertype: cg.typeid, hasgst: true },
          });
          taxInfo.CGSTPercentage = Number(cg.taxpercentage || 0);
          taxInfo.CGSTTax += cAmt;
        }
        if (sg) {
          const sAmt = Math.round((amt * Number(sg.taxpercentage || 0)) / 100);
          taxInfo.TaxLedgers.push({
            ledgerid: sg.id,
            taxable: amt,
            taxpercentage: sg.taxpercentage,
            taxtype: "SGST",
            isactive: true,
            iscredit: false,
            hastax: true,
            amount: sAmt,
            attributes: { ledgertype: sg.typeid, hasgst: true },
          });
          taxInfo.SGSTPercentage = Number(sg.taxpercentage || 0);
          taxInfo.SGSTTax += sAmt;
        }
      }
    }
  }

  taxInfo.GSTTax = taxInfo.IGSTTax + taxInfo.CGSTTax + taxInfo.SGSTTax;
  taxInfo.HasTax = taxInfo.TaxLedgers.length > 0;
  if (taxInfo.HasTax) {
    taxInfo.TaxList = [
      {
        taxtype: isInter ? "IGST" : "GST",
        IGSTPercentage: taxInfo.IGSTPercentage,
        CGSTPercentage: taxInfo.CGSTPercentage,
        SGSTPercentage: taxInfo.SGSTPercentage,
        IGSTTax: taxInfo.IGSTTax,
        CGSTTax: taxInfo.CGSTTax,
        SGSTTax: taxInfo.SGSTTax,
        GSTTax: taxInfo.GSTTax,
        TDSTax: 0,
        TDSPercentage: 0,
        TDSLedgerID: 0,
      },
    ];
  }

  let total = baseAmount;
  if (taxInfo.HasTax && !hasrcm) total += taxInfo.GSTTax;
  total += taxInfo.TDSTax || 0;

  return {
    ...voucher,
    voucheritems: nextItems,
    amount: round2V(total),
    attributes: { ...(voucher?.attributes || {}), hasinv: hasInv },
    TaxInfo: taxInfo,
  };
}

export function buildVoucherSearchRows(
  items: any[],
  allLedgers: any[],
  purchaseTypes: any[],
  locations: any[],
  refVoucherTypes: any[],
  expandedMap: Record<string, boolean>
): any[] {
  const out: any[] = [];
  let sno = 0;
  for (const e of items || []) {
    sno += 1;
    const isExpanded = Boolean(expandedMap[String(e.id)]);
    const locObj = locations.find((l) => String(l.id) === String(e.locationid));
    const vtObj =
      refVoucherTypes.find((v) => String(v.id) === String(e.vouchertypeid)) ||
      refVoucherTypes.find((v) => String(v.typeid) === String(e.vouchertype));
    const ptObj = purchaseTypes.find((p) => String(p.id) === String(e.purchasetypeid));
    const adjObj = allLedgers.find((l) => String(l.id) === String(e.adjustmentledgerid));
    const ledgerName = adjObj?.displayname || e.ledger || e.ledgername || "-None-";

    const vitems = Array.isArray(e.voucheritems) ? e.voucheritems : [];
    const childRows = vitems.map((vi: any) => {
      const lObj = allLedgers.find((l) => String(l.id) === String(vi.ledgerid));
      const sameSide = Boolean(e.adjustmentcredit) !== !Boolean(vi.iscredit);
      const dr = sameSide ? (e.adjustmentcredit ? "" : vi.amount) : e.adjustmentcredit ? vi.amount : "";
      const cr = sameSide ? (e.adjustmentcredit ? vi.amount : "") : e.adjustmentcredit ? "" : vi.amount;
      return {
        ...vi,
        parent: false,
        parentid: e.id,
        sno: "",
        locationname: "",
        voucherlabel: "",
        voucherdate: "",
        voucherno: "",
        ledger: lObj?.displayname || "-None-",
        Debit: dr || "",
        Credit: cr || "",
        createdDisplay: "",
        modifiedDisplay: "",
      };
    });

    const cDate = fmtShortDate(e.createdon || e.voucherdate);
    const mDate = fmtShortDate(e.modifiedon || e.voucherdate);
    const parentRow = {
      ...e,
      parent: true,
      parentid: e.id,
      sno,
      locationname: locObj?.name || "Main Office",
      voucherlabel:
        (Number(e.vouchertype) === 3 && ptObj ? ptObj.name : "") ||
        vtObj?.name ||
        e.vouchertypename ||
        "Petty Cash",
      invdate: e.attributes?.invoicedate || "",
      invno: e.attributes?.invoiceno || "",
      purchasetype: ptObj?.name || "",
      ledger: ledgerName,
      Debit: e.adjustmentcredit ? "" : e.amount,
      Credit: e.adjustmentcredit ? e.amount : "",
      createdDisplay: e.cemp ? `${cDate} @ ${e.cemp}` : cDate,
      modifiedDisplay: e.memp ? `${mDate} @ ${e.memp}` : mDate,
      collapsed: !isExpanded,
      child: childRows,
    };
    out.push(parentRow);
    if (isExpanded) {
      out.push(...childRows);
    }
  }
  return out;
}
