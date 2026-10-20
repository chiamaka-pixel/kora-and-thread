from django.urls import path

from .views import CartItemCreateView, CartItemUpdateView, CartView

urlpatterns = [
    path("cart/", CartView.as_view(), name="cart"),
    path("cart/items/", CartItemCreateView.as_view(), name="cart-item-create"),
    path("cart/items/<int:pk>/", CartItemUpdateView.as_view(), name="cart-item-update"),
]