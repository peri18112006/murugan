import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Download, Plus, Truck, X } from "lucide-react";
import { exportRowsToCsv, formatIndianNumber } from "../../utils/format";
import { useQuanto, type CourierRecord } from "../../store/quantoStore";

export const CourierPage: React.FC = () => {
  const { state, addCourier, updateCourierStatus } = useQuanto();
  const navigate = useNavigate();

  const [query, setQuery] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<Omit<CourierRecord, "id">>({
    entryNo: `CR-2627-0${143 + state.couriers.length}`,
    type: "Inward",
    courierCompany: "Professional Couriers",
    mode: "Surface",
    status: "Received",
    receivedOn: "2026-12-07",
    supplier: "Kanchi Weaver Co-op",
    lrCount: 1,
    bundles: 2,
    invoices: 1,
    weightKg: 14.5,
    amount: 950,
    isHold: false,
    ewayBillNo: "",
  });

  const filtered = state.couriers.filter(
    (c) =>
      c.entryNo.toLowerCase().includes(query.toLowerCase()) ||
      c.supplier.toLowerCase().includes(query.toLowerCase()) ||
      c.courierCompany.toLowerCase().includes(query.toLowerCase())
  );

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    addCourier(form);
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
            <Truck size={17} color="#003d55" />
            Warehouse / Courier
          </h4>
          <div style={{ display: "flex", gap: 8 }}>
            <input
              className="q-input"
              style={{ width: 220 }}
              placeholder="Search entry, supplier, courier..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <button className="q-btn primary sm" onClick={() => setModalOpen(true)}>
              <Plus size={14} /> Create
            </button>
            <button
              className="q-btn outline sm"
              onClick={() =>
                exportRowsToCsv(
                  "couriers.csv",
                  ["Entry No", "Type", "Courier Company", "Mode", "Supplier", "Bundles", "Weight Kg", "Amount", "Status"],
                  filtered.map((c) => [c.entryNo, c.type, c.courierCompany, c.mode, c.supplier, c.bundles, c.weightKg, c.amount, c.status])
                )
              }
            >
              <Download size={14} /> Export
            </button>
          </div>
        </div>

        <div className="q-box-body">
          <div className="q-table-wrap">
            <table className="q-table">
              <thead>
                <tr>
                  <th>Entry No</th>
                  <th>Type</th>
                  <th>Courier Company</th>
                  <th>Mode</th>
                  <th>Received On</th>
                  <th>Supplier</th>
                  <th style={{ textAlign: "right" }}>LR / Bundles</th>
                  <th style={{ textAlign: "right" }}>Weight (Kg)</th>
                  <th style={{ textAlign: "right" }}>T.Amount (₹)</th>
                  <th>EWB No</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((c) => (
                  <tr key={c.id}>
                    <td style={{ fontWeight: 600 }}>{c.entryNo}</td>
                    <td>{c.type}</td>
                    <td>{c.courierCompany}</td>
                    <td>{c.mode}</td>
                    <td>{c.receivedOn}</td>
                    <td>{c.supplier}</td>
                    <td style={{ textAlign: "right" }}>{c.lrCount} / {c.bundles}</td>
                    <td style={{ textAlign: "right" }}>{c.weightKg}</td>
                    <td style={{ textAlign: "right" }}>{formatIndianNumber(c.amount, 2)}</td>
                    <td>{c.ewayBillNo || "-"}</td>
                    <td>
                      <span className={`status-pill ${c.status === "Completed" ? "green" : c.status === "Hold" ? "red" : "blue"}`}>
                        {c.status}
                      </span>
                    </td>
                    <td>
                      <select
                        className="q-select"
                        style={{ width: 110, padding: "3px 6px" }}
                        value={c.status}
                        onChange={(e) => updateCourierStatus(c.id, e.target.value as CourierRecord["status"])}
                      >
                        <option value="Received">Received</option>
                        <option value="Working">Working</option>
                        <option value="Completed">Completed</option>
                        <option value="Hold">Hold</option>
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
              <span>New Courier Entry</span>
              <button type="button" onClick={() => setModalOpen(false)} style={{ background: "none", border: "none", color: "#fff", cursor: "pointer" }}>
                <X size={16} />
              </button>
            </div>
            <div className="q-modal-body">
              <div className="q-form-grid">
                <div className="q-field">
                  <label>Entry No</label>
                  <input className="q-input" value={form.entryNo} onChange={(e) => setForm({ ...form, entryNo: e.target.value })} required />
                </div>
                <div className="q-field">
                  <label>Type of Courier</label>
                  <select className="q-select" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as "Inward" | "Outward" })}>
                    <option value="Inward">Inward</option>
                    <option value="Outward">Outward</option>
                  </select>
                </div>
                <div className="q-field">
                  <label>Courier Company</label>
                  <input className="q-input" value={form.courierCompany} onChange={(e) => setForm({ ...form, courierCompany: e.target.value })} required />
                </div>
                <div className="q-field">
                  <label>Mode</label>
                  <select className="q-select" value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value as CourierRecord["mode"] })}>
                    <option value="Surface">Surface</option>
                    <option value="Air">Air</option>
                    <option value="Express">Express</option>
                  </select>
                </div>
                <div className="q-field">
                  <label>Supplier</label>
                  <input className="q-input" value={form.supplier} onChange={(e) => setForm({ ...form, supplier: e.target.value })} required />
                </div>
                <div className="q-field">
                  <label>Received On</label>
                  <input type="date" className="q-input" value={form.receivedOn} onChange={(e) => setForm({ ...form, receivedOn: e.target.value })} />
                </div>
                <div className="q-field">
                  <label>No Of Bundles</label>
                  <input type="number" className="q-input" value={form.bundles} onChange={(e) => setForm({ ...form, bundles: Number(e.target.value) })} />
                </div>
                <div className="q-field">
                  <label>Weight (Kg)</label>
                  <input type="number" step="0.1" className="q-input" value={form.weightKg} onChange={(e) => setForm({ ...form, weightKg: Number(e.target.value) })} />
                </div>
                <div className="q-field">
                  <label>T.Amount (₹)</label>
                  <input type="number" className="q-input" value={form.amount} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} />
                </div>
                <div className="q-field">
                  <label>EWB No</label>
                  <input className="q-input" value={form.ewayBillNo} onChange={(e) => setForm({ ...form, ewayBillNo: e.target.value })} />
                </div>
              </div>
            </div>
            <div className="q-modal-footer">
              <button type="button" className="q-btn outline" onClick={() => setModalOpen(false)}>Close</button>
              <button type="submit" className="q-btn primary">Save Courier</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

