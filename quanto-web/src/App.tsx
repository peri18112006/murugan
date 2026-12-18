
import React from "react";
import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import { MainLayout } from "./components/MainLayout";
import { QuantoProvider, useQuanto } from "./store/quantoStore";
import { ScreenStackProvider } from "./store/screenStack";
import { LoginPage } from "./pages/LoginPage";
import { MenuHubPage } from "./pages/MenuHubPage";
import { QuantoTemplatePage } from "./engine/QuantoTemplatePage";

const AppRoutes: React.FC = () => {
  const { state } = useQuanto();

  if (!state.isAuthenticated) {
    return (
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  return (
    <MainLayout>
      <Routes>
        <Route path="/login" element={<Navigate to="/submenusub_wh" replace />} />
        <Route path="/" element={<Navigate to="/submenusub_wh" replace />} />

        {/* Submenu Hubs exact copy of views/menu.html */}
        <Route path="/submenu" element={<MenuHubPage />} />
        <Route path="/submenusub_wh" element={<MenuHubPage activeModule="sub_wh" />} />
        <Route path="/submenusub_mfg" element={<MenuHubPage activeModule="sub_mfg" />} />
        <Route path="/submenusub_sales" element={<MenuHubPage activeModule="sub_sales" />} />
        <Route path="/submenusub_crm" element={<MenuHubPage activeModule="sub_crm" />} />
        <Route path="/submenusub_fin" element={<MenuHubPage activeModule="sub_fin" />} />
        <Route path="/submenusub_store" element={<MenuHubPage activeModule="sub_store" />} />
        <Route path="/submenusub_hr" element={<MenuHubPage activeModule="sub_hr" />} />
        <Route path="/submenusub_anal" element={<MenuHubPage activeModule="sub_anal" />} />
        <Route path="/submenusub_pro" element={<MenuHubPage activeModule="sub_pro" />} />
        <Route path="/submenusub_set" element={<MenuHubPage activeModule="sub_set" />} />

        {/* All 400+ Quanto Routes rendered directly from captured HTML views + controller data schemas */}
        <Route path="*" element={<QuantoTemplatePage />} />
      </Routes>
    </MainLayout>
  );
};

export function App() {
  return (
    <QuantoProvider>
      <HashRouter>
        <ScreenStackProvider>
          <AppRoutes />
        </ScreenStackProvider>
      </HashRouter>
    </QuantoProvider>
  );
}

export default App;
