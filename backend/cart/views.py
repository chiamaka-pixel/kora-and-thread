from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Cart, CartItem
from .serializers import AddToCartSerializer, CartSerializer, UpdateCartItemSerializer


class CartItemUpdateView(generics.GenericAPIView):
    serializer_class = UpdateCartItemSerializer
    permission_classes = [permissions.IsAuthenticated]
    lookup_field = "pk"

    def get_queryset(self):
        return CartItem.objects.filter(cart__user=self.request.user).select_related(
            "variant__product"
        ).prefetch_related(
            "variant__product__images"
        )

    def patch(self, request, pk):
        item = self.get_object()
        serializer = self.get_serializer(item, data=request.data)
        serializer.is_valid(raise_exception=True)

        item.quantity = serializer.validated_data["quantity"]
        item.save()

        cart = get_user_cart(request.user)
        data = CartSerializer(cart, context={"request": request}).data
        return Response(data, status=status.HTTP_200_OK)

    def delete(self, request, pk):
        item = self.get_object()
        item.delete()

        cart = get_user_cart(request.user)
        data = CartSerializer(cart, context={"request": request}).data
        return Response(data, status=status.HTTP_200_OK)


def get_user_cart(user):
    cart, _ = Cart.objects.get_or_create(user=user)
    return Cart.objects.prefetch_related(
        "items__variant__product__images"
    ).get(pk=cart.pk)


class CartView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        cart = get_user_cart(request.user)
        serializer = CartSerializer(cart, context={"request": request})
        return Response(serializer.data)
class CartItemCreateView(generics.GenericAPIView):
    serializer_class = AddToCartSerializer
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        variant = serializer.validated_data["variant"]
        quantity = serializer.validated_data["quantity"]

        cart, _ = Cart.objects.get_or_create(user=request.user)
        item, created = CartItem.objects.get_or_create(
            cart=cart, variant=variant, defaults={"quantity": quantity}
        )
        if not created:
            item.quantity += quantity
            item.save()

        cart = get_user_cart(request.user)
        data = CartSerializer(cart, context={"request": request}).data
        return Response(data, status=status.HTTP_201_CREATED)   