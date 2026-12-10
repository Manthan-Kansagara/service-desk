from datetime import UTC, datetime, timedelta

import jwt
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.models.user import User
from app.schemas.auth import LoginRequest
from scripts.seed import DEMO_USERS


def test_register_creates_standard_user_and_hides_password_hash(client: TestClient) -> None:
    response = client.post(
        "/api/v1/auth/register",
        json={
            "email": "Alice.Smith@Example.com",
            "full_name": "  Alice Smith  ",
            "password": "StrongPassword123",
            "role": "admin",
        },
    )

    assert response.status_code == 201
    body = response.json()
    assert body["email"] == "alice.smith@example.com"
    assert body["full_name"] == "Alice Smith"
    assert body["role"] == "user"
    assert body["is_active"] is True
    assert "password_hash" not in body
    assert "password" not in body


def test_register_duplicate_email_returns_409(client: TestClient, regular_user: User) -> None:
    response = client.post(
        "/api/v1/auth/register",
        json={
            "email": regular_user.email.upper(),
            "full_name": "Duplicate User",
            "password": "StrongPassword123",
        },
    )

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "EMAIL_ALREADY_EXISTS"


def test_register_short_password_returns_422(client: TestClient) -> None:
    response = client.post(
        "/api/v1/auth/register",
        json={
            "email": "short@example.com",
            "full_name": "Short Pass",
            "password": "short",
        },
    )

    assert response.status_code == 422
    assert response.json()["error"]["code"] == "VALIDATION_ERROR"


def test_login_returns_token_and_me_returns_current_user(
    client: TestClient,
    regular_user: User,
) -> None:
    login_response = client.post(
        "/api/v1/auth/login",
        json={"email": regular_user.email, "password": "Password123!"},
    )

    assert login_response.status_code == 200
    token_body = login_response.json()
    assert token_body["token_type"] == "bearer"
    token = token_body["access_token"]

    me_response = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert me_response.status_code == 200
    me_body = me_response.json()
    assert me_body["id"] == str(regular_user.id)
    assert me_body["email"] == regular_user.email
    assert me_body["role"] == "user"
    assert "password_hash" not in me_body


def test_login_with_wrong_password_returns_401(client: TestClient, regular_user: User) -> None:
    response = client.post(
        "/api/v1/auth/login",
        json={"email": regular_user.email, "password": "WrongPassword!"},
    )

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "INVALID_CREDENTIALS"


def test_login_for_inactive_user_returns_403(
    client: TestClient,
    db_session: Session,
    regular_user: User,
) -> None:
    regular_user.is_active = False
    db_session.commit()

    response = client.post(
        "/api/v1/auth/login",
        json={"email": regular_user.email, "password": "Password123!"},
    )

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "ACCOUNT_INACTIVE"


def test_me_without_token_returns_401(client: TestClient) -> None:
    response = client.get("/api/v1/auth/me")

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "NOT_AUTHENTICATED"


def test_me_with_invalid_token_returns_401(client: TestClient) -> None:
    response = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": "Bearer not-a-real-jwt"},
    )

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "INVALID_TOKEN"


def test_me_with_expired_token_returns_401(
    client: TestClient,
    regular_user: User,
    test_settings: Settings,
) -> None:
    expired_payload = {
        "sub": str(regular_user.id),
        "role": regular_user.role,
        "exp": datetime.now(UTC) - timedelta(minutes=5),
    }
    expired_token = jwt.encode(
        expired_payload,
        test_settings.jwt_secret,
        algorithm=test_settings.jwt_algorithm,
    )

    response = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {expired_token}"},
    )

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "INVALID_TOKEN"


def test_me_with_deactivated_user_returns_403(
    client: TestClient,
    db_session: Session,
    regular_user: User,
    user_auth_headers: dict[str, str],
) -> None:
    regular_user.is_active = False
    db_session.commit()

    response = client.get("/api/v1/auth/me", headers=user_auth_headers)

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "ACCOUNT_INACTIVE"


def test_seed_demo_users_pass_login_validation() -> None:
    for spec in DEMO_USERS:
        parsed = LoginRequest(email=spec.email, password=spec.password)
        assert parsed.email == spec.email
