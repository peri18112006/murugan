import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
  Printer,
  ShoppingBag,
  Trash2,
  UserCheck,
} from "lucide-react";
import { formatIndianNumber } from "../../utils/format";
import { apiClient } from "../../api/client";
import { useQuanto, type PosBillItem, type PosBillRecord } from "../../store/quantoStore";

export const PosSalesPage: React.FC<{ title?: string; touchMode?: boolean }> = ({
  title = "Sales / POS Billing",
  touchMode = false,
}) => {
  const { state, addPosBill, notify } = useQuanto();
  const navigate = useNavigate();

  const [scanInput, setScanInput] = useState("");
  const [customerMobile, setCustomerMobile] = useState(state.customers[0]?.mobile || "9842155109");
  const [salesman, setSalesman] = useState("SM-04 Selvam");
  const [couponCode, setCouponCode] = useState("");
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [paymentMode, setPaymentMode] = useState<PosBillRecord["paymentMode"]>("UPI");
  const [amountPaidOverride, setAmountPaidOverride] = useState<string>("");
  const [cart, setCart] = useState<PosBillItem[]>([
    {
      barcode: state.products[0]?.barcode || "89041001001",
      productId: state.products[0]?.apiId,
      productName: state.products[0]?.name || "Kanchipuram Pure Zari Silk Saree",
      qty: 1,
      price: state.products[0]?.salePrice || 15450,
      discountPct: 0,
      gstPct: state.products[0]?.gstPct || 5,
      salesman: "SM-04 Selvam",
      amount: state.products[0]?.salePrice || 15450,
    },
  ]);
  const [receiptBill, setReceiptBill] = useState<PosBillRecord | null>(null);

  const matchedCustomer = useMemo(
    () => state.customers.find((c) => c.mobile === customerMobile.trim()) || null,
    [state.customers, customerMobile]
  );

  const addProductToCart = useCallback(
    async (barcodeOrQuery: string) => {
      const trimmed = barcodeOrQuery.trim();
      const q = trimmed.toLowerCase();
      if (!q) return;
      let found: any = state.products.find(
        (p) => p.barcode.toLowerCase() === q || p.code.toLowerCase() === q || p.name.toLowerCase().includes(q)
      );
      if (!found) {
        try {
          const apiProd = await apiClient.getByBarcode(trimmed);
          found = {
            apiId: apiProd.id,
            barcode: apiProd.barcode,
            code: apiProd.code,
            name: apiProd.name,
            salePrice: apiProd.selling_price,
            gstPct: apiProd.gst_rate,
          };
        } catch {
          found = null;
        }
      }
      if (!found) {
        notify(`Barcode / item "${barcodeOrQuery}" not found`, "error");
        return;
      }
      setCart((prev) => {
        const existing = prev.find((i) => i.barcode === found.barcode);
        if (existing) {
          return prev.map((i) =>
            i.barcode === found.barcode
              ? {
                  ...i,
                  qty: i.qty + 1,
                  amount: Number(((i.qty + 1) * i.price * (1 - i.discountPct / 100)).toFixed(2)),
                }
              : i
          );
        }
        return [
          ...prev,
          {
            barcode: found.barcode,
            productId: found.apiId,
            productName: found.name,
            qty: 1,
            price: found.salePrice,
            discountPct: 0,
            gstPct: found.gstPct,
            salesman,
            amount: found.salePrice,
          },
        ];
      });
      setScanInput("");
    },
    [state.products, salesman, notify]
  );

  // Step 7: Rapid keyboard barcode scanner listener (wedge scanners type <60ms/char ending with Enter)
  const scanBufferRef = useRef("");
  const lastKeyTimeRef = useRef(0);
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT")) {
        return;
      }
      const now = performance.now();
      if (now - lastKeyTimeRef.current > 80) {
        scanBufferRef.current = "";
      }
      lastKeyTimeRef.current = now;

      if (e.key === "Enter" && scanBufferRef.current.length >= 1) {
        const code = scanBufferRef.current;
        scanBufferRef.current = "";
        addProductToCart(code);
      } else if (e.key.length === 1) {
        scanBufferRef.current += e.key;
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [addProductToCart]);

  const totals = useMemo(() => {
    const subtotal = cart.reduce((acc, i) => acc + i.price * i.qty, 0);
    const lineDiscounts = cart.reduce((acc, i) => acc + (i.price * i.qty * i.discountPct) / 100, 0);
    const totalDiscount = lineDiscounts + couponDiscount;
    const tax = cart.reduce((acc, i) => {
      const netLine = i.price * i.qty * (1 - i.discountPct / 100);
      return acc + Number(((netLine * i.gstPct) / 100).toFixed(2));
    }, 0);
    const cgst = Number((tax / 2).toFixed(2));
    const sgst = Number((tax - cgst).toFixed(2));
    const netAmount = Math.round(Math.max(0, subtotal + tax - totalDiscount));
    return { subtotal, totalDiscount, tax, cgst, sgst, netAmount };
  }, [cart, couponDiscount]);

  const applyCoupon = () => {
    const code = couponCode.trim().toUpperCase();
    if (code === "SVS10") {
      setCouponDiscount(Math.round(totals.subtotal * 0.1));
      notify("Coupon SVS10 applied (10% off)", "success");
    } else if (code === "FLAT500") {
      setCouponDiscount(500);
      notify("Coupon FLAT500 applied (₹500 off)", "success");
    } else {
      notify("Try coupon code SVS10 or FLAT500", "info");
    }
  };

  const handleSettle = async () => {
    if (cart.length === 0) {
      notify("Add at least one item to bill", "error");
      return;
    }
    const parsedPaid =
      amountPaidOverride.trim() !== ""
        ? Number(amountPaidOverride)
        : paymentMode === "Credit"
          ? 0
          : totals.netAmount;

    const newBill: Omit<PosBillRecord, "id"> = {
      billNo: `SVS/C1/2627-${1943 + state.bills.length}`,
      dateTime: new Date().toLocaleString(),
      location: state.locationInfo.location,
      counter: state.locationInfo.counter,
      customerId: matchedCustomer?.apiId ?? null,
      customerName: matchedCustomer?.name || "Walk-in Customer",
      customerMobile: customerMobile || "-",
      items: cart,
      subtotal: totals.subtotal,
      discount: totals.totalDiscount,
      tax: Number(totals.tax.toFixed(2)),
      netAmount: totals.netAmount,
      amountPaid: parsedPaid,
      paymentMode,
      settled: parsedPaid >= totals.netAmount,
    };
    try {
      await addPosBill(newBill);
      setReceiptBill({ ...newBill, id: `BILL-${Date.now()}` });
      setCart([]);
      setCouponDiscount(0);
      setCouponCode("");
      setAmountPaidOverride("");
    } catch {
      // Notification handled in store
    }
  };

  return (
    <div>
      <div className="q-box primary">
        <div className="q-box-header">
          <h4 className="q-box-title">
            <button className="q-btn outline sm" onClick={() => navigate("/submenusub_sales")}>
              <ArrowLeft size={14} />
            </button>
            <ShoppingBag size={17} color="#003d55" />
            {title} — {state.locationInfo.counter}
          </h4>
          <div style={{ fontSize: 12, color: "#475569" }}>
            Date: <b>{state.locationInfo.billingDate}</b> &nbsp;|&nbsp; Scanner Ready (Scan anywhere)
          </div>
        </div>

        <div className="q-box-body">
          <div className="q-form-grid" style={{ marginBottom: 14 }}>
            <div className="q-field">
              <label>Barcode / Product Lookup</label>
              <div style={{ display: "flex", gap: 6 }}>
                <input
                  className="q-input"
                  placeholder="Scan barcode e.g. 89041001001..."
                  value={scanInput}
                  onChange={(e) => setScanInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && addProductToCart(scanInput)}
                />
                <button className="q-btn primary sm" onClick={() => addProductToCart(scanInput)}>
                  Add
                </button>
              </div>
            </div>
            <div className="q-field">
              <label>Customer Mobile</label>
              <input className="q-input" value={customerMobile} onChange={(e) => setCustomerMobile(e.target.value)} />
            </div>
            <div className="q-field">
              <label>Customer Name & Credit/Pts</label>
              <div className="q-input" style={{ background: "#f8fafc", display: "flex", alignItems: "center", gap: 6 }}>
                <UserCheck size={14} color="#00a65a" />
                <span>
                  {matchedCustomer
                    ? `${matchedCustomer.name} (Cr: ₹${formatIndianNumber(matchedCustomer.creditBalance, 0)} · Pts: ${matchedCustomer.loyaltyPoints})`
                    : "Walk-in Customer"}
                </span>
              </div>
            </div>
            <div className="q-field">
              <label>Salesman</label>
              <select className="q-select" value={salesman} onChange={(e) => setSalesman(e.target.value)}>
                <option value="SM-04 Selvam">SM-04 Selvam</option>
                <option value="SM-02 Kavitha">SM-02 Kavitha</option>
                <option value="SM-07 Arun">SM-07 Arun</option>
              </select>
            </div>
          </div>

          <div style={{ marginBottom: 14 }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: "#475569", marginBottom: 6 }}>
              {touchMode ? "Touch Product Tiles (Tap to Add)" : "Quick Pick SKUs"}
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {state.products.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => addProductToCart(p.barcode)}
                  style={{
                    border: "1px solid #cbd5e1",
                    borderLeft: "4px solid #003d55",
                    background: "#fff",
                    borderRadius: 4,
                    padding: "6px 10px",
                    textAlign: "left",
                    cursor: "pointer",
                    minWidth: touchMode ? 185 : 160,
                  }}
                >
                  <div style={{ fontWeight: 600, fontSize: 12 }}>{p.name}</div>
                  <div style={{ fontSize: 11, color: "#64748b" }}>
                    ₹{formatIndianNumber(p.salePrice, 0)} · GST {p.gstPct}% · Stock {p.stockQty}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="q-table-wrap" style={{ marginBottom: 14 }}>
            <table className="q-table">
              <thead>
                <tr>
                  <th>SL</th>
                  <th>BARCODE</th>
                  <th>PRODUCT</th>
                  <th style={{ textAlign: "right" }}>PRICE (₹)</th>
                  <th style={{ textAlign: "right" }}>QTY</th>
                  <th style={{ textAlign: "right" }}>DIS %</th>
                  <th style={{ textAlign: "right" }}>GST %</th>
                  <th>SALESMAN</th>
                  <th style={{ textAlign: "right" }}>AMOUNT (₹)</th>
                  <th style={{ width: 45 }}></th>
                </tr>
              </thead>
              <tbody>
                {cart.length === 0 ? (
                  <tr>
                    <td colSpan={10} style={{ textAlign: "center", padding: 20, color: "#64748b" }}>
                      No items in current bill. Scan a barcode or tap a product tile above.
                    </td>
                  </tr>
                ) : (
                  cart.map((item, idx) => (
                    <tr key={item.barcode}>
                      <td>{idx + 1}</td>
                      <td style={{ fontFamily: "monospace" }}>{item.barcode}</td>
                      <td style={{ fontWeight: 500 }}>{item.productName}</td>
                      <td style={{ textAlign: "right" }}>{formatIndianNumber(item.price, 2)}</td>
                      <td style={{ textAlign: "right", width: 80 }}>
                        <input
                          type="number"
                          min={1}
                          className="q-input"
                          style={{ textAlign: "right" }}
                          value={item.qty}
                          onChange={(e) => {
                            const qty = Math.max(1, Number(e.target.value));
                            setCart((prev) =>
                              prev.map((x) =>
                                x.barcode === item.barcode
                                  ? { ...x, qty, amount: Number((qty * x.price * (1 - x.discountPct / 100)).toFixed(2)) }
                                  : x
                              )
                            );
                          }}
                        />
                      </td>
                      <td style={{ textAlign: "right", width: 75 }}>
                        <input
                          type="number"
                          min={0}
                          max={50}
                          className="q-input"
                          style={{ textAlign: "right" }}
                          value={item.discountPct}
                          onChange={(e) => {
                            const discountPct = Math.max(0, Number(e.target.value));
                            setCart((prev) =>
                              prev.map((x) =>
                                x.barcode === item.barcode
                                  ? { ...x, discountPct, amount: Number((x.qty * x.price * (1 - discountPct / 100)).toFixed(2)) }
                                  : x
                              )
                            );
                          }}
                        />
                      </td>
                      <td style={{ textAlign: "right" }}>{item.gstPct}%</td>
                      <td>{item.salesman}</td>
                      <td style={{ textAlign: "right", fontWeight: 700 }}>{formatIndianNumber(item.amount, 2)}</td>
                      <td>
                        <button
                          className="q-btn danger sm"
                          onClick={() => setCart((prev) => prev.filter((x) => x.barcode !== item.barcode))}
                        >
                          <Trash2 size={12} />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 12,
              background: "#f1f5f9",
              padding: 14,
              borderRadius: 6,
              marginBottom: 18,
            }}
          >
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <input
                className="q-input"
                style={{ width: 135 }}
                placeholder="Coupon (SVS10)"
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value)}
              />
              <button className="q-btn outline sm" onClick={applyCoupon}>Apply Coupon</button>
              <select
                className="q-select"
                style={{ width: 125 }}
                value={paymentMode}
                onChange={(e) => setPaymentMode(e.target.value as PosBillRecord["paymentMode"])}
              >
                <option value="UPI">UPI / QR</option>
                <option value="Card">Card</option>
                <option value="Cash">Cash</option>
                <option value="Credit">Credit</option>
              </select>
              <input
                type="number"
                className="q-input"
                style={{ width: 130 }}
                placeholder="Amount Paid (opt)"
                value={amountPaidOverride}
                onChange={(e) => setAmountPaidOverride(e.target.value)}
              />
            </div>

            <div style={{ display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap" }}>
              <span>Subtotal: <b>₹ {formatIndianNumber(totals.subtotal)}</b></span>
              <span>CGST+SGST: <b>₹ {formatIndianNumber(totals.cgst)} + ₹ {formatIndianNumber(totals.sgst)}</b></span>
              <span style={{ fontSize: 17, color: "#003d55" }}>
                Total: <b>₹ {formatIndianNumber(totals.netAmount, 0)}</b>
              </span>
              <button className="q-btn success" onClick={handleSettle}>
                <CheckCircle2 size={15} /> Settle & Print Bill
              </button>
            </div>
          </div>

          <h5 style={{ margin: "0 0 8px", fontWeight: 600 }}>Recent Counter Bills</h5>
          <div className="q-table-wrap">
            <table className="q-table">
              <thead>
                <tr>
                  <th>Bill No</th>
                  <th>Date/Time</th>
                  <th>Customer</th>
                  <th>Mode</th>
                  <th style={{ textAlign: "right" }}>Items</th>
                  <th style={{ textAlign: "right" }}>Net Amount (₹)</th>
                  <th>Receipt</th>
                </tr>
              </thead>
              <tbody>
                {state.bills.map((b) => (
                  <tr key={b.id}>
                    <td style={{ fontWeight: 600 }}>{b.billNo}</td>
                    <td>{b.dateTime}</td>
                    <td>{b.customerName}</td>
                    <td><span className="status-pill green">{b.paymentMode}</span></td>
                    <td style={{ textAlign: "right" }}>{b.items.length}</td>
                    <td style={{ textAlign: "right", fontWeight: 700 }}>{formatIndianNumber(b.netAmount)}</td>
                    <td>
                      <button className="q-btn outline sm" onClick={() => setReceiptBill(b)}>
                        <Printer size={12} /> View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {receiptBill && (
        <div className="q-modal-backdrop" onClick={() => setReceiptBill(null)}>
          <div className="q-modal" style={{ maxWidth: 380 }} onClick={(e) => e.stopPropagation()}>
            <div className="q-modal-header">
              <span>Thermal Bill Preview ({state.printerInfo.paperSize})</span>
              <button className="q-btn outline sm" onClick={() => window.print()}>Print</button>
            </div>
            <div className="q-modal-body" style={{ fontFamily: "monospace", fontSize: 12 }}>
              <div style={{ textAlign: "center", borderBottom: "1px dashed #999", paddingBottom: 8, marginBottom: 8 }}>
                <div style={{ fontWeight: 700, fontSize: 14 }}>{state.license.company}</div>
                <div>{receiptBill.location} ({receiptBill.counter})</div>
                <div>GSTIN: 33AABCS1429B1Z1</div>
              </div>
              <div>Bill No: {receiptBill.billNo}</div>
              <div>Date: {receiptBill.dateTime}</div>
              <div>Cust: {receiptBill.customerName} ({receiptBill.customerMobile})</div>
              <div style={{ borderTop: "1px dashed #999", borderBottom: "1px dashed #999", margin: "8px 0", padding: "6px 0" }}>
                {receiptBill.items.map((it, i) => (
                  <div key={i} style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
                    <span>{it.productName.slice(0, 22)} x{it.qty}</span>
                    <span>{formatIndianNumber(it.amount, 2)}</span>
                  </div>
                ))}
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span>Discount:</span>
                <span>-{formatIndianNumber(receiptBill.discount, 2)}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span>GST (CGST+SGST):</span>
                <span>{formatIndianNumber(receiptBill.tax, 2)}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, fontSize: 14, marginTop: 4 }}>
                <span>NET TOTAL ({receiptBill.paymentMode}):</span>
                <span>₹ {formatIndianNumber(receiptBill.netAmount, 2)}</span>
              </div>
            </div>
            <div className="q-modal-footer">
              <button className="q-btn primary sm" onClick={() => setReceiptBill(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
