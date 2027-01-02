from datetime import datetime, timezone
from sqlalchemy import Boolean, Column, DateTime, Integer, JSON, String, Text
from app.db.session import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class StudioDataset(Base):
    __tablename__ = "studio_datasets"

    id = Column(String(64), primary_key=True, index=True)
    owner_key = Column(String(128), nullable=False, index=True)
    scope = Column(String(32), nullable=False, index=True)
    version = Column(Integer, nullable=False, default=1)
    filename = Column(String(255), nullable=False)
    row_count = Column(Integer, nullable=False, default=0)
    parquet_path = Column(Text, nullable=True)
    columns_json = Column(JSON, nullable=False, default=list)
    preview_rows_json = Column(JSON, nullable=False, default=list)
    created_at = Column(DateTime(timezone=True), nullable=False, default=_utcnow)


class StudioLayout(Base):
    __tablename__ = "studio_layouts"

    id = Column(Integer, primary_key=True, autoincrement=True)
    owner_key = Column(String(128), nullable=False, index=True)
    scope = Column(String(32), nullable=False, index=True)
    active_dataset_id = Column(String(64), nullable=True)
    slots_json = Column(JSON, nullable=False, default=list)
    header_title = Column(String(255), nullable=True)
    header_subtitle = Column(String(255), nullable=True)
    header_image_url = Column(Text, nullable=True)
    quarto_mode = Column(Boolean, nullable=False, default=False)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=_utcnow, onupdate=_utcnow)
