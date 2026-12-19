from datetime import datetime, timezone
from sqlalchemy import DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.db.session import Base


class SuccessStory(Base):
    __tablename__ = "success_stories"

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
    key_result_areas: Mapped[str] = mapped_column(String(200), nullable=False)

    story_title: Mapped[str] = mapped_column(String(200), nullable=False)
    original_expected_outcome: Mapped[str] = mapped_column(Text, nullable=False)
    unexpected_positive_outcome: Mapped[str] = mapped_column(Text, nullable=False)
    catalyst: Mapped[str] = mapped_column(Text, nullable=False)
    beneficiaries_reach: Mapped[str] = mapped_column(String(120), nullable=False)
    value_added: Mapped[str] = mapped_column(Text, nullable=False)
    replicability: Mapped[str] = mapped_column(String(16), default="medium", nullable=False)
    verification_status: Mapped[str] = mapped_column(String(24), default="draft", nullable=False)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    photos: Mapped[list["SuccessStoryPhoto"]] = relationship(
        "SuccessStoryPhoto",
        back_populates="story",
        cascade="all, delete-orphan",
        order_by="SuccessStoryPhoto.id",
    )


class SuccessStoryPhoto(Base):
    __tablename__ = "success_story_photos"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    story_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("success_stories.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    file_path: Mapped[str] = mapped_column(String(300), nullable=False)
    caption: Mapped[str] = mapped_column(String(200), default="", nullable=False)
    uploaded_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    story: Mapped["SuccessStory"] = relationship("SuccessStory", back_populates="photos")