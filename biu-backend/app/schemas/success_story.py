from datetime import datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field

ReplicabilityLevel = Literal["low", "medium", "high"]
VerificationStatus = Literal["draft", "verified", "published"]


class SuccessStoryPhotoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    story_id: int
    file_path: str
    caption: str
    uploaded_at: datetime


class SuccessStoryBase(BaseModel):
    reference_code: str = Field(..., min_length=3, max_length=64)
    reporting_officer_id: str = Field(..., min_length=2, max_length=64)
    state: str = Field(..., min_length=2, max_length=80)
    lga: str = Field(..., min_length=2, max_length=100)
    cluster: str = Field(..., min_length=2, max_length=120)
    location: str = Field(..., min_length=2, max_length=160)
    gps: str = Field(default="", max_length=80)
    business_name: str = Field(default="", max_length=160)
    reporting_period: str = Field(..., min_length=2, max_length=32)
    key_result_areas: str = Field(..., min_length=2, max_length=200)

    story_title: str = Field(..., min_length=3, max_length=200)
    original_expected_outcome: str = Field(..., min_length=3)
    unexpected_positive_outcome: str = Field(..., min_length=3)
    catalyst: str = Field(..., min_length=3)
    beneficiaries_reach: str = Field(..., min_length=1, max_length=120)
    value_added: str = Field(..., min_length=3)
    replicability: ReplicabilityLevel = "medium"
    verification_status: VerificationStatus = "draft"


class SuccessStoryCreate(SuccessStoryBase):
    pass


class SuccessStoryUpdate(BaseModel):
    reference_code: str | None = Field(default=None, min_length=3, max_length=64)
    reporting_officer_id: str | None = Field(default=None, min_length=2, max_length=64)
    state: str | None = Field(default=None, min_length=2, max_length=80)
    lga: str | None = Field(default=None, min_length=2, max_length=100)
    cluster: str | None = Field(default=None, min_length=2, max_length=120)
    location: str | None = Field(default=None, min_length=2, max_length=160)
    gps: str | None = Field(default=None, max_length=80)
    business_name: str | None = Field(default=None, max_length=160)
    reporting_period: str | None = Field(default=None, min_length=2, max_length=32)
    key_result_areas: str | None = Field(default=None, min_length=2, max_length=200)

    story_title: str | None = Field(default=None, min_length=3, max_length=200)
    original_expected_outcome: str | None = Field(default=None, min_length=3)
    unexpected_positive_outcome: str | None = Field(default=None, min_length=3)
    catalyst: str | None = Field(default=None, min_length=3)
    beneficiaries_reach: str | None = Field(default=None, min_length=1, max_length=120)
    value_added: str | None = Field(default=None, min_length=3)
    replicability: ReplicabilityLevel | None = None
    verification_status: VerificationStatus | None = None


class SuccessStoryOut(SuccessStoryBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime
    photos: list[SuccessStoryPhotoOut] = []