from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from catalog.models import Product
from orders.models import Order
from .models import NewsletterSubscriber, Review, WishlistItem
from .serializers import (
    AddToWishlistSerializer,
    NewsletterSubscribeSerializer,
    ReviewCreateSerializer,
    ReviewSerializer,
    WishlistItemSerializer,
)


class NewsletterSubscribeView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "newsletter"

    def post(self, request):
        serializer = NewsletterSubscribeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"]

        subscriber, created = NewsletterSubscriber.objects.get_or_create(email=email)
        if not subscriber.is_active:
            subscriber.is_active = True
            subscriber.save(update_fields=["is_active"])

        if created:
            return Response(
                {"message": "You're subscribed to our newsletter."},
                status=status.HTTP_201_CREATED,
            )
        return Response(
            {"message": "You're already subscribed."},
            status=status.HTTP_200_OK,
        )


class WishlistView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        items = WishlistItem.objects.filter(user=request.user).select_related(
            "product"
        ).prefetch_related(
            "product__images",
            "product__variants",
        )
        serializer = WishlistItemSerializer(items, many=True, context={"request": request})
        return Response(serializer.data)

    def post(self, request):
        serializer = AddToWishlistSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        product = serializer.validated_data["product"]
        item, created = WishlistItem.objects.get_or_create(
            user=request.user, product=product
        )

        items = WishlistItem.objects.filter(user=request.user).select_related(
            "product"
        ).prefetch_related(
            "product__images",
            "product__variants",
        )
        data = WishlistItemSerializer(items, many=True, context={"request": request}).data
        return Response(data, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)


class WishlistItemDeleteView(generics.GenericAPIView):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = WishlistItemSerializer
    lookup_field = "product_id"

    def get_queryset(self):
        return WishlistItem.objects.filter(user=self.request.user).select_related(
            "product"
        ).prefetch_related(
            "product__images",
            "product__variants",
        )

    def delete(self, request, product_id):
        item = self.get_object()
        item.delete()

        items = WishlistItem.objects.filter(user=request.user).select_related(
            "product"
        ).prefetch_related(
            "product__images",
            "product__variants",
        )
        data = WishlistItemSerializer(items, many=True, context={"request": request}).data
        return Response(data, status=status.HTTP_200_OK)


class ProductReviewView(generics.ListCreateAPIView):
    permission_classes = [permissions.AllowAny]

    def get_serializer_class(self):
        if self.request.method == "POST":
            return ReviewCreateSerializer
        return ReviewSerializer

    def get_permissions(self):
        if self.request.method == "POST":
            return [permissions.IsAuthenticated()]
        return [permissions.AllowAny()]

    def get_queryset(self):
        slug = self.kwargs["slug"]
        return Review.objects.filter(product__slug=slug).select_related(
            "user", "product"
        )

    def get_serializer_context(self):
        context = super().get_serializer_context()
        if self.request.method == "POST":
            slug = self.kwargs["slug"]
            context["product"] = Product.objects.get(slug=slug)
        return context

    def list(self, request, *args, **kwargs):
        slug = self.kwargs["slug"]
        if not Product.objects.filter(slug=slug, is_active=True).exists():
            return Response(
                {"detail": "Product not found."},
                status=status.HTTP_404_NOT_FOUND,
            )
        return super().list(request, *args, **kwargs)

    def create(self, request, *args, **kwargs):
        slug = self.kwargs["slug"]
        product = Product.objects.filter(slug=slug, is_active=True).first()
        if not product:
            return Response(
                {"detail": "Product not found."},
                status=status.HTTP_404_NOT_FOUND,
            )

        user = request.user
        has_bought = Order.objects.filter(
            user=user,
            status=Order.Status.DELIVERED,
            items__variant__product=product,
        ).exists()

        if not has_bought:
            return Response(
                {"detail": "Only customers who have received this product may review it."},
                status=status.HTTP_403_FORBIDDEN,
            )

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        review = serializer.save(user=user, product=product)

        # Return the full review with reviewer_name
        response_serializer = ReviewSerializer(review, context={"request": request})
        return Response(response_serializer.data, status=status.HTTP_201_CREATED)