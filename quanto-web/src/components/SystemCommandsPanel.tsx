import React, { useRef, useState } from "react";
import { apiClient } from "../api/client";

interface SystemCommandResponse {
  status?: string;
  statuslist?: string[];
  progress?: number;
  filename?: string;
}

interface SystemCommandsPanelProps {
  orgId: number;
  onBack: () => void;
  notify: (message: string, type?: "success" | "error" | "info") => void;
}

export const SystemCommandsPanel: React.FC<SystemCommandsPanelProps> = ({ orgId, onBack, notify }) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [processStarted, setProcessStarted] = useState(false);
  const [processTitle, setProcessTitle] = useState("");
  const [progressValue, setProgressValue] = useState(0);
  const [statusMessage, setStatusMessage] = useState("");
  const [statusType, setStatusType] = useState<"info" | "success" | "error">("info");
  const [statusList, setStatusList] = useState<string[]>([]);
  const [newSchemaKey, setNewSchemaKey] = useState("");
  const [uploadedSchemaName, setUploadedSchemaName] = useState("");

  const safeOrgId = orgId > 0 ? orgId : 1;

  const runFileDownload = async (label: string, path: string, fallbackFile: string, confirmText?: string) => {
    if (processStarted) return;
    if (confirmText && !window.confirm(confirmText)) return;
    setProcessStarted(true);
    setProcessTitle(label);
    setProgressValue(35);
    setStatusType("info");
    setStatusMessage(`Executing ${label}...`);
    setStatusList([]);
    try {
      const res = await apiClient.downloadQuantoFile(path, fallbackFile);
      setProgressValue(100);
      setStatusType("success");
      setStatusMessage(`${label} completed — downloaded ${res.filename} (${res.size} bytes).`);
      setStatusList(res.previewLines);
      notify(`${label}: downloaded ${res.filename}`, "success");
    } catch (err) {
      const msg = err instanceof Error ? err.message : `${label} failed`;
      setProgressValue(0);
      setStatusType("error");
      setStatusMessage(msg);
      notify(msg, "error");
    } finally {
      setProcessStarted(false);
    }
  };

  const runServiceCommand = async (label: string, action: string, confirmText?: string) => {
    if (processStarted) return;
    if (confirmText && !window.confirm(confirmText)) return;
    setProcessStarted(true);
    setProcessTitle(label);
    setProgressValue(40);
    setStatusType("info");
    setStatusMessage(`Running ${label}...`);
    setStatusList([]);
    try {
      const res = (await apiClient.quantoService("SystemCommandService", action, {
        OrganizationID: safeOrgId,
      })) as SystemCommandResponse;
      setProgressValue(typeof res?.progress === "number" ? res.progress : 100);
      setStatusType("success");
      const summary = res?.status || `${label} completed successfully.`;
      setStatusMessage(summary);
      setStatusList(Array.isArray(res?.statuslist) ? res.statuslist.map(String) : []);
      notify(summary, "success");
    } catch (err) {
      const msg = err instanceof Error ? err.message : `${label} failed`;
      setProgressValue(0);
      setStatusType("error");
      setStatusMessage(msg);
      notify(msg, "error");
    } finally {
      setProcessStarted(false);
    }
  };

  const handleSchemaUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || processStarted) return;
    setProcessStarted(true);
    setProcessTitle("Upload Schema");
    setProgressValue(45);
    setStatusType("info");
    setStatusMessage(`Uploading ${file.name}...`);
    setStatusList([]);
    try {
      const uploaded = await apiClient.uploadQuantoSchema(safeOrgId, file);
      setNewSchemaKey(uploaded.fileKey);
      setUploadedSchemaName(uploaded.filename || file.name);
      setProgressValue(100);
      setStatusType("success");
      setStatusMessage(`Schema file "${uploaded.filename || file.name}" uploaded. Click Difference to compare against the live database schema.`);
      setStatusList([`File Key: ${uploaded.fileKey}`, `Original File: ${uploaded.filename || file.name}`]);
      notify(`Uploaded ${uploaded.filename || file.name}`, "success");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Schema upload failed";
      setProgressValue(0);
      setStatusType("error");
      setStatusMessage(msg);
      notify(msg, "error");
    } finally {
      setProcessStarted(false);
    }
  };

  return (
    <div className="sys-cmd-wrap" data-testid="system-commands-panel">
      <div className="sys-cmd-topbar">
        <span className="sys-cmd-heading">System Commands</span>
        <button type="button" className="btn btn-xs btn-default" onClick={onBack} disabled={processStarted}>
          <i className="fa fa-arrow-left" /> Back
        </button>
      </div>

      <div className="row sys-cmd-grid">
        {/* Left Column: Schema Manager, Offline Manager, Downloads (matching menu.html lines 118-245) */}
        <div className="col-md-5 sys-cmd-col-left">
          <div className="sys-cmd-section">
            <div className="sys-cmd-section-title">Schema Manager</div>
            <div className="sys-cmd-btn-group">
              <button
                type="button"
                className="btn btn-single-button sys-cmd-btn"
                disabled={processStarted}
                onClick={() => runFileDownload("Download Schema", `quanto/file/DownloadSchema/${safeOrgId}`, `schema_org${safeOrgId}.json`)}
              >
                <i className="fa fa-download" />
                <span>Download</span>
              </button>

              <button
                type="button"
                className="btn btn-single-button sys-cmd-btn"
                disabled={processStarted}
                onClick={() => fileInputRef.current?.click()}
              >
                <i className="fa fa-upload" />
                <span>Upload</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,.sql,.txt"
                style={{ display: "none" }}
                data-testid="schema-upload-input"
                onChange={handleSchemaUpload}
              />

              {newSchemaKey && (
                <button
                  type="button"
                  className="btn btn-single-button sys-cmd-btn sys-cmd-btn-accent"
                  disabled={processStarted}
                  onClick={() =>
                    runFileDownload(
                      "Difference",
                      `quanto/file/UpgradeSchema/${safeOrgId}/${encodeURIComponent(newSchemaKey)}`,
                      `schema_difference_org${safeOrgId}.txt`
                    )
                  }
                >
                  <i className="fa fa-exchange" />
                  <span>Difference</span>
                </button>
              )}
            </div>
            {uploadedSchemaName && (
              <div className="sys-cmd-hint">Uploaded schema: {uploadedSchemaName}</div>
            )}
          </div>

          <div className="sys-cmd-section">
            <div className="sys-cmd-section-title">Offline Manager</div>
            <div className="sys-cmd-btn-group">
              <button
                type="button"
                className="btn btn-single-button sys-cmd-btn"
                disabled={processStarted}
                onClick={() =>
                  runServiceCommand(
                    "Reset Sequence",
                    "ResetSequence",
                    "Reset document sequence counters from live database records?"
                  )
                }
              >
                <i className="fa fa-refresh" />
                <span>Reset Sequence</span>
              </button>

              <button
                type="button"
                className="btn btn-single-button sys-cmd-btn"
                disabled={processStarted}
                onClick={() => runServiceCommand("Sync Offline", "SyncOffline")}
              >
                <i className="fa fa-retweet" />
                <span>Sync Offline</span>
              </button>
            </div>
          </div>

          <div className="sys-cmd-section">
            <div className="sys-cmd-section-title">Downloads</div>
            <div className="sys-cmd-btn-group">
              <button
                type="button"
                className="btn btn-single-button sys-cmd-btn"
                disabled={processStarted}
                onClick={() =>
                  runFileDownload(
                    "Range Sales Loss",
                    `quanto/file/RangeTaxSalesLossList/${safeOrgId}`,
                    `range_sales_loss_org${safeOrgId}.csv`
                  )
                }
              >
                <i className="fa fa-download" />
                <span>Range Sales Loss</span>
              </button>

              <button
                type="button"
                className="btn btn-single-button sys-cmd-btn"
                disabled={processStarted}
                onClick={() =>
                  runFileDownload(
                    "Cutting Barcodes",
                    `quanto/file/CSV/${safeOrgId}/CuttingBarcode`,
                    `cutting_barcodes_org${safeOrgId}.csv`
                  )
                }
              >
                <i className="fa fa-barcode" />
                <span>Cutting Barcodes</span>
              </button>

              <button
                type="button"
                className="btn btn-single-button sys-cmd-btn"
                disabled={processStarted}
                onClick={() =>
                  runFileDownload(
                    "Running Queries",
                    `quanto/file/RunningSQL/${safeOrgId}`,
                    `running_queries_org${safeOrgId}.txt`
                  )
                }
              >
                <i className="fa fa-database" />
                <span>Running Queries</span>
              </button>

              <button
                type="button"
                className="btn btn-single-button sys-cmd-btn"
                disabled={processStarted}
                onClick={() =>
                  runFileDownload(
                    "Sync UAN Negative Stock",
                    `quanto/file/UANSyncNegativeStock/${safeOrgId}`,
                    `uan_negative_stock_org${safeOrgId}.csv`,
                    "Sync negative stock / missing UAN barcodes and download the audit CSV?"
                  )
                }
              >
                <i className="fa fa-exclamation-triangle" />
                <span>Sync UAN Negative Stock</span>
              </button>

              <button
                type="button"
                className="btn btn-single-button sys-cmd-btn"
                disabled={processStarted}
                onClick={() =>
                  runFileDownload(
                    "QT Kart Master",
                    `quanto/file/DownloadOnlineCatelog/${safeOrgId}`,
                    `qt_kart_master_org${safeOrgId}.csv`
                  )
                }
              >
                <i className="fa fa-shopping-cart" />
                <span>QT Kart Master</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Direct Commands + Progress + Status Output (matching menu.html lines 246-361) */}
        <div className="col-md-7 sys-cmd-col-right">
          <div className="sys-cmd-section">
            <div className="sys-cmd-section-title">
              Direct Commands
              {processTitle && <span className="sys-cmd-active-label"> — {processTitle}</span>}
            </div>

            <div className="sys-cmd-btn-group sys-cmd-direct-grid">
              <button
                type="button"
                className="btn btn-single-button sys-cmd-btn"
                disabled={processStarted}
                onClick={() =>
                  runFileDownload("Run Schedule", `quanto/file/TriggerSchedule/${safeOrgId}`, "schedule_run.csv")
                }
              >
                <i className="fa fa-clock-o" />
                <span>Run Schedule</span>
              </button>

              <button
                type="button"
                className="btn btn-single-button sys-cmd-btn"
                disabled={processStarted}
                onClick={() =>
                  runFileDownload("Day End Report", `quanto/file/TriggerDayend/${safeOrgId}`, "day_end_report.csv")
                }
              >
                <i className="fa fa-file-text-o" />
                <span>Day End Report</span>
              </button>

              <button
                type="button"
                className="btn btn-single-button sys-cmd-btn"
                disabled={processStarted}
                onClick={() =>
                  runServiceCommand(
                    "Initialize UAN",
                    "PrepareUAN",
                    "Assign missing UAN/barcodes across products and verify stock SKUs?"
                  )
                }
              >
                <i className="fa fa-tags" />
                <span>Initialize UAN</span>
              </button>

              <button
                type="button"
                className="btn btn-single-button sys-cmd-btn"
                disabled={processStarted}
                onClick={() =>
                  runServiceCommand(
                    "Upload QT Kart",
                    "UploadQTKart",
                    "Stage product catalog batch for QT Kart sync?"
                  )
                }
              >
                <i className="fa fa-cloud-upload" />
                <span>Upload QT Kart</span>
              </button>

              <button
                type="button"
                className="btn btn-single-button sys-cmd-btn"
                disabled={processStarted}
                onClick={() =>
                  runFileDownload(
                    "Sync Online Ecommerce",
                    `quanto/file/OnlineStockSync/${safeOrgId}`,
                    "online_ecommerce_sync.csv",
                    "Snapshot and download Online Ecommerce inventory sync?"
                  )
                }
              >
                <i className="fa fa-globe" />
                <span>Sync Online Ecommerce</span>
              </button>

              <button
                type="button"
                className="btn btn-single-button sys-cmd-btn"
                disabled={processStarted}
                onClick={() =>
                  runFileDownload(
                    "Sync B2B SKU",
                    `quanto/file/SyncB2BDesign/${safeOrgId}`,
                    "b2b_sku_sync.csv",
                    "Synchronize B2B design & SKU catalog and download summary?"
                  )
                }
              >
                <i className="fa fa-sitemap" />
                <span>Sync B2B SKU</span>
              </button>

              <button
                type="button"
                className="btn btn-single-button sys-cmd-btn"
                disabled={processStarted}
                onClick={() =>
                  runServiceCommand(
                    "Build Stock Transaction",
                    "BuildStockTransaction",
                    "Verify and rebuild stock transaction ledger snapshot from live products and movements?"
                  )
                }
              >
                <i className="fa fa-cubes" />
                <span>Build Stock Transaction</span>
              </button>

              <button
                type="button"
                className="btn btn-single-button sys-cmd-btn"
                disabled={processStarted}
                onClick={() => runServiceCommand("Process Daily Cache", "DataCache")}
              >
                <i className="fa fa-bolt" />
                <span>Process Daily Cache</span>
              </button>

              <button
                type="button"
                className="btn btn-single-button sys-cmd-btn"
                disabled={processStarted}
                onClick={() =>
                  runServiceCommand(
                    "Auto Audit Negative Sales",
                    "AutoAuditNegativeSales",
                    "Reset any negative product stock quantities to 0 and flag below-cost invoice lines?"
                  )
                }
              >
                <i className="fa fa-shield" />
                <span>Auto Audit Negative Sales</span>
              </button>

              <button
                type="button"
                className="btn btn-single-button sys-cmd-btn"
                disabled={processStarted}
                onClick={() => runServiceCommand("Update HSN List", "UpdateHSNList")}
              >
                <i className="fa fa-list-alt" />
                <span>Update HSN List</span>
              </button>
            </div>

            {(processStarted || statusMessage || progressValue > 0) && (
              <div className="sys-cmd-output" data-testid="system-command-output">
                <div className="progress sys-cmd-progress">
                  <div
                    className={`progress-bar ${statusType === "error" ? "progress-bar-danger" : "progress-bar-info"} ${processStarted ? "progress-bar-striped active" : ""}`}
                    role="progressbar"
                    aria-valuenow={progressValue}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    style={{ width: `${progressValue}%` }}
                  >
                    {progressValue}%
                  </div>
                </div>
                {statusMessage && (
                  <div className={`sys-cmd-status sys-cmd-status-${statusType}`}>
                    {statusMessage}
                  </div>
                )}
                {statusList.length > 0 && (
                  <ul className="sys-cmd-status-list">
                    {statusList.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
