from datetime import date, datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field

AdoptionLevel = Literal["full", "partial", "early", "resistance"]
VerificationStatus = Literal["draft", "verified", "published"]
MediaType = Literal["image", "video"]


class FieldExperienceMediaOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    experience_id: int
    media_type: MediaType
    file_path: str
    caption: str
    uploaded_at: datetime


class FieldExperienceBase(BaseModel):
    reference_code: str = Field(..., min_length=3, max_length=64)
    reporting_officer_id: str = Field(..., min_length=2, max_length=64)
    state: str = Field(..., min_length=2, max_length=80)
    lga: str = Field(..., min_length=2, max_length=100)
    cluster: str = Field(..., min_length=2, max_length=120)
    location: str = Field(..., min_length=2, max_length=160)
    gps: str = Field(default="", max_length=80)
    business_name: str = Field(default="", max_length=160)
    reporting_period: str = Field(..., min_length=2, max_length=32)
    visit_date: date

    activity_or_module: str = Field(..., min_length=2, max_length=160)
    technology_or_strategy_adopted: str = Field(..., min_length=2, max_length=200)
    adoption_level: AdoptionLevel = "partial"
    beneficiaries_affected_count: int = Field(default=0, ge=0)
    reach_breakdown: str = Field(default="", max_length=160)

    observation_summary: str = Field(..., min_length=3)
    business_impact: str = Field(..., min_length=3)
    operational_challenges: str = Field(default="")
    follow_up_action: str = Field(default="")
    verification_status: VerificationStatus = "draft"


class FieldExperienceCreate(FieldExperienceBase):
    pass


class FieldExperienceUpdate(BaseModel):
    reference_code: str | None = Field(default=None, min_length=3, max_length=64)
    reporting_officer_id: str | None = Field(default=None, min_length=2, max_length=64)
    state: str | None = Field(default=None, min_length=2, max_length=80)
    lga: str | None = Field(default=None, min_length=2, max_length=100)
    cluster: str | None = Field(default=None, min_length=2, max_length=120)
    location: str | None = Field(default=None, min_length=2, max_length=160)
    gps: str | None = Field(default=None, max_length=80)
    business_name: str | None = Field(default=None, max_length=160)
    reporting_period: str | None = Field(default=None, min_length=2, max_length=32)
    visit_date: date | None = None

    activity_or_module: str | None = Field(default=None, min_length=2, max_length=160)
    technology_or_strategy_adopted: str | None = Field(default=None, min_length=2, max_length=200)
    adoption_level: AdoptionLevel | None = None
    beneficiaries_affected_count: int | None = Field(default=None, ge=0)
    reach_breakdown: str | None = Field(default=None, max_length=160)

    observation_summary: str | None = Field(default=None, min_length=3)
    business_impact: str | None = Field(default=None, min_length=3)
    operational_challenges: str | None = None
    follow_up_action: str | None = None
    verification_status: VerificationStatus | None = None


class FieldExperienceOut(FieldExperienceBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime
    media: list[FieldExperienceMediaOut] = []