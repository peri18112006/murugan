const API_BASE = import.meta.env.VITE_API_URL || "/api";

export interface ApiProduct {
  id: number;
  code: string;
  barcode: string;
  name: string;
  category: string;
  brand: string;
  hsn_code: string;
  gst_rate: number;
  cost_price: number;
  selling_price: number;
  mrp: number;
  stock_qty: number;
  reorder_level: number;
  uom: string;
}

export interface ApiCustomer {
  id: number;
  code: string;
  customer_type: string;
  name: string;
  phone: string;
  email: string;
  city: string;
  gstin: string;
  loyalty_points: number;
  credit_limit: number;
  credit_balance: number;
}

export interface ApiInvoiceItem {
  id: number;
  product_id: number;
  product_name: string;
  barcode: string;
  category: string;
  quantity: number;
  unit_price: number;
  gst_rate: number;
  gst_amount: number;
  cgst_amount: number;
  sgst_amount: number;
  line_total: number;
}

export interface ApiInvoice {
  id: number;
  bill_no: string;
  customer_id: number | null;
  created_at: string;
  subtotal: number;
  discount: number;
  gst_amount: number;
  cgst_amount: number;
  sgst_amount: number;
  total: number;
  payment_mode: string;
  amount_paid: number;
  created_by: string;
  items: ApiInvoiceItem[];
}

export interface ApiSupplier {
  id: number;
  code: string;
  name: string;
  phone: string;
  gstin: string;
  city: string;
  payable_balance: number;
}

export interface ApiPurchaseOrder {
  id: number;
  po_no: string;
  supplier_id: number;
  status: string;
  total_amount: number;
  created_at: string;
  received_at: string | null;
  items: {
    id: number;
    product_id: number;
    product_name: string;
    quantity: number;
    unit_cost: number;
    line_total: number;
  }[];
}

export interface ApiStockMovement {
  id: number;
  product_id: number;
  change_qty: number;
  reason: string;
  reference: string;
  created_at: string;
}

export interface ApiDashboardSummary {
  today_sales: number;
  today_gst_collected: number;
  today_cgst: number;
  today_sgst: number;
  today_bill_count: number;
  total_receivable_credit: number;
  total_stock_value_at_cost: number;
}

export interface ApiLoginResponse {
  access_token: string;
  token_type: string;
  user: {
    id: number;
    username: string;
    full_name: string;
    role: "owner" | "accountant" | "staff";
    is_active: boolean;
  };
}

let authToken: string | null = localStorage.getItem("quanto_jwt_token");

export function setApiToken(token: string | null): void {
  authToken = token;
  if (token) {
    localStorage.setItem("quanto_jwt_token", token);
  } else {
    localStorage.removeItem("quanto_jwt_token");
  }
}

export function getApiToken(): string | null {
  return authToken;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(init?.headers as Record<string, string> | undefined),
  };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }
  const resp = await fetch(`${API_BASE}${path}`, { ...init, headers });
  if (!resp.ok) {
    let detail = resp.statusText;
    try {
      const err = await resp.json();
      detail = err.detail || JSON.stringify(err);
    } catch {
      // keep statusText
    }
    throw new Error(detail);
  }
  return resp.json() as Promise<T>;
}

export const apiClient = {
  health: () => request<{ status: string }>("/health"),
  login: (username: string, password: string) =>
    request<ApiLoginResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    }),
  listProducts: () => request<ApiProduct[]>("/products"),
  getByBarcode: (barcode: string) => request<ApiProduct>(`/products/barcode/${encodeURIComponent(barcode)}`),
  createProduct: (payload: Omit<ApiProduct, "id">) =>
    request<ApiProduct>("/products", { method: "POST", body: JSON.stringify(payload) }),
  restockProduct: (product_id: number, quantity: number, reference = "Manual restock") =>
    request<ApiProduct>("/products/restock", {
      method: "POST",
      body: JSON.stringify({ product_id, quantity, reference }),
    }),
  listCustomers: () => request<ApiCustomer[]>("/customers"),
  createCustomer: (payload: {
    customer_type: string;
    name: string;
    phone: string;
    email?: string;
    city?: string;
    gstin?: string;
    credit_limit?: number;
  }) => request<ApiCustomer>("/customers", { method: "POST", body: JSON.stringify(payload) }),
  collectPayment: (payload: { customer_id: number; amount: number; mode: "cash" | "card" | "upi" | "bank"; reference?: string }) =>
    request("/payments", { method: "POST", body: JSON.stringify(payload) }),
  listInvoices: () => request<ApiInvoice[]>("/invoices"),
  createInvoice: (payload: {
    customer_id: number | null;
    items: { product_id: number; quantity: number; barcode?: string; unit_price?: number }[];
    discount: number;
    payment_mode: "cash" | "card" | "upi" | "credit";
    amount_paid?: number;
    allow_negative_stock?: boolean;
  }) => request<ApiInvoice>("/invoices", { method: "POST", body: JSON.stringify(payload) }),
  listSuppliers: () => request<ApiSupplier[]>("/suppliers"),
  listPurchaseOrders: () => request<ApiPurchaseOrder[]>("/purchase-orders"),
  createPurchaseOrder: (payload: {
    supplier_id: number;
    items: { product_id: number; quantity: number; unit_cost: number }[];
  }) => request<ApiPurchaseOrder>("/purchase-orders", { method: "POST", body: JSON.stringify(payload) }),
  receivePurchaseOrder: (poId: number) =>
    request<ApiPurchaseOrder>(`/purchase-orders/${poId}/receive`, { method: "POST" }),
  listStockMovements: () => request<ApiStockMovement[]>("/stock-movements"),
  getDashboardSummary: () => request<ApiDashboardSummary>("/dashboard/summary"),
  getSalesComparison: (fromDate?: string, toDate?: string) => {
    const qs = new URLSearchParams();
    if (fromDate) qs.set("from_date", fromDate);
    if (toDate) qs.set("to_date", toDate);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return request<{
      from_date: string;
      to_date: string;
      total_bills: number;
      total_revenue: number;
      total_gst: number;
      by_category: { category: string; units_sold: number; revenue: number; gst_amount: number }[];
      by_date: { date: string; bill_count: number; revenue: number; gst_amount: number }[];
    }>(`/reports/sales-comparison${suffix}`);
  },
  quantoRef: (refName: string, params?: Record<string, string | number | undefined>) => {
    const qs = new URLSearchParams();
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        if (v !== undefined && v !== null) qs.set(k, String(v));
      }
    }
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return request<Record<string, unknown>[]>(`/quanto/ref/${encodeURIComponent(refName)}${suffix}`);
  },
  getTransportWorkflow: (params?: { step?: number; lrId?: number | null; invoiceId?: number | null }) => {
    const qs = new URLSearchParams();
    if (params?.step) qs.set("step", String(params.step));
    if (params?.lrId) qs.set("lr_id", String(params.lrId));
    if (params?.invoiceId) qs.set("invoice_id", String(params.invoiceId));
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return request<any>(`/quanto/workflow/transport${suffix}`);
  },
  resetTransportWorkflow: () =>
    request<any>("/quanto/workflow/transport/reset", { method: "POST", body: JSON.stringify({}) }),
  selectTransportWorkflow: (params: { lr_id?: number | null; invoice_id?: number | null }) =>
    request<any>("/quanto/workflow/transport/select", {
      method: "POST",
      body: JSON.stringify(params),
    }),
  quantoService: (service: string, action: string, payload: Record<string, unknown> = {}) =>
    request<unknown>(`/quanto/service/${encodeURIComponent(service)}/${encodeURIComponent(action)}`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  uploadQuantoFile: async (
    file: File
  ): Promise<{ fileKey: string; filename: string; contentType: string; showUrl: string; thumbnailUrl: string }> => {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(new Error("Failed to read selected file"));
      reader.readAsDataURL(file);
    });
    return request("/quanto/file/upload-dataurl", {
      method: "POST",
      body: JSON.stringify({
        filename: file.name,
        contentType: file.type || "application/octet-stream",
        dataUrl,
      }),
    });
  },
  uploadQuantoSchema: async (
    orgId: number,
    file: File
  ): Promise<{ fileKey: string; filename: string; contentType: string }> => {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(new Error("Failed to read schema file"));
      reader.readAsDataURL(file);
    });
    return request(`/quanto/file/UploadSchema/${orgId}`, {
      method: "POST",
      body: JSON.stringify({
        filename: file.name,
        contentType: file.type || "text/plain",
        dataUrl,
      }),
    });
  },
  downloadQuantoFile: async (
    subPath: string,
    fallbackName: string
  ): Promise<{ filename: string; size: number; previewLines: string[] }> => {
    const cleanPath = subPath.replace(/^\/+/, "");
    const headers: Record<string, string> = {};
    if (authToken) {
      headers.Authorization = `Bearer ${authToken}`;
    }
    const resp = await fetch(`${API_BASE}/${cleanPath}`, { method: "GET", headers });
    if (!resp.ok) {
      let msg = `Download failed (${resp.status})`;
      try {
        const errBody = await resp.json();
        msg = String(errBody.detail || errBody.message || msg);
      } catch {
        // Ignore JSON parse errors on binary/text error bodies
      }
      throw new Error(msg);
    }
    const disp = resp.headers.get("Content-Disposition") || "";
    const match = disp.match(/filename\*?=(?:UTF-8''|")?([^";\r\n]+)"?/i);
    const filename = match?.[1] ? decodeURIComponent(match[1]) : fallbackName;
    const blob = await resp.blob();
    let previewLines: string[] = [];
    if (blob.size > 0 && blob.size <= 262144 && (filename.endsWith(".csv") || filename.endsWith(".txt"))) {
      const txt = await blob.text();
      previewLines = txt
        .split(/\r?\n/)
        .map((ln) => ln.trim())
        .filter(Boolean)
        .slice(0, 6);
    }
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return { filename, size: blob.size, previewLines };
  },
};

