from datetime import datetime
from typing import Any
from pydantic import BaseModel, Field


class ParastatalRecordCreate(BaseModel):
    parastatal_code: str = Field(..., min_length=2, max_length=30)

    company_name: str = Field(..., min_length=2, max_length=200)
    registration_number: str = Field(..., min_length=1, max_length=100)
    registration_date: str = Field(default="")

    state: str = Field(..., min_length=2, max_length=60)
    sector: str = Field(..., min_length=2, max_length=120)
    address: str = Field(default="")
    record_year: str = Field(default="2026", min_length=4, max_length=10)

    key_result_area: str = Field(..., min_length=2, max_length=150)
    objective: str = Field(..., min_length=2, max_length=200)
    kpi_title: str = Field(..., min_length=2, max_length=200)
    baseline_value: float = Field(default=0.0, ge=0)
    target_value: float = Field(..., ge=0)
    achieved_value: float = Field(..., ge=0)
    reporting_period: str = Field(..., min_length=2, max_length=50)
    narrative: str = Field(default="")

    legal_status: str = Field(default="")
    share_capital: float = Field(default=0.0, ge=0)
    loan_amount: float = Field(default=0.0, ge=0)
    disbursement_status: str = Field(default="")
    active_status: str = Field(default="")
    commodity_or_product: str = Field(default="")
    cert_or_license_status: str = Field(default="")
    employee_count: int = Field(default=0, ge=0)

    extra_payload: dict[str, Any] = Field(default_factory=dict)


class ParastatalRecordResponse(ParastatalRecordCreate):
    id: int
    achievement_rate: float
    created_at: datetime

    model_config = {"from_attributes": True}