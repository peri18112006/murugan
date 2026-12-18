import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Plus, Printer, Send, X } from "lucide-react";
import { formatIndianNumber } from "../../utils/format";
import { useQuanto, type StockOutwardRecord } from "../../store/quantoStore";

export const OutwardPage: React.FC<{ title?: string }> = ({ title = "Warehouse / Stock Outward" }) => {
  const { state, addOutward } = useQuanto();
  const navigate = useNavigate();
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState<Omit<StockOutwardRecord, "id">>({
    code: `OUT-2627-0${90 + state.outwards.length}`,
    date: "2026-12-07",
    fromLocation: "WH-Madurai Central",
    toLocation: "Main Showroom - Madurai",
    packedBy: "Karthik R",
    itemsCount: 8,
    totalQty: 45,
    totalValue: 194500,
    transport: "Internal Van TN-58-Q-4411",
    status: "Dispatched",
  });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    addOutward(form);
    setModalOpen(false);
  };

  return (
    <div>
      <div className="q-box primary">
        <div className="q-box-header">
          <h4 className="q-box-title">
            <button className="q-btn outline sm" onClick={() => navigate("/submenusub_wh")}>
              <ArrowLeft size={14} />
            </button>
            <Send size={17} color="#003d55" />
            {title}
          </h4>
          <div style={{ display: "flex", gap: 8 }}>
            <button className="q-btn outline sm" onClick={() => window.print()}>
              <Printer size={14} /> Print Challan
            </button>
            <button className="q-btn primary sm" onClick={() => setModalOpen(true)}>
              <Plus size={14} /> New Stock Outward
            </button>
          </div>
        </div>

        <div className="q-box-body">
          <div className="q-table-wrap">
            <table className="q-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Date</th>
                  <th>From Location</th>
                  <th>To Location</th>
                  <th>Packed By</th>
                  <th style={{ textAlign: "right" }}>Items</th>
                  <th style={{ textAlign: "right" }}>Qty</th>
                  <th style={{ textAlign: "right" }}>Value (₹)</th>
                  <th>Transport</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {state.outwards.map((o) => (
                  <tr key={o.id}>
                    <td style={{ fontWeight: 600 }}>{o.code}</td>
                    <td>{o.date}</td>
                    <td>{o.fromLocation}</td>
                    <td>{o.toLocation}</td>
                    <td>{o.packedBy}</td>
                    <td style={{ textAlign: "right" }}>{o.itemsCount}</td>
                    <td style={{ textAlign: "right" }}>{o.totalQty}</td>
                    <td style={{ textAlign: "right" }}>{formatIndianNumber(o.totalValue, 2)}</td>
                    <td>{o.transport}</td>
                    <td>
                      <span className={`status-pill ${o.status === "Received" ? "green" : "blue"}`}>
                        {o.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {modalOpen && (
        <div className="q-modal-backdrop" onClick={() => setModalOpen(false)}>
          <form className="q-modal" onClick={(e) => e.stopPropagation()} onSubmit={handleSave}>
            <div className="q-modal-header">
              <span>Create Goods Transfer / Stock Outward</span>
              <button type="button" onClick={() => setModalOpen(false)} style={{ background: "none", border: "none", color: "#fff", cursor: "pointer" }}>
                <X size={16} />
              </button>
            </div>
            <div className="q-modal-body">
              <div className="q-form-grid">
                <div className="q-field">
                  <label>Outward Code</label>
                  <input className="q-input" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} required />
                </div>
                <div className="q-field">
                  <label>Date</label>
                  <input type="date" className="q-input" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
                </div>
                <div className="q-field">
                  <label>From Location</label>
                  <input className="q-input" value={form.fromLocation} onChange={(e) => setForm({ ...form, fromLocation: e.target.value })} />
                </div>
                <div className="q-field">
                  <label>To Location</label>
                  <input className="q-input" value={form.toLocation} onChange={(e) => setForm({ ...form, toLocation: e.target.value })} />
                </div>
                <div className="q-field">
                  <label>Packed By</label>
                  <input className="q-input" value={form.packedBy} onChange={(e) => setForm({ ...form, packedBy: e.target.value })} />
                </div>
                <div className="q-field">
                  <label>Total Qty</label>
                  <input type="number" className="q-input" value={form.totalQty} onChange={(e) => setForm({ ...form, totalQty: Number(e.target.value) })} />
                </div>
                <div className="q-field">
                  <label>Total Value (₹)</label>
                  <input type="number" className="q-input" value={form.totalValue} onChange={(e) => setForm({ ...form, totalValue: Number(e.target.value) })} />
                </div>
                <div className="q-field">
                  <label>Transport / Vehicle</label>
                  <input className="q-input" value={form.transport} onChange={(e) => setForm({ ...form, transport: e.target.value })} />
                </div>
              </div>
            </div>
            <div className="q-modal-footer">
              <button type="button" className="q-btn outline" onClick={() => setModalOpen(false)}>Close</button>
              <button type="submit" className="q-btn primary">Dispatch Outward</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

