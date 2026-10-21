"""One-time migration command: push every locally stored media file to the
configured cloud storage (S3-compatible, e.g. AWS S3 or Cloudflare R2)."""

from pathlib import Path

from django.conf import settings
from django.core.files.base import File
from django.core.files.storage import default_storage
from django.core.management.base import BaseCommand, CommandError


def _storage_key(path, media_root):
    """Storage names must use forward slashes, never OS separators: R2/S3
    reject or mangle keys containing Windows backslashes."""
    rel = path.relative_to(media_root).as_posix()
    return rel.replace("\\", "/")


class Command(BaseCommand):
    help = (
        "Upload every file from the local backend/media/ folder to the default "
        "(cloud) storage backend, skipping files that already exist there."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--dry-run",
            action="store_true",
            help="Report what would be uploaded without uploading anything.",
        )

    def handle(self, *args, **options):
        if not getattr(settings, "USE_CLOUD_MEDIA", False):
            raise CommandError(
                "Cloud media storage is not configured. Set AWS_ACCESS_KEY_ID, "
                "AWS_SECRET_ACCESS_KEY and AWS_STORAGE_BUCKET_NAME (plus optional "
                "AWS_S3_ENDPOINT_URL, AWS_S3_CUSTOM_DOMAIN, AWS_S3_REGION_NAME) in "
                "the environment, then run this command again."
            )

        media_root = Path(settings.MEDIA_ROOT)
        if not media_root.is_dir():
            raise CommandError(f"Local media folder does not exist: {media_root}")

        dry_run = options["dry_run"]
        files = sorted(p for p in media_root.rglob("*") if p.is_file())
        self.stdout.write(f"{len(files)} local file(s) under {media_root}")

        uploaded, skipped, failed = 0, 0, 0
        for path in files:
            rel = _storage_key(path, media_root)
            if default_storage.exists(rel):
                skipped += 1
                self.stdout.write(f"  skipped (already in storage): {rel}")
                continue
            if dry_run:
                uploaded += 1
                self.stdout.write(f"  [dry-run] would upload: {rel}")
                continue
            try:
                with path.open("rb") as fh:
                    default_storage.save(rel, File(fh))
                uploaded += 1
                self.stdout.write(f"  uploaded: {rel}")
            except Exception as exc:  # storage/network errors per file
                failed += 1
                self.stdout.write(self.style.ERROR(f"  FAILED: {rel} ({exc})"))

        self.stdout.write(
            f"SUMMARY - uploaded: {uploaded}; skipped: {skipped}; failed: {failed}"
        )
        if failed:
            self.stdout.write(self.style.WARNING("Some files failed - see FAILED lines above."))
        self.stdout.write(self.style.SUCCESS("Done."))
