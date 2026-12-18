import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Barcode, IndianRupee, Plus, Printer, X } from "lucide-react";
import { formatIndianNumber } from "../../utils/format";
import { useQuanto, type ProductRecord } from "../../store/quantoStore";

export const InventoryPricingPage: React.FC<{ mode: "items" | "pricing" | "barcode" }> = ({ mode }) => {
  const { state, updateProductPrice, addProduct, notify } = useQuanto();
  const navigate = useNavigate();

  const [increasePct, setIncreasePct] = useState(5);
  const [selectedBarcode, setSelectedBarcode] = useState<string>(state.products[0]?.barcode || "");
  const [labelQty, setLabelQty] = useState(6);
  const [modalOpen, setModalOpen] = useState(false);

  const [newProd, setNewProd] = useState<Omit<ProductRecord, "id">>({
    code: `SKU-${108 + state.products.length}`,
    barcode: `890410010${10 + state.products.length}`,
    name: "",
    productGroup: "Silk Sarees",
    brand: "Murugan Heritage",
    hsn: "50072010",
    gstPct: 5,
    cost: 4200,
    marginPct: 40,
    mrp: 6200,
    salePrice: 5880,
    stockQty: 20,
    minStock: 5,
    uom: "PCS",
    supplier: "Kanchi Weaver Co-op",
  });

  const handleBulkMarkup = () => {
    for (const p of state.products) {
      const nextMargin = Number((p.marginPct + increasePct).toFixed(1));
      const nextSale = Math.round(p.cost * (1 + nextMargin / 100));
      const nextMrp = Math.max(p.mrp, Math.ceil(nextSale / 50) * 50);
      updateProductPrice(p.id, p.cost, nextMargin, nextMrp, nextSale);
    }
    notify(`Applied +${increasePct}% margin across ${state.products.length} SKUs`, "success");
  };

  const selectedProduct = state.products.find((p) => p.barcode === selectedBarcode) || state.products[0];

  return (
    <div>
      <div className="q-box primary">
        <div className="q-box-header">
          <h4 className="q-box-title">
            <button className="q-btn outline sm" onClick={() => navigate("/submenusub_wh")}>
              <ArrowLeft size={14} />
            </button>
            {mode === "barcode" ? <Barcode size={17} color="#003d55" /> : <IndianRupee size={17} color="#003d55" />}
            {mode === "items"
              ? "Warehouse / Inventory Entry (GRN)"
              : mode === "pricing"
                ? "Warehouse / Product Pricing & Margin"
                : "Warehouse / Barcode Generation"}
          </h4>

          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            {mode === "pricing" && (
              <>
                <span style={{ fontSize: 12 }}>Increase Margin %:</span>
                <input
                  type="number"
                  className="q-input"
                  style={{ width: 70 }}
                  value={increasePct}
                  onChange={(e) => setIncreasePct(Number(e.target.value))}
                />
                <button className="q-btn warning sm" onClick={handleBulkMarkup}>Go!</button>
              </>
            )}
            <button className="q-btn primary sm" onClick={() => setModalOpen(true)}>
              <Plus size={14} /> Add GRN Item
            </button>
            {mode === "barcode" && (
              <button className="q-btn navy sm" onClick={() => window.print()}>
                <Printer size={14} /> Print Labels
              </button>
            )}
          </div>
        </div>

        <div className="q-box-body">
          {mode === "barcode" && selectedProduct && (
            <div style={{ marginBottom: 18, padding: 14, background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: 6 }}>
              <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", marginBottom: 14 }} className="no-print">
                <div>
                  <label style={{ fontSize: 11.5, fontWeight: 600, display: "block" }}>Select Item</label>
                  <select className="q-select" style={{ width: 280 }} value={selectedBarcode} onChange={(e) => setSelectedBarcode(e.target.value)}>
                    {state.products.map((p) => (
                      <option key={p.id} value={p.barcode}>{p.barcode} - {p.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: 11.5, fontWeight: 600, display: "block" }}>Label Copies</label>
                  <input type="number" min={1} max={24} className="q-input" style={{ width: 90 }} value={labelQty} onChange={(e) => setLabelQty(Number(e.target.value))} />
                </div>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(195px, 1fr))", gap: 10 }}>
                {Array.from({ length: labelQty }).map((_, idx) => (
                  <div
                    key={idx}
                    style={{
                      border: "1px dashed #94a3b8",
                      background: "#fff",
                      padding: "10px 12px",
                      borderRadius: 4,
                      textAlign: "center",
                    }}
                  >
                    <div style={{ fontSize: 10, fontWeight: 700, color: "#003d55" }}>SRI MURUGAN SILKS</div>
                    <div style={{ fontSize: 11.5, fontWeight: 600, margin: "2px 0" }}>{selectedProduct.name}</div>
                    {/* Visual barcode bars */}
                    <div style={{ display: "flex", justifyContent: "center", alignItems: "stretch", height: 34, gap: 1.5, margin: "6px 0" }}>
                      {selectedProduct.barcode.split("").map((ch, bi) => {
                        const w = (parseInt(ch, 10) % 3) + 1;
                        return <span key={bi} style={{ width: w, background: "#111", display: "inline-block" }} />;
                      })}
                      {selectedProduct.code.split("").map((ch, bi) => (
                        <span key={`c-${bi}`} style={{ width: (ch.charCodeAt(0) % 2) + 1, background: "#111", display: "inline-block" }} />
                      ))}
                    </div>
                    <div style={{ fontSize: 11, letterSpacing: 1.5, fontFamily: "monospace" }}>{selectedProduct.barcode}</div>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5, marginTop: 4, fontWeight: 700 }}>
                      <span>MRP ₹{formatIndianNumber(selectedProduct.mrp, 0)}</span>
                      <span style={{ color: "#00a65a" }}>Sale ₹{formatIndianNumber(selectedProduct.salePrice, 0)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="q-table-wrap">
            <table className="q-table">
              <thead>
                <tr>
                  <th>Barcode</th>
                  <th>Design / Code</th>
                  <th>Product</th>
                  <th>Group</th>
                  <th>HSN / GST</th>
                  <th style={{ textAlign: "right" }}>Cost (₹)</th>
                  <th style={{ textAlign: "right" }}>Mrgn %</th>
                  <th style={{ textAlign: "right" }}>Sale (₹)</th>
                  <th style={{ textAlign: "right" }}>MRP (₹)</th>
                  <th style={{ textAlign: "right" }}>Stock</th>
                  {mode === "pricing" && <th>Adjust</th>}
                </tr>
              </thead>
              <tbody>
                {state.products.map((p) => (
                  <tr key={p.id}>
                    <td style={{ fontFamily: "monospace", fontWeight: 600 }}>{p.barcode}</td>
                    <td>{p.code}</td>
                    <td style={{ fontWeight: 500 }}>{p.name}</td>
                    <td>{p.productGroup}</td>
                    <td>{p.hsn} ({p.gstPct}%)</td>
                    <td style={{ textAlign: "right" }}>{formatIndianNumber(p.cost, 2)}</td>
                    <td style={{ textAlign: "right" }}>{p.marginPct}%</td>
                    <td style={{ textAlign: "right", fontWeight: 600 }}>{formatIndianNumber(p.salePrice, 2)}</td>
                    <td style={{ textAlign: "right" }}>{formatIndianNumber(p.mrp, 2)}</td>
                    <td style={{ textAlign: "right" }}>{p.stockQty} {p.uom}</td>
                    {mode === "pricing" && (
                      <td>
                        <button
                          className="q-btn outline sm"
                          onClick={() => {
                            const nextSale = Math.round(p.salePrice * 1.02);
                            updateProductPrice(p.id, p.cost, Number((p.marginPct + 2).toFixed(1)), Math.max(p.mrp, nextSale), nextSale);
                          }}
                        >
                          +2%
                        </button>
                      </td>
                    )}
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
              if (!newProd.name.trim()) return;
              addProduct(newProd);
              setModalOpen(false);
            }}
          >
            <div className="q-modal-header">
              <span>Add GRN Inventory Item</span>
              <button type="button" onClick={() => setModalOpen(false)} style={{ background: "none", border: "none", color: "#fff", cursor: "pointer" }}>
                <X size={16} />
              </button>
            </div>
            <div className="q-modal-body">
              <div className="q-form-grid">
                <div className="q-field">
                  <label>Product Name</label>
                  <input className="q-input" value={newProd.name} onChange={(e) => setNewProd({ ...newProd, name: e.target.value })} required />
                </div>
                <div className="q-field">
                  <label>Design / Code</label>
                  <input className="q-input" value={newProd.code} onChange={(e) => setNewProd({ ...newProd, code: e.target.value })} required />
                </div>
                <div className="q-field">
                  <label>Barcode</label>
                  <input className="q-input" value={newProd.barcode} onChange={(e) => setNewProd({ ...newProd, barcode: e.target.value })} required />
                </div>
                <div className="q-field">
                  <label>Product Group</label>
                  <input className="q-input" value={newProd.productGroup} onChange={(e) => setNewProd({ ...newProd, productGroup: e.target.value })} />
                </div>
                <div className="q-field">
                  <label>Cost (₹)</label>
                  <input type="number" className="q-input" value={newProd.cost} onChange={(e) => setNewProd({ ...newProd, cost: Number(e.target.value) })} />
                </div>
                <div className="q-field">
                  <label>Sale Price (₹)</label>
                  <input type="number" className="q-input" value={newProd.salePrice} onChange={(e) => setNewProd({ ...newProd, salePrice: Number(e.target.value) })} />
                </div>
                <div className="q-field">
                  <label>MRP (₹)</label>
                  <input type="number" className="q-input" value={newProd.mrp} onChange={(e) => setNewProd({ ...newProd, mrp: Number(e.target.value) })} />
                </div>
                <div className="q-field">
                  <label>Qty</label>
                  <input type="number" className="q-input" value={newProd.stockQty} onChange={(e) => setNewProd({ ...newProd, stockQty: Number(e.target.value) })} />
                </div>
              </div>
            </div>
            <div className="q-modal-footer">
              <button type="button" className="q-btn outline" onClick={() => setModalOpen(false)}>Close</button>
              <button type="submit" className="q-btn primary">Save Item</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

