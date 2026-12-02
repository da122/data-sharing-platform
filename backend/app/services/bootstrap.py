import os

from sqlalchemy.orm import Session

from app.models.user import User
from app.services.auth import hash_password


def create_initial_admin(db: Session):
    username = os.getenv("NPI_ADMIN_USERNAME")
    password = os.getenv("NPI_ADMIN_PASSWORD")

    if not username or not password:
        raise RuntimeError(
            "Set NPI_ADMIN_USERNAME and NPI_ADMIN_PASSWORD "
            "before starting the application."
        )

    existing_user = db.query(User).filter(
        User.username == username
    ).first()

    if existing_user:
        return

    admin = User(
        username=username,
        password_hash=hash_password(password),
        role="admin",
        is_active=True,
    )

    db.add(admin)
    db.commit()
