import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, BookOpen, Download, Plus, X } from "lucide-react";
import { exportRowsToCsv, formatIndianNumber } from "../../utils/format";
import { validateGstinFormat } from "../../utils/gstValidation";
import { useQuanto, type LedgerRecord } from "../../store/quantoStore";

export const LedgerFinancePage: React.FC<{ title?: string }> = ({ title = "Finance / Manage Ledger" }) => {
  const { state, addLedger } = useQuanto();
  const navigate = useNavigate();

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<Omit<LedgerRecord, "id">>({
    code: `L-${105 + state.ledgers.length}`,
    name: "",
    group: "Sundry Creditors",
    mode: "Supplier",
    gstNo: "",
    openingBalance: 0,
    balanceType: "Cr",
    city: "Madurai",
  });

  const totalDr = state.ledgers.filter((l) => l.balanceType === "Dr").reduce((a, b) => a + b.openingBalance, 0);
  const totalCr = state.ledgers.filter((l) => l.balanceType === "Cr").reduce((a, b) => a + b.openingBalance, 0);

  return (
    <div>
      <div className="q-box primary">
        <div className="q-box-header">
          <h4 className="q-box-title">
            <button className="q-btn outline sm" onClick={() => navigate("/submenusub_fin")}>
              <ArrowLeft size={14} />
            </button>
            <BookOpen size={17} color="#003d55" />
            {title}
          </h4>
          <div style={{ display: "flex", gap: 8 }}>
            <button className="q-btn primary sm" onClick={() => setModalOpen(true)}>
              <Plus size={14} /> Create Ledger
            </button>
            <button
              className="q-btn outline sm"
              onClick={() =>
                exportRowsToCsv(
                  "ledgers.csv",
                  ["Code", "Name", "Group", "Mode", "GST No", "City", "Balance", "Dr/Cr"],
                  state.ledgers.map((l) => [l.code, l.name, l.group, l.mode, l.gstNo, l.city, l.openingBalance, l.balanceType])
                )
              }
            >
              <Download size={14} /> Export
            </button>
          </div>
        </div>

        <div className="q-box-body">
          <div style={{ display: "flex", gap: 16, marginBottom: 14, flexWrap: "wrap" }}>
            <div style={{ padding: "8px 14px", background: "#f0fdf4", border: "1px solid #bbf7d0", borderRadius: 4 }}>
              Total Debit (Dr): <b>₹ {formatIndianNumber(totalDr, 2)}</b>
            </div>
            <div style={{ padding: "8px 14px", background: "#eff6ff", border: "1px solid #bfdbfe", borderRadius: 4 }}>
              Total Credit (Cr): <b>₹ {formatIndianNumber(totalCr, 2)}</b>
            </div>
          </div>

          <div className="q-table-wrap">
            <table className="q-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Name</th>
                  <th>Account Group</th>
                  <th>Mode</th>
                  <th>GST No</th>
                  <th>City</th>
                  <th style={{ textAlign: "right" }}>Balance (₹)</th>
                  <th>Type</th>
                </tr>
              </thead>
              <tbody>
                {state.ledgers.map((l) => (
                  <tr key={l.id}>
                    <td style={{ fontWeight: 600 }}>{l.code}</td>
                    <td style={{ fontWeight: 500 }}>{l.name}</td>
                    <td>{l.group}</td>
                    <td><span className="status-pill blue">{l.mode}</span></td>
                    <td>{l.gstNo || "-"}</td>
                    <td>{l.city}</td>
                    <td style={{ textAlign: "right", fontWeight: 600 }}>{formatIndianNumber(l.openingBalance, 2)}</td>
                    <td>
                      <span className={`status-pill ${l.balanceType === "Dr" ? "green" : "amber"}`}>
                        {l.balanceType}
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
          <form
            className="q-modal"
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              if (!form.name.trim()) return;
              const gstCheck = validateGstinFormat(form.gstNo, false);
              if (!gstCheck.valid) {
                window.alert(gstCheck.error);
                return;
              }
              addLedger({ ...form, gstNo: gstCheck.normalized });
              setModalOpen(false);
            }}
          >
            <div className="q-modal-header">
              <span>Create Account Ledger</span>
              <button type="button" onClick={() => setModalOpen(false)} style={{ background: "none", border: "none", color: "#fff", cursor: "pointer" }}>
                <X size={16} />
              </button>
            </div>
            <div className="q-modal-body">
              <div className="q-form-grid">
                <div className="q-field">
                  <label>Ledger Name</label>
                  <input className="q-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
                </div>
                <div className="q-field">
                  <label>Group</label>
                  <select className="q-select" value={form.group} onChange={(e) => setForm({ ...form, group: e.target.value as LedgerRecord["group"] })}>
                    <option value="Sundry Creditors">Sundry Creditors</option>
                    <option value="Sundry Debtors">Sundry Debtors</option>
                    <option value="Bank Accounts">Bank Accounts</option>
                    <option value="Cash-in-Hand">Cash-in-Hand</option>
                    <option value="Indirect Expenses">Indirect Expenses</option>
                  </select>
                </div>
                <div className="q-field">
                  <label>Mode</label>
                  <select className="q-select" value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value as LedgerRecord["mode"] })}>
                    <option value="Supplier">Supplier</option>
                    <option value="Customer">Customer</option>
                    <option value="Bank">Bank</option>
                    <option value="Expense">Expense</option>
                  </select>
                </div>
                <div className="q-field">
                  <label>GST No</label>
                  <input className="q-input" value={form.gstNo} onChange={(e) => setForm({ ...form, gstNo: e.target.value })} />
                </div>
                <div className="q-field">
                  <label>Opening Balance (₹)</label>
                  <input type="number" className="q-input" value={form.openingBalance} onChange={(e) => setForm({ ...form, openingBalance: Number(e.target.value) })} />
                </div>
                <div className="q-field">
                  <label>Dr / Cr</label>
                  <select className="q-select" value={form.balanceType} onChange={(e) => setForm({ ...form, balanceType: e.target.value as "Dr" | "Cr" })}>
                    <option value="Dr">Dr</option>
                    <option value="Cr">Cr</option>
                  </select>
                </div>
              </div>
            </div>
            <div className="q-modal-footer">
              <button type="button" className="q-btn outline" onClick={() => setModalOpen(false)}>Close</button>
              <button type="submit" className="q-btn primary">Save Ledger</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

