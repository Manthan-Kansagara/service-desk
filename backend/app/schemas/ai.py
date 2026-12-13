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


class DeflectRequest(BaseModel):
    """Draft request text sent to search shared knowledge docs for self-service deflection."""

    title: str = Field(default="", max_length=120)
    description: str = Field(min_length=3, max_length=5000)

    @field_validator("description")
    @classmethod
    def validate_deflect_description(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 3:
            raise ValueError("Description must be at least 3 characters.")
        return cleaned


class DeflectionCitation(BaseModel):
    """Single source snippet returned from P1 shared knowledge search."""

    document_title: str
    page_number: int | None = None
    snippet: str
    score: float


class DeflectResponse(BaseModel):
    """Self-service knowledge suggestion returned before filing a support ticket."""

    deflected: bool
    answer: str | None = None
    citations: list[DeflectionCitation] = Field(default_factory=list)
    rag_available: bool = True
