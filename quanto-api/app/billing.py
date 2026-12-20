from datetime import datetime, timezone
from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from .models import (
    AuditLog,
    CreditNote,
    Customer,
    Invoice,
    InvoiceItem,
    Payment,
    Product,
    StockMovement,
)
from .schemas import CreditNoteCreate, InvoiceCreate, PaymentCreate


def _next_bill_no(db: Session) -> str:
    last_id = db.query(func.max(Invoice.id)).scalar() or 0
    return f"SVS/C1/2627-{1941 + int(last_id)}"


def _next_note_no(db: Session) -> str:
    last_id = db.query(func.max(CreditNote.id)).scalar() or 0
    return f"CN/2627-{101 + int(last_id)}"


def build_invoice(db: Session, payload: InvoiceCreate, actor: str = "system") -> Invoice:
    """
    Atomic invoice creation following Thari ERP Section 5:
    1. Validate every line has sufficient stock — reject whole invoice if any fails.
    2. Compute line totals + GST per item using Product.gst_rate.
    3. Deduct stock + log StockMovement per item.
    4. Sum to invoice totals, apply discount.
    5. If customer attached and underpaid, increase credit_balance.
    6. Commit as a single DB transaction.
    """
    customer: Customer | None = None
    if payload.customer_id is not None:
        customer = db.get(Customer, payload.customer_id)
        if not customer:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Customer not found")

    # Step 1: Aggregate requested quantities per product & validate stock upfront
    requested_qty: dict[int, int] = {}
    for line in payload.items:
        requested_qty[line.product_id] = requested_qty.get(line.product_id, 0) + line.quantity

    products_by_id: dict[int, Product] = {}
    for pid, qty in requested_qty.items():
        product = db.get(Product, pid)
        if not product:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Product id {pid} not found")
        if not payload.allow_negative_stock and product.stock_qty < qty:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Insufficient stock for '{product.name}': available {product.stock_qty}, requested {qty}",
            )
        products_by_id[pid] = product

    bill_no = _next_bill_no(db)

    # Step 2 & 3: Compute snapshotted lines, GST, deduct stock, and stage StockMovement
    subtotal = 0.0
    total_gst = 0.0
    total_cgst = 0.0
    total_sgst = 0.0
    invoice_items: list[InvoiceItem] = []

    for line in payload.items:
        product = products_by_id[line.product_id]
        unit_price = round(float(line.unit_price), 2) if line.unit_price is not None else float(product.selling_price)
        line_barcode = str(line.barcode or "").strip() or product.barcode
        line_base = round(unit_price * line.quantity, 2)
        gst_total = round(line_base * product.gst_rate / 100.0, 2)
        cgst = round(gst_total / 2.0, 2)
        sgst = round(gst_total - cgst, 2)
        line_total = round(line_base + gst_total, 2)

        subtotal = round(subtotal + line_base, 2)
        total_gst = round(total_gst + gst_total, 2)
        total_cgst = round(total_cgst + cgst, 2)
        total_sgst = round(total_sgst + sgst, 2)

        invoice_items.append(
            InvoiceItem(
                product_id=product.id,
                product_name=product.name,
                barcode=line_barcode,
                category=product.category,
                quantity=line.quantity,
                unit_price=unit_price,
                gst_rate=product.gst_rate,
                gst_amount=gst_total,
                cgst_amount=cgst,
                sgst_amount=sgst,
                line_total=line_total,
            )
        )

        # Deduct stock (permits negative stock when allow_negative_stock=True)
        product.stock_qty -= line.quantity
        db.add(
            StockMovement(
                product_id=product.id,
                change_qty=-line.quantity,
                reason="sale",
                reference=bill_no,
            )
        )

    # Step 4: Sum to invoice totals & apply discount
    discount = round(max(0.0, min(payload.discount, subtotal)), 2)
    grand_total = round(max(0.0, subtotal + total_gst - discount), 2)

    if payload.amount_paid is None:
        amount_paid = 0.0 if payload.payment_mode == "credit" else grand_total
    else:
        amount_paid = round(payload.amount_paid, 2)

    # Step 5: Handle credit balance if underpaid
    if amount_paid < grand_total:
        if customer is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Underpaid or credit invoices require a customer_id",
            )
        credit_due = round(grand_total - amount_paid, 2)
        customer.credit_balance = round(customer.credit_balance + credit_due, 2)

    if customer is not None:
        customer.loyalty_points += max(1, int(grand_total // 100))

    invoice = Invoice(
        bill_no=bill_no,
        customer_id=customer.id if customer else None,
        subtotal=subtotal,
        discount=discount,
        gst_amount=total_gst,
        cgst_amount=total_cgst,
        sgst_amount=total_sgst,
        total=grand_total,
        payment_mode=payload.payment_mode,
        amount_paid=amount_paid,
        created_by=actor,
        items=invoice_items,
    )
    db.add(invoice)
    db.flush()

    db.add(
        AuditLog(
            entity="invoice",
            entity_id=str(invoice.id),
            action="create",
            actor=actor,
            detail=f"{bill_no} total={grand_total} paid={amount_paid} mode={payload.payment_mode}",
        )
    )

    # Step 6: Single atomic commit
    db.commit()
    db.refresh(invoice)
    return invoice


def collect_customer_payment(db: Session, payload: PaymentCreate, actor: str = "system") -> Payment:
    """Step 4: Reduce customer.credit_balance and record Payment + AuditLog atomically."""
    customer = db.get(Customer, payload.customer_id)
    if not customer:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Customer not found")
    if payload.amount > customer.credit_balance + 1e-6:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Payment {payload.amount} exceeds credit_balance {customer.credit_balance}",
        )

    customer.credit_balance = round(max(0.0, customer.credit_balance - payload.amount), 2)
    payment = Payment(
        customer_id=customer.id,
        amount=round(payload.amount, 2),
        mode=payload.mode,
        reference=payload.reference or f"PMT-{int(datetime.now(timezone.utc).timestamp())}",
    )
    db.add(payment)
    db.flush()

    db.add(
        AuditLog(
            entity="payment",
            entity_id=str(payment.id),
            action="collect",
            actor=actor,
            detail=f"customer_id={customer.id} amount={payment.amount} mode={payment.mode} new_credit={customer.credit_balance}",
        )
    )
    db.commit()
    db.refresh(payment)
    return payment


def create_credit_note(db: Session, payload: CreditNoteCreate, actor: str = "system") -> CreditNote:
    """Constraint #8: Never mutate Invoice rows after creation; issue CreditNote instead."""
    invoice = db.get(Invoice, payload.invoice_id)
    if not invoice:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invoice not found")

    note_no = _next_note_no(db)
    if payload.restock_items:
        for item in invoice.items:
            product = db.get(Product, item.product_id)
            if product:
                product.stock_qty += item.quantity
                db.add(
                    StockMovement(
                        product_id=product.id,
                        change_qty=item.quantity,
                        reason="credit_note_return",
                        reference=note_no,
                    )
                )

    if invoice.customer_id and invoice.amount_paid < invoice.total:
        customer = db.get(Customer, invoice.customer_id)
        if customer:
            unpaid = round(invoice.total - invoice.amount_paid, 2)
            customer.credit_balance = round(max(0.0, customer.credit_balance - unpaid), 2)

    note = CreditNote(
        note_no=note_no,
        invoice_id=invoice.id,
        reason=payload.reason,
        subtotal=invoice.subtotal,
        gst_amount=invoice.gst_amount,
        total=invoice.total,
    )
    db.add(note)
    db.flush()
    db.add(
        AuditLog(
            entity="credit_note",
            entity_id=str(note.id),
            action="issue",
            actor=actor,
            detail=f"{note_no} against {invoice.bill_no}: {payload.reason}",
        )
    )
    db.commit()
    db.refresh(note)
    return note

