"""Tests for the owner-dashboard staff endpoints (/api/staff/orders/...),
the per-status customer emails and the promote_staff management command."""

from decimal import Decimal
import io
from contextlib import redirect_stdout
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core import mail
from django.core.management import CommandError, call_command
from django.test import TestCase, override_settings
from rest_framework import status
from rest_framework.test import APIClient

from catalog.models import Category, Product, ProductVariant
from orders.models import Order, OrderItem, OrderStatusEvent

User = get_user_model()


def _shipping_data(**overrides):
    data = {
        "shipping_name": "John Doe",
        "shipping_email": "john@test.com",
        "shipping_phone": "+1234567890",
        "shipping_address": "123 Main St",
        "shipping_city": "Lagos",
        "shipping_state": "Lagos",
        "shipping_postal_code": "100001",
        "shipping_country": "Nigeria",
    }
    data.update(overrides)
    return data


class StaffOrderSetupMixin:
    """A staff user and a customer with one order reflecting a completed
    checkout: variant stock 10->8 and 5->4 (the order reserved 2 + 1)."""

    @classmethod
    def setUpTestData(cls):
        cls.staff = User.objects.create_user(
            email="owner@staff.com", password="pass1234", is_staff=True
        )
        cls.customer = User.objects.create_user(email="buyer@test.com", password="pass1234")

        category = Category.objects.create(name="T-Shirts", slug="staff-t-shirts")
        cls.product = Product.objects.create(
            category=category,
            name="Staff T-Shirt",
            slug="staff-t-shirt",
            price=Decimal("50.00"),
            is_active=True,
        )
        cls.variant = ProductVariant.objects.create(
            product=cls.product, size="M", color="Red", sku="STAFF-M-RED",
            stock_quantity=8,
        )
        cls.variant2 = ProductVariant.objects.create(
            product=cls.product, size="L", color="Blue", sku="STAFF-L-BLUE",
            stock_quantity=4,
        )

    def setUp(self):
        self.client = APIClient()

    def _login_staff(self):
        self.client.force_authenticate(user=self.staff)

    def _login_customer(self):
        self.client.force_authenticate(user=self.customer)

    def _make_order(
        self,
        user=None,
        order_status=Order.Status.PENDING,
        payment_status=Order.PaymentStatus.PENDING,
        paid_at=None,
        **shipping_overrides,
    ):
        user = user if user is not None else self.customer
        order = Order.objects.create(
            user=user,
            status=order_status,
            payment_status=payment_status,
            paid_at=paid_at,
            subtotal=Decimal("150.00"),
            shipping_cost=Decimal("0.00"),
            total=Decimal("150.00"),
            **_shipping_data(**shipping_overrides),
        )
        OrderItem.objects.create(
            order=order, variant=self.variant, product_name="Staff T-Shirt",
            size="M", color="Red", sku=self.variant.sku, quantity=2,
            unit_price=Decimal("50.00"), line_total=Decimal("100.00"),
        )
        OrderItem.objects.create(
            order=order, variant=self.variant2, product_name="Staff T-Shirt",
            size="L", color="Blue", sku=self.variant2.sku, quantity=1,
            unit_price=Decimal("50.00"), line_total=Decimal("50.00"),
        )
        return order

    # Checkout already decremented stock: variant 10->8, variant2 5->4.
    def assertStockRestored(self):
        self.variant.refresh_from_db()
        self.variant2.refresh_from_db()
        self.assertEqual(self.variant.stock_quantity, 10)
        self.assertEqual(self.variant2.stock_quantity, 5)


@override_settings(PAYSTACK_SECRET_KEY="")
class StaffAccessControlTestCase(StaffOrderSetupMixin, TestCase):
    """Only staff accounts may use /api/staff/orders/; everyone is 401/403."""

    def test_anonymous_list_is_401(self):
        response = self.client.get("/api/staff/orders/")
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_anonymous_status_change_is_401(self):
        order = self._make_order()
        response = self.client.post(
            f"/api/staff/orders/{order.id}/status/", {"status": "confirmed"}, format="json"
        )
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_anonymous_cancel_is_401(self):
        order = self._make_order()
        response = self.client.post(f"/api/staff/orders/{order.id}/cancel/", {}, format="json")
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_normal_user_list_is_403(self):
        self._login_customer()
        response = self.client.get("/api/staff/orders/")
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_normal_user_detail_is_403(self):
        self._login_customer()
        order = self._make_order()
        response = self.client.get(f"/api/staff/orders/{order.id}/")
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_normal_user_status_change_is_403(self):
        self._login_customer()
        order = self._make_order()
        response = self.client.post(
            f"/api/staff/orders/{order.id}/status/", {"status": "delivered"}, format="json"
        )
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        order.refresh_from_db()
        self.assertEqual(order.status, Order.Status.PENDING)

    def test_normal_user_cancel_is_403(self):
        self._login_customer()
        order = self._make_order()
        response = self.client.post(f"/api/staff/orders/{order.id}/cancel/", {}, format="json")
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        order.refresh_from_db()
        self.assertEqual(order.status, Order.Status.PENDING)

    def test_staff_list_is_200_and_sees_all_users(self):
        self._make_order()
        self._make_order(user=self.staff)
        self._login_staff()
        response = self.client.get("/api/staff/orders/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["count"], 2)

    def test_staff_detail_of_any_users_order_is_200(self):
        order = self._make_order()
        self._login_staff()
        response = self.client.get(f"/api/staff/orders/{order.id}/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["id"], order.id)
        self.assertEqual(len(response.data["items"]), 2)
        self.assertIn("timeline", response.data)
        self.assertIn("payment_status", response.data)


@override_settings(PAYSTACK_SECRET_KEY="")
class StaffOrderListFilterTestCase(StaffOrderSetupMixin, TestCase):
    LIST_URL = "/api/staff/orders/"

    def setUp(self):
        super().setUp()
        self._login_staff()
        self.order_pending = self._make_order()
        self.order_shipped = self._make_order(
            order_status=Order.Status.SHIPPED,
            payment_status=Order.PaymentStatus.PAID,
            shipping_email="ola@customers.com",
            shipping_name="Ola Success",
        )
        self.order_cancelled = self._make_order(order_status=Order.Status.CANCELLED)

    def test_filter_by_status(self):
        response = self.client.get(self.LIST_URL, {"status": "shipped"})
        ids = [row["id"] for row in response.data["results"]]
        self.assertEqual(ids, [self.order_shipped.id])

    def test_filter_by_payment_status(self):
        response = self.client.get(self.LIST_URL, {"payment_status": "paid"})
        ids = [row["id"] for row in response.data["results"]]
        self.assertEqual(ids, [self.order_shipped.id])

    def test_search_finds_customer_email_and_name(self):
        response = self.client.get(self.LIST_URL, {"search": "ola@"})
        self.assertEqual(
            [row["id"] for row in response.data["results"]], [self.order_shipped.id]
        )
        response = self.client.get(self.LIST_URL, {"search": "Success"})
        self.assertEqual(
            [row["id"] for row in response.data["results"]], [self.order_shipped.id]
        )

    def test_search_finds_order_by_id_and_user_email(self):
        response = self.client.get(self.LIST_URL, {"search": str(self.order_pending.id)})
        self.assertEqual(response.data["count"], 1)
        response = self.client.get(self.LIST_URL, {"search": "buyer@test.com"})
        self.assertEqual(response.data["count"], 2)

    def test_invalid_status_filter_is_400(self):
        response = self.client.get(self.LIST_URL, {"status": "flying"})
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_invalid_payment_status_filter_is_400(self):
        response = self.client.get(self.LIST_URL, {"payment_status": "rich"})
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_invalid_date_format_is_400(self):
        response = self.client.get(self.LIST_URL, {"created_after": "22/10/2026"})
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_date_range_filters(self):
        today_response = self.client.get(
            self.LIST_URL,
            {"created_after": "2020-01-01", "created_before": "2099-01-01"},
        )
        self.assertEqual(today_response.data["count"], 3)

        past_only = self.client.get(
            self.LIST_URL,
            {"created_before": "2020-01-01"},
        )
        self.assertEqual(past_only.data["count"], 0)

    def test_list_includes_friendly_labels_and_item_count(self):
        response = self.client.get(self.LIST_URL, {"status": "shipped"})
        row = response.data["results"][0]
        self.assertEqual(row["status"], "shipped")
        self.assertEqual(row["status_label"], "Out for delivery")
        self.assertEqual(row["item_count"], 2)


@override_settings(PAYSTACK_SECRET_KEY="")
class StaffOrderStatusChangeTestCase(StaffOrderSetupMixin, TestCase):
    """Forward transitions, the event log, idempotence and rejection."""

    def setUp(self):
        super().setUp()
        self._login_staff()

    def _post_status(self, order, payload):
        return self.client.post(f"/api/staff/orders/{order.id}/status/", payload, format="json")

    def test_pending_to_confirmed_records_event_with_timestamp(self):
        order = self._make_order()
        response = self._post_status(order, {"status": "confirmed", "note": "packed"})
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        order.refresh_from_db()
        self.assertEqual(order.status, Order.Status.CONFIRMED)
        event = OrderStatusEvent.objects.get(order=order)
        self.assertEqual(event.previous_status, Order.Status.PENDING)
        self.assertEqual(event.new_status, Order.Status.CONFIRMED)
        self.assertEqual(event.actor, self.staff)
        self.assertEqual(event.note, "packed")
        self.assertIsNotNone(event.created_at)

    def test_full_happy_pipeline_pending_confirmed_shipped_delivered(self):
        order = self._make_order()
        for target in ["confirmed", "shipped", "delivered"]:
            response = self._post_status(order, {"status": target})
            self.assertEqual(response.status_code, status.HTTP_200_OK)
        order.refresh_from_db()
        self.assertEqual(order.status, Order.Status.DELIVERED)
        self.assertEqual(OrderStatusEvent.objects.filter(order=order).count(), 3)

    def test_detail_serializer_exposes_friendly_labels(self):
        order = self._make_order()
        self._post_status(order, {"status": "confirmed"})

        response = self.client.get(f"/api/staff/orders/{order.id}/")
        self.assertEqual(response.data["status"], "confirmed")
        self.assertEqual(response.data["status_label"], "Processing")
        event = response.data["timeline"][-1]
        self.assertEqual(event["status_label"], "Processing")

    def test_processing_transition_sends_no_customer_email(self):
        order = self._make_order()
        with self.captureOnCommitCallbacks(execute=True):
            response = self._post_status(order, {"status": "confirmed"})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(mail.outbox), 0)

    def test_shipped_transition_is_409_from_pending(self):
        order = self._make_order()
        response = self._post_status(order, {"status": "shipped"})
        self.assertEqual(response.status_code, status.HTTP_409_CONFLICT)
        self.assertIn("pending", response.data["detail"])
        order.refresh_from_db()
        self.assertEqual(order.status, Order.Status.PENDING)
        self.assertEqual(OrderStatusEvent.objects.filter(order=order).count(), 0)

    def test_cannot_skip_confirmed_to_delivered(self):
        order = self._make_order()
        self._post_status(order, {"status": "confirmed"})
        with self.captureOnCommitCallbacks(execute=True):
            response = self._post_status(order, {"status": "delivered"})
        self.assertEqual(response.status_code, status.HTTP_409_CONFLICT)

    def test_backwards_transition_is_rejected(self):
        order = self._make_order()
        self._post_status(order, {"status": "confirmed"})
        self._post_status(order, {"status": "shipped"})
        response = self._post_status(order, {"status": "confirmed"})
        self.assertEqual(response.status_code, status.HTTP_409_CONFLICT)
        order.refresh_from_db()
        self.assertEqual(order.status, Order.Status.SHIPPED)

    def test_cancelled_is_terminal(self):
        order = self._make_order()
        self._post_status(order, {"status": "cancelled"})
        response = self._post_status(order, {"status": "confirmed"})
        self.assertEqual(response.status_code, status.HTTP_409_CONFLICT)

    def test_delivered_is_terminal(self):
        order = self._make_order()
        self._post_status(order, {"status": "confirmed"})
        self._post_status(order, {"status": "shipped"})
        self._post_status(order, {"status": "delivered"})
        response = self._post_status(order, {"status": "shipped"})
        self.assertEqual(response.status_code, status.HTTP_409_CONFLICT)

    def test_repeating_same_status_is_idempotent_noop(self):
        order = self._make_order()
        self._post_status(order, {"status": "confirmed"})
        with self.captureOnCommitCallbacks(execute=True):
            response = self._post_status(order, {"status": "confirmed"})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("no change", response.data["detail"])
        order.refresh_from_db()
        self.assertEqual(order.status, Order.Status.CONFIRMED)
        self.assertEqual(OrderStatusEvent.objects.filter(order=order).count(), 1)
        self.assertEqual(len(mail.outbox), 0)  # no duplicate email either

    def test_invalid_status_value_is_400(self):
        order = self._make_order()
        response = self._post_status(order, {"status": "pending"})
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        response = self._post_status(order, {"status": "flying"})
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_nonexistent_order_is_404(self):
        response = self._post_status(Order(id=99999), {"status": "confirmed"})
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_status_change_failure_email_does_not_block(self):
        order = self._make_order()
        # The real send path (EmailMultiAlternatives) failing must be caught
        # and logged by the email module without blocking the status change.
        with patch(
            "orders.emails.EmailMultiAlternatives", side_effect=Exception("SMTP down")
        ):
            with self.captureOnCommitCallbacks(execute=True):
                response = self._post_status(order, {"status": "confirmed"})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        order.refresh_from_db()
        self.assertEqual(order.status, Order.Status.CONFIRMED)
        self.assertEqual(len(mail.outbox), 0)


@override_settings(PAYSTACK_SECRET_KEY="")
class StaffOrderStatusEmailTestCase(StaffOrderSetupMixin, TestCase):
    """One customer email per applicable status: shipped/delivered/cancelled."""

    def setUp(self):
        super().setUp()
        self._login_staff()

    def _advance(self, order, target):
        with self.captureOnCommitCallbacks(execute=True):
            response = self.client.post(
                f"/api/staff/orders/{order.id}/status/", {"status": target}, format="json"
            )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        return response

    def test_shipped_email(self):
        order = self._make_order()
        self._advance(order, "confirmed")
        self._advance(order, "shipped")

        self.assertEqual(len(mail.outbox), 1)
        email = mail.outbox[0]
        self.assertEqual(email.to, [order.shipping_email])
        self.assertIn("out for delivery", email.subject.lower())
        self.assertIn(f"#{order.id}", email.subject)
        self.assertIn("courier", email.body)
        self.assertIn("Staff T-Shirt", email.body)
        self.assertEqual(len(email.alternatives), 1)
        self.assertEqual(email.alternatives[0][1], "text/html")

    def test_delivered_email(self):
        order = self._make_order()
        self._advance(order, "confirmed")
        mail.outbox = []
        self._advance(order, "shipped")
        mail.outbox = []
        self._advance(order, "delivered")

        self.assertEqual(len(mail.outbox), 1)
        email = mail.outbox[0]
        self.assertIn("delivered", email.subject.lower())
        self.assertIn(f"#{order.id}", email.subject)
        html = email.alternatives[0][0]
        self.assertIn("delivered", html)

    def test_cancelled_email_mentions_refund_for_paid_orders(self):
        order = self._make_order(payment_status=Order.PaymentStatus.PAID)
        self._advance(order, "cancelled")

        self.assertEqual(len(mail.outbox), 1)
        email = mail.outbox[0]
        self.assertIn("cancelled", email.subject.lower())
        self.assertIn("refund", email.body.lower())
        self.assertIn(f"#{order.id}", email.subject)

    def test_email_sent_on_commit_not_before(self):
        order = self._make_order()
        # Without executing on-commit callbacks nothing is in the outbox yet.
        self.client.post(
            f"/api/staff/orders/{order.id}/status/", {"status": "confirmed"}, format="json"
        )
        self.assertEqual(len(mail.outbox), 0)


@override_settings(PAYSTACK_SECRET_KEY="")
class StaffOrderCancelTestCase(StaffOrderSetupMixin, TestCase):
    """Cancel semantics: exactly-once stock restore, paid-order refusal."""

    def setUp(self):
        super().setUp()
        self._login_staff()

    def _cancel(self, order, payload=None):
        return self.client.post(
            f"/api/staff/orders/{order.id}/cancel/", payload or {}, format="json"
        )

    def test_cancel_unpaid_order_restores_stock_once(self):
        order = self._make_order()
        with self.captureOnCommitCallbacks(execute=True):
            response = self._cancel(order)
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        order.refresh_from_db()
        self.assertEqual(order.status, Order.Status.CANCELLED)
        self.assertEqual(order.payment_status, Order.PaymentStatus.PENDING)  # never auto-changed
        self.assertStockRestored()

        event = OrderStatusEvent.objects.get(order=order)
        self.assertEqual(event.previous_status, Order.Status.PENDING)
        self.assertEqual(event.new_status, Order.Status.CANCELLED)
        self.assertEqual(event.actor, self.staff)
        self.assertIn("stock restored", event.note)

    def test_repeat_cancel_is_idempotent_and_never_double_restores(self):
        order = self._make_order()
        with self.captureOnCommitCallbacks(execute=True):
            first = self._cancel(order)
        self.assertStockRestored()

        with self.captureOnCommitCallbacks(execute=True):
            second = self._cancel(order)
        self.assertEqual(first.status_code, status.HTTP_200_OK)
        self.assertEqual(second.status_code, status.HTTP_200_OK)
        self.assertIn("already cancelled", second.data["detail"])
        self.assertStockRestored()  # still exactly once
        self.assertEqual(OrderStatusEvent.objects.filter(order=order).count(), 1)
        self.assertEqual(len(mail.outbox), 1)  # only one customer email

    def test_paid_cancel_refused_without_confirmation(self):
        order = self._make_order(
            order_status=Order.Status.CONFIRMED,
            payment_status=Order.PaymentStatus.PAID,
        )
        with self.captureOnCommitCallbacks(execute=True):
            response = self._cancel(order, {"confirm_refunded": False})
        self.assertEqual(response.status_code, status.HTTP_409_CONFLICT)
        self.assertIn("paid", response.data["detail"])
        self.assertIn("confirm_refunded", response.data["detail"])

        order.refresh_from_db()
        self.assertEqual(order.status, Order.Status.CONFIRMED)
        self.assertEqual(OrderStatusEvent.objects.filter(order=order).count(), 0)
        self.assertEqual(ProductVariant.objects.get(pk=self.variant.pk).stock_quantity, 8)

    def test_paid_cancel_with_confirm_refunds_and_restores_once(self):
        order = self._make_order(
            order_status=Order.Status.CONFIRMED,
            payment_status=Order.PaymentStatus.PAID,
        )
        with self.captureOnCommitCallbacks(execute=True):
            response = self._cancel(order, {"confirm_refunded": True})
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        order.refresh_from_db()
        self.assertEqual(order.status, Order.Status.CANCELLED)
        # Payment status is owned by the Paystack flow and never changed here.
        self.assertEqual(order.payment_status, Order.PaymentStatus.PAID)
        self.assertStockRestored()
        event = OrderStatusEvent.objects.get(order=order)
        self.assertIn("refund", event.note.lower())
        self.assertIn("stock restored", event.note.lower())

    def test_confirm_refunded_accepts_string_true(self):
        order = self._make_order(
            order_status=Order.Status.SHIPPED,
            payment_status=Order.PaymentStatus.PAID,
        )
        with self.captureOnCommitCallbacks(execute=True):
            response = self._cancel(order, {"confirm_refunded": "true"})
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_delivered_orders_cannot_be_cancelled(self):
        order = self._make_order(
            order_status=Order.Status.DELIVERED,
            payment_status=Order.PaymentStatus.PAID,
        )
        with self.captureOnCommitCallbacks(execute=True):
            response = self._cancel(order, {"confirm_refunded": True})
        self.assertEqual(response.status_code, status.HTTP_409_CONFLICT)
        order.refresh_from_db()
        self.assertEqual(order.status, Order.Status.DELIVERED)
        self.assertEqual(OrderStatusEvent.objects.filter(order=order).count(), 0)

    def test_nonexistent_order_cancel_is_404(self):
        response = self._cancel(Order(id=99999))
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)


class PromoteStaffCommandTestCase(StaffOrderSetupMixin, TestCase):
    """python manage.py promote_staff <email> [--revoke]"""

    def _run(self, *args):
        buffer = io.StringIO()
        try:
            with redirect_stdout(buffer):
                call_command("promote_staff", *args)
            return buffer.getvalue(), None
        except CommandError as exc:
            return buffer.getvalue(), exc

    def _signup_account(self, email="shopowner@example.com"):
        return User.objects.create_user(email=email, password="pass1234")

    def test_grants_staff_access_and_is_idempotent_and_case_insensitive(self):
        user = self._signup_account()
        out, err = self._run("SHOPOWNER@example.com")
        self.assertIsNone(err)
        user.refresh_from_db()
        self.assertTrue(user.is_staff)

        out, err = self._run("shopowner@example.com")
        self.assertIsNone(err)
        self.assertIn("already has staff access", out)
        user.refresh_from_db()
        self.assertTrue(user.is_staff)

    def test_revoke_removes_status_and_is_idempotent(self):
        user = self._signup_account()
        self._run(user.email)
        out, err = self._run("--revoke", user.email)
        self.assertIsNone(err)
        user.refresh_from_db()
        self.assertFalse(user.is_staff)

        out, err = self._run("--revoke", user.email)
        self.assertIsNone(err)
        self.assertIn("already has no staff access", out)

    def test_unknown_email_raises_command_error(self):
        out, err = self._run("nobody@example.com")
        self.assertIsNotNone(err)
        self.assertIn("No user found", str(err))
