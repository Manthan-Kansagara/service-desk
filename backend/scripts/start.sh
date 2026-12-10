#!/bin/sh
set -eu

# Apply pending database migrations before serving traffic.
uv run --no-sync --no-dev alembic upgrade head

exec uv run --no-sync --no-dev uvicorn app.main:app \
  --host 0.0.0.0 \
  --port "${PORT:-8000}"
