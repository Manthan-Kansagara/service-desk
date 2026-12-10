# Architecture & Design Decisions

## 1. Synchronous SQLAlchemy Sessions
- **Decision:** Use synchronous SQLAlchemy 2.x (`Session`) with `psycopg` (v3) and standard `def` FastAPI path functions for database-backed endpoints.
- **Why:** FastAPI runs synchronous `def` routes in an internal threadpool automatically, so they do not block the main event loop. Sync SQLAlchemy avoids `MissingGreenlet` lazy-loading pitfalls, works seamlessly with Alembic migrations, and is much easier to read and debug.
- **Alternatives considered:** Async SQLAlchemy (`AsyncSession` + `asyncpg`).
- **Tradeoff:** Slightly lower theoretical connection concurrency under extreme load, which is acceptable for a small-to-medium internal service desk app.

## 2. Separate PostgreSQL Test Database (`service_desk_test`)
- **Decision:** Run backend tests against a dedicated PostgreSQL database (`service_desk_test`) rather than SQLite.
- **Why:** Production runs PostgreSQL. Using Postgres in tests catches dialect-specific issues (like `JSONB`, UUID types, and `CHECK` constraints) early instead of hiding them behind SQLite differences.
- **Alternatives considered:** In-memory SQLite for fast tests.
- **Tradeoff:** Tests require a running Postgres container, which adds ~1–2 seconds of setup in CI and local development.

## 3. Standard JSON Error Envelope
- **Decision:** Return all API errors (validation, HTTP errors, unhandled 500s) in one consistent shape: `{"error": {"code": "...", "message": "...", "details": ...}}`.
- **Why:** Frontend clients and callers can reliably inspect `error.code` and `error.message` without handling multiple FastAPI default formats (`detail` string vs `detail` list), and internal stack traces are never leaked.
- **Alternatives considered:** FastAPI's default `{"detail": ...}` responses.
- **Tradeoff:** Requires custom exception handlers in `app/core/errors.py`.
