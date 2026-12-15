# Service Desk

![CI](https://github.com/Manthan-Kansagara/service-desk/actions/workflows/ci.yml/badge.svg)

A full-stack multi-user service request and operations tracking app built with FastAPI, PostgreSQL, and React + TypeScript.
Users can submit requests, track status transitions, and collaborate via comments and automatic audit logs, while admins manage queues, users, and operational metrics.
Includes an optional AI triage helper (`POST /api/v1/ai/suggest`) with strict schema validation, rate limiting, and graceful `503` fallback so core workflows never break.

## Live Demo

- **Web App (Vercel):** https://service-desk-xi.vercel.app
- **API & Swagger Docs (Render):** https://service-desk-3k1a.onrender.com/docs

> **Cold-start note:** The backend runs on Render's free tier and PostgreSQL runs on Neon's free tier. If the app has been idle for 15+ minutes, the first request can take ~30–60 seconds while the container wakes up. Phase 2 upgrades (SLA timers, Redis rate limits & stats cache, RAG ticket deflection, CSV export, Playwright E2E) live on the `phase2` branch and run together live in the unified [AI Ops Copilot](https://github.com/Manthan-Kansagara/ai-ops-copilot) platform.

### Demo Login Credentials (Fake Seed Data)

| Role | Email | Password |
|---|---|---|
| Admin | `admin@example.com` | `AdminDemoPassword123!` |
| User | `priya@example.com` | `UserDemoPassword123!` |
| User | `sam@example.com` | `UserDemoPassword123!` |

## Features

- **Authentication & RBAC:** Registration, Argon2id password hashing, short-lived in-memory Bearer JWTs paired with rotating `httpOnly` refresh cookies (`/auth/refresh` with reuse detection, `/auth/logout`), `user` and `admin` roles, env-gated demo login helpers (`VITE_SHOW_DEMO_HELP`), and server-side ownership checks on every request.
- **Request Workflow & State Machine:** Enforces allowed transitions (`open -> in_progress -> resolved -> closed`, plus `resolved -> in_progress`), returning `409 Conflict` on invalid transitions and automatically managing `resolved_at`.
- **Search, Filtering & Admin Queues:** Filter by status, priority, category, assignee, or `unassigned=true`; admin queue tabs (`All`, `Unassigned`, `Assigned to me`, `Urgent`) and one-click **Assign to me**; title/description search accelerated by PostgreSQL `pg_trgm` GIN indexes; sort and paginate (`{items, total, limit, offset}`).
- **Comments, Internal Notes & Automatic Activity Log:** Supports public comments plus admin-only internal notes (`is_internal`) hidden from requesters across comment lists, totals, and activity logs; mutations and comments atomically record `activity_log` entries (`created`, `assigned`, `priority_changed`, `category_changed`, `status_changed`, `commented`) in the same database transaction.
- **Admin Dashboard & User Management:** SQL-aggregated metrics (counts by status/priority/category, average resolution hours, 14-day daily trend) and user role/activation management with self-lockout protection.
- **Optional AI Triage Helper:** "Suggest category & summary" button calls `POST /api/v1/ai/suggest` behind an `LLMClient` protocol (Groq Chat Completions), wrapped in prompt-injection delimiters, a `10s` timeout, per-user rate limiting, and `503 AI_UNAVAILABLE` fallback.
- **Security Hardening:** In-process rate limiting on login/register/AI, security headers (`nosniff`, `DENY`, `Referrer-Policy`, HSTS in production), explicit CORS allowlists, `64 KB` payload cap, and standardized JSON error responses.

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite 8, TypeScript (strict), React Router, TanStack Query, Tailwind CSS v4 |
| Backend | Python 3.12, FastAPI, Pydantic v2, SQLAlchemy 2.x (sync), Alembic |
| Database | PostgreSQL 16 (`pg_trgm` extension for substring search) |
| Auth & Security | `pwdlib[argon2]`, `pyjwt`, `email-validator`, sliding-window rate limiter |
| LLM Integration | `httpx` behind `LLMClient` protocol (Groq `openai/gpt-oss-20b`) |
| Testing & Quality | `pytest` + `httpx`, `ruff`, `mypy`, Vitest + React Testing Library, ESLint, Prettier |
| Deployment | Docker (`python:3.12.6-slim`, non-root), Render, Neon Postgres, Vercel, GitHub Actions CI |

## Architecture Overview

```mermaid
flowchart LR
    Browser["React SPA (Vercel)"] -->|"/api/* rewrite + JWT + Cookie"| API["FastAPI API (Render)"]
    API -->|"SQLAlchemy + Alembic"| DB[("PostgreSQL (Neon)")]
    API -->|"HTTPS 10s timeout"| LLM["Groq LLM API"]
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the request sequence diagram, database ER diagram, and folder breakdown.

## Run Locally (Windows PowerShell)

1. **Clone and configure environment variables:**
   ```powershell
   git clone https://github.com/Manthan-Kansagara/service-desk.git
   cd service-desk
   Copy-Item .env.example .env
   Copy-Item frontend\.env.example frontend\.env
   ```

2. **Start PostgreSQL (main + test DB) with Docker:**
   ```powershell
   docker compose up -d
   ```

3. **Run backend migrations, seed demo data, and start FastAPI:**
   ```powershell
   cd backend
   uv sync --python 3.12
   uv run --no-sync alembic upgrade head
   uv run --no-sync python -m scripts.seed
   uv run --no-sync uvicorn app.main:app --reload
   ```

4. **Start the React frontend (in a second terminal):**
   ```powershell
   cd frontend
   npm install
   npm run dev
   ```

5. Open `http://localhost:5173` in your browser (Swagger API docs: `http://127.0.0.1:8000/docs`).

## Environment Variables

### Backend (`.env`)

| Variable | Required | Dev Default | Purpose |
|---|---|---|---|
| `APP_NAME` | No | `Service Desk` | Service display name |
| `APP_VERSION` | No | `0.1.0` | Version reported at `/` |
| `APP_ENV` | Yes (prod) | `development` | Enables production safety checks (`production`) |
| `DEBUG` | Yes (prod) | `true` | Must be `false` in production |
| `LOG_LEVEL` | No | `INFO` | Python logging level |
| `DATABASE_URL` | Yes | `postgresql+psycopg://postgres:postgres@localhost:5434/service_desk` | Primary Postgres connection URL |
| `TEST_DATABASE_URL` | Tests only | `postgresql+psycopg://postgres:postgres@localhost:5434/service_desk_test` | Isolated Postgres test DB |
| `JWT_SECRET` | Yes (prod) | Dev placeholder | 32+ char HS256 signing key |
| `JWT_ALGORITHM` | No | `HS256` | JWT signing algorithm |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | No | `30` | Access token lifetime |
| `REFRESH_TOKEN_EXPIRE_DAYS` | No | `7` | Refresh cookie lifetime in days |
| `LLM_PROVIDER` | No | `groq` | Configured LLM provider name |
| `LLM_MODEL` | No | `openai/gpt-oss-20b` | Model identifier |
| `LLM_BASE_URL` | No | `https://api.groq.com/openai/v1` | OpenAI-compatible API base URL |
| `LLM_API_KEY` | Optional | Empty | API key for `/api/v1/ai/suggest` (`503` fallback if empty) |
| `LLM_TIMEOUT_SECONDS` | No | `10.0` | Upstream LLM timeout |
| `AI_SUGGEST_MAX_REQUESTS` | No | `10` | Per-user AI suggest burst limit |
| `AI_SUGGEST_WINDOW_SECONDS` | No | `60` | AI suggest rate-limit window |
| `AUTH_RATE_LIMIT_MAX_REQUESTS` | No | `10` | Per-IP login/register burst limit |
| `AUTH_RATE_LIMIT_WINDOW_SECONDS` | No | `60` | Auth rate-limit window |
| `REFRESH_RATE_LIMIT_MAX_REQUESTS` | No | `60` | Per-IP refresh token burst limit |
| `REFRESH_RATE_LIMIT_WINDOW_SECONDS` | No | `60` | Refresh rate-limit window |
| `MAX_REQUEST_BODY_BYTES` | No | `65536` | Max request payload size (`413` above limit) |
| `CORS_ORIGINS` | Yes (prod) | `http://localhost:5173,http://127.0.0.1:5173` | Comma-separated allowed browser origins |

### Frontend (`frontend/.env`)

| Variable | Required | Dev Default | Purpose |
|---|---|---|---|
| `VITE_API_BASE_URL` | Optional | Empty (uses Vite `/api` proxy / Vercel `/api/*` rewrite) | Set only if bypassing the same-origin `/api` proxy |
| `VITE_SHOW_DEMO_HELP` | No | `false` | Set to `true` to show optional demo sign-in buttons on `/login` |
| `VITE_DEMO_USER_EMAIL` | Optional | Empty | Seeded demo standard-user email shown when `VITE_SHOW_DEMO_HELP=true` |
| `VITE_DEMO_USER_PASSWORD` | Optional | Empty | Seeded demo standard-user password |
| `VITE_DEMO_ADMIN_EMAIL` | Optional | Empty | Seeded demo admin email shown when `VITE_SHOW_DEMO_HELP=true` |
| `VITE_DEMO_ADMIN_PASSWORD` | Optional | Empty | Seeded demo admin password |

## Running Tests & Quality Checks

### Backend
```powershell
cd backend
uv run --no-sync ruff check .
uv run --no-sync ruff format --check .
uv run --no-sync mypy app
uv run --no-sync pytest -v
```

### Frontend
```powershell
cd frontend
npm run lint
npm run format:check
npm run typecheck
npm test
npm run build
```

## API Overview

Full interactive OpenAPI documentation is available at `/docs`.

| Group | Endpoints | Access |
|---|---|---|
| Meta / Health | `GET /`, `GET /api/v1/health` | Public |
| Auth | `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `POST /api/v1/auth/refresh`, `POST /api/v1/auth/logout`, `GET /api/v1/auth/me` | Public / Cookie / Authenticated |
| Users | `GET /api/v1/users`, `PATCH /api/v1/users/{id}` | Admin |
| Requests | `POST /api/v1/requests`, `GET /api/v1/requests`, `GET /api/v1/requests/{id}`, `PATCH /api/v1/requests/{id}` | Owner / Admin |
| Comments & Activity | `POST /api/v1/requests/{id}/comments`, `GET /api/v1/requests/{id}/comments`, `GET /api/v1/requests/{id}/activity` | Owner / Admin |
| Dashboard | `GET /api/v1/dashboard/stats` | Admin |
| AI Helper | `POST /api/v1/ai/suggest` | Authenticated |

## Design Decisions & Tradeoffs

Key architectural choices and tradeoffs are documented in [DECISIONS.md](DECISIONS.md), including:
- Synchronous SQLAlchemy 2.x sessions vs async sessions
- Dedicated PostgreSQL test DB vs SQLite
- Short-lived in-memory JWTs + rotating `httpOnly` refresh cookies (via Vercel `/api/*` rewrite) vs `localStorage`
- `pg_trgm` GIN indexes for substring search
- Same-transaction `activity_log` writes, admin-only internal notes, and omitting `DELETE /requests/{id}`
- `LLMClient` protocol abstraction and `503 AI_UNAVAILABLE` graceful degradation
- Env-gated demo login helpers (`VITE_SHOW_DEMO_HELP`) vs committed credentials

## Known Limitations

- **Free-tier cold starts:** Render web services sleep after 15 minutes of inactivity, and Neon computes scale to zero after 5 minutes.
- **In-process rate limiting:** Sliding-window counters live in a single server process rather than a shared distributed store.
- **Same-origin cookie proxy:** Refresh cookies rely on Vite's `/api` proxy locally and Vercel's `/api/*` rewrite in production (`VITE_API_BASE_URL` left empty).

## What I Would Improve Next

- Add Redis-backed rate limiting and dashboard summary caching for multi-instance deployments.
- Add email/webhook notifications and SLA timers with overdue badges when tickets stay unresolved.
- Add file attachments and knowledge-base article suggestions (linking a RAG assistant) before ticket creation.
