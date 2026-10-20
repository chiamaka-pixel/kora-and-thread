from django.urls import path

from .views import (
    NewsletterSubscribeView,
    ProductReviewView,
    WishlistItemDeleteView,
    WishlistView,
)

urlpatterns = [
    path("newsletter/subscribe/", NewsletterSubscribeView.as_view(), name="newsletter-subscribe"),
    path("wishlist/", WishlistView.as_view(), name="wishlist"),
    path("wishlist/<int:product_id>/", WishlistItemDeleteView.as_view(), name="wishlist-item-delete"),
    path(
        "products/<slug:slug>/reviews/",
        ProductReviewView.as_view(),
        name="product-reviews",
    ),
]