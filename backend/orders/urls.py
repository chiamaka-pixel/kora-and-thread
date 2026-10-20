from django.urls import path

from .views import (
    CheckoutView,
    InitializePaymentView,
    OrderDetailView,
    OrderListView,
    PaystackWebhookView,
    VerifyPaymentView,
)

urlpatterns = [
    path("orders/checkout/", CheckoutView.as_view(), name="order-checkout"),
    path("orders/", OrderListView.as_view(), name="order-list"),
    path("orders/<int:pk>/", OrderDetailView.as_view(), name="order-detail"),
    path("orders/<int:pk>/verify-payment/", VerifyPaymentView.as_view(), name="order-verify-payment"),
    path("orders/<int:pk>/initialize-payment/", InitializePaymentView.as_view(), name="order-initialize-payment"),
    path("payments/paystack/webhook/", PaystackWebhookView.as_view(), name="paystack-webhook"),
]
