import uuid
from datetime import datetime
from enum import StrEnum

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.models.request import RequestCategory, RequestPriority, RequestStatus, ServiceRequest
from app.services.sla_service import compute_due_at, compute_is_overdue


class RequestSort(StrEnum):
    CREATED_AT_DESC = "created_at_desc"
    CREATED_AT_ASC = "created_at_asc"
    UPDATED_AT_DESC = "updated_at_desc"
    PRIORITY_DESC = "priority_desc"


class RequestCreate(BaseModel):
    """Input payload for creating a new service request."""

    title: str = Field(min_length=3, max_length=120)
    description: str = Field(min_length=1, max_length=5000)
    category: RequestCategory
    priority: RequestPriority = RequestPriority.MEDIUM

    @field_validator("title")
    @classmethod
    def validate_title(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 3:
            raise ValueError("Title must be at least 3 characters.")
        return cleaned

    @field_validator("description")
    @classmethod
    def validate_description(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Description cannot be blank.")
        return cleaned


class RequestUpdate(BaseModel):
    """Role-aware partial update payload for an existing service request."""

    status: RequestStatus | None = None
    priority: RequestPriority | None = None
    category: RequestCategory | None = None
    assigned_to: uuid.UUID | None = None

    @model_validator(mode="after")
    def validate_non_empty_and_non_null_fields(self) -> "RequestUpdate":
        if not self.model_fields_set:
            raise ValueError("At least one field must be provided.")
        for required_if_present in ("status", "priority", "category"):
            if (
                required_if_present in self.model_fields_set
                and getattr(self, required_if_present) is None
            ):
                raise ValueError(f"'{required_if_present}' cannot be null.")
        return self


class RequestResponse(BaseModel):
    """Serialized service request returned by the API."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    description: str
    category: RequestCategory
    priority: RequestPriority
    status: RequestStatus
    created_by: uuid.UUID
    assigned_to: uuid.UUID | None
    resolved_at: datetime | None
    created_at: datetime
    updated_at: datetime
    due_at: datetime
    is_overdue: bool

    @classmethod
    def from_model(cls, req: ServiceRequest) -> "RequestResponse":
        """Build a serialized request including derived SLA due timestamp and overdue status."""
        return cls(
            id=req.id,
            title=req.title,
            description=req.description,
            category=RequestCategory(req.category),
            priority=RequestPriority(req.priority),
            status=RequestStatus(req.status),
            created_by=req.created_by,
            assigned_to=req.assigned_to,
            resolved_at=req.resolved_at,
            created_at=req.created_at,
            updated_at=req.updated_at,
            due_at=compute_due_at(req.priority, req.created_at),
            is_overdue=compute_is_overdue(req.priority, req.status, req.created_at),
        )
