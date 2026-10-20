#!/usr/bin/env bash
# Build script for a production deploy: install deps, collect static files.
set -o errexit
pip install -r requirements.txt
python manage.py collectstatic --noinput
