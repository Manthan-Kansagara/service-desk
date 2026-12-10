import uuid

from fastapi.testclient import TestClient

from app.models.user import User


def _create_request(client: TestClient, headers: dict[str, str]) -> str:
    resp = client.post(
        "/api/v1/requests",
        headers=headers,
        json={
            "title": "Printer offline on floor 3",
            "description": "Office printer shows offline status for everyone.",
            "category": "hardware",
            "priority": "medium",
        },
    )
    assert resp.status_code == 201
    return str(resp.json()["id"])


def test_comments_and_automatic_activity_timeline(
    client: TestClient,
    regular_user: User,
    admin_user: User,
    user_auth_headers: dict[str, str],
    admin_auth_headers: dict[str, str],
) -> None:
    req_id = _create_request(client, user_auth_headers)

    # Admin assigns, updates priority/category, and moves status to in_progress
    patch_resp = client.patch(
        f"/api/v1/requests/{req_id}",
        headers=admin_auth_headers,
        json={
            "assigned_to": str(admin_user.id),
            "priority": "urgent",
            "category": "network",
            "status": "in_progress",
        },
    )
    assert patch_resp.status_code == 200

    # No-op PATCH with same values must NOT create extra activity entries
    noop_resp = client.patch(
        f"/api/v1/requests/{req_id}",
        headers=admin_auth_headers,
        json={"priority": "urgent", "status": "in_progress"},
    )
    assert noop_resp.status_code == 200

    # Owner and admin both post comments
    c1 = client.post(
        f"/api/v1/requests/{req_id}/comments",
        headers=user_auth_headers,
        json={"body": "  Happens on Ethernet too.  "},
    )
    assert c1.status_code == 201
    assert c1.json()["body"] == "Happens on Ethernet too."
    assert c1.json()["author_name"] == regular_user.full_name
    assert c1.json()["author_role"] == "user"

    c2 = client.post(
        f"/api/v1/requests/{req_id}/comments",
        headers=admin_auth_headers,
        json={"body": "Checking the print server now."},
    )
    assert c2.status_code == 201
    assert c2.json()["author_name"] == admin_user.full_name
    assert c2.json()["author_role"] == "admin"

    # Comments list returns chronological thread
    comments_resp = client.get(
        f"/api/v1/requests/{req_id}/comments",
        headers=user_auth_headers,
    )
    assert comments_resp.status_code == 200
    comments_body = comments_resp.json()
    assert comments_body["total"] == 2
    assert [c["id"] for c in comments_body["items"]] == [c1.json()["id"], c2.json()["id"]]

    # Activity timeline contains created + 4 update events + 2 commented events (no noop duplicates)
    activity_resp = client.get(
        f"/api/v1/requests/{req_id}/activity",
        headers=user_auth_headers,
    )
    assert activity_resp.status_code == 200
    activity_body = activity_resp.json()
    assert activity_body["total"] == 7
    actions = [entry["action"] for entry in activity_body["items"]]
    assert actions[0] == "created"
    assert set(actions[1:5]) == {
        "assigned",
        "priority_changed",
        "category_changed",
        "status_changed",
    }
    assert actions[5:] == ["commented", "commented"]
    by_action = {entry["action"]: entry for entry in activity_body["items"]}
    assert by_action["priority_changed"]["details"] == {"old": "medium", "new": "urgent"}
    assert by_action["status_changed"]["details"] == {"old": "open", "new": "in_progress"}


def test_other_user_cannot_comment_or_view_comments_or_activity(
    client: TestClient,
    user_auth_headers: dict[str, str],
    second_user_auth_headers: dict[str, str],
) -> None:
    req_id = _create_request(client, user_auth_headers)

    assert (
        client.post(
            f"/api/v1/requests/{req_id}/comments",
            headers=second_user_auth_headers,
            json={"body": "Sneaky comment"},
        ).status_code
        == 403
    )
    assert (
        client.get(
            f"/api/v1/requests/{req_id}/comments",
            headers=second_user_auth_headers,
        ).status_code
        == 403
    )
    assert (
        client.get(
            f"/api/v1/requests/{req_id}/activity",
            headers=second_user_auth_headers,
        ).status_code
        == 403
    )


def test_comments_and_activity_auth_404_and_validation(
    client: TestClient,
    user_auth_headers: dict[str, str],
) -> None:
    req_id = _create_request(client, user_auth_headers)

    # 401 unauthenticated
    assert (
        client.post(f"/api/v1/requests/{req_id}/comments", json={"body": "hi"}).status_code == 401
    )
    assert client.get(f"/api/v1/requests/{req_id}/comments").status_code == 401
    assert client.get(f"/api/v1/requests/{req_id}/activity").status_code == 401

    # 404 unknown request
    missing_id = uuid.uuid4()
    assert (
        client.post(
            f"/api/v1/requests/{missing_id}/comments",
            headers=user_auth_headers,
            json={"body": "hi"},
        ).status_code
        == 404
    )
    assert (
        client.get(f"/api/v1/requests/{missing_id}/comments", headers=user_auth_headers).status_code
        == 404
    )
    assert (
        client.get(f"/api/v1/requests/{missing_id}/activity", headers=user_auth_headers).status_code
        == 404
    )

    # 422 blank or oversized comment
    assert (
        client.post(
            f"/api/v1/requests/{req_id}/comments",
            headers=user_auth_headers,
            json={"body": "   "},
        ).status_code
        == 422
    )
    assert (
        client.post(
            f"/api/v1/requests/{req_id}/comments",
            headers=user_auth_headers,
            json={"body": "x" * 2001},
        ).status_code
        == 422
    )
