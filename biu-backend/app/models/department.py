from datetime import datetime, timezone
from sqlalchemy import Column, DateTime, Float, Integer, String, Text
from app.db.session import Base


class DepartmentKPI(Base):
    __tablename__ = "department_kpis"

    id = Column(Integer, primary_key=True, index=True)
    department_name = Column(String(150), nullable=False, index=True)
    area_of_focus = Column(String(150), nullable=False)
    objective = Column(String(200), nullable=False)
    kpi_title = Column(String(200), nullable=False)
    baseline_value = Column(Float, nullable=False, default=0.0)
    target_value = Column(Float, nullable=False)
    achieved_value = Column(Float, nullable=False)
    achievement_rate = Column(Float, nullable=False)
    reporting_period = Column(String(50), nullable=False)
    narrative = Column(Text, default="")
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
