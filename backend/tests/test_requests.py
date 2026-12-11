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


def _create_sample_request(
    client: TestClient,
    headers: dict[str, str],
    *,
    title: str = "Sample ticket",
    description: str = "Sample description",
    category: str = "software",
    priority: str = "medium",
) -> dict[str, object]:
    resp = client.post(
        "/api/v1/requests",
        headers=headers,
        json={
            "title": title,
            "description": description,
            "category": category,
            "priority": priority,
        },
    )
    assert resp.status_code == 201
    return dict(resp.json())


def test_admin_status_transitions_and_resolved_at_lifecycle(
    client: TestClient,
    user_auth_headers: dict[str, str],
    admin_auth_headers: dict[str, str],
) -> None:
    ticket = _create_sample_request(client, user_auth_headers)
    req_id = ticket["id"]

    # Invalid jump: open -> resolved must fail with 409.
    jump_resp = client.patch(
        f"/api/v1/requests/{req_id}",
        headers=admin_auth_headers,
        json={"status": "resolved"},
    )
    assert jump_resp.status_code == 409
    assert jump_resp.json()["error"]["code"] == "INVALID_STATUS_TRANSITION"

    # open -> in_progress
    in_progress = client.patch(
        f"/api/v1/requests/{req_id}",
        headers=admin_auth_headers,
        json={"status": "in_progress"},
    )
    assert in_progress.status_code == 200
    assert in_progress.json()["status"] == "in_progress"
    assert in_progress.json()["resolved_at"] is None

    # in_progress -> resolved sets resolved_at
    resolved = client.patch(
        f"/api/v1/requests/{req_id}",
        headers=admin_auth_headers,
        json={"status": "resolved"},
    )
    assert resolved.status_code == 200
    assert resolved.json()["status"] == "resolved"
    assert resolved.json()["resolved_at"] is not None

    # resolved -> in_progress (reopen) clears resolved_at
    reopened = client.patch(
        f"/api/v1/requests/{req_id}",
        headers=admin_auth_headers,
        json={"status": "in_progress"},
    )
    assert reopened.status_code == 200
    assert reopened.json()["status"] == "in_progress"
    assert reopened.json()["resolved_at"] is None

    # in_progress -> resolved -> closed
    assert (
        client.patch(
            f"/api/v1/requests/{req_id}",
            headers=admin_auth_headers,
            json={"status": "resolved"},
        ).status_code
        == 200
    )
    closed = client.patch(
        f"/api/v1/requests/{req_id}",
        headers=admin_auth_headers,
        json={"status": "closed"},
    )
    assert closed.status_code == 200
    assert closed.json()["status"] == "closed"

    # closed -> in_progress is forbidden by state machine
    reopen_closed = client.patch(
        f"/api/v1/requests/{req_id}",
        headers=admin_auth_headers,
        json={"status": "in_progress"},
    )
    assert reopen_closed.status_code == 409
    assert reopen_closed.json()["error"]["code"] == "INVALID_STATUS_TRANSITION"


def test_admin_can_assign_unassign_and_update_priority_category(
    client: TestClient,
    admin_user: User,
    regular_user: User,
    user_auth_headers: dict[str, str],
    admin_auth_headers: dict[str, str],
) -> None:
    ticket = _create_sample_request(client, user_auth_headers)
    req_id = ticket["id"]

    # Assign to active admin + update priority and category
    assigned = client.patch(
        f"/api/v1/requests/{req_id}",
        headers=admin_auth_headers,
        json={
            "assigned_to": str(admin_user.id),
            "priority": "urgent",
            "category": "network",
        },
    )
    assert assigned.status_code == 200
    assert assigned.json()["assigned_to"] == str(admin_user.id)
    assert assigned.json()["priority"] == "urgent"
    assert assigned.json()["category"] == "network"

    # Unassign explicitly via null
    unassigned = client.patch(
        f"/api/v1/requests/{req_id}",
        headers=admin_auth_headers,
        json={"assigned_to": None},
    )
    assert unassigned.status_code == 200
    assert unassigned.json()["assigned_to"] is None

    # Cannot assign to a normal (non-admin) user
    bad_assignee = client.patch(
        f"/api/v1/requests/{req_id}",
        headers=admin_auth_headers,
        json={"assigned_to": str(regular_user.id)},
    )
    assert bad_assignee.status_code == 422
    assert bad_assignee.json()["error"]["code"] == "INVALID_ASSIGNEE"

    # Unknown assignee UUID -> 404
    missing_assignee = client.patch(
        f"/api/v1/requests/{req_id}",
        headers=admin_auth_headers,
        json={"assigned_to": str(uuid.uuid4())},
    )
    assert missing_assignee.status_code == 404
    assert missing_assignee.json()["error"]["code"] == "USER_NOT_FOUND"


def test_role_aware_patch_permissions_for_users(
    client: TestClient,
    user_auth_headers: dict[str, str],
    second_user_auth_headers: dict[str, str],
    admin_auth_headers: dict[str, str],
) -> None:
    ticket = _create_sample_request(client, user_auth_headers)
    req_id = ticket["id"]

    # Unauthenticated PATCH -> 401
    assert client.patch(f"/api/v1/requests/{req_id}", json={"status": "closed"}).status_code == 401

    # Owner cannot change priority or status to in_progress
    assert (
        client.patch(
            f"/api/v1/requests/{req_id}",
            headers=user_auth_headers,
            json={"priority": "urgent"},
        ).status_code
        == 403
    )
    assert (
        client.patch(
            f"/api/v1/requests/{req_id}",
            headers=user_auth_headers,
            json={"status": "in_progress"},
        ).status_code
        == 403
    )

    # Owner cannot close while still open (409 transition rule)
    close_open = client.patch(
        f"/api/v1/requests/{req_id}",
        headers=user_auth_headers,
        json={"status": "closed"},
    )
    assert close_open.status_code == 409
    assert close_open.json()["error"]["code"] == "INVALID_STATUS_TRANSITION"

    # Move ticket to resolved as admin
    client.patch(
        f"/api/v1/requests/{req_id}",
        headers=admin_auth_headers,
        json={"status": "in_progress"},
    )
    client.patch(
        f"/api/v1/requests/{req_id}",
        headers=admin_auth_headers,
        json={"status": "resolved"},
    )

    # Another normal user cannot close someone else's resolved ticket
    other_close = client.patch(
        f"/api/v1/requests/{req_id}",
        headers=second_user_auth_headers,
        json={"status": "closed"},
    )
    assert other_close.status_code == 403

    # Owner CAN close their own resolved ticket
    owner_close = client.patch(
        f"/api/v1/requests/{req_id}",
        headers=user_auth_headers,
        json={"status": "closed"},
    )
    assert owner_close.status_code == 200
    assert owner_close.json()["status"] == "closed"


def test_patch_validation_and_not_found(
    client: TestClient,
    user_auth_headers: dict[str, str],
    admin_auth_headers: dict[str, str],
) -> None:
    ticket = _create_sample_request(client, user_auth_headers)

    assert (
        client.patch(
            f"/api/v1/requests/{uuid.uuid4()}",
            headers=admin_auth_headers,
            json={"priority": "low"},
        ).status_code
        == 404
    )
    assert (
        client.patch(
            f"/api/v1/requests/{ticket['id']}",
            headers=admin_auth_headers,
            json={},
        ).status_code
        == 422
    )
    assert (
        client.patch(
            f"/api/v1/requests/{ticket['id']}",
            headers=admin_auth_headers,
            json={"status": None},
        ).status_code
        == 422
    )


def test_list_requests_filters_search_and_sort(
    client: TestClient,
    admin_user: User,
    user_auth_headers: dict[str, str],
    second_user_auth_headers: dict[str, str],
    admin_auth_headers: dict[str, str],
) -> None:
    t1 = _create_sample_request(
        client,
        user_auth_headers,
        title="VPN drops on home Wi-Fi",
        description="Cisco AnyConnect disconnects randomly.",
        category="network",
        priority="low",
    )
    t2 = _create_sample_request(
        client,
        second_user_auth_headers,
        title="Laptop keyboard stuck",
        description="Spacebar is unresponsive during meetings.",
        category="hardware",
        priority="urgent",
    )
    client.patch(
        f"/api/v1/requests/{t2['id']}",
        headers=admin_auth_headers,
        json={"status": "in_progress", "assigned_to": str(admin_user.id)},
    )

    # Filter by status + assigned_to
    by_status = client.get(
        f"/api/v1/requests?status=in_progress&assigned_to={admin_user.id}",
        headers=admin_auth_headers,
    )
    assert by_status.status_code == 200
    assert by_status.json()["total"] == 1
    assert by_status.json()["items"][0]["id"] == t2["id"]

    # Search q matching description case-insensitively
    by_search = client.get(
        "/api/v1/requests?q=anyconnect",
        headers=admin_auth_headers,
    )
    assert by_search.status_code == 200
    assert by_search.json()["total"] == 1
    assert by_search.json()["items"][0]["id"] == t1["id"]

    # Sort by priority_desc puts urgent (t2) before low (t1)
    by_priority = client.get(
        "/api/v1/requests?sort=priority_desc",
        headers=admin_auth_headers,
    )
    assert by_priority.status_code == 200
    items = by_priority.json()["items"]
    assert [item["id"] for item in items] == [t2["id"], t1["id"]]

    # Filter unassigned=true returns only unassigned tickets, scoped by role
    unassigned_admin = client.get(
        "/api/v1/requests?unassigned=true",
        headers=admin_auth_headers,
    )
    assert unassigned_admin.status_code == 200
    assert unassigned_admin.json()["total"] == 1
    assert unassigned_admin.json()["items"][0]["id"] == t1["id"]

    # second_user owns only t2 (assigned), so unassigned=true returns 0 for them
    unassigned_second_user = client.get(
        "/api/v1/requests?unassigned=true",
        headers=second_user_auth_headers,
    )
    assert unassigned_second_user.status_code == 200
    assert unassigned_second_user.json()["total"] == 0
