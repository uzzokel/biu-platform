from datetime import datetime, timezone
from sqlalchemy import Column, DateTime, Float, Integer, String
from app.db.session import Base


class BeneficiaryRecord(Base):
    __tablename__ = "beneficiary_records"

    id = Column(Integer, primary_key=True, index=True)
    beneficiary_business_id = Column(String(80), nullable=False, index=True)
    name = Column(String(200), nullable=False, index=True)
    phone_number = Column(String(40), default="", index=True)
    rc_number = Column(String(100), default="", index=True)

    # Location & Enterprise Classification
    state = Column(String(60), nullable=False, index=True)
    lga = Column(String(120), nullable=False, index=True)
    address = Column(String(255), default="")
    enterprise_type = Column(String(80), nullable=False, index=True)
    cluster_sector = Column(String(150), nullable=False, index=True)
    year_of_registration = Column(String(10), default="2026")

    # Demographics & Turnover
    gender = Column(String(40), default="Female")
    age = Column(Integer, nullable=True)
    education = Column(String(100), default="")
    annual_turnover = Column(Float, default=0.0)
    year = Column(String(10), nullable=False, default="2026", index=True)

    # Media & Optional GPS
    image_url = Column(String(255), nullable=True)
    gps_latitude = Column(Float, nullable=True)
    gps_longitude = Column(Float, nullable=True)

    # Registering Officer Metadata
    registering_officer_id = Column(String(80), nullable=False, index=True)
    officer_state = Column(String(60), nullable=False, index=True)

    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
