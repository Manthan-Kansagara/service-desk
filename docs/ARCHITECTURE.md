# System Architecture

## Component Overview

```mermaid
flowchart TB
    User["User / Admin Browser"] -->|"Static Assets (HTTPS)"| Vercel["Vercel CDN (React + Vite SPA)"]
    User -->|"API Requests (HTTPS JSON)"| Render["Render Container (FastAPI + Uvicorn)"]
    Render -->|"SQLAlchemy 2.x + Psycopg 3"| Neon[("Neon PostgreSQL 16 + pg_trgm")]
    Render -->|"HTTPS Chat Completions (10s timeout)"| Groq["Groq LLM API"]
```

## Request Flow Example (`PATCH /api/v1/requests/{id}`)

```mermaid
sequenceDiagram
    participant Client as React Frontend
    participant MW as Middleware (CORS, Headers, Body Size, Request ID)
    participant Router as FastAPI Router (api/requests.py)
    participant Service as Request Service (services/request_service.py)
    participant DB as PostgreSQL

    Client->>MW: PATCH /api/v1/requests/{id} + Bearer JWT
    MW->>Router: Validated size & request_id attached
    Router->>Router: get_current_user() verifies JWT & active user
    Router->>Service: update_request(id, payload, current_user)
    Service->>DB: SELECT request WHERE id = :id
    Service->>Service: Check ownership/role & ALLOWED_STATUS_TRANSITIONS
    Service->>DB: UPDATE requests + INSERT activity_log (single transaction)
    DB-->>Service: Committed row
    Service-->>Router: ServiceRequest
    Router-->>MW: 200 OK RequestResponse JSON
    MW-->>Client: Response + X-Request-ID + Security Headers
```

## Data Model (ER Diagram)

```mermaid
erDiagram
    USERS ||--o{ REQUESTS : "creates (created_by)"
    USERS ||--o{ REQUESTS : "handles (assigned_to)"
    USERS ||--o{ COMMENTS : "writes (author_id)"
    USERS ||--o{ ACTIVITY_LOG : "performs (actor_id)"
    REQUESTS ||--o{ COMMENTS : "has"
    REQUESTS ||--o{ ACTIVITY_LOG : "records"

    USERS {
        uuid id PK
        string email UK
        string full_name
        string password_hash
        string role
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }

    REQUESTS {
        uuid id PK
        string title
        text description
        string category
        string priority
        string status
        uuid created_by FK
        uuid assigned_to FK
        timestamptz resolved_at
        timestamptz created_at
        timestamptz updated_at
    }

    COMMENTS {
        uuid id PK
        uuid request_id FK
        uuid author_id FK
        text body
        timestamptz created_at
        timestamptz updated_at
    }

    ACTIVITY_LOG {
        uuid id PK
        uuid request_id FK
        uuid actor_id FK
        string action
        jsonb details
        timestamptz created_at
        timestamptz updated_at
    }
```

## Repository Folder Guide

- `backend/app/api/`: Thin FastAPI routers (`auth.py`, `users.py`, `requests.py`, `dashboard.py`, `ai.py`, `health.py`) and request dependencies (`deps.py`). Routers only handle HTTP parsing, dependencies, and response serialization.
- `backend/app/services/`: Business rules (`auth_service.py`, `user_service.py`, `request_service.py`, `comment_service.py`, `activity_service.py`, `dashboard_service.py`, `ai_service.py`), ownership checks, status state machine, and atomic audit logging.
- `backend/app/models/`: Typed SQLAlchemy 2.x ORM models with database `CHECK`, `UNIQUE`, and `FOREIGN KEY` constraints plus B-tree and `pg_trgm` GIN indexes.
- `backend/app/schemas/`: Pydantic v2 request/response models and field validators.
- `backend/app/core/`: Cross-cutting infrastructure (`config.py`, `security.py`, `errors.py`, `logging.py`, `rate_limit.py`, `security_headers.py`).
- `backend/app/db/`: SQLAlchemy declarative base (`base.py`) and session factory (`session.py`).
- `backend/app/llm/`: `LLMClient` protocol (`base.py`), `OpenAICompatibleLLMClient` (`provider.py`), and versioned prompt files (`prompts/`).
- `backend/migrations/`: Alembic database migrations (`alembic upgrade head`).
- `backend/scripts/`: Demo seeding (`seed.py`) and container startup script (`start.sh`).
- `backend/tests/`: Isolated `pytest` suite running against `service_desk_test` with per-test `SAVEPOINT` rollbacks and mocked LLM transports.
- `frontend/src/api/`: Typed `fetch` client (`client.ts`), error parser, and endpoint helpers.
- `frontend/src/hooks/`: In-memory auth context (`useAuth.tsx`) and TanStack Query hooks (`useRequests.ts`, `useAdmin.ts`).
- `frontend/src/components/`: Reusable UI components (`Layout.tsx`, `ProtectedRoute.tsx`, `RequestListBoard.tsx`, `StatusBadges.tsx`, `ToastProvider.tsx`).
- `frontend/src/pages/`: Route-level pages for users and admins (`LoginPage`, `RegisterPage`, `RequestsListPage`, `NewRequestPage`, `RequestDetailPage`, `AdminRequestsPage`, `AdminUsersPage`, `AdminDashboardPage`, `NotFoundPage`).
- `frontend/src/tests/`: Vitest + React Testing Library integration tests.
- `docs/`: Architecture diagrams and technical design documentation.
