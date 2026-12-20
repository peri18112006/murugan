from datetime import datetime
from typing import Literal, Optional
from pydantic import BaseModel, ConfigDict, Field


# --- Auth & Users (Step 8) ---
class UserLoginRequest(BaseModel):
    username: str
    password: str


class UserCreate(BaseModel):
    username: str = Field(min_length=2, max_length=80)
    full_name: str = ""
    password: str = Field(min_length=4, max_length=128)
    role: Literal["owner", "accountant", "staff"] = "staff"


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    username: str
    full_name: str
    role: str
    is_active: bool


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# --- Products & Stock ---
class ProductCreate(BaseModel):
    code: str = Field(min_length=1, max_length=50)
    barcode: str = Field(min_length=1, max_length=64)
    name: str = Field(min_length=1, max_length=200)
    category: str = Field(min_length=1, max_length=100)
    brand: str = "Murugan Heritage"
    hsn_code: str = "50072010"
    gst_rate: float = Field(ge=0, le=28)
    cost_price: float = Field(gt=0)
    selling_price: float = Field(gt=0)
    mrp: float = Field(gt=0)
    stock_qty: int = Field(ge=0, default=0)
    reorder_level: int = Field(ge=0, default=10)
    uom: str = "PCS"


class ProductRestockRequest(BaseModel):
    product_id: int
    quantity: int = Field(gt=0)
    reference: str = "Manual restock"


class ProductAdjustRequest(BaseModel):
    product_id: int
    change_qty: int
    reference: str = "Stock audit adjustment"


class ProductOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    code: str
    barcode: str
    name: str
    category: str
    brand: str
    hsn_code: str
    gst_rate: float
    cost_price: float
    selling_price: float
    mrp: float
    stock_qty: int
    reorder_level: int
    uom: str


class StockMovementOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    product_id: int
    change_qty: int
    reason: str
    reference: str
    created_at: datetime


# --- Customers & Payments (Step 4) ---
class CustomerCreate(BaseModel):
    code: Optional[str] = None
    customer_type: str = "Retail"
    name: str = Field(min_length=1, max_length=160)
    phone: str = Field(min_length=4, max_length=30)
    email: str = ""
    city: str = "Madurai"
    gstin: str = ""
    credit_limit: float = Field(ge=0, default=0.0)


class CustomerOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    code: str
    customer_type: str
    name: str
    phone: str
    email: str
    city: str
    gstin: str
    loyalty_points: int
    credit_limit: float
    credit_balance: float


class PaymentCreate(BaseModel):
    customer_id: int
    amount: float = Field(gt=0)
    mode: Literal["cash", "card", "upi", "bank"] = "cash"
    reference: str = ""


class PaymentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    customer_id: int
    amount: float
    mode: str
    reference: str
    created_at: datetime


# --- Invoices & Credit Notes ---
class InvoiceItemCreate(BaseModel):
    product_id: int
    quantity: int = Field(gt=0)
    barcode: Optional[str] = None
    unit_price: Optional[float] = Field(default=None, gt=0)


class InvoiceCreate(BaseModel):
    customer_id: Optional[int] = None
    items: list[InvoiceItemCreate] = Field(min_length=1)
    discount: float = Field(ge=0, default=0.0)
    payment_mode: Literal["cash", "card", "upi", "credit"] = "cash"
    amount_paid: Optional[float] = Field(default=None, ge=0)
    allow_negative_stock: bool = False


class InvoiceItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    product_id: int
    product_name: str
    barcode: str
    category: str
    quantity: int
    unit_price: float
    gst_rate: float
    gst_amount: float
    cgst_amount: float
    sgst_amount: float
    line_total: float


class InvoiceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    bill_no: str
    customer_id: Optional[int]
    created_at: datetime
    subtotal: float
    discount: float
    gst_amount: float
    cgst_amount: float
    sgst_amount: float
    total: float
    payment_mode: str
    amount_paid: float
    created_by: str
    items: list[InvoiceItemOut]


class CreditNoteCreate(BaseModel):
    invoice_id: int
    reason: str = Field(min_length=3, max_length=200)
    restock_items: bool = True


class CreditNoteOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    note_no: str
    invoice_id: int
    reason: str
    subtotal: float
    gst_amount: float
    total: float
    created_at: datetime


# --- Suppliers & Purchase Orders (Step 5) ---
class SupplierCreate(BaseModel):
    code: Optional[str] = None
    name: str = Field(min_length=1, max_length=160)
    phone: str = ""
    gstin: str = ""
    city: str = ""


class SupplierOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    code: str
    name: str
    phone: str
    gstin: str
    city: str
    payable_balance: float


class PurchaseOrderItemCreate(BaseModel):
    product_id: int
    quantity: int = Field(gt=0)
    unit_cost: float = Field(gt=0)


class PurchaseOrderCreate(BaseModel):
    supplier_id: int
    items: list[PurchaseOrderItemCreate] = Field(min_length=1)


class PurchaseOrderItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    product_id: int
    product_name: str
    quantity: int
    unit_cost: float
    line_total: float


class PurchaseOrderOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    po_no: str
    supplier_id: int
    status: str
    total_amount: float
    created_at: datetime
    received_at: Optional[datetime]
    items: list[PurchaseOrderItemOut]


# --- Reports & Dashboard (Steps 3 & 6) ---
class StockValuationItem(BaseModel):
    product_id: int
    code: str
    barcode: str
    name: str
    category: str
    stock_qty: int
    reorder_level: int
    cost_price: float
    selling_price: float
    valuation_at_cost: float
    potential_sale_value: float
    low_stock: bool


class StockValuationReport(BaseModel):
    total_skus: int
    total_units: int
    total_valuation_at_cost: float
    total_potential_sale_value: float
    low_stock_count: int
    items: list[StockValuationItem]


class DashboardSummary(BaseModel):
    today_sales: float
    today_gst_collected: float
    today_cgst: float
    today_sgst: float
    today_bill_count: int
    total_receivable_credit: float
    total_stock_value_at_cost: float
    low_stock_alerts: list[StockValuationItem]


class CategorySalesRow(BaseModel):
    category: str
    units_sold: int
    revenue: float
    gst_amount: float


class DailySalesRow(BaseModel):
    date: str
    bill_count: int
    revenue: float
    gst_amount: float


class SalesComparisonReport(BaseModel):
    from_date: str
    to_date: str
    total_bills: int
    total_revenue: float
    total_gst: float
    by_category: list[CategorySalesRow]
    by_date: list[DailySalesRow]


class AuditLogOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    entity: str
    entity_id: str
    action: str
    actor: str
    detail: str
    created_at: datetime

