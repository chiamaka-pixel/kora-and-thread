#!/usr/bin/env bash
# Build script for a production deploy: install deps, migrate, collect static.
# Render free web services have no release phase, so migrate runs here.
set -o errexit
pip install -r requirements.txt
python manage.py migrate --noinput
python manage.py collectstatic --noinput
