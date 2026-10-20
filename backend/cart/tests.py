from decimal import Decimal
from django.test import TestCase
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient
from rest_framework import status

from catalog.models import Category, Product, ProductVariant
from cart.models import Cart, CartItem

User = get_user_model()


class CartTestCase(TestCase):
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
        self.variant2 = ProductVariant.objects.create(
            product=self.product,
            size="L",
            color="Blue",
            sku="TEST-L-BLUE",
            stock_quantity=5,
        )

    def test_get_empty_cart(self):
        response = self.client.get("/api/cart/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["items"], [])
        self.assertEqual(response.data["total_items"], 0)
        self.assertEqual(response.data["subtotal"], "0.00")

    def test_add_item_to_cart(self):
        response = self.client.post("/api/cart/items/", {"variant": self.variant.id, "quantity": 2}, format="json")
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(len(response.data["items"]), 1)
        self.assertEqual(response.data["items"][0]["quantity"], 2)
        self.assertEqual(response.data["total_items"], 2)

    def test_add_same_variant_increments_quantity(self):
        self.client.post("/api/cart/items/", {"variant": self.variant.id, "quantity": 2}, format="json")
        response = self.client.post("/api/cart/items/", {"variant": self.variant.id, "quantity": 3}, format="json")
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data["items"][0]["quantity"], 5)

    def test_add_item_exceeds_stock_returns_400(self):
        response = self.client.post("/api/cart/items/", {"variant": self.variant.id, "quantity": 15}, format="json")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("Only 10 in stock", str(response.data))

    def test_add_zero_quantity_returns_400(self):
        response = self.client.post("/api/cart/items/", {"variant": self.variant.id, "quantity": 0}, format="json")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_cart_ownership_isolation(self):
        self.client.post("/api/cart/items/", {"variant": self.variant.id, "quantity": 2}, format="json")
        other_client = APIClient()
        other_client.force_authenticate(user=self.other_user)
        response = other_client.get("/api/cart/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["items"], [])

    def test_patch_item_quantity(self):
        self.client.post("/api/cart/items/", {"variant": self.variant.id, "quantity": 2}, format="json")
        cart = Cart.objects.get(user=self.user)
        item_id = cart.items.first().id
        response = self.client.patch(f"/api/cart/items/{item_id}/", {"quantity": 5}, format="json")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["items"][0]["quantity"], 5)

    def test_patch_item_quantity_zero_returns_400(self):
        self.client.post("/api/cart/items/", {"variant": self.variant.id, "quantity": 2}, format="json")
        cart = Cart.objects.get(user=self.user)
        item_id = cart.items.first().id
        response = self.client.patch(f"/api/cart/items/{item_id}/", {"quantity": 0}, format="json")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_patch_item_quantity_exceeds_stock_returns_400(self):
        self.client.post("/api/cart/items/", {"variant": self.variant.id, "quantity": 2}, format="json")
        cart = Cart.objects.get(user=self.user)
        item_id = cart.items.first().id
        response = self.client.patch(f"/api/cart/items/{item_id}/", {"quantity": 15}, format="json")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("Only 10 in stock", str(response.data))

    def test_patch_other_users_item_returns_404(self):
        self.client.post("/api/cart/items/", {"variant": self.variant.id, "quantity": 2}, format="json")
        cart = Cart.objects.get(user=self.user)
        item_id = cart.items.first().id
        other_client = APIClient()
        other_client.force_authenticate(user=self.other_user)
        response = other_client.patch(f"/api/cart/items/{item_id}/", {"quantity": 5}, format="json")
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_delete_item(self):
        self.client.post("/api/cart/items/", {"variant": self.variant.id, "quantity": 2}, format="json")
        cart = Cart.objects.get(user=self.user)
        item_id = cart.items.first().id
        response = self.client.delete(f"/api/cart/items/{item_id}/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["items"], [])

    def test_delete_other_users_item_returns_404(self):
        self.client.post("/api/cart/items/", {"variant": self.variant.id, "quantity": 2}, format="json")
        cart = Cart.objects.get(user=self.user)
        item_id = cart.items.first().id
        other_client = APIClient()
        other_client.force_authenticate(user=self.other_user)
        response = other_client.delete(f"/api/cart/items/{item_id}/")
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_cart_requires_auth(self):
        self.client.logout()
        response = self.client.get("/api/cart/")
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)