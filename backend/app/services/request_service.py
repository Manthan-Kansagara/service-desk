import csv
import io
import uuid
from typing import Any

from sqlalchemy import ColumnElement, case, func, or_, select
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.db.base import utc_now
from app.models.activity import ActivityAction, ActivityLog
from app.models.request import (
    RequestCategory,
    RequestPriority,
    RequestStatus,
    ServiceRequest,
)
from app.models.user import User, UserRole
from app.schemas.request import RequestCreate, RequestSort, RequestUpdate
from app.services.sla_service import compute_due_at, compute_is_overdue, sql_active_overdue_filter

# Allowed status state machine transitions per specification.
ALLOWED_STATUS_TRANSITIONS: dict[RequestStatus, set[RequestStatus]] = {
    RequestStatus.OPEN: {RequestStatus.IN_PROGRESS},
    RequestStatus.IN_PROGRESS: {RequestStatus.RESOLVED},
    RequestStatus.RESOLVED: {RequestStatus.CLOSED, RequestStatus.IN_PROGRESS},
    RequestStatus.CLOSED: set(),
}


def _escape_like(value: str) -> str:
    """Escape SQL LIKE wildcards so user search terms match literally."""
    return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def _order_by_clauses(sort: RequestSort) -> tuple[Any, ...]:
    if sort == RequestSort.CREATED_AT_ASC:
        return (ServiceRequest.created_at.asc(), ServiceRequest.id.asc())
    if sort == RequestSort.UPDATED_AT_DESC:
        return (ServiceRequest.updated_at.desc(), ServiceRequest.id.asc())
    if sort == RequestSort.PRIORITY_DESC:
        priority_rank = case(
            (ServiceRequest.priority == RequestPriority.URGENT.value, 4),
            (ServiceRequest.priority == RequestPriority.HIGH.value, 3),
            (ServiceRequest.priority == RequestPriority.MEDIUM.value, 2),
            else_=1,
        )
        return (priority_rank.desc(), ServiceRequest.created_at.desc(), ServiceRequest.id.asc())
    return (ServiceRequest.created_at.desc(), ServiceRequest.id.asc())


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
    db.flush()
    db.add(
        ActivityLog(
            request_id=service_request.id,
            actor_id=current_user.id,
            action=ActivityAction.CREATED.value,
            details={
                "title": service_request.title,
                "category": service_request.category,
                "priority": service_request.priority,
                "status": service_request.status,
            },
        )
    )
    db.commit()
    db.refresh(service_request)
    return service_request


def _build_request_filters(
    *,
    current_user: User,
    status: RequestStatus | None = None,
    priority: RequestPriority | None = None,
    category: RequestCategory | None = None,
    assigned_to: uuid.UUID | None = None,
    unassigned: bool = False,
    overdue: bool = False,
    q: str | None = None,
) -> list[ColumnElement[bool]]:
    filters: list[ColumnElement[bool]] = []
    if current_user.role != UserRole.ADMIN.value:
        filters.append(ServiceRequest.created_by == current_user.id)
    if status is not None:
        filters.append(ServiceRequest.status == status.value)
    if priority is not None:
        filters.append(ServiceRequest.priority == priority.value)
    if category is not None:
        filters.append(ServiceRequest.category == category.value)
    if unassigned:
        filters.append(ServiceRequest.assigned_to.is_(None))
    elif assigned_to is not None:
        filters.append(ServiceRequest.assigned_to == assigned_to)
    if overdue:
        filters.append(sql_active_overdue_filter())
    if q is not None and q.strip():
        pattern = f"%{_escape_like(q.strip())}%"
        filters.append(
            or_(
                ServiceRequest.title.ilike(pattern, escape="\\"),
                ServiceRequest.description.ilike(pattern, escape="\\"),
            )
        )
    return filters


def list_requests(
    db: Session,
    *,
    current_user: User,
    status: RequestStatus | None = None,
    priority: RequestPriority | None = None,
    category: RequestCategory | None = None,
    assigned_to: uuid.UUID | None = None,
    unassigned: bool = False,
    overdue: bool = False,
    q: str | None = None,
    sort: RequestSort = RequestSort.CREATED_AT_DESC,
    limit: int = 20,
    offset: int = 0,
) -> tuple[list[ServiceRequest], int]:
    """List requests visible to the caller with optional filters, search, and sorting."""
    filters = _build_request_filters(
        current_user=current_user,
        status=status,
        priority=priority,
        category=category,
        assigned_to=assigned_to,
        unassigned=unassigned,
        overdue=overdue,
        q=q,
    )

    total = db.scalar(select(func.count()).select_from(ServiceRequest).where(*filters)) or 0
    items = list(
        db.scalars(
            select(ServiceRequest)
            .where(*filters)
            .order_by(*_order_by_clauses(sort))
            .limit(limit)
            .offset(offset)
        )
    )
    return items, int(total)


def sanitize_csv_cell(value: str) -> str:
    """Neutralize leading spreadsheet formula triggers (=, +, -, @, tab, CR)."""
    if not value:
        return value
    if value.lstrip().startswith(("=", "+", "-", "@")) or value.startswith(("\t", "\r")):
        return f"'{value}"
    return value


def export_requests_csv(
    db: Session,
    *,
    current_user: User,
    status: RequestStatus | None = None,
    priority: RequestPriority | None = None,
    category: RequestCategory | None = None,
    assigned_to: uuid.UUID | None = None,
    unassigned: bool = False,
    overdue: bool = False,
    q: str | None = None,
    sort: RequestSort = RequestSort.CREATED_AT_DESC,
    limit: int = 500,
) -> str:
    """Export filtered requests as formula-safe CSV (omitting internal notes and user emails)."""
    items, _ = list_requests(
        db,
        current_user=current_user,
        status=status,
        priority=priority,
        category=category,
        assigned_to=assigned_to,
        unassigned=unassigned,
        overdue=overdue,
        q=q,
        sort=sort,
        limit=min(max(limit, 1), 500),
        offset=0,
    )
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(
        [
            "id",
            "title",
            "category",
            "priority",
            "status",
            "is_overdue",
            "due_at",
            "created_at",
            "resolved_at",
        ]
    )
    for req in items:
        due_at = compute_due_at(req.priority, req.created_at)
        is_overdue = compute_is_overdue(req.priority, req.status, req.created_at)
        writer.writerow(
            [
                str(req.id),
                sanitize_csv_cell(req.title),
                req.category,
                req.priority,
                req.status,
                str(is_overdue).lower(),
                due_at.isoformat(),
                req.created_at.isoformat(),
                req.resolved_at.isoformat() if req.resolved_at is not None else "",
            ]
        )
    return output.getvalue()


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


def _validate_status_transition(
    current_status: RequestStatus,
    target_status: RequestStatus,
) -> None:
    if target_status == current_status:
        return
    if target_status not in ALLOWED_STATUS_TRANSITIONS[current_status]:
        raise AppError(
            status_code=409,
            code="INVALID_STATUS_TRANSITION",
            message=(
                f"Cannot transition request from '{current_status.value}' "
                f"to '{target_status.value}'."
            ),
        )


def update_request(
    db: Session,
    *,
    request_id: uuid.UUID,
    payload: RequestUpdate,
    current_user: User,
) -> ServiceRequest:
    """Apply role-aware updates and status transitions to a service request."""
    service_request = get_request_for_user(
        db,
        request_id=request_id,
        current_user=current_user,
    )

    is_admin = current_user.role == UserRole.ADMIN.value
    fields_set = payload.model_fields_set

    if not is_admin and (fields_set != {"status"} or payload.status != RequestStatus.CLOSED):
        # Normal users may only close their own request; all other fields require admin role.
        raise AppError(
            status_code=403,
            code="FORBIDDEN",
            message="Users can only close their own requests.",
        )

    if "assigned_to" in fields_set:
        if payload.assigned_to is not None:
            assignee = db.get(User, payload.assigned_to)
            if assignee is None:
                raise AppError(
                    status_code=404,
                    code="USER_NOT_FOUND",
                    message="Assignee user not found.",
                )
            if assignee.role != UserRole.ADMIN.value or not assignee.is_active:
                raise AppError(
                    status_code=422,
                    code="INVALID_ASSIGNEE",
                    message="Requests can only be assigned to an active admin.",
                )
        old_assigned = service_request.assigned_to
        if payload.assigned_to != old_assigned:
            service_request.assigned_to = payload.assigned_to
            db.add(
                ActivityLog(
                    request_id=service_request.id,
                    actor_id=current_user.id,
                    action=ActivityAction.ASSIGNED.value,
                    details={
                        "old": str(old_assigned) if old_assigned else None,
                        "new": str(payload.assigned_to) if payload.assigned_to else None,
                    },
                )
            )

    if payload.priority is not None and payload.priority.value != service_request.priority:
        old_priority = service_request.priority
        service_request.priority = payload.priority.value
        db.add(
            ActivityLog(
                request_id=service_request.id,
                actor_id=current_user.id,
                action=ActivityAction.PRIORITY_CHANGED.value,
                details={"old": old_priority, "new": payload.priority.value},
            )
        )

    if payload.category is not None and payload.category.value != service_request.category:
        old_category = service_request.category
        service_request.category = payload.category.value
        db.add(
            ActivityLog(
                request_id=service_request.id,
                actor_id=current_user.id,
                action=ActivityAction.CATEGORY_CHANGED.value,
                details={"old": old_category, "new": payload.category.value},
            )
        )

    if payload.status is not None:
        current_status = RequestStatus(service_request.status)
        _validate_status_transition(current_status, payload.status)
        if payload.status != current_status:
            service_request.status = payload.status.value
            if payload.status == RequestStatus.RESOLVED:
                service_request.resolved_at = utc_now()
            elif (
                current_status == RequestStatus.RESOLVED
                and payload.status == RequestStatus.IN_PROGRESS
            ):
                service_request.resolved_at = None
            db.add(
                ActivityLog(
                    request_id=service_request.id,
                    actor_id=current_user.id,
                    action=ActivityAction.STATUS_CHANGED.value,
                    details={"old": current_status.value, "new": payload.status.value},
                )
            )

    db.commit()
    db.refresh(service_request)
    return service_request
