from rest_framework.throttling import SimpleRateThrottle


class CheckoutRateThrottle(SimpleRateThrottle):
    """Checkout rate limit, keyed per authenticated user (DJANGO_THROTTLE_CHECKOUT,
    default 20/hour). Requests without an authenticated user are never throttled
    (the checkout endpoint itself rejects them)."""

    scope = "checkout"

    def get_cache_key(self, request, view):
        user = getattr(request, "user", None)
        if not user or not user.is_authenticated:
            return None
        return self.cache_format % {"scope": self.scope, "ident": str(user.pk)}
