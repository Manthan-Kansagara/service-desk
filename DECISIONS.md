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

## 5. In-Memory JWT Access Tokens + Rotating `httpOnly` Refresh Cookie
- **Decision:** Return short-lived JWT access tokens (`30` min) from `POST /api/v1/auth/login` and send them in `Authorization: Bearer <token>` from React memory (never `localStorage` or URLs), paired with an opaque rotating `httpOnly` `refresh_token` cookie (SHA-256 hashed in PostgreSQL `refresh_tokens`) used by `POST /api/v1/auth/refresh` and revoked on `POST /api/v1/auth/logout`. Production API requests route through Vercel's `/api/*` rewrite in `frontend/vercel.json` so cookies stay same-origin.
- **Why:** Keeps JavaScript unable to read long-lived credentials (XSS protection), preserves sessions across full page refreshes via silent `/auth/refresh` rotation, detects refresh-token reuse by revoking active tokens for that user, and avoids third-party cookie restrictions between Vercel and Render.
- **Alternatives considered:** Storing JWTs in `localStorage`, or returning only short-lived JWTs with no refresh flow (requiring re-login on every reload).
- **Tradeoff:** Requires a `refresh_tokens` table in Postgres and routing browser API traffic through Vercel rewrites (or a shared parent domain) in production.

## 6. `users.email` Unique Index and Lowercase Constraint
- **Decision:** Store `users.email` normalized to lowercase, enforce `email = lower(email)` with a `CHECK` constraint, and create a unique index (`ix_users_email`).
- **Why:** Login and registration always look up users by email; the index keeps lookups fast (`O(log n)`), and normalizing + constraining lowercase prevents duplicate accounts like `User@x.com` vs `user@x.com`.
- **Alternatives considered:** Postgres `citext` extension.
- **Tradeoff:** Standard `VARCHAR` + `CHECK` works on every Postgres host without needing extra extensions.

## 7. `requests` Table Indexes (`created_by`, `status`, `assigned_to`, `created_at`)
- **Decision:** Add B-tree indexes on `requests.created_by`, `requests.status`, `requests.assigned_to`, and `requests.created_at`.
- **Why:**
  - `created_by`: Every normal user's `GET /api/v1/requests` filters by `created_by = current_user.id`.
  - `status` & `assigned_to`: Admin queue views and dashboard counts filter and group by status and assignee.
  - `created_at`: Default list sorting (`ORDER BY created_at DESC`) and 14-day dashboard trend queries scan recent rows by creation time.
- **Alternatives considered:** Leaving only the primary key index or adding composite indexes prematurely.
- **Tradeoff:** Four small indexes slightly slow down writes (`INSERT`/`UPDATE`), which is negligible compared to read/filter speedups on a service desk workload.

## 8. No `DELETE /requests/{id}` Endpoint (Use `closed` Status Instead)
- **Decision:** Omit `DELETE /api/v1/requests/{id}` and represent cancelled/finished work with `status = 'closed'`.
- **Why:** Service desk requests need an intact audit trail (comments, activity log, dashboard metrics). Hard-deleting rows breaks historical reporting and hides past actions.
- **Alternatives considered:** Admin-only hard delete or adding a soft-delete `deleted_at` column.
- **Tradeoff:** Admins cannot permanently remove test tickets via the API; closing a ticket keeps history clean without extra soft-delete query filters everywhere.

## 9. `pg_trgm` GIN Indexes for Substring Search (`?q=`)
- **Decision:** Enable PostgreSQL's `pg_trgm` extension and add GIN trigram indexes (`gin_trgm_ops`) on `requests.title` and `requests.description`.
- **Why:** Regular B-tree indexes cannot accelerate substring searches like `ILIKE '%vpn%'`. Trigram GIN indexes break text into 3-character chunks so PostgreSQL can index substring queries fast.
- **Alternatives considered:** PostgreSQL full-text search (`tsvector` + `GIN`), or unindexed `ILIKE` scans.
- **Tradeoff:** Full-text search handles word stemming better (e.g. `running` -> `run`), whereas `pg_trgm` handles partial tokens, error codes, and typos (`vpn`, `503`) cleanly. Trigram indexes add modest write/storage overhead.

## 10. Explicit Status Transition Table in Service Layer
- **Decision:** Define `ALLOWED_STATUS_TRANSITIONS` as one dictionary in `app/services/request_service.py` and reject illegal transitions with `409 Conflict`.
- **Why:** Keeping transitions in a single table makes the workflow easy to inspect, avoids scattered `if/elif` checks, and ensures `resolved_at` stays consistent when resolving or reopening tickets.
- **Alternatives considered:** Storing transitions in a database lookup table or validating only on the frontend.
- **Tradeoff:** Changing allowed transitions requires a code change, which is appropriate because workflow rules are core business logic.

## 11. Same-Transaction Activity Logging & Timeline Indexes
- **Decision:** Write `activity_log` rows inside the exact same SQLAlchemy transaction as request creation, updates, and comments, and index `(request_id, created_at)` on both `comments` and `activity_log`.
- **Why:** Recording activity in the same transaction guarantees the audit trail never drifts out of sync if a write fails, and composite `(request_id, created_at)` indexes make chronological pagination per ticket fast without sorting the full table.
- **Alternatives considered:** Emitting activity events in a background task or database triggers.
- **Tradeoff:** Request mutations do one extra `INSERT` inside the transaction; keeping it in the Python service layer makes `old`/`new` formatting and testing much simpler than SQL triggers.

## 12. `LLMClient` Protocol, Groq Provider & Graceful `503` Fallback
- **Decision:** Put AI triage behind an `LLMClient` protocol in `app/llm/base.py`, implement an `OpenAICompatibleLLMClient` using `httpx` (pointed at Groq via env vars), store prompts in `app/llm/prompts/*.md`, and return `503 AI_UNAVAILABLE` if the LLM times out or fails schema validation.
- **Why:** Swapping from Groq to OpenAI or another provider requires changing only `app/llm/` or env vars. Delimiting untrusted user text in `<user_request>` tags and validating outputs against Pydantic enums prevents prompt injection from breaking downstream code, and failing with `503` guarantees core request creation always works when AI is down.
- **Alternatives considered:** Installing a heavy vendor SDK or framework (`langchain`), or auto-saving AI predictions on submit.
- **Tradeoff:** Keeping suggestions as an explicit editable step before submit adds one optional user click, which keeps humans in control of ticket accuracy.

## 13. In-Process Sliding-Window Rate Limiter (Phase 1)
- **Decision:** Implement a thread-safe in-process sliding-window limiter (`app/core/rate_limit.py`) per authenticated user on `/api/v1/ai/suggest` and per client IP on `/api/v1/auth/login` and `/api/v1/auth/register`.
- **Why:** Protects LLM quota and prevents login brute-forcing with zero extra infrastructure or dependencies during Phase 1, while keeping the `check(key)` boundary ready to swap for Redis in Phase 2.
- **Alternatives considered:** Redis-backed rate limiting immediately or `slowapi`.
- **Tradeoff:** Counters live in each worker process's memory rather than being shared across multiple backend instances until Redis is added in Phase 2.

## 14. Security Headers, Explicit CORS & Request Body Size Limit
- **Decision:** Add middleware for `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, and `Strict-Transport-Security` (in production), restrict CORS origins/methods/headers explicitly (rejecting `*` in production), and cap request bodies at `64 KB` (`413 CONTENT_TOO_LARGE`).
- **Why:** Prevents clickjacking, MIME sniffing, overly broad cross-origin access, and oversized-payload memory exhaustion at the API edge.
- **Alternatives considered:** Relying solely on reverse-proxy/hosting defaults.
- **Tradeoff:** Enforcing security headers and payload caps inside FastAPI ensures consistent protection across local dev, Docker, and any cloud host.

## 15. Production Container Startup Migrations (`alembic upgrade head`) & Hosting Split
- **Decision:** Run `alembic upgrade head` in `backend/scripts/start.sh` right before `uvicorn` starts, inside a non-root `python:3.12.6-slim` container (`uv sync --frozen --no-dev`), and deploy across Neon (Postgres) + Render (backend) + Vercel (frontend).
- **Why:** Free-tier web hosts like Render do not run a separate paid pre-deploy release job, so running idempotent migrations at container boot ensures schema updates apply automatically on deploy. Splitting static frontend (Vercel), container API (Render), and serverless Postgres (Neon) avoids 30-day database expiry and keeps cold starts fast on the UI.
- **Alternatives considered:** Running migrations manually from a laptop before deploy, or hosting frontend + backend + Postgres on one VPS.
- **Tradeoff:** If the app later scales to multiple backend replicas booting simultaneously, migrations should move to a dedicated single-run release job so two containers do not race on `alembic upgrade`.

## 16. Env-Gated Demo Login Helpers (`VITE_SHOW_DEMO_HELP`)
- **Decision:** Keep the login form completely credential-free in source code and render one-click demo buttons only when `VITE_SHOW_DEMO_HELP=true` and `VITE_DEMO_*` environment variables are explicitly supplied at build time.
- **Why:** Prevents hardcoding passwords or admin credentials in version control while letting a live portfolio demo offer convenient one-click access (and allowing public deployments to omit `VITE_DEMO_ADMIN_*` if read-only/standard access is preferred).
- **Alternatives considered:** Embedding demo credentials directly in `LoginPage.tsx`, or adding unauthenticated guest endpoints.
- **Tradeoff:** Vite bundles `VITE_*` variables into the client build when enabled, so demo accounts configured via these flags must strictly use throwaway seeded demo passwords and sample data.
