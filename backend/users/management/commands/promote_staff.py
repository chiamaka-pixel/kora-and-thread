from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError


class Command(BaseCommand):
    help = (
        "Grant (or, with --revoke, remove) staff access for a user so the "
        "shop owner can use the staff dashboard API without being made a "
        "developer superuser. Run from the Render/local shell: "
        "python manage.py promote_staff owner@example.com"
    )

    def add_arguments(self, parser):
        parser.add_argument("email", help="Email of the user (case-insensitive).")
        parser.add_argument(
            "--revoke",
            action="store_true",
            help="Remove staff access instead of granting it.",
        )

    def handle(self, *args, **options):
        User = get_user_model()
        email = options["email"].strip()

        try:
            user = User.objects.get(email__iexact=email)
        except User.DoesNotExist:
            raise CommandError(f"No user found with email '{email}'.")
        except User.MultipleObjectsReturned:
            raise CommandError(
                "Multiple users match this email case-insensitively. "
                "Fix the data or use the exact email casing."
            )

        if options["revoke"]:
            if not user.is_staff:
                self.stdout.write(self.style.WARNING(f"{email} already has no staff access."))
                return
            user.is_staff = False
            user.save(update_fields=["is_staff"])
            self.stdout.write(self.style.SUCCESS(f"Revoked staff access for {email}."))
            return

        if user.is_staff:
            self.stdout.write(self.style.WARNING(f"{email} already has staff access."))
            return

        user.is_staff = True
        user.save(update_fields=["is_staff"])
        self.stdout.write(self.style.SUCCESS(f"Granted staff access to {email}."))
