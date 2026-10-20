from decimal import Decimal

from catalog.models import ProductVariant

from rest_framework import serializers

from .models import Cart, CartItem


class CartItemSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="variant.product.name", read_only=True)
    product_slug = serializers.CharField(source="variant.product.slug", read_only=True)
    size = serializers.CharField(source="variant.size", read_only=True)
    color = serializers.CharField(source="variant.color", read_only=True)
    unit_price = serializers.DecimalField(
        source="variant.product.price", max_digits=10, decimal_places=2, read_only=True
    )
    stock_quantity = serializers.IntegerField(source="variant.stock_quantity", read_only=True)
    image = serializers.SerializerMethodField()
    line_total = serializers.SerializerMethodField()

    class Meta:
        model = CartItem
        fields = [
            "id", "variant", "quantity", "product_name", "product_slug",
            "size", "color", "unit_price", "line_total", "stock_quantity", "image",
        ]

    def get_image(self, obj):
        images = list(obj.variant.product.images.all())
        if not images:
            return None
        url = images[0].image.url
        request = self.context.get("request")
        return request.build_absolute_uri(url) if request else url

    def get_line_total(self, obj):
        return str(obj.variant.product.price * obj.quantity)


class CartSerializer(serializers.ModelSerializer):
    items = CartItemSerializer(many=True, read_only=True)
    total_items = serializers.SerializerMethodField()
    subtotal = serializers.SerializerMethodField()

    class Meta:
        model = Cart
        fields = ["id", "items", "total_items", "subtotal"]

    def get_total_items(self, obj):
        return sum(item.quantity for item in obj.items.all())

    def get_subtotal(self, obj):
        total = sum(
            (item.variant.product.price * item.quantity for item in obj.items.all()),
            Decimal("0.00"),
        )
        return str(total)
class AddToCartSerializer(serializers.Serializer):
    variant = serializers.PrimaryKeyRelatedField(
        queryset=ProductVariant.objects.filter(product__is_active=True)
    )
    quantity = serializers.IntegerField(min_value=1, default=1)

    def validate(self, attrs):
        user = self.context["request"].user
        variant = attrs["variant"]

        existing = CartItem.objects.filter(cart__user=user, variant=variant).first()
        already_in_cart = existing.quantity if existing else 0

        if already_in_cart + attrs["quantity"] > variant.stock_quantity:
            raise serializers.ValidationError(
                f"Only {variant.stock_quantity} in stock "
                f"({already_in_cart} already in your cart)."
            )
        return attrs


class UpdateCartItemSerializer(serializers.Serializer):
    quantity = serializers.IntegerField(min_value=1)

    def validate_quantity(self, value):
        item = self.instance
        if value > item.variant.stock_quantity:
            raise serializers.ValidationError(
                f"Only {item.variant.stock_quantity} in stock."
            )
        return value
    