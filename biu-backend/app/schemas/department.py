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