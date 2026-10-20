from decimal import Decimal
import hashlib
import hmac
import io
import json
from datetime import timedelta
from unittest.mock import patch
import urllib.error

from django.core import mail
from django.core.cache import cache
from django.core.management import call_command
from django.conf import settings
from django.test import TestCase, override_settings
from django.utils import timezone
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient
from rest_framework import status

from catalog.models import Category, Product, ProductVariant
from cart.models import Cart, CartItem
from orders.models import Order, OrderItem

User = get_user_model()


class CheckoutSetUpMixin:
    """Shared setUp only — no tests, so subclasses never inherit unmocked
    checkout calls that would reach api.paystack.co when a key is set."""

    def setUp(self):
        cache.clear()
        self.client = APIClient()
        self.user = User.objects.create_user(email="buyer@test.com", password="pass1234")
        self.other_user = User.objects.create_user(email="other@test.com", password="pass1234")
        self.client.force_authenticate(user=self.user)

        self.category = Category.objects.create(name="T-Shirts", slug="t-shirts")
        self.product = Product.objects.create(
            category=self.category,
            name="Test T-Shirt",
            slug="test-t-shirt",
            price=Decimal("50.00"),
            is_active=True,
        )
        self.variant = ProductVariant.objects.create(
            product=self.product,
            size="M",
            color="Red",
            sku="TEST-M-RED",
            stock_quantity=10,
        )
        self.variant2 = ProductVariant.objects.create(
            product=self.product,
            size="L",
            color="Blue",
            sku="TEST-L-BLUE",
            stock_quantity=5,
        )

        self.cart = Cart.objects.create(user=self.user)
        CartItem.objects.create(cart=self.cart, variant=self.variant, quantity=2)
        CartItem.objects.create(cart=self.cart, variant=self.variant2, quantity=1)

        self.shipping_data = {
            "shipping_name": "John Doe",
            "shipping_email": "john@test.com",
            "shipping_phone": "+1234567890",
            "shipping_address": "123 Main St",
            "shipping_city": "Lagos",
            "shipping_state": "Lagos",
            "shipping_postal_code": "100001",
            "shipping_country": "Nigeria",
        }


@override_settings(PAYSTACK_SECRET_KEY="")
class OrderCheckoutTestCase(CheckoutSetUpMixin, TestCase):
    """Checkout behaviour in mock mode (no PAYSTACK_SECRET_KEY)."""

    def test_checkout_success(self):
        response = self.client.post("/api/orders/checkout/", self.shipping_data, format="json")
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        order = Order.objects.get(user=self.user)
        self.assertEqual(order.status, "pending")
        self.assertEqual(order.items.count(), 2)

        item1 = order.items.get(variant=self.variant)
        self.assertEqual(item1.quantity, 2)
        self.assertEqual(item1.unit_price, Decimal("50.00"))
        self.assertEqual(item1.line_total, Decimal("100.00"))
        self.assertEqual(item1.product_name, "Test T-Shirt")
        self.assertEqual(item1.size, "M")
        self.assertEqual(item1.color, "Red")
        self.assertEqual(item1.sku, "TEST-M-RED")

        item2 = order.items.get(variant=self.variant2)
        self.assertEqual(item2.quantity, 1)
        self.assertEqual(item2.line_total, Decimal("50.00"))

        self.assertEqual(order.subtotal, Decimal("150.00"))
        self.assertEqual(order.shipping_cost, Decimal("0.00"))
        self.assertEqual(order.total, Decimal("150.00"))

        self.variant.refresh_from_db()
        self.variant2.refresh_from_db()
        self.assertEqual(self.variant.stock_quantity, 8)
        self.assertEqual(self.variant2.stock_quantity, 4)

        self.cart.refresh_from_db()
        self.assertEqual(self.cart.items.count(), 0)

    def test_checkout_empty_cart_returns_400(self):
        CartItem.objects.all().delete()
        response = self.client.post("/api/orders/checkout/", self.shipping_data, format="json")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data["detail"], "Cart is empty")

    def test_checkout_insufficient_stock_returns_400(self):
        self.variant.stock_quantity = 1
        self.variant.save()

        response = self.client.post("/api/orders/checkout/", self.shipping_data, format="json")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("Only 1 in stock", response.data["detail"])
        self.assertIn("Test T-Shirt", response.data["detail"])
        self.assertIn("M", response.data["detail"])
        self.assertIn("Red", response.data["detail"])

        self.variant.refresh_from_db()
        self.assertEqual(self.variant.stock_quantity, 1)

    def test_checkout_unauthenticated_returns_401(self):
        self.client.logout()
        response = self.client.post("/api/orders/checkout/", self.shipping_data, format="json")
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_order_list_only_own_orders(self):
        self.client.post("/api/orders/checkout/", self.shipping_data, format="json")
        Order.objects.filter(user=self.user).update(status="delivered")

        other_cart = Cart.objects.create(user=self.other_user)
        CartItem.objects.create(cart=other_cart, variant=self.variant, quantity=1)
        other_client = APIClient()
        other_client.force_authenticate(user=self.other_user)
        other_client.post("/api/orders/checkout/", self.shipping_data, format="json")

        response = self.client.get("/api/orders/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data["results"]), 1)

        other_response = other_client.get("/api/orders/")
        self.assertEqual(other_response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(other_response.data["results"]), 1)

    def test_order_detail_only_own_order(self):
        self.client.post("/api/orders/checkout/", self.shipping_data, format="json")
        order = Order.objects.get(user=self.user)

        other_client = APIClient()
        other_client.force_authenticate(user=self.other_user)
        response = other_client.get(f"/api/orders/{order.id}/")
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

        response = self.client.get(f"/api/orders/{order.id}/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["id"], order.id)

    def test_checkout_totals_calculated_server_side(self):
        malicious_data = self.shipping_data.copy()
        malicious_data["subtotal"] = "0.01"
        malicious_data["total"] = "0.01"

        response = self.client.post("/api/orders/checkout/", malicious_data, format="json")
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        order = Order.objects.get(user=self.user)
        self.assertEqual(order.subtotal, Decimal("150.00"))
        self.assertEqual(order.total, Decimal("150.00"))

    def test_order_item_snapshot_fields(self):
        response = self.client.post("/api/orders/checkout/", self.shipping_data, format="json")
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        order = Order.objects.get(user=self.user)
        item = order.items.get(variant=self.variant)
        self.assertEqual(item.product_name, "Test T-Shirt")
        self.assertEqual(item.size, "M")
        self.assertEqual(item.color, "Red")
        self.assertEqual(item.sku, "TEST-M-RED")
        self.assertEqual(item.unit_price, Decimal("50.00"))
        self.assertEqual(item.line_total, Decimal("100.00"))


@override_settings(PAYSTACK_SECRET_KEY="")
class OrderRaceConditionTestCase(TestCase):
    def setUp(self):
        self.client1 = APIClient()
        self.client2 = APIClient()
        self.user1 = User.objects.create_user(email="buyer1@test.com", password="pass1234")
        self.user2 = User.objects.create_user(email="buyer2@test.com", password="pass1234")
        self.client1.force_authenticate(user=self.user1)
        self.client2.force_authenticate(user=self.user2)
        cache.clear()

        self.category = Category.objects.create(name="T-Shirts", slug="t-shirts")
        self.product = Product.objects.create(
            category=self.category,
            name="Limited T-Shirt",
            slug="limited-t-shirt",
            price=Decimal("100.00"),
            is_active=True,
        )
        self.variant = ProductVariant.objects.create(
            product=self.product,
            size="M",
            color="Red",
            sku="LIMITED-M-RED",
            stock_quantity=1,
        )

        self.cart1 = Cart.objects.create(user=self.user1)
        CartItem.objects.create(cart=self.cart1, variant=self.variant, quantity=1)

        self.cart2 = Cart.objects.create(user=self.user2)
        CartItem.objects.create(cart=self.cart2, variant=self.variant, quantity=1)

        self.shipping_data = {
            "shipping_name": "John Doe",
            "shipping_email": "john@test.com",
            "shipping_phone": "+1234567890",
            "shipping_address": "123 Main St",
            "shipping_city": "Lagos",
            "shipping_state": "Lagos",
            "shipping_postal_code": "100001",
            "shipping_country": "Nigeria",
        }

    def test_sequential_checkout_only_first_succeeds(self):
        response1 = self.client1.post("/api/orders/checkout/", self.shipping_data, format="json")
        self.assertEqual(response1.status_code, status.HTTP_201_CREATED)

        response2 = self.client2.post("/api/orders/checkout/", self.shipping_data, format="json")
        self.assertEqual(response2.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("Only 0 in stock", response2.data["detail"])

        self.variant.refresh_from_db()
        self.assertEqual(self.variant.stock_quantity, 0)

        orders = Order.objects.all()
        self.assertEqual(orders.count(), 1)


class OrderConfirmationEmailTestCase(OrderCheckoutTestCase):
    """Tests for the checkout-triggered order confirmation email."""

    def test_checkout_sends_one_confirmation_email_to_buyer(self):
        with self.captureOnCommitCallbacks(execute=True):
            response = self.client.post("/api/orders/checkout/", self.shipping_data, format="json")
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        order = Order.objects.get(user=self.user)
        self.assertEqual(len(mail.outbox), 1)
        email = mail.outbox[0]

        # Goes to the buyer (the shipping email on the order, not anyone else).
        self.assertEqual(email.to, [order.shipping_email])
        self.assertEqual(email.from_email, settings.DEFAULT_FROM_EMAIL)

        # Subject and body both reference the order.
        self.assertIn(f"#{order.id}", email.subject)
        self.assertIn("Thank you for your order", email.subject)
        self.assertIn(f"Order number: #{order.id}", email.body)

        # Correct total in Naira format and item snapshots.
        self.assertIn("\u20a6150.00", email.body)
        self.assertIn("Test T-Shirt", email.body)
        self.assertIn("(M / Red)", email.body)
        self.assertIn("Subtotal: \u20a6150.00", email.body)
        self.assertIn(f"{settings.FRONTEND_URL}/orders/{order.id}", email.body)
        self.assertIn(settings.SUPPORT_EMAIL, email.body)

        # Multipart: plain text + HTML alternative, and no secrets ever sent.
        self.assertEqual(len(email.alternatives), 1)
        self.assertEqual(email.alternatives[0][1], "text/html")
        html = email.alternatives[0][0]
        self.assertIn("Thank you for your order", html)
        self.assertIn(f"#{order.id}", html)
        for forbidden in ("password", "bearer", "refresh"):
            self.assertNotIn(forbidden, html.lower())

    def test_failed_checkouts_send_no_email(self):
        CartItem.objects.all().delete()
        with self.captureOnCommitCallbacks(execute=True):
            response = self.client.post("/api/orders/checkout/", self.shipping_data, format="json")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(len(mail.outbox), 0)

    def test_insufficient_stock_checkout_sends_no_email(self):
        self.variant.stock_quantity = 1
        self.variant.save()
        with self.captureOnCommitCallbacks(execute=True):
            response = self.client.post("/api/orders/checkout/", self.shipping_data, format="json")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(len(mail.outbox), 0)

    def test_sending_error_does_not_break_checkout(self):
        with patch(
            "orders.emails._deliver_order_confirmation", side_effect=Exception("SMTP server down")
        ):
            with self.captureOnCommitCallbacks(execute=True):
                response = self.client.post("/api/orders/checkout/", self.shipping_data, format="json")
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        order = Order.objects.get(user=self.user)
        self.assertEqual(order.total, Decimal("150.00"))
        self.assertEqual(order.items.count(), 2)
        self.assertEqual(len(mail.outbox), 0)
REFERENCES = {"count": 0}


def _mock_initialize(order, amount_kobo):
    REFERENCES["count"] += 1
    return (f"KT-TEST-{REFERENCES['count']}", f"ACCESS-{REFERENCES['count']}")


PAYSTACK_TEST_SETTINGS = override_settings(PAYSTACK_SECRET_KEY="sk_test_only_for_tests_not_real")


def _mock_verification(reference="KT-TEST-1", amount_kobo=15000, status_value="success", currency="NGN"):
    return {
        "status": status_value,
        "amount": amount_kobo,
        "currency": currency,
        "reference": reference,
    }


@PAYSTACK_TEST_SETTINGS
class PaystackCheckoutTestCase(CheckoutSetUpMixin, TestCase):
    """Paystack-enabled checkout with mocked HTTP calls."""

    _init_mock = staticmethod(_mock_initialize)

    def test_checkout_returns_access_code_and_keeps_order_pending(self):
        with patch("orders.views.initialize_transaction", side_effect=_mock_initialize) as init_mock:
            response = self.client.post("/api/orders/checkout/", self.shipping_data, format="json")
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        order = Order.objects.get(user=self.user)
        # The kobo amount comes from the server-side total (150.00 -> 15000).
        init_mock.assert_called_once()
        called_order, called_amount = init_mock.call_args.args
        self.assertEqual(called_order.id, order.id)
        self.assertEqual(called_amount, 15000)

        self.assertEqual(order.payment_status, Order.PaymentStatus.PENDING)
        self.assertEqual(order.payment_reference, response.data["paystack"]["reference"])
        self.assertIsNone(order.paid_at)
        self.assertEqual(response.data["paystack"]["reference"], order.payment_reference)
        self.assertEqual(len(mail.outbox), 0)  # no email until payment

    def test_verify_payment_marks_paid_and_sends_email_once(self):
        with patch("orders.views.initialize_transaction", side_effect=_mock_initialize):
            response = self.client.post("/api/orders/checkout/", self.shipping_data, format="json")
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        order = Order.objects.get(user=self.user)

        with patch("orders.views.verify_transaction", return_value=_mock_verification(reference=order.payment_reference)):
            with self.captureOnCommitCallbacks(execute=True):
                verify_response = self.client.post(f"/api/orders/{order.id}/verify-payment/", format="json")
        self.assertEqual(verify_response.status_code, status.HTTP_200_OK)
        self.assertEqual(verify_response.data["verification"]["status"], "success")

        order.refresh_from_db()
        self.assertEqual(order.payment_status, Order.PaymentStatus.PAID)
        self.assertIsNotNone(order.paid_at)

        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, [order.shipping_email])
        self.assertIn(f"#{order.id}", mail.outbox[0].body)

        # Idempotent: a second verify must not double-process or re-send.
        with patch("orders.views.verify_transaction", return_value=_mock_verification(reference=order.payment_reference)):
            with self.captureOnCommitCallbacks(execute=True):
                verify_response = self.client.post(f"/api/orders/{order.id}/verify-payment/", format="json")
        self.assertEqual(verify_response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(mail.outbox), 1)
        order.refresh_from_db()
        self.assertEqual(order.payment_status, Order.PaymentStatus.PAID)

    def test_verify_payment_rejects_amount_mismatch(self):
        with patch("orders.views.initialize_transaction", side_effect=_mock_initialize):
            self.client.post("/api/orders/checkout/", self.shipping_data, format="json")
        order = Order.objects.get(user=self.user)

        with patch("orders.views.verify_transaction", return_value=_mock_verification(reference=order.payment_reference, amount_kobo=9999)):
            with self.captureOnCommitCallbacks(execute=True):
                response = self.client.post(f"/api/orders/{order.id}/verify-payment/", format="json")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["verification"]["status"], "rejected")

        order.refresh_from_db()
        self.assertEqual(order.payment_status, Order.PaymentStatus.PENDING)
        self.assertEqual(len(mail.outbox), 0)

    def test_verify_payment_rejects_non_success_status(self):
        with patch("orders.views.initialize_transaction", side_effect=_mock_initialize):
            self.client.post("/api/orders/checkout/", self.shipping_data, format="json")
        order = Order.objects.get(user=self.user)

        with patch("orders.views.verify_transaction", return_value=_mock_verification(reference=order.payment_reference, status_value="abandoned")):
            with self.captureOnCommitCallbacks(execute=True):
                response = self.client.post(f"/api/orders/{order.id}/verify-payment/", format="json")
        self.assertEqual(response.data["verification"]["status"], "rejected")
        order.refresh_from_db()
        self.assertEqual(order.payment_status, Order.PaymentStatus.PENDING)
        self.assertEqual(len(mail.outbox), 0)

    def test_verify_payment_wrong_user_rejected(self):
        with patch("orders.views.initialize_transaction", side_effect=_mock_initialize):
            self.client.post("/api/orders/checkout/", self.shipping_data, format="json")
        order = Order.objects.get(user=self.user)

        other_client = APIClient()
        other_client.force_authenticate(user=self.other_user)
        response = other_client.post(f"/api/orders/{order.id}/verify-payment/", format="json")
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)
        order.refresh_from_db()
        self.assertEqual(order.payment_status, Order.PaymentStatus.PENDING)

    def test_verify_payment_requires_auth(self):
        with patch("orders.views.initialize_transaction", side_effect=_mock_initialize):
            self.client.post("/api/orders/checkout/", self.shipping_data, format="json")
        order = Order.objects.get(user=self.user)

        anonymous = APIClient()
        response = anonymous.post(f"/api/orders/{order.id}/verify-payment/", format="json")
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_initialize_payment_retry_gives_new_access_code(self):
        with patch("orders.views.initialize_transaction", side_effect=_mock_initialize):
            self.client.post("/api/orders/checkout/", self.shipping_data, format="json")
        order = Order.objects.get(user=self.user)

        with patch("orders.views.initialize_transaction", side_effect=_mock_initialize) as retry_mock:
            response = self.client.post(f"/api/orders/{order.id}/initialize-payment/", format="json")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertNotEqual(response.data["paystack"]["reference"], order.payment_reference)
        self.assertNotEqual(response.data["paystack"]["access_code"], "ACCESS")
        retry_mock.assert_called_once()
        order.refresh_from_db()
        self.assertEqual(order.payment_reference, response.data["paystack"]["reference"])
        self.assertEqual(order.payment_status, Order.PaymentStatus.PENDING)

    def test_initialize_payment_rejects_paid_orders(self):
        order = Order.objects.create(
            user=self.user, payment_status=Order.PaymentStatus.PAID,
            shipping_name="John Doe", shipping_email="john@test.com",
            shipping_address="123 Main St", shipping_city="Lagos",
            shipping_state="Lagos", shipping_postal_code="100001", shipping_country="Nigeria",
            subtotal=Decimal("150.00"), shipping_cost=Decimal("0.00"), total=Decimal("150.00"),
        )
        response = self.client.post(f"/api/orders/{order.id}/initialize-payment/", format="json")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)


@PAYSTACK_TEST_SETTINGS
class PaystackWebhookTestCase(CheckoutSetUpMixin, TestCase):
    """Webhook calls with HMAC-SHA512 signature verification, HTTP mocked."""

    WEBHOOK_URL = "/api/payments/paystack/webhook/"
    SECRET = "sk_test_only_for_tests_not_real"
    REFERENCE = "KT-WEBHOOK-1"

    def _create_pending_order(self):
        order = Order.objects.create(
            user=self.user, payment_status=Order.PaymentStatus.PENDING,
            payment_reference=self.REFERENCE,
            shipping_name="John Doe", shipping_email="john@test.com",
            shipping_address="123 Main St", shipping_city="Lagos",
            shipping_state="Lagos", shipping_postal_code="100001", shipping_country="Nigeria",
            subtotal=Decimal("150.00"), shipping_cost=Decimal("0.00"), total=Decimal("150.00"),
        )
        OrderItem.objects.create(
            order=order, variant=self.variant, product_name="Test T-Shirt",
            size="M", color="Red", sku=self.variant.sku, quantity=1,
            unit_price=Decimal("50.00"), line_total=Decimal("50.00"),
        )
        return order

    def _post_webhook(self, payload, signature=None, raw=None):
        body = raw if raw is not None else json.dumps(payload).encode("utf-8")
        if signature is None:
            signature = hmac.new(
                self.SECRET.encode("utf-8"), body, hashlib.sha512
            ).hexdigest()
        return self.client.post(
            self.WEBHOOK_URL,
            data=body,
            content_type="application/json",
            # DRF test client passthrough header
            headers={"x-paystack-signature": signature},
            format=None,
        )

    def _success_payload(self, **overrides):
        data = {
            "status": "success",
            "amount": 15000,
            "currency": "NGN",
            "reference": self.REFERENCE,
        }
        data.update(overrides)
        return {"event": "charge.success", "data": data}

    def test_webhook_rejects_bad_signature(self):
        order = self._create_pending_order()
        response = self._post_webhook(self._success_payload(), signature="badsignature")
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
        order.refresh_from_db()
        self.assertEqual(order.payment_status, Order.PaymentStatus.PENDING)
        self.assertEqual(len(mail.outbox), 0)

    def test_webhook_rejects_missing_signature(self):
        order = self._create_pending_order()
        body = json.dumps(self._success_payload()).encode("utf-8")
        response = self.client.post(self.WEBHOOK_URL, data=body, content_type="application/json")
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
        order.refresh_from_db()
        self.assertEqual(order.payment_status, Order.PaymentStatus.PENDING)

    def test_webhook_charge_success_marks_paid_and_sends_email(self):
        order = self._create_pending_order()
        with self.captureOnCommitCallbacks(execute=True):
            response = self._post_webhook(self._success_payload())
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        order.refresh_from_db()
        self.assertEqual(order.payment_status, Order.PaymentStatus.PAID)
        self.assertIsNotNone(order.paid_at)
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, [order.shipping_email])

    def test_webhook_rejects_amount_mismatch(self):
        order = self._create_pending_order()
        with self.captureOnCommitCallbacks(execute=True):
            response = self._post_webhook(self._success_payload(amount=999999))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        order.refresh_from_db()
        self.assertEqual(order.payment_status, Order.PaymentStatus.PENDING)
        self.assertEqual(len(mail.outbox), 0)

    def test_webhook_rejects_non_ngn_currency(self):
        order = self._create_pending_order()
        with self.captureOnCommitCallbacks(execute=True):
            response = self._post_webhook(self._success_payload(currency="USD"))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        order.refresh_from_db()
        self.assertEqual(order.payment_status, Order.PaymentStatus.PENDING)
        self.assertEqual(len(mail.outbox), 0)

    def test_webhook_unknown_reference_is_ignored(self):
        response = self._post_webhook(self._success_payload(reference="KT-NOTALLOTTED"))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(mail.outbox), 0)

    def test_webhook_other_events_do_not_mark_paid(self):
        order = self._create_pending_order()
        payload = {"event": "transfer.success", "data": {"reference": self.REFERENCE}}
        response = self._post_webhook(payload)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        order.refresh_from_db()
        self.assertEqual(order.payment_status, Order.PaymentStatus.PENDING)
        self.assertEqual(len(mail.outbox), 0)

    def test_webhook_duplicate_delivery_is_idempotent(self):
        order = self._create_pending_order()
        with self.captureOnCommitCallbacks(execute=True):
            self._post_webhook(self._success_payload())
        with self.captureOnCommitCallbacks(execute=True):
            self._post_webhook(self._success_payload())
        order.refresh_from_db()
        self.assertEqual(order.payment_status, Order.PaymentStatus.PAID)
        self.assertEqual(len(mail.outbox), 1)

    def test_webhook_without_secret_key_is_rejected(self):
        order = self._create_pending_order()
        with override_settings(PAYSTACK_SECRET_KEY=""):
            body = json.dumps(self._success_payload()).encode("utf-8")
            response = self.client.post(
                self.WEBHOOK_URL, data=body, content_type="application/json",
            )
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
        order.refresh_from_db()
        self.assertEqual(order.payment_status, Order.PaymentStatus.PENDING)


@PAYSTACK_TEST_SETTINGS
class CancelStaleOrdersTestCase(CheckoutSetUpMixin, TestCase):
    """The cancel_stale_orders command frees reserved stock safely."""

    def test_cancels_old_pending_order_and_restores_stock(self):
        with patch("orders.views.initialize_transaction", side_effect=_mock_initialize):
            response = self.client.post("/api/orders/checkout/", self.shipping_data, format="json")
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        order = Order.objects.get(user=self.user)
        # Backdate the order past the 30-minute threshold.
        Order.objects.filter(pk=order.pk).update(created_at=timezone.now() - timedelta(minutes=45))

        stdout = self._call_cancel()
        order.refresh_from_db()
        self.variant.refresh_from_db()
        self.assertEqual(order.status, Order.Status.CANCELLED)
        self.assertEqual(order.payment_status, Order.PaymentStatus.FAILED)
        self.assertEqual(self.variant.stock_quantity, 10)
        self.assertIn("Cancelled 1", stdout)

    def test_recent_pending_order_is_not_canceled(self):
        with patch("orders.views.initialize_transaction", side_effect=_mock_initialize):
            response = self.client.post("/api/orders/checkout/", self.shipping_data, format="json")
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        order = Order.objects.get(user=self.user)
        Order.objects.filter(pk=order.pk).update(created_at=timezone.now() - timedelta(minutes=5))

        self._call_cancel()
        order.refresh_from_db()
        self.variant.refresh_from_db()
        self.assertEqual(order.status, Order.Status.PENDING)
        self.assertEqual(order.payment_status, Order.PaymentStatus.PENDING)
        self.assertEqual(self.variant.stock_quantity, 8)

    def test_paid_order_is_never_canceled(self):
        with patch("orders.views.initialize_transaction", side_effect=_mock_initialize):
            self.client.post("/api/orders/checkout/", self.shipping_data, format="json")
        order = Order.objects.get(user=self.user)
        with patch("orders.views.verify_transaction", return_value=_mock_verification(reference=order.payment_reference)):
            with self.captureOnCommitCallbacks(execute=True):
                self.client.post(f"/api/orders/{order.id}/verify-payment/", format="json")
        order.refresh_from_db()
        self.assertEqual(order.payment_status, Order.PaymentStatus.PAID)
        Order.objects.filter(pk=order.pk).update(created_at=timezone.now() - timedelta(minutes=45))

        self._call_cancel()
        order.refresh_from_db()
        self.variant.refresh_from_db()
        self.assertEqual(order.payment_status, Order.PaymentStatus.PAID)
        self.assertEqual(order.status, Order.Status.PENDING)
        self.assertEqual(self.variant.stock_quantity, 8)

    def _call_cancel(self):
        import io as _io
        from contextlib import redirect_stdout as _redirect

        buffer = _io.StringIO()
        with _redirect(buffer):
            call_command("cancel_stale_orders")
        return buffer.getvalue()


@override_settings(PAYSTACK_SECRET_KEY="sk_test_only_for_tests_not_real")
class PaystackClientRequestTestCase(TestCase):
    """Validates the URLs, headers and payloads sent to the Paystack API."""

    def _make_order(self):
        user = User.objects.create_user(email="buyer@test.com", password="pass1234")
        return Order.objects.create(
            user=user, payment_status=Order.PaymentStatus.PENDING,
            payment_reference="KT-HTTP-1",
            shipping_name="John Doe", shipping_email="john@test.com",
            shipping_address="123 Main St", shipping_city="Lagos",
            shipping_state="Lagos", shipping_postal_code="100001",
            subtotal=Decimal("150.00"), shipping_cost=Decimal("0.00"), total=Decimal("150.00"),
        )

    def test_initialize_transaction_sends_expected_request(self):
        from orders import paystack

        order = self._make_order()

        def fake_urlopen(request, timeout=None):
            payload = json.loads(request.data.decode("utf-8"))
            self.assertEqual(payload["email"], "john@test.com")
            self.assertEqual(payload["amount"], 15000)
            self.assertEqual(payload["currency"], "NGN")
            self.assertTrue(payload["reference"].startswith("KT-"))
            return io.BytesIO(
                json.dumps({"status": True, "data": {"access_code": "ACC123", "reference": payload["reference"]}}).encode("utf-8")
            )

        with patch("urllib.request.urlopen", side_effect=fake_urlopen) as mocked:
            reference, access_code = paystack.initialize_transaction(order, Decimal("15000"))

        self.assertEqual(access_code, "ACC123")

        request = mocked.call_args.args[0]
        self.assertEqual(request.full_url, "https://api.paystack.co/transaction/initialize")
        self.assertEqual(request.headers["Authorization"], "Bearer sk_test_only_for_tests_not_real")
        self.assertEqual(request.get_method(), "POST")
        payload = json.loads(request.data.decode("utf-8"))
        self.assertEqual(payload["reference"], reference)

    def test_verify_transaction_requests_correct_url(self):
        from orders import paystack

        api_response = io.BytesIO(
            json.dumps({"status": True, "data": {"status": "success", "amount": 15000, "currency": "NGN"}}).encode("utf-8")
        )
        with patch("urllib.request.urlopen", return_value=api_response) as mocked:
            data = paystack.verify_transaction("KT-HTTP-REF")

        self.assertEqual(data["status"], "success")
        self.assertEqual(data["amount"], 15000)
        request = mocked.call_args.args[0]
        self.assertEqual(request.full_url, "https://api.paystack.co/transaction/verify/KT-HTTP-REF")
        self.assertEqual(request.get_method(), "GET")
        self.assertEqual(request.headers["Authorization"], "Bearer sk_test_only_for_tests_not_real")

    def test_failed_paystack_response_raises(self):
        from orders import paystack
        from orders.paystack import PaystackError

        api_response = io.BytesIO(
            json.dumps({"status": False, "message": "Bad request"}).encode("utf-8")
        )
        with patch("urllib.request.urlopen", return_value=api_response):
            with self.assertRaises(PaystackError):
                paystack.verify_transaction("KT-HTTP-REF")

    def test_webhook_signature_verification(self):
        from orders import paystack

        raw = json.dumps({"event": "charge.success", "data": {}}).encode("utf-8")
        wrong_sig = hmac.new(b"other-secret", raw, hashlib.sha512).hexdigest()
        self.assertFalse(paystack.verify_webhook_signature(raw, wrong_sig))

        good_sig = hmac.new(b"sk_test_only_for_tests_not_real", raw, hashlib.sha512).hexdigest()
        self.assertTrue(paystack.verify_webhook_signature(raw, good_sig))
        self.assertFalse(paystack.verify_webhook_signature(raw, ""))

    def test_request_carries_user_agent_and_accept_headers(self):
        from orders import paystack

        api_response = io.BytesIO(
            json.dumps({"status": True, "data": {"status": "success", "amount": 15000, "currency": "NGN"}}).encode("utf-8")
        )
        with patch("urllib.request.urlopen", return_value=api_response) as mocked:
            paystack.verify_transaction("KT-HEADER-TEST")

        request = mocked.call_args.args[0]
        self.assertEqual(request.headers["User-agent"], "KoraThread/1.0 (Django)")
        self.assertEqual(request.headers["Accept"], "application/json")
        self.assertTrue(request.headers["Authorization"].startswith("Bearer "))
        # GET requests carry no body, so no Content-Type header.
        self.assertNotIn("Content-type", request.headers)

    def test_http_error_403_message_in_error_and_logs_without_secret(self):
        from orders import paystack
        from orders.paystack import PaystackError

        order = self._make_order()
        secret = "sk_test_only_for_tests_not_real"
        body = json.dumps({"status": False, "message": "Invalid key"}).encode("utf-8")
        http_error = urllib.error.HTTPError(
            "https://api.paystack.co/transaction/initialize", 403, "Forbidden", {}, io.BytesIO(body)
        )
        with patch("urllib.request.urlopen", side_effect=http_error):
            with self.assertLogs("orders.paystack", level="ERROR") as logs:
                with self.assertRaises(PaystackError) as ctx:
                    paystack.initialize_transaction(order, Decimal("15000"))

        self.assertIn("Invalid key", str(ctx.exception))
        self.assertIn("403", str(ctx.exception))

        joined_logs = "\n".join(logs.output)
        self.assertIn("Invalid key", joined_logs)
        self.assertIn("403", joined_logs)
        # The secret key and request headers must never appear in log output.
        self.assertNotIn(secret, joined_logs)
        self.assertNotIn("Authorization", joined_logs)
        self.assertNotIn("Bearer", joined_logs)

    def test_http_error_with_unparseable_body_uses_generic_message(self):
        from orders import paystack
        from orders.paystack import PaystackError

        order = self._make_order()
        body = b"<html>Gateway error</html>"
        http_error = urllib.error.HTTPError(
            "https://api.paystack.co/transaction/initialize", 502, "Bad Gateway", {}, io.BytesIO(body)
        )
        with patch("urllib.request.urlopen", side_effect=http_error):
            with self.assertLogs("orders.paystack", level="ERROR") as logs:
                with self.assertRaises(PaystackError) as ctx:
                    paystack.initialize_transaction(order, Decimal("15000"))

        joined_logs = "\n".join(logs.output)
        self.assertNotIn("Gateway error", joined_logs)
        self.assertNotIn("<html>", joined_logs)
        self.assertNotIn("sk_test_only_for_tests_not_real", logs.output[0])
        self.assertIn("502", str(ctx.exception))


class CheckoutThrottleTestCase(CheckoutSetUpMixin, TestCase):
    """Checkout is rate limited per user (20/hour default); throttled requests
    return a readable 429 detail message."""

    def test_checkout_throttled_after_20_per_hour_per_user(self):
        bad_payload = {"shipping_name": "x"}
        for _ in range(20):
            response = self.client.post("/api/orders/checkout/", bad_payload, format="json")
            self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        response = self.client.post("/api/orders/checkout/", bad_payload, format="json")
        self.assertEqual(response.status_code, status.HTTP_429_TOO_MANY_REQUESTS)
        self.assertIn("throttled", str(response.data["detail"]).lower())

    def test_checkout_throttle_does_not_affect_browsing(self):
        response = self.client.get("/api/products/", format="json")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
