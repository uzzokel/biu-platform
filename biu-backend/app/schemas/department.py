from datetime import datetime
from pydantic import BaseModel, Field


class DepartmentKPICreate(BaseModel):
    department_name: str = Field(..., min_length=2, max_length=150)
    area_of_focus: str = Field(..., min_length=2, max_length=150)
    objective: str = Field(..., min_length=2, max_length=200)
    kpi_title: str = Field(..., min_length=2, max_length=200)
    baseline_value: float = Field(default=0.0, ge=0)
    target_value: float = Field(..., ge=0)
    achieved_value: float = Field(..., ge=0)
    reporting_period: str = Field(..., min_length=2, max_length=50)
    narrative: str = Field(default="")


class DepartmentKPIResponse(BaseModel):
    id: int
    department_name: str
    area_of_focus: str
    objective: str
    kpi_title: str
    baseline_value: float = Field(default=0.0, ge=0)
    target_value: float
    achieved_value: float
    achievement_rate: float
    reporting_period: str
    narrative: str
    created_at: datetime

    model_config = {"from_attributes": True}
class DepartmentKpiYoYPoint(BaseModel):
    year: str
    reporting_period: str
    baseline_value: float
    target_value: float
    achieved_value: float
    achievement_rate: float
    target_rate: float = 100.0


class DepartmentKpiYoYSeries(BaseModel):
    kpi_title: str
    area_of_focus: str
    objective: str
    latest_year: str
    latest_period: str
    latest_rate: float
    yoy_delta_pct: float | None = None
    points: list[DepartmentKpiYoYPoint]


class DepartmentSummaryResponse(BaseModel):
    department_name: str
    total_records: int
    total_kpis: int
    avg_achievement_rate: float
    on_target_count: int
    latest_period: str | None = None
    available_departments: list[str]
    kpi_series: list[DepartmentKpiYoYSeries]
