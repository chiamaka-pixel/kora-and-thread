"""Owner-dashboard staff endpoints.

All staff endpoints require a staff account (DRF IsAdminUser, i.e.
`is_staff=True`). Status changes and cancels are row-locked, only move
orders along the allowed forward transitions, and record an OrderStatusEvent
with timestamps. Payment status is never changed here — it is owned by the
Paystack verify/webhook flow.
"""

import logging

from datetime import datetime as dt

from django.db import transaction
from django.db.models import Count, Q
from django.utils import timezone
from rest_framework import permissions, serializers, status
from rest_framework.generics import ListAPIView, RetrieveAPIView
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from rest_framework.views import APIView

from catalog.models import ProductVariant
from .emails import schedule_order_status_email
from .models import Order, OrderStatusEvent
from .serializers import StaffOrderDetailSerializer, StaffOrderListSerializer

logger = logging.getLogger(__name__)

# Statuses a staff member may set explicitly. "pending" is the initial state
# assigned at checkout and cannot be set by staff.
ADMIN_SETTABLE_STATUSES = (
    Order.Status.CONFIRMED,
    Order.Status.SHIPPED,
    Order.Status.DELIVERED,
    Order.Status.CANCELLED,
)


class StaffOrderPagination(PageNumberPagination):
    page_size = 20
    page_size_query_param = "page_size"
    max_page_size = 100


class StaffOrderListView(ListAPIView):
    serializer_class = StaffOrderListSerializer
    permission_classes = [permissions.IsAdminUser]
    pagination_class = StaffOrderPagination

    def get_queryset(self):
        params = self.request.query_params
        queryset = Order.objects.select_related("user").annotate(
            item_count=Count("items")
        )

        status_filter = params.get("status", "").strip()
        if status_filter:
            if status_filter not in Order.Status.values:
                raise serializers.ValidationError(
                    {"status": "Unknown status. Valid values: " + ", ".join(Order.Status.values)}
                )
            queryset = queryset.filter(status=status_filter)

        payment_filter = params.get("payment_status", "").strip()
        if payment_filter:
            if payment_filter not in Order.PaymentStatus.values:
                raise serializers.ValidationError(
                    {
                        "payment_status": "Unknown payment status. Valid values: "
                        + ", ".join(Order.PaymentStatus.values)
                    }
                )
            queryset = queryset.filter(payment_status=payment_filter)

        created_after = self._parse_date(params.get("created_after"))
        if created_after is not None:
            queryset = queryset.filter(created_at__gte=created_after)
        created_before = self._parse_date(params.get("created_before"), end_of_day=True)
        if created_before is not None:
            queryset = queryset.filter(created_at__lte=created_before)

        search = params.get("search", "").strip()
        if search:
            queryset = queryset.filter(self._search_filter(search))

        return queryset.order_by("-created_at")

    @staticmethod
    def _parse_date(value, end_of_day=False):
        if not value or not value.strip():
            return None
        value = value.strip()
        field = "created_before" if end_of_day else "created_after"
        try:
            parsed = dt.strptime(value, "%Y-%m-%d").date()
        except ValueError:
            raise serializers.ValidationError(
                {field: "Dates must use the YYYY-MM-DD format."}
            )
        naive = dt(parsed.year, parsed.month, parsed.day, 23, 59, 59) if end_of_day else dt(parsed.year, parsed.month, parsed.day)
        return timezone.make_aware(naive)

    @staticmethod
    def _search_filter(search):
        matchers = [
            Q(shipping_email__icontains=search),
            Q(shipping_name__icontains=search),
            Q(user__email__icontains=search),
        ]
        if search.isdigit():
            matchers.append(Q(id=int(search)))
        return Q(*matchers, _connector=Q.OR)


class StaffOrderDetailView(RetrieveAPIView):
    serializer_class = StaffOrderDetailSerializer
    permission_classes = [permissions.IsAdminUser]

    def get_queryset(self):
        return Order.objects.select_related("user").prefetch_related(
            "items__variant__product__images", "status_events__actor"
        )


def _request_flag(data, name):
    """Accept booleans or the strings 'true'/'1' for explicit-confirm flags."""
    value = data.get(name, False)
    if isinstance(value, str):
        return value.strip().lower() in ("true", "1")
    return bool(value)


def _restore_reserved_stock(order):
    """Give the order's reserved stock back exactly once. Caller must already
    hold a select_for_update lock on the order, inside a transaction."""
    for item in order.items.select_related("variant").order_by("id"):
        variant = ProductVariant.objects.select_for_update().get(pk=item.variant_id)
        variant.stock_quantity += item.quantity
        variant.save(update_fields=["stock_quantity"])


class StaffOrderStatusView(APIView):
    """POST {status, note?} — move an order forward on the staff pipeline.

    Repeating the current status is an idempotent no-op. Backwards or
    otherwise invalid transitions return 409 with a clear message.
    """

    permission_classes = [permissions.IsAdminUser]

    def post(self, request, pk):
        new_status = request.data.get("status", "")
        allowed_value_strings = [s.value for s in ADMIN_SETTABLE_STATUSES]
        if not isinstance(new_status, str) or new_status.strip() not in allowed_value_strings:
            return Response(
                {
                    "detail": "Invalid status. Allowed values: "
                    + ", ".join(allowed_value_strings)
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        new_status = new_status.strip()
        changed = False

        with transaction.atomic():
            order = Order.objects.select_for_update().filter(pk=pk).first()
            if order is None:
                return Response(
                    {"detail": "Order not found."}, status=status.HTTP_404_NOT_FOUND
                )

            if order.status == new_status:
                pass  # idempotent no-op; the response detail makes it clear
            else:
                allowed = Order.FORWARD_TRANSITIONS.get(order.status, set())
                if new_status not in allowed:
                    return Response(
                        {
                            "detail": (
                                f"Cannot move this order from '{order.status}' to "
                                f"'{new_status}'. Allowed next statuses: "
                                + (", ".join(allowed) if allowed else "none (final status)")
                                + "."
                            )
                        },
                        status=status.HTTP_409_CONFLICT,
                    )

                previous_status = order.status
                order.status = new_status
                order.save(update_fields=["status", "updated_at"])
                OrderStatusEvent.objects.create(
                    order=order,
                    previous_status=previous_status,
                    new_status=new_status,
                    actor=request.user,
                    note=str(request.data.get("note", "") or "").strip(),
                )
                changed = True

        # Only 'shipped', 'delivered' and 'cancelled' have customer emails,
        # and only an actual change sends one (no-op repeats stay silent).
        if changed:
            schedule_order_status_email(order, new_status)

        return Response(
            {
                "detail": (
                    f"Order status updated to '{new_status}'."
                    if changed
                    else f"Order already had status '{new_status}' — no change."
                ),
                "order": StaffOrderDetailSerializer(
                    order, context={"request": request}
                ).data,
            }
        )


class StaffOrderCancelView(APIView):
    """POST {confirm_refunded?, note?} — cancel an order as a staff member.

    Unpaid orders are cancelled and their reserved stock is restored exactly
    once (row-locked). Paid orders are refused with 409 unless the request
    explicitly passes confirm_refunded=true (the owner refunds via Paystack
    manually); even then, payment_status is never changed here.
    Repeating a cancel is an idempotent no-op.
    """

    permission_classes = [permissions.IsAdminUser]

    def post(self, request, pk):
        confirm_refunded = _request_flag(request.data, "confirm_refunded")

        with transaction.atomic():
            order = Order.objects.select_for_update().filter(pk=pk).first()
            if order is None:
                return Response(
                    {"detail": "Order not found."}, status=status.HTTP_404_NOT_FOUND
                )

            if order.status == Order.Status.CANCELLED:
                return Response(
                    {
                        "detail": "Order was already cancelled — no change.",
                        "order": StaffOrderDetailSerializer(
                            order, context={"request": request}
                        ).data,
                    }
                )

            if order.status == Order.Status.DELIVERED:
                return Response(
                    {"detail": "Delivered orders cannot be cancelled."},
                    status=status.HTTP_409_CONFLICT,
                )

            was_paid = order.payment_status == Order.PaymentStatus.PAID
            if was_paid and not confirm_refunded:
                return Response(
                    {
                        "detail": (
                            "This order is paid. Make sure the customer is "
                            "refunded (via your Paystack dashboard) and repeat "
                            "the request with confirm_refunded=true to cancel "
                            "it. Payment status on the order is never changed "
                            "automatically here."
                        )
                    },
                    status=status.HTTP_409_CONFLICT,
                )

            _restore_reserved_stock(order)
            previous_status = order.status
            order.status = Order.Status.CANCELLED
            order.save(update_fields=["status", "updated_at"])

            was_paid_note = (
                "Paid order cancelled by staff with explicit refund "
                "confirmation (confirm_refunded=true); reserved stock "
                "restored. Refund to be processed manually in Paystack."
                if was_paid
                else "Unpaid order cancelled by staff; reserved stock restored."
            )
            user_note = str(request.data.get("note", "") or "").strip()
            OrderStatusEvent.objects.create(
                order=order,
                previous_status=previous_status,
                new_status=Order.Status.CANCELLED,
                actor=request.user,
                note=f"{was_paid_note} {user_note}".strip(),
            )

        schedule_order_status_email(order, Order.Status.CANCELLED)

        return Response(
            {
                "detail": "Order cancelled.",
                "order": StaffOrderDetailSerializer(
                    order, context={"request": request}
                ).data,
            }
        )
