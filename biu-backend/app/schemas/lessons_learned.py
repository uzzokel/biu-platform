from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field

SeverityLiteral = Literal["low", "medium", "high"]
PolicyStatusLiteral = Literal["draft", "under_review", "approved"]


class LessonLearnedBase(BaseModel):
    reference_code: str = Field(..., min_length=1, max_length=64)
    observed_issues: str = Field(..., min_length=1)
    root_causes: str = Field(..., min_length=1)
    takeaways: str = Field(..., min_length=1)
    observation_method: str = Field(..., min_length=1)
    reporting_officer_id: str = Field(..., min_length=1, max_length=64)
    state: str = Field(..., min_length=1, max_length=100)
    lga: str = Field(..., min_length=1, max_length=120)
    cluster: str = Field(..., min_length=1, max_length=120)
    location: str = Field(..., min_length=1, max_length=160)
    gps: str = ""
    business_name: str = ""
    reporting_period: str = Field(..., min_length=1, max_length=50)
    key_result_areas: str = Field(..., min_length=1)
    what_worked: str = Field(..., min_length=1)
    what_did_not_work: str = Field(..., min_length=1)
    assumed_consequences: str = Field(..., min_length=1)
    severity: SeverityLiteral = "medium"
    recommended_action: str = Field(..., min_length=1)
    responsible_party: str = Field(..., min_length=1, max_length=200)
    action_period: str = Field(..., min_length=1, max_length=80)
    expected_outcome: str = Field(..., min_length=1)


class LessonLearnedCreate(LessonLearnedBase):
    pass


class LessonLearnedUpdate(BaseModel):
    reference_code: str | None = None
    observed_issues: str | None = None
    root_causes: str | None = None
    takeaways: str | None = None
    observation_method: str | None = None
    reporting_officer_id: str | None = None
    state: str | None = None
    lga: str | None = None
    cluster: str | None = None
    location: str | None = None
    gps: str | None = None
    business_name: str | None = None
    reporting_period: str | None = None
    key_result_areas: str | None = None
    what_worked: str | None = None
    what_did_not_work: str | None = None
    assumed_consequences: str | None = None
    severity: SeverityLiteral | None = None
    recommended_action: str | None = None
    responsible_party: str | None = None
    action_period: str | None = None
    expected_outcome: str | None = None


class LessonLearnedResponse(LessonLearnedBase):
    id: int
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class PolicyReportBase(BaseModel):
    report_code: str = Field(..., min_length=1, max_length=64)
    lesson_id: int = Field(..., gt=0)
    lesson_reference_code: str = Field(..., min_length=1, max_length=64)
    policy_title: str = Field(..., min_length=1, max_length=255)
    executive_summary: str = Field(..., min_length=1)
    evidence_and_severity: str = Field(..., min_length=1)
    suggested_resolution_steps: str = Field(..., min_length=1)
    policy_implications: str = Field(..., min_length=1)
    resource_and_timeline: str = Field(..., min_length=1)
    sponsoring_authority: str = Field(..., min_length=1, max_length=200)
    status: PolicyStatusLiteral = "draft"


class PolicyReportCreate(PolicyReportBase):
    pass


class PolicyReportUpdate(BaseModel):
    report_code: str | None = None
    policy_title: str | None = None
    executive_summary: str | None = None
    evidence_and_severity: str | None = None
    suggested_resolution_steps: str | None = None
    policy_implications: str | None = None
    resource_and_timeline: str | None = None
    sponsoring_authority: str | None = None
    status: PolicyStatusLiteral | None = None


class PolicyReportResponse(PolicyReportBase):
    id: int
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}