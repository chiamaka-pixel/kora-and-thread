from rest_framework import serializers

from .models import Category, Product, ProductImage, ProductVariant


class CategorySerializer(serializers.ModelSerializer):
    """Returns the category image if uploaded, otherwise the primary image of
    the category's "best" active product that has an image (featured first,
    then newest). Callers should prefetch `products` and `products__images`
    to avoid N+1 queries; without prefetch it still works, just slower."""

    image = serializers.SerializerMethodField()

    class Meta:
        model = Category
        fields = ["id", "name", "slug", "image"]

    def get_image(self, obj):
        request = self.context.get("request")

        def absolute(url):
            return request.build_absolute_uri(url) if request else url

        if obj.image:
            return absolute(obj.image.url)

        candidates = [
            product
            for product in obj.products.all()  # uses the prefetch when given
            if product.is_active and list(product.images.all())
        ]
        candidates.sort(key=lambda p: not p.is_featured)  # stable: keeps -created_at order
        if not candidates:
            return None
        return absolute(list(candidates[0].images.all())[0].image.url)


class ProductImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductImage
        fields = ["id", "image", "alt_text", "position"]


class ProductVariantSerializer(serializers.ModelSerializer):
    in_stock = serializers.SerializerMethodField()

    class Meta:
        model = ProductVariant
        fields = ["id", "size", "color", "sku", "stock_quantity", "in_stock"]

    def get_in_stock(self, obj):
        return obj.stock_quantity > 0


class ProductListSerializer(serializers.ModelSerializer):
    """Lightweight version for product cards in the shop grid."""

    category = CategorySerializer(read_only=True)
    primary_image = serializers.SerializerMethodField()
    in_stock = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = [
            "id", "name", "slug", "price", "category",
            "primary_image", "in_stock", "is_featured",
        ]

    def get_primary_image(self, obj):
        images = list(obj.images.all())  # uses the prefetched data
        if not images:
            return None
        url = images[0].image.url
        request = self.context.get("request")
        return request.build_absolute_uri(url) if request else url

    def get_in_stock(self, obj):
        return any(v.stock_quantity > 0 for v in obj.variants.all())


class ProductDetailSerializer(ProductListSerializer):
    """Full version for the product page."""

    images = ProductImageSerializer(many=True, read_only=True)
    variants = ProductVariantSerializer(many=True, read_only=True)

    class Meta(ProductListSerializer.Meta):
        fields = ProductListSerializer.Meta.fields + [
            "description", "images", "variants",
        ]