import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  BarChart2,
  IndianRupee,
  Search,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import { formatIndianNumber } from "../utils/format";
import { useQuanto } from "../store/quantoStore";

const SALES_GRAPH_DAYS = [
  { day: "01 Dec", sales: 245000, purchase: 180000 },
  { day: "02 Dec", sales: 312000, purchase: 140000 },
  { day: "03 Dec", sales: 289000, purchase: 215000 },
  { day: "04 Dec", sales: 418000, purchase: 290000 },
  { day: "05 Dec", sales: 376000, purchase: 195000 },
  { day: "06 Dec", sales: 512000, purchase: 384000 },
  { day: "07 Dec", sales: 468000, purchase: 242000 },
];

export const DashboardPage: React.FC<{ title?: string }> = ({ title = "Dashboard" }) => {
  const { state, notify } = useQuanto();
  const navigate = useNavigate();

  const [fromDate, setFromDate] = useState("2026-12-01");
  const [toDate, setToDate] = useState("2026-12-07");
  const [breakdownTab, setBreakdownTab] = useState<"SECTION" | "PRODUCTGROUP">("SECTION");

  const stats = useMemo(() => {
    const liveBillsTotal = state.bills.reduce((acc, b) => acc + b.netAmount, 0);
    const totalBillsValue = 438000 + liveBillsTotal;
    const totalBillsCount = 26 + state.bills.length;
    const settledAmount = state.bills.filter((b) => b.settled).reduce((a, b) => a + b.netAmount, 0) + 432500;
    const stockValue = state.products.reduce((acc, p) => acc + p.cost * p.stockQty, 0);
    const saleValue = state.products.reduce((acc, p) => acc + p.salePrice * p.stockQty, 0);
    return { totalBillsValue, totalBillsCount, settledAmount, stockValue, saleValue };
  }, [state.bills, state.products]);

  const maxChart = Math.max(...SALES_GRAPH_DAYS.map((d) => Math.max(d.sales, d.purchase)));

  const sectionData = useMemo(() => {
    const groups = new Map<string, { qty: number; value: number }>();
    for (const p of state.products) {
      const curr = groups.get(p.productGroup) || { qty: 0, value: 0 };
      groups.set(p.productGroup, {
        qty: curr.qty + p.stockQty,
        value: curr.value + p.salePrice * p.stockQty,
      });
    }
    return [...groups.entries()].map(([name, v]) => ({ name, ...v }));
  }, [state.products]);

  return (
    <div>
      <div className="q-box">
        <div className="q-box-header">
          <h4 className="q-box-title">
            <BarChart2 size={18} color="#003d55" />
            {title}
          </h4>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <input type="date" className="q-input" style={{ width: 140 }} value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
            <span>to</span>
            <input type="date" className="q-input" style={{ width: 140 }} value={toDate} onChange={(e) => setToDate(e.target.value)} />
            <button className="q-btn primary sm" onClick={() => notify(`Dashboard refreshed for ${fromDate} to ${toDate}`, "info")}>
              <Search size={13} /> Go
            </button>
          </div>
        </div>

        <div className="q-box-body">
          {/* 4 KPI Panels matching Dashboard.html */}
          <div className="kpi-grid">
            <div className="panel-stat3 bg-danger" onClick={() => navigate("/SalesOffer")} style={{ cursor: "pointer" }}>
              <h2>{formatIndianNumber(stats.totalBillsValue, 2)}</h2>
              <h5>{stats.totalBillsCount} Bills (2 Unsettled)</h5>
              <div className="stat-icon">
                <Wallet size={36} />
              </div>
            </div>

            <div className="panel-stat3 bg-info" onClick={() => navigate("/Settlements")} style={{ cursor: "pointer" }}>
              <h2>{formatIndianNumber(stats.settledAmount, 2)}</h2>
              <h5>Settlement</h5>
              <div className="stat-icon">
                <IndianRupee size={36} />
              </div>
            </div>

            <div className="panel-stat3 bg-warning" onClick={() => navigate("/Employee")} style={{ cursor: "pointer" }}>
              <h2>38 / 42 &nbsp;·&nbsp; 184</h2>
              <h5>Employees &nbsp;|&nbsp; Walk-in</h5>
              <div className="stat-icon">
                <Users size={36} />
              </div>
            </div>

            <div className="panel-stat3 bg-success" onClick={() => navigate("/StockAnalyser")} style={{ cursor: "pointer" }}>
              <h2>{formatIndianNumber(stats.stockValue, 2)}</h2>
              <h5>Sale Value: {formatIndianNumber(stats.saleValue, 2)}</h5>
              <div className="stat-icon">
                <TrendingUp size={36} />
              </div>
            </div>
          </div>

          {/* Graphs Row */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 16, marginBottom: 16 }}>
            {/* Sales Graph */}
            <div style={{ border: "1px solid #e2e8f0", borderRadius: 4, overflow: "hidden" }}>
              <div style={{ background: "#003d55", color: "#fff", padding: "9px 14px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontWeight: 600 }}>Sales Graph</span>
                <button
                  className="q-btn danger sm"
                  onClick={() => notify("Tax Loss Check: 2 bills flagged for margin review", "error")}
                  title="Tax Loss Alert"
                >
                  <AlertTriangle size={12} /> 2
                </button>
              </div>
              <div style={{ padding: 14 }}>
                <svg viewBox="0 0 420 175" style={{ width: "100%", height: 175 }}>
                  {SALES_GRAPH_DAYS.map((d, i) => {
                    const barH = Math.round((d.sales / maxChart) * 125);
                    const x = 16 + i * 57;
                    return (
                      <g key={d.day}>
                        <rect x={x} y={140 - barH} width={34} height={barH} rx={3} fill="#3c8dbc" />
                        <text x={x + 17} y={135 - barH} textAnchor="middle" fontSize="9" fill="#1e293b">
                          {(d.sales / 1000).toFixed(0)}k
                        </text>
                        <text x={x + 17} y={158} textAnchor="middle" fontSize="9.5" fill="#64748b">
                          {d.day}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>

            {/* Business Trend */}
            <div style={{ border: "1px solid #e2e8f0", borderRadius: 4, overflow: "hidden" }}>
              <div style={{ background: "#003d55", color: "#fff", padding: "9px 14px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontWeight: 600 }}>Business Trend (Sales vs Purchase)</span>
                <span style={{ fontSize: 11, opacity: 0.85 }}>Last 7 Days</span>
              </div>
              <div style={{ padding: 14 }}>
                <svg viewBox="0 0 420 175" style={{ width: "100%", height: 175 }}>
                  <polyline
                    fill="none"
                    stroke="#00a65a"
                    strokeWidth="2.5"
                    points={SALES_GRAPH_DAYS.map((d, i) => `${30 + i * 60},${140 - Math.round((d.sales / maxChart) * 120)}`).join(" ")}
                  />
                  <polyline
                    fill="none"
                    stroke="#f39c12"
                    strokeWidth="2.5"
                    strokeDasharray="4 3"
                    points={SALES_GRAPH_DAYS.map((d, i) => `${30 + i * 60},${140 - Math.round((d.purchase / maxChart) * 120)}`).join(" ")}
                  />
                  {SALES_GRAPH_DAYS.map((d, i) => {
                    const cx = 30 + i * 60;
                    const cy = 140 - Math.round((d.sales / maxChart) * 120);
                    return (
                      <g key={d.day}>
                        <circle cx={cx} cy={cy} r={3.5} fill="#00a65a" />
                        <text x={cx} y={158} textAnchor="middle" fontSize="9.5" fill="#64748b">
                          {d.day}
                        </text>
                      </g>
                    );
                  })}
                  <rect x={250} y={6} width={10} height={10} fill="#00a65a" />
                  <text x={265} y={15} fontSize="10" fill="#334155">Sales</text>
                  <rect x={315} y={6} width={10} height={10} fill="#f39c12" />
                  <text x={330} y={15} fontSize="10" fill="#334155">Purchase</text>
                </svg>
              </div>
            </div>
          </div>

          {/* Tender Settlement & Category Breakdown */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 16 }}>
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                <strong style={{ fontSize: 13.5 }}>Sale & Stock Breakdown</strong>
                <div style={{ display: "flex", gap: 6 }}>
                  <button
                    className={`q-btn sm ${breakdownTab === "SECTION" ? "primary" : "outline"}`}
                    onClick={() => setBreakdownTab("SECTION")}
                  >
                    SECTION
                  </button>
                  <button
                    className={`q-btn sm ${breakdownTab === "PRODUCTGROUP" ? "primary" : "outline"}`}
                    onClick={() => setBreakdownTab("PRODUCTGROUP")}
                  >
                    PRODUCT GROUP
                  </button>
                </div>
              </div>
              <div className="q-table-wrap">
                <table className="q-table">
                  <thead>
                    <tr>
                      <th>{breakdownTab === "SECTION" ? "SECTION" : "PRODUCT GROUP"}</th>
                      <th style={{ textAlign: "right" }}>QTY</th>
                      <th style={{ textAlign: "right" }}>STOCK VALUE (₹)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sectionData.map((row) => (
                      <tr key={row.name}>
                        <td style={{ fontWeight: 500 }}>{row.name}</td>
                        <td style={{ textAlign: "right" }}>{row.qty}</td>
                        <td style={{ textAlign: "right" }}>{formatIndianNumber(row.value, 2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                <strong style={{ fontSize: 13.5 }}>Warehouse & Tender Summary</strong>
                <button className="q-btn outline sm" onClick={() => navigate("/LRInbox")}>
                  Open Warehouse Inbox
                </button>
              </div>
              <div className="q-table-wrap">
                <table className="q-table">
                  <thead>
                    <tr>
                      <th>TENDER / STATUS</th>
                      <th style={{ textAlign: "right" }}>COUNT</th>
                      <th style={{ textAlign: "right" }}>AMOUNT (₹)</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>UPI / QR Payments</td>
                      <td style={{ textAlign: "right" }}>14</td>
                      <td style={{ textAlign: "right" }}>{formatIndianNumber(218458, 2)}</td>
                    </tr>
                    <tr>
                      <td>Card (Credit / Debit)</td>
                      <td style={{ textAlign: "right" }}>9</td>
                      <td style={{ textAlign: "right" }}>{formatIndianNumber(164950, 2)}</td>
                    </tr>
                    <tr>
                      <td>Cash Counter</td>
                      <td style={{ textAlign: "right" }}>5</td>
                      <td style={{ textAlign: "right" }}>{formatIndianNumber(85000, 2)}</td>
                    </tr>
                    <tr>
                      <td>Warehouse LR Pending / Working</td>
                      <td style={{ textAlign: "right" }}>{state.lrEntries.length}</td>
                      <td style={{ textAlign: "right" }}>{formatIndianNumber(985983, 2)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

