# Kora & Thread — Curated Fashion E-Commerce

A full-stack fashion storefront: a Django REST Framework API (JWT auth, catalog
with variants, cart, checkout with stock locking, wishlist, reviews) and a
React + Vite + Tailwind single-page app.

> Screenshots: _(add screenshots here — home, product page, cart, checkout,
> orders)_
>
> Live URL: **(add your deployed frontend link)** · API root: **(add your
> deployed API link)**

---

## Features

- **Accounts** — email/password registration, JWT login with mixed-case
  tolerant emails, token refresh, profile view/update, password reset by
  email (console-log backend in development, SMTP in production).
- **Catalog** — categories, products with images and size/color variants,
  stock counts, search, category/price/in-stock/size/color filters, ordering,
  pagination (12/page).
- **Cart** — server-side per-user cart; merging the same variant, stock-guarded
  quantity updates, per-user isolation.
- **Checkout** — is `select_for_update` locked within a single transaction:
  validates stock atomically, writes order + order-item snapshots (name, size,
  colour, SKU, unit price), decrements stock and empties the cart.
- **Orders** — list/detail of your own orders only (others' orders return
  404), status pipeline `pending → confirmed → shipped → delivered /
  cancelled`, snapshot fields survive product edits.
- **Wishlist** — add/remove products, de-duplicated per user.
- **Reviews** — public star ratings; only customers with a *delivered* order
  containing the product may post; one review per user per product; reviewer
  names are abbreviated, no emails exposed.

## Tech Stack

| Layer    | Tools                                                                 |
| -------- | --------------------------------------------------------------------- |
| Backend  | Python, Django 6, Django REST Framework, SimpleJWT, django-filter, Pillow |
| Database | PostgreSQL (production), SQLite dev fallback (`DATABASE_URL` from env) |
| Frontend | React 19, Vite, TypeScript, Tailwind CSS v4, TanStack Query, React Router 7, axios |
| Auth     | JWT (SimpleJWT) with automatic access-token refresh |
| Deploy   | whitenoise (static files), gunicorn (WSGI), Render blueprint (`render.yaml`), S3-compatible media via django-storages (optional, see the storage section) |

## Architecture Summary

- `backend/config` — settings (all env-driven), URL routing.
- `backend/users` — custom email-first user model, auth endpoints.
- `backend/catalog` — `Category`, `Product`, `ProductVariant`, `ProductImage`;
  filters, read-only viewsets.
- `backend/cart` — `Cart`, `CartItem`; per-user views; add/patch/delete.
- `backend/orders` — `Order`, `OrderItem`; checkout with row-locked stock
  decrement; order list/detail.
- `backend/engagement` — `WishlistItem`, `Review`; wishlist views;
  reviews with delivered-buyer permission.
- `frontend/src` — `pages` (route-level), `components` (layout / product /
  ui), `context` (Auth, Cart), `api` (typed axios clients), `hooks`,
  `lib` (config, money formatting).

## Getting Started

Requires Python 3.13+, Node 20+.

### Backend

```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env        # then edit the values
python manage.py migrate
python manage.py runserver    # http://127.0.0.1:8000
```

Seed an admin + the two demo products:

```powershell
python manage.py seed_demo --admin-email you@example.com --admin-password YOUR_PASSWORD
```

Admin lives at `http://127.0.0.1:8000/admin/`.

Run the tests (69 tests, no DB config needed — they use an isolated database):

```powershell
python manage.py test --noinput
```

### Frontend

```powershell
cd frontend
npm install
copy .env.example .env       # -> VITE_API_URL=http://127.0.0.1:8000/api
npm run dev                  # http://localhost:5173
npm run build && npm run lint
```

## Environment Variables

Copy `backend/.env.example` / `frontend/.env.example` for the full list.

Backend (prefix as shown in the example file):

| Variable | Purpose |
| --- | --- |
| `DJANGO_DEBUG` | `True` only for local development |
| `DJANGO_SECRET_KEY` | long random string; generated per-process in dev if unset |
| `DJANGO_ALLOWED_HOSTS` | comma-separated hostnames |
| `DATABASE_URL` | full DB URL (wins if set) |
| `DB_NAME` / `DB_USER` / `DB_PASSWORD` / `DB_HOST` / `DB_PORT` | PostgreSQL variables (fallback) |
| `CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS` | frontend origins |
| `DJANGO_SECURE_*` | SSL redirect, HSTS, cookies, proxy header (leave off locally) |
| `AWS_ACCESS_KEY_ID` + `AWS_SECRET_ACCESS_KEY` + `AWS_STORAGE_BUCKET_NAME` (+ optional `AWS_S3_ENDPOINT_URL` / `AWS_S3_CUSTOM_DOMAIN` / `AWS_S3_REGION_NAME`) | cloud media uploads (S3-compatible); local disk when unset |
| `DJANGO_EMAIL_*` | SMTP config; console backend used while `DJANGO_DEBUG=True` |
| `DJANGO_SUPPORT_EMAIL` | support address shown in order confirmation emails and on the frontend support pages; the default is `Chiamakaehise@gmail.com` and this variable overrides it |
| `DJANGO_FRONTEND_URL` | origin used in password-reset links and order confirmation links |

Frontend:

| Variable | Purpose |
| --- | --- |
| `VITE_API_URL` | the only place the API base URL comes from |

## API Overview

All endpoints live under `/api/`:

- `POST /api/auth/register/`, `login/`, `refresh/`, `me/`,
  `password-reset/`, `password-reset-confirm/`
- `GET /api/categories/` (+ `/api/categories/{slug}/`)
- `GET /api/products/` — `?search= &category= &min_price= &max_price=
  &in_stock= &size= &color= &ordering= &page=`
- `GET /api/products/{slug}/`
- `GET/POST /api/cart/`, `POST /api/cart/items/`, `PATCH/DELETE /api/cart/items/{id}/`
- `POST /api/orders/checkout/`, `GET /api/orders/`, `GET /api/orders/{id}/`
- `GET/POST/DELETE /api/wishlist/` (`/api/wishlist/{product_id}/` to delete)
- `GET/POST /api/products/{slug}/reviews/`

Errors follow DRF conventions: 400 validation, 401 unauthenticated, 403
forbidden (posting reviews without a delivered order), 404 for other users'
resources.

## Test Commands

```powershell
# backend (from backend/, venv active)
python manage.py test --noinput
python manage.py check --deploy    # with production env values set

# frontend
npm run build
npm run lint
```

## Email Setup

Emails (password reset, order confirmation) use Django's email settings.

- **Local development, zero config:** while `DJANGO_DEBUG=True` and
  `DJANGO_EMAIL_SMTP` is empty, emails print to the terminal that runs
  `python manage.py runserver`. No SMTP server needed.
- **Production / real sending:** set in the backend environment (see
  `backend/.env.example`, placeholder values only):

  ```
  DJANGO_EMAIL_SMTP=True
  DJANGO_EMAIL_HOST=your-smtp-host
  DJANGO_EMAIL_PORT=587
  DJANGO_EMAIL_USE_TLS=True
  DJANGO_EMAIL_USER=your-smtp-username
  DJANGO_EMAIL_PASSWORD=your-smtp-password
  DJANGO_DEFAULT_FROM_EMAIL=noreply@yourdomain.com
  DJANGO_SUPPORT_EMAIL=Chiamakaehise@gmail.com
  DJANGO_FRONTEND_URL=https://yourfrontend.com
  ```

Order confirmation emails are queued with `transaction.on_commit()` when the
order is paid (on Paystack/verify confirmation) and sent best-effort: if the
SMTP send fails, the error is logged and the order is unaffected.

## Payments (Paystack)

Checkout is integrated with **Paystack in test mode** (card, bank transfer,
USSD — customers use Paystack's own popup).

- **Backend:** set `PAYSTACK_SECRET_KEY` (test secret) in the backend
  environment. It is the only key allowed on the server: checkout computes the
  amount from server-side totals (kobo = total × 100), initializes the
  transaction with `POST /transaction/initialize`, and both
  `POST /api/orders/{id}/verify-payment/` (owner only) and
  `POST /api/payments/paystack/webhook/` (signature-verified with
  HMAC-SHA512 of the raw body) mark orders paid only if Paystack reports
  `success`, the NGN amount matches the order total, and the reference matches
  the order. All transitions are idempotent and row-locked.
- **Frontend:** set `VITE_PAYSTACK_PUBLIC_KEY` (test public key). The popup
  (via `@paystack/inline-js`) uses the `access_code` returned by the backend —
  no amount or key is ever sent from the browser.
- **Mock mode:** if `PAYSTACK_SECRET_KEY` is empty, checkout keeps the old
  demo behavior (order completes and is marked paid immediately; the frontend
  shows a demo note instead of opening the popup).
- **Stale orders:** un-paid pending orders older than 30 minutes can be
  cancelled with their reserved stock restored by running:

  ```powershell
  python manage.py cancel_stale_orders            # 30-minute default
  python manage.py cancel_stale_orders --minutes 45
  ```

  Schedule it (cron/Render cron) a few times per hour in production.

## Product pictures in production (cloud storage)

Local development keeps media on disk (`backend/media/`, no config needed).
For production, uploads are stored in an S3-compatible bucket (AWS S3 or
Cloudflare R2) via django-storages **only when the required `AWS_*` variables
are set** — with them missing the project keeps working locally:

| Variable | Required | Purpose |
| --- | --- | --- |
| `AWS_ACCESS_KEY_ID` | yes | access key for the bucket |
| `AWS_SECRET_ACCESS_KEY` | yes | secret key for the bucket |
| `AWS_STORAGE_BUCKET_NAME` | yes | bucket name |
| `AWS_S3_ENDPOINT_URL` | no | endpoint for S3-compatible providers (e.g. `https://<account>.r2.cloudflarestorage.com` for R2) |
| `AWS_S3_CUSTOM_DOMAIN` | no | public URL serving the bucket (R2 public domain or CloudFront); used to build product image URLs |
| `AWS_S3_REGION_NAME` | no | region (R2 accepts `auto`) |

All three required variables must be present (any missing one → local mode).
Once set, uploaded files go straight to the bucket. To carry existing local
pictures over, run after configuring the bucket:

```
python manage.py upload_local_media --dry-run    # preview (never writes)
python manage.py upload_local_media              # upload, skipping duplicates
```

## Deployment Notes

See `DEPLOYMENT_CHECKLIST.md` for the exact manual steps. Summary:

1. Push the repo (ensure no `.env` files are tracked — see that checklist).
2. Create a Render Postgres and web service from `backend/render.yaml`; set
   the DJANGO_/CORS/DB env vars in the dashboard.
3. Build command `./build.sh` runs `collectstatic`; the release task runs
   `migrate`.
4. Create the admin + demo data with `python manage.py seed_demo --admin-email
   ... --admin-password ...` via the Render shell.
5. Deploy `frontend` (Vercel/Netlify) with `VITE_API_URL` pointing at the API.
   SPA rewrites for deep links ship in `frontend/vercel.json` and
   `frontend/public/_redirects`.

## About this project

Kora & Thread is a portfolio demonstration project, not a real store,
built to practice a full stack: Django REST Framework, PostgreSQL, JWT auth,
Paystack payments and a React + Vite frontend.

- Payments are handled through **Paystack in test mode** — no money moves;
  with no key configured, checkout runs in mock-payment demo mode.
- Team members, products and orders are illustrative demo data.
- **Product photos are AI-generated demo images**, not real merchandise.
- Support/config emails reference a test inbox; the shop runs in test mode
  end to end.
