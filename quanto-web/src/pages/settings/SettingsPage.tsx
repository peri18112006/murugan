import React from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Settings } from "lucide-react";
import type { LicenseFlags } from "../../data/menuCatalog";
import { useQuanto } from "../../store/quantoStore";

const LICENSE_LABELS: { key: keyof LicenseFlags; label: string }[] = [
  { key: "manufacture", label: "Production / Manufacturing Module" },
  { key: "payroll", label: "HR & Payroll Module" },
  { key: "jobwork", label: "Store Job Work Inbox" },
  { key: "imagegallery", label: "Product Image Gallery" },
  { key: "promotions", label: "Sales Promotion Schemes" },
  { key: "intray", label: "Intray Messages" },
  { key: "finance", label: "Full Finance & Accounting" },
  { key: "crm", label: "CRM & Loyalty Management" },
  { key: "purchaseorder", label: "Purchase Order & GRN" },
  { key: "basicanalytical", label: "Basic Analytics" },
  { key: "advanceanalytical", label: "360° Advanced Analytics" },
  { key: "tallyintegration", label: "Tally / Odoo Integration" },
  { key: "delivery", label: "Delivery & Alteration" },
];

export const SettingsPage: React.FC<{ title?: string }> = ({ title = "Settings / Company & License Configuration" }) => {
  const { state, toggleLicenseFlag, notify } = useQuanto();
  const navigate = useNavigate();

  return (
    <div>
      <div className="q-box primary">
        <div className="q-box-header">
          <h4 className="q-box-title">
            <button className="q-btn outline sm" onClick={() => navigate("/submenusub_set")}>
              <ArrowLeft size={14} />
            </button>
            <Settings size={17} color="#003d55" />
            {title}
          </h4>
        </div>

        <div className="q-box-body">
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 16 }}>
            <div style={{ border: "1px solid #e2e8f0", borderRadius: 6, padding: 14 }}>
              <h5 style={{ marginTop: 0, color: "#003d55" }}>Organization & License Details</h5>
              <table className="q-table">
                <tbody>
                  <tr><td><b>Company</b></td><td>{state.license.company}</td></tr>
                  <tr><td><b>License Key</b></td><td style={{ color: "#e65100", fontWeight: 600 }}>{state.license.key}</td></tr>
                  <tr><td><b>Valid Up To</b></td><td>{state.license.validUpto}</td></tr>
                  <tr><td><b>Location</b></td><td>{state.locationInfo.location}</td></tr>
                  <tr><td><b>Counter</b></td><td>{state.locationInfo.counter}</td></tr>
                  <tr><td><b>Printer</b></td><td>{state.printerInfo.printer} ({state.printerInfo.paperSize})</td></tr>
                </tbody>
              </table>
            </div>

            <div style={{ border: "1px solid #e2e8f0", borderRadius: 6, padding: 14 }}>
              <h5 style={{ marginTop: 0, color: "#003d55" }}>Active License Modules (Live Toggle)</h5>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                {LICENSE_LABELS.map((item) => (
                  <label
                    key={item.key}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 7,
                      fontSize: 12.5,
                      padding: "5px 8px",
                      background: "#f8fafc",
                      borderRadius: 4,
                      cursor: "pointer",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={state.license.flags[item.key]}
                      onChange={() => {
                        toggleLicenseFlag(item.key);
                        notify(`Toggled ${item.label}`, "info");
                      }}
                    />
                    <span>{item.label}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

