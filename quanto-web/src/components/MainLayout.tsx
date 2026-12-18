import React, { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import menuHtmlData from "../data/menuHtmlData.json";
import { getVisibleModuleButtons, type MenuButtonMeta } from "../data/menuVisibility";
import { QUANTO_ROUTES } from "../data/routesCatalog";
import {
  getCachedTransportWorkflow,
  getTransportWorkflowStepForRoute,
  refreshTransportWorkflow,
  subscribeTransportWorkflow,
  type TransportWorkflowState,
} from "../engine/transportWorkflow";
import { useScreenStack } from "../store/screenStack";
import { useQuanto } from "../store/quantoStore";
import { focusNextFormElement } from "../utils/keyboardNavigation";

interface TopCardMeta {
  key: string;
  route: string;
  imgSrc: string;
  mainText: string;
  subText: string;
  showExpr: string;
}

const SIDEBAR_MODULES: {
  key: string;
  label: string;
  subtitle: string;
  icon: string;
  route: string;
}[] = [
  { key: "sub_wh", label: "Warehouse", subtitle: "Warehouse", icon: "/clientside/dist/icon/warehouse.png", route: "/submenusub_wh" },
  { key: "sub_crm", label: "CRM", subtitle: "CRM", icon: "/clientside/dist/icon/crm6.png", route: "/submenusub_crm" },
  { key: "sub_sales", label: "Sales", subtitle: "Sales", icon: "/clientside/dist/icon/sale.png", route: "/submenusub_sales" },
  { key: "sub_fin", label: "Finance", subtitle: "Finance", icon: "/clientside/dist/icon/finance.png", route: "/submenusub_fin" },
  { key: "sub_store", label: "Store", subtitle: "Store", icon: "/clientside/dist/icon/purchase.png", route: "/submenusub_store" },
  { key: "sub_anal", label: "Analytical Solution", subtitle: "Analytical", icon: "/clientside/dist/icon/analytical.png", route: "/submenusub_anal" },
  { key: "sub_pro", label: "Masters", subtitle: "Masters", icon: "/clientside/dist/icon/product.png", route: "/submenusub_pro" },
  { key: "sub_set", label: "Settings", subtitle: "Setting", icon: "/clientside/dist/icon/settings.png", route: "/submenusub_set" },
];

export const MainLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { state, apiConnected, toasts, notify, logout, setLocationInfo, setPrinterInfo } = useQuanto();
  const { unsavedConfirm, dismissUnsavedConfirm, confirmDiscardAndClose, handleGlobalEscape } = useScreenStack();
  const location = useLocation();
  const navigate = useNavigate();

  const [sidebarExpanded, setSidebarExpanded] = useState(false);
  const [wfState, setWfState] = useState<TransportWorkflowState | null>(() => getCachedTransportWorkflow());

  useEffect(() => {
    const unsub = subscribeTransportWorkflow(setWfState);
    refreshTransportWorkflow();
    return unsub;
  }, []);

  const navigateWithWorkflowGuard = async (targetRoute: string) => {
    const step = getTransportWorkflowStepForRoute(targetRoute);
    if (step !== null && step > 1) {
      const liveWf = await refreshTransportWorkflow(step);
      if (liveWf && !liveWf.allowed && liveWf.redirect_route) {
        notify(liveWf.reason || "Complete previous Transport Entry steps first.", "error");
        navigate(liveWf.redirect_route);
        return;
      }
    }
    navigate(targetRoute);
  };
  const [hoveredMod, setHoveredMod] = useState<{ key: string; top: number } | null>(null);
  const [openTreeKey, setOpenTreeKey] = useState<string | null>(null);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [showPasscode, setShowPasscode] = useState(false);
  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [printerModalOpen, setPrinterModalOpen] = useState(false);
  const [jumpModalOpen, setJumpModalOpen] = useState(false);
  const [routeSearch, setRouteSearch] = useState("");

  const [locForm, setLocForm] = useState(state.locationInfo);
  const [prtForm, setPrtForm] = useState(state.printerInfo);

  const filterModuleButtons = (key: string, buttons: MenuButtonMeta[]) =>
    getVisibleModuleButtons(key, buttons, state.user.role, state.license.flags);

  const menuSections = (menuHtmlData as {
    topCards: TopCardMeta[];
    menuSections: Record<string, { showExpr: string; buttons: MenuButtonMeta[] }>;
  }).menuSections;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setJumpModalOpen((v) => !v);
        return;
      }
      if (e.key === "Escape") {
        if (unsavedConfirm) {
          e.preventDefault();
          dismissUnsavedConfirm();
          return;
        }
        if (document.querySelector(".quanto-select2-dropdown") || document.querySelector(".lrinbox-daterange-popover")) {
          if (handleGlobalEscape()) e.preventDefault();
          return;
        }
        if (userMenuOpen || hoveredMod) {
          e.preventDefault();
          setUserMenuOpen(false);
          setHoveredMod(null);
          return;
        }
        if (jumpModalOpen) {
          e.preventDefault();
          setJumpModalOpen(false);
          return;
        }
        if (printerModalOpen) {
          e.preventDefault();
          setPrinterModalOpen(false);
          return;
        }
        if (locationModalOpen) {
          e.preventDefault();
          setLocationModalOpen(false);
          return;
        }
        if (handleGlobalEscape()) {
          e.preventDefault();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [unsavedConfirm, dismissUnsavedConfirm, userMenuOpen, hoveredMod, jumpModalOpen, printerModalOpen, locationModalOpen, handleGlobalEscape]);

  const matchingRoutes = useMemo(() => {
    const q = routeSearch.trim().toLowerCase();
    const list = q
      ? QUANTO_ROUTES.filter(
          (r) =>
            r.state.toLowerCase().includes(q) ||
            r.url.toLowerCase().includes(q) ||
            r.controller.toLowerCase().includes(q)
        )
      : QUANTO_ROUTES.slice(0, 30);
    return list.slice(0, 30);
  }, [routeSearch]);

  return (
    <div
      className={`wrapper toggled ${sidebarExpanded ? "sidebar-open-wide" : ""}`}
      style={{ height: "auto", minHeight: "100vh" }}
    >
      {/* Top Header matching svs.quantosaas.com index */}
      <header className="main-header no-print">
        <a
          href="#/home"
          className="logo"
          onClick={(e) => {
            e.preventDefault();
            navigate("/home");
          }}
        >
          <span className="logo-mini" style={{ display: sidebarExpanded ? "none" : "inline-block" }}>
            <img src="/clientside/assets/images/quanto_logo.png" alt="Quanto" style={{ width: 60 }} />
          </span>
          <span className="logo-lg" style={{ display: sidebarExpanded ? "inline-block" : "none" }}>
            <img src="/clientside/assets/images/quanto-banner.png" alt="Quanto" style={{ maxHeight: 42 }} />
          </span>
        </a>

        <nav
          className="navbar navbar-static-top top-gradient"
          style={{
            backgroundColor: "#003d55",
            borderLeft: "1px solid #003d55",
            borderBottom: "1px solid #003d55",
          }}
          role="navigation"
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10, paddingLeft: 10 }}>
            <a
              href="#toggle"
              onClick={(e) => {
                e.preventDefault();
                setSidebarExpanded((v) => !v);
                setHoveredMod(null);
              }}
              style={{ color: "#fff", padding: "6px 8px", fontSize: 16 }}
              title="Toggle Sidebar"
            >
              <i className="fa fa-bars" />
            </a>
            <span style={{ color: "#e2e8f0", fontSize: 13, fontWeight: 600 }}>
              {state.license.company}
            </span>
            <span style={{ color: "#93c5fd", fontSize: 11.5 }} className="hidden-xs">
              ({state.locationInfo.location} · {state.locationInfo.counter})
            </span>
          </div>

          <div className="navbar-custom-menu" style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <button
              type="button"
              className="quick-jump-pill hidden-xs"
              onClick={() => setJumpModalOpen(true)}
              title="Jump to any of 443 Quanto routes (Ctrl+K)"
            >
              <i className="fa fa-search" />
              <span>Screens (443)</span>
            </button>

            <span
              className="hidden-xs"
              style={{
                fontSize: 11,
                fontWeight: 600,
                padding: "3px 8px",
                borderRadius: 10,
                background: apiConnected ? "#00a65a" : "#d97706",
                color: "#fff",
              }}
            >
              {apiConnected ? "API: SQLite Live" : "Local Mode"}
            </span>

            <ul className="nav navbar-nav">
              <li className="dropdown messages-menu">
                <a
                  href="#/Intray"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate("/Intray");
                  }}
                  title="Intray Messages"
                >
                  <i className="fa fa-envelope-o" style={{ fontSize: "x-large", color: "white" }} />
                  <span className="label label-success">4</span>
                </a>
              </li>
              <li className="dropdown messages-menu">
                <a
                  href="#/Widgets"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate("/Widgets");
                  }}
                  title="Analytical Widgets"
                >
                  <i className="fa fa-pie-chart" style={{ fontSize: "x-large", color: "white" }} />
                </a>
              </li>
              <li className="dropdown messages-menu">
                <a
                  href="#/AIDashboard"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate("/AIDashboard");
                  }}
                  title="AI Dashboard"
                >
                  <i className="fa fa-magic" style={{ fontSize: "x-large", color: "white" }} />
                </a>
              </li>

              <li className={`dropdown user user-menu ${userMenuOpen ? "open" : ""}`}>
                <a
                  href="#user"
                  className="dropdown-toggle"
                  onClick={(e) => {
                    e.preventDefault();
                    setUserMenuOpen((v) => !v);
                  }}
                >
                  <img
                    src="/clientside/dist/img/man.png"
                    style={{
                      border: "2px solid black",
                      borderRadius: "50%",
                      width: 28,
                      height: 28,
                      marginRight: 6,
                    }}
                    className="user-image"
                    alt="User Image"
                  />
                  <span className="hidden-xs" style={{ color: "#fff" }}>
                    {state.user.title}
                  </span>
                </a>

                {userMenuOpen && (
                  <ul className="dropdown-menu" style={{ right: 0, left: "auto" }}>
                    <li className="user-header" style={{ position: "relative" }}>
                      <div
                        style={{
                          position: "absolute",
                          top: 10,
                          right: 10,
                          fontSize: "small",
                          fontWeight: "bold",
                          color: "white",
                          cursor: "pointer",
                        }}
                        onClick={() => setShowPasscode((v) => !v)}
                      >
                        {showPasscode ? state.user.passcode : "***"}
                      </div>
                      <img src="/clientside/dist/img/man.png" className="img-circle" alt="User" />
                      <p>
                        {state.user.title} - {state.user.designation}
                        <small>Logged since {state.user.loggedOn}</small>
                      </p>
                    </li>
                    <li className="user-footer">
                      <div className="pull-left">
                        <a
                          href="#loc"
                          className="btn btn-default btn-flat"
                          onClick={(e) => {
                            e.preventDefault();
                            setLocForm(state.locationInfo);
                            setLocationModalOpen(true);
                            setUserMenuOpen(false);
                          }}
                        >
                          Location
                        </a>
                      </div>
                      <div className="pull-left" style={{ marginLeft: 4 }}>
                        <a
                          href="#prt"
                          className="btn btn-default btn-flat"
                          onClick={(e) => {
                            e.preventDefault();
                            setPrtForm(state.printerInfo);
                            setPrinterModalOpen(true);
                            setUserMenuOpen(false);
                          }}
                        >
                          Printer
                        </a>
                      </div>
                      <div className="pull-right">
                        <a
                          href="#logout"
                          className="btn btn-default btn-flat"
                          onClick={(e) => {
                            e.preventDefault();
                            setUserMenuOpen(false);
                            logout();
                          }}
                        >
                          Sign out
                        </a>
                      </div>
                    </li>
                  </ul>
                )}
              </li>
            </ul>
          </div>
        </nav>
      </header>

      {/* Left Column Sidebar matching svs.quantosaas.com */}
      <aside
        className="main-sidebar no-print"
        onMouseLeave={() => setHoveredMod(null)}
      >
        <section className="sidebar">
          <ul
            className="sidebar-menu"
            style={{ marginTop: 6, borderTop: "1px solid white" }}
          >
            {SIDEBAR_MODULES.map((mod) => {
              const sec = menuSections[mod.key];
              const items = filterModuleButtons(mod.key, sec?.buttons || []);
              const isCurrent =
                location.pathname.toLowerCase() === mod.route.toLowerCase() ||
                items.some((b) => b.route.toLowerCase() === location.pathname.toLowerCase());
              const isOpen = openTreeKey === mod.key;

              return (
                <li
                  key={mod.key}
                  className={`treeview ${isCurrent ? "active" : ""} ${isOpen ? "menu-open" : ""}`}
                  onMouseEnter={(e) => {
                    if (!sidebarExpanded) {
                      const rect = e.currentTarget.getBoundingClientRect();
                      setHoveredMod({ key: mod.key, top: Math.min(rect.top, window.innerHeight - 360) });
                    }
                  }}
                >
                  <a
                    href={`#${mod.route}`}
                    onClick={(e) => {
                      e.preventDefault();
                      if (sidebarExpanded) {
                        setOpenTreeKey((prev) => (prev === mod.key ? null : mod.key));
                      }
                      navigate(mod.route);
                      setHoveredMod(null);
                    }}
                  >
                    <div style={{ display: sidebarExpanded ? "flex" : "inline", alignItems: "center", gap: 8 }}>
                      <img src={mod.icon} className="icon-size" alt={mod.label} />
                      <div className="row text-center subtitle">{mod.subtitle}</div>
                    </div>
                    <span className="treemenuheader">{mod.label}</span>
                    <i className="treemenuheader fa fa-angle-left pull-right" />
                  </a>

                  {sidebarExpanded && (
                    <ul className="treeview-menu">
                      {items.map((btn) => {
                        const wfStep = btn.route ? getTransportWorkflowStepForRoute(btn.route) : null;
                        const maxUnlocked = wfState?.unlocked_max_step ?? 1;
                        const isLocked = wfStep !== null && wfStep > maxUnlocked;
                        return (
                        <li key={btn.sref || btn.mainText}>
                          <a
                            href={btn.route ? `#${btn.route}` : "#/submenusub_set?commands=1"}
                            aria-disabled={isLocked ? "true" : undefined}
                            style={isLocked ? { opacity: 0.65 } : undefined}
                            onClick={(e) => {
                              e.preventDefault();
                              navigateWithWorkflowGuard(btn.route || "/submenusub_set?commands=1");
                            }}
                          >
                            <i className={isLocked ? "fa fa-lock" : "fa fa-gg"} /> {btn.mainText}
                          </a>
                        </li>
                        );
                      })}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        </section>

        {/* Flyout Submenu when collapsed mini-sidebar is hovered */}
        {!sidebarExpanded && hoveredMod && (
          <ul
            className="quanto-flyout-menu"
            style={{ top: Math.max(50, hoveredMod.top) }}
            onMouseLeave={() => setHoveredMod(null)}
          >
            <li className="flyout-title">
              {SIDEBAR_MODULES.find((m) => m.key === hoveredMod.key)?.label}
            </li>
            {filterModuleButtons(hoveredMod.key, menuSections[hoveredMod.key]?.buttons || []).map((btn) => {
              const wfStep = btn.route ? getTransportWorkflowStepForRoute(btn.route) : null;
              const maxUnlocked = wfState?.unlocked_max_step ?? 1;
              const isLocked = wfStep !== null && wfStep > maxUnlocked;
              return (
              <li key={btn.sref || btn.mainText}>
                <a
                  href={btn.route ? `#${btn.route}` : "#/submenusub_set?commands=1"}
                  aria-disabled={isLocked ? "true" : undefined}
                  style={isLocked ? { opacity: 0.65 } : undefined}
                  onClick={(e) => {
                    e.preventDefault();
                    setHoveredMod(null);
                    navigateWithWorkflowGuard(btn.route || "/submenusub_set?commands=1");
                  }}
                >
                  <i className={isLocked ? "fa fa-lock" : "fa fa-gg"} style={{ color: isLocked ? "#94a3b8" : "#3c8dbc" }} />
                  <span>{btn.mainText}</span>
                </a>
              </li>
              );
            })}
          </ul>
        )}
      </aside>

      {/* Main Content Container */}
      <div className="main-container side_open_width">
        <div style={{ marginTop: 0 }}>{children}</div>
      </div>

      {/* Footer matching svs.quantosaas.com */}
      <footer className="main-footer side_open_width no-print">
        <div className="pull-right hidden-xs">
          <b>Customer Care +91 93840 30115/6/7</b>
        </div>
        <strong>
          <b>License</b>&nbsp;:&nbsp;{state.license.key}&nbsp;&nbsp;&copy;&nbsp;
          <a href="http://quantoretail.com" target="_blank" rel="noreferrer">
            STORE SOFT SOLUTION PVT LTD.,
          </a>
          .
        </strong>
      </footer>

      {/* Toasts */}
      {toasts.slice(-1).map((t) => (
        <div key={t.id} className={`quanto-toast ${t.type}`}>
          {t.text}
        </div>
      ))}

      {/* Location Modal (ng-template id="LocationList") */}
      {locationModalOpen && (
        <div className="ngdialog-react-backdrop" onClick={() => setLocationModalOpen(false)}>
          <div className="ngdialog-react-content" style={{ maxWidth: 500 }} onClick={(e) => e.stopPropagation()}>
            <h4 style={{ marginTop: 0, color: "#003d55", borderBottom: "1px solid #eee", paddingBottom: 8 }}>
              <i className="fa fa-map-marker" /> Location & Counter Selection
            </h4>
            <div className="form-horizontal">
              <div className="form-group">
                <label className="col-md-4 control-label">Company</label>
                <div className="col-md-8">
                  <select
                    className="form-control input-sm"
                    value={locForm.company}
                    onChange={(e) => setLocForm({ ...locForm, company: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        focusNextFormElement(e.currentTarget);
                      }
                    }}
                  >
                    <option value="SRI MURUGAN SILKS">SRI MURUGAN SILKS</option>
                  </select>
                </div>
              </div>
              <div className="form-group">
                <label className="col-md-4 control-label">Location</label>
                <div className="col-md-8">
                  <select
                    className="form-control input-sm"
                    value={locForm.location}
                    onChange={(e) => setLocForm({ ...locForm, location: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        focusNextFormElement(e.currentTarget);
                      }
                    }}
                  >
                    <option value="Main Showroom - Madurai">Main Showroom - Madurai</option>
                    <option value="Central Warehouse - Avaniyapuram">Central Warehouse - Avaniyapuram</option>
                    <option value="Silk Annex - Vilakkuthoon">Silk Annex - Vilakkuthoon</option>
                  </select>
                </div>
              </div>
              <div className="form-group">
                <label className="col-md-4 control-label">Counter</label>
                <div className="col-md-8">
                  <select
                    className="form-control input-sm"
                    value={locForm.counter}
                    onChange={(e) => setLocForm({ ...locForm, counter: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        focusNextFormElement(e.currentTarget);
                      }
                    }}
                  >
                    <option value="Counter-01">Counter-01</option>
                    <option value="Counter-02">Counter-02</option>
                    <option value="Counter-03">Counter-03</option>
                  </select>
                </div>
              </div>
              <div className="form-group">
                <label className="col-md-4 control-label">Billing Date</label>
                <div className="col-md-8">
                  <input
                    type="date"
                    className="form-control input-sm"
                    value={locForm.billingDate}
                    onChange={(e) => setLocForm({ ...locForm, billingDate: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        focusNextFormElement(e.currentTarget);
                      }
                    }}
                  />
                </div>
              </div>
            </div>
            <div className="text-right" style={{ marginTop: 12 }}>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setLocationInfo(locForm);
                  setLocationModalOpen(false);
                }}
              >
                Select
              </button>{" "}
              <button
                type="button"
                className="btn btn-default btn-sm"
                onClick={() => setLocationModalOpen(false)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Printer Modal (ng-template id="PrinterList") */}
      {printerModalOpen && (
        <div className="ngdialog-react-backdrop" onClick={() => setPrinterModalOpen(false)}>
          <div className="ngdialog-react-content" style={{ maxWidth: 500 }} onClick={(e) => e.stopPropagation()}>
            <h4 style={{ marginTop: 0, color: "#003d55", borderBottom: "1px solid #eee", paddingBottom: 8 }}>
              <i className="fa fa-print" /> Printer Configuration
            </h4>
            <div className="form-horizontal">
              <div className="form-group">
                <label className="col-md-4 control-label">Print Server</label>
                <div className="col-md-8">
                  <input
                    className="form-control input-sm"
                    value={prtForm.server}
                    onChange={(e) => setPrtForm({ ...prtForm, server: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        focusNextFormElement(e.currentTarget);
                      }
                    }}
                  />
                </div>
              </div>
              <div className="form-group">
                <label className="col-md-4 control-label">Printer</label>
                <div className="col-md-8">
                  <input
                    className="form-control input-sm"
                    value={prtForm.printer}
                    onChange={(e) => setPrtForm({ ...prtForm, printer: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        focusNextFormElement(e.currentTarget);
                      }
                    }}
                  />
                </div>
              </div>
              <div className="form-group">
                <label className="col-md-4 control-label">Paper Size</label>
                <div className="col-md-8">
                  <select
                    className="form-control input-sm"
                    value={prtForm.paperSize}
                    onChange={(e) => setPrtForm({ ...prtForm, paperSize: e.target.value })}
                  >
                    <option value="80mm Thermal">80mm Thermal</option>
                    <option value="A4 Laser">A4 Laser</option>
                    <option value="Barcode 50x25mm">Barcode 50x25mm</option>
                  </select>
                </div>
              </div>
            </div>
            <div className="text-right" style={{ marginTop: 12 }}>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setPrinterInfo(prtForm);
                  setPrinterModalOpen(false);
                }}
              >
                Select
              </button>{" "}
              <button
                type="button"
                className="btn btn-default btn-sm"
                onClick={() => setPrinterModalOpen(false)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Jump Modal for all 443 Quanto Routes */}
      {jumpModalOpen && (
        <div className="ngdialog-react-backdrop" onClick={() => setJumpModalOpen(false)}>
          <div className="ngdialog-react-content" style={{ maxWidth: 680 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
              <h4 style={{ margin: 0, color: "#003d55" }}>
                <i className="fa fa-sitemap" /> Jump to Any Quanto Screen (443 States)
              </h4>
              <button type="button" className="btn btn-default btn-xs" onClick={() => setJumpModalOpen(false)}>
                Close
              </button>
            </div>
            <input
              type="text"
              className="form-control"
              placeholder="Search route, controller, or screen (e.g. Voucher, DirectPurchase, LRPOGrn, Customer, StockAdj)..."
              value={routeSearch}
              onChange={(e) => setRouteSearch(e.target.value)}
              autoFocus
            />
            <div style={{ maxHeight: 360, overflowY: "auto", marginTop: 10 }}>
              <table className="table table-bordered table-condensed table-hover" style={{ marginBottom: 0 }}>
                <thead>
                  <tr>
                    <th>State</th>
                    <th>URL</th>
                    <th>Controller</th>
                    <th>Template</th>
                  </tr>
                </thead>
                <tbody>
                  {matchingRoutes.map((r) => {
                    const targetRoute = r.url || `/${r.state}`;
                    const wfStep = getTransportWorkflowStepForRoute(targetRoute);
                    const isLocked = wfStep !== null && wfStep > (wfState?.unlocked_max_step ?? 1);
                    return (
                    <tr
                      key={r.state + r.url}
                      style={{ cursor: isLocked ? "not-allowed" : "pointer", opacity: isLocked ? 0.65 : 1 }}
                      onClick={() => {
                        setJumpModalOpen(false);
                        navigateWithWorkflowGuard(targetRoute);
                      }}
                    >
                      <td><b>{r.state}</b> {isLocked && <i className="fa fa-lock" style={{ color: "#94a3b8", marginLeft: 4 }} />}</td>
                      <td><code>#{targetRoute}</code></td>
                      <td>{r.controller}</td>
                      <td style={{ fontSize: 11, color: "#666" }}>{r.templateUrl}</td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
      {/* Global Unsaved Changes Confirmation Modal */}
      {unsavedConfirm && (
        <div
          className="quanto-unsaved-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="quanto-unsaved-title"
          onClick={dismissUnsavedConfirm}
        >
          <div className="quanto-unsaved-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="quanto-unsaved-header" id="quanto-unsaved-title">
              <i className="fa fa-exclamation-triangle" style={{ color: "#f39c12" }} />
              <span>Unsaved Changes</span>
            </div>
            <div className="quanto-unsaved-body">
              You have unsaved changes on this screen. Do you want to discard your changes and close this screen?
            </div>
            <div className="quanto-unsaved-footer">
              <button
                type="button"
                className="btn btn-default btn-sm"
                autoFocus
                onClick={dismissUnsavedConfirm}
              >
                Stay on Screen
              </button>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={confirmDiscardAndClose}
              >
                Discard &amp; Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
