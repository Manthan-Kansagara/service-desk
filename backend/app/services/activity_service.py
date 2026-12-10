import uuid
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.models.activity import ActivityAction, ActivityLog
from app.models.user import User
from app.services.request_service import get_request_for_user


def record_activity(
    db: Session,
    *,
    request_id: uuid.UUID,
    actor_id: uuid.UUID,
    action: ActivityAction,
    details: dict[str, Any],
) -> ActivityLog:
    """Stage an activity_log row in the current transaction (caller commits)."""
    entry = ActivityLog(
        request_id=request_id,
        actor_id=actor_id,
        action=action.value,
        details=details,
    )
    db.add(entry)
    return entry


def list_activity(
    db: Session,
    *,
    request_id: uuid.UUID,
    current_user: User,
    limit: int = 20,
    offset: int = 0,
) -> tuple[list[ActivityLog], int]:
    """List chronological activity entries for a request after checking access."""
    get_request_for_user(db, request_id=request_id, current_user=current_user)

    total = (
        db.scalar(
            select(func.count())
            .select_from(ActivityLog)
            .where(ActivityLog.request_id == request_id)
        )
        or 0
    )
    items = list(
        db.scalars(
            select(ActivityLog)
            .options(joinedload(ActivityLog.actor))
            .where(ActivityLog.request_id == request_id)
            .order_by(ActivityLog.created_at.asc(), ActivityLog.id.asc())
            .limit(limit)
            .offset(offset)
        )
    )
    return items, int(total)
