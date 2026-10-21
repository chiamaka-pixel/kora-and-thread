from decimal import Decimal
import io
import os
import shutil
import tempfile
from io import StringIO
from datetime import timedelta
from pathlib import PurePath, PureWindowsPath
from django.core.files.base import File
from django.core.files.storage import Storage, default_storage
from django.core.management import call_command
from django.core.management.base import CommandError
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from django.contrib.auth import get_user_model
from PIL import Image
from rest_framework.test import APIClient
from rest_framework import status

from catalog.models import Category, Product, ProductImage, ProductVariant


class CatalogFilterTestCase(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.category1 = Category.objects.create(name="T-Shirts", slug="t-shirts")
        self.category2 = Category.objects.create(name="Hoodies", slug="hoodies")

        self.product1 = Product.objects.create(
            category=self.category1,
            name="Red T-Shirt",
            slug="red-t-shirt",
            price=Decimal("29.99"),
            is_active=True,
        )
        self.product2 = Product.objects.create(
            category=self.category1,
            name="Blue T-Shirt",
            slug="blue-t-shirt",
            price=Decimal("34.99"),
            is_active=True,
        )
        self.product3 = Product.objects.create(
            category=self.category2,
            name="Black Hoodie",
            slug="black-hoodie",
            price=Decimal("59.99"),
            is_active=True,
        )
        self.inactive_product = Product.objects.create(
            category=self.category1,
            name="Inactive Product",
            slug="inactive-product",
            price=Decimal("19.99"),
            is_active=False,
        )

        ProductVariant.objects.create(product=self.product1, size="M", color="Red", sku="RED-M", stock_quantity=10)
        ProductVariant.objects.create(product=self.product1, size="L", color="Red", sku="RED-L", stock_quantity=5)
        ProductVariant.objects.create(product=self.product2, size="M", color="Blue", sku="BLUE-M", stock_quantity=8)
        ProductVariant.objects.create(product=self.product3, size="L", color="Black", sku="BLACK-L", stock_quantity=3)

    def test_list_products(self):
        response = self.client.get("/api/products/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data["results"]), 3)

    def test_inactive_product_not_in_list(self):
        response = self.client.get("/api/products/")
        slugs = [p["slug"] for p in response.data["results"]]
        self.assertNotIn("inactive-product", slugs)

    def test_filter_by_category(self):
        response = self.client.get("/api/products/?category=t-shirts")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data["results"]), 2)
        for p in response.data["results"]:
            self.assertEqual(p["category"]["slug"], "t-shirts")

    def test_filter_by_price_min(self):
        response = self.client.get("/api/products/?min_price=30")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data["results"]), 2)
        for p in response.data["results"]:
            self.assertGreaterEqual(Decimal(p["price"]), Decimal("30"))

    def test_filter_by_price_max(self):
        response = self.client.get("/api/products/?max_price=30")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data["results"]), 1)
        self.assertEqual(response.data["results"][0]["slug"], "red-t-shirt")

    def test_search_by_name(self):
        response = self.client.get("/api/products/?search=Red")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data["results"]), 1)
        self.assertEqual(response.data["results"][0]["slug"], "red-t-shirt")

    def test_ordering_by_price_asc(self):
        response = self.client.get("/api/products/?ordering=price")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        prices = [Decimal(p["price"]) for p in response.data["results"]]
        self.assertEqual(prices, sorted(prices))

    def test_ordering_by_price_desc(self):
        response = self.client.get("/api/products/?ordering=-price")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        prices = [Decimal(p["price"]) for p in response.data["results"]]
        self.assertEqual(prices, sorted(prices, reverse=True))

    def test_ordering_by_created_at_desc(self):
        self.product1.created_at -= timedelta(days=4)
        self.product1.save()
        self.product2.created_at -= timedelta(days=2)
        self.product2.save()
        response = self.client.get("/api/products/?ordering=-created_at")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        slugs = [p["slug"] for p in response.data["results"]]
        self.assertEqual(slugs, ["black-hoodie", "blue-t-shirt", "red-t-shirt"])

    def test_filter_by_is_featured(self):
        self.product3.is_featured = True
        self.product3.save()
        response = self.client.get("/api/products/?is_featured=true")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data["results"]), 1)
        self.assertEqual(response.data["results"][0]["slug"], "black-hoodie")

        response = self.client.get("/api/products/?featured=true")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data["results"]), 1)

    def test_product_detail(self):
        response = self.client.get(f"/api/products/{self.product1.slug}/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["slug"], "red-t-shirt")
        self.assertEqual(len(response.data["variants"]), 2)

    def test_categories_list(self):
        response = self.client.get("/api/categories/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 2)

    def test_price_ordering_is_stable_with_ties(self):
        """Equal prices resolve by id so paginated pages never shuffle."""
        Product.objects.filter(category=self.category1).delete()
        p1 = Product.objects.create(
            category=self.category1, name="A Tie", slug="a-tie",
            price=Decimal("30.00"), is_active=True,
        )
        p2 = Product.objects.create(
            category=self.category1, name="B Tie", slug="b-tie",
            price=Decimal("30.00"), is_active=True,
        )
        response = self.client.get("/api/products/?ordering=price")
        slugs = [p["slug"] for p in response.data["results"]]
        self.assertEqual(slugs, sorted(slugs))  # id tiebreak: deterministic
        first = self.client.get("/api/products/?ordering=price").data["results"][0]["slug"]
        self.assertEqual(first, slugs[0])

    def test_hidden_categories_still_listed(self):
        """Categories of hidden products remain listed (products are filtered separately)."""
        self.product2.is_active = False
        self.product2.save()
        response = self.client.get("/api/categories/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 2)


CSV_HEADER = (
    "category_name,category_slug,product_name,product_slug,product_code,price,"
    "description,sizes,colors,image_files\n"
)


def write_temp_csv(rows):
    """rows: list of comma-joined strings without the header."""
    fh = tempfile.NamedTemporaryFile(
        mode="w", suffix=".csv", delete=False, newline="", encoding="utf-8"
    )
    fh.write(CSV_HEADER)
    fh.write("\n".join(rows) + "\n")
    fh.close()
    return fh.name


class ImportCatalogCommandTestCase(TestCase):
    def tearDown(self):
        path = getattr(self, "_csv_path", None)
        if path and os.path.exists(path):
            os.unlink(path)

    def _call(self, *args, csv_rows):
        self._csv_path = write_temp_csv(csv_rows)
        call_command("import_catalog", "--csv", self._csv_path, *args)

    def test_dry_run_creates_nothing(self):
        row = "Tops,tops,Test Tee,test-tee,TTT,12000.00,desc,S;M,Black;Ivory,"
        self._call("--dry-run", csv_rows=[row])
        self.assertEqual(Category.objects.count(), 0)
        self.assertEqual(Product.objects.count(), 0)
        self.assertEqual(ProductVariant.objects.count(), 0)

    def test_new_products_hidden_with_placeholder_variants(self):
        row = "Tops,tops,Test Tee,test-tee,TTT,12000.00,desc,S;M,Black;Ivory,"
        self._call(csv_rows=[row])
        category = Category.objects.get(slug="tops")
        product = Product.objects.get(slug="test-tee")
        self.assertEqual(product.category, category)
        self.assertEqual(product.price, Decimal("12000.00"))
        self.assertFalse(product.is_active)
        variants = product.variants.all()
        self.assertEqual(variants.count(), 4)
        self.assertCountEqual(
            [v.sku for v in variants],
            ["KT-TTT-BLACK-S", "KT-TTT-BLACK-M", "KT-TTT-IVORY-S", "KT-TTT-IVORY-M"],
        )
        self.assertTrue(all(v.stock_quantity == 10 for v in variants))

    def test_command_reports_placeholder_stock(self):
        row = "Tops,tops,Test Tee,test-tee,TTT,12000.00,desc,S,Black,"
        self._csv_path = write_temp_csv([row])
        buf = StringIO()
        call_command("import_catalog", "--csv", self._csv_path, stdout=buf)
        self.assertIn("PLACEHOLDERS", buf.getvalue())

    def test_activate_all_flag_publishes_new_products(self):
        row = "Tops,tops,Test Tee,test-tee,TTT,12000.00,desc,S,Black,"
        self._call("--activate-all", csv_rows=[row])
        product = Product.objects.get(slug="test-tee")
        self.assertTrue(product.is_active)

    def test_idempotent_second_run_creates_no_duplicates(self):
        row = "Tops,tops,Test Tee,test-tee,TTT,12000.00,desc,S;M,Black;Ivory,"
        self._call(csv_rows=[row])
        self._call(csv_rows=[row])
        self.assertEqual(Product.objects.count(), 1)
        self.assertEqual(ProductVariant.objects.count(), 4)

    def test_existing_product_moved_alone_category_deleted(self):
        odd = Category.objects.create(name="Odd", slug="odd")
        product = Product.objects.create(
            category=odd, name="Keep Me", slug="keep-me", price=Decimal("10.00")
        )
        ProductVariant.objects.create(
            product=product, size="M", color="Red", sku="KM-M", stock_quantity=7
        )
        row = "Tops,tops,Keep Me,keep-me,KM,10.00,desc,S,Black,"
        self._call(csv_rows=[row])
        product.refresh_from_db()
        self.assertEqual(product.category.slug, "tops")
        self.assertEqual(product.price, Decimal("10.00"))  # untouched price
        self.assertFalse(Category.objects.filter(slug="odd").exists())
        variant = product.variants.filter(sku="KM-M").first()
        self.assertIsNotNone(variant)
        self.assertEqual(variant.stock_quantity, 7)  # variant untouched, no dupes

    def test_existing_product_not_moved_when_old_category_has_products(self):
        odd = Category.objects.create(name="Odd", slug="odd")
        Product.objects.create(
            category=odd, name="Stay Put", slug="stay-put", price=Decimal("10.00")
        )
        other = Product.objects.create(
            category=odd, name="Sibling", slug="sibling", price=Decimal("10.00")
        )
        row = "Tops,tops,Stay Put,stay-put,SP,10.00,desc,S,Black,"
        self._call(csv_rows=[row])
        self.assertTrue(Product.objects.filter(slug="sibling", category=odd).exists())
        self.assertTrue(Category.objects.filter(slug="odd").exists())

    def test_invalid_size_rejected(self):
        row = "Tops,tops,Test Tee,test-tee,TTT,12000.00,desc,3XL,Black,"
        with self.assertRaises(CommandError) as ctx:
            self._call(csv_rows=[row])
        self.assertIn("not allowed by the model", str(ctx.exception))
        self.assertEqual(Product.objects.count(), 0)

    def test_accessories_default_to_one_size(self):
        row = "Accessories,accessories,Test Belt,test-belt,TB,9500.00,desc,,Black;Ivory,"
        self._call(csv_rows=[row])
        product = Product.objects.get(slug="test-belt")
        sizes = {v.size for v in product.variants.all()}
        self.assertEqual(sizes, {"OS"})
        self.assertEqual(product.variants.count(), 2)

    def test_bad_price_rejected(self):
        row = "Tops,tops,Test Tee,test-tee,TTT,cheap,desc,S,Black,"
        with self.assertRaises(CommandError):
            self._call(csv_rows=[row])

def _make_test_jpg(path, width=800, height=600):
    img = Image.new("RGB", (width, height), color=(200, 180, 160))
    img.save(path, "JPEG", quality=90)


def _make_source_dir():
    source = tempfile.mkdtemp()
    return source


def _jpeg_file(name, color=(120, 90, 60)):
    buf = io.BytesIO()
    Image.new("RGB", (80, 80), color=color).save(buf, "JPEG")
    return SimpleUploadedFile(name, buf.getvalue(), content_type="image/jpeg")


_CATEGORY_MEDIA_ROOT = tempfile.mkdtemp()


@override_settings(MEDIA_ROOT=_CATEGORY_MEDIA_ROOT)
class CategoryImageTestCase(TestCase):
    """The category API resolves an image: own upload wins, then the best
    active product image; hidden products and image-less categories -> None."""

    @classmethod
    def tearDownClass(cls):
        shutil.rmtree(_CATEGORY_MEDIA_ROOT, ignore_errors=True)
        super().tearDownClass()

    def setUp(self):
        self.client = APIClient()

    def _category(self, slug, with_image=False):
        category = Category.objects.create(name=slug.title(), slug=slug)
        if with_image:
            category.image = _jpeg_file(f"{slug}.jpg")
            category.save()
        return category

    def _product(self, category, name, active=True, with_image=True, featured=False):
        product = Product.objects.create(
            category=category, name=name, slug=name.lower(),
            price=Decimal("100.00"), is_active=active, is_featured=featured,
        )
        if with_image:
            ProductImage.objects.create(
                product=product, image=_jpeg_file(f"{name.lower()}.jpg"), position=0
            )
        return product

    def test_null_when_nothing(self):
        self._category("empty")
        response = self.client.get("/api/categories/")
        data = {c["slug"]: c["image"] for c in response.json()}
        self.assertIsNone(data["empty"])

    def test_falls_back_to_active_product_image(self):
        category = self._category("tops")
        self._product(category, "Test Tee")
        response = self.client.get("/api/categories/")
        data = {c["slug"]: c["image"] for c in response.json()}
        self.assertIn("products/test_tee.jpg", data["tops"])
        self.assertTrue(data["tops"].startswith("http://testserver/media/products/test_tee"))

    def test_ignores_inactive_products(self):
        category = self._category("skirts")
        self._product(category, "Hidden Skirt", active=False, with_image=True)
        response = self.client.get("/api/categories/")
        data = {c["slug"]: c["image"] for c in response.json()}
        self.assertIsNone(data["skirts"])

    def test_featured_product_preferred(self):
        category = self._category("bestof")
        self._product(category, "Plain Tee")
        self._product(category, "Star Tee", featured=True)
        response = self.client.get("/api/categories/")
        data = {c["slug"]: c["image"] for c in response.json()}
        self.assertIn("products/star_tee.jpg", data["bestof"])


_ATTACH_MEDIA_ROOT = tempfile.mkdtemp()


@override_settings(MEDIA_ROOT=_ATTACH_MEDIA_ROOT)
class AttachProductImagesCommandTestCase(TestCase):
    TOTE_SOURCE = "Black_leather_tote_bag_displayed_20261019074754.jpg"

    @classmethod
    def tearDownClass(cls):
        shutil.rmtree(_ATTACH_MEDIA_ROOT, ignore_errors=True)
        super().tearDownClass()

    def setUp(self):
        self.category = Category.objects.create(name="Accessories", slug="accessories")
        self.product = Product.objects.create(
            category=self.category, name="Tote Bag", slug="tote-bag",
            price=Decimal("18000.00"), is_active=False,
        )
        self.source = _make_source_dir()

    def tearDown(self):
        img_path = os.path.join(self.source, self.TOTE_SOURCE)
        if os.path.exists(img_path):
            os.unlink(img_path)
        os.rmdir(self.source)

    def _run(self, *args):
        out = StringIO()
        call_command("attach_product_images", "--source", self.source, *args, stdout=out)
        return out.getvalue()

    def test_attaches_scaled_image_and_activates(self):
        _make_test_jpg(os.path.join(self.source, self.TOTE_SOURCE), width=1600, height=1200)
        self._run()
        entry = ProductImage.objects.get(product=self.product)
        self.assertEqual(entry.image.name, "products/tote-bag.jpg")
        self.assertEqual(entry.alt_text, "Tote Bag")
        img = Image.open(entry.image.path)
        self.assertLessEqual(max(img.size), 1200)
        self.assertLess(os.path.getsize(entry.image.path), 400 * 1024)
        self.product.refresh_from_db()
        self.assertTrue(self.product.is_active)

    def test_dry_run_changes_nothing(self):
        _make_test_jpg(os.path.join(self.source, self.TOTE_SOURCE))
        out = self._run("--dry-run")
        self.assertIn("would write", out)
        self.assertEqual(ProductImage.objects.count(), 0)
        self.assertFalse(Product.objects.get(slug="tote-bag").is_active)

    def test_missing_picture_keeps_product_hidden(self):
        out = self._run()
        self.assertIn("MISSING", out)
        self.assertEqual(ProductImage.objects.count(), 0)
        self.assertFalse(Product.objects.get(slug="tote-bag").is_active)

    def test_rerun_is_idempotent(self):
        _make_test_jpg(os.path.join(self.source, self.TOTE_SOURCE))
        self._run()
        self._run()
        self.assertEqual(ProductImage.objects.count(), 1)
        out = self._run()
        self.assertIn("already attached", out)
        self.assertEqual(ProductImage.objects.count(), 1)

    def test_repairs_missing_media_file(self):
        _make_test_jpg(os.path.join(self.source, self.TOTE_SOURCE))
        self._run()
        entry = ProductImage.objects.get(product=self.product)
        os.unlink(entry.image.path)
        out = self._run()
        self.assertIn("repaired", out)
        self.assertTrue(os.path.exists(entry.image.path))
        self.assertEqual(ProductImage.objects.count(), 1)
        self.product.refresh_from_db()
        self.assertTrue(self.product.is_active)

    def test_dry_run_reports_repair_without_writing(self):
        _make_test_jpg(os.path.join(self.source, self.TOTE_SOURCE))
        self._run()
        path = ProductImage.objects.get(product=self.product).image.path
        os.unlink(path)
        out = self._run("--dry-run")

_MEDIA_TMP_ROOT = tempfile.mkdtemp()


class FakeCloudStorage(Storage):
    """In-memory stand-in for S3Storage; never touches real buckets or files.
    Acts as a tripwire: storage keys containing backslashes are rejected the
    way Cloudflare R2 / S3 behave (HeadObject 400)."""

    def __init__(self):
        self.objects = {}

    def _open(self, name, mode="rb"):
        return File(io.BytesIO(self.objects[name]))

    def _save(self, name, content):
        if "\\" in name:
            raise ValueError(f"storage key must use forward slashes: {name!r}")
        self.objects[name] = content.read()
        return name

    def exists(self, name):
        if "\\" in name:
            raise ValueError(f"storage key must use forward slashes: {name!r}")
        return name in self.objects

    def url(self, name):
        return f"https://cdn.example.com/media/{name}"


@override_settings(
    MEDIA_ROOT=_MEDIA_TMP_ROOT,
    USE_CLOUD_MEDIA=True,
    STORAGES={"default": {"BACKEND": "catalog.tests.FakeCloudStorage"}},
)
class CloudMediaTestCase(TestCase):
    """Cloud mode: uploads go to the configured storage and both storage and
    API image URLs are absolute https links on the custom domain."""

    @classmethod
    def tearDownClass(cls):
        shutil.rmtree(_MEDIA_TMP_ROOT, ignore_errors=True)
        super().tearDownClass()

    def setUp(self):
        # The fake storage instance persists across tests in the class.
        default_storage.objects.clear()
        self.client = APIClient(HTTP_HOST="127.0.0.1")
        category = Category.objects.create(name="Bags", slug="bags")
        product = Product.objects.create(
            category=category, name="Bag", slug="bag", price=Decimal("1.00"), is_active=True
        )
        ProductImage.objects.create(
            product=product, image=SimpleUploadedFile("bag.jpg", b"fakejpg"), alt_text="Bag"
        )

    def test_model_field_url_is_absolute_cloud_url(self):
        entry = ProductImage.objects.first()
        self.assertEqual(entry.image.url, "https://cdn.example.com/media/products/bag.jpg")
        self.assertIn("products/bag.jpg", default_storage.objects)

    def test_api_returns_full_cloud_url(self):
        response = self.client.get("/api/products/bag/")
        self.assertEqual(
            response.data["primary_image"], "https://cdn.example.com/media/products/bag.jpg"
        )

    def test_upload_local_media_uploads_once_then_skips(self):
        products_dir = os.path.join(_MEDIA_TMP_ROOT, "products")
        os.makedirs(products_dir, exist_ok=True)
        with open(os.path.join(products_dir, "loose.jpg"), "wb") as fh:
            fh.write(b"localjpg")
        out_first = StringIO()
        call_command("upload_local_media", stdout=out_first)
        out_second = StringIO()
        call_command("upload_local_media", stdout=out_second)
        self.assertIn("uploaded: 1", out_first.getvalue())
        self.assertIn("skipped: 0", out_first.getvalue())
        self.assertIn("uploaded: 0", out_second.getvalue())
        self.assertIn("skipped: 1", out_second.getvalue())
        self.assertIn("products/loose.jpg", default_storage.objects)


_LOCAL_MEDIA_TMP_ROOT = tempfile.mkdtemp()


@override_settings(MEDIA_ROOT=_LOCAL_MEDIA_TMP_ROOT, USE_CLOUD_MEDIA=False)
class LocalMediaTestCase(TestCase):
    """Local mode (default dev behavior): uploads land on disk under MEDIA_ROOT
    and the API returns absolute URLs on the local media path."""

    @classmethod
    def tearDownClass(cls):
        shutil.rmtree(_LOCAL_MEDIA_TMP_ROOT, ignore_errors=True)
        super().tearDownClass()

    def setUp(self):
        self.client = APIClient(HTTP_HOST="127.0.0.1")
        category = Category.objects.create(name="Scarves", slug="scarves")
        product = Product.objects.create(
            category=category, name="Scarf", slug="scarf", price=Decimal("1.00"), is_active=True
        )
        ProductImage.objects.create(
            product=product, image=SimpleUploadedFile("scarf.jpg", b"fakejpg"), alt_text="Scarf"
        )

    def test_local_upload_lands_on_disk_with_absolute_api_url(self):
        entry = ProductImage.objects.first()
        self.assertTrue(os.path.exists(entry.image.path))
        response = self.client.get("/api/products/scarf/")
        primary = response.data["primary_image"]
        self.assertTrue(primary.startswith("http://127.0.0.1/media/products/scarf.jpg"))

    def test_upload_local_media_refuses_without_cloud_config(self):
        with self.assertRaises(CommandError):
            call_command("upload_local_media", stdout=StringIO())


class WindowsPathstorageKeyTestCase(TestCase):
    """upload_local_media must hand storage keys with forward slashes even on
    Windows paths (backslashes make R2/S3 return HeadObject 400)."""

    def test_storage_key_from_windows_style_path_uses_forward_slashes(self):
        from catalog.management.commands.upload_local_media import _storage_key

        media_root = PureWindowsPath("C:\\backend\\media")
        path = PureWindowsPath("C:\\backend\\media\\products\\tote-bag.jpg")
        self.assertEqual(_storage_key(path, media_root), "products/tote-bag.jpg")

    def test_storage_key_also_normalizes_local_paths_on_posix(self):
        from catalog.management.commands.upload_local_media import _storage_key

        name = _storage_key(PurePath("/tmp/media/products/x.jpg"), PurePath("/tmp/media"))
        self.assertEqual(name, "products/x.jpg")

    def test_fake_storage_rejects_backslash_names(self):
        storage = FakeCloudStorage()
        with self.assertRaises(ValueError):
            storage.exists("products\\tote-bag.jpg")
        with self.assertRaises(ValueError):
            storage._save("products\\tote-bag.jpg", File(io.BytesIO(b"nope")))
