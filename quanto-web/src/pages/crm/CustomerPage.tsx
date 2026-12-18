import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Download, Plus, Users, Wallet, X } from "lucide-react";
import { exportRowsToCsv, formatIndianNumber } from "../../utils/format";
import { validateGstinFormat } from "../../utils/gstValidation";
import { useQuanto, type CustomerRecord } from "../../store/quantoStore";

export const CustomerPage: React.FC = () => {
  const { state, addCustomer, collectCustomerPayment } = useQuanto();
  const navigate = useNavigate();

  const [query, setQuery] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [payTarget, setPayTarget] = useState<CustomerRecord | null>(null);
  const [payAmount, setPayAmount] = useState<number>(0);
  const [payMode, setPayMode] = useState<"cash" | "card" | "upi" | "bank">("upi");

  const [form, setForm] = useState<Omit<CustomerRecord, "id">>({
    code: `C-${10110 + state.customers.length}`,
    type: "Retail",
    name: "",
    mobile: "",
    email: "",
    city: "Madurai",
    gstin: "",
    loyaltyCardNo: `SVS-CARD-${2000 + state.customers.length}`,
    loyaltyPoints: 100,
    creditLimit: 0,
    creditBalance: 0,
    totalSpent: 0,
  });

  const filtered = state.customers.filter(
    (c) =>
      c.name.toLowerCase().includes(query.toLowerCase()) ||
      c.mobile.includes(query) ||
      c.city.toLowerCase().includes(query.toLowerCase())
  );

  const handleCollect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget || payAmount <= 0) return;
    await collectCustomerPayment(payTarget.id, payAmount, payMode);
    setPayTarget(null);
  };

  return (
    <div>
      <div className="q-box primary">
        <div className="q-box-header">
          <h4 className="q-box-title">
            <button className="q-btn outline sm" onClick={() => navigate("/submenusub_crm")}>
              <ArrowLeft size={14} />
            </button>
            <Users size={17} color="#003d55" />
            CRM / Customer Master & Credit Collection
          </h4>
          <div style={{ display: "flex", gap: 8 }}>
            <input className="q-input" style={{ width: 220 }} placeholder="Search name, mobile, city..." value={query} onChange={(e) => setQuery(e.target.value)} />
            <button className="q-btn primary sm" onClick={() => setModalOpen(true)}>
              <Plus size={14} /> New Customer
            </button>
            <button
              className="q-btn outline sm"
              onClick={() =>
                exportRowsToCsv(
                  "customers.csv",
                  ["Code", "Type", "Name", "Mobile", "City", "Card No", "Loyalty Points", "Credit Limit", "Credit Balance"],
                  filtered.map((c) => [c.code, c.type, c.name, c.mobile, c.city, c.loyaltyCardNo, c.loyaltyPoints, c.creditLimit, c.creditBalance])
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
                  <th>Code</th>
                  <th>Type</th>
                  <th>Customer Name</th>
                  <th>Mobile Number</th>
                  <th>City</th>
                  <th style={{ textAlign: "right" }}>Points</th>
                  <th style={{ textAlign: "right" }}>Credit Limit (₹)</th>
                  <th style={{ textAlign: "right" }}>Credit Balance (₹)</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((c) => (
                  <tr key={c.id}>
                    <td style={{ fontWeight: 600 }}>{c.code}</td>
                    <td><span className={`status-pill ${c.type === "VIP" ? "amber" : c.type === "Wholesale" ? "blue" : "green"}`}>{c.type}</span></td>
                    <td style={{ fontWeight: 500 }}>{c.name}</td>
                    <td>{c.mobile}</td>
                    <td>{c.city}</td>
                    <td style={{ textAlign: "right", fontWeight: 600 }}>{c.loyaltyPoints}</td>
                    <td style={{ textAlign: "right" }}>{formatIndianNumber(c.creditLimit, 0)}</td>
                    <td style={{ textAlign: "right", fontWeight: 700, color: c.creditBalance > 0 ? "#b91c1c" : "#15803d" }}>
                      {formatIndianNumber(c.creditBalance, 2)}
                    </td>
                    <td>
                      {c.creditBalance > 0 ? (
                        <button
                          className="q-btn success sm"
                          onClick={() => {
                            setPayTarget(c);
                            setPayAmount(c.creditBalance);
                          }}
                        >
                          <Wallet size={12} /> Collect
                        </button>
                      ) : (
                        <span style={{ color: "#94a3b8", fontSize: 11.5 }}>Settled</span>
                      )}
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
              const gstCheck = validateGstinFormat(form.gstin, false);
              if (!gstCheck.valid) {
                window.alert(gstCheck.error);
                return;
              }
              addCustomer({ ...form, gstin: gstCheck.normalized });
              setModalOpen(false);
            }}
          >
            <div className="q-modal-header">
              <span>Register Customer</span>
              <button type="button" onClick={() => setModalOpen(false)} style={{ background: "none", border: "none", color: "#fff", cursor: "pointer" }}>
                <X size={16} />
              </button>
            </div>
            <div className="q-modal-body">
              <div className="q-form-grid">
                <div className="q-field">
                  <label>Customer Name</label>
                  <input className="q-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
                </div>
                <div className="q-field">
                  <label>Mobile Number</label>
                  <input className="q-input" value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} required />
                </div>
                <div className="q-field">
                  <label>Customer Type</label>
                  <select className="q-select" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as CustomerRecord["type"] })}>
                    <option value="Retail">Retail</option>
                    <option value="VIP">VIP</option>
                    <option value="Wholesale">Wholesale</option>
                  </select>
                </div>
                <div className="q-field">
                  <label>City</label>
                  <input className="q-input" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
                </div>
                <div className="q-field">
                  <label>GSTIN (Optional)</label>
                  <input className="q-input" value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value })} />
                </div>
                <div className="q-field">
                  <label>Credit Limit (₹)</label>
                  <input type="number" className="q-input" value={form.creditLimit} onChange={(e) => setForm({ ...form, creditLimit: Number(e.target.value) })} />
                </div>
              </div>
            </div>
            <div className="q-modal-footer">
              <button type="button" className="q-btn outline" onClick={() => setModalOpen(false)}>Close</button>
              <button type="submit" className="q-btn primary">Save Customer</button>
            </div>
          </form>
        </div>
      )}

      {payTarget && (
        <div className="q-modal-backdrop" onClick={() => setPayTarget(null)}>
          <form className="q-modal" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()} onSubmit={handleCollect}>
            <div className="q-modal-header">
              <span>Collect Customer Payment</span>
              <button type="button" onClick={() => setPayTarget(null)} style={{ background: "none", border: "none", color: "#fff", cursor: "pointer" }}>
                <X size={16} />
              </button>
            </div>
            <div className="q-modal-body">
              <div style={{ marginBottom: 12, fontSize: 13 }}>
                Customer: <b>{payTarget.name}</b><br />
                Outstanding Credit: <b style={{ color: "#b91c1c" }}>₹ {formatIndianNumber(payTarget.creditBalance, 2)}</b>
              </div>
              <div className="q-form-grid">
                <div className="q-field">
                  <label>Amount (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    max={payTarget.creditBalance}
                    min={1}
                    className="q-input"
                    value={payAmount}
                    onChange={(e) => setPayAmount(Number(e.target.value))}
                    required
                  />
                </div>
                <div className="q-field">
                  <label>Payment Mode</label>
                  <select className="q-select" value={payMode} onChange={(e) => setPayMode(e.target.value as "cash" | "card" | "upi" | "bank")}>
                    <option value="upi">UPI</option>
                    <option value="cash">Cash</option>
                    <option value="card">Card</option>
                    <option value="bank">Bank Transfer</option>
                  </select>
                </div>
              </div>
            </div>
            <div className="q-modal-footer">
              <button type="button" className="q-btn outline" onClick={() => setPayTarget(null)}>Cancel</button>
              <button type="submit" className="q-btn success">Confirm Collection</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
