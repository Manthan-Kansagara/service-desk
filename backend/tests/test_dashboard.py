from datetime import UTC, datetime, timedelta

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.request import (
    RequestCategory,
    RequestPriority,
    RequestStatus,
    ServiceRequest,
)
from app.models.user import User


def test_admin_dashboard_stats_returns_counts_avg_and_14_days(
    client: TestClient,
    db_session: Session,
    regular_user: User,
    admin_auth_headers: dict[str, str],
) -> None:
    now = datetime.now(UTC)

    # Resolved 4 hours after creation (created today)
    r1 = ServiceRequest(
        title="Resolved VPN ticket",
        description="Fixed VPN DNS routing.",
        category=RequestCategory.NETWORK.value,
        priority=RequestPriority.HIGH.value,
        status=RequestStatus.RESOLVED.value,
        created_by=regular_user.id,
        created_at=now - timedelta(hours=4),
        updated_at=now,
        resolved_at=now,
    )
    # Open ticket created 2 days ago
    r2 = ServiceRequest(
        title="Laptop screen flicker",
        description="Flickers on battery.",
        category=RequestCategory.HARDWARE.value,
        priority=RequestPriority.URGENT.value,
        status=RequestStatus.OPEN.value,
        created_by=regular_user.id,
        created_at=now - timedelta(days=2),
        updated_at=now - timedelta(days=2),
    )
    # Closed ticket created 20 days ago (included in totals, excluded from 14-day series)
    r3 = ServiceRequest(
        title="Old software ticket",
        description="Already closed weeks ago.",
        category=RequestCategory.SOFTWARE.value,
        priority=RequestPriority.LOW.value,
        status=RequestStatus.CLOSED.value,
        created_by=regular_user.id,
        created_at=now - timedelta(days=20),
        updated_at=now - timedelta(days=19),
        resolved_at=now - timedelta(days=20) + timedelta(hours=2),
    )
    db_session.add_all([r1, r2, r3])
    db_session.commit()

    response = client.get("/api/v1/dashboard/stats", headers=admin_auth_headers)

    assert response.status_code == 200
    body = response.json()
    assert body["total_requests"] == 3
    assert body["by_status"] == {
        "open": 1,
        "in_progress": 0,
        "resolved": 1,
        "closed": 1,
    }
    assert body["by_priority"] == {
        "low": 1,
        "medium": 0,
        "high": 1,
        "urgent": 1,
    }
    assert body["by_category"] == {
        "hardware": 1,
        "software": 1,
        "access": 0,
        "network": 1,
        "other": 0,
    }
    # Average of 4.0h and 2.0h = 3.0h
    assert body["avg_resolution_hours"] == 3.0

    daily = body["created_last_14_days"]
    assert len(daily) == 14
    counts_by_date = {item["date"]: item["count"] for item in daily}
    assert counts_by_date[(now - timedelta(hours=4)).date().isoformat()] == 1
    assert counts_by_date[(now - timedelta(days=2)).date().isoformat()] == 1
    assert sum(item["count"] for item in daily) == 2


def test_admin_dashboard_stats_when_empty(
    client: TestClient,
    admin_auth_headers: dict[str, str],
) -> None:
    response = client.get("/api/v1/dashboard/stats", headers=admin_auth_headers)

    assert response.status_code == 200
    body = response.json()
    assert body["total_requests"] == 0
    assert body["by_status"] == {"open": 0, "in_progress": 0, "resolved": 0, "closed": 0}
    assert body["by_priority"] == {"low": 0, "medium": 0, "high": 0, "urgent": 0}
    assert body["by_category"] == {
        "hardware": 0,
        "software": 0,
        "access": 0,
        "network": 0,
        "other": 0,
    }
    assert body["avg_resolution_hours"] is None
    assert len(body["created_last_14_days"]) == 14
    assert all(item["count"] == 0 for item in body["created_last_14_days"])


def test_dashboard_stats_requires_admin(
    client: TestClient,
    user_auth_headers: dict[str, str],
) -> None:
    assert client.get("/api/v1/dashboard/stats").status_code == 401
    forbidden = client.get("/api/v1/dashboard/stats", headers=user_auth_headers)
    assert forbidden.status_code == 403
    assert forbidden.json()["error"]["code"] == "FORBIDDEN"
