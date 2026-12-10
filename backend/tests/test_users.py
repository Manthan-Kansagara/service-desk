import uuid

from fastapi.testclient import TestClient

from app.models.user import User


def test_admin_can_list_users_with_pagination_and_filters(
    client: TestClient,
    admin_user: User,
    regular_user: User,
    admin_auth_headers: dict[str, str],
) -> None:
    response = client.get(
        "/api/v1/users?limit=1&offset=0",
        headers=admin_auth_headers,
    )

    assert response.status_code == 200
    body = response.json()
    assert body["total"] == 2
    assert body["limit"] == 1
    assert body["offset"] == 0
    assert len(body["items"]) == 1
    assert "password_hash" not in body["items"][0]

    filtered = client.get(
        f"/api/v1/users?role=user&q={regular_user.email}",
        headers=admin_auth_headers,
    )
    assert filtered.status_code == 200
    filtered_body = filtered.json()
    assert filtered_body["total"] == 1
    assert filtered_body["items"][0]["id"] == str(regular_user.id)


def test_regular_user_cannot_list_or_update_users(
    client: TestClient,
    regular_user: User,
    user_auth_headers: dict[str, str],
) -> None:
    list_response = client.get("/api/v1/users", headers=user_auth_headers)
    assert list_response.status_code == 403
    assert list_response.json()["error"]["code"] == "FORBIDDEN"

    patch_response = client.patch(
        f"/api/v1/users/{regular_user.id}",
        headers=user_auth_headers,
        json={"role": "admin"},
    )
    assert patch_response.status_code == 403
    assert patch_response.json()["error"]["code"] == "FORBIDDEN"


def test_unauthenticated_caller_cannot_access_admin_users(
    client: TestClient,
    regular_user: User,
) -> None:
    list_response = client.get("/api/v1/users")
    assert list_response.status_code == 401
    assert list_response.json()["error"]["code"] == "NOT_AUTHENTICATED"

    patch_response = client.patch(
        f"/api/v1/users/{regular_user.id}",
        json={"is_active": False},
    )
    assert patch_response.status_code == 401
    assert patch_response.json()["error"]["code"] == "NOT_AUTHENTICATED"


def test_admin_can_promote_and_deactivate_user_immediately(
    client: TestClient,
    regular_user: User,
    admin_auth_headers: dict[str, str],
    user_auth_headers: dict[str, str],
) -> None:
    patch_response = client.patch(
        f"/api/v1/users/{regular_user.id}",
        headers=admin_auth_headers,
        json={"role": "admin", "is_active": False},
    )

    assert patch_response.status_code == 200
    updated = patch_response.json()
    assert updated["id"] == str(regular_user.id)
    assert updated["role"] == "admin"
    assert updated["is_active"] is False

    # Existing token must be rejected immediately once is_active is false.
    me_response = client.get("/api/v1/auth/me", headers=user_auth_headers)
    assert me_response.status_code == 403
    assert me_response.json()["error"]["code"] == "ACCOUNT_INACTIVE"


def test_admin_update_unknown_user_returns_404(
    client: TestClient,
    admin_auth_headers: dict[str, str],
) -> None:
    response = client.patch(
        f"/api/v1/users/{uuid.uuid4()}",
        headers=admin_auth_headers,
        json={"is_active": False},
    )

    assert response.status_code == 404
    assert response.json()["error"]["code"] == "USER_NOT_FOUND"


def test_admin_update_validation_errors_return_422(
    client: TestClient,
    regular_user: User,
    admin_auth_headers: dict[str, str],
) -> None:
    empty_response = client.patch(
        f"/api/v1/users/{regular_user.id}",
        headers=admin_auth_headers,
        json={},
    )
    assert empty_response.status_code == 422
    assert empty_response.json()["error"]["code"] == "VALIDATION_ERROR"

    bad_role_response = client.patch(
        f"/api/v1/users/{regular_user.id}",
        headers=admin_auth_headers,
        json={"role": "superadmin"},
    )
    assert bad_role_response.status_code == 422
    assert bad_role_response.json()["error"]["code"] == "VALIDATION_ERROR"

    bad_limit_response = client.get(
        "/api/v1/users?limit=500",
        headers=admin_auth_headers,
    )
    assert bad_limit_response.status_code == 422
    assert bad_limit_response.json()["error"]["code"] == "VALIDATION_ERROR"


def test_admin_cannot_deactivate_or_demote_self(
    client: TestClient,
    admin_user: User,
    admin_auth_headers: dict[str, str],
) -> None:
    deactivate_self = client.patch(
        f"/api/v1/users/{admin_user.id}",
        headers=admin_auth_headers,
        json={"is_active": False},
    )
    assert deactivate_self.status_code == 409
    assert deactivate_self.json()["error"]["code"] == "CANNOT_MODIFY_OWN_ACCESS"

    demote_self = client.patch(
        f"/api/v1/users/{admin_user.id}",
        headers=admin_auth_headers,
        json={"role": "user"},
    )
    assert demote_self.status_code == 409
    assert demote_self.json()["error"]["code"] == "CANNOT_MODIFY_OWN_ACCESS"
