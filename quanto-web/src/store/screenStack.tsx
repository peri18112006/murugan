import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

export interface ScreenDraftSnapshot {
  scope: Record<string, any>;
  activeTabMap: Record<string, string>;
  cleanSnapshot: string;
}

export interface ActiveScreenEscapeHandlers {
  route: string;
  isDirty: () => boolean;
  closeDropdown?: () => boolean;
  closeTopModal?: () => boolean;
  closeChildPanel?: () => boolean;
  fallbackRoute?: string;
}

interface UnsavedConfirmState {
  title: string;
  onDiscard: () => void;
}

interface ScreenStackContextValue {
  screenStack: string[];
  pushOrActivateScreen: (route: string) => void;
  closeActiveScreen: (options?: { skipConfirm?: boolean; fallbackRoute?: string }) => void;
  getDraftForRoute: (route: string) => ScreenDraftSnapshot | undefined;
  saveDraftForRoute: (route: string, draft: ScreenDraftSnapshot) => void;
  clearDraftForRoute: (route: string) => void;
  registerEscapeHandlers: (handlers: ActiveScreenEscapeHandlers | null) => void;
  handleGlobalEscape: () => boolean;
  unsavedConfirm: UnsavedConfirmState | null;
  dismissUnsavedConfirm: () => void;
  confirmDiscardAndClose: () => void;
}

const ScreenStackContext = createContext<ScreenStackContextValue | null>(null);

const normalizeRouteKey = (r: string) => {
  const clean = (r || "/submenusub_wh").trim();
  return clean.startsWith("/") ? clean : `/${clean}`;
};

export const ScreenStackProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const location = useLocation();
  const navigate = useNavigate();

  const [screenStack, setScreenStack] = useState<string[]>(() => [normalizeRouteKey(location.pathname)]);
  const draftCacheRef = useRef<Record<string, ScreenDraftSnapshot>>({});
  const escapeHandlersRef = useRef<ActiveScreenEscapeHandlers | null>(null);
  const skippingNextPushRef = useRef<boolean>(false);
  const [unsavedConfirm, setUnsavedConfirm] = useState<UnsavedConfirmState | null>(null);

  React.useEffect(() => {
    if (skippingNextPushRef.current) {
      skippingNextPushRef.current = false;
      return;
    }
    const key = normalizeRouteKey(location.pathname);
    if (key.toLowerCase() === "/login") return;
    setScreenStack((prev) => {
      const top = prev[prev.length - 1];
      if (top && top.toLowerCase() === key.toLowerCase()) return prev;
      return [...prev, key];
    });
  }, [location.pathname]);

  const pushOrActivateScreen = useCallback((route: string) => {
    const key = normalizeRouteKey(route);
    setScreenStack((prev) => {
      const top = prev[prev.length - 1];
      if (top && top.toLowerCase() === key.toLowerCase()) return prev;
      return [...prev, key];
    });
  }, []);

  const getDraftForRoute = useCallback((route: string) => {
    return draftCacheRef.current[normalizeRouteKey(route).toLowerCase()];
  }, []);

  const saveDraftForRoute = useCallback((route: string, draft: ScreenDraftSnapshot) => {
    draftCacheRef.current[normalizeRouteKey(route).toLowerCase()] = draft;
  }, []);

  const clearDraftForRoute = useCallback((route: string) => {
    delete draftCacheRef.current[normalizeRouteKey(route).toLowerCase()];
  }, []);

  const registerEscapeHandlers = useCallback((handlers: ActiveScreenEscapeHandlers | null) => {
    escapeHandlersRef.current = handlers;
  }, []);

  const performCloseScreen = useCallback(
    (fallbackRoute?: string) => {
      const activeKey = normalizeRouteKey(location.pathname);
      delete draftCacheRef.current[activeKey.toLowerCase()];

      let nextTarget: string | null = null;
      setScreenStack((prev) => {
        const trimmed = [...prev];
        if (trimmed.length > 0 && trimmed[trimmed.length - 1].toLowerCase() === activeKey.toLowerCase()) {
          trimmed.pop();
        }
        if (trimmed.length > 0) {
          nextTarget = trimmed[trimmed.length - 1];
          return trimmed;
        }
        const fb = normalizeRouteKey(fallbackRoute || escapeHandlersRef.current?.fallbackRoute || "/submenusub_wh");
        if (fb.toLowerCase() !== activeKey.toLowerCase()) {
          nextTarget = fb;
          return [fb];
        }
        return [activeKey];
      });

      window.setTimeout(() => {
        if (nextTarget && nextTarget.toLowerCase() !== activeKey.toLowerCase()) {
          skippingNextPushRef.current = true;
          navigate(nextTarget);
        }
      }, 0);
    },
    [location.pathname, navigate]
  );

  const closeActiveScreen = useCallback(
    (options?: { skipConfirm?: boolean; fallbackRoute?: string }) => {
      const handlers = escapeHandlersRef.current;
      const dirty = !options?.skipConfirm && handlers?.isDirty?.();
      if (dirty) {
        setUnsavedConfirm({
          title: handlers?.route || location.pathname,
          onDiscard: () => {
            setUnsavedConfirm(null);
            performCloseScreen(options?.fallbackRoute);
          },
        });
        return;
      }
      performCloseScreen(options?.fallbackRoute);
    },
    [location.pathname, performCloseScreen]
  );

  const dismissUnsavedConfirm = useCallback(() => setUnsavedConfirm(null), []);
  const confirmDiscardAndClose = useCallback(() => {
    setUnsavedConfirm((prev) => {
      if (prev) prev.onDiscard();
      return null;
    });
  }, []);

  const handleGlobalEscape = useCallback((): boolean => {
    // 1. Unsaved confirmation dialog open -> Escape means Stay on Screen
    if (unsavedConfirm) {
      setUnsavedConfirm(null);
      return true;
    }

    const handlers = escapeHandlersRef.current;
    // 2. Open dropdowns first
    if (document.querySelector(".quanto-select2-dropdown")) {
      window.dispatchEvent(new CustomEvent("quanto-close-dropdowns"));
      return true;
    }
    if (handlers?.closeDropdown?.()) {
      return true;
    }

    // 3. Topmost modal/popup
    if (handlers?.closeTopModal?.()) {
      return true;
    }

    // 4. Child sub-panel (e.g. Search mode opened from Edit mode or System Commands panel)
    if (handlers?.closeChildPanel?.()) {
      return true;
    }

    // 5. Active screen / tab -> check if stack has a previous screen or module hub parent
    const curKey = normalizeRouteKey(location.pathname);
    const hasPrevInStack = screenStack.length > 1;
    const hasParentFallback = Boolean(
      handlers?.fallbackRoute && normalizeRouteKey(handlers.fallbackRoute).toLowerCase() !== curKey.toLowerCase()
    );
    if (!hasPrevInStack && !hasParentFallback) {
      return false;
    }

    closeActiveScreen({ fallbackRoute: handlers?.fallbackRoute });
    return true;
  }, [unsavedConfirm, location.pathname, screenStack.length, closeActiveScreen]);

  const value = useMemo<ScreenStackContextValue>(
    () => ({
      screenStack,
      pushOrActivateScreen,
      closeActiveScreen,
      getDraftForRoute,
      saveDraftForRoute,
      clearDraftForRoute,
      registerEscapeHandlers,
      handleGlobalEscape,
      unsavedConfirm,
      dismissUnsavedConfirm,
      confirmDiscardAndClose,
    }),
    [
      screenStack,
      pushOrActivateScreen,
      closeActiveScreen,
      getDraftForRoute,
      saveDraftForRoute,
      clearDraftForRoute,
      registerEscapeHandlers,
      handleGlobalEscape,
      unsavedConfirm,
      dismissUnsavedConfirm,
      confirmDiscardAndClose,
    ]
  );

  return <ScreenStackContext.Provider value={value}>{children}</ScreenStackContext.Provider>;
};

export function useScreenStack(): ScreenStackContextValue {
  const ctx = useContext(ScreenStackContext);
  if (!ctx) throw new Error("useScreenStack must be used within ScreenStackProvider");
  return ctx;
}
