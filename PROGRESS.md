# Progress Tracking

## DONE
- Previous session fixes (Vite aliases, HomePage pagination, Navbar button,
  ErrorBoundary, CheckoutPage, CartContext, CartPage) - unchanged.
- **Backend issue found + fixed**: every manage.py command failed with
  "FATAL: password authentication failed for user postgres" because settings
  hardcoded PostgreSQL/DB_* envs and the local .env password is stale.
  Settings now prefer DATABASE_URL, then DB_* (PostgreSQL), then a local
  sqlite fallback. **User action left: fix DB_PASSWORD/DATABASE_URL in
  backend/.env to use your Postgres again** (I never read/edited .env).
- Live API smoke test (runserver + script + throwaway accounts):
  auth (register valid/dup/invalid email/weak pw; login invalid = 400,
  mixed-case = 200; refresh ok; wrong-token-type = 401 (simplejwt default);
  me get/patch/401), catalog (search, category/price/stock/size/color
  filters, all orderings, bogus filter/ordering ignored by default - DRF
  behaviour, detail + 404), cart (add, same-variant merge, over-stock/
  zero/negative = 400, patch/delete, other user = 404, unauth = 401),
  checkout (empty cart = 400, validation, success = 201 with subtotal/
  total/status/items, snapshot fields, stock decremented, cart emptied),
  orders (list/detail, other user = 404, unauth = 401), wishlist (add, dup
  no-op, delete, cross-user = 404, unknown product = 400), reviews (public
  paginated list matching frontend, unauth = 401, non-buyer = 403, buyer =
  201 after order marked delivered, duplicate = 400, rating range guarded,
  no email leaked). Checkout locking (select_for_update inside
  transaction.atomic) verified in source. No 500s, no N+1 (prefetches in
  place), no leaks.
- Settings deployable: env DEBUG/SECRET_KEY/ALLOWED_HOSTS/CORS/CSRF,
  "testserver" removed, whitenoise + STATIC_ROOT, security flags behind env,
  optional S3 media (USE_AWS_STORAGE), MAILERS console/SMTP, FRONTEND_URL.
- `python manage.py check --deploy` passes with production env values.
- seed_demo management command (admin + 2 demo products, 13 variants).
- Procfile, render.yaml, build.sh; requirements.txt repinned UTF-8
  (+ dj-database-url, whitenoise, gunicorn, django-storages[s3]).
- Password reset: backend endpoints + 9 tests, then /forgot-password and
  /reset-password pages with routes; emails console-logged in dev.
- Frontend deploy config: API URL from VITE_API_URL only (fallback removed),
  vercel.json + public/_redirects SPA rewrites, index.html title/meta.
- Per-page document titles on all 15 pages (usePageTitle hook).
- Images: all >500KB recompressed (public/images now all small, total ~2MB
  -> ~400KB), missing /images/placeholder.jpg created, **login side-image
  404 bug fixed (unicode filename mismatch)**.
- Wishlist remove wired to API; wishlist/orders error retries.
- Related products on product page ("You May Also Like"). Frontend catalog
  API re-used; no backend change needed.
- Order status badges: already present on Orders/OrderDetail/Order
  Confirmation (pending/confirmed/shipped/delivered/cancelled colours).
- ShopPage honours ?is_featured=... (HomePage featured "View All" now lands
  on filtered shop - previously ignored); new-arrivals link fixed to
  ordering filter (previous category=new-arrivals matched nothing).
- README.md written; DEPLOYMENT_CHECKLIST.md rewritten with exact steps;
  REVIEW_NOTES.md per-commit review notes.
- Secret scans clean (no .env/venv/node_modules/dist in git ls-files; no
  literal SECRET_KEY/PASSWORD in tracked files). backend/.env *was* tracked
  historically (see REVIEW_NOTES BEFORE YOU PUSH). backend/db.sqlite3
  untracked now.

## IN PROGRESS
- None

## LEFT (all beyond what was asked this session)
- Cancel-pending-orders feature (backend has no cancel endpoint; adding one
  is a new design decision - needs your sign-off).
- Admin dashboard beyond Django admin (Django admin already covers staff).
- "Adaptive introspection": visual responsive/accessibility check at
  360/768/1024/1440 - **cannot open a browser**; code-side checks: existing
  responsive grids (xs->sm->lg), aria labels, skip link, focus rings are in
  place. Manual pass recommended.
- Newsletter form on HomePage is still front-end-only (labelled as such in
  the UI).

## BLOCKED / NEEDS MY DECISION
- Your local PostgreSQL password: fix DB_PASSWORD (or add DATABASE_URL) in
  backend/.env to restore your Postgres dev/staging DB. Everything else
  works regardless.
- History sanitisation of backend/.env commits (9b911d0, cf8451e contain
  it) - you asked to handle git history yourself; rotate any real secrets.

## HOW TO TEST
- Backend, from backend/ with venv active:
  - `python manage.py test --noinput` (69 tests, green; no DB config needed)
  - `python manage.py check` and, with prod env values, `check --deploy`
  - `python manage.py runserver`; `python manage.py seed_demo --admin-email
    admin@example.com --admin-password YourStrongPassword` for admin+data
- Frontend: `npm run build` (passes) and `npm run lint` (passes, 0 errors)
- Full shopping flow: browse -> product -> add to cart -> edit/delete cart
  -> checkout -> confirmation -> orders list/detail; wishlist add/remove;
  delivered order -> review.
- Password reset flow: request at /api/auth/password-reset/ (console output
  in dev shows the link) -> open /reset-password?uid=...&token=... -> set
  new password -> log in with it.
