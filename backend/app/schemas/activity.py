import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel

from app.models.activity import ActivityAction, ActivityLog


class ActivityResponse(BaseModel):
    """Serialized activity log entry for a request timeline."""

    id: uuid.UUID
    request_id: uuid.UUID
    actor_id: uuid.UUID
    actor_name: str
    action: ActivityAction
    details: dict[str, Any]
    created_at: datetime

    @classmethod
    def from_model(cls, entry: ActivityLog) -> "ActivityResponse":
        return cls(
            id=entry.id,
            request_id=entry.request_id,
            actor_id=entry.actor_id,
            actor_name=entry.actor.full_name,
            action=ActivityAction(entry.action),
            details=entry.details,
            created_at=entry.created_at,
        )
