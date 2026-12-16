from datetime import datetime
from typing import Any
from pydantic import BaseModel, Field


class OdkFormCreate(BaseModel):
    form_id: str | None = Field(default=None, max_length=120)
    title: str = Field(..., min_length=2, max_length=200)
    version: str = Field(default="1", min_length=1, max_length=60)
    default_period: str | None = Field(default=None, max_length=50)
    xml_content: str = Field(..., min_length=10)


class OdkFormResponse(BaseModel):
    id: int
    form_id: str
    title: str
    version: str
    default_period: str | None = None
    md5_hash: str
    created_at: datetime

    model_config = {"from_attributes": True}


class OdkSubmissionResponse(BaseModel):
    id: int
    instance_id: str
    form_id: str
    survey_title: str
    form_version: str
    reporting_period: str
    enumerator_id: str | None = None
    location_label: str | None = None
    survey_answers: dict[str, Any]
    submitted_at: datetime

    model_config = {"from_attributes": True}