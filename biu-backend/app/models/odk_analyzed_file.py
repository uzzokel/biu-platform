from datetime import datetime, timezone
from sqlalchemy import Column, DateTime, Integer, String, Text
from app.db.session import Base


class OdkAnalyzedFile(Base):
    __tablename__ = "odk_analyzed_files"

    id = Column(Integer, primary_key=True, index=True)
    original_filename = Column(String(255), nullable=False)
    stored_filename = Column(String(255), unique=True, nullable=False, index=True)
    content_type = Column(String(120), nullable=False, default="application/octet-stream")
    file_size = Column(Integer, nullable=False, default=0)
    reporting_period = Column(String(50), nullable=False, default="", index=True)
    notes = Column(Text, nullable=False, default="")
    uploaded_by = Column(String(120), nullable=False, default="")
    uploaded_at = Column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
