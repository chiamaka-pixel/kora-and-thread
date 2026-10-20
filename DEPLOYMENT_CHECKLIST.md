# Deployment Checklist — exact manual steps left for the author

All code is deploy-ready after this session. Nothing in this list was done
because it touches live services or your hosting accounts.

## BEFORE YOU PUSH

1. **Fix your local DB creds** (the original issue): `backend/.env` has a
   `DB_PASSWORD` that PostgreSQL rejects ("FATAL: password authentication
   failed for user postgres"). Either fix it or switch that .env to
   `DATABASE_URL=postgres://...`. I never read or changed your .env.
2. **History check (done by me, for you):**
   - `git ls-files` contains no `.env`, no `*.sqlite3`, no `venv/`,
     no `node_modules/` — verified.
   - Secret grep over tracked files: **no literal SECRET_KEY= or PASSWORD=
     literals found** (verified with the grep below).
   - BUT: `git --no-pager log --all --oneline -- backend/.env` shows your
     .env was committed in the past by you. Those commits still carry
     whatever secrets that file held at each point in time. This session
     did NOT rewrite history — you asked to handle that yourself. If you
     want the secrets out of history you'll have to (a) rotate any secrets
     that were committed, and (b) clean the file out of history yourself
     (e.g. `git filter-repo` on a copy of the repo).

## PUSH

```powershell
git --no-pager log --oneline
git status            # nothing unstaged you didn't intend
git push -u origin master
```

## BACKEND (e.g. Render, from backend/render.yaml)

1. Push the repo, then in Render "New Blueprint" → point to the repo;
   the web service comes from `backend/render.yaml` (build `./build.sh`,
   start `gunicorn config.wsgi --log-file -`, release runs `migrate`).
   Or use Railway/FLY with the same `Procfile`.
2. Create a Postgres instance; set `DATABASE_URL` in the service env.
3. Set these env vars with REAL values:
   - `DJANGO_SECRET_KEY` (long random string)
   - `DJANGO_ALLOWED_HOSTS` = your API domain(s)
   - `CORS_ALLOWED_ORIGINS` = your frontend origin, e.g.
     `https://your-frontend.vercel.app`
   - `CSRF_TRUSTED_ORIGINS` = same as above
   - `DJANGO_EMAIL_SMTP` = `True` + SMTP settings if you want real emails
   - `DJANGO_FRONTEND_URL` = your frontend origin (used by reset emails)
   - `PAYSTACK_SECRET_KEY` = Paystack **test** secret key (from
     dashboard.paystacktest.com); leave empty to keep mock-payment demo mode.
     Set the webhook URL in the Paystack dashboard to
     `https://<api-domain>/api/payments/paystack/webhook/` (signature-verified).
   - Optional throttle overrides (defaults already active, see
     `backend/config/settings.py`): `DJANGO_THROTTLE_LOGIN` (10/min),
     `DJANGO_THROTTLE_REGISTER` (5/hour), `DJANGO_THROTTLE_PASSWORD_RESET`
     (5/hour), `DJANGO_THROTTLE_PASSWORD_RESET_CONFIRM` (10/hour),
     `DJANGO_THROTTLE_CHECKOUT` (20/hour per user), `DJANGO_THROTTLE_NEWSLETTER`
     (10/hour). Rate counters live in the default per-process cache; add a
     Redis-backed `CACHES` setting for true multi-process limits.
6. **Product pictures (cloud storage)** — uploads go to an S3-compatible
   bucket only when all required variables are set (any missing one keeps
   media on the local disk):
   - `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_STORAGE_BUCKET_NAME`
     (required), plus optionally `AWS_S3_ENDPOINT_URL` (Cloudflare R2
     endpoint), `AWS_S3_CUSTOM_DOMAIN` (public bucket URL used for image URLs)
     and `AWS_S3_REGION_NAME` (e.g. `auto` for R2). There is no
     `USE_AWS_STORAGE` flag anymore.
   - The public bucket domain must allow anonymous `GET` so the images load.
   - To move the existing local pictures to the bucket (one-time run after
     configuring the vars):
     ```powershell
     python manage.py upload_local_media --dry-run   # preview
     python manage.py upload_local_media              # upload, skip duplicates
     ```
7. **Stale orders** — schedule `python manage.py cancel_stale_orders`
   (unpaid pending orders older than 30 minutes get cancelled, stock restored)
   on a cron of a few times per hour in production.
8. First deploy: open a shell on the service and run
   `python manage.py seed_demo --admin-email you@example.com --admin-password <choose>`
9. Verify: `GET https://<api-domain>/api/products/` returns seeded products.
10. `python manage.py check --deploy` with the production env vars - passed
    locally in this session's testing with those exact keys.

## FRONTEND (Vercel / Netlify)

1. Root directory: `frontend/`, build `npm run build`, output `dist`.
2. Set env var `VITE_API_URL` = `https://<api-domain>/api` (no localhost).
3. SPA rewrites already in `vercel.json` (Vercel) and
   `public/_redirects` (Netlify) — deep links like `/shop/some-slug`
   survive refresh.
4. After deploy: refresh a product page to confirm no 404 on reload.

## LOCAL SANITY AFTER PULLING

```powershell
# backend
cd backend; .\venv\Scripts\Activate.ps1
python manage.py test --noinput        # 69 tests expected green
python manage.py runserver
# frontend
cd frontend; npm install; npm run dev
```
