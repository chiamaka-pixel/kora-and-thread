import hashlib
import hmac
import json
import logging
import re
import urllib.error
import urllib.request
import uuid
from decimal import Decimal

from django.conf import settings
from django.db import transaction
from django.utils import timezone

from .emails import schedule_order_confirmation_email
from .models import Order

logger = logging.getLogger(__name__)

PAYSTACK_BASE_URL = "https://api.paystack.co"
PAYSTACK_CURRENCY = "NGN"
STALE_ORDER_MINUTES = 30
USER_AGENT = "KoraThread/1.0 (Django)"

# Only reasonably short, plain-text messages are surfaced to users/logs;
# anything else falls back to a generic message.
_SAFE_MESSAGE_RE = re.compile(r"^[A-Za-z0-9 .,'()\-]{1,120}$")


def _safe_message(text):
    if isinstance(text, str):
        stripped = text.strip()
        if _SAFE_MESSAGE_RE.match(stripped):
            return stripped
    return None


def _parse_error_message(raw_body):
    """Extract a user-safe 'message' from a Paystack error body, or None."""
    try:
        data = json.loads(raw_body.decode("utf-8"))
    except (AttributeError, UnicodeDecodeError, json.JSONDecodeError):
        return None
    if not isinstance(data, dict):
        return None
    return _safe_message(data.get("message"))


def _http_error_message(exc):
    try:
        raw = exc.read()
    except Exception:
        raw = None
    message = _parse_error_message(raw) if raw else None
    if not message:
        message = _safe_message(getattr(exc, "reason", None))
    return message or "Request rejected by Paystack."


def is_paystack_enabled():
    return bool(getattr(settings, "PAYSTACK_SECRET_KEY", ""))


def generate_payment_reference():
    return f"KT-{uuid.uuid4().hex}"


def paystack_request(method, path, payload=None, timeout=20):
    secret_key = getattr(settings, "PAYSTACK_SECRET_KEY", "")
    if not secret_key:
        raise PaystackError("PAYSTACK_SECRET_KEY is not configured.")

    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    headers = {
        "Authorization": f"Bearer {secret_key}",
        "Accept": "application/json",
        "User-Agent": USER_AGENT,
    }
    if data is not None:
        headers["Content-Type"] = "application/json"
    request = urllib.request.Request(
        f"{PAYSTACK_BASE_URL}{path}",
        data=data,
        headers=headers,
        method=method,
    )
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            body = json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        # Never log the Authorization header, the secret key or the raw
        # request headers — only the status code, endpoint and safe message.
        message = _http_error_message(exc)
        logger.error("Paystack HTTP %s on %s %s: %s", exc.code, method, path, message)
        raise PaystackError(f"Paystack request failed (HTTP {exc.code}): {message}") from exc
    except (urllib.error.URLError, TimeoutError) as exc:
        logger.error("Paystack %s on %s %s: %s", type(exc).__name__, method, path, exc)
        raise PaystackError(f"Paystack request failed: {exc}") from exc
    except json.JSONDecodeError as exc:
        logger.error("Paystack returned invalid JSON on %s %s", method, path)
        raise PaystackError("Paystack returned an invalid response.") from exc

    if not body.get("status"):
        message = _safe_message(body.get("message")) or "Paystack returned a failure response."
        raise PaystackError(message)
    return body


def initialize_transaction(order, amount_kobo):
    """Open a Paystack transaction for the order, using ONLY server-side
    values (email + amount from the database — never client input)."""
    reference = generate_payment_reference()
    body = paystack_request(
        method="POST",
        path="/transaction/initialize",
        payload={
            "email": order.shipping_email,
            "amount": int(amount_kobo),
            "reference": reference,
            "currency": PAYSTACK_CURRENCY,
        },
    )
    data = body.get("data") or {}
    access_code = data.get("access_code")
    returned_reference = data.get("reference")
    if not access_code or returned_reference != reference:
        raise PaystackError("Paystack initialization returned an unexpected response.")
    return reference, access_code


def verify_transaction(reference):
    """Ask Paystack to verify a transaction. Returns the verification 'data'
    dict; raises PaystackError for network/response problems."""
    body = paystack_request(
        method="GET",
        path=f"/transaction/verify/{reference}",
    )
    return body.get("data") or {}


def verify_webhook_signature(raw_body, signature):
    secret_key = getattr(settings, "PAYSTACK_SECRET_KEY", "")
    if not secret_key or not signature:
        return False
    expected = hmac.new(
        secret_key.encode("utf-8"), raw_body, hashlib.sha512
    ).hexdigest()
    return hmac.compare_digest(expected, signature)


class PaystackError(Exception):
    """Raised whenever a Paystack call cannot be trusted as successful."""


def _amount_matches(order, verification):
    try:
        expected_kobo = int(order.total * Decimal("100"))
        received_kobo = int(verification.get("amount"))
    except (TypeError, ValueError):
        return False
    return (
        received_kobo == expected_kobo
        and verification.get("currency") == PAYSTACK_CURRENCY
    )


@transaction.atomic
def process_successful_payment(order, verification):
    """Idempotently try to mark `order` paid using `verification` data.
    Returns (order, paid_now: bool). All checks (reference, status 'success',
    amount in kobo, NGN currency) are re-confirmed under lock, so calling
    twice never double-processes and never double-sends the email."""
    with transaction.atomic():
        locked = Order.objects.select_for_update().get(pk=order.pk)
        if locked.payment_status == Order.PaymentStatus.PAID:
            return locked, False
        if not locked.payment_reference or verification.get("reference") != locked.payment_reference:
            return locked, False
        if verification.get("status") != "success" or not _amount_matches(locked, verification):
            return locked, False

        locked.payment_status = Order.PaymentStatus.PAID
        locked.paid_at = timezone.now()
        locked.save(update_fields=["payment_status", "paid_at", "updated_at"])
        transaction.on_commit(lambda: schedule_order_confirmation_email(locked))
        return locked, True
