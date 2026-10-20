from datetime import timedelta

from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from catalog.models import ProductVariant

from ...models import Order


class Command(BaseCommand):
    help = (
        "Cancel pending orders that were never paid and are older than 30 "
        "minutes, restoring their reserved stock. Intended to run on a "
        "schedule (e.g. a cron job)."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--minutes",
            type=int,
            default=30,
            help="Age threshold in minutes (default: 30).",
        )

    def handle(self, *args, **options):
        minutes = options["minutes"]
        cutoff = timezone.now() - timedelta(minutes=minutes)
        cancelled = 0

        with transaction.atomic():
            stale_orders = (
                Order.objects.filter(
                    status=Order.Status.PENDING,
                    payment_status=Order.PaymentStatus.PENDING,
                    created_at__lt=cutoff,
                )
                .prefetch_related("items")
                .select_for_update()
                .order_by("id")
            )
            for order in stale_orders:
                for item in order.items.select_related("variant").select_for_update():
                    variant = ProductVariant.objects.select_for_update().get(
                        pk=item.variant_id
                    )
                    variant.stock_quantity += item.quantity
                    variant.save(update_fields=["stock_quantity"])

                order.status = Order.Status.CANCELLED
                order.payment_status = Order.PaymentStatus.FAILED
                order.save(update_fields=["status", "payment_status", "updated_at"])
                cancelled += 1

        self.stdout.write(self.style.SUCCESS(f"Cancelled {cancelled} stale order(s)."))
