import type { LicenseFlags } from "./menuCatalog";

export type AppUserRole = "owner" | "accountant" | "staff";

export interface MenuButtonMeta {
  posNum: string;
  className: string;
  sref: string;
  route: string;
  mainText: string;
  subText: string;
  svg: string;
  faIcon: string;
  ngShow: string;
  ngHide: string;
}

/** Permission keys disabled in standard Retail/Textile deployments (Mobile/Service/Design vertical). */
export const DISABLED_VERTICAL_PERMISSIONS = new Set([
  "p_BUYBACKSCHEME",
  "p_EMISCHEME",
  "p_RECHARGESCHEME",
  "p_SERVICECENTERMASTER",
  "p_PRODUCTDESIGN",
]);

export const DISABLED_VERTICAL_ROUTES = new Set([
  "/buybackscheme",
  "/emischeme",
  "/rechargescheme",
  "/servicecenter",
  "/productdesignmaster",
]);

export function isRouteAuthorizedForUser(
  pathname: string,
  userRole: AppUserRole
): boolean {
  const lower = pathname.toLowerCase().trim();
  if (DISABLED_VERTICAL_ROUTES.has(lower)) return false;
  if (userRole === "staff") {
    if (lower === "/user" || lower === "/trace" || lower === "/reportconfiguration") {
      return false;
    }
  }
  return true;
}

const ANAL_KEEP_POS = new Set(["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "15", "16"]);

export function hasMenuPermission(permKey: string, userRole: AppUserRole): boolean {
  if (DISABLED_VERTICAL_PERMISSIONS.has(permKey)) return false;
  if (userRole === "staff") {
    if (
      permKey.startsWith("p_RPT") ||
      permKey === "p_SALESCOMPARER" ||
      permKey === "p_USERMASTER" ||
      permKey === "p_SYSTEMCOMMANDS"
    ) {
      return false;
    }
  }
  return true;
}

export function isMenuButtonAuthorized(
  moduleKey: string,
  btn: MenuButtonMeta,
  userRole: AppUserRole,
  licenseFlags: LicenseFlags
): boolean {
  if (moduleKey === "sub_store" && (btn.posNum === "4" || btn.posNum === "17")) {
    return false;
  }
  if (moduleKey === "sub_anal" && !ANAL_KEEP_POS.has(btn.posNum)) {
    return false;
  }

  const expr = String(btn.ngShow || "").trim();
  if (!expr) return true;

  // Product Design Master requires explicit ShowProductDesign flag (disabled by default in Quanto)
  if (/\bShowProductDesign\b/.test(expr)) return false;

  // Check UserInfo.p_*.view clauses
  for (const m of expr.matchAll(/UserInfo\.(p_[A-Z0-9_]+)\.view/g)) {
    if (!hasMenuPermission(m[1], userRole)) return false;
  }

  // Check License.<flag> positive / negated clauses (except sub_pro HR cards 13-17 retained after HR removal)
  for (const m of expr.matchAll(/(!?)License\.([a-zA-Z0-9_]+)/g)) {
    const negated = m[1] === "!";
    const flagName = m[2] as keyof LicenseFlags;
    if (moduleKey === "sub_pro" && negated && flagName === "payroll") {
      continue;
    }
    if (flagName in licenseFlags) {
      const enabled = Boolean(licenseFlags[flagName]);
      if (negated ? enabled : !enabled) return false;
    }
  }

  return true;
}

export function getVisibleModuleButtons(
  moduleKey: string,
  buttons: MenuButtonMeta[],
  userRole: AppUserRole,
  licenseFlags: LicenseFlags
): MenuButtonMeta[] {
  return (buttons || []).filter((btn) => isMenuButtonAuthorized(moduleKey, btn, userRole, licenseFlags));
}
