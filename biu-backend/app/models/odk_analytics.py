from datetime import datetime, timezone
from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship

from app.db.session import Base


def utcnow():
    return datetime.now(timezone.utc)


class OdkSurvey(Base):
    __tablename__ = "odk_surveys"

    id = Column(String(64), primary_key=True)
    form_id = Column(String(128), nullable=False, index=True)
    version = Column(String(32), nullable=False, default="v1")
    title = Column(String(255), nullable=False)
    question_count = Column(Integer, nullable=True)
    submissions_count = Column(Integer, nullable=True)
    verified_count = Column(Integer, nullable=True)
    sector = Column(String(128), nullable=True)
    context = Column(Text, nullable=True)
    objectives = Column(Text, nullable=True)
    summary = Column(Text, nullable=True)
    executive_analysis = Column(Text, nullable=True)
    powerbi_key = Column(String(64), nullable=True)
    powerbi_notes = Column(Text, nullable=True)
    streamlit_key = Column(String(64), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )

    policy_reports = relationship(
        "PolicyReport", back_populates="survey", cascade="all, delete-orphan"
    )
    external_reports = relationship(
        "ExternalReport", back_populates="survey", cascade="all, delete-orphan"
    )


class PolicyReport(Base):
    __tablename__ = "policy_reports"

    id = Column(String(64), primary_key=True)
    survey_id = Column(
        String(64),
        ForeignKey("odk_surveys.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    scope = Column(String(32), nullable=False, default="odk")
    headline = Column(String(255), nullable=False)
    audience = Column(String(255), nullable=True)
    key_findings = Column(Text, nullable=True)
    recommendations = Column(Text, nullable=True)
    risks_and_mitigation = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )

    survey = relationship("OdkSurvey", back_populates="policy_reports")


class ExternalReport(Base):
    __tablename__ = "external_reports"

    id = Column(String(64), primary_key=True)
    survey_id = Column(
        String(64),
        ForeignKey("odk_surveys.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    title = Column(String(255), nullable=False)
    method = Column(String(128), nullable=False)
    tool_source = Column(String(128), nullable=False)
    summary = Column(Text, nullable=True)
    storage_key = Column(String(512), nullable=False)
    file_name = Column(String(255), nullable=False)
    file_size_kb = Column(Integer, nullable=False, default=0)
    uploaded_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    survey = relationship("OdkSurvey", back_populates="external_reports")
    responses = relationship(
        "ReportResponse", back_populates="report", cascade="all, delete-orphan"
    )


class ReportResponse(Base):
    __tablename__ = "report_responses"

    id = Column(String(64), primary_key=True)
    report_id = Column(
        String(64),
        ForeignKey("external_reports.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    author = Column(String(128), nullable=False)
    role = Column(String(128), nullable=False)
    comment = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    report = relationship("ExternalReport", back_populates="responses")