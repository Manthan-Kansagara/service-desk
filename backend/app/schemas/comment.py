import uuid
from datetime import datetime

from pydantic import BaseModel, Field, field_validator

from app.models.comment import Comment
from app.models.user import UserRole


class CommentCreate(BaseModel):
    """Input payload for posting a comment on a request."""

    body: str = Field(min_length=1, max_length=2000)
    is_internal: bool = False

    @field_validator("body")
    @classmethod
    def validate_body(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Comment body cannot be blank.")
        return cleaned


class CommentResponse(BaseModel):
    """Serialized comment including author display fields."""

    id: uuid.UUID
    request_id: uuid.UUID
    author_id: uuid.UUID
    author_name: str
    author_role: UserRole
    body: str
    is_internal: bool
    created_at: datetime
    updated_at: datetime

    @classmethod
    def from_model(cls, comment: Comment) -> "CommentResponse":
        return cls(
            id=comment.id,
            request_id=comment.request_id,
            author_id=comment.author_id,
            author_name=comment.author.full_name,
            author_role=UserRole(comment.author.role),
            body=comment.body,
            is_internal=comment.is_internal,
            created_at=comment.created_at,
            updated_at=comment.updated_at,
        )
