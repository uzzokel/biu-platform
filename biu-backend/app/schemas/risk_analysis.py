from datetime import date, datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field

RiskCategory = Literal[
    "operational",
    "financial",
    "compliance",
    "security",
    "technical",
    "reputational",
]
MitigationStrategy = Literal["mitigate", "manage", "transfer", "accept", "avoid"]
RiskSeverity = Literal["green", "amber", "red"]
RiskStatus = Literal["open", "in_progress", "monitoring", "closed"]


def compute_rag_severity(score: int) -> RiskSeverity:
    if score >= 15:
        return "red"
    if score >= 7:
        return "amber"
    return "green"


class RiskEntryBase(BaseModel):
    risk_code: str = Field(..., min_length=3, max_length=64)
    reporting_officer_id: str = Field(..., min_length=2, max_length=64)
    state: str = Field(..., min_length=2, max_length=80)
    lga: str = Field(..., min_length=2, max_length=100)
    cluster: str = Field(..., min_length=2, max_length=120)
    location: str = Field(default="", max_length=160)
    reporting_period: str = Field(..., min_length=2, max_length=32)
    key_result_areas: str = Field(..., min_length=2, max_length=200)

    risk_title: str = Field(..., min_length=3, max_length=200)
    risk_description: str = Field(..., min_length=3)
    category: RiskCategory = "operational"

    probability: int = Field(..., ge=1, le=5)
    impact: int = Field(..., ge=1, le=5)

    mitigation_strategy: MitigationStrategy = "mitigate"
    third_party_owner: str = Field(default="", max_length=160)
    mitigation_actions: str = Field(..., min_length=3)

    risk_owner: str = Field(..., min_length=2, max_length=120)
    review_date: date | None = None
    status: RiskStatus = "open"

    residual_probability: int | None = Field(default=None, ge=1, le=5)
    residual_impact: int | None = Field(default=None, ge=1, le=5)


class RiskEntryCreate(RiskEntryBase):
    pass


class RiskEntryUpdate(BaseModel):
    risk_code: str | None = Field(default=None, min_length=3, max_length=64)
    reporting_officer_id: str | None = Field(default=None, min_length=2, max_length=64)
    state: str | None = Field(default=None, min_length=2, max_length=80)
    lga: str | None = Field(default=None, min_length=2, max_length=100)
    cluster: str | None = Field(default=None, min_length=2, max_length=120)
    location: str | None = Field(default=None, max_length=160)
    reporting_period: str | None = Field(default=None, min_length=2, max_length=32)
    key_result_areas: str | None = Field(default=None, min_length=2, max_length=200)

    risk_title: str | None = Field(default=None, min_length=3, max_length=200)
    risk_description: str | None = Field(default=None, min_length=3)
    category: RiskCategory | None = None

    probability: int | None = Field(default=None, ge=1, le=5)
    impact: int | None = Field(default=None, ge=1, le=5)

    mitigation_strategy: MitigationStrategy | None = None
    third_party_owner: str | None = Field(default=None, max_length=160)
    mitigation_actions: str | None = Field(default=None, min_length=3)

    risk_owner: str | None = Field(default=None, min_length=2, max_length=120)
    review_date: date | None = None
    status: RiskStatus | None = None

    residual_probability: int | None = Field(default=None, ge=1, le=5)
    residual_impact: int | None = Field(default=None, ge=1, le=5)


class RiskEntryOut(RiskEntryBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    risk_score: int
    severity: RiskSeverity
    residual_score: int | None = None
    residual_severity: RiskSeverity | None = None
    created_at: datetime
    updated_at: datetime