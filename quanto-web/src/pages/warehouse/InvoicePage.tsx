import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, FileText, Plus, Trash2 } from "lucide-react";
import { formatIndianNumber } from "../../utils/format";
import { useQuanto } from "../../store/quantoStore";

interface InvoiceLine {
  id: string;
  entryType: "Bill Value" | "Tax" | "Discount" | "Insurance" | "Courier" | "Packing" | "Freight" | "Rounding";
  amountOn: number;
  discountPct: number;
  taxPct: number;
}

export const InvoicePage: React.FC<{ title?: string }> = ({ title = "Warehouse / Invoice" }) => {
  const { state, addInvoice } = useQuanto();
  const navigate = useNavigate();

  const [invoiceNo, setInvoiceNo] = useState(`SVS/INV/${201 + state.invoices.length}`);
  const [invoiceDate, setInvoiceDate] = useState("2026-12-07");
  const [lrNo, setLrNo] = useState(state.lrEntries[0]?.lrNo || "LR-88412");
  const [supplier, setSupplier] = useState("Kanchi Weaver Co-op");
  const [supplierGstin, setSupplierGstin] = useState("33AAACK4512F1Z8");
  const [pieces, setPieces] = useState(80);
  const [bundles, setBundles] = useState(2);
  const [lrExpense, setLrExpense] = useState(1250);
  const [interstate, setInterstate] = useState(false);
  const [creditNote, setCreditNote] = useState(false);

  const [lines, setLines] = useState<InvoiceLine[]>([
    { id: "1", entryType: "Bill Value", amountOn: 240000, discountPct: 3, taxPct: 5 },
    { id: "2", entryType: "Packing", amountOn: 1500, discountPct: 0, taxPct: 5 },
  ]);

  const totals = useMemo(() => {
    let base = 0;
    let discount = 0;
    let tax = 0;
    for (const l of lines) {
      const d = (l.amountOn * l.discountPct) / 100;
      const taxable = l.entryType === "Discount" ? -l.amountOn : l.amountOn - d;
      const t = (taxable * l.taxPct) / 100;
      base += l.entryType === "Discount" ? 0 : l.amountOn;
      discount += l.entryType === "Discount" ? l.amountOn : d;
      tax += t;
    }
    const gross = base - discount + tax + lrExpense;
    const net = Math.round(gross);
    const rounding = Number((net - gross).toFixed(2));
    return { base, discount, tax, gross, rounding, net };
  }, [lines, lrExpense]);

  const addLine = () => {
    setLines((prev) => [
      ...prev,
      { id: String(Date.now()), entryType: "Bill Value", amountOn: 25000, discountPct: 0, taxPct: 5 },
    ]);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    addInvoice({
      invoiceNo,
      invoiceDate,
      lrNo,
      supplier,
      supplierGstin,
      pieces,
      bundles,
      baseAmount: totals.base,
      discount: totals.discount,
      taxCharges: totals.tax,
      lrExpense,
      rounding: totals.rounding,
      netAmount: totals.net,
      status: "Draft",
      interstate,
      creditNote,
    });
  };

  return (
    <div>
      <div className="q-box primary">
        <div className="q-box-header">
          <h4 className="q-box-title">
            <button className="q-btn outline sm" onClick={() => navigate("/submenusub_wh")}>
              <ArrowLeft size={14} />
            </button>
            <FileText size={17} color="#003d55" />
            {title} (33AABCS1429B1Z1 &rarr; {supplierGstin})
          </h4>
          <button className="q-btn outline sm" onClick={() => navigate("/LRInvoiceItems")}>
            Proceed to Inventory Entry (GRN)
          </button>
        </div>

        <div className="q-box-body">
          <form onSubmit={handleSave} style={{ marginBottom: 18 }}>
            <div className="q-form-grid" style={{ marginBottom: 12 }}>
              <div className="q-field">
                <label>Supplier</label>
                <input className="q-input" value={supplier} onChange={(e) => setSupplier(e.target.value)} required />
              </div>
              <div className="q-field">
                <label>Supplier GSTIN</label>
                <input className="q-input" value={supplierGstin} onChange={(e) => setSupplierGstin(e.target.value)} />
              </div>
              <div className="q-field">
                <label>Invoice No</label>
                <input className="q-input" value={invoiceNo} onChange={(e) => setInvoiceNo(e.target.value)} required />
              </div>
              <div className="q-field">
                <label>Invoice Date</label>
                <input type="date" className="q-input" value={invoiceDate} onChange={(e) => setInvoiceDate(e.target.value)} />
              </div>
              <div className="q-field">
                <label>LR No</label>
                <select className="q-select" value={lrNo} onChange={(e) => setLrNo(e.target.value)}>
                  {state.lrEntries.map((lr) => (
                    <option key={lr.id} value={lr.lrNo}>{lr.lrNo} ({lr.supplier})</option>
                  ))}
                </select>
              </div>
              <div className="q-field">
                <label>Pieces / Bundles</label>
                <div style={{ display: "flex", gap: 6 }}>
                  <input type="number" className="q-input" value={pieces} onChange={(e) => setPieces(Number(e.target.value))} />
                  <input type="number" className="q-input" value={bundles} onChange={(e) => setBundles(Number(e.target.value))} />
                </div>
              </div>
              <div className="q-field">
                <label>LR Expense (₹)</label>
                <input type="number" className="q-input" value={lrExpense} onChange={(e) => setLrExpense(Number(e.target.value))} />
              </div>
              <div className="q-field" style={{ display: "flex", alignItems: "flex-end", gap: 14 }}>
                <label style={{ display: "flex", alignItems: "center", gap: 5, margin: 0 }}>
                  <input type="checkbox" checked={interstate} onChange={(e) => setInterstate(e.target.checked)} /> Interstate (IGST)
                </label>
                <label style={{ display: "flex", alignItems: "center", gap: 5, margin: 0 }}>
                  <input type="checkbox" checked={creditNote} onChange={(e) => setCreditNote(e.target.checked)} /> Credit Note
                </label>
              </div>
            </div>

            {/* EntryType breakdown table */}
            <div className="q-table-wrap" style={{ marginBottom: 12 }}>
              <table className="q-table">
                <thead>
                  <tr>
                    <th>Entry Type</th>
                    <th>Amount On (₹)</th>
                    <th>Disc %</th>
                    <th>Tax % ({interstate ? "IGST" : "CGST+SGST"})</th>
                    <th style={{ textAlign: "right" }}>Nett Amount (₹)</th>
                    <th style={{ width: 50 }}></th>
                  </tr>
                </thead>
                <tbody>
                  {lines.map((l) => {
                    const disc = (l.amountOn * l.discountPct) / 100;
                    const taxable = l.entryType === "Discount" ? -l.amountOn : l.amountOn - disc;
                    const nett = taxable + (taxable * l.taxPct) / 100;
                    return (
                      <tr key={l.id}>
                        <td>
                          <select
                            className="q-select"
                            value={l.entryType}
                            onChange={(e) =>
                              setLines((prev) =>
                                prev.map((x) =>
                                  x.id === l.id ? { ...x, entryType: e.target.value as InvoiceLine["entryType"] } : x
                                )
                              )
                            }
                          >
                            {["Bill Value", "Tax", "Discount", "Insurance", "Courier", "Packing", "Freight", "Rounding"].map((t) => (
                              <option key={t} value={t}>{t}</option>
                            ))}
                          </select>
                        </td>
                        <td>
                          <input
                            type="number"
                            className="q-input"
                            value={l.amountOn}
                            onChange={(e) =>
                              setLines((prev) => prev.map((x) => (x.id === l.id ? { ...x, amountOn: Number(e.target.value) } : x)))
                            }
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            className="q-input"
                            value={l.discountPct}
                            onChange={(e) =>
                              setLines((prev) => prev.map((x) => (x.id === l.id ? { ...x, discountPct: Number(e.target.value) } : x)))
                            }
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            className="q-input"
                            value={l.taxPct}
                            onChange={(e) =>
                              setLines((prev) => prev.map((x) => (x.id === l.id ? { ...x, taxPct: Number(e.target.value) } : x)))
                            }
                          />
                        </td>
                        <td style={{ textAlign: "right", fontWeight: 600 }}>{formatIndianNumber(nett, 2)}</td>
                        <td>
                          <button
                            type="button"
                            className="q-btn danger sm"
                            onClick={() => setLines((prev) => prev.filter((x) => x.id !== l.id))}
                          >
                            <Trash2 size={12} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, background: "#f8fafc", padding: 12, borderRadius: 4, border: "1px solid #e2e8f0" }}>
              <button type="button" className="q-btn outline sm" onClick={addLine}>
                <Plus size={13} /> Add Charge / Line
              </button>
              <div style={{ display: "flex", gap: 18, flexWrap: "wrap", fontSize: 13 }}>
                <span>Base: <b>₹ {formatIndianNumber(totals.base)}</b></span>
                <span>Discount: <b>₹ {formatIndianNumber(totals.discount)}</b></span>
                <span>Tax: <b>₹ {formatIndianNumber(totals.tax)}</b></span>
                <span>LR Expense: <b>₹ {formatIndianNumber(lrExpense)}</b></span>
                <span style={{ color: "#003d55", fontSize: 14 }}>Net Amount: <b>₹ {formatIndianNumber(totals.net)}</b></span>
              </div>
              <button type="submit" className="q-btn success">Save Invoice</button>
            </div>
          </form>

          <h5 style={{ margin: "14px 0 8px", fontWeight: 600 }}>Saved Warehouse Invoices</h5>
          <div className="q-table-wrap">
            <table className="q-table">
              <thead>
                <tr>
                  <th>Invoice No</th>
                  <th>Date</th>
                  <th>LR No</th>
                  <th>Supplier</th>
                  <th style={{ textAlign: "right" }}>Bundles/Pcs</th>
                  <th style={{ textAlign: "right" }}>Base (₹)</th>
                  <th style={{ textAlign: "right" }}>Tax (₹)</th>
                  <th style={{ textAlign: "right" }}>Net Amount (₹)</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {state.invoices.map((inv) => (
                  <tr key={inv.id}>
                    <td style={{ fontWeight: 600 }}>{inv.invoiceNo}</td>
                    <td>{inv.invoiceDate}</td>
                    <td>{inv.lrNo}</td>
                    <td>{inv.supplier}</td>
                    <td style={{ textAlign: "right" }}>{inv.bundles} / {inv.pieces}</td>
                    <td style={{ textAlign: "right" }}>{formatIndianNumber(inv.baseAmount)}</td>
                    <td style={{ textAlign: "right" }}>{formatIndianNumber(inv.taxCharges)}</td>
                    <td style={{ textAlign: "right", fontWeight: 700 }}>{formatIndianNumber(inv.netAmount)}</td>
                    <td><span className="status-pill blue">{inv.status}</span></td>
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

