import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Barcode,
  CheckCircle2,
  Download,
  FileText,
  IndianRupee,
  ListOrdered,
  Play,
  XCircle,
} from "lucide-react";
import { exportRowsToCsv, formatIndianNumber } from "../../utils/format";
import { useQuanto } from "../../store/quantoStore";

export const LRInboxPage: React.FC = () => {
  const { state, updateLRStatus, updateCourierStatus, notify } = useQuanto();
  const navigate = useNavigate();

  const [typeFilter, setTypeFilter] = useState("ALL");
  const [supplierFilter, setSupplierFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const suppliers = useMemo(
    () => ["ALL", ...Array.from(new Set(state.lrEntries.map((l) => l.supplier)))],
    [state.lrEntries]
  );

  const rows = useMemo(() => {
    const combined = [
      ...state.lrEntries.map((lr) => ({
        id: lr.id,
        kind: "LR",
        docNo: lr.lrNo,
        date: lr.lrDate,
        supplier: lr.supplier,
        party: lr.transport,
        bundles: lr.bundles,
        pieces: lr.pieces,
        amount: lr.freight,
        status: lr.status,
      })),
      ...state.couriers.map((c) => ({
        id: c.id,
        kind: "COURIER",
        docNo: c.entryNo,
        date: c.receivedOn,
        supplier: c.supplier,
        party: c.courierCompany,
        bundles: c.bundles,
        pieces: c.invoices * 25,
        amount: c.amount,
        status: c.status,
      })),
    ];

    return combined.filter((r) => {
      if (typeFilter !== "ALL" && r.kind !== typeFilter) return false;
      if (supplierFilter !== "ALL" && r.supplier !== supplierFilter) return false;
      if (statusFilter !== "ALL" && r.status !== statusFilter) return false;
      return true;
    });
  }, [state.lrEntries, state.couriers, typeFilter, supplierFilter, statusFilter]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const applyBatchStatus = (nextStatus: "Working" | "Completed" | "Cancelled") => {
    if (selectedIds.length === 0) {
      notify("Select one or more rows first", "error");
      return;
    }
    for (const id of selectedIds) {
      if (id.startsWith("LR-")) updateLRStatus(id, nextStatus);
      if (id.startsWith("CUR-")) updateCourierStatus(id, nextStatus);
    }
    setSelectedIds([]);
  };

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10, flexWrap: "wrap", gap: 8 }}>
        <h3 style={{ margin: 0, display: "flex", alignItems: "center", gap: 8, fontSize: 18 }}>
          <button className="q-btn outline sm" onClick={() => navigate("/submenusub_wh")}>
            <ArrowLeft size={14} />
          </button>
          Dashboard - WH (LR & Courier Inbox)
        </h3>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          <button className="q-btn outline sm" onClick={() => navigate("/IssueLR")}>Issue</button>
          <button className="q-btn outline sm" onClick={() => navigate("/ReceiptLR")}>Receipt</button>
          <button className="q-btn outline sm" onClick={() => navigate("/Invoice")}><FileText size={13} /> Invoice</button>
          <button className="q-btn outline sm" onClick={() => navigate("/LRInvoicePrice")}><IndianRupee size={13} /> Pricing</button>
          <button className="q-btn outline sm" onClick={() => navigate("/LRInvoiceItems")}><ListOrdered size={13} /> Products</button>
          <button className="q-btn outline sm" onClick={() => navigate("/barcode")}><Barcode size={13} /> Barcode</button>
          <button className="q-btn warning sm" onClick={() => applyBatchStatus("Working")}><Play size={13} /> Working</button>
          <button className="q-btn success sm" onClick={() => applyBatchStatus("Completed")}><CheckCircle2 size={13} /> Completed</button>
          <button className="q-btn danger sm" onClick={() => applyBatchStatus("Cancelled")}><XCircle size={13} /> Cancel</button>
          <button
            className="q-btn navy sm"
            onClick={() =>
              exportRowsToCsv(
                "wh-inbox.csv",
                ["Type", "Doc No", "Date", "Supplier", "Transport/Courier", "Bundles", "Pieces", "Amount", "Status"],
                rows.map((r) => [r.kind, r.docNo, r.date, r.supplier, r.party, r.bundles, r.pieces, r.amount, r.status])
              )
            }
          >
            <Download size={13} /> Export
          </button>
        </div>
      </div>

      <div className="q-box primary">
        <div className="q-box-body">
          <div className="q-form-grid" style={{ marginBottom: 14 }}>
            <div className="q-field">
              <label>Type</label>
              <select className="q-select" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
                <option value="ALL">All Types</option>
                <option value="LR">Transport LR</option>
                <option value="COURIER">Courier</option>
              </select>
            </div>
            <div className="q-field">
              <label>Supplier</label>
              <select className="q-select" value={supplierFilter} onChange={(e) => setSupplierFilter(e.target.value)}>
                {suppliers.map((s) => (
                  <option key={s} value={s}>{s === "ALL" ? "All Suppliers" : s}</option>
                ))}
              </select>
            </div>
            <div className="q-field">
              <label>Status</label>
              <select className="q-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="ALL">All Statuses</option>
                <option value="Pending">Pending</option>
                <option value="Working">Working</option>
                <option value="Invoiced">Invoiced</option>
                <option value="Completed">Completed</option>
                <option value="Hold">Hold</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>
          </div>

          <div className="q-table-wrap">
            <table className="q-table">
              <thead>
                <tr>
                  <th style={{ width: 32 }}></th>
                  <th>Type</th>
                  <th>Doc / LR No</th>
                  <th>Date</th>
                  <th>Supplier</th>
                  <th>Transport / Courier</th>
                  <th style={{ textAlign: "right" }}>Bundles</th>
                  <th style={{ textAlign: "right" }}>Pieces</th>
                  <th style={{ textAlign: "right" }}>Charges (₹)</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <input type="checkbox" checked={selectedIds.includes(r.id)} onChange={() => toggleSelect(r.id)} />
                    </td>
                    <td><span className="status-pill blue">{r.kind}</span></td>
                    <td style={{ fontWeight: 600 }}>{r.docNo}</td>
                    <td>{r.date}</td>
                    <td>{r.supplier}</td>
                    <td>{r.party}</td>
                    <td style={{ textAlign: "right" }}>{r.bundles}</td>
                    <td style={{ textAlign: "right" }}>{r.pieces}</td>
                    <td style={{ textAlign: "right" }}>{formatIndianNumber(r.amount, 2)}</td>
                    <td>
                      <span
                        className={`status-pill ${
                          r.status === "Completed"
                            ? "green"
                            : r.status === "Working" || r.status === "Invoiced"
                              ? "blue"
                              : r.status === "Cancelled" || r.status === "Hold"
                                ? "red"
                                : "amber"
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

