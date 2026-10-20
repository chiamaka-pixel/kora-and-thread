"""
Load the starter catalog from catalog/sample_catalog.csv.

    python manage.py import_catalog --dry-run      # check without saving
    python manage.py import_catalog                # save
    python manage.py import_catalog --activate-all # also publish imported products

Rules:
- Categories are created if missing (matched by slug); --dry-run creates nothing.
- New products are created INACTIVE (hidden from the shop) unless
  --activate-all, so nothing appears in the shop without pictures.
- Existing products (e.g. Sculpted Corset Top) are never modified, except for
  the category slug mismatch: if an existing product sits alone in a category
  that the CSV replaces, it is moved to the CSV category and the emptied
  category is deleted.
- Variants are created only when missing (by product + size + color);
  stock_quantity is set to PLACEHOLDER value 10 and must be corrected.
- image_files is accepted in the CSV but ignored — images must be uploaded as
  real files, never invented.
"""

import csv
from decimal import Decimal, InvalidOperation

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from catalog.models import Category, Product, ProductVariant

DEFAULT_CSV = "catalog/sample_catalog.csv"


class Command(BaseCommand):
    help = "Import the starter catalog from sample_catalog.csv"

    def add_arguments(self, parser):
        parser.add_argument("--csv", default=DEFAULT_CSV, help="Path to the catalog CSV file.")
        parser.add_argument(
            "--dry-run", action="store_true", help="Check the CSV without saving anything."
        )
        parser.add_argument(
            "--activate-all",
            action="store_true",
            help="Mark every newly imported product active after the import.",
        )

    def handle(self, *args, **options):
        dry_run = options["dry_run"]
        activate = options["activate_all"]
        stats = {
            "categories_created": 0,
            "categories_deleted": 0,
            "products_created": 0,
            "products_kept_existing": 0,
            "products_hidden": 0,
            "products_activated": 0,
            "variants_created": 0,
        }
        created_categories = []
        moved_existing = []
        # In dry-run, "created" categories live here so repeated rows share them.
        pending_categories = {}
        rows = self._read_rows(options["csv"])

        if dry_run:
            self._import(rows, dry_run=True, activate=activate, stats=stats,
                         created_categories=created_categories, pending_categories=pending_categories,
                         moved_existing=moved_existing)
            self.stdout.write("[dry-run] nothing was saved.")
        else:
            with transaction.atomic():
                self._import(rows, dry_run=False, activate=activate, stats=stats,
                             created_categories=created_categories, pending_categories=pending_categories,
                             moved_existing=moved_existing)

        self._report(stats, created_categories, moved_existing)

    def _read_rows(self, csv_path):
        try:
            with open(csv_path, newline="", encoding="utf-8") as fh:
                return list(csv.DictReader(fh))
        except OSError as exc:
            raise CommandError(f"Could not read {csv_path}: {exc}") from exc

    def _import(self, rows, dry_run, activate, stats, created_categories, pending_categories, moved_existing):
        for row_num, row in enumerate(rows, start=2):
            name = (row.get("product_name") or "").strip()
            slug = (row.get("product_slug") or "").strip()
            if not name or not slug:
                raise CommandError(f"Row {row_num}: missing product_name or product_slug.")
            price = self._parse_price(row, row_num)
            sizes = [s.strip() for s in (row.get("sizes") or "").split(";") if s.strip()]
            colors = [c.strip() for c in (row.get("colors") or "").split(";") if c.strip()]
            if colors and not sizes:
                # Accessories: the "One size" value the Variant model allows.
                sizes = [ProductVariant.Size.ONE_SIZE]
            for size in sizes:
                try:
                    ProductVariant.Size(size)
                except ValueError:
                    raise CommandError(
                        f"Row {row_num}: size '{size}' is not allowed by the model. "
                        f"Allowed: {[choice[0] for choice in ProductVariant.Size.choices]}"
                    )
            category = self._category(row, row_num, dry_run, stats, created_categories, pending_categories)

            product = Product.objects.filter(slug=slug).first()
            if product is None:
                if dry_run:
                    stats["products_created"] += 1
                    if activate:
                        stats["products_activated"] += 1
                    else:
                        stats["products_hidden"] += 1
                    self.stdout.write(
                        f"[dry-run] would create product: {name} ({slug}, "
                        f"{'active' if activate else 'hidden'})"
                    )
                else:
                    product = Product.objects.create(
                        category=category, name=name, slug=slug,
                        description=(row.get("description") or "").strip(),
                        price=price, is_active=bool(activate),
                    )
                    stats["products_created"] += 1
                    if activate:
                        stats["products_activated"] += 1
                    else:
                        stats["products_hidden"] += 1
            else:
                stats["products_kept_existing"] += 1
                self._maybe_move_existing(product, row, dry_run, stats,
                                          created_categories, pending_categories, moved_existing)

            if colors:
                self._create_variants(product, row, colors, sizes, dry_run, stats)

    def _maybe_move_existing(self, product, row, dry_run, stats, created_categories, pending_categories, moved_existing):
        cat_slug = (row.get("category_slug") or "").strip()
        target = Category.objects.filter(slug=cat_slug).first()
        if target is None:
            target = pending_categories.get(cat_slug) or (
                self._category(row, 0, dry_run, stats, created_categories, pending_categories)
            )
        if product.category.slug == cat_slug:
            return
        old_category = product.category
        if old_category.products.exclude(pk=product.pk).exists():
            self.stdout.write(
                f"Kept {product.name} in '{old_category.name}' (category has other products)."
            )
            return
        if dry_run:
            moved_existing.append(f"{product.name}: '{old_category.name}' -> '{target.name}'")
            return
        product.category = target
        product.save(update_fields=["category", "updated_at"])
        old_category.delete()
        stats["categories_deleted"] += 1
        moved_existing.append(f"{product.name}: '{old_category.name}' -> '{target.name}'")

    def _create_variants(self, product, row, colors, sizes, dry_run, stats):
        code = (row.get("product_code") or "").strip()
        for color in colors:
            for size in sizes:
                sku = f"KT-{code}-{color.upper()}-{size}"
                if dry_run:
                    stats["variants_created"] += 1
                    self.stdout.write(f"[dry-run] would create variant {sku}")
                    continue
                variant, created = ProductVariant.objects.get_or_create(
                    product=product, size=size, color=color,
                    defaults={"sku": sku, "stock_quantity": 10},
                )
                if created:
                    stats["variants_created"] += 1
                else:
                    self.stdout.write(f"Variant already exists: {variant.sku}")

    def _category(self, row, row_num, dry_run, stats, created_categories, pending_categories=None):
        cat_name = (row.get("category_name") or "").strip()
        cat_slug = (row.get("category_slug") or "").strip()
        if not cat_name or not cat_slug:
            raise CommandError(f"Row {row_num}: missing category_name or category_slug.")
        if pending_categories is None:
            pending_categories = {}
        if cat_slug in pending_categories:
            return pending_categories[cat_slug]
        existing = Category.objects.filter(slug=cat_slug).first()
        if existing:
            return existing
        stats["categories_created"] += 1
        created_categories.append(cat_name)
        if dry_run:
            pending_categories[cat_slug] = Category(name=cat_name, slug=cat_slug)
            return pending_categories[cat_slug]
        pending_categories[cat_slug] = Category.objects.create(name=cat_name, slug=cat_slug)
        return pending_categories[cat_slug]

    def _parse_price(self, row, row_num):
        raw = (row.get("price") or "").strip()
        try:
            return Decimal(raw)
        except InvalidOperation:
            raise CommandError(f"Row {row_num}: invalid price '{raw}'.")

    def _report(self, stats, created_categories, moved_existing):
        self.stdout.write(
            "SUMMARY — categories created: {categories_created}; categories deleted: "
            "{categories_deleted}; products created: {products_created} (hidden: "
            "{products_hidden}, activated: {products_activated}); products kept as-is: "
            "{products_kept_existing}; variants created: {variants_created}".format(**stats)
        )
        self.stdout.write(
            "NOTE: variant stock_quantity (10 each) are PLACEHOLDERS - correct them."
        )
        if created_categories:
            self.stdout.write("new categories: " + ", ".join(sorted(set(created_categories))))
        for line in moved_existing:
            self.stdout.write("moved: " + line)
        self.stdout.write(self.style.SUCCESS("Import complete."))
