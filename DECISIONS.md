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

## 4. Argon2id Password Hashing (`pwdlib`) & PyJWT
- **Decision:** Hash passwords with Argon2id via `pwdlib[argon2]` and issue HS256 JWTs via `pyjwt`.
- **Why:** Argon2id is memory-hard (resistant to GPU brute-forcing) and `pwdlib` + `pyjwt` are actively maintained and recommended by current FastAPI documentation, unlike unmaintained `passlib` and `python-jose`.
- **Alternatives considered:** `bcrypt` directly, or `python-jose`.
- **Tradeoff:** `argon2-cffi` compiles/bundles a native C extension, slightly increasing package size.

## 5. Bearer JWT Access Tokens (In-Memory on Frontend)
- **Decision:** Return short-lived JWT access tokens (`30` min) from `POST /api/v1/auth/login` and send them in the `Authorization: Bearer <token>` header, stored in memory in the React frontend (never `localStorage` or URLs).
- **Why:** Works cleanly across separate frontend/backend origins in production (Vercel + Render/Railway) without third-party cookie / CSRF complications, and works directly with OpenAPI `/docs`.
- **Alternatives considered:** `httpOnly` cookie sessions with CSRF protection, or `in-memory + refresh token` cookie flow.
- **Tradeoff:** Because the token lives in React memory rather than `localStorage`, a full browser page refresh requires logging in again unless a refresh-token endpoint is added later.

## 6. `users.email` Unique Index and Lowercase Constraint
- **Decision:** Store `users.email` normalized to lowercase, enforce `email = lower(email)` with a `CHECK` constraint, and create a unique index (`ix_users_email`).
- **Why:** Login and registration always look up users by email; the index keeps lookups fast (`O(log n)`), and normalizing + constraining lowercase prevents duplicate accounts like `User@x.com` vs `user@x.com`.
- **Alternatives considered:** Postgres `citext` extension.
- **Tradeoff:** Standard `VARCHAR` + `CHECK` works on every Postgres host without needing extra extensions.
