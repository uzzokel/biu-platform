from datetime import datetime, timezone
from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship
from app.db.session import Base


class LessonLearnedRecord(Base):
    __tablename__ = "lessons_learned"

    id = Column(Integer, primary_key=True, index=True)
    reference_code = Column(String(64), unique=True, nullable=False, index=True)

    observed_issues = Column(Text, nullable=False)
    root_causes = Column(Text, nullable=False)
    takeaways = Column(Text, nullable=False)
    observation_method = Column(Text, nullable=False)

    reporting_officer_id = Column(String(64), nullable=False, index=True)
    state = Column(String(100), nullable=False, index=True)
    lga = Column(String(120), nullable=False)
    cluster = Column(String(120), nullable=False)
    location = Column(String(160), nullable=False)
    gps = Column(String(100), default="", nullable=False)
    business_name = Column(String(200), default="", nullable=False)
    reporting_period = Column(String(50), nullable=False, index=True)

    key_result_areas = Column(Text, nullable=False)
    what_worked = Column(Text, nullable=False)
    what_did_not_work = Column(Text, nullable=False)
    assumed_consequences = Column(Text, nullable=False)
    severity = Column(String(16), nullable=False, default="medium", index=True)
    recommended_action = Column(Text, nullable=False)
    responsible_party = Column(String(200), nullable=False)
    action_period = Column(String(80), nullable=False)
    expected_outcome = Column(Text, nullable=False)

    created_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    updated_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    policy_reports = relationship(
        "PolicyReportRecord",
        back_populates="lesson",
        cascade="all, delete-orphan",
    )


class PolicyReportRecord(Base):
    __tablename__ = "lesson_policy_reports"

    id = Column(Integer, primary_key=True, index=True)
    report_code = Column(String(64), unique=True, nullable=False, index=True)

    lesson_id = Column(
        Integer,
        ForeignKey("lessons_learned.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    lesson_reference_code = Column(String(64), nullable=False)

    policy_title = Column(String(255), nullable=False)
    executive_summary = Column(Text, nullable=False)
    evidence_and_severity = Column(Text, nullable=False)
    suggested_resolution_steps = Column(Text, nullable=False)
    policy_implications = Column(Text, nullable=False)
    resource_and_timeline = Column(Text, nullable=False)
    sponsoring_authority = Column(String(200), nullable=False)
    status = Column(String(32), nullable=False, default="draft", index=True)

    created_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    updated_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    lesson = relationship("LessonLearnedRecord", back_populates="policy_reports")