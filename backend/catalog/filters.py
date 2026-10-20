from django.db.models import Exists, OuterRef
from django_filters import rest_framework as filters
from rest_framework import filters as drf_filters

from .models import Product, ProductVariant


class StableOrderingFilter(drf_filters.OrderingFilter):
    """Appends a primary-key tiebreak so equal-valued rows keep their order
    and items never jump between pages of a paginated list."""

    def filter_queryset(self, request, queryset, view):
        qs = super().filter_queryset(request, queryset, view)
        current = list(qs.query.order_by)
        if not current:
            # No explicit ordering: the model Meta ordering is used,
            # which is already stable.
            return qs
        if "id" not in [term.lstrip("-") for term in current]:
            return qs.order_by(*current, "id")
        return qs


class ProductFilter(filters.FilterSet):
    category = filters.CharFilter(field_name="category__slug")
    min_price = filters.NumberFilter(field_name="price", lookup_expr="gte")
    max_price = filters.NumberFilter(field_name="price", lookup_expr="lte")
    featured = filters.BooleanFilter(field_name="is_featured")
    is_featured = filters.BooleanFilter(field_name="is_featured")
    in_stock = filters.BooleanFilter(method="filter_in_stock")

    # size and color are handled together in filter_queryset below,
    # so these two do nothing on their own.
    size = filters.CharFilter(method="ignore")
    color = filters.CharFilter(method="ignore")

    class Meta:
        model = Product
        fields = []

    def ignore(self, queryset, name, value):
        return queryset

    def filter_in_stock(self, queryset, name, value):
        has_stock = Exists(
            ProductVariant.objects.filter(
                product=OuterRef("pk"), stock_quantity__gt=0
            )
        )
        return queryset.filter(has_stock) if value else queryset.exclude(has_stock)

    def filter_queryset(self, queryset):
        queryset = super().filter_queryset(queryset)
        size = self.form.cleaned_data.get("size")
        color = self.form.cleaned_data.get("color")

        if size or color:
            variants = ProductVariant.objects.filter(
                product=OuterRef("pk"), stock_quantity__gt=0
            )
            if size:
                variants = variants.filter(size__iexact=size)
            if color:
                variants = variants.filter(color__iexact=color)
            queryset = queryset.filter(Exists(variants))

        return queryset