import uuid

from sqlalchemy import ColumnElement, func, select
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.models.request import RequestStatus, ServiceRequest
from app.models.user import User, UserRole
from app.schemas.request import RequestCreate


def create_request(
    db: Session,
    *,
    payload: RequestCreate,
    current_user: User,
) -> ServiceRequest:
    """Create a new service request owned by the authenticated user."""
    service_request = ServiceRequest(
        title=payload.title,
        description=payload.description,
        category=payload.category.value,
        priority=payload.priority.value,
        status=RequestStatus.OPEN.value,
        created_by=current_user.id,
    )
    db.add(service_request)
    db.commit()
    db.refresh(service_request)
    return service_request


def list_requests(
    db: Session,
    *,
    current_user: User,
    limit: int = 20,
    offset: int = 0,
) -> tuple[list[ServiceRequest], int]:
    """List requests visible to the caller (own requests for users, all for admins)."""
    filters: list[ColumnElement[bool]] = []
    if current_user.role != UserRole.ADMIN.value:
        filters.append(ServiceRequest.created_by == current_user.id)

    total = db.scalar(select(func.count()).select_from(ServiceRequest).where(*filters)) or 0
    items = list(
        db.scalars(
            select(ServiceRequest)
            .where(*filters)
            .order_by(ServiceRequest.created_at.desc(), ServiceRequest.id.asc())
            .limit(limit)
            .offset(offset)
        )
    )
    return items, int(total)


def get_request_for_user(
    db: Session,
    *,
    request_id: uuid.UUID,
    current_user: User,
) -> ServiceRequest:
    """Fetch a single request and enforce ownership unless the caller is an admin."""
    service_request = db.get(ServiceRequest, request_id)
    if service_request is None:
        raise AppError(
            status_code=404,
            code="REQUEST_NOT_FOUND",
            message="Request not found.",
        )

    if current_user.role != UserRole.ADMIN.value and service_request.created_by != current_user.id:
        raise AppError(
            status_code=403,
            code="FORBIDDEN",
            message="You do not have permission to access this request.",
        )

    return service_request
