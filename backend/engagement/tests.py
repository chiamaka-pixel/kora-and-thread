from decimal import Decimal
from django.core.cache import cache
from django.test import TestCase
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient
from rest_framework import status

from catalog.models import Category, Product, ProductVariant
from orders.models import Order, OrderItem
from .models import NewsletterSubscriber

User = get_user_model()


class NewsletterSubscribeTestCase(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.url = "/api/newsletter/subscribe/"
        cache.clear()

    def test_valid_subscription_creates_subscriber(self):
        response = self.client.post(self.url, {"email": "reader@test.com"}, format="json")
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertIn("message", response.data)
        self.assertTrue(NewsletterSubscriber.objects.filter(email="reader@test.com").exists())

    def test_email_is_stored_lowercase(self):
        response = self.client.post(self.url, {"email": "Reader@TEST.com"}, format="json")
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertTrue(NewsletterSubscriber.objects.filter(email="reader@test.com").exists())
        self.assertFalse(NewsletterSubscriber.objects.filter(email="Reader@TEST.com").exists())

    def test_duplicate_returns_friendly_200(self):
        self.client.post(self.url, {"email": "reader@test.com"}, format="json")
        response = self.client.post(self.url, {"email": "reader@test.com"}, format="json")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("already subscribed", response.data["message"].lower())

    def test_duplicate_case_insensitive_returns_friendly_200(self):
        self.client.post(self.url, {"email": "reader@test.com"}, format="json")
        response = self.client.post(self.url, {"email": "READER@TEST.COM"}, format="json")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(NewsletterSubscriber.objects.count(), 1)

    def test_invalid_email_returns_400(self):
        response = self.client.post(self.url, {"email": "not-an-email"}, format="json")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertFalse(NewsletterSubscriber.objects.exists())

    def test_missing_email_returns_400(self):
        response = self.client.post(self.url, {}, format="json")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_throttling_after_10_requests_per_hour(self):
        for i in range(10):
            response = self.client.post(
                self.url, {"email": f"user{i}@test.com"}, format="json"
            )
            self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        response = self.client.post(self.url, {"email": "user11@test.com"}, format="json")
        self.assertEqual(response.status_code, status.HTTP_429_TOO_MANY_REQUESTS)


class WishlistTestCase(TestCase):
    def setUp(self):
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

    def test_get_empty_wishlist(self):
        response = self.client.get("/api/wishlist/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data, [])

    def test_add_product_to_wishlist(self):
        response = self.client.post("/api/wishlist/", {"product": self.product.id}, format="json")
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(response.data[0]["product"], self.product.id)
        self.assertEqual(response.data[0]["product_name"], "Test T-Shirt")
        self.assertEqual(response.data[0]["product_slug"], "test-t-shirt")
        self.assertEqual(response.data[0]["price"], "50.00")
        self.assertTrue(response.data[0]["in_stock"])

    def test_add_same_product_twice_returns_200(self):
        self.client.post("/api/wishlist/", {"product": self.product.id}, format="json")
        response = self.client.post("/api/wishlist/", {"product": self.product.id}, format="json")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1)

    def test_remove_product_from_wishlist(self):
        self.client.post("/api/wishlist/", {"product": self.product.id}, format="json")
        response = self.client.delete(f"/api/wishlist/{self.product.id}/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data, [])

    def test_remove_nonexistent_product_returns_404(self):
        response = self.client.delete("/api/wishlist/999/")
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_wishlist_ownership_isolation(self):
        self.client.post("/api/wishlist/", {"product": self.product.id}, format="json")
        other_client = APIClient()
        other_client.force_authenticate(user=self.other_user)
        response = other_client.get("/api/wishlist/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data, [])

    def test_wishlist_requires_auth(self):
        self.client.logout()
        response = self.client.get("/api/wishlist/")
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)


class ReviewTestCase(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.buyer = User.objects.create_user(email="buyer@test.com", password="pass1234", first_name="John", last_name="Doe")
        self.non_buyer = User.objects.create_user(email="nonbuyer@test.com", password="pass1234")
        self.client.force_authenticate(user=self.buyer)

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

        # Create a delivered order for the buyer
        self.order = Order.objects.create(
            user=self.buyer,
            status=Order.Status.DELIVERED,
            shipping_name="John Doe",
            shipping_email="john@test.com",
            shipping_address="123 Main St",
            shipping_city="Lagos",
            shipping_state="Lagos",
            shipping_postal_code="100001",
            subtotal=Decimal("50.00"),
            shipping_cost=Decimal("0.00"),
            total=Decimal("50.00"),
        )
        OrderItem.objects.create(
            order=self.order,
            variant=self.variant,
            product_name="Test T-Shirt",
            size="M",
            color="Red",
            sku="TEST-M-RED",
            quantity=1,
            unit_price=Decimal("50.00"),
            line_total=Decimal("50.00"),
        )

    def test_list_reviews_public(self):
        response = self.client.get(f"/api/products/{self.product.slug}/reviews/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("results", response.data)

    def test_list_reviews_missing_product_returns_404(self):
        response = self.client.get("/api/products/nonexistent/reviews/")
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_list_reviews_inactive_product_returns_404(self):
        inactive_product = Product.objects.create(
            category=self.category,
            name="Inactive",
            slug="inactive",
            price=Decimal("10.00"),
            is_active=False,
        )
        response = self.client.get("/api/products/inactive/reviews/")
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_create_review_as_buyer_success(self):
        data = {"rating": 5, "title": "Great!", "comment": "Love it"}
        response = self.client.post(f"/api/products/{self.product.slug}/reviews/", data, format="json")
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data["rating"], 5)
        self.assertEqual(response.data["title"], "Great!")
        self.assertEqual(response.data["reviewer_name"], "John D.")

    def test_create_review_as_non_buyer_returns_403(self):
        other_client = APIClient()
        other_client.force_authenticate(user=self.non_buyer)
        data = {"rating": 4, "title": "Good", "comment": "Nice"}
        response = other_client.post(f"/api/products/{self.product.slug}/reviews/", data, format="json")
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        self.assertIn("Only customers who have received this product may review it", str(response.data))

    def test_create_duplicate_review_returns_400(self):
        data = {"rating": 5, "title": "Great!", "comment": "Love it"}
        self.client.post(f"/api/products/{self.product.slug}/reviews/", data, format="json")
        response = self.client.post(f"/api/products/{self.product.slug}/reviews/", data, format="json")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("already reviewed", str(response.data))

    def test_create_review_missing_product_returns_404(self):
        data = {"rating": 5, "title": "Great!", "comment": "Love it"}
        response = self.client.post("/api/products/nonexistent/reviews/", data, format="json")
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_create_review_rating_6_rejected(self):
        data = {"rating": 6, "title": "Great!", "comment": "Love it"}
        response = self.client.post(f"/api/products/{self.product.slug}/reviews/", data, format="json")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("valid choice", str(response.data))

    def test_create_review_rating_0_rejected(self):
        data = {"rating": 0, "title": "Great!", "comment": "Love it"}
        response = self.client.post(f"/api/products/{self.product.slug}/reviews/", data, format="json")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_public_reviews_no_email(self):
        # Create a review first
        data = {"rating": 5, "title": "Great!", "comment": "Love it"}
        self.client.post(f"/api/products/{self.product.slug}/reviews/", data, format="json")

        # Get reviews as unauthenticated user
        unauth_client = APIClient()
        response = unauth_client.get(f"/api/products/{self.product.slug}/reviews/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        for review in response.data["results"]:
            self.assertNotIn("email", review)
            self.assertNotIn("user_email", review)
            self.assertIn("reviewer_name", review)

    def test_review_requires_auth(self):
        self.client.logout()
        data = {"rating": 5, "title": "Great!", "comment": "Love it"}
        response = self.client.post(f"/api/products/{self.product.slug}/reviews/", data, format="json")
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_review_pagination(self):
        # Create multiple reviews from different buyers
        for i in range(15):
            user = User.objects.create_user(email=f"buyer{i}@test.com", password="pass1234")
            order = Order.objects.create(
                user=user,
                status=Order.Status.DELIVERED,
                shipping_name=f"Buyer {i}",
                shipping_email=f"buyer{i}@test.com",
                shipping_address="123 Main St",
                shipping_city="Lagos",
                shipping_state="Lagos",
                shipping_postal_code="100001",
                subtotal=Decimal("50.00"),
                shipping_cost=Decimal("0.00"),
                total=Decimal("50.00"),
            )
            OrderItem.objects.create(
                order=order,
                variant=self.variant,
                product_name="Test T-Shirt",
                size="M",
                color="Red",
                sku="TEST-M-RED",
                quantity=1,
                unit_price=Decimal("50.00"),
                line_total=Decimal("50.00"),
            )
            # Create review directly since we can't easily simulate auth for each
            from engagement.models import Review
            Review.objects.create(
                user=user,
                product=self.product,
                rating=5,
                title=f"Review {i}",
                comment="Great!",
            )

        response = self.client.get(f"/api/products/{self.product.slug}/reviews/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("results", response.data)
        self.assertLessEqual(len(response.data["results"]), 12)  # Default page size