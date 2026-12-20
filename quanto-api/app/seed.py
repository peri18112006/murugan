from sqlalchemy.orm import Session

from .auth import hash_password
from .billing import build_invoice
from .models import Customer, Product, PurchaseOrder, PurchaseOrderItem, QuantoRecord, StockMovement, Supplier, User
from .schemas import InvoiceCreate, InvoiceItemCreate


def seed_database(db: Session) -> None:
    if db.query(User).count() == 0:
        users = [
            User(
                username="admin@svs",
                full_name="SVS Store Director",
                password_hash=hash_password("quanto@123"),
                role="owner",
            ),
            User(
                username="accounts@svs",
                full_name="Senior Accountant",
                password_hash=hash_password("accounts@123"),
                role="accountant",
            ),
            User(
                username="counter@svs",
                full_name="POS Counter Staff",
                password_hash=hash_password("staff@123"),
                role="staff",
            ),
        ]
        db.add_all(users)
        db.commit()

    # If the user explicitly cleaned the database for fresh testing, never re-seed demo records on restart
    if db.query(QuantoRecord.id).filter(QuantoRecord.service == "__db_cleaned_no_demo_seed__").first():
        return

    if db.query(Product).count() == 0:
        products = [
            Product(
                code="KS-1001",
                barcode="89041001001",
                name="Kanchipuram Pure Zari Silk Saree",
                category="Silk Sarees",
                brand="Murugan Heritage",
                hsn_code="50072010",
                gst_rate=5.0,
                cost_price=11200.0,
                selling_price=15450.0,
                mrp=16500.0,
                stock_qty=42,
                reorder_level=10,
                uom="PCS",
            ),
            Product(
                code="BS-2045",
                barcode="89041001002",
                name="Banarasi Brocade Bridal Saree",
                category="Silk Sarees",
                brand="Kashi Looms",
                hsn_code="50072090",
                gst_rate=5.0,
                cost_price=8400.0,
                selling_price=11950.0,
                mrp=12990.0,
                stock_qty=28,
                reorder_level=8,
                uom="PCS",
            ),
            Product(
                code="MD-3012",
                barcode="89041001003",
                name="Pure Mulberry Silk Dhoti & Angavastram",
                category="Mens Ethnic",
                brand="Ramraj Royal",
                hsn_code="50071000",
                gst_rate=5.0,
                cost_price=2800.0,
                selling_price=3780.0,
                mrp=3990.0,
                stock_qty=65,
                reorder_level=15,
                uom="SET",
            ),
            Product(
                code="KP-4020",
                barcode="89041001004",
                name="Kids Pattu Pavadai Satin Border",
                category="Kids Wear",
                brand="Little Pattu",
                hsn_code="62044910",
                gst_rate=12.0,
                cost_price=1650.0,
                selling_price=2390.0,
                mrp=2595.0,
                stock_qty=9,
                reorder_level=12,
                uom="SET",
            ),
            Product(
                code="CS-5088",
                barcode="89041001005",
                name="Chettinad Handloom Cotton Saree",
                category="Cotton Sarees",
                brand="Karaikudi Loom",
                hsn_code="52081110",
                gst_rate=5.0,
                cost_price=920.0,
                selling_price=1290.0,
                mrp=1450.0,
                stock_qty=118,
                reorder_level=25,
                uom="PCS",
            ),
            Product(
                code="ML-6014",
                barcode="89041001006",
                name="Linen Classic Formal Shirt",
                category="Mens Wear",
                brand="Linen Club",
                hsn_code="62052000",
                gst_rate=12.0,
                cost_price=1380.0,
                selling_price=2050.0,
                mrp=2299.0,
                stock_qty=76,
                reorder_level=20,
                uom="PCS",
            ),
            Product(
                code="WS-7033",
                barcode="89041001007",
                name="Chanderi Embroidered Salwar Suit",
                category="Womens Ethnic",
                brand="FabVastra",
                hsn_code="62041910",
                gst_rate=12.0,
                cost_price=2450.0,
                selling_price=3530.0,
                mrp=3890.0,
                stock_qty=39,
                reorder_level=10,
                uom="SET",
            ),
        ]
        db.add_all(products)
        db.flush()
        for p in products:
            db.add(
                StockMovement(
                    product_id=p.id,
                    change_qty=p.stock_qty,
                    reason="restock",
                    reference="OPENING-STOCK",
                )
            )
        db.commit()

    if db.query(Customer).count() == 0:
        customers = [
            Customer(
                code="C-10042",
                customer_type="VIP",
                name="Meenakshi Sundaram",
                phone="9842155109",
                email="meenakshi.s@example.com",
                city="Madurai",
                loyalty_points=2450,
                credit_limit=50000.0,
                credit_balance=0.0,
            ),
            Customer(
                code="C-10089",
                customer_type="Retail",
                name="Anandhi Rajasekaran",
                phone="9443182210",
                email="anandhi.r@example.com",
                city="Theni",
                loyalty_points=890,
                credit_limit=0.0,
                credit_balance=0.0,
            ),
            Customer(
                code="C-10105",
                customer_type="Wholesale",
                name="Sri Lakshmi Silks & Sarees",
                phone="9894077123",
                email="accounts@lakshmisilks.example",
                city="Dindigul",
                gstin="33AADFL2911P1Z4",
                loyalty_points=5200,
                credit_limit=500000.0,
                credit_balance=12500.0,
            ),
        ]
        db.add_all(customers)
        db.commit()

    if db.query(Supplier).count() == 0:
        suppliers = [
            Supplier(
                code="SUP-101",
                name="Kanchi Weaver Co-op",
                phone="9443102211",
                gstin="33AAACK4512F1Z8",
                city="Kanchipuram",
                payable_balance=392954.0,
            ),
            Supplier(
                code="SUP-102",
                name="Surat Textile Park",
                phone="9825044112",
                gstin="24AABCS9821K1ZP",
                city="Surat",
                payable_balance=593029.0,
            ),
            Supplier(
                code="SUP-103",
                name="Varanasi Silk Exports",
                phone="9415288771",
                gstin="09AABCV3321M1Z2",
                city="Varanasi",
                payable_balance=0.0,
            ),
        ]
        db.add_all(suppliers)
        db.flush()

        p1 = db.query(Product).filter(Product.code == "KS-1001").first()
        p4 = db.query(Product).filter(Product.code == "KP-4020").first()
        if p1 and p4:
            po = PurchaseOrder(
                po_no="PO-2627-501",
                supplier_id=suppliers[0].id,
                status="ordered",
                total_amount=round(10 * p1.cost_price + 25 * p4.cost_price, 2),
                items=[
                    PurchaseOrderItem(
                        product_id=p1.id,
                        product_name=p1.name,
                        quantity=10,
                        unit_cost=p1.cost_price,
                        line_total=round(10 * p1.cost_price, 2),
                    ),
                    PurchaseOrderItem(
                        product_id=p4.id,
                        product_name=p4.name,
                        quantity=25,
                        unit_cost=p4.cost_price,
                        line_total=round(25 * p4.cost_price, 2),
                    ),
                ],
            )
            db.add(po)
        db.commit()

    # Seed one sample invoice if none exists
    from .models import Invoice

    if db.query(Invoice).count() == 0:
        c1 = db.query(Customer).first()
        p1 = db.query(Product).filter(Product.code == "KS-1001").first()
        p3 = db.query(Product).filter(Product.code == "MD-3012").first()
        if c1 and p1 and p3:
            build_invoice(
                db,
                InvoiceCreate(
                    customer_id=c1.id,
                    items=[
                        InvoiceItemCreate(product_id=p1.id, quantity=1),
                        InvoiceItemCreate(product_id=p3.id, quantity=1),
                    ],
                    discount=0.0,
                    payment_mode="upi",
                ),
                actor="seed",
            )

