from datetime import date, datetime, timezone
from sqlalchemy import Date, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.db.session import Base


class FieldExperience(Base):
    __tablename__ = "field_experiences"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    reference_code: Mapped[str] = mapped_column(
        String(64), unique=True, index=True, nullable=False
    )
    reporting_officer_id: Mapped[str] = mapped_column(String(64), index=True, nullable=False)
    state: Mapped[str] = mapped_column(String(80), index=True, nullable=False)
    lga: Mapped[str] = mapped_column(String(100), nullable=False)
    cluster: Mapped[str] = mapped_column(String(120), nullable=False)
    location: Mapped[str] = mapped_column(String(160), nullable=False)
    gps: Mapped[str] = mapped_column(String(80), default="", nullable=False)
    business_name: Mapped[str] = mapped_column(String(160), default="", nullable=False)
    reporting_period: Mapped[str] = mapped_column(String(32), index=True, nullable=False)
    visit_date: Mapped[date] = mapped_column(Date, nullable=False)

    activity_or_module: Mapped[str] = mapped_column(String(160), nullable=False)
    technology_or_strategy_adopted: Mapped[str] = mapped_column(String(200), nullable=False)
    adoption_level: Mapped[str] = mapped_column(String(24), default="partial", nullable=False)
    beneficiaries_affected_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    reach_breakdown: Mapped[str] = mapped_column(String(160), default="", nullable=False)

    observation_summary: Mapped[str] = mapped_column(Text, nullable=False)
    business_impact: Mapped[str] = mapped_column(Text, nullable=False)
    operational_challenges: Mapped[str] = mapped_column(Text, default="", nullable=False)
    follow_up_action: Mapped[str] = mapped_column(Text, default="", nullable=False)
    verification_status: Mapped[str] = mapped_column(String(24), default="draft", nullable=False)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    media: Mapped[list["FieldExperienceMedia"]] = relationship(
        "FieldExperienceMedia",
        back_populates="experience",
        cascade="all, delete-orphan",
        order_by="FieldExperienceMedia.id",
    )


class FieldExperienceMedia(Base):
    __tablename__ = "field_experience_media"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    experience_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("field_experiences.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    media_type: Mapped[str] = mapped_column(String(16), nullable=False)  # "image" | "video"
    file_path: Mapped[str] = mapped_column(String(300), nullable=False)
    caption: Mapped[str] = mapped_column(String(200), default="", nullable=False)
    uploaded_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    experience: Mapped["FieldExperience"] = relationship("FieldExperience", back_populates="media")