# REVIEW_NOTES

One entry per commit: message, files, why, how to test, and what to look at
closely. Every touch of existing app design behaviour is flagged.

DESIGN DECISIONS TOUCHED: AGENTS.md has no numbered section 7 in this
checkout; "design decisions" here = behaviour that already existed in the
running system (endpoint shapes, status codes, permissions). Explicit list at
the bottom.

## COMMITS

### e22e0d0 - Make backend deployable: env-driven settings, DATABASE_URL support, whitenoise
- Files: backend/config/settings.py, backend/requirements.txt, backend/.env.example, .gitignore
- Why: old settings hardcoded PostgreSQL + "testserver" in ALLOWED_HOSTS; the
  stale local PG password made check/makemigrations/showmigrations/test all
  fail on connection errors (the reported backend problem), and there was no
  production story.
- Changes: DB config order DATABASE_URL -> DB_* (PostgreSQL) -> local sqlite
  fallback; DEBUG/SECRET_KEY/ALLOWED_HOSTS/CORS/CSRF/env; "testserver"
  removed (Django's test runner adds it itself); whitenoise + STATIC_ROOT +
  STORAGES; security flags behind env (off locally); optional S3 storage
  (USE_AWS_STORAGE); MAILERS console/SMTP.
- **[TOUCHES DESIGN: your local DB was PostgreSQL-only via DB_* vars. That
  still wins whenever DB_NAME is set. sqlite only fires with NO DB config at
  all, plus a Windows path fix for sqlite:// URLs.]**
- Test: `python manage.py check`; with production env values
  `python manage.py check --deploy` -> no issues (verified this session).

### e10fc20 - Add seed_demo management command (admin user + two demo products)
- Files: backend/catalog/management/**
- Why: deployable admin + the two product rows.
- Test: `.\\venv\\Scripts\\python.exe manage.py seed_demo --admin-email
  x --admin-password y` - verified against a scratch sqlite DB.

### 1cc14b8 - Add Procfile, render.yaml, build script; full pinned requirements
- Files: backend/Procfile, backend/render.yaml, backend/build.sh, backend/requirements.txt
- Requirements now pinned (freeze) incl. dj-database-url, whitenoise,
  gunicorn, django-storages + boto3 stack. UTF-8 no BOM.

### 23e5cf5 - Frontend deploy config
- Files: frontend/public/_redirects, frontend/vercel.json, frontend/index.html
- Note: removed the 127.0.0.1 fallback in api/client.ts - VITE_API_URL is now
  required (your .env has it).

### 8beb116 + 8bc7643 + 5bc8dde - page titles hook, image optimisation, login image fix
- usePageTitle on all 15 pages; images <=500KB total now (was up to 846KB);
  new placeholder.jpg (code referenced /images/placeholder.jpg that did not
  exist - real bug); **real bug fix: login side image URL pointed to
  "oute." but the file on disk had a unicode ellipsis - renamed to ASCII**
  (Model_wearing_sophisticated_outfit_...jpg) and updated siteImages.ts.

### 1d69678 - Wire wishlist remove, related products, featured view, error retries
- Wishlist remove now calls DELETE; "Add to Cart" changed to "View Product"
  (cart needs an explicit variant choice - design note); related products
  ("You May Also Like") by same category; ShopPage supports ?is_featured (the
  HomePage "View All" link for featured previously ignored it) and new
  arrivals link fixed to ?ordering=-created_at (previously
  ?category=new-arrivals which matches nothing); error states on Orders and
  Wishlist retries.

### 10241f2 - Password reset endpoints (backend) - 9 new tests
- POST /api/auth/password-reset/ (always 200, no account enumeration, console
  email in dev / SMTP env in prod), POST /api/auth/password-reset-confirm/
  (uid + token + password). DJANGO_FRONTEND_URL drives the email link.

### f264fcb - Forgot/reset password UI + routes
- /forgot-password, /reset-password, login page link already pointed to
  /forgot-password.

## BEFORE YOU PUSH (scans done this session; treat results as current)

- `git ls-files`: no .env, no venv/, no node_modules/, no dist/, no
  __pycache__/, no media/ - clean.
- **backend/db.sqlite3 (0 bytes) was tracked; this session untracked it and
  added backend/*.sqlite3 to .gitignore** (working-tree file kept, delete it
  yourself if unused).
- `git grep -n -I -E "SECRET_KEY\s*=...|PASSWORD\s*=..."` over tracked files:
  **no literal secrets found**.
- `git --no-pager log --all --oneline -- backend/.env`:
  - 9b911d0 "Configure PostgreSQL and environment variables" - ADDS backend/.env
  - cf8451e "Add JWT authentication, register and profile endpoints" - still contains it
  - 9bfc863 "Stop tracking .env, venv and compiled files" - deletes it
  So commits up to and including cf8451e contain the .env contents in
  history. If it held real secrets: rotate them. History cleanup is yours
  (I did not rewrite anything).
- frontend/.env was never tracked (only .env.example).
