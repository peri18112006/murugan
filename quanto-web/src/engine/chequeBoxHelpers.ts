import type { GridColDef } from "./InfyGridView";

export const CHEQUE_STATUS_LIST = [
  { id: 0, name: "Progress" },
  { id: 1, name: "Bounced" },
  { id: 2, name: "Completed" },
  { id: 3, name: "Cancelled" },
  { id: 4, name: "Rejected" },
];

export const CHEQUE_SOURCE_TYPES = [
  { id: "SPMT", code: "SPMT", name: "Supplier Payment" },
  { id: "VPMT", code: "VPMT", name: "Voucher Payment" },
  { id: "TPMT", code: "TPMT", name: "Transport Payment" },
  { id: "APMT", code: "APMT", name: "Agent Payment" },
];

export function createEmptyChequeBox(): Record<string, any> {
  return {
    id: 0,
    companyid: 0,
    locationid: 0,
    customerid: 0,
    sourcetype: "Direct",
    employeeid: "",
    sourceid: "",
    bankid: "",
    chequedate: "",
    chequeno: "",
    amount: "",
    accountname: "",
    createdon: "",
    modifiedon: "",
    status: "",
    isactive: true,
  };
}

export function createChequeBoxInit(): Record<string, any> {
  return {
    ShowSearch: false,
    ChequeGridVisible: false,
    selectedcount: 0,
    totalamount: 0,
    paidamt: 0,
    StatusList: CHEQUE_STATUS_LIST,
    SourceTypes: CHEQUE_SOURCE_TYPES,
    Company: [],
    Location: [],
    Banks: [],
    ReportList: [{ id: 1, name: "Cheque Format - Standard" }],
    ChequeBox: createEmptyChequeBox(),
    SearchCondition: {
      bankid: "",
      companyid: "",
      locationid: "",
      chequeno: "",
      sourcetype: "",
      status: "",
      accountname: "",
      entryfromdate: "",
      entrytodate: "",
      fromdate: "",
      todate: "",
    },
    SearchResult: [],
  };
}

export function resolveChequeBoxGridCols(sc: Record<string, any> | undefined): GridColDef[] {
  const cols: GridColDef[] = [];
  if (!sc?.companyid) {
    cols.push({ kind: "AddReferenceColumn", field: "companyid", header: "COMPANY", width: 150, format: "", ref: "Company" });
  }
  if (!sc?.locationid) {
    cols.push({ kind: "AddReferenceColumn", field: "locationid", header: "LOCATION", width: 150, format: "", ref: "Location" });
  }
  if (!sc?.bankid) {
    cols.push({ kind: "AddReferenceColumn", field: "bankid", header: "BANK NAME", width: 150, format: "", ref: "Banks" });
  }
  cols.push(
    { kind: "AddSimpleColumn", field: "ledgername", header: "LEDGER", width: 150, format: "" },
    { kind: "AddSimpleColumn", field: "sourcetype", header: "TYPE", width: 100, format: "" },
    { kind: "AddSimpleColumn", field: "referenceno", header: "REFERENCE", width: 100, format: "" },
    { kind: "AddFormatedColumn", field: "chequedate", header: "CHEQUE DATE", width: 100, format: "dd-MM-yyyy" },
    { kind: "AddSimpleColumn", field: "chequeno", header: "CHEQUE NO", width: 100, format: "" },
    { kind: "AddSimpleColumn", field: "accountname", header: "ACCOUNT NAME", width: 150, format: "" },
    { kind: "AddSimpleColumn", field: "bankaccountno", header: "ACCOUNT NO", width: 100, format: "" },
    { kind: "AddSimpleColumn", field: "bankifsc", header: "ACCOUNT IFSC", width: 100, format: "" },
    { kind: "AddSimpleColumn", field: "bankbranch", header: "ACCOUNT BRANCH", width: 100, format: "" },
    { kind: "AddFormatedColumn", field: "amount", header: "PAYABLE", width: 100, format: "N2", total: true },
    { kind: "AddReferenceColumn", field: "status", header: "STATUS", width: 130, format: "", ref: "StatusList" },
    { kind: "AddButtonColumn", field: "chequeaction", header: "ACTION", width: 230, format: "" }
  );
  return cols;
}

export function resolveChequeBoxFooterTotals(rows: any[]): Record<string, string | number> {
  if (!Array.isArray(rows) || rows.length === 0) {
    return { amount: "0.00" };
  }
  const sum = rows.reduce((s, r) => s + (Number(r.amount || 0) || 0), 0);
  return { amount: sum.toFixed(2) };
}
