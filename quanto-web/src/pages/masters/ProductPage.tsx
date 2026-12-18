import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Download, Plus, Shirt, X } from "lucide-react";
import { exportRowsToCsv, formatIndianNumber } from "../../utils/format";
import { useQuanto, type ProductRecord } from "../../store/quantoStore";

export const ProductPage: React.FC<{ title?: string }> = ({ title = "Master / Products" }) => {
  const { state, addProduct } = useQuanto();
  const navigate = useNavigate();

  const [query, setQuery] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<Omit<ProductRecord, "id">>({
    code: `PRD-${110 + state.products.length}`,
    barcode: `890410010${20 + state.products.length}`,
    name: "",
    productGroup: "Silk Sarees",
    brand: "Murugan Heritage",
    hsn: "50072010",
    gstPct: 5,
    cost: 3500,
    marginPct: 40,
    mrp: 5200,
    salePrice: 4900,
    stockQty: 25,
    minStock: 8,
    uom: "PCS",
    supplier: "Kanchi Weaver Co-op",
  });

  const filtered = state.products.filter(
    (p) =>
      p.name.toLowerCase().includes(query.toLowerCase()) ||
      p.code.toLowerCase().includes(query.toLowerCase()) ||
      p.productGroup.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div>
      <div className="q-box primary">
        <div className="q-box-header">
          <h4 className="q-box-title">
            <button className="q-btn outline sm" onClick={() => navigate("/submenusub_pro")}>
              <ArrowLeft size={14} />
            </button>
            <Shirt size={17} color="#003d55" />
            {title}
          </h4>
          <div style={{ display: "flex", gap: 8 }}>
            <input className="q-input" style={{ width: 220 }} placeholder="Search product, code, group..." value={query} onChange={(e) => setQuery(e.target.value)} />
            <button className="q-btn primary sm" onClick={() => setModalOpen(true)}>
              <Plus size={14} /> Add Product
            </button>
            <button
              className="q-btn outline sm"
              onClick={() =>
                exportRowsToCsv(
                  "products.csv",
                  ["Code", "Barcode", "Name", "Group", "Brand", "HSN", "GST %", "Cost", "Sale Price", "MRP", "Stock"],
                  filtered.map((p) => [p.code, p.barcode, p.name, p.productGroup, p.brand, p.hsn, p.gstPct, p.cost, p.salePrice, p.mrp, p.stockQty])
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
                  <th>Barcode</th>
                  <th>Name</th>
                  <th>Product Group</th>
                  <th>Brand</th>
                  <th>HSN</th>
                  <th style={{ textAlign: "right" }}>GST %</th>
                  <th style={{ textAlign: "right" }}>Cost (₹)</th>
                  <th style={{ textAlign: "right" }}>Sale Price (₹)</th>
                  <th style={{ textAlign: "right" }}>MRP (₹)</th>
                  <th style={{ textAlign: "right" }}>Stock / Min</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => (
                  <tr key={p.id}>
                    <td style={{ fontWeight: 600 }}>{p.code}</td>
                    <td style={{ fontFamily: "monospace" }}>{p.barcode}</td>
                    <td style={{ fontWeight: 500 }}>{p.name}</td>
                    <td>{p.productGroup}</td>
                    <td>{p.brand}</td>
                    <td>{p.hsn}</td>
                    <td style={{ textAlign: "right" }}>{p.gstPct}%</td>
                    <td style={{ textAlign: "right" }}>{formatIndianNumber(p.cost, 2)}</td>
                    <td style={{ textAlign: "right", fontWeight: 600 }}>{formatIndianNumber(p.salePrice, 2)}</td>
                    <td style={{ textAlign: "right" }}>{formatIndianNumber(p.mrp, 2)}</td>
                    <td style={{ textAlign: "right" }}>
                      <span className={`status-pill ${p.stockQty <= p.minStock ? "red" : "green"}`}>
                        {p.stockQty} / {p.minStock}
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
              addProduct(form);
              setModalOpen(false);
            }}
          >
            <div className="q-modal-header">
              <span>Create Product Master</span>
              <button type="button" onClick={() => setModalOpen(false)} style={{ background: "none", border: "none", color: "#fff", cursor: "pointer" }}>
                <X size={16} />
              </button>
            </div>
            <div className="q-modal-body">
              <div className="q-form-grid">
                <div className="q-field">
                  <label>Name</label>
                  <input className="q-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
                </div>
                <div className="q-field">
                  <label>Code</label>
                  <input className="q-input" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} required />
                </div>
                <div className="q-field">
                  <label>Product Group</label>
                  <input className="q-input" value={form.productGroup} onChange={(e) => setForm({ ...form, productGroup: e.target.value })} />
                </div>
                <div className="q-field">
                  <label>Brand</label>
                  <input className="q-input" value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} />
                </div>
                <div className="q-field">
                  <label>HSN</label>
                  <input className="q-input" value={form.hsn} onChange={(e) => setForm({ ...form, hsn: e.target.value })} />
                </div>
                <div className="q-field">
                  <label>GST %</label>
                  <input type="number" className="q-input" value={form.gstPct} onChange={(e) => setForm({ ...form, gstPct: Number(e.target.value) })} />
                </div>
                <div className="q-field">
                  <label>Cost (₹)</label>
                  <input type="number" className="q-input" value={form.cost} onChange={(e) => setForm({ ...form, cost: Number(e.target.value) })} />
                </div>
                <div className="q-field">
                  <label>Sale Price (₹)</label>
                  <input type="number" className="q-input" value={form.salePrice} onChange={(e) => setForm({ ...form, salePrice: Number(e.target.value) })} />
                </div>
              </div>
            </div>
            <div className="q-modal-footer">
              <button type="button" className="q-btn outline" onClick={() => setModalOpen(false)}>Close</button>
              <button type="submit" className="q-btn primary">Save Product</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

