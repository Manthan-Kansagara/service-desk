from datetime import UTC, datetime, timedelta
from typing import Any

from sqlalchemy import ColumnElement, and_, case, func, or_

from app.models.request import RequestPriority, RequestStatus, ServiceRequest

SLA_HOURS_BY_PRIORITY: dict[RequestPriority, int] = {
    RequestPriority.URGENT: 4,
    RequestPriority.HIGH: 24,
    RequestPriority.MEDIUM: 72,
    RequestPriority.LOW: 120,
}

ACTIVE_SLA_STATUSES = (RequestStatus.OPEN.value, RequestStatus.IN_PROGRESS.value)


def _as_utc(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value.replace(tzinfo=UTC)
    return value.astimezone(UTC)


def compute_due_at(priority: RequestPriority | str, created_at: datetime) -> datetime:
    """Calculate the SLA deadline timestamp from priority and creation time."""
    prio = priority if isinstance(priority, RequestPriority) else RequestPriority(priority)
    hours = SLA_HOURS_BY_PRIORITY[prio]
    return _as_utc(created_at) + timedelta(hours=hours)


def compute_is_overdue(
    priority: RequestPriority | str,
    status: RequestStatus | str,
    created_at: datetime,
    *,
    now: datetime | None = None,
) -> bool:
    """Return True when an active request has passed its SLA deadline."""
    st = status if isinstance(status, RequestStatus) else RequestStatus(status)
    if st in (RequestStatus.RESOLVED, RequestStatus.CLOSED):
        return False
    ref_now = _as_utc(now) if now is not None else datetime.now(UTC)
    return ref_now > compute_due_at(priority, created_at)


def sql_due_at_expr() -> Any:
    """PostgreSQL SQL expression computing ServiceRequest SLA due timestamp."""
    sla_hours_case = case(
        (ServiceRequest.priority == RequestPriority.URGENT.value, 4),
        (ServiceRequest.priority == RequestPriority.HIGH.value, 24),
        (ServiceRequest.priority == RequestPriority.MEDIUM.value, 72),
        else_=120,
    )
    return ServiceRequest.created_at + func.make_interval(0, 0, 0, 0, sla_hours_case)


def sql_active_overdue_filter() -> ColumnElement[bool]:
    """PostgreSQL filter matching currently active requests past their SLA deadline."""
    return and_(
        ServiceRequest.status.in_(ACTIVE_SLA_STATUSES),
        sql_due_at_expr() < func.now(),
    )


def sql_sla_breached_expr() -> ColumnElement[bool]:
    """PostgreSQL expression matching active overdue requests or late-resolved requests."""
    due_at = sql_due_at_expr()
    return or_(
        and_(ServiceRequest.status.in_(ACTIVE_SLA_STATUSES), due_at < func.now()),
        and_(ServiceRequest.resolved_at.is_not(None), ServiceRequest.resolved_at > due_at),
    )
