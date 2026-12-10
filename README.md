# Service Desk

A multi-user service request and operations tracking application built with FastAPI, PostgreSQL, and React.
Users can submit and track support requests, admins can triage and manage status transitions, and an optional AI helper suggests request categories and summaries.

## Local Development (Backend Skeleton)

Copy `.env.example` to `.env`, start PostgreSQL with Docker, and run the FastAPI server from `backend/`:

```powershell
Copy-Item .env.example .env
docker compose up -d
cd backend
uv sync
uv run uvicorn app.main:app --reload
```

API docs are available at `http://localhost:8000/docs` when running locally.
