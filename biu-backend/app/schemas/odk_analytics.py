from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, ConfigDict


class OdkSurveyCreate(BaseModel):
    id: Optional[str] = None
    form_id: str
    version: str = "v1"
    title: str
    question_count: Optional[int] = None
    submissions_count: Optional[int] = None
    verified_count: Optional[int] = None
    sector: Optional[str] = None
    context: Optional[str] = None
    objectives: Optional[str] = None
    summary: Optional[str] = None
    executive_analysis: Optional[str] = None
    powerbi_key: Optional[str] = None
    powerbi_notes: Optional[str] = None
    streamlit_key: Optional[str] = None


class OdkSurveyUpdate(BaseModel):
    form_id: Optional[str] = None
    version: Optional[str] = None
    title: Optional[str] = None
    question_count: Optional[int] = None
    submissions_count: Optional[int] = None
    verified_count: Optional[int] = None
    sector: Optional[str] = None
    context: Optional[str] = None
    objectives: Optional[str] = None
    summary: Optional[str] = None
    executive_analysis: Optional[str] = None
    powerbi_key: Optional[str] = None
    powerbi_notes: Optional[str] = None
    streamlit_key: Optional[str] = None


class OdkSurveyOut(OdkSurveyCreate):
    model_config = ConfigDict(from_attributes=True)
    id: str
    created_at: datetime
    updated_at: datetime


class PolicyReportUpsert(BaseModel):
    id: Optional[str] = None
    survey_id: Optional[str] = None
    scope: str = "odk"
    headline: str
    audience: Optional[str] = None
    key_findings: Optional[str] = None
    recommendations: Optional[str] = None
    risks_and_mitigation: Optional[str] = None


class PolicyReportOut(PolicyReportUpsert):
    model_config = ConfigDict(from_attributes=True)
    id: str
    created_at: datetime
    updated_at: datetime


class ReportResponseCreate(BaseModel):
    author: str
    role: str
    comment: str


class ReportResponseOut(ReportResponseCreate):
    model_config = ConfigDict(from_attributes=True)
    id: str
    report_id: str
    created_at: datetime


class ExternalReportOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    survey_id: Optional[str] = None
    scope: str = "odk"
    title: str
    method: str
    tool_source: str
    summary: Optional[str] = None
    storage_key: str
    file_name: str
    file_size_kb: int
    uploaded_at: datetime
    responses: List[ReportResponseOut] = []