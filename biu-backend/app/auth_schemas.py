from __future__ import annotations

from datetime import datetime
from typing import Literal
from pydantic import BaseModel, EmailStr, Field, field_validator

from app.auth_identity import STATE_ABBR_MAP, normalize_state_key

class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    gender: Literal["Male", "Female", "Other"]
    state: str
    designation: str = Field(min_length=2, max_length=120)
    title: Literal["Department Officer", "Parastatal Officer", "Field Officer", "Admin1"]
    official_email: EmailStr
    phone_number: str = Field(min_length=7, max_length=25)
    password: str = Field(pattern=r"^\d{6}$")
    confirm_password: str = Field(pattern=r"^\d{6}$")

    @field_validator("state")
    @classmethod
    def validate_state(cls, v: str) -> str:
        key = normalize_state_key(v)
        if not key:
            raise ValueError("Invalid Nigerian state or FCT")
        return "FCT" if key == "fct" else key.title()

class LoginRequest(BaseModel):
    identifier: str = Field(min_length=3)
    password: str = Field(min_length=1)

class RegistrationOut(BaseModel):
    id: int
    full_name: str
    gender: str
    state: str
    designation: str
    title: str
    role: str
    official_email: str
    phone_number: str
    username: str | None = None
    status: str
    approved_by: str | None = None
    approved_at: datetime | None = None
    created_at: datetime
