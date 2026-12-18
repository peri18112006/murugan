from collections import defaultdict
from datetime import date, datetime, timezone
from sqlalchemy import func
from sqlalchemy.orm import Session

from .models import Customer, Invoice, InvoiceItem, Product
from .schemas import (
    CategorySalesRow,
    DailySalesRow,
    DashboardSummary,
    SalesComparisonReport,
    StockValuationItem,
    StockValuationReport,
)


def get_stock_valuation(db: Session) -> StockValuationReport:
    products = db.query(Product).order_by(Product.id.asc()).all()
    items: list[StockValuationItem] = []
    total_units = 0
    total_cost = 0.0
    total_sale = 0.0
    low_count = 0

    for p in products:
        val_cost = round(p.stock_qty * p.cost_price, 2)
        val_sale = round(p.stock_qty * p.selling_price, 2)
        low = p.stock_qty <= p.reorder_level
        if low:
            low_count += 1
        total_units += p.stock_qty
        total_cost = round(total_cost + val_cost, 2)
        total_sale = round(total_sale + val_sale, 2)
        items.append(
            StockValuationItem(
                product_id=p.id,
                code=p.code,
                barcode=p.barcode,
                name=p.name,
                category=p.category,
                stock_qty=p.stock_qty,
                reorder_level=p.reorder_level,
                cost_price=p.cost_price,
                selling_price=p.selling_price,
                valuation_at_cost=val_cost,
                potential_sale_value=val_sale,
                low_stock=low,
            )
        )

    return StockValuationReport(
        total_skus=len(items),
        total_units=total_units,
        total_valuation_at_cost=total_cost,
        total_potential_sale_value=total_sale,
        low_stock_count=low_count,
        items=items,
    )


def get_dashboard_summary(db: Session) -> DashboardSummary:
    today_str = datetime.now(timezone.utc).date().isoformat()
    invoices = db.query(Invoice).all()
    today_invoices = [
        inv for inv in invoices if inv.created_at.date().isoformat() == today_str
    ]

    today_sales = round(sum(i.total for i in today_invoices), 2)
    today_gst = round(sum(i.gst_amount for i in today_invoices), 2)
    today_cgst = round(sum(i.cgst_amount for i in today_invoices), 2)
    today_sgst = round(sum(i.sgst_amount for i in today_invoices), 2)

    total_credit = round(db.query(func.coalesce(func.sum(Customer.credit_balance), 0.0)).scalar() or 0.0, 2)
    valuation = get_stock_valuation(db)
    low_alerts = [it for it in valuation.items if it.low_stock]

    return DashboardSummary(
        today_sales=today_sales,
        today_gst_collected=today_gst,
        today_cgst=today_cgst,
        today_sgst=today_sgst,
        today_bill_count=len(today_invoices),
        total_receivable_credit=total_credit,
        total_stock_value_at_cost=valuation.total_valuation_at_cost,
        low_stock_alerts=low_alerts,
    )


def get_sales_comparison(db: Session, from_date: str | None = None, to_date: str | None = None) -> SalesComparisonReport:
    """Step 6: Date-range + category-wise aggregation over Invoice / InvoiceItem."""
    today = date.today().isoformat()
    start_str = from_date or "2020-01-01"
    end_str = to_date or today

    invoices = db.query(Invoice).order_by(Invoice.created_at.asc()).all()
    filtered = [
        inv
        for inv in invoices
        if start_str <= inv.created_at.date().isoformat() <= end_str
    ]

    cat_map: dict[str, dict[str, float]] = defaultdict(lambda: {"units": 0, "revenue": 0.0, "gst": 0.0})
    day_map: dict[str, dict[str, float]] = defaultdict(lambda: {"count": 0, "revenue": 0.0, "gst": 0.0})

    for inv in filtered:
        d_key = inv.created_at.date().isoformat()
        day_map[d_key]["count"] += 1
        day_map[d_key]["revenue"] = round(day_map[d_key]["revenue"] + inv.total, 2)
        day_map[d_key]["gst"] = round(day_map[d_key]["gst"] + inv.gst_amount, 2)

        for item in inv.items:
            cat_map[item.category]["units"] += item.quantity
            cat_map[item.category]["revenue"] = round(cat_map[item.category]["revenue"] + item.line_total, 2)
            cat_map[item.category]["gst"] = round(cat_map[item.category]["gst"] + item.gst_amount, 2)

    by_category = [
        CategorySalesRow(
            category=cat,
            units_sold=int(vals["units"]),
            revenue=vals["revenue"],
            gst_amount=vals["gst"],
        )
        for cat, vals in sorted(cat_map.items(), key=lambda kv: kv[1]["revenue"], reverse=True)
    ]

    by_date = [
        DailySalesRow(
            date=d,
            bill_count=int(vals["count"]),
            revenue=vals["revenue"],
            gst_amount=vals["gst"],
        )
        for d, vals in sorted(day_map.items())
    ]

    return SalesComparisonReport(
        from_date=start_str,
        to_date=end_str,
        total_bills=len(filtered),
        total_revenue=round(sum(i.total for i in filtered), 2),
        total_gst=round(sum(i.gst_amount for i in filtered), 2),
        by_category=by_category,
        by_date=by_date,
    )

