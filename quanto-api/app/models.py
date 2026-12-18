from datetime import datetime, timezone
from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Index, Integer, String, Text
from sqlalchemy.orm import relationship
from .database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(80), unique=True, nullable=False, index=True)
    full_name = Column(String(120), nullable=False, default="")
    password_hash = Column(String(256), nullable=False)
    role = Column(String(20), nullable=False, default="staff")  # owner | accountant | staff
    is_active = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)


class Product(Base):
    __tablename__ = "products"

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(50), unique=True, nullable=False)
    barcode = Column(String(64), unique=True, nullable=False, index=True)
    name = Column(String(200), nullable=False)
    category = Column(String(100), nullable=False, index=True)
    brand = Column(String(100), nullable=False, default="Murugan Heritage")
    hsn_code = Column(String(20), nullable=False, default="50072010")
    gst_rate = Column(Float, nullable=False)
    cost_price = Column(Float, nullable=False)
    selling_price = Column(Float, nullable=False)
    mrp = Column(Float, nullable=False)
    stock_qty = Column(Integer, nullable=False, default=0)
    reorder_level = Column(Integer, nullable=False, default=10)
    uom = Column(String(16), nullable=False, default="PCS")

    movements = relationship("StockMovement", back_populates="product", lazy="selectin")


class Customer(Base):
    __tablename__ = "customers"

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(40), unique=True, nullable=False)
    customer_type = Column(String(30), nullable=False, default="Retail")
    name = Column(String(160), nullable=False)
    phone = Column(String(30), nullable=False, index=True)
    email = Column(String(120), nullable=False, default="")
    city = Column(String(80), nullable=False, default="Madurai")
    gstin = Column(String(20), nullable=False, default="")
    loyalty_points = Column(Integer, nullable=False, default=0)
    credit_limit = Column(Float, nullable=False, default=0.0)
    credit_balance = Column(Float, nullable=False, default=0.0)

    invoices = relationship("Invoice", back_populates="customer")
    payments = relationship("Payment", back_populates="customer")


class Invoice(Base):
    __tablename__ = "invoices"
    __table_args__ = (Index("ix_invoices_created_at", "created_at"),)

    id = Column(Integer, primary_key=True, index=True)
    bill_no = Column(String(50), unique=True, nullable=False, index=True)
    customer_id = Column(Integer, ForeignKey("customers.id"), nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    subtotal = Column(Float, nullable=False)
    discount = Column(Float, nullable=False, default=0.0)
    gst_amount = Column(Float, nullable=False)
    cgst_amount = Column(Float, nullable=False)
    sgst_amount = Column(Float, nullable=False)
    total = Column(Float, nullable=False)
    payment_mode = Column(String(20), nullable=False)  # cash | card | upi | credit
    amount_paid = Column(Float, nullable=False)
    created_by = Column(String(80), nullable=False, default="system")

    customer = relationship("Customer", back_populates="invoices")
    items = relationship("InvoiceItem", back_populates="invoice", cascade="all, delete-orphan", lazy="selectin")
    credit_notes = relationship("CreditNote", back_populates="invoice")


class InvoiceItem(Base):
    __tablename__ = "invoice_items"

    id = Column(Integer, primary_key=True, index=True)
    invoice_id = Column(Integer, ForeignKey("invoices.id"), nullable=False, index=True)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False, index=True)
    # Snapshotted at sale time — never re-derive from Product
    product_name = Column(String(200), nullable=False)
    barcode = Column(String(64), nullable=False)
    category = Column(String(100), nullable=False)
    quantity = Column(Integer, nullable=False)
    unit_price = Column(Float, nullable=False)
    gst_rate = Column(Float, nullable=False)
    gst_amount = Column(Float, nullable=False)
    cgst_amount = Column(Float, nullable=False)
    sgst_amount = Column(Float, nullable=False)
    line_total = Column(Float, nullable=False)

    invoice = relationship("Invoice", back_populates="items")


class StockMovement(Base):
    __tablename__ = "stock_movements"

    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False, index=True)
    change_qty = Column(Integer, nullable=False)
    reason = Column(String(32), nullable=False)  # sale | restock | adjustment | purchase_receive | credit_note_return
    reference = Column(String(120), nullable=False, default="")
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    product = relationship("Product", back_populates="movements")


class Payment(Base):
    __tablename__ = "payments"

    id = Column(Integer, primary_key=True, index=True)
    customer_id = Column(Integer, ForeignKey("customers.id"), nullable=False, index=True)
    amount = Column(Float, nullable=False)
    mode = Column(String(20), nullable=False)  # cash | card | upi | bank
    reference = Column(String(120), nullable=False, default="")
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    customer = relationship("Customer", back_populates="payments")


class Supplier(Base):
    __tablename__ = "suppliers"

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(40), unique=True, nullable=False)
    name = Column(String(160), nullable=False)
    phone = Column(String(30), nullable=False, default="")
    gstin = Column(String(20), nullable=False, default="")
    city = Column(String(80), nullable=False, default="")
    payable_balance = Column(Float, nullable=False, default=0.0)

    purchase_orders = relationship("PurchaseOrder", back_populates="supplier")


class PurchaseOrder(Base):
    __tablename__ = "purchase_orders"

    id = Column(Integer, primary_key=True, index=True)
    po_no = Column(String(50), unique=True, nullable=False, index=True)
    supplier_id = Column(Integer, ForeignKey("suppliers.id"), nullable=False, index=True)
    status = Column(String(20), nullable=False, default="ordered")  # ordered | received | cancelled
    total_amount = Column(Float, nullable=False, default=0.0)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    received_at = Column(DateTime(timezone=True), nullable=True)

    supplier = relationship("Supplier", back_populates="purchase_orders")
    items = relationship("PurchaseOrderItem", back_populates="purchase_order", cascade="all, delete-orphan", lazy="selectin")


class PurchaseOrderItem(Base):
    __tablename__ = "purchase_order_items"

    id = Column(Integer, primary_key=True, index=True)
    po_id = Column(Integer, ForeignKey("purchase_orders.id"), nullable=False, index=True)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False)
    product_name = Column(String(200), nullable=False)
    quantity = Column(Integer, nullable=False)
    unit_cost = Column(Float, nullable=False)
    line_total = Column(Float, nullable=False)

    purchase_order = relationship("PurchaseOrder", back_populates="items")


class CreditNote(Base):
    __tablename__ = "credit_notes"

    id = Column(Integer, primary_key=True, index=True)
    note_no = Column(String(50), unique=True, nullable=False)
    invoice_id = Column(Integer, ForeignKey("invoices.id"), nullable=False, index=True)
    reason = Column(String(200), nullable=False)
    subtotal = Column(Float, nullable=False)
    gst_amount = Column(Float, nullable=False)
    total = Column(Float, nullable=False)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    invoice = relationship("Invoice", back_populates="credit_notes")


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    entity = Column(String(60), nullable=False, index=True)
    entity_id = Column(String(60), nullable=False)
    action = Column(String(60), nullable=False)
    actor = Column(String(80), nullable=False, default="system")
    detail = Column(Text, nullable=False, default="")
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)


class QuantoRecord(Base):
    __tablename__ = "quanto_records"

    id = Column(Integer, primary_key=True, index=True)
    service = Column(String(100), nullable=False, index=True)
    doc_no = Column(String(80), nullable=False, default="", index=True)
    status = Column(String(40), nullable=False, default="Active")
    payload_json = Column(Text, nullable=False, default="{}")
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)


class SupplierProfile(Base):
    __tablename__ = "supplier_profiles"

    id = Column(Integer, primary_key=True, index=True)
    supplier_id = Column(Integer, ForeignKey("suppliers.id", ondelete="CASCADE"), unique=True, nullable=False, index=True)
    rowtype = Column(Integer, nullable=False, default=0)
    contact_person = Column(String(160), nullable=False, default="")
    email_id = Column(String(160), nullable=False, default="")
    company_reg_name = Column(String(200), nullable=False, default="")
    address = Column(Text, nullable=False, default="")
    city_id = Column(Integer, nullable=True)
    district_id = Column(Integer, nullable=True)
    state_id = Column(Integer, nullable=True)
    country_id = Column(Integer, nullable=True)
    pincode = Column(String(20), nullable=False, default="")
    preferred_transport_id = Column(Integer, nullable=True)
    company_location_id = Column(Integer, nullable=True)
    supplier_group_id = Column(Integer, nullable=True)
    buyer_group_id = Column(Integer, nullable=True)
    delivery_location_id = Column(Integer, nullable=True)
    credit_days = Column(Float, nullable=False, default=0.0)
    sold_percentage = Column(Float, nullable=False, default=0.0)
    min_margin = Column(Float, nullable=True)
    max_margin = Column(Float, nullable=True)
    discount_days = Column(Integer, nullable=True)
    discount_percentage = Column(Float, nullable=True)
    min_pur_disc_pct = Column(Float, nullable=True)
    int_rate = Column(Float, nullable=True)
    int_days = Column(Integer, nullable=True)
    autopo_lead = Column(Integer, nullable=True)
    autopo_rate = Column(Float, nullable=True)
    limit_billvalue = Column(Float, nullable=True)
    limit_billvaluetaxable = Column(Boolean, nullable=False, default=False)
    is_unregistered = Column(Boolean, nullable=False, default=False)
    support_po = Column(Boolean, nullable=False, default=False)
    msme_no = Column(String(64), nullable=False, default="")
    tds_group_id = Column(Integer, nullable=True)
    agent_id = Column(Integer, nullable=True)
    tan = Column(String(40), nullable=False, default="")
    pan = Column(String(40), nullable=False, default="")
    bank_id = Column(Integer, nullable=True)
    bank_branch = Column(String(120), nullable=False, default="")
    bank_account_name = Column(String(160), nullable=False, default="")
    bank_ifci = Column(String(40), nullable=False, default="")
    bank_account_no = Column(String(64), nullable=False, default="")
    activated_on = Column(String(30), nullable=False, default="")
    deactivated_on = Column(String(30), nullable=False, default="")
    closed = Column(Boolean, nullable=False, default=False)
    a_supplier_id = Column(Integer, nullable=True)
    is_interstate_sale = Column(Boolean, nullable=False, default=False)
    internal = Column(Boolean, nullable=False, default=False)
    is_active = Column(Boolean, nullable=False, default=True)
    active_status = Column(Integer, nullable=False, default=2)
    default_section_id = Column(Integer, nullable=True)
    remarks = Column(Text, nullable=False, default="")
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    supplier = relationship("Supplier", backref="profile", uselist=False)


class SupplierAddress(Base):
    __tablename__ = "supplier_addresses"

    id = Column(Integer, primary_key=True, index=True)
    supplier_id = Column(Integer, ForeignKey("suppliers.id", ondelete="CASCADE"), nullable=False, index=True)
    type_id = Column(Integer, nullable=True)
    type_name = Column(String(100), nullable=False, default="")
    contact_number = Column(String(150), nullable=False, default="")
    address = Column(Text, nullable=False, default="")
    city_id = Column(Integer, nullable=True)
    state_id = Column(Integer, nullable=True)
    country_id = Column(Integer, nullable=True)
    pincode = Column(String(20), nullable=False, default="")
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    supplier = relationship("Supplier", backref="extra_addresses")


class SupplierProductLink(Base):
    __tablename__ = "supplier_products"

    id = Column(Integer, primary_key=True, index=True)
    supplier_id = Column(Integer, ForeignKey("suppliers.id", ondelete="CASCADE"), nullable=False, index=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False, index=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)


class SupplierBrandLink(Base):
    __tablename__ = "supplier_brands"

    id = Column(Integer, primary_key=True, index=True)
    supplier_id = Column(Integer, ForeignKey("suppliers.id", ondelete="CASCADE"), nullable=False, index=True)
    brand_id = Column(Integer, nullable=False, index=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)


class SupplierAttachment(Base):
    __tablename__ = "supplier_attachments"

    id = Column(Integer, primary_key=True, index=True)
    supplier_id = Column(Integer, ForeignKey("suppliers.id", ondelete="CASCADE"), nullable=False, index=True)
    doc_type_id = Column(Integer, nullable=True)
    doc_type_name = Column(String(100), nullable=False, default="")
    file_key = Column(String(255), nullable=False, default="")
    filename = Column(String(255), nullable=False, default="")
    content_type = Column(String(120), nullable=False, default="application/octet-stream")
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)


class UploadedFile(Base):
    __tablename__ = "uploaded_files"

    id = Column(Integer, primary_key=True, index=True)
    file_key = Column(String(255), unique=True, nullable=False, index=True)
    org_id = Column(Integer, nullable=False, default=1)
    original_name = Column(String(255), nullable=False, default="")
    content_type = Column(String(120), nullable=False, default="application/octet-stream")
    file_size = Column(Integer, nullable=False, default=0)
    storage_path = Column(String(500), nullable=False, default="")
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)


class UserPermissionProfile(Base):
    __tablename__ = "user_permission_profiles"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False, index=True)
    employee_id = Column(Integer, nullable=True)
    role_id = Column(Integer, nullable=False, default=1)
    role_profile_code = Column(String(64), nullable=False, default="ADMIN")
    landing_screen = Column(String(80), nullable=False, default="Dashboard")
    access_key = Column(String(128), nullable=False, default="")
    default_location_id = Column(Integer, nullable=True)
    default_counter_id = Column(Integer, nullable=True)
    allowed_discount = Column(Float, nullable=False, default=0.0)
    allowed_credit = Column(Float, nullable=False, default=0.0)
    security_from = Column(String(20), nullable=False, default="")
    security_to = Column(String(20), nullable=False, default="")
    is_global_user = Column(Boolean, nullable=False, default=False)
    module_permissions_json = Column(Text, nullable=False, default="[]")
    location_ids_json = Column(Text, nullable=False, default="[]")
    company_ids_json = Column(Text, nullable=False, default="[]")
    section_ids_json = Column(Text, nullable=False, default="[]")
    special_permissions_json = Column(Text, nullable=False, default="[]")
    data_permissions_json = Column(Text, nullable=False, default="[]")
    restricted_customer_ids_json = Column(Text, nullable=False, default="[]")
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)

    user = relationship("User", backref="permission_profile", uselist=False)


class AttributeItem(Base):
    __tablename__ = "attribute_items"

    id = Column(Integer, primary_key=True, index=True)
    attr_type = Column(String(64), nullable=False, index=True)
    code = Column(String(120), nullable=False, default="", index=True)
    name = Column(String(200), nullable=False, default="", index=True)
    sorting_index = Column(Integer, nullable=False, default=0)
    is_active = Column(Boolean, nullable=False, default=True)
    is_builtin = Column(Boolean, nullable=False, default=False)
    extra_json = Column(Text, nullable=False, default="{}")
    created_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=utcnow)




