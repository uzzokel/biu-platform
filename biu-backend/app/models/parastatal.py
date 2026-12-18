from datetime import datetime, timezone
from sqlalchemy import Column, DateTime, Float, Integer, JSON, String, Text
from app.db.session import Base


class ParastatalRecord(Base):
    __tablename__ = "parastatal_records"

    id = Column(Integer, primary_key=True, index=True)
    parastatal_code = Column(String(30), nullable=False, index=True)

    # Company / Registration Details
    company_name = Column(String(200), nullable=False, index=True)
    registration_number = Column(String(100), nullable=False, index=True)
    registration_date = Column(String(30), default="")

    # Jurisdiction & Classification
    state = Column(String(60), nullable=False, index=True)
    sector = Column(String(120), nullable=False, index=True)
    address = Column(String(255), default="")
    record_year = Column(String(10), nullable=False, default="2026", index=True)

    # Departments-style KPI & Key Result Area Fields
    key_result_area = Column(String(150), nullable=False)
    objective = Column(String(200), nullable=False)
    kpi_title = Column(String(200), nullable=False)
    target_value = Column(Float, nullable=False)
    achieved_value = Column(Float, nullable=False)
    achievement_rate = Column(Float, nullable=False)
    reporting_period = Column(String(50), nullable=False)
    narrative = Column(Text, default="")

    # Agency-Specific Fields (CAC / BOI / General)
    legal_status = Column(String(100), default="")
    share_capital = Column(Float, default=0.0)
    loan_amount = Column(Float, default=0.0)
    disbursement_status = Column(String(80), default="")
    active_status = Column(String(60), default="")
    commodity_or_product = Column(String(200), default="")
    cert_or_license_status = Column(String(100), default="")
    employee_count = Column(Integer, default=0)

    # Flexible Dynamic Attributes
    extra_payload = Column(JSON, default=dict)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
