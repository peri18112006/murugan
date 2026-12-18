import type { GridColDef } from "./InfyGridView";

export function createTrialBalanceInit(): Record<string, any> {
  return {
    Company: [],
    Locations: [],
    RawTrialBalanceItems: [],
    ExpandedTrialBalanceIds: {},
    SearchResult: [],
    SearchCondition: {
      companyid: "",
      locationid: "",
      fromdate: "",
      todate: "",
    },
  };
}

export function resolveTrialBalanceGridCols(): GridColDef[] {
  return [
    { kind: "AddSimpleColumn", field: "grouping", header: "", width: 34, format: "" },
    { kind: "AddSimpleColumn", field: "displayname", header: "Particulars", width: 270, format: "" },
    { kind: "AddSimpleColumn", field: "headerDisplay", header: "Header", width: 270, format: "" },
    { kind: "AddSimpleColumn", field: "openingDisplay", header: "Opening", width: 100, format: "" },
    { kind: "AddFormatedColumn", field: "debitVal", header: "Debit", width: 100, format: "N2", total: true },
    { kind: "AddFormatedColumn", field: "creditVal", header: "Credit", width: 100, format: "N2", total: true },
    { kind: "AddFormatedColumn", field: "closingDrVal", header: "Closing Dr", width: 100, format: "N2", total: true },
    { kind: "AddFormatedColumn", field: "closingCrVal", header: "Closing Cr", width: 100, format: "N2", total: true },
    { kind: "AddSimpleColumn", field: "__filler", header: "", width: 160, format: "" },
  ];
}

function fmtIndian2(n: number): string {
  return Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function buildTrialBalanceState(
  rawItems: any[],
  expandedMap: Record<string, boolean>
) {
  const list = Array.isArray(rawItems) ? rawItems : [];
  const rows: any[] = [];
  const childrenByGroup = new Map<string, any[]>();

  for (const item of list) {
    if (Number(item.itemlevel || 0) > 0) {
      const gKey = String(item.ledgerid ?? "");
      if (!childrenByGroup.has(gKey)) childrenByGroup.set(gKey, []);
      childrenByGroup.get(gKey)!.push(item);
    }
  }

  for (let i = 0; i < list.length; i++) {
    const item = list[i];
    const lvl = Number(item.itemlevel || 0);
    const gKey = String(item.ledgerid ?? `grp_${i}`);
    const isExpanded = Boolean(expandedMap[gKey]);
    const isCollapsed = lvl === 0 ? !isExpanded : false;
    const hideHeaderAmounts = lvl === 0 && !isCollapsed;

    if (lvl > 0 && !isExpanded) {
      continue;
    }

    const openDr = Number(item.OpeningDR || 0);
    const openCr = Number(item.OpeningCR || 0);
    let openingDisplay = "";
    if (!hideHeaderAmounts && (openDr !== 0 || openCr !== 0)) {
      openingDisplay = openDr > openCr
        ? `${fmtIndian2(openDr - openCr)} Dr`
        : `${fmtIndian2(openCr - openDr)} Cr`;
    }

    const drAmt = Number(item.debit || 0);
    const crAmt = Number(item.credit || 0);
    const closeDr = Number(item.ClosingDR || 0);
    const closeCr = Number(item.ClosingCR || 0);

    const debitNum = hideHeaderAmounts ? 0 : drAmt;
    const creditNum = hideHeaderAmounts ? 0 : crAmt;
    const closingDrNum = !hideHeaderAmounts && closeDr > closeCr ? closeDr - closeCr : 0;
    const closingCrNum = !hideHeaderAmounts && closeCr > closeDr ? closeCr - closeDr : 0;

    const childList = lvl === 0 ? childrenByGroup.get(gKey) || [] : [];

    rows.push({
      ...item,
      id: `${lvl === 0 ? "G" : "L"}_${gKey}_${i}`,
      groupKey: gKey,
      parent: lvl === 0 && childList.length > 0,
      collapsed: isCollapsed,
      indent: lvl > 0 ? 1 : 0,
      child: childList,
      headerDisplay: item.parentgroup ? String(item.parentgroup) : String(item.coretype || ""),
      openingDisplay,
      debitVal: !hideHeaderAmounts && drAmt !== 0 ? drAmt : "",
      creditVal: !hideHeaderAmounts && crAmt !== 0 ? crAmt : "",
      closingDrVal: closingDrNum !== 0 ? closingDrNum : "",
      closingCrVal: closingCrNum !== 0 ? closingCrNum : "",
      debitNum,
      creditNum,
      closingDrNum,
      closingCrNum,
    });
  }

  return {
    RawTrialBalanceItems: list,
    SearchResult: rows,
  };
}

export function resolveTrialBalanceFooterTotals(rows: any[]): Record<string, string | number> {
  const list = Array.isArray(rows) ? rows : [];
  if (list.length === 0) {
    return {
      debitVal: "0",
      creditVal: "0",
      closingDrVal: "0",
      closingCrVal: "0",
    };
  }
  const dr = list.reduce((s, r) => s + Number(r.debitNum || 0), 0);
  const cr = list.reduce((s, r) => s + Number(r.creditNum || 0), 0);
  const cdr = list.reduce((s, r) => s + Number(r.closingDrNum || 0), 0);
  const ccr = list.reduce((s, r) => s + Number(r.closingCrNum || 0), 0);
  return {
    debitVal: dr === 0 ? "0" : fmtIndian2(dr),
    creditVal: cr === 0 ? "0" : fmtIndian2(cr),
    closingDrVal: cdr === 0 ? "0" : fmtIndian2(cdr),
    closingCrVal: ccr === 0 ? "0" : fmtIndian2(ccr),
  };
}
