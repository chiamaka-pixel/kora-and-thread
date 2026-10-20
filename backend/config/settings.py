"""
Django settings for config project.

Everything that differs between local development and production is read from
environment variables (see .env.example). Sensible insecure defaults keep local
development zero-config: an in-memory SQLite database and debug on.
"""

import secrets
from datetime import timedelta
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent

load_dotenv(BASE_DIR / ".env")

import os  # noqa: E402


def _env_bool(name, default=None):
    value = os.getenv(name)
    if value is None:
        return default
    return value.strip().lower() in ("1", "true", "yes", "on")


def _env_list(name, default=None):
    value = os.getenv(name)
    if value is None or not value.strip():
        return default if default is not None else []
    return [item.strip() for item in value.split(",") if item.strip()]


def _env_int(name, default):
    try:
        return int(os.getenv(name, "").strip())
    except (TypeError, ValueError):
        return default


# SECURITY WARNING: never commit a real secret. In development a random key is
# generated per-process (sessions reset on restart); production MUST set it via
# the DJANGO_SECRET_KEY environment variable — booting without one fails fast.
SECRET_KEY = os.getenv("DJANGO_SECRET_KEY")
DEBUG = _env_bool("DJANGO_DEBUG", default=False)

if not SECRET_KEY:
    if DEBUG:
        SECRET_KEY = "".join(
            secrets.choice("abcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*(-_=+)") for _ in range(64)
        )
    else:
        raise RuntimeError(
            "DJANGO_SECRET_KEY is not set. In production (DJANGO_DEBUG off) it must "
            "be provided via the environment, e.g. `python -c "
            "\"import secrets; print(secrets.token_urlsafe(64))\"`."
        )

# 127.0.0.1 "testserver" allowance was removed; the test runner supplies its
# extra hosts itself. Production must set DJANGO_ALLOWED_HOSTS.
LOCAL_HOSTS = ["localhost", "127.0.0.1"]
_env_hosts = _env_list("DJANGO_ALLOWED_HOSTS")
if _env_hosts:
    ALLOWED_HOSTS = _env_hosts
elif DEBUG:
    ALLOWED_HOSTS = LOCAL_HOSTS
else:
    raise RuntimeError(
        "DJANGO_ALLOWED_HOSTS is not set. In production (DJANGO_DEBUG off) it must "
        "be provided via the environment as a comma-separated host list."
    )


# Application definition

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "django_filters",
    "rest_framework",
    "corsheaders",
    "whitenoise.runserver_nostatic",
    # Local apps
    "users",
    "catalog",
    "cart",
    "orders",
    "engagement",
]

AUTH_USER_MODEL = "users.User"

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"


# Database
# Supports a full DATABASE_URL first, otherwise the DB_* variables (PostgreSQL),
# and falls back to a local SQLite file so the project always boots without env.

DATABASE_URL = os.getenv("DATABASE_URL")

if DATABASE_URL:
    import dj_database_url

    # External serverless Postgres (e.g. Neon): short connection lifetime and
    # health checks so a sleeping database reconnects cleanly. SSL is required
    # by default (Neon) and can be relaxed only explicitly via DB_SSL_REQUIRE.
    conn_max_age = _env_int("DB_CONN_MAX_AGE", 60)
    ssl_required = _env_bool("DB_SSL_REQUIRE", True)
    db_config = dj_database_url.parse(
        DATABASE_URL, conn_max_age=conn_max_age, ssl_require=ssl_required
    )
    if db_config["ENGINE"] == "django.db.backends.sqlite3" and db_config["NAME"] != ":memory:":
        # Normalize sqlite paths (handles Windows drive letters, e.g. sqlite:///C:/data/db.sqlite3)
        db_config = {**db_config, "NAME": str(Path(db_config["NAME"]).expanduser())}
    db_config["CONN_HEALTH_CHECKS"] = True
    DATABASES = {"default": db_config}
elif os.getenv("DB_NAME"):
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.postgresql",
            "NAME": os.getenv("DB_NAME"),
            "USER": os.getenv("DB_USER"),
            "PASSWORD": os.getenv("DB_PASSWORD"),
            "HOST": os.getenv("DB_HOST", "localhost"),
            "PORT": os.getenv("DB_PORT", "5432"),
        }
    }
else:
    if not DEBUG:
        raise RuntimeError(
            "No database configured. Set DATABASE_URL (or the DB_* variables) in the "
            "environment; the file-based SQLite fallback is only available while "
            "DJANGO_DEBUG is on."
        )
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": BASE_DIR / "db.sqlite3",
        }
    }

# Password validation

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]


# Internationalization

LANGUAGE_CODE = "en-us"
TIME_ZONE = "UTC"
USE_I18N = True
USE_TZ = True


# Static files (whitenoise serves them in production)

STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"

STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    "staticfiles": {
        "BACKEND": (
            "whitenoise.storage.CompressedManifestStaticFilesStorage"
            if not DEBUG
            else "django.contrib.staticfiles.storage.StaticFilesStorage"
        )
    },
}


# Production security hardening. All off by default so local dev over plain
# HTTP keeps working; DEPLOYMENT_CHECKLIST.md documents the production values.

SECURE_SSL_REDIRECT = _env_bool("DJANGO_SECURE_SSL_REDIRECT", default=False)

if _env_bool("DJANGO_SECURE_PROXY_SSL_HEADER", default=False):
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")

SECURE_HSTS_SECONDS = _env_int("DJANGO_SECURE_HSTS_SECONDS", 0)
SECURE_HSTS_INCLUDE_SUBDOMAINS = _env_bool("DJANGO_SECURE_HSTS_INCLUDE_SUBDOMAINS", SECURE_HSTS_SECONDS > 0)
SECURE_HSTS_PRELOAD = _env_bool("DJANGO_SECURE_HSTS_PRELOAD", SECURE_HSTS_SECONDS > 0)

SESSION_COOKIE_SECURE = _env_bool("DJANGO_SECURE_COOKIES", SECURE_SSL_REDIRECT)
CSRF_COOKIE_SECURE = _env_bool("DJANGO_SECURE_COOKIES", SECURE_SSL_REDIRECT)

if _env_bool("DJANGO_SECURE_HEADERS", SECURE_SSL_REDIRECT):
    SECURE_BROWSER_XSS_FILTER = True
    X_FRAME_OPTIONS = "DENY"
    SECURE_CONTENT_TYPE_NOSNIFF = True


# Media files (local vs cloud storage).
# Local (development default): files under backend/media/, served by Django
# while DEBUG. Cloud (production): when the three required AWS_* variables are
# set (credentials + bucket), every media upload goes to the configured S3-
# compatible bucket (AWS S3, Cloudflare R2, etc. via AWS_S3_ENDPOINT_URL).
# Optionally AWS_S3_CUSTOM_DOMAIN points to the public URL that serves the
# bucket; otherwise the default bucket endpoint is used to build MEDIA_URL.

MEDIA_ROOT = BASE_DIR / "media"
MEDIA_URL = "/media/"

_cloud_media_required = ("AWS_ACCESS_KEY_ID", "AWS_SECRET_ACCESS_KEY", "AWS_STORAGE_BUCKET_NAME")
USE_CLOUD_MEDIA = all(os.getenv(var, "").strip() for var in _cloud_media_required)

if USE_CLOUD_MEDIA:
    INSTALLED_APPS.append("storages")
    STORAGES["default"] = {"BACKEND": "storages.backends.s3.S3Storage"}

    AWS_STORAGE_BUCKET_NAME = os.getenv("AWS_STORAGE_BUCKET_NAME")
    AWS_ACCESS_KEY_ID = os.getenv("AWS_ACCESS_KEY_ID")
    AWS_SECRET_ACCESS_KEY = os.getenv("AWS_SECRET_ACCESS_KEY")
    AWS_QUERYSTRING_AUTH = False
    AWS_S3_ENDPOINT_URL = os.getenv("AWS_S3_ENDPOINT_URL") or None
    AWS_S3_CUSTOM_DOMAIN = os.getenv("AWS_S3_CUSTOM_DOMAIN") or None
    AWS_S3_REGION_NAME = os.getenv("AWS_S3_REGION_NAME") or "auto"
    # Keep object keys under media/ so cloud keys mirror the local layout and
    # MEDIA_URL ("/media/") resolves the same way as locally.
    AWS_LOCATION = "media"

    media_domain = AWS_S3_CUSTOM_DOMAIN or f"{AWS_STORAGE_BUCKET_NAME}.s3.amazonaws.com"
    media_domain = media_domain.replace("https://", "").replace("http://", "").rstrip("/")
    MEDIA_URL = f"https://{media_domain}/media/"


# Email
# Real settings come from environment variables (DJANGO_EMAIL_*, see
# .env.example). Console output while debugging; SMTP in production.
# DJANGO_EMAIL_SMTP=True forces SMTP regardless of DEBUG.

if _env_bool("DJANGO_EMAIL_SMTP", False):
    EMAIL_BACKEND = "django.core.mail.backends.smtp.EmailBackend"
elif DEBUG:
    EMAIL_BACKEND = "django.core.mail.backends.console.EmailBackend"
else:
    EMAIL_BACKEND = "django.core.mail.backends.smtp.EmailBackend"

EMAIL_HOST = os.getenv("DJANGO_EMAIL_HOST", "localhost")
EMAIL_PORT = _env_int("DJANGO_EMAIL_PORT", 587)
EMAIL_HOST_USER = os.getenv("DJANGO_EMAIL_USER", "")
EMAIL_HOST_PASSWORD = os.getenv("DJANGO_EMAIL_PASSWORD", "")
EMAIL_USE_TLS = _env_bool("DJANGO_EMAIL_USE_TLS", True)

DEFAULT_FROM_EMAIL = os.getenv("DJANGO_DEFAULT_FROM_EMAIL", "noreply@korathread.localhost")
SUPPORT_EMAIL = os.getenv("DJANGO_SUPPORT_EMAIL", "Chiamakaehise@gmail.com")

FRONTEND_URL = os.getenv("DJANGO_FRONTEND_URL", "http://localhost:5173").rstrip("/")


# Paystack payments (test mode keys only). When PAYSTACK_SECRET_KEY is empty
# the app falls back to the mock payment behavior (checkout completes and is
# marked paid immediately, no external calls).
PAYSTACK_SECRET_KEY = os.getenv("PAYSTACK_SECRET_KEY", "")
PAYSTACK_PUBLIC_KEY = os.getenv("PAYSTACK_PUBLIC_KEY", "")


# Rate limiting (DRF throttling). Rates below are ~default per scope; each can
# be overridden via environment, e.g. DJANGO_THROTTLE_LOGIN=20/min.

def _env_rate(name, default):
    value = os.getenv(name, "").strip()
    return value if value else default

THROTTLE_RATES = {
    "login": _env_rate("DJANGO_THROTTLE_LOGIN", "10/min"),
    "register": _env_rate("DJANGO_THROTTLE_REGISTER", "5/hour"),
    "password_reset": _env_rate("DJANGO_THROTTLE_PASSWORD_RESET", "5/hour"),
    "password_reset_confirm": _env_rate("DJANGO_THROTTLE_PASSWORD_RESET_CONFIRM", "10/hour"),
    "checkout": _env_rate("DJANGO_THROTTLE_CHECKOUT", "20/hour"),
    "newsletter": _env_rate("DJANGO_THROTTLE_NEWSLETTER", "10/hour"),
}

# Django REST framework
REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": [
        "rest_framework_simplejwt.authentication.JWTAuthentication",
        "rest_framework.authentication.SessionAuthentication",
    ],
    "DEFAULT_PAGINATION_CLASS": "rest_framework.pagination.PageNumberPagination",
    "PAGE_SIZE": 12,
    "DEFAULT_THROTTLE_RATES": THROTTLE_RATES,
}

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=15),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=7),
}


# CORS / CSRF — configured via env; the localhost dev URL is included for
# convenience only while debugging is on.

CORS_ALLOWED_ORIGINS = _env_list(
    "CORS_ALLOWED_ORIGINS", (["http://localhost:5173"] if DEBUG else [])
)
CSRF_TRUSTED_ORIGINS = _env_list("CSRF_TRUSTED_ORIGINS")

