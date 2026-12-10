import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, model_validator

from app.models.user import UserRole


class UserResponse(BaseModel):
    """Public representation of a user (never includes password_hash)."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    email: str
    full_name: str
    role: UserRole
    is_active: bool
    created_at: datetime
    updated_at: datetime


class UserUpdateRequest(BaseModel):
    """Fields an admin may update on a user account."""

    role: UserRole | None = None
    is_active: bool | None = None

    @model_validator(mode="after")
    def require_at_least_one_field(self) -> "UserUpdateRequest":
        if self.role is None and self.is_active is None:
            raise ValueError("At least one of 'role' or 'is_active' must be provided.")
        return self
