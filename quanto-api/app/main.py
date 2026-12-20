from contextlib import asynccontextmanager
from fastapi import Body, Depends, FastAPI, HTTPException, Query, status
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
    InvoiceItem,
    Payment,
    Product,
    PurchaseOrder,
    QuantoRecord,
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


def sync_generated_barcode_stock(db: Session) -> None:
    """Idempotently sync existing generated barcode stock from LrinvoiceService into Product & StockMovement."""
    import json

    existing_refs = {
        str(ref or "").strip().lower()
        for (ref,) in db.query(StockMovement.reference).filter(StockMovement.reason == "barcode_inward").all()
        if str(ref or "").strip()
    }
    inv_recs = (
        db.query(QuantoRecord)
        .filter(QuantoRecord.service == "LrinvoiceService")
        .order_by(QuantoRecord.id.asc())
        .all()
    )
    changed = False
    for rec in inv_recs:
        try:
            inv_data = json.loads(rec.payload_json or "{}")
        except Exception:
            continue
        for li in inv_data.get("Lrinvoiceitems") or []:
            bc = str(li.get("barcode") or "").strip()
            if not bc or bc.lower() in existing_refs:
                continue
            det = li.get("Details") or {}
            pid_raw = li.get("productid") or det.get("productid")
            if pid_raw in (None, "", 0, "0"):
                continue
            try:
                prod = db.get(Product, int(float(pid_raw)))
            except Exception:
                prod = None
            if not prod:
                continue
            qty_raw = li.get("sellableqty") if li.get("sellableqty") not in (None, "", 0, "0") else (li.get("actualqty") or li.get("buyingqty") or 0)
            try:
                qty_val = int(round(float(qty_raw or 0)))
            except Exception:
                qty_val = 0
            if qty_val <= 0:
                continue
            prod.stock_qty = int(prod.stock_qty or 0) + qty_val
            if float(prod.cost_price or 0) <= 0 and float(li.get("basebuyingprice") or li.get("buyingprice") or 0) > 0:
                prod.cost_price = float(li.get("basebuyingprice") or li.get("buyingprice") or 0)
            if float(prod.mrp or 0) <= 0 and float(li.get("mrp") or 0) > 0:
                prod.mrp = float(li.get("mrp") or 0)
            if float(prod.selling_price or 0) <= 0 and float(li.get("finalprice") or li.get("sellingprice") or li.get("mrp") or 0) > 0:
                prod.selling_price = float(li.get("finalprice") or li.get("sellingprice") or li.get("mrp") or 0)
            db.add(
                StockMovement(
                    product_id=prod.id,
                    change_qty=qty_val,
                    reason="barcode_inward",
                    reference=bc,
                )
            )
            existing_refs.add(bc.lower())
            changed = True
    if changed:
        db.commit()


def sync_sales_return_stock(db: Session) -> None:
    """Idempotently sync existing SalesofferreturnService Return Bill items into Product & StockMovement."""
    import json

    existing_refs = {
        (pid, str(ref or "").strip().lower())
        for pid, ref in db.query(StockMovement.product_id, StockMovement.reference)
        .filter(StockMovement.reason == "sales_return")
        .all()
    }
    ret_recs = (
        db.query(QuantoRecord)
        .filter(QuantoRecord.service == "SalesofferreturnService")
        .order_by(QuantoRecord.id.asc())
        .all()
    )
    changed = False
    for rec in ret_recs:
        try:
            d = json.loads(rec.payload_json or "{}")
        except Exception:
            continue
        ret_ref = str(d.get("billno") or d.get("entryno") or f"SR-{rec.id}").strip()
        for li in d.get("Billitems") or []:
            pid_raw = li.get("productId") or li.get("productid")
            if pid_raw in (None, "", 0, "0"):
                continue
            try:
                qty_int = int(round(float(li.get("qty") or 0)))
            except Exception:
                qty_int = 0
            if qty_int <= 0:
                continue
            try:
                prod = db.get(Product, int(float(pid_raw)))
            except Exception:
                prod = None
            if not prod:
                continue
            bc = str(li.get("barcode") or prod.barcode or "").strip()
            mv_ref = f"{ret_ref}:{bc}" if bc else ret_ref
            if (prod.id, mv_ref.lower()) in existing_refs:
                continue
            prod.stock_qty = int(prod.stock_qty or 0) + qty_int
            db.add(
                StockMovement(
                    product_id=prod.id,
                    change_qty=qty_int,
                    reason="sales_return",
                    reference=mv_ref,
                )
            )
            existing_refs.add((prod.id, mv_ref.lower()))
            changed = True
    if changed:
        db.commit()


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
        seed_quanto_records(db)
        sync_generated_barcode_stock(db)
        sync_sales_return_stock(db)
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
    import json
    from sqlalchemy import func
    from .models import QuantoRecord

    norm_bc = (barcode or "").strip().lower()
    if not norm_bc:
        raise HTTPException(status_code=400, detail="Barcode is required")

    # 1. Check Product Master barcode (case-insensitive, trimmed)
    product = db.query(Product).filter(func.lower(Product.barcode) == norm_bc).first()
    if product:
        return product

    # 2. Check generated barcodes saved in LrinvoiceService line items
    inv_recs = (
        db.query(QuantoRecord)
        .filter(QuantoRecord.service == "LrinvoiceService")
        .order_by(QuantoRecord.id.desc())
        .all()
    )
    for rec in inv_recs:
        try:
            inv_data = json.loads(rec.payload_json or "{}")
        except Exception:
            continue
        for li in inv_data.get("Lrinvoiceitems") or []:
            li_bc = str(li.get("barcode") or "").strip()
            if not li_bc or li_bc.lower() != norm_bc:
                continue
            det = li.get("Details") or {}
            pid_raw = li.get("productid") or det.get("productid")
            linked_prod = None
            if pid_raw not in (None, "", 0, "0"):
                try:
                    linked_prod = db.query(Product).filter(Product.id == int(float(pid_raw))).first()
                except Exception:
                    linked_prod = None
            if not linked_prod:
                pname_raw = str(li.get("productname") or det.get("productname") or "").strip()
                if pname_raw:
                    linked_prod = db.query(Product).filter(func.lower(Product.name) == pname_raw.lower()).first()
            if not linked_prod:
                raise HTTPException(
                    status_code=404,
                    detail=f"Barcode '{barcode.strip()}' found, but its linked Product Master record is missing",
                )

            def _flt(val, fallback: float) -> float:
                try:
                    f = float(val)
                    return f if f > 0 else fallback
                except Exception:
                    return fallback

            line_cost = _flt(li.get("basebuyingprice") or li.get("buyingprice"), float(linked_prod.cost_price or 0))
            line_mrp = _flt(li.get("mrp"), float(linked_prod.mrp or 0))
            line_sale = _flt(li.get("finalprice") or li.get("sellingprice"), line_mrp or float(linked_prod.selling_price or 0))
            line_qty_raw = li.get("sellableqty") if li.get("sellableqty") not in (None, "", 0, "0") else (li.get("actualqty") or li.get("buyingqty") or 0)
            try:
                inward_qty = int(float(line_qty_raw or 0))
            except Exception:
                inward_qty = 0
            sold_qty = int(
                db.query(func.coalesce(func.sum(InvoiceItem.quantity), 0))
                .filter(func.lower(InvoiceItem.barcode) == norm_bc)
                .scalar()
                or 0
            )
            line_qty = inward_qty - sold_qty

            return ProductOut(
                id=linked_prod.id,
                code=linked_prod.code,
                barcode=li_bc,
                name=str(li.get("productname") or det.get("productname") or linked_prod.name),
                category=linked_prod.category,
                brand=linked_prod.brand,
                hsn_code=str(li.get("hsncode") or linked_prod.hsn_code),
                gst_rate=float(li.get("salestaxpercentage") or li.get("purchasetaxpercentage") or linked_prod.gst_rate or 0),
                cost_price=line_cost,
                selling_price=line_sale,
                mrp=line_mrp,
                stock_qty=line_qty,
                reorder_level=linked_prod.reorder_level,
                uom=linked_prod.uom,
            )

    raise HTTPException(status_code=404, detail=f"Barcode '{barcode.strip()}' not found")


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


@app.post("/suppliers/import/parse")
def api_parse_supplier_import(
    payload: dict = Body(...),
    db: Session = Depends(get_db),
):
    import base64
    from .supplier_import import parse_supplier_import_file

    filename = str(payload.get("filename") or "")
    b64 = str(payload.get("content_base64") or "").strip()
    if "," in b64 and b64.lower().startswith("data:"):
        b64 = b64.split(",", 1)[1]
    try:
        raw = base64.b64decode(b64) if b64 else b""
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Invalid base64 file payload.") from exc
    return parse_supplier_import_file(filename, raw, db)


@app.post("/suppliers/import")
def api_import_suppliers(
    payload: dict = Body(...),
    db: Session = Depends(get_db),
):
    from .supplier_import import import_supplier_rows

    rows = payload.get("rows") if isinstance(payload, dict) else []
    return import_supplier_rows(rows or [], db)


@app.post("/products/import/parse")
def api_parse_product_import(
    payload: dict = Body(...),
    db: Session = Depends(get_db),
):
    import base64
    from .product_import import parse_product_import_file

    filename = str(payload.get("filename") or "")
    b64 = str(payload.get("content_base64") or "").strip()
    if "," in b64 and b64.lower().startswith("data:"):
        b64 = b64.split(",", 1)[1]
    try:
        raw = base64.b64decode(b64) if b64 else b""
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Invalid base64 file payload.") from exc
    return parse_product_import_file(filename, raw, db)


@app.post("/products/import")
def api_import_products(
    payload: dict = Body(...),
    db: Session = Depends(get_db),
):
    from .product_import import import_product_rows

    rows = payload.get("rows") if isinstance(payload, dict) else []
    return import_product_rows(rows or [], db)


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


