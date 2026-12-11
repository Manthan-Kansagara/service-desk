import uuid

from sqlalchemy import Boolean, CheckConstraint, ForeignKey, Index, Text, Uuid, text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampUUIDMixin
from app.models.user import User


class Comment(TimestampUUIDMixin, Base):
    """Comment posted on a service request."""

    __tablename__ = "comments"
    __table_args__ = (
        CheckConstraint(
            "char_length(body) >= 1 AND char_length(body) <= 2000",
            name="ck_comments_body_length",
        ),
        Index("ix_comments_request_id_created_at", "request_id", "created_at"),
    )

    request_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("requests.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    author_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
    )
    body: Mapped[str] = mapped_column(Text, nullable=False)
    is_internal: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=False,
        server_default=text("false"),
    )

    author: Mapped[User] = relationship("User", foreign_keys=[author_id])
