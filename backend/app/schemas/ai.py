from pydantic import BaseModel, Field, field_validator

from app.models.request import RequestCategory, RequestPriority


class AISuggestRequest(BaseModel):
    """Input sent to the AI suggestion helper before saving a request."""

    title: str = Field(min_length=3, max_length=120)
    description: str = Field(min_length=1, max_length=5000)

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


class AISuggestResponse(BaseModel):
    """Structured triage suggestion returned by the AI helper."""

    category: RequestCategory
    priority: RequestPriority
    summary: str = Field(min_length=1, max_length=240)

    @field_validator("summary")
    @classmethod
    def validate_summary(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Summary cannot be blank.")
        return cleaned[:240]
