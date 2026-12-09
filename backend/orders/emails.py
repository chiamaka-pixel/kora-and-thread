import logging

from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.db import transaction

from .models import Order

logger = logging.getLogger(__name__)

SHOP_NAME = "Kora & Thread"


def _format_naira(value):
    digits = f"{value:,.2f}"
    return f"\u20a6{digits}"


def _format_order_date(order):
    return order.created_at.strftime("%d %B %Y")


def build_plain_text_body(order):
    lines = [
        f"Hi {order.shipping_name},",
        "",
        "Thank you for your order! It's in safe hands now, and we'll be in touch as it moves through our studio.",
        "",
        f"Order number: #{order.id}",
        f"Order date: {_format_order_date(order)}",
        "",
        "Your items:",
        "",
    ]
    items = list(order.items.all())
    for item in items:
        lines.append(
            f"{item.quantity} x {item.product_name} "
            f"({item.size} / {item.color}) - {_format_naira(item.line_total)}"
        )
    lines.extend(
        [
            "",
            f"Subtotal: {_format_naira(order.subtotal)}",
            f"Shipping: {_format_naira(order.shipping_cost)}",
            f"Total: {_format_naira(order.total)}",
            "",
            "Delivering to:",
            order.shipping_name,
            order.shipping_address,
            f"{order.shipping_city}, {order.shipping_state} {order.shipping_postal_code}",
            order.shipping_country,
            "",
            "View your order:",
            f"{settings.FRONTEND_URL}/orders/{order.id}",
            "",
            "Questions? We're happy to help.",
            f"Contact us at {settings.SUPPORT_EMAIL}",
            "",
            SHOP_NAME,
            settings.SUPPORT_EMAIL,
        ]
    )
    return "\n".join(lines)


def build_html_body(order):
    items = list(order.items.all())
    rows = []
    for item in items:
        rows.append(
            "<tr>"
            "<td style=\"padding:12px 0;border-bottom:1px solid #eee;color:#1F1F1F;\">"
            f"{item.product_name}<br>"
            f"<span style=\"color:#8B847C;font-size:12px;\">Size {item.size} &middot; {item.color}</span>"
            "</td>"
            f"<td style=\"padding:12px 0;border-bottom:1px solid #eee;color:#1F1F1F;text-align:center;\">{item.quantity}</td>"
            f"<td style=\"padding:12px 0;border-bottom:1px solid #eee;color:#1F1F1F;text-align:right;\">{_format_naira(item.line_total)}</td>"
            "</tr>"
        )

    order_url = f"{settings.FRONTEND_URL}/orders/{order.id}"
    html = f"""\
<!DOCTYPE html>
<html>
<body style="margin:0;padding:0;background:#F0EDE8;font-family:Georgia,'Times New Roman',serif;color:#1F1F1F;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F0EDE8;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:100%;background:#FAF8F5;border-radius:12px;">
          <tr>
            <td style="padding:32px 40px 8px 40px;text-align:center;">
              <span style="font-size:20px;color:#B5543A;font-weight:bold;letter-spacing:1px;">{SHOP_NAME}</span>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 40px 0 40px;">
              <h1 style="margin:0 0 8px 0;font-size:26px;font-weight:normal;color:#1F1F1F;">Thank you for your order</h1>
              <p style="margin:0;font-size:14px;line-height:22px;color:#5c564f;">
                Hi {order.shipping_name}, your order is in safe hands. We'll be in touch as things move.
              </p>
              <p style="margin:16px 0 0 0;font-size:14px;color:#5c564f;">
                Order <strong style="color:#1F1F1F;">#{order.id}</strong> &middot; {_format_order_date(order)}
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:24px 40px 0 40px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;">
                <tr>
                  <th align="left" style="padding-bottom:4px;border-bottom:2px solid #e5e0db;color:#8B847C;font-weight:normal;font-size:12px;text-transform:uppercase;">Item</th>
                  <th align="center" style="padding-bottom:4px;border-bottom:2px solid #e5e0db;color:#8B847C;font-weight:normal;font-size:12px;text-transform:uppercase;">Qty</th>
                  <th align="right" style="padding-bottom:4px;border-bottom:2px solid #e5e0db;color:#8B847C;font-weight:normal;font-size:12px;text-transform:uppercase;">Total</th>
                </tr>
                {''.join(rows)}
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 40px 0 40px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;color:#1F1F1F;">
                <tr>
                  <td align="right" style="padding:4px 0;color:#5c564f;">Subtotal&nbsp;&nbsp;{_format_naira(order.subtotal)}</td>
                </tr>
                <tr>
                  <td align="right" style="padding:4px 0;color:#5c564f;">Shipping&nbsp;&nbsp;{_format_naira(order.shipping_cost)}</td>
                </tr>
                <tr>
                  <td align="right" style="padding:8px 0 0 0;font-size:16px;">
                    <strong>Total&nbsp;&nbsp;{_format_naira(order.total)}</strong>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:24px 40px 0 40px;">
              <h2 style="margin:0 0 4px 0;font-size:14px;text-transform:uppercase;letter-spacing:1px;color:#8B847C;font-weight:normal;">Delivering to</h2>
              <p style="margin:0;font-size:14px;line-height:22px;color:#1F1F1F;">
                {order.shipping_name}<br>
                {order.shipping_address}<br>
                {order.shipping_city}, {order.shipping_state} {order.shipping_postal_code}<br>
                {order.shipping_country}
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 40px 0 40px;" align="center">
              <a href="{order_url}" style="display:inline-block;background:#B5543A;color:#ffffff;text-decoration:none;font-size:14px;padding:12px 28px;border-radius:6px;font-family:Arial,Helvetica,sans-serif;">View your order</a>
            </td>
          </tr>
          <tr>
            <td style="padding:24px 40px 0 40px;">
              <p style="margin:0;border-top:1px solid #e5e0db;padding:16px 0;font-size:12px;line-height:20px;color:#8B847C;text-align:center;">
                Questions about your order? We're happy to help at
                <a href="mailto:{settings.SUPPORT_EMAIL}" style="color:#B5543A;text-decoration:underline;">{settings.SUPPORT_EMAIL}</a>.
                <br>{SHOP_NAME} &middot; <a href="mailto:{settings.SUPPORT_EMAIL}" style="color:#B5543A;text-decoration:underline;">{settings.SUPPORT_EMAIL}</a>
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>"""
    return html


def _deliver_order_confirmation(order):
    subject = f"Thank you for your order #{order.id} - {SHOP_NAME}"
    email = EmailMultiAlternatives(
        subject=subject,
        body=build_plain_text_body(order),
        from_email=settings.DEFAULT_FROM_EMAIL,
        to=[order.shipping_email],
    )
    email.attach_alternative(build_html_body(order), "text/html")
    email.send()


def _deliver_and_log_errors(order_id):
    try:
        order = Order.objects.filter(pk=order_id).prefetch_related("items").first()
        if order is None:
            logger.error("Order %s not found; skipping confirmation email.", order_id)
            return
        _deliver_order_confirmation(order)
    except Exception:
        logger.exception(
            "Failed to send order confirmation email for order %s.", order_id
        )


def schedule_order_confirmation_email(order):
    """Queue the confirmation email so it is only sent once the DB transaction
    that created the order commits. Never raises and never affects the order."""
    transaction.on_commit(lambda: _deliver_and_log_errors(order.id))


# --- Owner-dashboard status-change emails ---------------------------------
#
# One customer email per staff-driven status that warrants one (pending and
# confirmed/"processing" are silent — the confirmation email already covers
# pending, and "processing" is an internal preparation step).

_STATUS_EMAIL_META = {
    "shipped": {
        "subject": "Your order is out for delivery #{id} - {shop}",
        "heading": "Your order is out for delivery",
        "intro": "Hi {name}, the courier is on the way with your order. Please keep your phone close in case they call.",
        "closing": "Not home right now? The courier will try again.",
    },
    "delivered": {
        "subject": "Your order has been delivered #{id} - {shop}",
        "heading": "Your order has been delivered",
        "intro": "Hi {name}, your order has been delivered. We hope you love it!",
        "closing": "How did we do? A review on the product page helps other shoppers like you.",
    },
    "cancelled": {
        "subject": "Your order has been cancelled #{id} - {shop}",
        "heading": "Your order has been cancelled",
        "intro": "Hi {name}, your order has been cancelled and will not be shipped.",
        "closing": (
            "If you have already paid, we will process your refund and "
            "confirm with you by email. If you think this was a mistake, "
            "please contact us and we'll sort it out."
        ),
    },
}


def _build_status_items_block(order):
    lines = []
    for item in order.items.all():
        lines.append(
            f"{item.quantity} x {item.product_name} "
            f"({item.size} / {item.color}) - {_format_naira(item.line_total)}"
        )
    return lines


def build_status_plain_text_body(order, new_status, meta):
    lines = [
        meta["intro"].format(name=order.shipping_name),
        "",
        f"Order number: #{order.id}",
        f"Order date: {_format_order_date(order)}",
        "",
        "Your items:",
        "",
    ]
    lines.extend(_build_status_items_block(order))
    lines.extend(
        [
            "",
            f"Total: {_format_naira(order.total)}",
            "",
            meta["closing"],
            "",
            "View your order:",
            f"{settings.FRONTEND_URL}/orders/{order.id}",
            "",
            f"Questions? We're happy to help at {settings.SUPPORT_EMAIL}.",
            "",
            SHOP_NAME,
            settings.SUPPORT_EMAIL,
        ]
    )
    return "\n".join(lines)


def build_status_email(order, new_status, meta):
    rows = []
    for item in order.items.all():
        rows.append(
            "<tr>"
            "<td style=\"padding:10px 0;border-bottom:1px solid #eee;color:#1F1F1F;font-size:14px;\">"
            f"{item.product_name}<br>"
            f"<span style=\"color:#8B847C;font-size:12px;\">Size {item.size} &middot; {item.color}</span>"
            "</td>"
            f"<td style=\"padding:10px 0;border-bottom:1px solid #eee;color:#1F1F1F;text-align:center;font-size:14px;\">{item.quantity}</td>"
            f"<td style=\"padding:10px 0;border-bottom:1px solid #eee;color:#1F1F1F;text-align:right;font-size:14px;\">{_format_naira(item.line_total)}</td>"
            "</tr>"
        )

    subject = meta["subject"].format(id=order.id, shop=SHOP_NAME)
    order_url = f"{settings.FRONTEND_URL}/orders/{order.id}"
    html = f"""\
<!DOCTYPE html>
<html>
<body style="margin:0;padding:0;background:#F0EDE8;font-family:Georgia,'Times New Roman',serif;color:#1F1F1F;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F0EDE8;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:100%;background:#FAF8F5;border-radius:12px;">
          <tr>
            <td style="padding:32px 40px 8px 40px;text-align:center;">
              <span style="font-size:20px;color:#B5543A;font-weight:bold;letter-spacing:1px;">{SHOP_NAME}</span>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 40px 0 40px;">
              <h1 style="margin:0 0 8px 0;font-size:24px;font-weight:normal;color:#1F1F1F;">{meta['heading']}</h1>
              <p style="margin:0;font-size:14px;line-height:22px;color:#5c564f;">{meta['intro'].format(name=order.shipping_name)}</p>
              <p style="margin:16px 0 0 0;font-size:14px;color:#5c564f;">
                Order <strong style="color:#1F1F1F;">#{order.id}</strong> &middot; {_format_order_date(order)}
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:24px 40px 0 40px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;">
                {"".join(rows)}
                <tr>
                  <td align="right" style="padding:10px 0 0 0;font-size:15px;">
                    <strong>Total&nbsp;&nbsp;{_format_naira(order.total)}</strong>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:20px 40px 0 40px;">
              <p style="margin:0;font-size:14px;line-height:22px;color:#5c564f;">{meta['closing']}</p>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 40px 0 40px;" align="center">
              <a href="{order_url}" style="display:inline-block;background:#B5543A;color:#ffffff;text-decoration:none;font-size:14px;padding:12px 28px;border-radius:6px;font-family:Arial,Helvetica,sans-serif;">View your order</a>
            </td>
          </tr>
          <tr>
            <td style="padding:24px 40px;">
              <p style="margin:0;border-top:1px solid #e5e0db;padding:16px 0;font-size:12px;line-height:20px;color:#8B847C;text-align:center;">
                Questions about your order? We're happy to help at
                <a href="mailto:{settings.SUPPORT_EMAIL}" style="color:#B5543A;text-decoration:underline;">{settings.SUPPORT_EMAIL}</a>.
                <br>{SHOP_NAME}
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>"""
    return html, subject


def _deliver_order_status_email(order_id, new_status):
    meta = _STATUS_EMAIL_META.get(new_status)
    if meta is None:
        return
    order = (
        Order.objects.filter(pk=order_id).prefetch_related("items").first()
    )
    if order is None:
        logger.error("Order %s not found; skipping status email.", order_id)
        return
    try:
        subject, html = build_status_email(order, new_status, meta)
        email = EmailMultiAlternatives(
            subject=subject,
            body=build_status_plain_text_body(order, new_status, meta),
            from_email=settings.DEFAULT_FROM_EMAIL,
            to=[order.shipping_email],
        )
        email.attach_alternative(html, "text/html")
        email.send()
    except Exception:
        logger.exception(
            "Failed to send '%s' status email for order %s.", new_status, order_id
        )


def schedule_order_status_email(order, new_status):
    """Queue the per-status customer email (shipped / delivered / cancelled)
    so it only sends once the status-change transaction commits. Never raises
    and never blocks or rolls back the status change."""
    if new_status not in _STATUS_EMAIL_META:
        return
    transaction.on_commit(lambda: _deliver_order_status_email(order.id, new_status))
