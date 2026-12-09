from decimal import Decimal
from rest_framework import serializers

from .models import Order, OrderItem, OrderStatusEvent


class OrderItemSerializer(serializers.ModelSerializer):
    image = serializers.SerializerMethodField()

    class Meta:
        model = OrderItem
        fields = [
            "id",
            "variant",
            "quantity",
            "unit_price",
            "line_total",
            "product_name",
            "size",
            "color",
            "sku",
            "image",
        ]

    def get_image(self, obj):
        images = list(obj.variant.product.images.all())
        if not images:
            return None
        url = images[0].image.url
        request = self.context.get("request")
        return request.build_absolute_uri(url) if request else url


class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, read_only=True)

    class Meta:
        model = Order
        fields = [
            "id",
            "status",
            "shipping_name",
            "shipping_email",
            "shipping_phone",
            "shipping_address",
            "shipping_city",
            "shipping_state",
            "shipping_postal_code",
            "shipping_country",
            "subtotal",
            "shipping_cost",
            "total",
            "items",
            "created_at",
            "payment_status",
            "paid_at",
        ]
        read_only_fields = [
            "id",
            "status",
            "subtotal",
            "shipping_cost",
            "total",
            "items",
            "created_at",
            "updated_at",
        ]


class CheckoutSerializer(serializers.Serializer):
    shipping_name = serializers.CharField(max_length=100)
    shipping_email = serializers.EmailField()
    shipping_phone = serializers.CharField(max_length=20, required=False, allow_blank=True)
    shipping_address = serializers.CharField()
    shipping_city = serializers.CharField(max_length=100)
    shipping_state = serializers.CharField(max_length=100)
    shipping_postal_code = serializers.CharField(max_length=20)
    shipping_country = serializers.CharField(max_length=100, default="Nigeria")


class OrderStatusEventSerializer(serializers.ModelSerializer):
    status_label = serializers.CharField(source="new_status_label", read_only=True)
    actor_email = serializers.EmailField(source="actor.email", read_only=True, default=None)

    class Meta:
        model = OrderStatusEvent
        fields = ["id", "previous_status", "new_status", "status_label", "actor_email", "note", "created_at"]


class StaffOrderListSerializer(serializers.ModelSerializer):
    status_label = serializers.CharField(read_only=True)
    item_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = Order
        fields = [
            "id",
            "status",
            "status_label",
            "payment_status",
            "payment_reference",
            "total",
            "shipping_name",
            "shipping_email",
            "item_count",
            "created_at",
        ]


class StaffOrderDetailSerializer(serializers.ModelSerializer):
    status_label = serializers.CharField(read_only=True)
    items = OrderItemSerializer(many=True, read_only=True)
    timeline = OrderStatusEventSerializer(many=True, read_only=True)
    user_email = serializers.EmailField(source="user.email", read_only=True)

    class Meta:
        model = Order
        fields = [
            "id",
            "user_email",
            "status",
            "status_label",
            "shipping_name",
            "shipping_email",
            "shipping_phone",
            "shipping_address",
            "shipping_city",
            "shipping_state",
            "shipping_postal_code",
            "shipping_country",
            "subtotal",
            "shipping_cost",
            "total",
            "items",
            "timeline",
            "payment_status",
            "payment_reference",
            "paid_at",
            "created_at",
            "updated_at",
        ]