from datetime import datetime
from pydantic import BaseModel, Field


class BeneficiaryResponse(BaseModel):
    id: int
    beneficiary_business_id: str
    name: str
    phone_number: str = ""
    rc_number: str = ""
    state: str
    lga: str
    address: str = ""
    enterprise_type: str
    cluster_sector: str
    year_of_registration: str = "2026"
    gender: str = "Female"
    age: int | None = None
    education: str = ""
    annual_turnover: float = 0.0
    year: str = "2026"
    image_url: str | None = None
    gps_latitude: float | None = None
    gps_longitude: float | None = None
    registering_officer_id: str
    officer_state: str
    created_at: datetime

    model_config = {"from_attributes": True}


class ParastatalRcLookupResponse(BaseModel):
    found: bool
    source: str = "Parastatals Registry"
    rc_number: str
    company_name: str | None = None
    state: str | None = None
    sector: str | None = None
    address: str | None = None
    registration_year: str | None = None
    legal_status: str | None = None
    message: str | None = Field(default=None)
