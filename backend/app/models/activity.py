import uuid
from enum import StrEnum
from typing import Any

from sqlalchemy import CheckConstraint, ForeignKey, Index, String, Uuid
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampUUIDMixin
from app.models.user import User


class ActivityAction(StrEnum):
    CREATED = "created"
    STATUS_CHANGED = "status_changed"
    ASSIGNED = "assigned"
    COMMENTED = "commented"
    PRIORITY_CHANGED = "priority_changed"
    CATEGORY_CHANGED = "category_changed"


class ActivityLog(TimestampUUIDMixin, Base):
    """Immutable audit timeline entry for a service request."""

    __tablename__ = "activity_log"
    __table_args__ = (
        CheckConstraint(
            "action IN ('created', 'status_changed', 'assigned', "
            "'commented', 'priority_changed', 'category_changed')",
            name="ck_activity_log_action",
        ),
        Index("ix_activity_log_request_id_created_at", "request_id", "created_at"),
    )

    request_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("requests.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    actor_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
    )
    action: Mapped[str] = mapped_column(String(30), nullable=False)
    details: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False, default=dict)

    actor: Mapped[User] = relationship("User", foreign_keys=[actor_id])
