import uuid

from fastapi.testclient import TestClient

from app.models.user import User


def test_user_can_create_and_get_own_request(
    client: TestClient,
    regular_user: User,
    user_auth_headers: dict[str, str],
) -> None:
    create_response = client.post(
        "/api/v1/requests",
        headers=user_auth_headers,
        json={
            "title": "  Monitor flickers on HDMI  ",
            "description": "  External display flickers every few seconds.  ",
            "category": "hardware",
            "priority": "high",
            "status": "resolved",
            "created_by": str(uuid.uuid4()),
        },
    )

    assert create_response.status_code == 201
    created = create_response.json()
    assert created["title"] == "Monitor flickers on HDMI"
    assert created["description"] == "External display flickers every few seconds."
    assert created["category"] == "hardware"
    assert created["priority"] == "high"
    # Client-supplied status and created_by must be ignored on create.
    assert created["status"] == "open"
    assert created["created_by"] == str(regular_user.id)
    assert created["assigned_to"] is None
    assert created["resolved_at"] is None

    get_response = client.get(
        f"/api/v1/requests/{created['id']}",
        headers=user_auth_headers,
    )
    assert get_response.status_code == 200
    assert get_response.json()["id"] == created["id"]


def test_user_list_shows_only_own_requests_while_admin_sees_all(
    client: TestClient,
    regular_user: User,
    second_user: User,
    user_auth_headers: dict[str, str],
    second_user_auth_headers: dict[str, str],
    admin_auth_headers: dict[str, str],
) -> None:
    r1 = client.post(
        "/api/v1/requests",
        headers=user_auth_headers,
        json={
            "title": "User one ticket",
            "description": "Owned by regular_user",
            "category": "software",
        },
    )
    assert r1.status_code == 201

    r2 = client.post(
        "/api/v1/requests",
        headers=second_user_auth_headers,
        json={
            "title": "User two ticket",
            "description": "Owned by second_user",
            "category": "network",
        },
    )
    assert r2.status_code == 201

    user_list = client.get("/api/v1/requests", headers=user_auth_headers)
    assert user_list.status_code == 200
    user_body = user_list.json()
    assert user_body["total"] == 1
    assert len(user_body["items"]) == 1
    assert user_body["items"][0]["created_by"] == str(regular_user.id)

    admin_list = client.get("/api/v1/requests?limit=1&offset=0", headers=admin_auth_headers)
    assert admin_list.status_code == 200
    admin_body = admin_list.json()
    assert admin_body["total"] == 2
    assert admin_body["limit"] == 1
    assert admin_body["offset"] == 0
    assert len(admin_body["items"]) == 1


def test_user_cannot_read_other_users_request_by_id(
    client: TestClient,
    user_auth_headers: dict[str, str],
    second_user_auth_headers: dict[str, str],
    admin_auth_headers: dict[str, str],
) -> None:
    created = client.post(
        "/api/v1/requests",
        headers=second_user_auth_headers,
        json={
            "title": "Private access request",
            "description": "Sensitive request belonging to user two.",
            "category": "access",
        },
    ).json()

    forbidden_resp = client.get(
        f"/api/v1/requests/{created['id']}",
        headers=user_auth_headers,
    )
    assert forbidden_resp.status_code == 403
    assert forbidden_resp.json()["error"]["code"] == "FORBIDDEN"

    # Admin can inspect any user's request.
    admin_resp = client.get(
        f"/api/v1/requests/{created['id']}",
        headers=admin_auth_headers,
    )
    assert admin_resp.status_code == 200
    assert admin_resp.json()["id"] == created["id"]


def test_requests_endpoints_require_authentication(client: TestClient) -> None:
    assert client.post("/api/v1/requests", json={}).status_code == 401
    assert client.get("/api/v1/requests").status_code == 401
    assert client.get(f"/api/v1/requests/{uuid.uuid4()}").status_code == 401


def test_get_unknown_request_returns_404(
    client: TestClient,
    user_auth_headers: dict[str, str],
) -> None:
    response = client.get(
        f"/api/v1/requests/{uuid.uuid4()}",
        headers=user_auth_headers,
    )

    assert response.status_code == 404
    assert response.json()["error"]["code"] == "REQUEST_NOT_FOUND"


def test_create_request_validation_errors_return_422(
    client: TestClient,
    user_auth_headers: dict[str, str],
) -> None:
    short_title = client.post(
        "/api/v1/requests",
        headers=user_auth_headers,
        json={
            "title": "ab",
            "description": "Valid description",
            "category": "other",
        },
    )
    assert short_title.status_code == 422
    assert short_title.json()["error"]["code"] == "VALIDATION_ERROR"

    blank_description = client.post(
        "/api/v1/requests",
        headers=user_auth_headers,
        json={
            "title": "Valid title",
            "description": "   ",
            "category": "other",
        },
    )
    assert blank_description.status_code == 422
    assert blank_description.json()["error"]["code"] == "VALIDATION_ERROR"

    bad_category = client.post(
        "/api/v1/requests",
        headers=user_auth_headers,
        json={
            "title": "Valid title",
            "description": "Valid description",
            "category": "billing",
        },
    )
    assert bad_category.status_code == 422
    assert bad_category.json()["error"]["code"] == "VALIDATION_ERROR"
