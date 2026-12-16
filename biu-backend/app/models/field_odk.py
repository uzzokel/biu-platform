from datetime import datetime, timezone
from sqlalchemy import Column, DateTime, Integer, JSON, String, Text
from app.db.session import Base


class OdkFormDefinition(Base):
    __tablename__ = "odk_form_definitions"

    id = Column(Integer, primary_key=True, index=True)
    form_id = Column(String(120), unique=True, nullable=False, index=True)
    title = Column(String(200), nullable=False)
    version = Column(String(60), nullable=False, default="1")
    default_period = Column(String(50), nullable=True, index=True)
    xml_content = Column(Text, nullable=False)
    md5_hash = Column(String(64), nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)


class OdkSubmission(Base):
    __tablename__ = "odk_submissions"

    id = Column(Integer, primary_key=True, index=True)
    instance_id = Column(String(160), unique=True, nullable=False, index=True)
    form_id = Column(String(120), nullable=False, index=True)
    survey_title = Column(String(200), nullable=False, default="")
    form_version = Column(String(60), nullable=False, default="1")
    reporting_period = Column(String(50), nullable=False, index=True)
    enumerator_id = Column(String(120), nullable=True, index=True)
    location_label = Column(String(180), nullable=True, index=True)
    survey_answers = Column(JSON, nullable=False, default=dict)
    submitted_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)