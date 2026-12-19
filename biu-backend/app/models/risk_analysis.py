from datetime import date, datetime, timezone
from sqlalchemy import Date, DateTime, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column
from app.db.session import Base


class RiskEntry(Base):
    __tablename__ = "risk_entries"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    risk_code: Mapped[str] = mapped_column(
        String(64), unique=True, index=True, nullable=False
    )
    reporting_officer_id: Mapped[str] = mapped_column(String(64), index=True, nullable=False)
    state: Mapped[str] = mapped_column(String(80), index=True, nullable=False)
    lga: Mapped[str] = mapped_column(String(100), nullable=False)
    cluster: Mapped[str] = mapped_column(String(120), nullable=False)
    location: Mapped[str] = mapped_column(String(160), default="", nullable=False)
    reporting_period: Mapped[str] = mapped_column(String(32), index=True, nullable=False)
    key_result_areas: Mapped[str] = mapped_column(String(200), nullable=False)

    risk_title: Mapped[str] = mapped_column(String(200), nullable=False)
    risk_description: Mapped[str] = mapped_column(Text, nullable=False)
    category: Mapped[str] = mapped_column(String(32), default="operational", nullable=False)

    probability: Mapped[int] = mapped_column(Integer, nullable=False)
    impact: Mapped[int] = mapped_column(Integer, nullable=False)
    risk_score: Mapped[int] = mapped_column(Integer, index=True, nullable=False)
    severity: Mapped[str] = mapped_column(String(16), index=True, nullable=False)

    mitigation_strategy: Mapped[str] = mapped_column(
        String(24), default="mitigate", nullable=False
    )
    third_party_owner: Mapped[str] = mapped_column(String(160), default="", nullable=False)
    mitigation_actions: Mapped[str] = mapped_column(Text, nullable=False)

    risk_owner: Mapped[str] = mapped_column(String(120), index=True, nullable=False)
    review_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    status: Mapped[str] = mapped_column(String(24), index=True, default="open", nullable=False)

    residual_probability: Mapped[int | None] = mapped_column(Integer, nullable=True)
    residual_impact: Mapped[int | None] = mapped_column(Integer, nullable=True)
    residual_score: Mapped[int | None] = mapped_column(Integer, nullable=True)
    residual_severity: Mapped[str | None] = mapped_column(String(16), nullable=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )