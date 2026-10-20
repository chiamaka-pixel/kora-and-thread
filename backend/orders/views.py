from decimal import Decimal
import json

from django.conf import settings
from django.db import transaction
from django.utils import timezone
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from cart.models import Cart
from cart.views import get_user_cart
from catalog.models import ProductVariant
from .emails import schedule_order_confirmation_email
from .models import Order, OrderItem
from .paystack import (
    PaystackError,
    initialize_transaction,
    is_paystack_enabled,
    process_successful_payment,
    verify_transaction,
    verify_webhook_signature,
)
from .serializers import CheckoutSerializer, OrderSerializer
from .throttles import CheckoutRateThrottle


def _mark_order_paid_locally(order):
    order.payment_status = Order.PaymentStatus.PAID
    order.paid_at = timezone.now()
    order.save(update_fields=["payment_status", "paid_at", "updated_at"])
    transaction.on_commit(lambda: schedule_order_confirmation_email(order))


def _build_payment_response(order, request, paystack=None, verification=None):
    data = OrderSerializer(order, context={"request": request}).data
    data["paystack"] = paystack
    if verification is not None:
        data["verification"] = verification
    return data


class CheckoutView(generics.GenericAPIView):
    serializer_class = CheckoutSerializer
    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = [CheckoutRateThrottle]

    def post(self, request):
        cart = get_user_cart(request.user)
        if not cart.items.exists():
            return Response({"detail": "Cart is empty"}, status=status.HTTP_400_BAD_REQUEST)

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        with transaction.atomic():
            cart_items = list(cart.items.select_related("variant__product").all())
            variant_ids = [item.variant_id for item in cart_items]

            locked_variants = {
                v.id: v for v in ProductVariant.objects.filter(id__in=variant_ids).select_for_update().order_by("id")
            }

            for item in cart_items:
                variant = locked_variants.get(item.variant_id)
                if not variant:
                    return Response(
                        {"detail": "Product variant not found."},
                        status=status.HTTP_400_BAD_REQUEST,
                    )
                if item.quantity > variant.stock_quantity:
                    return Response(
                        {"detail": f"Only {variant.stock_quantity} in stock for {variant.product.name} ({variant.size} / {variant.color})"},
                        status=status.HTTP_400_BAD_REQUEST,
                    )

            subtotal = sum(
                item.variant.product.price * item.quantity for item in cart_items
            )
            shipping_cost = Decimal("0.00")
            total = subtotal + shipping_cost

            order = Order.objects.create(
                user=request.user,
                shipping_name=serializer.validated_data["shipping_name"],
                shipping_email=serializer.validated_data["shipping_email"],
                shipping_phone=serializer.validated_data.get("shipping_phone", ""),
                shipping_address=serializer.validated_data["shipping_address"],
                shipping_city=serializer.validated_data["shipping_city"],
                shipping_state=serializer.validated_data["shipping_state"],
                shipping_postal_code=serializer.validated_data["shipping_postal_code"],
                shipping_country=serializer.validated_data.get("shipping_country", "Nigeria"),
                subtotal=subtotal,
                shipping_cost=shipping_cost,
                total=total,
            )
            for item in cart_items:
                variant = locked_variants[item.variant_id]
                OrderItem.objects.create(
                    order=order,
                    variant=variant,
                    product_name=variant.product.name,
                    size=variant.size,
                    color=variant.color,
                    sku=variant.sku,
                    quantity=item.quantity,
                    unit_price=variant.product.price,
                    line_total=variant.product.price * item.quantity,
                )
                variant.stock_quantity -= item.quantity
                variant.save()

            cart.items.all().delete()

        if is_paystack_enabled():
            # Amount in kobo is derived from the server-side total only.
            amount_kobo = int(order.total * Decimal("100"))
            try:
                reference, access_code = initialize_transaction(order, amount_kobo)
            except PaystackError as exc:
                # The order stands (stock reserved); payment can be retried
                # later from the order page.
                response = _build_payment_response(order, request, paystack=None)
                response["payment_error"] = (
                    f"Payment could not be initialized. You can retry from your order page. ({exc})"
                )
                return Response(response, status=status.HTTP_201_CREATED)
            order.payment_reference = reference
            order.save(update_fields=["payment_reference"])
            return Response(
                _build_payment_response(
                    order,
                    request,
                    paystack={"access_code": access_code, "reference": reference},
                ),
                status=status.HTTP_201_CREATED,
            )

        # Mock mode (no PAYSTACK_SECRET_KEY): checkout completes immediately,
        # as it did before Paystack was introduced.
        _mark_order_paid_locally(order)
        return Response(
            _build_payment_response(order, request, paystack=None),
            status=status.HTTP_201_CREATED,
        )


class PaystackTransactionMixin:
    def get_order_for_user(self, request, pk):
        try:
            return Order.objects.get(pk=pk, user=request.user)
        except Order.DoesNotExist:
            return None


class VerifyPaymentView(PaystackTransactionMixin, APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        order = self.get_order_for_user(request, pk)
        if order is None:
            return Response(
                {"detail": "Order not found."}, status=status.HTTP_404_NOT_FOUND
            )

        if order.payment_status == Order.PaymentStatus.PAID:
            return Response(_build_payment_response(order, request))

        if not order.payment_reference:
            return Response(
                {"detail": "This order has no pending Paystack transaction."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            verification = verify_transaction(order.payment_reference)
        except PaystackError as exc:
            return Response(
                {"detail": f"Could not verify the payment. Please try again. ({exc})"},
                status=status.HTTP_502_BAD_GATEWAY,
            )

        order, paid_now = process_successful_payment(order, verification)
        if order.payment_status == Order.PaymentStatus.PAID:
            verification_result = {
                "status": "success",
                "detail": "Payment confirmed.",
            }
        else:
            verification_result = {
                "status": "rejected",
                "detail": "Payment could not be confirmed. If you were charged, "
                "contact support with your reference.",
            }
        return Response(_build_payment_response(order, request, verification=verification_result))


class InitializePaymentView(PaystackTransactionMixin, APIView):
    """Retry payment for a pending order (e.g. the popup was closed)."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        order = self.get_order_for_user(request, pk)
        if order is None:
            return Response(
                {"detail": "Order not found."}, status=status.HTTP_404_NOT_FOUND
            )
        if order.payment_status != Order.PaymentStatus.PENDING:
            return Response(
                {"detail": "This order does not need payment."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if order.status == Order.Status.CANCELLED:
            return Response(
                {"detail": "This order was cancelled."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not is_paystack_enabled():
            _mark_order_paid_locally(order)
            return Response(_build_payment_response(order, request, paystack=None))

        amount_kobo = int(order.total * Decimal("100"))
        try:
            reference, access_code = initialize_transaction(order, amount_kobo)
        except PaystackError as exc:
            return Response(
                {"detail": f"Payment could not be initialized. Please try again. ({exc})"},
                status=status.HTTP_502_BAD_GATEWAY,
            )
        previous_reference = order.payment_reference
        order.payment_reference = reference
        order.save(update_fields=["payment_reference"])
        return Response(
            _build_payment_response(
                order,
                request,
                paystack={"access_code": access_code, "reference": reference},
            )
        )


class PaystackWebhookView(APIView):
    """Public endpoint. Paystack signs request bodies with an HMAC-SHA512 of
    the raw body using the secret key."""

    permission_classes = [permissions.AllowAny]

    def post(self, request):
        raw_body = request.body
        signature = request.headers.get("x-paystack-signature", "")

        if not is_paystack_enabled() or not verify_webhook_signature(raw_body, signature):
            return Response(
                {"detail": "Invalid signature."}, status=status.HTTP_401_UNAUTHORIZED
            )

        try:
            payload = json.loads(raw_body.decode("utf-8"))
        except (json.JSONDecodeError, UnicodeDecodeError):
            return Response({"detail": "Invalid body."}, status=status.HTTP_400_BAD_REQUEST)

        event = payload.get("event")
        data = payload.get("data") or {}
        if event == "charge.success":
            reference = data.get("reference")
            if reference:
                # Events can be delivered more than once, and this may race
                # with VerifyPaymentView — process_successful_payment is
                # protected by a row lock and re-checks every invariant.
                order = Order.objects.filter(payment_reference=reference).first()
                if order:
                    amount_kobo = data.get("amount")
                    verification = {
                        "status": "success" if data.get("status") == "success" else data.get("status"),
                        "amount": amount_kobo,
                        "currency": data.get("currency"),
                        "reference": reference,
                    }
                    process_successful_payment(order, verification)

        return Response({"status": True}, status=status.HTTP_200_OK)


class OrderListView(generics.ListAPIView):
    serializer_class = OrderSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Order.objects.filter(user=self.request.user).prefetch_related(
            "items__variant__product__images"
        ).order_by("-created_at")


class OrderDetailView(generics.RetrieveAPIView):
    serializer_class = OrderSerializer
    permission_classes = [permissions.IsAuthenticated]
    lookup_field = "pk"

    def get_queryset(self):
        return Order.objects.filter(user=self.request.user).prefetch_related(
            "items__variant__product__images"
        )
