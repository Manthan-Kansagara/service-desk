import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings, validate_startup_settings
from app.main import create_app


def test_security_headers_present_on_responses(client: TestClient) -> None:
    response = client.get("/")

    assert response.status_code == 200
    assert response.headers["X-Content-Type-Options"] == "nosniff"
    assert response.headers["X-Frame-Options"] == "DENY"
    assert response.headers["Referrer-Policy"] == "strict-origin-when-cross-origin"
    assert response.headers["Permissions-Policy"] == "camera=(), microphone=(), geolocation=()"
    assert "Strict-Transport-Security" not in response.headers


def test_hsts_header_enabled_in_production() -> None:
    prod_settings = Settings(
        app_env="production",
        debug=False,
        database_url="postgresql+psycopg://app:secret@db.example.com:5432/service_desk",
        jwt_secret="a-very-strong-production-secret-over-32-chars",
        cors_origins="https://service-desk.example.com",
    )
    prod_app = create_app(settings=prod_settings)
    with TestClient(prod_app) as prod_client:
        response = prod_client.get("/")

    assert response.status_code == 200
    assert response.headers["Strict-Transport-Security"] == "max-age=31536000; includeSubDomains"


def test_login_rate_limit_blocks_burst_per_ip(client: TestClient) -> None:
    for _ in range(10):
        resp = client.post(
            "/api/v1/auth/login",
            headers={"X-Forwarded-For": "203.0.113.10"},
            json={"email": "nobody@example.com", "password": "wrongpassword"},
        )
        assert resp.status_code == 401

    limited = client.post(
        "/api/v1/auth/login",
        headers={"X-Forwarded-For": "203.0.113.10"},
        json={"email": "nobody@example.com", "password": "wrongpassword"},
    )
    assert limited.status_code == 429
    assert limited.json()["error"]["code"] == "RATE_LIMIT_EXCEEDED"

    # A different client IP is unaffected.
    other_ip = client.post(
        "/api/v1/auth/login",
        headers={"X-Forwarded-For": "203.0.113.99"},
        json={"email": "nobody@example.com", "password": "wrongpassword"},
    )
    assert other_ip.status_code == 401


def test_cors_allows_configured_origin_and_blocks_unknown_origin(client: TestClient) -> None:
    allowed = client.get("/", headers={"Origin": "http://localhost:5173"})
    assert allowed.status_code == 200
    assert allowed.headers.get("Access-Control-Allow-Origin") == "http://localhost:5173"

    blocked = client.get("/", headers={"Origin": "https://evil.example.com"})
    assert blocked.status_code == 200
    assert "Access-Control-Allow-Origin" not in blocked.headers


def test_production_startup_rejects_wildcard_or_empty_cors() -> None:
    wildcard_settings = Settings(
        app_env="production",
        debug=False,
        database_url="postgresql+psycopg://app:secret@db.example.com:5432/service_desk",
        jwt_secret="a-very-strong-production-secret-over-32-chars",
        cors_origins="*",
    )
    with pytest.raises(RuntimeError, match="CORS_ORIGINS"):
        validate_startup_settings(wildcard_settings)


def test_oversized_request_body_returns_413_with_standard_error(
    client: TestClient,
    user_auth_headers: dict[str, str],
) -> None:
    oversized = {"title": "Big payload", "description": "a" * 70000, "category": "other"}
    response = client.post(
        "/api/v1/requests",
        headers={**user_auth_headers, "Origin": "http://localhost:5173"},
        json=oversized,
    )

    assert response.status_code == 413
    assert response.json()["error"]["code"] == "CONTENT_TOO_LARGE"
    assert response.headers["X-Content-Type-Options"] == "nosniff"
    assert response.headers.get("Access-Control-Allow-Origin") == "http://localhost:5173"
