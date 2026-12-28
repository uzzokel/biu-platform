from __future__ import annotations

from datetime import datetime, timezone
from sqlalchemy import Column, DateTime, Integer, String, UniqueConstraint
from sqlalchemy.orm import declarative_base

Base = declarative_base()

class UserAccount(Base):
    __tablename__ = "user_accounts"
    __table_args__ = (UniqueConstraint("username", name="uq_user_accounts_username"),)

    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String(120), nullable=False)
    gender = Column(String(20), nullable=False)
    state = Column(String(40), nullable=False, index=True)
    designation = Column(String(120), nullable=False)
    title = Column(String(60), nullable=False)
    role = Column(String(40), nullable=False, index=True)
    official_email = Column(String(160), unique=True, nullable=False, index=True)
    phone_number = Column(String(25), nullable=False)
    password_hash = Column(String(255), nullable=False)
    username = Column(String(32), unique=True, nullable=True, index=True)
    status = Column(String(20), nullable=False, default="pending", index=True)
    approved_by = Column(String(160), nullable=True)
    approved_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
