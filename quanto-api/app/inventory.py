from datetime import datetime, timezone
from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from .models import (
    AuditLog,
    Product,
    PurchaseOrder,
    PurchaseOrderItem,
    StockMovement,
    Supplier,
)
from .schemas import ProductAdjustRequest, ProductRestockRequest, PurchaseOrderCreate


def restock_product(db: Session, payload: ProductRestockRequest, actor: str = "system") -> Product:
    if payload.quantity <= 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Restock quantity must be greater than 0",
        )
    product = db.get(Product, payload.product_id)
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")

    product.stock_qty += payload.quantity
    db.add(
        StockMovement(
            product_id=product.id,
            change_qty=payload.quantity,
            reason="restock",
            reference=payload.reference,
        )
    )
    db.add(
        AuditLog(
            entity="product",
            entity_id=str(product.id),
            action="restock",
            actor=actor,
            detail=f"+{payload.quantity} ({payload.reference})",
        )
    )
    db.commit()
    db.refresh(product)
    return product


def adjust_stock(db: Session, payload: ProductAdjustRequest, actor: str = "system") -> Product:
    product = db.get(Product, payload.product_id)
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")
    if product.stock_qty + payload.change_qty < 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Adjustment would make stock negative ({product.stock_qty + payload.change_qty})",
        )

    product.stock_qty += payload.change_qty
    db.add(
        StockMovement(
            product_id=product.id,
            change_qty=payload.change_qty,
            reason="adjustment",
            reference=payload.reference,
        )
    )
    db.add(
        AuditLog(
            entity="product",
            entity_id=str(product.id),
            action="adjust_stock",
            actor=actor,
            detail=f"delta={payload.change_qty} ({payload.reference})",
        )
    )
    db.commit()
    db.refresh(product)
    return product


def create_purchase_order(db: Session, payload: PurchaseOrderCreate, actor: str = "system") -> PurchaseOrder:
    supplier = db.get(Supplier, payload.supplier_id)
    if not supplier:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Supplier not found")

    po_count = db.query(func.count(PurchaseOrder.id)).scalar() or 0
    po_no = f"PO-2627-{501 + po_count}"

    total = 0.0
    po_items: list[PurchaseOrderItem] = []
    for item in payload.items:
        product = db.get(Product, item.product_id)
        if not product:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Product {item.product_id} not found")
        line_total = round(item.quantity * item.unit_cost, 2)
        total = round(total + line_total, 2)
        po_items.append(
            PurchaseOrderItem(
                product_id=product.id,
                product_name=product.name,
                quantity=item.quantity,
                unit_cost=item.unit_cost,
                line_total=line_total,
            )
        )

    po = PurchaseOrder(
        po_no=po_no,
        supplier_id=supplier.id,
        status="ordered",
        total_amount=total,
        items=po_items,
    )
    db.add(po)
    db.flush()
    db.add(
        AuditLog(
            entity="purchase_order",
            entity_id=str(po.id),
            action="create",
            actor=actor,
            detail=f"{po_no} supplier={supplier.name} total={total}",
        )
    )
    db.commit()
    db.refresh(po)
    return po


def receive_purchase_order(db: Session, po_id: int, actor: str = "system") -> PurchaseOrder:
    """Step 5: Receiving a PO updates stock via StockMovement and marks PO received atomically."""
    po = db.get(PurchaseOrder, po_id)
    if not po:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Purchase order not found")
    if po.status == "received":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Purchase order already received")
    if po.status == "cancelled":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot receive cancelled purchase order")

    for item in po.items:
        product = db.get(Product, item.product_id)
        if not product:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Product {item.product_id} missing")
        product.stock_qty += item.quantity
        product.cost_price = item.unit_cost
        db.add(
            StockMovement(
                product_id=product.id,
                change_qty=item.quantity,
                reason="purchase_receive",
                reference=po.po_no,
            )
        )

    supplier = db.get(Supplier, po.supplier_id)
    if supplier:
        supplier.payable_balance = round(supplier.payable_balance + po.total_amount, 2)

    po.status = "received"
    po.received_at = datetime.now(timezone.utc)
    db.add(
        AuditLog(
            entity="purchase_order",
            entity_id=str(po.id),
            action="receive",
            actor=actor,
            detail=f"{po.po_no} received total={po.total_amount}",
        )
    )
    db.commit()
    db.refresh(po)
    return po

