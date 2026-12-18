import React, { useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, Download, Layers, Plus, X } from "lucide-react";
import { MODULE_CATALOG } from "../data/menuCatalog";
import { QUANTO_ROUTES } from "../data/routesCatalog";
import { exportRowsToCsv, formatIndianNumber } from "../utils/format";
import { useQuanto } from "../store/quantoStore";

interface GenericRow {
  id: string;
  docNo: string;
  date: string;
  party: string;
  category: string;
  qty: number;
  amount: number;
  status: string;
}

export const ModuleWorkspacePage: React.FC = () => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { state, notify } = useQuanto();

  const routeMeta = useMemo(
    () =>
      QUANTO_ROUTES.find(
        (r) => r.url.toLowerCase() === pathname.toLowerCase() || `/${r.state}`.toLowerCase() === pathname.toLowerCase()
      ),
    [pathname]
  );

  const parentModule = useMemo(
    () =>
      MODULE_CATALOG.find((m) =>
        m.items.some((it) => it.route.toLowerCase() === pathname.toLowerCase())
      ),
    [pathname]
  );

  const screenTitle = useMemo(() => {
    const item = parentModule?.items.find((it) => it.route.toLowerCase() === pathname.toLowerCase());
    if (item && parentModule) return `${parentModule.title} / ${item.title}`;
    if (routeMeta) return `Quanto / ${routeMeta.state}`;
    return `Quanto / ${pathname.replace(/^\//, "") || "Workspace"}`;
  }, [parentModule, routeMeta, pathname]);

  const [query, setQuery] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [extraRows, setExtraRows] = useState<Record<string, GenericRow[]>>({});
  const [form, setForm] = useState({
    docNo: `QT-${Math.floor(1000 + Math.random() * 8999)}`,
    date: state.locationInfo.billingDate,
    party: "SRI MURUGAN SILKS",
    category: parentModule?.title || "General",
    qty: 12,
    amount: 48500,
    status: "Active",
  });

  const baseRows: GenericRow[] = useMemo(() => {
    const key = pathname;
    const seed: GenericRow[] = state.products.slice(0, 5).map((p, idx) => ({
      id: `${key}-${p.id}`,
      docNo: `${(routeMeta?.state || "QT").slice(0, 4).toUpperCase()}-2627-0${idx + 1}`,
      date: state.locationInfo.billingDate,
      party: p.supplier,
      category: p.productGroup,
      qty: p.stockQty,
      amount: p.salePrice * Math.min(p.stockQty, 5),
      status: idx % 2 === 0 ? "Completed" : "Open",
    }));
    return [...(extraRows[key] || []), ...seed];
  }, [pathname, extraRows, state.products, state.locationInfo.billingDate, routeMeta]);

  const filtered = baseRows.filter(
    (r) =>
      r.docNo.toLowerCase().includes(query.toLowerCase()) ||
      r.party.toLowerCase().includes(query.toLowerCase()) ||
      r.category.toLowerCase().includes(query.toLowerCase())
  );

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const row: GenericRow = { ...form, id: `ROW-${Date.now()}` };
    setExtraRows((prev) => ({
      ...prev,
      [pathname]: [row, ...(prev[pathname] || [])],
    }));
    setModalOpen(false);
    notify(`${row.docNo} saved to ${screenTitle}`, "success");
  };

  return (
    <div>
      <div className="q-box primary">
        <div className="q-box-header">
          <h4 className="q-box-title">
            <button
              className="q-btn outline sm"
              onClick={() => navigate(parentModule?.route || "/submenusub_wh")}
            >
              <ArrowLeft size={14} />
            </button>
            <Layers size={17} color="#003d55" />
            {screenTitle}
          </h4>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <input
              className="q-input"
              style={{ width: 210 }}
              placeholder="Filter records..."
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
                  `${routeMeta?.state || "export"}.csv`,
                  ["Ref No", "Date", "Party / Source", "Category", "Qty", "Amount", "Status"],
                  filtered.map((r) => [r.docNo, r.date, r.party, r.category, r.qty, r.amount, r.status])
                )
              }
            >
              <Download size={14} /> Export
            </button>
          </div>
        </div>

        <div className="q-box-body">
          {routeMeta && (
            <div style={{ fontSize: 11.5, color: "#64748b", marginBottom: 10 }}>
              State: <code>{routeMeta.state}</code> &nbsp;|&nbsp; Controller: <code>{routeMeta.controller || "InlineController"}</code> &nbsp;|&nbsp; Template: <code>{routeMeta.templateUrl}</code>
            </div>
          )}

          <div className="q-table-wrap">
            <table className="q-table">
              <thead>
                <tr>
                  <th>Reference No</th>
                  <th>Date</th>
                  <th>Party / Entity</th>
                  <th>Group / Category</th>
                  <th style={{ textAlign: "right" }}>Qty</th>
                  <th style={{ textAlign: "right" }}>Amount (₹)</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r.id}>
                    <td style={{ fontWeight: 600 }}>{r.docNo}</td>
                    <td>{r.date}</td>
                    <td>{r.party}</td>
                    <td>{r.category}</td>
                    <td style={{ textAlign: "right" }}>{r.qty}</td>
                    <td style={{ textAlign: "right", fontWeight: 600 }}>{formatIndianNumber(r.amount, 2)}</td>
                    <td>
                      <span className={`status-pill ${r.status === "Completed" || r.status === "Active" ? "green" : "blue"}`}>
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

      {modalOpen && (
        <div className="q-modal-backdrop" onClick={() => setModalOpen(false)}>
          <form className="q-modal" onClick={(e) => e.stopPropagation()} onSubmit={handleAdd}>
            <div className="q-modal-header">
              <span>New Record — {screenTitle}</span>
              <button type="button" onClick={() => setModalOpen(false)} style={{ background: "none", border: "none", color: "#fff", cursor: "pointer" }}>
                <X size={16} />
              </button>
            </div>
            <div className="q-modal-body">
              <div className="q-form-grid">
                <div className="q-field">
                  <label>Reference No</label>
                  <input className="q-input" value={form.docNo} onChange={(e) => setForm({ ...form, docNo: e.target.value })} required />
                </div>
                <div className="q-field">
                  <label>Date</label>
                  <input type="date" className="q-input" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
                </div>
                <div className="q-field">
                  <label>Party / Entity</label>
                  <input className="q-input" value={form.party} onChange={(e) => setForm({ ...form, party: e.target.value })} required />
                </div>
                <div className="q-field">
                  <label>Category</label>
                  <input className="q-input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
                </div>
                <div className="q-field">
                  <label>Qty</label>
                  <input type="number" className="q-input" value={form.qty} onChange={(e) => setForm({ ...form, qty: Number(e.target.value) })} />
                </div>
                <div className="q-field">
                  <label>Amount (₹)</label>
                  <input type="number" className="q-input" value={form.amount} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} />
                </div>
              </div>
            </div>
            <div className="q-modal-footer">
              <button type="button" className="q-btn outline" onClick={() => setModalOpen(false)}>Close</button>
              <button type="submit" className="q-btn primary">Save</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

