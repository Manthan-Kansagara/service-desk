import uuid

from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.models.activity import ActivityAction
from app.models.comment import Comment
from app.models.user import User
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

    comment = Comment(
        request_id=request_id,
        author_id=current_user.id,
        body=payload.body,
    )
    db.add(comment)
    db.flush()

    record_activity(
        db,
        request_id=request_id,
        actor_id=current_user.id,
        action=ActivityAction.COMMENTED,
        details={"comment_id": str(comment.id)},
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

    total = (
        db.scalar(select(func.count()).select_from(Comment).where(Comment.request_id == request_id))
        or 0
    )
    items = list(
        db.scalars(
            select(Comment)
            .options(joinedload(Comment.author))
            .where(Comment.request_id == request_id)
            .order_by(Comment.created_at.asc(), Comment.id.asc())
            .limit(limit)
            .offset(offset)
        )
    )
    return items, int(total)
