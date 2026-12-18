import asyncio
import os
import tempfile
import unittest

import httpx
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.database import Base, get_db
from app.main import app
from app.seed import seed_database


class AsgiSyncClient:
    """Lightweight sync wrapper over httpx.AsyncClient + ASGITransport."""

    def __init__(self, asgi_app):
        self.asgi_app = asgi_app

    def request(self, method: str, url: str, **kwargs) -> httpx.Response:
        async def _send():
            transport = httpx.ASGITransport(app=self.asgi_app)
            async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
                return await client.request(method, url, **kwargs)

        return asyncio.run(_send())

    def get(self, url: str, **kwargs) -> httpx.Response:
        return self.request("GET", url, **kwargs)

    def post(self, url: str, **kwargs) -> httpx.Response:
        return self.request("POST", url, **kwargs)


def make_test_client():
    fd, db_path = tempfile.mkstemp(suffix=".db")
    os.close(fd)
    engine = create_engine(f"sqlite:///{db_path}", connect_args={"check_same_thread": False}, future=True)
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, future=True)
    Base.metadata.create_all(bind=engine)
    db = TestingSessionLocal()
    seed_database(db)
    db.close()

    def override_get_db():
        s = TestingSessionLocal()
        try:
            yield s
        finally:
            s.close()

    app.dependency_overrides[get_db] = override_get_db
    return AsgiSyncClient(app), db_path, engine


class ThariErpSpecTests(unittest.TestCase):
    def setUp(self):
        self.client, self.db_path, self.engine = make_test_client()

    def tearDown(self):
        app.dependency_overrides.clear()
        self.engine.dispose()
        if os.path.exists(self.db_path):
            os.remove(self.db_path)

    def _auth_headers(self, username: str, password: str) -> dict[str, str]:
        resp = self.client.post("/auth/login", json={"username": username, "password": password})
        self.assertEqual(resp.status_code, 200)
        token = resp.json()["access_token"]
        return {"Authorization": f"Bearer {token}"}

    def test_atomic_invoice_rejects_insufficient_stock_and_snapshots_price(self):
        products = self.client.get("/products").json()
        p_low = next(p for p in products if p["code"] == "KP-4020")  # gst 12%, stock 9
        p_ok = next(p for p in products if p["code"] == "KS-1001")   # gst 5%
        orig_ok_stock = p_ok["stock_qty"]

        bad = self.client.post(
            "/invoices",
            json={
                "items": [
                    {"product_id": p_ok["id"], "quantity": 1},
                    {"product_id": p_low["id"], "quantity": 999},
                ],
                "payment_mode": "cash",
            },
        )
        self.assertEqual(bad.status_code, 400)

        after_products = self.client.get("/products").json()
        p_ok_after = next(p for p in after_products if p["id"] == p_ok["id"])
        self.assertEqual(p_ok_after["stock_qty"], orig_ok_stock)

        good = self.client.post(
            "/invoices",
            json={
                "items": [
                    {"product_id": p_ok["id"], "quantity": 1},
                    {"product_id": p_low["id"], "quantity": 2},
                ],
                "payment_mode": "upi",
            },
        )
        self.assertEqual(good.status_code, 201)
        inv = good.json()
        self.assertEqual(len(inv["items"]), 2)
        self.assertEqual(inv["items"][0]["gst_rate"], 5.0)
        self.assertEqual(inv["items"][1]["gst_rate"], 12.0)
        self.assertAlmostEqual(inv["cgst_amount"] + inv["sgst_amount"], inv["gst_amount"], places=2)

        moves = self.client.get(f"/stock-movements?product_id={p_low['id']}").json()
        self.assertTrue(any(m["reason"] == "sale" and m["change_qty"] == -2 for m in moves))

    def test_credit_balance_and_payment_collection_step4(self):
        customers = self.client.get("/customers").json()
        cust = customers[0]
        start_credit = cust["credit_balance"]

        products = self.client.get("/products").json()
        prod = products[0]

        inv_resp = self.client.post(
            "/invoices",
            json={
                "customer_id": cust["id"],
                "items": [{"product_id": prod["id"], "quantity": 1}],
                "payment_mode": "credit",
                "amount_paid": 1000.0,
            },
        )
        self.assertEqual(inv_resp.status_code, 201)
        inv = inv_resp.json()
        expected_due = round(inv["total"] - 1000.0, 2)

        updated_cust = next(c for c in self.client.get("/customers").json() if c["id"] == cust["id"])
        self.assertAlmostEqual(updated_cust["credit_balance"], round(start_credit + expected_due, 2), places=2)

        pmt = self.client.post(
            "/payments",
            json={"customer_id": cust["id"], "amount": 500.0, "mode": "upi", "reference": "UTR-9912"},
        )
        self.assertEqual(pmt.status_code, 201)

        after_pmt_cust = next(c for c in self.client.get("/customers").json() if c["id"] == cust["id"])
        self.assertAlmostEqual(after_pmt_cust["credit_balance"], round(start_credit + expected_due - 500.0, 2), places=2)

    def test_purchase_order_receive_step5_and_barcode_step7(self):
        by_bc = self.client.get("/products/barcode/89041001004")
        self.assertEqual(by_bc.status_code, 200)
        prod = by_bc.json()
        initial_stock = prod["stock_qty"]

        suppliers = self.client.get("/suppliers").json()
        po_resp = self.client.post(
            "/purchase-orders",
            json={
                "supplier_id": suppliers[0]["id"],
                "items": [{"product_id": prod["id"], "quantity": 15, "unit_cost": 1600.0}],
            },
        )
        self.assertEqual(po_resp.status_code, 201)
        po = po_resp.json()
        self.assertEqual(po["status"], "ordered")

        recv = self.client.post(f"/purchase-orders/{po['id']}/receive")
        self.assertEqual(recv.status_code, 200)
        self.assertEqual(recv.json()["status"], "received")

        after_prod = self.client.get("/products/barcode/89041001004").json()
        self.assertEqual(after_prod["stock_qty"], initial_stock + 15)

        moves = self.client.get(f"/stock-movements?product_id={prod['id']}").json()
        self.assertTrue(any(m["reason"] == "purchase_receive" and m["change_qty"] == 15 for m in moves))

    def test_reports_role_gate_and_sales_comparison_step6_and_step8(self):
        self.assertEqual(self.client.get("/reports/stock-valuation").status_code, 401)
        staff_hdr = self._auth_headers("counter@svs", "staff@123")
        self.assertEqual(self.client.get("/reports/stock-valuation", headers=staff_hdr).status_code, 403)
        self.assertEqual(self.client.get("/reports/sales-comparison", headers=staff_hdr).status_code, 403)

        owner_hdr = self._auth_headers("admin@svs", "quanto@123")
        val = self.client.get("/reports/stock-valuation", headers=owner_hdr)
        self.assertEqual(val.status_code, 200)
        self.assertGreater(val.json()["total_valuation_at_cost"], 0)

        comp = self.client.get("/reports/sales-comparison", headers=owner_hdr)
        self.assertEqual(comp.status_code, 200)
        self.assertGreaterEqual(comp.json()["total_bills"], 1)

    def test_credit_note_preserves_invoice_immutability(self):
        invoices = self.client.get("/invoices").json()
        inv = invoices[0]
        cn = self.client.post(
            "/credit-notes",
            json={"invoice_id": inv["id"], "reason": "Size exchange return", "restock_items": True},
        )
        self.assertEqual(cn.status_code, 201)
        self.assertEqual(cn.json()["invoice_id"], inv["id"])
        inv_after = next(i for i in self.client.get("/invoices").json() if i["id"] == inv["id"])
        self.assertEqual(inv_after["total"], inv["total"])
