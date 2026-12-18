import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, PackageCheck, Plus, X } from "lucide-react";
import { formatIndianNumber } from "../../utils/format";
import { useQuanto, type LREntryRecord } from "../../store/quantoStore";

export const LREntryPage: React.FC<{ title?: string }> = ({ title = "Warehouse / Transport Entry (LR)" }) => {
  const { state, addLREntry, updateLRStatus } = useQuanto();
  const navigate = useNavigate();

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<Omit<LREntryRecord, "id">>({
    lrNo: `LR-${88420 + state.lrEntries.length}`,
    lrDate: "2026-12-07",
    transport: "KPN Parcel Service",
    supplier: "Kanchi Weaver Co-op",
    fromCity: "Kanchipuram",
    toLocation: "WH-Madurai Central",
    bundles: 3,
    pieces: 90,
    freight: 1650,
    status: "Pending",
  });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    addLREntry(form);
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
            <PackageCheck size={17} color="#003d55" />
            {title}
          </h4>
          <button className="q-btn primary sm" onClick={() => setModalOpen(true)}>
            <Plus size={14} /> New LR Entry
          </button>
        </div>

        <div className="q-box-body">
          <div className="q-table-wrap">
            <table className="q-table">
              <thead>
                <tr>
                  <th>LR No</th>
                  <th>LR Date</th>
                  <th>Transport</th>
                  <th>Supplier</th>
                  <th>From City</th>
                  <th>Destination WH</th>
                  <th style={{ textAlign: "right" }}>Bundles</th>
                  <th style={{ textAlign: "right" }}>Pieces</th>
                  <th style={{ textAlign: "right" }}>Freight (₹)</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {state.lrEntries.map((lr) => (
                  <tr key={lr.id}>
                    <td style={{ fontWeight: 600 }}>{lr.lrNo}</td>
                    <td>{lr.lrDate}</td>
                    <td>{lr.transport}</td>
                    <td>{lr.supplier}</td>
                    <td>{lr.fromCity}</td>
                    <td>{lr.toLocation}</td>
                    <td style={{ textAlign: "right" }}>{lr.bundles}</td>
                    <td style={{ textAlign: "right" }}>{lr.pieces}</td>
                    <td style={{ textAlign: "right" }}>{formatIndianNumber(lr.freight, 2)}</td>
                    <td>
                      <span className={`status-pill ${lr.status === "Completed" ? "green" : lr.status === "Working" ? "blue" : "amber"}`}>
                        {lr.status}
                      </span>
                    </td>
                    <td>
                      <select
                        className="q-select"
                        style={{ width: 110, padding: "3px 6px" }}
                        value={lr.status}
                        onChange={(e) => updateLRStatus(lr.id, e.target.value as LREntryRecord["status"])}
                      >
                        <option value="Pending">Pending</option>
                        <option value="Working">Working</option>
                        <option value="Invoiced">Invoiced</option>
                        <option value="Completed">Completed</option>
                        <option value="Cancelled">Cancelled</option>
                      </select>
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
              <span>Create Lorry Receipt (LR)</span>
              <button type="button" onClick={() => setModalOpen(false)} style={{ background: "none", border: "none", color: "#fff", cursor: "pointer" }}>
                <X size={16} />
              </button>
            </div>
            <div className="q-modal-body">
              <div className="q-form-grid">
                <div className="q-field">
                  <label>LR No</label>
                  <input className="q-input" value={form.lrNo} onChange={(e) => setForm({ ...form, lrNo: e.target.value })} required />
                </div>
                <div className="q-field">
                  <label>LR Date</label>
                  <input type="date" className="q-input" value={form.lrDate} onChange={(e) => setForm({ ...form, lrDate: e.target.value })} />
                </div>
                <div className="q-field">
                  <label>Transport</label>
                  <input className="q-input" value={form.transport} onChange={(e) => setForm({ ...form, transport: e.target.value })} required />
                </div>
                <div className="q-field">
                  <label>Supplier</label>
                  <input className="q-input" value={form.supplier} onChange={(e) => setForm({ ...form, supplier: e.target.value })} required />
                </div>
                <div className="q-field">
                  <label>From City</label>
                  <input className="q-input" value={form.fromCity} onChange={(e) => setForm({ ...form, fromCity: e.target.value })} />
                </div>
                <div className="q-field">
                  <label>Bundles</label>
                  <input type="number" className="q-input" value={form.bundles} onChange={(e) => setForm({ ...form, bundles: Number(e.target.value) })} />
                </div>
                <div className="q-field">
                  <label>Pieces</label>
                  <input type="number" className="q-input" value={form.pieces} onChange={(e) => setForm({ ...form, pieces: Number(e.target.value) })} />
                </div>
                <div className="q-field">
                  <label>Freight (₹)</label>
                  <input type="number" className="q-input" value={form.freight} onChange={(e) => setForm({ ...form, freight: Number(e.target.value) })} />
                </div>
              </div>
            </div>
            <div className="q-modal-footer">
              <button type="button" className="q-btn outline" onClick={() => setModalOpen(false)}>Close</button>
              <button type="submit" className="q-btn primary">Save LR</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

