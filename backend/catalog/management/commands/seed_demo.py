"""
Seed the shop with an admin user, two categories and two products.

    python manage.py seed_demo --admin-email admin@example.com --admin-password X

Credentials only come from arguments, so nothing secret is committed to
source control.
"""

from django.core.management.base import BaseCommand
from django.db import transaction

from catalog.models import Category, Product, ProductVariant
from users.models import User

DEMO_CATEGORIES = [
    ("Corsets", "corsets"),
    ("Evening Glam", "evening-glam"),
]

DEMO_PRODUCTS = [
    {
        "category_slug": "corsets",
        "name": "Sculpted Corset Top",
        "slug": "sculpted-corset-top",
        "description": "A structured corset top that cinches the waist and adds instant polish to any outfit.",
        "price": "32500.00",
        "is_featured": True,
        "sizes": ["XS", "S", "M", "L"],
        "colors": ["Black", "Ruby"],
    },
    {
        "category_slug": "evening-glam",
        "name": "Silk Slip Dress",
        "slug": "silk-slip-dress",
        "description": "A bias-cut silk slip dress with an adjustable strap and a whisper-soft drape.",
        "price": "45000.00",
        "is_featured": False,
        "sizes": ["XS", "S", "M", "L", "XL"],
        "colors": ["Champagne"],
    },
]


def make_sku(product, color, size):
    return f"{product.slug[:20]}-{color[:3].lower()}-{size.lower()}"[:50]


class Command(BaseCommand):
    help = "Create the admin user and seed the two demo products"

    def add_arguments(self, parser):
        parser.add_argument("--admin-email", required=True)
        parser.add_argument("--admin-password", required=True)

    @transaction.atomic
    def handle(self, *args, **options):
        email = options["admin_email"].strip().lower()
        user, created = User.objects.get_or_create(
            email=email,
            defaults={"is_staff": True, "is_superuser": True, "first_name": "Admin"},
        )
        if created:
            user.set_password(options["admin_password"])
            user.save()
        else:
            user.set_password(options["admin_password"])
            user.is_staff = True
            user.is_superuser = True
            user.save()
            self.stdout.write(f"Admin {email} already existed - password reset.")

        for cat_name, cat_slug in DEMO_CATEGORIES:
            Category.objects.get_or_create(name=cat_name, slug=cat_slug)

        for spec in DEMO_PRODUCTS:
            product, created = Product.objects.get_or_create(
                slug=spec["slug"],
                defaults={
                    "category": Category.objects.get(slug=spec["category_slug"]),
                    "name": spec["name"],
                    "description": spec["description"],
                    "price": spec["price"],
                    "is_featured": spec["is_featured"],
                },
            )
            if not created:
                self.stdout.write(f"Product {spec['slug']} already exists - skipped.")
                continue
            for color in spec["colors"]:
                for size in spec["sizes"]:
                    ProductVariant.objects.get_or_create(
                        product=product,
                        size=size,
                        color=color,
                        defaults={
                            "sku": make_sku(product, color, size),
                            "stock_quantity": 20,
                        },
                    )

        self.stdout.write(self.style.SUCCESS("Seed complete."))
