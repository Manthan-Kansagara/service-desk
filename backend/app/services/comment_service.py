import uuid
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.core.errors import AppError
from app.models.activity import ActivityAction
from app.models.comment import Comment
from app.models.user import User, UserRole
from app.schemas.comment import CommentCreate
from app.services.activity_service import record_activity
from app.services.request_service import get_request_for_user


def add_comment(
    db: Session,
    *,
    request_id: uuid.UUID,
    payload: CommentCreate,
    current_user: User,
) -> Comment:
    """Add a comment to a request and record a 'commented' activity entry."""
    get_request_for_user(db, request_id=request_id, current_user=current_user)

    if payload.is_internal and current_user.role != UserRole.ADMIN:
        raise AppError(
            status_code=403,
            code="FORBIDDEN",
            message="Only administrators can add internal notes.",
        )

    comment = Comment(
        request_id=request_id,
        author_id=current_user.id,
        body=payload.body,
        is_internal=payload.is_internal,
    )
    db.add(comment)
    db.flush()

    activity_details: dict[str, Any] = {"comment_id": str(comment.id)}
    if comment.is_internal:
        activity_details["is_internal"] = True

    record_activity(
        db,
        request_id=request_id,
        actor_id=current_user.id,
        action=ActivityAction.COMMENTED,
        details=activity_details,
    )

    db.commit()
    db.refresh(comment)
    # Ensure author relationship is loaded for serialization.
    _ = comment.author
    return comment


def list_comments(
    db: Session,
    *,
    request_id: uuid.UUID,
    current_user: User,
    limit: int = 20,
    offset: int = 0,
) -> tuple[list[Comment], int]:
    """List chronological comments for a request after checking access."""
    get_request_for_user(db, request_id=request_id, current_user=current_user)

    filters = [Comment.request_id == request_id]
    if current_user.role != UserRole.ADMIN:
        filters.append(Comment.is_internal.is_(False))

    total = db.scalar(select(func.count()).select_from(Comment).where(*filters)) or 0
    items = list(
        db.scalars(
            select(Comment)
            .options(joinedload(Comment.author))
            .where(*filters)
            .order_by(Comment.created_at.asc(), Comment.id.asc())
            .limit(limit)
            .offset(offset)
        )
    )
    return items, int(total)
