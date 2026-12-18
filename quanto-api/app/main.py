from contextlib import asynccontextmanager
from fastapi import Depends, FastAPI, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import func
from sqlalchemy.orm import Session

from .auth import (
    create_access_token,
    get_current_user,
    hash_password,
    require_roles,
    verify_password,
)
from .billing import build_invoice, collect_customer_payment, create_credit_note
from .database import Base, SessionLocal, engine, get_db
from .gst_validation import validate_gstin_or_raise
from .inventory import (
    adjust_stock,
    create_purchase_order,
    receive_purchase_order,
    restock_product,
)
from .models import (
    AuditLog,
    CreditNote,
    Customer,
    Invoice,
    Payment,
    Product,
    PurchaseOrder,
    StockMovement,
    Supplier,
    User,
)
from .reports import get_dashboard_summary, get_sales_comparison, get_stock_valuation
from .schemas import (
    AuditLogOut,
    CreditNoteCreate,
    CreditNoteOut,
    CustomerCreate,
    CustomerOut,
    DashboardSummary,
    InvoiceCreate,
    InvoiceOut,
    PaymentCreate,
    PaymentOut,
    ProductAdjustRequest,
    ProductCreate,
    ProductOut,
    ProductRestockRequest,
    PurchaseOrderCreate,
    PurchaseOrderOut,
    SalesComparisonReport,
    StockMovementOut,
    StockValuationReport,
    SupplierCreate,
    SupplierOut,
    TokenResponse,
    UserCreate,
    UserLoginRequest,
    UserOut,
)
from .seed import seed_database
from .quanto_router import router as quanto_router, seed_quanto_records


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
        seed_quanto_records(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title="Quanto & Thari ERP API",
    version="1.0.0",
    description="Textile Retail Billing, GST, Stock Audit, Purchase Orders & Analytics API",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health():
    return {"status": "ok"}


# --- Auth & Roles (Step 8) ---
@app.post("/auth/login", response_model=TokenResponse)
def login(payload: UserLoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.username == payload.username).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid username or password")
    token = create_access_token(user)
    return TokenResponse(access_token=token, user=UserOut.model_validate(user))


@app.post("/auth/register", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def register_user(
    payload: UserCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("owner")),
):
    if db.query(User).filter(User.username == payload.username).first():
        raise HTTPException(status_code=400, detail="Username already exists")
    user = User(
        username=payload.username,
        full_name=payload.full_name,
        password_hash=hash_password(payload.password),
        role=payload.role,
    )
    db.add(user)
    db.flush()
    db.add(
        AuditLog(
            entity="user",
            entity_id=str(user.id),
            action="register",
            actor=current_user.username,
            detail=f"username={user.username} role={user.role}",
        )
    )
    db.commit()
    db.refresh(user)
    return user


@app.get("/auth/me", response_model=UserOut)
def read_me(current_user: User = Depends(get_current_user)):
    return current_user


# --- Products & Stock ---
@app.post("/products", response_model=ProductOut, status_code=status.HTTP_201_CREATED)
def create_product(payload: ProductCreate, db: Session = Depends(get_db)):
    if db.query(Product).filter((Product.code == payload.code) | (Product.barcode == payload.barcode)).first():
        raise HTTPException(status_code=400, detail="Product code or barcode already exists")
    product = Product(**payload.model_dump())
    db.add(product)
    db.flush()
    if product.stock_qty > 0:
        db.add(
            StockMovement(
                product_id=product.id,
                change_qty=product.stock_qty,
                reason="restock",
                reference="INITIAL-CREATE",
            )
        )
    db.add(
        AuditLog(
            entity="product",
            entity_id=str(product.id),
            action="create",
            actor="api",
            detail=f"{product.code} ({product.barcode}) gst={product.gst_rate}%",
        )
    )
    db.commit()
    db.refresh(product)
    return product


@app.get("/products", response_model=list[ProductOut])
def list_products(db: Session = Depends(get_db)):
    return db.query(Product).order_by(Product.id.asc()).all()


@app.get("/products/barcode/{barcode}", response_model=ProductOut)
def get_product_by_barcode(barcode: str, db: Session = Depends(get_db)):
    product = db.query(Product).filter(Product.barcode == barcode).first()
    if not product:
        raise HTTPException(status_code=404, detail=f"Barcode '{barcode}' not found")
    return product


@app.post("/products/restock", response_model=ProductOut)
def api_restock_product(payload: ProductRestockRequest, db: Session = Depends(get_db)):
    return restock_product(db, payload)


@app.post("/products/adjust", response_model=ProductOut)
def api_adjust_stock(payload: ProductAdjustRequest, db: Session = Depends(get_db)):
    return adjust_stock(db, payload)


@app.get("/stock-movements", response_model=list[StockMovementOut])
def list_stock_movements(product_id: int | None = None, db: Session = Depends(get_db)):
    q = db.query(StockMovement)
    if product_id is not None:
        q = q.filter(StockMovement.product_id == product_id)
    return q.order_by(StockMovement.id.desc()).limit(200).all()


# --- Customers & Payments (Step 4) ---
@app.post("/customers", response_model=CustomerOut, status_code=status.HTTP_201_CREATED)
def create_customer(payload: CustomerCreate, db: Session = Depends(get_db)):
    gstin = validate_gstin_or_raise(payload.gstin, db, required=False)
    count = db.query(func.count(Customer.id)).scalar() or 0
    code = payload.code or f"C-{10110 + count}"
    customer = Customer(
        code=code,
        customer_type=payload.customer_type,
        name=payload.name,
        phone=payload.phone,
        email=payload.email,
        city=payload.city,
        gstin=gstin,
        credit_limit=payload.credit_limit,
        credit_balance=0.0,
    )
    db.add(customer)
    db.flush()
    db.add(
        AuditLog(
            entity="customer",
            entity_id=str(customer.id),
            action="create",
            actor="api",
            detail=f"{customer.code} {customer.name}",
        )
    )
    db.commit()
    db.refresh(customer)
    return customer


@app.get("/customers", response_model=list[CustomerOut])
def list_customers(db: Session = Depends(get_db)):
    return db.query(Customer).order_by(Customer.id.asc()).all()


@app.post("/payments", response_model=PaymentOut, status_code=status.HTTP_201_CREATED)
def api_collect_payment(payload: PaymentCreate, db: Session = Depends(get_db)):
    return collect_customer_payment(db, payload)


@app.get("/payments", response_model=list[PaymentOut])
def list_payments(customer_id: int | None = None, db: Session = Depends(get_db)):
    q = db.query(Payment)
    if customer_id is not None:
        q = q.filter(Payment.customer_id == customer_id)
    return q.order_by(Payment.id.desc()).all()


# --- Invoices & Credit Notes ---
@app.post("/invoices", response_model=InvoiceOut, status_code=status.HTTP_201_CREATED)
def create_invoice(payload: InvoiceCreate, db: Session = Depends(get_db)):
    return build_invoice(db, payload)


@app.get("/invoices", response_model=list[InvoiceOut])
def list_invoices(db: Session = Depends(get_db)):
    return db.query(Invoice).order_by(Invoice.id.desc()).all()


@app.post("/credit-notes", response_model=CreditNoteOut, status_code=status.HTTP_201_CREATED)
def api_create_credit_note(payload: CreditNoteCreate, db: Session = Depends(get_db)):
    return create_credit_note(db, payload)


@app.get("/credit-notes", response_model=list[CreditNoteOut])
def list_credit_notes(db: Session = Depends(get_db)):
    return db.query(CreditNote).order_by(CreditNote.id.desc()).all()


# --- Suppliers & Purchase Orders (Step 5) ---
@app.post("/suppliers", response_model=SupplierOut, status_code=status.HTTP_201_CREATED)
def create_supplier(payload: SupplierCreate, db: Session = Depends(get_db)):
    gstin = validate_gstin_or_raise(payload.gstin, db, required=False)
    count = db.query(func.count(Supplier.id)).scalar() or 0
    supplier = Supplier(
        code=payload.code or f"SUP-{104 + count}",
        name=payload.name,
        phone=payload.phone,
        gstin=gstin,
        city=payload.city,
    )
    db.add(supplier)
    db.flush()
    db.add(
        AuditLog(
            entity="supplier",
            entity_id=str(supplier.id),
            action="create",
            actor="api",
            detail=f"{supplier.code} {supplier.name}",
        )
    )
    db.commit()
    db.refresh(supplier)
    return supplier


@app.get("/suppliers", response_model=list[SupplierOut])
def list_suppliers(db: Session = Depends(get_db)):
    return db.query(Supplier).order_by(Supplier.id.asc()).all()


@app.post("/purchase-orders", response_model=PurchaseOrderOut, status_code=status.HTTP_201_CREATED)
def api_create_po(payload: PurchaseOrderCreate, db: Session = Depends(get_db)):
    return create_purchase_order(db, payload)


@app.get("/purchase-orders", response_model=list[PurchaseOrderOut])
def list_pos(db: Session = Depends(get_db)):
    return db.query(PurchaseOrder).order_by(PurchaseOrder.id.desc()).all()


@app.post("/purchase-orders/{po_id}/receive", response_model=PurchaseOrderOut)
def api_receive_po(po_id: int, db: Session = Depends(get_db)):
    return receive_purchase_order(db, po_id)


# --- Reports & Dashboard (Role-restricted /reports/* per Step 8) ---
@app.get("/reports/stock-valuation", response_model=StockValuationReport)
def report_stock_valuation(
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("owner", "accountant")),
):
    return get_stock_valuation(db)


@app.get("/reports/sales-comparison", response_model=SalesComparisonReport)
def report_sales_comparison(
    from_date: str | None = Query(default=None),
    to_date: str | None = Query(default=None),
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("owner", "accountant")),
):
    return get_sales_comparison(db, from_date, to_date)


@app.get("/dashboard/summary", response_model=DashboardSummary)
def dashboard_summary(db: Session = Depends(get_db)):
    return get_dashboard_summary(db)


@app.get("/audit-logs", response_model=list[AuditLogOut])
def list_audit_logs(
    db: Session = Depends(get_db),
    _: User = Depends(require_roles("owner", "accountant")),
):
    return db.query(AuditLog).order_by(AuditLog.id.desc()).limit(200).all()


app.include_router(quanto_router)


