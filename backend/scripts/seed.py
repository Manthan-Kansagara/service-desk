from dataclasses import dataclass

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.db.session import SessionLocal
from app.models.activity import ActivityAction, ActivityLog
from app.models.comment import Comment
from app.models.request import (
    RequestCategory,
    RequestPriority,
    RequestStatus,
    ServiceRequest,
)
from app.models.user import User, UserRole


@dataclass(frozen=True)
class DemoUserSpec:
    email: str
    full_name: str
    password: str
    role: UserRole


@dataclass(frozen=True)
class DemoRequestSpec:
    creator_email: str
    title: str
    description: str
    category: RequestCategory
    priority: RequestPriority
    status: RequestStatus = RequestStatus.OPEN
    assignee_email: str | None = None


DEMO_USERS: tuple[DemoUserSpec, ...] = (
    DemoUserSpec(
        email="admin@example.com",
        full_name="Alex Admin",
        password="AdminDemoPassword123!",
        role=UserRole.ADMIN,
    ),
    DemoUserSpec(
        email="priya@example.com",
        full_name="Priya Sharma",
        password="UserDemoPassword123!",
        role=UserRole.USER,
    ),
    DemoUserSpec(
        email="sam@example.com",
        full_name="Sam Rivera",
        password="UserDemoPassword123!",
        role=UserRole.USER,
    ),
)

DEMO_REQUESTS: tuple[DemoRequestSpec, ...] = (
    DemoRequestSpec(
        creator_email="priya@example.com",
        title="Laptop battery drains in 30 minutes",
        description="My work laptop battery drops from 100% to 15% within half an hour.",
        category=RequestCategory.HARDWARE,
        priority=RequestPriority.HIGH,
    ),
    DemoRequestSpec(
        creator_email="priya@example.com",
        title="Need access to staging analytics dashboard",
        description="Please grant read-only access to the staging analytics workspace.",
        category=RequestCategory.ACCESS,
        priority=RequestPriority.MEDIUM,
        status=RequestStatus.IN_PROGRESS,
        assignee_email="admin@example.com",
    ),
    DemoRequestSpec(
        creator_email="sam@example.com",
        title="VPN disconnects every 10 minutes on Wi-Fi",
        description="Corporate VPN drops repeatedly when working from home Wi-Fi.",
        category=RequestCategory.NETWORK,
        priority=RequestPriority.URGENT,
    ),
    DemoRequestSpec(
        creator_email="sam@example.com",
        title="Install Figma desktop client",
        description="Need the approved desktop client installed for UI reviews.",
        category=RequestCategory.SOFTWARE,
        priority=RequestPriority.LOW,
    ),
)


def seed_users(db: Session) -> dict[str, User]:
    """Ensure demo users exist and return them keyed by email."""
    users_by_email: dict[str, User] = {}
    created = 0
    for spec in DEMO_USERS:
        existing = db.scalar(select(User).where(User.email == spec.email))
        if existing is not None:
            users_by_email[spec.email] = existing
            continue
        user = User(
            email=spec.email,
            full_name=spec.full_name,
            password_hash=hash_password(spec.password),
            role=spec.role.value,
            is_active=True,
        )
        db.add(user)
        db.flush()
        users_by_email[spec.email] = user
        created += 1
    print(f"Users seeded: created {created} ({len(DEMO_USERS)} total demo accounts).")
    return users_by_email


def seed_requests(db: Session, users_by_email: dict[str, User]) -> None:
    """Create fake sample requests idempotently."""
    created = 0
    for spec in DEMO_REQUESTS:
        creator = users_by_email[spec.creator_email]
        existing = db.scalar(
            select(ServiceRequest).where(
                ServiceRequest.created_by == creator.id,
                ServiceRequest.title == spec.title,
            )
        )
        if existing is not None:
            continue
        assignee_id = users_by_email[spec.assignee_email].id if spec.assignee_email else None
        req = ServiceRequest(
            title=spec.title,
            description=spec.description,
            category=spec.category.value,
            priority=spec.priority.value,
            status=spec.status.value,
            created_by=creator.id,
            assigned_to=assignee_id,
        )
        db.add(req)
        db.flush()
        db.add(
            ActivityLog(
                request_id=req.id,
                actor_id=creator.id,
                action=ActivityAction.CREATED.value,
                details={
                    "title": req.title,
                    "category": req.category,
                    "priority": req.priority,
                    "status": req.status,
                },
            )
        )
        if spec.creator_email == "priya@example.com" and spec.status == RequestStatus.IN_PROGRESS:
            admin = users_by_email["admin@example.com"]
            comment = Comment(
                request_id=req.id,
                author_id=admin.id,
                body="Working on granting read-only staging analytics access today.",
            )
            db.add(comment)
            db.flush()
            db.add(
                ActivityLog(
                    request_id=req.id,
                    actor_id=admin.id,
                    action=ActivityAction.COMMENTED.value,
                    details={"comment_id": str(comment.id)},
                )
            )
        created += 1
    print(f"Requests seeded: created {created} ({len(DEMO_REQUESTS)} total sample requests).")


def run_seed() -> None:
    """Seed fake users and sample requests for local development and demos."""
    with SessionLocal() as db:
        users_by_email = seed_users(db)
        seed_requests(db, users_by_email)
        db.commit()


if __name__ == "__main__":
    run_seed()
