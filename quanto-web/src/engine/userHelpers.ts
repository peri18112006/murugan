import { apiClient } from "../api/client";

function formatErr(err: any, fallback: string): string {
  const detail = err?.response?.data?.detail ?? err?.detail ?? err?.message;
  return detail ? String(detail) : fallback;
}

export function buildPermissionListFromRef(
  refpermission: any[],
  savedPermList?: any[]
): any[] {
  const savedModMap = new Map<string, any>();
  for (const sm of Array.isArray(savedPermList) ? savedPermList : []) {
    if (sm?.code) savedModMap.set(String(sm.code).toUpperCase(), sm);
  }
  return (Array.isArray(refpermission) ? refpermission : []).map((mod: any) => {
    const mCode = String(mod.code || "").toUpperCase();
    const sMod = savedModMap.get(mCode);
    const savedChildMap = new Map<string, any>();
    for (const sc of Array.isArray(sMod?.list) ? sMod.list : []) {
      if (sc?.code) savedChildMap.set(String(sc.code).toUpperCase(), sc);
    }
    const children = (Array.isArray(mod.list) ? mod.list : []).map((ch: any) => {
      const cCode = String(ch.code || "").toUpperCase();
      const sCh = savedChildMap.get(cCode);
      return {
        id: ch.id,
        code: ch.code,
        name: ch.name,
        view: Boolean(sCh?.view),
        create: Boolean(sCh?.create),
        modify: Boolean(sCh?.modify),
        delete: Boolean(sCh?.delete),
        print: Boolean(sCh?.print),
      };
    });
    const mView = sMod ? Boolean(sMod.view) : children.some((c: any) => c.view);
    const mCreate = sMod ? Boolean(sMod.create) : children.some((c: any) => c.create);
    const mModify = sMod ? Boolean(sMod.modify) : children.some((c: any) => c.modify);
    const mDelete = sMod ? Boolean(sMod.delete) : children.some((c: any) => c.delete);
    const mPrint = sMod ? Boolean(sMod.print) : children.some((c: any) => c.print);
    return {
      id: mod.id,
      code: mod.code,
      name: mod.name,
      showdetail: false,
      view: mView,
      create: mCreate,
      modify: mModify,
      delete: mDelete,
      print: mPrint,
      list: children,
    };
  });
}

function applyCheckboxSelection(list: any[], selectedSet: Set<string>, byCode = false): any[] {
  return (Array.isArray(list) ? list : []).map((item: any) => {
    const key = byCode ? String(item.code || "").toUpperCase() : String(item.id ?? "");
    return { ...item, view: selectedSet.has(key) };
  });
}

function allChecked(list: any[]): boolean {
  return Array.isArray(list) && list.length > 0 && list.every((it: any) => Boolean(it.view));
}

export function hydrateUserScope(
  userObj: Record<string, any>,
  baseScope: Record<string, any>
): Record<string, any> {
  const permList = buildPermissionListFromRef(
    baseScope.refpermission || [],
    userObj.permissionlist || []
  );
  const locSet = new Set<string>((userObj.locationids || []).map((x: any) => String(x)));
  const compSet = new Set<string>((userObj.companyids || []).map((x: any) => String(x)));
  const secSet = new Set<string>((userObj.sectionids || []).map((x: any) => String(x)));
  const splSet = new Set<string>((userObj.specialpermissions || []).map((x: any) => String(x).toUpperCase()));
  const datSet = new Set<string>((userObj.datapermissions || []).map((x: any) => String(x).toUpperCase()));

  const reflocation = applyCheckboxSelection(baseScope.reflocation || [], locSet, false);
  const refcompany = applyCheckboxSelection(baseScope.refcompany || [], compSet, false);
  const refsection = applyCheckboxSelection(baseScope.refsection || [], secSet, false);
  const refspppermission = applyCheckboxSelection(baseScope.refspppermission || [], splSet, true);
  const refdatpermission = applyCheckboxSelection(baseScope.refdatpermission || [], datSet, true);

  return {
    User: {
      id: Number(userObj.id || 0),
      employeeid: userObj.employeeid ?? "",
      username: userObj.username || "",
      fullname: userObj.fullname || "",
      password: "",
      confirmpassword: "",
      changepassword: false,
      roleprofileid: userObj.roleprofileid || "ADMIN",
      role: userObj.role ?? 1,
      accesskey: userObj.accesskey || "",
      landingscreen: userObj.landingscreen || "Dashboard",
      isactive: userObj.isactive !== undefined ? Boolean(userObj.isactive) : true,
      alloweddiscount: userObj.alloweddiscount ?? 0,
      allowedcredit: userObj.allowedcredit ?? 0,
      isglobal: Boolean(userObj.isglobal),
      security: {
        locationid: userObj.security?.locationid ?? "",
        counterid: userObj.security?.counterid ?? "",
        from: userObj.security?.from || "",
        to: userObj.security?.to || "",
      },
      alllocation: allChecked(reflocation),
      allcompany: allChecked(refcompany),
      allsection: allChecked(refsection),
    },
    permissionlist: permList,
    reflocation,
    refcompany,
    refsection,
    refspppermission,
    refdatpermission,
    accessiblecustomerSorted: Array.isArray(userObj.accessiblecustomer) ? [...userObj.accessiblecustomer] : [],
    allview: permList.length > 0 && permList.every((m: any) => Boolean(m.view)),
    allcreate: permList.length > 0 && permList.every((m: any) => Boolean(m.create)),
    allmodify: permList.length > 0 && permList.every((m: any) => Boolean(m.modify)),
    alldelete: permList.length > 0 && permList.every((m: any) => Boolean(m.delete)),
    allprint: permList.length > 0 && permList.every((m: any) => Boolean(m.print)),
    allspecial: allChecked(refspppermission),
    alldata: allChecked(refdatpermission),
  };
}

export function createNewUserScope(baseScope: Record<string, any>): Record<string, any> {
  const permList = buildPermissionListFromRef(baseScope.refpermission || [], []);
  const clearList = (list: any[]) =>
    (Array.isArray(list) ? list : []).map((it: any) => ({ ...it, view: false }));
  return {
    User: {
      id: 0,
      employeeid: "",
      username: "",
      fullname: "",
      password: "",
      confirmpassword: "",
      changepassword: true,
      roleprofileid: "",
      role: "",
      accesskey: "",
      landingscreen: "Dashboard",
      isactive: true,
      alloweddiscount: "",
      allowedcredit: "",
      isglobal: false,
      security: { locationid: "", counterid: "", from: "", to: "" },
      alllocation: false,
      allcompany: false,
      allsection: false,
    },
    permissionlist: permList,
    reflocation: clearList(baseScope.reflocation || []),
    refcompany: clearList(baseScope.refcompany || []),
    refsection: clearList(baseScope.refsection || []),
    refspppermission: clearList(baseScope.refspppermission || []),
    refdatpermission: clearList(baseScope.refdatpermission || []),
    accessiblecustomerSorted: [],
    allview: false,
    allcreate: false,
    allmodify: false,
    alldelete: false,
    allprint: false,
    allspecial: false,
    alldata: false,
  };
}

function buildRolePresetPermissions(
  roleCode: string,
  currentPermList: any[]
): any[] {
  const rc = roleCode.toUpperCase();
  const isAdmin = rc === "ADMIN";
  const isAcct = rc === "ACCOUNTANT" || rc === "SALES MANAGER" || rc === "WH MANAGER";
  const isBiller = rc === "BILLER" || rc === "CASHIER" || rc === "SALES ASSIST";
  const isWh = rc === "WH MANAGER" || rc === "WH ASSIST";
  const isStore = rc === "STORE KEEPER";

  return (Array.isArray(currentPermList) ? currentPermList : []).map((mod: any) => {
    const mCode = String(mod.code || "").toUpperCase();
    const children = (Array.isArray(mod.list) ? mod.list : []).map((ch: any) => {
      const cCode = String(ch.code || "");
      let allow = isAdmin;
      if (!isAdmin) {
        if (rc === "ACCOUNTANT" && ["MOD_FINANCE", "MOD_ANALYTICAL", "MOD_SALES", "MOD_CRM"].includes(mCode)) {
          allow = cCode !== "p_USERMASTER" && cCode !== "p_SYSTEMCOMMANDS";
        } else if (isBiller && ["MOD_SALES", "MOD_CRM"].includes(mCode)) {
          allow = ["p_SALES", "p_TOUCHSALES", "p_SALERETURN", "p_CUSTOMERMASTER", "p_DELIVERY", "p_SETTLEMENT"].includes(cCode);
        } else if (isWh && mCode === "MOD_WAREHOUSE") {
          allow = true;
        } else if (isStore && mCode === "MOD_STORE") {
          allow = true;
        } else if (isAcct && ["MOD_SALES", "MOD_CRM", "MOD_WAREHOUSE", "MOD_STORE"].includes(mCode)) {
          allow = cCode !== "p_USERMASTER";
        }
      }
      return {
        ...ch,
        view: allow,
        create: isAdmin || (allow && rc !== "CASHIER"),
        modify: isAdmin,
        delete: isAdmin,
        print: isAdmin || allow,
      };
    });
    return {
      ...mod,
      view: children.some((c: any) => c.view),
      create: children.some((c: any) => c.create),
      modify: children.some((c: any) => c.modify),
      delete: children.some((c: any) => c.delete),
      print: children.some((c: any) => c.print),
      list: children,
    };
  });
}

function buildSavePayload(cur: Record<string, any>): Record<string, any> {
  const u = cur.User || {};
  const permPayload = (cur.permissionlist || []).map((mod: any) => ({
    code: mod.code,
    view: Boolean(mod.view),
    create: Boolean(mod.create),
    modify: Boolean(mod.modify),
    delete: Boolean(mod.delete),
    print: Boolean(mod.print),
    list: (mod.list || []).map((ch: any) => ({
      code: ch.code,
      view: Boolean(ch.view),
      create: Boolean(ch.create),
      modify: Boolean(ch.modify),
      delete: Boolean(ch.delete),
      print: Boolean(ch.print),
    })),
  }));
  const splCodes = (cur.refspppermission || [])
    .filter((s: any) => s.view)
    .map((s: any) => String(s.code || "").toUpperCase());
  const datCodes = (cur.refdatpermission || [])
    .filter((d: any) => d.view)
    .map((d: any) => String(d.code || "").toUpperCase());

  return {
    Item: {
      id: Number(u.id || 0),
      employeeid: u.employeeid ? Number(u.employeeid) : null,
      username: String(u.username || "").trim(),
      password: u.password || "",
      confirmpassword: u.confirmpassword || "",
      changepassword: Number(u.id || 0) === 0 || Boolean(u.changepassword),
      roleprofileid: u.roleprofileid || "",
      role: u.role ? Number(u.role) : 2,
      accesskey: u.accesskey || "",
      landingscreen: u.landingscreen || "Dashboard",
      isactive: u.isactive !== undefined ? Boolean(u.isactive) : true,
      alloweddiscount: Number(u.alloweddiscount || 0) || 0,
      allowedcredit: Number(u.allowedcredit || 0) || 0,
      isglobal: splCodes.includes("GLOBALUSER") || Boolean(u.isglobal),
      security: {
        locationid: u.security?.locationid ? Number(u.security.locationid) : null,
        counterid: u.security?.counterid ? Number(u.security.counterid) : null,
        from: u.security?.from || "",
        to: u.security?.to || "",
      },
      permissionlist: permPayload,
      locationids: (cur.reflocation || []).filter((l: any) => l.view).map((l: any) => Number(l.id)),
      companyids: (cur.refcompany || []).filter((c: any) => c.view).map((c: any) => Number(c.id)),
      sectionids: (cur.refsection || []).filter((s: any) => s.view).map((s: any) => Number(s.id)),
      specialpermissions: splCodes,
      datapermissions: datCodes,
      accessiblecustomer: Array.isArray(cur.accessiblecustomerSorted) ? cur.accessiblecustomerSorted : [],
    },
  };
}

function openUserPrintWindow(cur: Record<string, any>): void {
  const u = cur.User || {};
  const win = window.open("", "_blank", "width=900,height=700");
  if (!win) return;
  const esc = (s: any) =>
    String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  const roleLabel = (cur.Roles || []).find((r: any) => String(r.id) === String(u.role))?.name || u.roleprofileid || "-";
  const checkedNames = (list: any[]) =>
    (list || []).filter((x) => x.view).map((x) => esc(x.name)).join(", ") || "None";
  const modRows = (cur.permissionlist || [])
    .map(
      (m: any) => `<tr>
        <td><b>${esc(m.name)}</b></td>
        <td align="center">${m.view ? "Yes" : "-"}</td>
        <td align="center">${m.create ? "Yes" : "-"}</td>
        <td align="center">${m.modify ? "Yes" : "-"}</td>
        <td align="center">${m.delete ? "Yes" : "-"}</td>
        <td align="center">${m.print ? "Yes" : "-"}</td>
      </tr>`
    )
    .join("");
  win.document.write(`<!doctype html><html><head><title>User Permission Summary - ${esc(u.username || "New User")}</title>
    <style>
      body { font-family: Arial, sans-serif; font-size: 12px; color: #1f2937; padding: 18px; }
      h2 { margin: 0 0 8px; color: #003d55; font-size: 16px; }
      table { width: 100%; border-collapse: collapse; margin-top: 10px; }
      th, td { border: 1px solid #cbd5e1; padding: 5px 8px; text-align: left; }
      th { background: #00465e; color: #fff; }
      .meta { margin-bottom: 10px; line-height: 1.6; }
    </style></head><body>
    <h2>Setting / User — Access Summary</h2>
    <div class="meta">
      <b>User Name:</b> ${esc(u.username || "(Unsaved)")} &nbsp;|&nbsp;
      <b>Role:</b> ${esc(roleLabel)} &nbsp;|&nbsp;
      <b>Landing Page:</b> ${esc(u.landingscreen || "Dashboard")} &nbsp;|&nbsp;
      <b>Active:</b> ${u.isactive ? "Yes" : "No"}<br/>
      <b>Locations:</b> ${checkedNames(cur.reflocation)}<br/>
      <b>Companies:</b> ${checkedNames(cur.refcompany)}<br/>
      <b>Sections:</b> ${checkedNames(cur.refsection)}<br/>
      <b>Special Permissions:</b> ${checkedNames(cur.refspppermission)}<br/>
      <b>Data Permissions:</b> ${checkedNames(cur.refdatpermission)}
    </div>
    <table><thead><tr><th>Module</th><th>View</th><th>Create</th><th>Modify</th><th>Delete</th><th>Print</th></tr></thead><tbody>${modRows}</tbody></table>
    <script>window.onload = function(){ window.print(); };</script>
  </body></html>`);
  win.document.close();
}

export async function dispatchUserControllerAction(
  shortFn: string,
  args: any[],
  localVars: Record<string, any>,
  scope: Record<string, any>,
  setScope: React.Dispatch<React.SetStateAction<Record<string, any>>>,
  notify: (msg: string, type?: "success" | "error" | "info") => void,
  setGridLoading: (b: boolean) => void,
  selectedGridRows: any[],
  buildNav: (m: "EDIT" | "SEARCH", onModeChange: (next: "EDIT" | "SEARCH") => void) => any,
  setActiveDialogId: (id: string | null) => void,
  syncAuth?: () => Promise<void>
): Promise<boolean> {
  if (shortFn === "New") {
    const fresh = createNewUserScope(scope);
    setScope((prev) => ({
      ...prev,
      ...fresh,
      ShowSearch: false,
      Navigation: buildNav("EDIT", (next) =>
        setScope((p2) => ({ ...p2, ShowSearch: next === "SEARCH" }))
      ),
    }));
    return true;
  }

  if (shortFn === "SwitchPanel") {
    setScope((prev) => ({
      ...prev,
      ShowSearch: !Boolean(prev.ShowSearch),
    }));
    return true;
  }

  if (shortFn === "Search") {
    setGridLoading(true);
    try {
      const res = await apiClient.quantoService("UsersService", "Search", {
        SearchCondition: scope.SearchCondition || {},
      });
      const rows = Array.isArray(res) ? res : [];
      setScope((prev) => ({
        ...prev,
        SearchResult: rows,
        List: rows,
        selectedcount: 0,
      }));
    } catch (err) {
      notify(formatErr(err, "Failed to search users."), "error");
    } finally {
      setGridLoading(false);
    }
    return true;
  }

  if (shortFn === "ManageSearchItem") {
    const mode = String(args[0] || localVars.mode || "").trim().toLowerCase();
    const row = (args[1] && typeof args[1] === "object" ? args[1] : localVars.row || localVars.item) || {};
    if (mode === "edit") {
      const hydrated = hydrateUserScope(row, scope);
      setScope((prev) => ({
        ...prev,
        ...hydrated,
        ShowSearch: false,
        Navigation: buildNav("EDIT", (next) =>
          setScope((p2) => ({ ...p2, ShowSearch: next === "SEARCH" }))
        ),
      }));
      return true;
    }
    if (mode === "delete") {
      const uid = Number(row.id || 0);
      if (uid <= 0) return true;
      if (!window.confirm(`Delete user '${row.username || uid}'?`)) return true;
      try {
        await apiClient.quantoService("UsersService", "DeleteByID", { id: uid });
        notify(`User '${row.username}' deleted.`, "success");
        const freshList = await apiClient.quantoService("UsersService", "Search", {
          SearchCondition: scope.SearchCondition || {},
        });
        const rows = Array.isArray(freshList) ? freshList : [];
        setScope((prev) => ({
          ...prev,
          SearchResult: rows,
          List: rows,
          ...(Number(prev.User?.id || 0) === uid ? createNewUserScope(prev) : {}),
        }));
      } catch (err) {
        notify(formatErr(err, "Failed to delete user."), "error");
      }
      return true;
    }
  }

  if (shortFn === "DeleteUser") {
    const uid = Number(scope.User?.id || 0);
    if (uid <= 0) {
      notify("Select an existing user to delete.", "info");
      return true;
    }
    if (!window.confirm(`Delete user '${scope.User?.username || uid}'?`)) return true;
    try {
      await apiClient.quantoService("UsersService", "DeleteByID", { id: uid });
      notify("User deleted successfully.", "success");
      const freshList = await apiClient.quantoService("UsersService", "Search", {
        SearchCondition: scope.SearchCondition || {},
      });
      const rows = Array.isArray(freshList) ? freshList : [];
      setScope((prev) => ({
        ...prev,
        ...createNewUserScope(prev),
        SearchResult: rows,
        List: rows,
      }));
    } catch (err) {
      notify(formatErr(err, "Failed to delete user."), "error");
    }
    return true;
  }

  if (shortFn === "Save") {
    const u = scope.User || {};
    if (!String(u.username || "").trim()) {
      notify("User Name is required.", "error");
      return true;
    }
    const uid = Number(u.id || 0);
    if (uid <= 0 || u.changepassword) {
      if (!u.password) {
        notify("Password is required.", "error");
        return true;
      }
      if (u.password !== u.confirmpassword) {
        notify("Password and Re-Confirm Password do not match.", "error");
        return true;
      }
    }
    try {
      const payload = buildSavePayload(scope);
      const saved: any = await apiClient.quantoService("UsersService", "Save", payload);
      const hydrated = hydrateUserScope(saved, scope);
      const freshList = await apiClient.quantoService("UsersService", "Search", {
        SearchCondition: scope.SearchCondition || {},
      });
      const rows = Array.isArray(freshList) ? freshList : [];
      setScope((prev) => ({
        ...prev,
        ...hydrated,
        SearchResult: rows,
        List: rows,
      }));
      if (syncAuth) await syncAuth();
      notify(uid > 0 ? "User permissions updated successfully." : "User created successfully.", "success");
    } catch (err) {
      notify(formatErr(err, "Failed to save user."), "error");
    }
    return true;
  }

  if (shortFn === "SelectAll") {
    const kind = String(args[0] || "").trim().toLowerCase();
    setScope((prev) => {
      if (kind === "location") {
        const flag = Boolean(prev.User?.alllocation);
        return {
          ...prev,
          reflocation: (prev.reflocation || []).map((x: any) => ({ ...x, view: flag })),
        };
      }
      if (kind === "company") {
        const flag = Boolean(prev.User?.allcompany);
        return {
          ...prev,
          refcompany: (prev.refcompany || []).map((x: any) => ({ ...x, view: flag })),
        };
      }
      if (kind === "section") {
        const flag = Boolean(prev.User?.allsection);
        return {
          ...prev,
          refsection: (prev.refsection || []).map((x: any) => ({ ...x, view: flag })),
        };
      }
      if (kind === "special") {
        const flag = Boolean(prev.allspecial);
        return {
          ...prev,
          refspppermission: (prev.refspppermission || []).map((x: any) => ({ ...x, view: flag })),
        };
      }
      if (kind === "data") {
        const flag = Boolean(prev.alldata);
        return {
          ...prev,
          refdatpermission: (prev.refdatpermission || []).map((x: any) => ({ ...x, view: flag })),
        };
      }
      if (["view", "create", "modify", "delete", "print"].includes(kind)) {
        const allKey = `all${kind}`;
        const flag = Boolean(prev[allKey]);
        return {
          ...prev,
          permissionlist: (prev.permissionlist || []).map((mod: any) => ({
            ...mod,
            [kind]: flag,
            list: (mod.list || []).map((ch: any) => ({ ...ch, [kind]: flag })),
          })),
        };
      }
      return prev;
    });
    return true;
  }

  if (shortFn === "SelectAllPermission") {
    const modItem = (args[0] && typeof args[0] === "object" ? args[0] : localVars.item) || {};
    const colKey = String(args[1] || "View").trim().toLowerCase();
    const flag = Boolean(args[2]);
    setScope((prev) => ({
      ...prev,
      permissionlist: (prev.permissionlist || []).map((m: any) => {
        if (String(m.code) !== String(modItem.code)) return m;
        return {
          ...m,
          [colKey]: flag,
          list: (m.list || []).map((ch: any) => ({ ...ch, [colKey]: flag })),
        };
      }),
    }));
    return true;
  }

  if (shortFn === "RoleBasedPermission") {
    setScope((prev) => {
      const code = String(prev.User?.roleprofileid || "ADMIN").toUpperCase();
      const matchedRole = (prev.Roles || []).find(
        (r: any) => String(r.name || "").toUpperCase() === code
      );
      const nextPerms = buildRolePresetPermissions(code, prev.permissionlist || []);
      return {
        ...prev,
        User: {
          ...(prev.User || {}),
          role: matchedRole ? matchedRole.id : prev.User?.role,
        },
        permissionlist: nextPerms,
      };
    });
    return true;
  }

  if (shortFn === "GenerateAccessKey") {
    const uid = Number(scope.User?.id || 0);
    if (uid <= 0) {
      notify("Save the user first before generating an Access Key.", "info");
      return true;
    }
    try {
      const res: any = await apiClient.quantoService("UsersService", "GenerateAccessKey", { id: uid });
      setScope((prev) => ({
        ...prev,
        User: { ...(prev.User || {}), accesskey: res?.accesskey || "" },
      }));
      notify("Access Key generated successfully.", "success");
    } catch (err) {
      notify(formatErr(err, "Failed to generate Access Key."), "error");
    }
    return true;
  }

  if (shortFn === "ShowCustomerAccess") {
    const uid = Number(scope.User?.id || 0);
    if (uid > 0) {
      try {
        const res = await apiClient.quantoService("UsersService", "MyCustomer", { userid: uid });
        if (Array.isArray(res)) {
          setScope((prev) => ({ ...prev, accessiblecustomerSorted: res }));
        }
      } catch {
        // Keep current list
      }
    }
    setActiveDialogId("CustomerList");
    return true;
  }

  if (shortFn === "AddCustomer") {
    const cid = Number(args[0] || scope.customerid || 0);
    if (cid <= 0) {
      notify("Select a customer to add.", "info");
      return true;
    }
    setScope((prev) => {
      const curList = Array.isArray(prev.accessiblecustomerSorted) ? prev.accessiblecustomerSorted : [];
      if (curList.map(String).includes(String(cid))) return prev;
      return { ...prev, accessiblecustomerSorted: [...curList, cid], customerid: "" };
    });
    return true;
  }

  if (shortFn === "RemoveCustomer") {
    const cid = args[0];
    setScope((prev) => ({
      ...prev,
      accessiblecustomerSorted: (prev.accessiblecustomerSorted || []).filter(
        (x: any) => String(x) !== String(cid)
      ),
    }));
    return true;
  }

  if (shortFn === "Selected") {
    const uid = Number(scope.User?.id || 0);
    if (uid > 0) {
      try {
        await apiClient.quantoService("UsersService", "MyCustomer", {
          userid: uid,
          customers: scope.accessiblecustomerSorted || [],
        });
        notify("Customer access list saved.", "success");
      } catch (err) {
        notify(formatErr(err, "Failed to save customer restrictions."), "error");
      }
    }
    setActiveDialogId(null);
    return true;
  }

  if (shortFn === "SetGlobalUser") {
    const flag = Boolean(args[0]);
    const ids = (selectedGridRows || []).map((r) => Number(r.id || 0)).filter((id) => id > 0);
    if (ids.length === 0) {
      notify("Select one or more users first.", "info");
      return true;
    }
    try {
      await apiClient.quantoService("UsersService", "SetGlobalPermission", { ids, isglobal: flag });
      notify(flag ? "Global Permission added." : "Global Permission removed.", "success");
      const fresh = await apiClient.quantoService("UsersService", "Search", {
        SearchCondition: scope.SearchCondition || {},
      });
      setScope((prev) => ({
        ...prev,
        SearchResult: Array.isArray(fresh) ? fresh : [],
        selectedcount: 0,
      }));
    } catch (err) {
      notify(formatErr(err, "Failed to update Global Permission."), "error");
    }
    return true;
  }

  if (shortFn === "Print") {
    openUserPrintWindow(scope);
    return true;
  }

  return false;
}
