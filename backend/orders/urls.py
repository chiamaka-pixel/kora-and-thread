from django.urls import path

from .views import (
    CheckoutView,
    InitializePaymentView,
    OrderDetailView,
    OrderListView,
    PaystackWebhookView,
    VerifyPaymentView,
)
from .staff_views import (
    StaffOrderCancelView,
    StaffOrderDetailView,
    StaffOrderListView,
    StaffOrderStatusView,
)

urlpatterns = [
    path("orders/checkout/", CheckoutView.as_view(), name="order-checkout"),
    path("orders/", OrderListView.as_view(), name="order-list"),
    path("orders/<int:pk>/", OrderDetailView.as_view(), name="order-detail"),
    path("orders/<int:pk>/verify-payment/", VerifyPaymentView.as_view(), name="order-verify-payment"),
    path("orders/<int:pk>/initialize-payment/", InitializePaymentView.as_view(), name="order-initialize-payment"),
    path("payments/paystack/webhook/", PaystackWebhookView.as_view(), name="paystack-webhook"),
    # Owner dashboard (staff only; DRF IsAdminUser)
    path("staff/orders/", StaffOrderListView.as_view(), name="staff-order-list"),
    path("staff/orders/<int:pk>/", StaffOrderDetailView.as_view(), name="staff-order-detail"),
    path("staff/orders/<int:pk>/status/", StaffOrderStatusView.as_view(), name="staff-order-status"),
    path("staff/orders/<int:pk>/cancel/", StaffOrderCancelView.as_view(), name="staff-order-cancel"),
]
