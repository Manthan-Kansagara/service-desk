import uuid

from sqlalchemy import ColumnElement, func, or_, select
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.models.user import User, UserRole
from app.schemas.user import UserUpdateRequest


def _escape_like(value: str) -> str:
    """Escape SQL LIKE wildcards so user search terms match literally."""
    return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def list_users(
    db: Session,
    *,
    role: UserRole | None = None,
    is_active: bool | None = None,
    q: str | None = None,
    limit: int = 20,
    offset: int = 0,
) -> tuple[list[User], int]:
    """Return a paginated list of users plus total matching count."""
    filters: list[ColumnElement[bool]] = []
    if role is not None:
        filters.append(User.role == role.value)
    if is_active is not None:
        filters.append(User.is_active == is_active)
    if q is not None and q.strip():
        pattern = f"%{_escape_like(q.strip())}%"
        filters.append(
            or_(
                User.email.ilike(pattern, escape="\\"),
                User.full_name.ilike(pattern, escape="\\"),
            )
        )

    total = db.scalar(select(func.count()).select_from(User).where(*filters)) or 0
    items = list(
        db.scalars(
            select(User)
            .where(*filters)
            .order_by(User.created_at.desc(), User.email.asc())
            .limit(limit)
            .offset(offset)
        )
    )
    return items, int(total)


def update_user(
    db: Session,
    *,
    target_user_id: uuid.UUID,
    payload: UserUpdateRequest,
    acting_admin: User,
) -> User:
    """Update a user's role or active status."""
    user = db.get(User, target_user_id)
    if user is None:
        raise AppError(
            status_code=404,
            code="USER_NOT_FOUND",
            message="User not found.",
        )

    if user.id == acting_admin.id and (
        payload.is_active is False or (payload.role is not None and payload.role != UserRole.ADMIN)
    ):
        raise AppError(
            status_code=409,
            code="CANNOT_MODIFY_OWN_ACCESS",
            message="Admins cannot deactivate or demote their own account.",
        )

    if payload.role is not None:
        user.role = payload.role.value
    if payload.is_active is not None:
        user.is_active = payload.is_active

    db.commit()
    db.refresh(user)
    return user
