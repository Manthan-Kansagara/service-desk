from dataclasses import dataclass

from sqlalchemy import select

from app.core.security import hash_password
from app.db.session import SessionLocal
from app.models.user import User, UserRole


@dataclass(frozen=True)
class DemoUserSpec:
    email: str
    full_name: str
    password: str
    role: UserRole


DEMO_USERS: tuple[DemoUserSpec, ...] = (
    DemoUserSpec(
        email="admin@servicedesk.local",
        full_name="Alex Admin",
        password="AdminDemoPassword123!",
        role=UserRole.ADMIN,
    ),
    DemoUserSpec(
        email="priya@servicedesk.local",
        full_name="Priya Sharma",
        password="UserDemoPassword123!",
        role=UserRole.USER,
    ),
    DemoUserSpec(
        email="sam@servicedesk.local",
        full_name="Sam Rivera",
        password="UserDemoPassword123!",
        role=UserRole.USER,
    ),
)


def seed_users() -> None:
    """Create fake demo users idempotently for local development and demos."""
    with SessionLocal() as db:
        created = 0
        for spec in DEMO_USERS:
            existing = db.scalar(select(User).where(User.email == spec.email))
            if existing is not None:
                continue
            db.add(
                User(
                    email=spec.email,
                    full_name=spec.full_name,
                    password_hash=hash_password(spec.password),
                    role=spec.role.value,
                    is_active=True,
                )
            )
            created += 1
        db.commit()
    print(f"Seed complete: created {created} user(s) ({len(DEMO_USERS)} total demo accounts).")


if __name__ == "__main__":
    seed_users()
