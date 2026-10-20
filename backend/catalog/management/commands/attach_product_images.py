"""
Attach the starter product pictures and publish products that have one.

    python manage.py attach_product_images --dry-run
    python manage.py attach_product_images

What it does:
- Looks for each expected picture in the source folder: exact filename first,
  then case-insensitive, then by the unique 14-digit timestamp in the name.
  If two files match one product, the command aborts (ambiguous mapping).
- Copies each found picture to media/products/<clean-name>.jpg (ASCII name),
  resized to at most 1200 px on the longest side and recompressed below
  400 KB, keeping the aspect ratio. Original files are never modified.
- Attaches the picture as the product's primary image (position 0) with the
  product name as alt text. Re-running is safe: an existing attachment with
  the same filename is skipped, nothing is duplicated.
- After attaching, every product that has at least one image is set active;
  products without any image stay hidden.
"""

import re
import shutil
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from PIL import Image

from catalog.models import Product, ProductImage

DEFAULT_SOURCE = Path(settings.BASE_DIR).parent / "frontend" / "public" / "images"

MAX_SIDE = 1200
MAX_BYTES = 400 * 1024

# expected original filename -> (product slug, clean media filename)
IMAGE_MAP = {
    "Model_wearing_satin_blouse_trousers_20261019073023.jpg": ("satin-draped-blouse", "satin-draped-blouse.jpg"),
    "Model_wearing_ribbed_t-shirt_20261019073052.jpg": ("ribbed-fitted-tee", "ribbed-fitted-tee.jpg"),
    "Model_wearing_linen_shirt_20261019073216.jpg": ("linen-button-shirt", "linen-button-shirt.jpg"),
    "Model_wearing_satin_slip_dress_20261019073938.jpg": ("satin-slip-midi-dress", "satin-slip-midi-dress.jpg"),
    "Model_wearing_rust-brown_dress_20261019074029.jpg": ("wrap-dress", "wrap-dress.jpg"),
    "Model_wearing_linen_shirt_dress_20261019074228.jpg": ("linen-shirt-dress", "linen-shirt-dress.jpg"),
    "Woman_modeling_tailored_trousers_20261019084937.jpg": ("wide-leg-tailored-trousers", "wide-leg-tailored-trousers.jpg"),
    "Woman_modeling_linen_trousers_20261019084959.jpg": ("linen-trousers", "linen-trousers.jpg"),
    "Woman_modeling_black_pleated_skirt_20261019074501.jpg": ("pleated-midi-skirt", "pleated-midi-skirt.jpg"),
    "Model_wearing_linen_blazer_outfit_20261019074538.jpg": ("linen-blazer", "linen-blazer.jpg"),
    "Model_wearing_black_coat_20261019074549.jpg": ("longline-coat", "longline-coat.jpg"),
    "Leather_belt_on_stone_surface_20261019074623.jpg": ("leather-belt", "leather-belt.jpg"),
    "Silk_scarf_geometric_print_20261019074633.jpg": ("silk-scarf", "silk-scarf.jpg"),
    "Black_leather_tote_bag_displayed_20261019074754.jpg": ("tote-bag", "tote-bag.jpg"),
    "Woman_wearing_corset_and_trousers_20261019085633.jpg": ("sculpted-corset-top", "sculpted-corset-top.jpg"),
}


class Command(BaseCommand):
    help = "Attach starter product pictures and activate products that have one."

    def add_arguments(self, parser):
        parser.add_argument(
            "--source", default=str(DEFAULT_SOURCE), help="Folder with the original pictures."
        )
        parser.add_argument(
            "--dry-run", action="store_true", help="Report matches without saving anything."
        )

    def handle(self, *args, **options):
        source = Path(options["source"])
        dry_run = options["dry_run"]
        if not source.is_dir():
            raise CommandError(f"Source folder does not exist: {source}")

        files = [f for f in source.iterdir() if f.is_file()]
        missing = []
        stats = {"attached": 0, "already_attached": 0, "repaired": 0, "activated": 0}

        for expected, (slug, clean_name) in IMAGE_MAP.items():
            product = Product.objects.filter(slug=slug).first()
            if product is None:
                self.stdout.write(self.style.WARNING(f"SKIP: product '{slug}' not in database."))
                continue
            match, how = self._match(files, expected)
            if match is None:
                missing.append((product.name, expected))
                self.stdout.write(f"MISSING: {product.name} <- {expected}")
                continue
            note = "" if how == "exact" else f" (matched by {how})"
            self.stdout.write(f"FOUND: {product.name} <- {match.name}{note}")

            media_path = Path(settings.MEDIA_ROOT) / "products" / clean_name
            if ProductImage.objects.filter(product=product, image=f"products/{clean_name}").exists():
                if not media_path.exists():
                    if dry_run:
                        self.stdout.write(
                            f"  [dry-run] DB row exists but file is missing: would re-write products/{clean_name}"
                        )
                    else:
                        self._write_processed(match, media_path)
                        self.stdout.write(f"  repaired (file was missing on disk): products/{clean_name}")
                    stats["repaired"] += 1
                else:
                    stats["already_attached"] += 1
                    self.stdout.write(f"  already attached: products/{clean_name}")
            elif dry_run:
                self.stdout.write(f"  [dry-run] would write {media_path.name} and attach it")
                stats["attached"] += 1
            else:
                self._write_processed(match, media_path)
                ProductImage.objects.create(
                    product=product,
                    image=f"products/{clean_name}",
                    alt_text=product.name,
                    position=0,
                )
                stats["attached"] += 1
                self.stdout.write(f"  attached: products/{clean_name}")

            if not dry_run and not product.is_active:
                product.is_active = True
                product.save(update_fields=["is_active", "updated_at"])
                stats["activated"] += 1
                self.stdout.write(f"  activated: {product.name}")

        for name, expected in missing:
            self.stdout.write(f"left hidden (no picture): {name}")

        self.stdout.write(
            f"SUMMARY - attached: {stats['attached']}; already attached: "
            f"{stats['already_attached']}; repaired: {stats['repaired']}; "
            f"activated: {stats['activated']}; missing: {len(missing)}"
        )
        if missing:
            self.stdout.write(self.style.WARNING("Some pictures are MISSING - those products stay hidden."))
        self.stdout.write(self.style.SUCCESS("Done."))

    def _match(self, files, expected):
        exact = [f for f in files if f.name == expected]
        if len(exact) == 1:
            return exact[0], "exact"
        if len(exact) > 1:
            raise CommandError(f"Ambiguous: multiple files named {expected}")
        ci = [f for f in files if f.name.lower() == expected.lower()]
        if len(ci) == 1:
            return ci[0], "case-insensitive"
        if len(ci) > 1:
            raise CommandError(f"Ambiguous: multiple files match {expected} case-insensitively")
        ts_match = re.search(r"\d{14}", expected)
        if ts_match:
            ts = ts_match.group(0)
            by_ts = [f for f in files if ts in f.name]
            if len(by_ts) == 1:
                return by_ts[0], "timestamp"
            if len(by_ts) > 1:
                raise CommandError(f"Ambiguous: multiple files contain timestamp {ts}")
        return None, "missing"

    def _write_processed(self, src, dest):
        dest.parent.mkdir(parents=True, exist_ok=True)
        with Image.open(src) as img:
            img = img.convert("RGB")
            img.thumbnail((MAX_SIDE, MAX_SIDE), Image.LANCZOS)
            for quality in (85, 80, 75, 70, 65, 60, 50, 40):
                tmp = dest.with_suffix(".tmp.jpg")
                img.save(tmp, "JPEG", quality=quality, optimize=True)
                if tmp.stat().st_size <= MAX_BYTES:
                    break
            shutil.move(str(tmp), str(dest))
