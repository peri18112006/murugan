import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiClient, setApiToken } from "../api/client";
import type { LicenseFlags } from "../data/menuCatalog";

export interface ProductRecord {
  id: string;
  apiId?: number;
  code: string;
  barcode: string;
  name: string;
  productGroup: string;
  brand: string;
  hsn: string;
  gstPct: number;
  cost: number;
  marginPct: number;
  mrp: number;
  salePrice: number;
  stockQty: number;
  minStock: number;
  uom: string;
  supplier: string;
}

export interface CourierRecord {
  id: string;
  entryNo: string;
  type: "Inward" | "Outward";
  courierCompany: string;
  mode: "Surface" | "Air" | "Express";
  status: "Received" | "Working" | "Completed" | "Hold" | "Cancelled";
  receivedOn: string;
  supplier: string;
  lrCount: number;
  bundles: number;
  invoices: number;
  weightKg: number;
  amount: number;
  isHold: boolean;
  ewayBillNo: string;
}

export interface LREntryRecord {
  id: string;
  lrNo: string;
  lrDate: string;
  transport: string;
  supplier: string;
  fromCity: string;
  toLocation: string;
  bundles: number;
  pieces: number;
  freight: number;
  status: "Pending" | "Working" | "Invoiced" | "Completed" | "Cancelled";
}

export interface WarehouseInvoiceRecord {
  id: string;
  invoiceNo: string;
  invoiceDate: string;
  lrNo: string;
  supplier: string;
  supplierGstin: string;
  pieces: number;
  bundles: number;
  baseAmount: number;
  discount: number;
  taxCharges: number;
  lrExpense: number;
  rounding: number;
  netAmount: number;
  status: "Draft" | "Priced" | "Barcoded" | "Completed";
  interstate: boolean;
  creditNote: boolean;
}

export interface StockOutwardRecord {
  id: string;
  code: string;
  date: string;
  fromLocation: string;
  toLocation: string;
  packedBy: string;
  itemsCount: number;
  totalQty: number;
  totalValue: number;
  transport: string;
  status: "Dispatched" | "In Transit" | "Received";
}

export interface CustomerRecord {
  id: string;
  apiId?: number;
  code: string;
  type: "Retail" | "Wholesale" | "VIP";
  name: string;
  mobile: string;
  email: string;
  city: string;
  gstin: string;
  loyaltyCardNo: string;
  loyaltyPoints: number;
  creditLimit: number;
  creditBalance: number;
  totalSpent: number;
}

export interface PosBillItem {
  barcode: string;
  productId?: number;
  productName: string;
  qty: number;
  price: number;
  discountPct: number;
  gstPct: number;
  salesman: string;
  amount: number;
}

export interface PosBillRecord {
  id: string;
  billNo: string;
  dateTime: string;
  location: string;
  counter: string;
  customerId?: number | null;
  customerName: string;
  customerMobile: string;
  items: PosBillItem[];
  subtotal: number;
  discount: number;
  tax: number;
  netAmount: number;
  amountPaid?: number;
  paymentMode: "Cash" | "Card" | "UPI" | "Credit" | "Split";
  settled: boolean;
}

export interface LedgerRecord {
  id: string;
  code: string;
  name: string;
  group: "Sundry Creditors" | "Sundry Debtors" | "Bank Accounts" | "Cash-in-Hand" | "Sales Accounts" | "Purchase Accounts" | "Indirect Expenses";
  mode: "Supplier" | "Customer" | "Bank" | "Expense" | "Tax";
  gstNo: string;
  openingBalance: number;
  balanceType: "Dr" | "Cr";
  city: string;
}

export interface ToastMessage {
  id: string;
  type: "info" | "success" | "error";
  text: string;
}

export interface QuantoState {
  isAuthenticated: boolean;
  user: {
    id: string;
    userName: string;
    title: string;
    designation: string;
    role: "owner" | "accountant" | "staff";
    companyName: string;
    loggedOn: string;
    passcode: string;
    rootUser: boolean;
  };
  locationInfo: {
    company: string;
    location: string;
    counter: string;
    billingDate: string;
  };
  printerInfo: {
    server: string;
    printer: string;
    paperSize: string;
  };
  license: {
    key: string;
    company: string;
    validUpto: string;
    flags: LicenseFlags;
  };
  products: ProductRecord[];
  couriers: CourierRecord[];
  lrEntries: LREntryRecord[];
  invoices: WarehouseInvoiceRecord[];
  outwards: StockOutwardRecord[];
  customers: CustomerRecord[];
  bills: PosBillRecord[];
  ledgers: LedgerRecord[];
}

const STORAGE_KEY = "quanto_erp_state_v2";

const DEFAULT_STATE: QuantoState = {
  isAuthenticated: true,
  user: {
    id: "USR-101",
    userName: "admin@svs",
    title: "SVS Admin",
    designation: "Store Director",
    role: "owner",
    companyName: "SRI MURUGAN SILKS",
    loggedOn: "07-Dec-2026 09:30 AM",
    passcode: "4829",
    rootUser: false,
  },
  locationInfo: {
    company: "SRI MURUGAN SILKS",
    location: "Main Showroom - Madurai",
    counter: "Counter-01",
    billingDate: "2026-12-07",
  },
  printerInfo: {
    server: "localhost:8099",
    printer: "EPSON TM-T82 Thermal",
    paperSize: "3 Inches",
  },
  license: {
    key: "4J2A3G-SGND8T-L6ATEM-9CHI6V",
    company: "SRI MURUGAN SILKS",
    validUpto: "2027-09-07",
    flags: {
      manufacture: true,
      payroll: true,
      jobwork: true,
      imagegallery: true,
      promotions: true,
      intray: true,
      finance: true,
      crm: true,
      purchaseorder: true,
      basicanalytical: true,
      advanceanalytical: true,
      tallyintegration: true,
      delivery: true,
    },
  },
  products: [
    {
      id: "PRD-1",
      apiId: 1,
      code: "KS-1001",
      barcode: "89041001001",
      name: "Kanchipuram Pure Zari Silk Saree",
      productGroup: "Silk Sarees",
      brand: "Murugan Heritage",
      hsn: "50072010",
      gstPct: 5,
      cost: 11200,
      marginPct: 38,
      mrp: 16500,
      salePrice: 15450,
      stockQty: 42,
      minStock: 10,
      uom: "PCS",
      supplier: "Kanchi Weaver Co-op",
    },
    {
      id: "PRD-2",
      apiId: 2,
      code: "BS-2045",
      barcode: "89041001002",
      name: "Banarasi Brocade Bridal Saree",
      productGroup: "Silk Sarees",
      brand: "Kashi Looms",
      hsn: "50072090",
      gstPct: 5,
      cost: 8400,
      marginPct: 42,
      mrp: 12990,
      salePrice: 11950,
      stockQty: 28,
      minStock: 8,
      uom: "PCS",
      supplier: "Varanasi Silk Exports",
    },
    {
      id: "PRD-3",
      apiId: 3,
      code: "MD-3012",
      barcode: "89041001003",
      name: "Pure Mulberry Silk Dhoti & Angavastram",
      productGroup: "Mens Ethnic",
      brand: "Ramraj Royal",
      hsn: "50071000",
      gstPct: 5,
      cost: 2800,
      marginPct: 35,
      mrp: 3990,
      salePrice: 3780,
      stockQty: 65,
      minStock: 15,
      uom: "SET",
      supplier: "Tirupur Royal Weaves",
    },
    {
      id: "PRD-4",
      apiId: 4,
      code: "KP-4020",
      barcode: "89041001004",
      name: "Kids Pattu Pavadai Satin Border",
      productGroup: "Kids Wear",
      brand: "Little Pattu",
      hsn: "62044910",
      gstPct: 12,
      cost: 1650,
      marginPct: 45,
      mrp: 2595,
      salePrice: 2390,
      stockQty: 9,
      minStock: 12,
      uom: "SET",
      supplier: "Salem Loom House",
    },
    {
      id: "PRD-5",
      apiId: 5,
      code: "CS-5088",
      barcode: "89041001005",
      name: "Chettinad Handloom Cotton Saree",
      productGroup: "Cotton Sarees",
      brand: "Karaikudi Loom",
      hsn: "52081110",
      gstPct: 5,
      cost: 920,
      marginPct: 40,
      mrp: 1450,
      salePrice: 1290,
      stockQty: 118,
      minStock: 25,
      uom: "PCS",
      supplier: "Chettinad Guild",
    },
    {
      id: "PRD-6",
      apiId: 6,
      code: "ML-6014",
      barcode: "89041001006",
      name: "Linen Classic Formal Shirt",
      productGroup: "Mens Wear",
      brand: "Linen Club",
      hsn: "62052000",
      gstPct: 12,
      cost: 1380,
      marginPct: 48,
      mrp: 2299,
      salePrice: 2050,
      stockQty: 76,
      minStock: 20,
      uom: "PCS",
      supplier: "Coimbatore Apparel Hub",
    },
    {
      id: "PRD-7",
      apiId: 7,
      code: "WS-7033",
      barcode: "89041001007",
      name: "Chanderi Embroidered Salwar Suit",
      productGroup: "Womens Ethnic",
      brand: "FabVastra",
      hsn: "62041910",
      gstPct: 12,
      cost: 2450,
      marginPct: 44,
      mrp: 3890,
      salePrice: 3530,
      stockQty: 39,
      minStock: 10,
      uom: "SET",
      supplier: "Surat Textile Park",
    },
  ],
  couriers: [
    {
      id: "CUR-1",
      entryNo: "CR-2627-0142",
      type: "Inward",
      courierCompany: "Professional Couriers",
      mode: "Surface",
      status: "Working",
      receivedOn: "2026-12-07",
      supplier: "Kanchi Weaver Co-op",
      lrCount: 2,
      bundles: 4,
      invoices: 2,
      weightKg: 38.5,
      amount: 1450,
      isHold: false,
      ewayBillNo: "331490887211",
    },
    {
      id: "CUR-2",
      entryNo: "CR-2627-0141",
      type: "Inward",
      courierCompany: "DTDC Express",
      mode: "Air",
      status: "Completed",
      receivedOn: "2026-12-06",
      supplier: "Varanasi Silk Exports",
      lrCount: 1,
      bundles: 2,
      invoices: 1,
      weightKg: 19.0,
      amount: 2180,
      isHold: false,
      ewayBillNo: "091490884122",
    },
    {
      id: "CUR-3",
      entryNo: "CR-2627-0140",
      type: "Inward",
      courierCompany: "BlueDart Cargo",
      mode: "Express",
      status: "Hold",
      receivedOn: "2026-12-05",
      supplier: "Surat Textile Park",
      lrCount: 3,
      bundles: 6,
      invoices: 3,
      weightKg: 64.2,
      amount: 3240,
      isHold: true,
      ewayBillNo: "241490773100",
    },
  ],
  lrEntries: [
    {
      id: "LR-1",
      lrNo: "LR-88412",
      lrDate: "2026-12-07",
      transport: "KPN Parcel Service",
      supplier: "Kanchi Weaver Co-op",
      fromCity: "Kanchipuram",
      toLocation: "WH-Madurai Central",
      bundles: 4,
      pieces: 120,
      freight: 1850,
      status: "Working",
    },
    {
      id: "LR-2",
      lrNo: "LR-88395",
      lrDate: "2026-12-06",
      transport: "ARC Parcel Service",
      supplier: "Surat Textile Park",
      fromCity: "Surat",
      toLocation: "WH-Madurai Central",
      bundles: 8,
      pieces: 310,
      freight: 4200,
      status: "Invoiced",
    },
    {
      id: "LR-3",
      lrNo: "LR-88370",
      lrDate: "2026-12-05",
      transport: "MSS Transport",
      supplier: "Tirupur Royal Weaves",
      fromCity: "Tirupur",
      toLocation: "WH-Madurai Central",
      bundles: 5,
      pieces: 240,
      freight: 1400,
      status: "Completed",
    },
  ],
  invoices: [
    {
      id: "INV-1",
      invoiceNo: "KWC/26-27/1198",
      invoiceDate: "2026-12-06",
      lrNo: "LR-88412",
      supplier: "Kanchi Weaver Co-op",
      supplierGstin: "33AAACK4512F1Z8",
      pieces: 120,
      bundles: 4,
      baseAmount: 384000,
      discount: 11520,
      taxCharges: 18624,
      lrExpense: 1850,
      rounding: -0.4,
      netAmount: 392954,
      status: "Priced",
      interstate: false,
      creditNote: false,
    },
    {
      id: "INV-2",
      invoiceNo: "STP/26-27/4402",
      invoiceDate: "2026-12-05",
      lrNo: "LR-88395",
      supplier: "Surat Textile Park",
      supplierGstin: "24AABCS9821K1ZP",
      pieces: 310,
      bundles: 8,
      baseAmount: 542000,
      discount: 16260,
      taxCharges: 63089,
      lrExpense: 4200,
      rounding: 0.2,
      netAmount: 593029,
      status: "Completed",
      interstate: true,
      creditNote: false,
    },
  ],
  outwards: [
    {
      id: "OUT-1",
      code: "OUT-2627-089",
      date: "2026-12-07",
      fromLocation: "WH-Madurai Central",
      toLocation: "Main Showroom - Madurai",
      packedBy: "Karthik R",
      itemsCount: 14,
      totalQty: 96,
      totalValue: 418500,
      transport: "Internal Van TN-58-Q-4411",
      status: "Dispatched",
    },
    {
      id: "OUT-2",
      code: "OUT-2627-088",
      date: "2026-12-06",
      fromLocation: "WH-Madurai Central",
      toLocation: "Trichy Flagship",
      packedBy: "Murugan S",
      itemsCount: 9,
      totalQty: 64,
      totalValue: 265200,
      transport: "KPN Express",
      status: "Received",
    },
  ],
  customers: [
    {
      id: "CUST-1",
      apiId: 1,
      code: "C-10042",
      type: "VIP",
      name: "Meenakshi Sundaram",
      mobile: "9842155109",
      email: "meenakshi.s@example.com",
      city: "Madurai",
      gstin: "",
      loyaltyCardNo: "SVS-VIP-8841",
      loyaltyPoints: 2450,
      creditLimit: 50000,
      creditBalance: 0,
      totalSpent: 184200,
    },
    {
      id: "CUST-2",
      apiId: 2,
      code: "C-10089",
      type: "Retail",
      name: "Anandhi Rajasekaran",
      mobile: "9443182210",
      email: "anandhi.r@example.com",
      city: "Theni",
      gstin: "",
      loyaltyCardNo: "SVS-GOLD-4120",
      loyaltyPoints: 890,
      creditLimit: 0,
      creditBalance: 0,
      totalSpent: 64500,
    },
    {
      id: "CUST-3",
      apiId: 3,
      code: "C-10105",
      type: "Wholesale",
      name: "Sri Lakshmi Silks & Sarees",
      mobile: "9894077123",
      email: "accounts@lakshmisilks.example",
      city: "Dindigul",
      gstin: "33AADFL2911P1Z4",
      loyaltyCardNo: "SVS-B2B-1005",
      loyaltyPoints: 5200,
      creditLimit: 500000,
      creditBalance: 12500,
      totalSpent: 942000,
    },
  ],
  bills: [
    {
      id: "BILL-1",
      billNo: "SVS/C1/2627-1942",
      dateTime: "2026-12-07 14:22",
      location: "Main Showroom - Madurai",
      counter: "Counter-01",
      customerId: 1,
      customerName: "Meenakshi Sundaram",
      customerMobile: "9842155109",
      items: [
        {
          barcode: "89041001001",
          productId: 1,
          productName: "Kanchipuram Pure Zari Silk Saree",
          qty: 1,
          price: 15450,
          discountPct: 5,
          gstPct: 5,
          salesman: "SM-04 Selvam",
          amount: 14677.5,
        },
        {
          barcode: "89041001003",
          productId: 3,
          productName: "Pure Mulberry Silk Dhoti & Angavastram",
          qty: 1,
          price: 3780,
          discountPct: 0,
          gstPct: 5,
          salesman: "SM-04 Selvam",
          amount: 3780,
        },
      ],
      subtotal: 19230,
      discount: 772.5,
      tax: 879,
      netAmount: 18458,
      amountPaid: 18458,
      paymentMode: "UPI",
      settled: true,
    },
    {
      id: "BILL-2",
      billNo: "SVS/C1/2627-1941",
      dateTime: "2026-12-07 11:48",
      location: "Main Showroom - Madurai",
      counter: "Counter-01",
      customerId: 2,
      customerName: "Anandhi Rajasekaran",
      customerMobile: "9443182210",
      items: [
        {
          barcode: "89041001002",
          productId: 2,
          productName: "Banarasi Brocade Bridal Saree",
          qty: 1,
          price: 11950,
          discountPct: 0,
          gstPct: 5,
          salesman: "SM-02 Kavitha",
          amount: 11950,
        },
      ],
      subtotal: 11950,
      discount: 0,
      tax: 569,
      netAmount: 11950,
      amountPaid: 11950,
      paymentMode: "Card",
      settled: true,
    },
  ],
  ledgers: [
    {
      id: "LED-1",
      code: "L-101",
      name: "Kanchi Weaver Co-op",
      group: "Sundry Creditors",
      mode: "Supplier",
      gstNo: "33AAACK4512F1Z8",
      openingBalance: 412500,
      balanceType: "Cr",
      city: "Kanchipuram",
    },
    {
      id: "LED-2",
      code: "L-102",
      name: "HDFC Bank Current A/c - 4491",
      group: "Bank Accounts",
      mode: "Bank",
      gstNo: "",
      openingBalance: 1842600,
      balanceType: "Dr",
      city: "Madurai",
    },
    {
      id: "LED-3",
      code: "L-103",
      name: "Main Showroom Cash Register",
      group: "Cash-in-Hand",
      mode: "Expense",
      gstNo: "",
      openingBalance: 145800,
      balanceType: "Dr",
      city: "Madurai",
    },
    {
      id: "LED-4",
      code: "L-104",
      name: "Sri Lakshmi Silks & Sarees",
      group: "Sundry Debtors",
      mode: "Customer",
      gstNo: "33AADFL2911P1Z4",
      openingBalance: 228400,
      balanceType: "Dr",
      city: "Dindigul",
    },
  ],
};

interface QuantoContextValue {
  state: QuantoState;
  apiConnected: boolean;
  toasts: ToastMessage[];
  notify: (text: string, type?: ToastMessage["type"]) => void;
  syncFromApi: () => Promise<void>;
  login: (username: string, password?: string) => Promise<void>;
  logout: () => void;
  setLocationInfo: (info: QuantoState["locationInfo"]) => void;
  setPrinterInfo: (info: QuantoState["printerInfo"]) => void;
  toggleLicenseFlag: (flag: keyof LicenseFlags) => void;
  addCourier: (c: Omit<CourierRecord, "id">) => void;
  updateCourierStatus: (id: string, status: CourierRecord["status"]) => void;
  addLREntry: (lr: Omit<LREntryRecord, "id">) => void;
  updateLRStatus: (id: string, status: LREntryRecord["status"]) => void;
  addInvoice: (inv: Omit<WarehouseInvoiceRecord, "id">) => void;
  addProduct: (p: Omit<ProductRecord, "id">) => void;
  updateProductPrice: (id: string, cost: number, marginPct: number, mrp: number, salePrice: number) => void;
  addOutward: (o: Omit<StockOutwardRecord, "id">) => void;
  addCustomer: (c: Omit<CustomerRecord, "id">) => void;
  collectCustomerPayment: (customerId: string, amount: number, mode: "cash" | "card" | "upi" | "bank") => Promise<void>;
  addPosBill: (b: Omit<PosBillRecord, "id">) => Promise<void>;
  addLedger: (l: Omit<LedgerRecord, "id">) => void;
  resetDemoData: () => void;
}

const QuantoContext = createContext<QuantoContextValue | null>(null);

export const QuantoProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<QuantoState>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const migrated = saved
          .replace(/SRI VANNAMAYIL SILKS/g, "SRI MURUGAN SILKS")
          .replace(/Vannamayil Heritage/g, "Murugan Heritage");
        return { ...DEFAULT_STATE, ...JSON.parse(migrated) };
      }
    } catch {
      // Fallback
    }
    return DEFAULT_STATE;
  });

  const [apiConnected, setApiConnected] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state]);

  const notify = useCallback((text: string, type: ToastMessage["type"] = "info") => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const syncFromApi = useCallback(async () => {
    try {
      await apiClient.health();
      const [products, customers, invoices] = await Promise.all([
        apiClient.listProducts(),
        apiClient.listCustomers(),
        apiClient.listInvoices(),
      ]);
      setApiConnected(true);
      setState((prev) => ({
        ...prev,
        products: products.map((p) => ({
          id: `PRD-${p.id}`,
          apiId: p.id,
          code: p.code,
          barcode: p.barcode,
          name: p.name,
          productGroup: p.category,
          brand: p.brand,
          hsn: p.hsn_code,
          gstPct: p.gst_rate,
          cost: p.cost_price,
          marginPct: p.cost_price > 0 ? Number((((p.selling_price - p.cost_price) / p.cost_price) * 100).toFixed(1)) : 0,
          mrp: p.mrp,
          salePrice: p.selling_price,
          stockQty: p.stock_qty,
          minStock: p.reorder_level,
          uom: p.uom,
          supplier: "Kanchi Weaver Co-op",
        })),
        customers: customers.map((c) => ({
          id: `CUST-${c.id}`,
          apiId: c.id,
          code: c.code,
          type: (c.customer_type as CustomerRecord["type"]) || "Retail",
          name: c.name,
          mobile: c.phone,
          email: c.email,
          city: c.city,
          gstin: c.gstin,
          loyaltyCardNo: `SVS-${c.code}`,
          loyaltyPoints: c.loyalty_points,
          creditLimit: c.credit_limit,
          creditBalance: c.credit_balance,
          totalSpent: 0,
        })),
        bills: invoices.map((inv) => {
          const cust = customers.find((c) => c.id === inv.customer_id);
          return {
            id: `BILL-${inv.id}`,
            billNo: inv.bill_no,
            dateTime: new Date(inv.created_at).toLocaleString(),
            location: prev.locationInfo.location,
            counter: prev.locationInfo.counter,
            customerId: inv.customer_id,
            customerName: cust?.name || "Walk-in Customer",
            customerMobile: cust?.phone || "-",
            items: inv.items.map((it) => ({
              barcode: it.barcode,
              productId: it.product_id,
              productName: it.product_name,
              qty: it.quantity,
              price: it.unit_price,
              discountPct: 0,
              gstPct: it.gst_rate,
              salesman: inv.created_by,
              amount: it.line_total,
            })),
            subtotal: inv.subtotal,
            discount: inv.discount,
            tax: inv.gst_amount,
            netAmount: inv.total,
            amountPaid: inv.amount_paid,
            paymentMode: (inv.payment_mode.toUpperCase() === "UPI"
              ? "UPI"
              : inv.payment_mode.charAt(0).toUpperCase() + inv.payment_mode.slice(1)) as PosBillRecord["paymentMode"],
            settled: inv.amount_paid >= inv.total,
          };
        }),
      }));
    } catch {
      setApiConnected(false);
    }
  }, []);

  useEffect(() => {
    void syncFromApi();
  }, [syncFromApi]);

  const login = async (username: string, password?: string) => {
    if (password) {
      try {
        const res = await apiClient.login(username, password);
        setApiToken(res.access_token);
        setApiConnected(true);
        setState((prev) => ({
          ...prev,
          isAuthenticated: true,
          user: {
            ...prev.user,
            userName: res.user.username,
            title: res.user.full_name || res.user.username,
            role: res.user.role,
            loggedOn: new Date().toLocaleString(),
          },
        }));
        await syncFromApi();
        notify(`Signed in as ${res.user.username} (${res.user.role})`, "success");
        return;
      } catch {
        // Fallback to local demo login if backend unavailable or custom demo user
      }
    }
    setState((prev) => ({
      ...prev,
      isAuthenticated: true,
      user: {
        ...prev.user,
        userName: username || prev.user.userName,
        title: username ? username.split("@")[0].toUpperCase() : prev.user.title,
        loggedOn: new Date().toLocaleString(),
      },
    }));
    notify("Signed in to SRI MURUGAN SILKS", "success");
  };

  const logout = () => {
    setApiToken(null);
    setState((prev) => ({ ...prev, isAuthenticated: false }));
  };

  const setLocationInfo = (locationInfo: QuantoState["locationInfo"]) => {
    setState((prev) => ({ ...prev, locationInfo }));
    notify(`Location set to ${locationInfo.location} (${locationInfo.counter})`, "success");
  };

  const setPrinterInfo = (printerInfo: QuantoState["printerInfo"]) => {
    setState((prev) => ({ ...prev, printerInfo }));
    notify(`Printer set to ${printerInfo.printer}`, "success");
  };

  const toggleLicenseFlag = (flag: keyof LicenseFlags) => {
    setState((prev) => ({
      ...prev,
      license: {
        ...prev.license,
        flags: {
          ...prev.license.flags,
          [flag]: !prev.license.flags[flag],
        },
      },
    }));
  };

  const addCourier = (c: Omit<CourierRecord, "id">) => {
    const record: CourierRecord = { ...c, id: `CUR-${Date.now()}` };
    setState((prev) => ({ ...prev, couriers: [record, ...prev.couriers] }));
    notify(`Courier ${record.entryNo} saved`, "success");
  };

  const updateCourierStatus = (id: string, status: CourierRecord["status"]) => {
    setState((prev) => ({
      ...prev,
      couriers: prev.couriers.map((c) => (c.id === id ? { ...c, status } : c)),
    }));
    notify(`Courier status updated to ${status}`, "info");
  };

  const addLREntry = (lr: Omit<LREntryRecord, "id">) => {
    const record: LREntryRecord = { ...lr, id: `LR-${Date.now()}` };
    setState((prev) => ({ ...prev, lrEntries: [record, ...prev.lrEntries] }));
    notify(`Transport Entry ${record.lrNo} saved`, "success");
  };

  const updateLRStatus = (id: string, status: LREntryRecord["status"]) => {
    setState((prev) => ({
      ...prev,
      lrEntries: prev.lrEntries.map((lr) => (lr.id === id ? { ...lr, status } : lr)),
    }));
    notify(`LR status updated to ${status}`, "info");
  };

  const addInvoice = (inv: Omit<WarehouseInvoiceRecord, "id">) => {
    const record: WarehouseInvoiceRecord = { ...inv, id: `INV-${Date.now()}` };
    setState((prev) => ({ ...prev, invoices: [record, ...prev.invoices] }));
    notify(`Invoice ${record.invoiceNo} saved`, "success");
  };

  const addProduct = (p: Omit<ProductRecord, "id">) => {
    if (apiConnected) {
      void apiClient
        .createProduct({
          code: p.code,
          barcode: p.barcode,
          name: p.name,
          category: p.productGroup,
          brand: p.brand,
          hsn_code: p.hsn,
          gst_rate: p.gstPct,
          cost_price: p.cost,
          selling_price: p.salePrice,
          mrp: p.mrp,
          stock_qty: p.stockQty,
          reorder_level: p.minStock,
          uom: p.uom,
        })
        .then(() => syncFromApi())
        .catch((err: Error) => notify(err.message, "error"));
    }
    const record: ProductRecord = { ...p, id: `PRD-${Date.now()}` };
    setState((prev) => ({ ...prev, products: [record, ...prev.products] }));
    notify(`Product ${record.name} added`, "success");
  };

  const updateProductPrice = (id: string, cost: number, marginPct: number, mrp: number, salePrice: number) => {
    setState((prev) => ({
      ...prev,
      products: prev.products.map((p) => (p.id === id ? { ...p, cost, marginPct, mrp, salePrice } : p)),
    }));
    notify("Product pricing updated", "success");
  };

  const addOutward = (o: Omit<StockOutwardRecord, "id">) => {
    const record: StockOutwardRecord = { ...o, id: `OUT-${Date.now()}` };
    setState((prev) => ({ ...prev, outwards: [record, ...prev.outwards] }));
    notify(`Stock Outward ${record.code} created`, "success");
  };

  const addCustomer = (c: Omit<CustomerRecord, "id">) => {
    if (apiConnected) {
      void apiClient
        .createCustomer({
          customer_type: c.type,
          name: c.name,
          phone: c.mobile,
          email: c.email,
          city: c.city,
          gstin: c.gstin,
          credit_limit: c.creditLimit,
        })
        .then(() => syncFromApi())
        .catch((err: Error) => notify(err.message, "error"));
    }
    const record: CustomerRecord = { ...c, id: `CUST-${Date.now()}` };
    setState((prev) => ({ ...prev, customers: [record, ...prev.customers] }));
    notify(`Customer ${record.name} saved`, "success");
  };

  const collectCustomerPayment = async (
    customerId: string,
    amount: number,
    mode: "cash" | "card" | "upi" | "bank"
  ) => {
    const target = state.customers.find((c) => c.id === customerId);
    if (!target) return;
    if (apiConnected && target.apiId) {
      try {
        await apiClient.collectPayment({ customer_id: target.apiId, amount, mode });
        await syncFromApi();
        notify(`Collected ₹${formatIndianNumberStatic(amount)} from ${target.name}`, "success");
        return;
      } catch (err) {
        notify((err as Error).message, "error");
        return;
      }
    }
    setState((prev) => ({
      ...prev,
      customers: prev.customers.map((c) =>
        c.id === customerId
          ? { ...c, creditBalance: Math.max(0, Number((c.creditBalance - amount).toFixed(2))) }
          : c
      ),
    }));
    notify(`Collected ₹${formatIndianNumberStatic(amount)} from ${target.name}`, "success");
  };

  const addPosBill = async (b: Omit<PosBillRecord, "id">) => {
    if (apiConnected && b.items.every((it) => it.productId)) {
      try {
        const modeMap: Record<PosBillRecord["paymentMode"], "cash" | "card" | "upi" | "credit"> = {
          Cash: "cash",
          Card: "card",
          UPI: "upi",
          Credit: "credit",
          Split: "cash",
        };
        const created = await apiClient.createInvoice({
          customer_id: b.customerId ?? null,
          items: b.items.map((it) => ({ product_id: it.productId!, quantity: it.qty })),
          discount: b.discount,
          payment_mode: modeMap[b.paymentMode],
          amount_paid: b.amountPaid,
        });
        await syncFromApi();
        notify(`POS Bill ${created.bill_no} settled via API (₹ ${formatIndianNumberStatic(created.total)})`, "success");
        return;
      } catch (err) {
        notify((err as Error).message, "error");
        throw err;
      }
    }

    const record: PosBillRecord = { ...b, id: `BILL-${Date.now()}` };
    setState((prev) => ({
      ...prev,
      bills: [record, ...prev.bills],
      products: prev.products.map((p) => {
        const sold = b.items.find((it) => it.barcode === p.barcode);
        return sold ? { ...p, stockQty: Math.max(0, p.stockQty - sold.qty) } : p;
      }),
    }));
    notify(`POS Bill ${record.billNo} settled (₹ ${formatIndianNumberStatic(record.netAmount)})`, "success");
  };

  const addLedger = (l: Omit<LedgerRecord, "id">) => {
    const record: LedgerRecord = { ...l, id: `LED-${Date.now()}` };
    setState((prev) => ({ ...prev, ledgers: [record, ...prev.ledgers] }));
    notify(`Ledger ${record.name} saved`, "success");
  };

  const resetDemoData = () => {
    localStorage.removeItem(STORAGE_KEY);
    setState(DEFAULT_STATE);
    notify("Demo dataset restored to defaults", "info");
  };

  return (
    <QuantoContext.Provider
      value={{
        state,
        apiConnected,
        toasts,
        notify,
        syncFromApi,
        login,
        logout,
        setLocationInfo,
        setPrinterInfo,
        toggleLicenseFlag,
        addCourier,
        updateCourierStatus,
        addLREntry,
        updateLRStatus,
        addInvoice,
        addProduct,
        updateProductPrice,
        addOutward,
        addCustomer,
        collectCustomerPayment,
        addPosBill,
        addLedger,
        resetDemoData,
      }}
    >
      {children}
    </QuantoContext.Provider>
  );
};

function formatIndianNumberStatic(val: number): string {
  return val.toFixed(2).replace(/(\d)(?=(\d\d)+\d$)/g, "$1,");
}

export function useQuanto(): QuantoContextValue {
  const ctx = useContext(QuantoContext);
  if (!ctx) throw new Error("useQuanto must be used within QuantoProvider");
  return ctx;
}
