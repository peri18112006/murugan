import React, { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import menuHtmlData from "../data/menuHtmlData.json";
import { getVisibleModuleButtons, hasMenuPermission, type MenuButtonMeta } from "../data/menuVisibility";
import { SystemCommandsPanel } from "../components/SystemCommandsPanel";
import {
  getCachedTransportWorkflow,
  getTransportWorkflowStepForRoute,
  refreshTransportWorkflow,
  subscribeTransportWorkflow,
  type TransportWorkflowState,
} from "../engine/transportWorkflow";
import { useScreenStack } from "../store/screenStack";
import { useQuanto } from "../store/quantoStore";

interface TopCardMeta {
  key: string;
  route: string;
  imgSrc: string;
  mainText: string;
  subText: string;
  showExpr: string;
}

export const MenuHubPage: React.FC<{ activeModule?: string }> = ({ activeModule = "sub_wh" }) => {
  const { state, notify } = useQuanto();
  const { registerEscapeHandlers } = useScreenStack();
  const navigate = useNavigate();
  const location = useLocation();

  const data = menuHtmlData as {
    topCards: TopCardMeta[];
    menuSections: Record<string, { showExpr: string; buttons: MenuButtonMeta[] }>;
  };

  const [selectedKey, setSelectedKey] = useState<string>(activeModule || "sub_wh");
  const isSingleHubDefault = (k: string) =>
    k === "sub_fin" || k === "sub_store" || k === "sub_anal" || k === "sub_set";
  const [showAllModules, setShowAllModules] = useState<boolean>(!isSingleHubDefault(activeModule));
  const [showSystemCommands, setShowSystemCommands] = useState<boolean>(
    activeModule === "sub_set" &&
      new URLSearchParams(location.search).get("commands") === "1" &&
      hasMenuPermission("p_SYSTEMCOMMANDS", state.user.role)
  );
  const [wfState, setWfState] = useState<TransportWorkflowState | null>(() => getCachedTransportWorkflow());

  useEffect(() => {
    const unsub = subscribeTransportWorkflow(setWfState);
    refreshTransportWorkflow();
    return unsub;
  }, []);

  useEffect(() => {
    registerEscapeHandlers({
      route: location.pathname,
      isDirty: () => false,
      closeChildPanel: () => {
        if (selectedKey === "sub_set" && showSystemCommands) {
          setShowSystemCommands(false);
          if (location.search) navigate("/submenusub_set");
          return true;
        }
        return false;
      },
      fallbackRoute: selectedKey === "sub_set" ? "/submenusub_set" : undefined,
    });
    return () => registerEscapeHandlers(null);
  }, [registerEscapeHandlers, location.pathname, location.search, selectedKey, showSystemCommands, navigate]);

  // Sync if prop changes from URL navigation (#/submenusub_wh, #/submenusub_sales, etc.)
  React.useEffect(() => {
    if (activeModule) {
      setSelectedKey(activeModule);
      setShowAllModules(!isSingleHubDefault(activeModule));
      const openCmd =
        activeModule === "sub_set" &&
        new URLSearchParams(location.search).get("commands") === "1" &&
        hasMenuPermission("p_SYSTEMCOMMANDS", state.user.role);
      setShowSystemCommands(openCmd);
    }
  }, [activeModule, location.search, state.user.role]);

  const activeSection = useMemo(() => {
    const sec = data.menuSections[selectedKey] || data.menuSections["sub_wh"];
    return {
      ...sec,
      buttons: getVisibleModuleButtons(selectedKey, sec?.buttons || [], state.user.role, state.license.flags),
    };
  }, [data.menuSections, selectedKey, state.user.role, state.license.flags]);

  const isSingleHub =
    selectedKey === "sub_fin" ||
    selectedKey === "sub_store" ||
    selectedKey === "sub_anal" ||
    selectedKey === "sub_set";
  const containerClass =
    selectedKey === "sub_set" && isSingleHub && !showAllModules
      ? "container settings-hub-container"
      : isSingleHub
        ? "container finance-hub-container"
        : "container";
  const visibleTopCards = useMemo(
    () =>
      data.topCards
        .filter((card) => card.key !== "sub_mfg" && card.key !== "sub_hr")
        .filter((card) => showAllModules || card.key === selectedKey),
    [data.topCards, showAllModules, selectedKey]
  );

  return (
    <div className="content-wrapper" style={{ backgroundColor: "white" }}>
      <div
        className={containerClass}
        style={isSingleHub ? undefined : { width: "100%", maxWidth: "100%" }}
      >
        <div className="row">
          {/* Top Module Cards exact copy of views/menu.html .main-menu-container */}
          <div className="col-lg-12" style={{ paddingTop: 15 }}>
            <div className="main-menu-container">
              {visibleTopCards.map((card) => {
                const isSelected = selectedKey === card.key;
                return (
                  <div
                    key={card.key}
                    role="button"
                    tabIndex={0}
                    aria-label={`${card.mainText} - ${card.subText}`}
                    className={`btn btn-warehouse-card cardd col-md-2 col-sm-3 ${
                      isSelected && !isSingleHub ? "selected-card" : ""
                    }`}
                    onClick={() => {
                      if (card.key === selectedKey && isSingleHub) {
                        if (showSystemCommands) {
                          setShowSystemCommands(false);
                          if (location.search) navigate("/submenusub_set");
                          return;
                        }
                        setShowAllModules((v) => !v);
                        return;
                      }
                      setSelectedKey(card.key);
                      setShowAllModules(!isSingleHubDefault(card.key));
                      setShowSystemCommands(false);
                      navigate(card.route);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        e.currentTarget.click();
                      }
                    }}
                  >
                    <img
                      src={`/${card.imgSrc}`}
                      alt={card.mainText}
                      style={{ width: 64, height: 64, marginLeft: 8, objectFit: "contain" }}
                    />
                    <div className="btn-text">
                      <div className="main-text">{card.mainText}</div>
                      <div className="sub-text">{card.subText}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* System Commands Panel (toggled by card #12 System Command, matching menu.html lines 118-361) */}
          {selectedKey === "sub_set" && showSystemCommands && (
            <div className="col-lg-12" style={{ paddingTop: 4 }}>
              <SystemCommandsPanel
                orgId={1}
                notify={notify}
                onBack={() => {
                  setShowSystemCommands(false);
                  if (location.search) navigate("/submenusub_set");
                }}
              />
            </div>
          )}

          {/* Active Section Submenu Buttons exact copy of views/menu.html .warehouse-section */}
          {!(selectedKey === "sub_set" && showSystemCommands) && (
            <div className="col-lg-12" style={{ paddingTop: 5 }}>
              <div className="warehouse-section">
                {(activeSection?.buttons || []).map((btn, idx) => {
                  const wfStep = btn.route ? getTransportWorkflowStepForRoute(btn.route) : null;
                  const maxUnlocked = wfState?.unlocked_max_step ?? 1;
                  const isLocked = wfStep !== null && wfStep > maxUnlocked;
                  return (
                  <a
                    key={`${selectedKey}-${btn.sref || btn.mainText}-${idx}`}
                    href={btn.route ? `#${btn.route}` : "#/submenusub_set?commands=1"}
                    aria-label={`${btn.mainText} - ${btn.subText}`}
                    aria-disabled={isLocked ? "true" : undefined}
                    title={isLocked ? `Locked: Complete Step ${maxUnlocked} first` : btn.mainText}
                    className={`${btn.className || "btn btn-single-row cardd menu_button_1"} ${isLocked ? "quanto-menu-locked" : ""}`}
                    onClick={async (e) => {
                      e.preventDefault();
                      if (btn.route) {
                        const targetStep = getTransportWorkflowStepForRoute(btn.route);
                        if (targetStep !== null && targetStep > 1) {
                          const liveWf = await refreshTransportWorkflow(targetStep);
                          if (liveWf && !liveWf.allowed && liveWf.redirect_route) {
                            notify(liveWf.reason || "Complete previous Transport Entry steps first.", "error");
                            navigate(liveWf.redirect_route);
                            return;
                          }
                        }
                        navigate(btn.route);
                      } else if (selectedKey === "sub_set") {
                        setShowSystemCommands(true);
                      }
                    }}
                  >
                    {btn.posNum && <div className="position-number">{btn.posNum}</div>}
                    {isLocked && (
                      <span className="quanto-card-lock-badge" title="Complete previous Transport Entry step first">
                        <i className="fa fa-lock" />
                      </span>
                    )}
                    {btn.svg ? (
                      <span
                        style={{ display: "inline-flex", alignItems: "center" }}
                        dangerouslySetInnerHTML={{ __html: btn.svg }}
                      />
                    ) : btn.faIcon ? (
                      <i className={`${btn.faIcon} btn-icon`} />
                    ) : null}
                    <div className="btn-text">
                      <div className="main-text">{btn.mainText}</div>
                      <div className="sub-text">{isLocked ? "Locked (Step Sequence)" : btn.subText}</div>
                    </div>
                  </a>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
