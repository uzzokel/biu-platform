from datetime import datetime
from decimal import Decimal
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.awpb import AWPB_CATEGORIES

CategoryLiteral = Literal[
    "Civil Works",
    "Goods & Equipment",
    "Management & Personnel",
    "Consultancy & Services",
    "Training & Workshop",
    "Grants & Support",
]


class AwppbWorkplanCreate(BaseModel):
    activity_code: str | None = Field(default=None, max_length=64)
    component_department: str = Field(..., min_length=1, max_length=160)
    category: CategoryLiteral
    state_hq: str = Field(..., min_length=1, max_length=80)
    currency: str = Field(default="NGN", min_length=2, max_length=12)
    description: str = Field(..., min_length=1)
    unit_cost: Decimal = Field(..., ge=Decimal("0"))
    quantity: Decimal = Field(..., ge=Decimal("0"))
    period: str = Field(..., min_length=1, max_length=40)
    responsible_officer: str = Field(..., min_length=1, max_length=160)
    remarks: str | None = None

    @field_validator("activity_code")
    @classmethod
    def normalize_activity_code(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip()
        return cleaned or None

    @field_validator("currency")
    @classmethod
    def normalize_currency(cls, v: str) -> str:
        return v.strip().upper() or "NGN"

    @field_validator("category")
    @classmethod
    def check_category(cls, v: str) -> str:
        if v not in AWPB_CATEGORIES:
            raise ValueError(f"Invalid category '{v}'.")
        return v


class AwppbWorkplanUpdate(BaseModel):
    activity_code: str | None = Field(default=None, max_length=64)
    component_department: str | None = Field(default=None, min_length=1, max_length=160)
    category: CategoryLiteral | None = None
    state_hq: str | None = Field(default=None, min_length=1, max_length=80)
    currency: str | None = Field(default=None, min_length=2, max_length=12)
    description: str | None = Field(default=None, min_length=1)
    unit_cost: Decimal | None = Field(default=None, ge=Decimal("0"))
    quantity: Decimal | None = Field(default=None, ge=Decimal("0"))
    period: str | None = Field(default=None, min_length=1, max_length=40)
    responsible_officer: str | None = Field(default=None, min_length=1, max_length=160)
    remarks: str | None = None

    @field_validator("activity_code")
    @classmethod
    def normalize_activity_code(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip()
        return cleaned or None

    @field_validator("currency")
    @classmethod
    def normalize_currency(cls, v: str | None) -> str | None:
        if v is None:
            return None
        return v.strip().upper() or "NGN"


class AwppbPerformanceUpsert(BaseModel):
    amount_disbursed: Decimal = Field(..., ge=Decimal("0"))
    observations: str | None = None
    corrective_action: str | None = None


class AwppbPerformanceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    workplan_item_id: int
    amount_disbursed: Decimal
    pct_achieved: Decimal
    rag_status: str
    observations: str | None = None
    corrective_action: str | None = None
    updated_at: datetime


class AwppbWorkplanResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    activity_code: str | None = None
    component_department: str
    category: str
    state_hq: str
    currency: str
    description: str
    unit_cost: Decimal
    quantity: Decimal
    total_cost: Decimal
    period: str
    responsible_officer: str
    remarks: str | None = None
    created_at: datetime
    updated_at: datetime
    performance: AwppbPerformanceResponse | None = None


class AwppbPerformanceRow(BaseModel):
    workplan_item_id: int
    activity_code: str | None = None
    component_department: str
    category: str
    state_hq: str
    currency: str
    description: str
    period: str
    responsible_officer: str
    total_cost: Decimal
    amount_disbursed: Decimal
    pct_achieved: Decimal
    rag_status: str
    observations: str | None = None
    corrective_action: str | None = None
    updated_at: datetime | None = None


class AwppbAnalysisBucket(BaseModel):
    label: str
    total_budget: Decimal
    total_disbursed: Decimal
    pct_achieved: Decimal
    rag_status: str
    item_count: int


class AwppbAnalysisResponse(BaseModel):
    summary_total_budget: Decimal
    summary_total_disbursed: Decimal
    summary_pct_achieved: Decimal
    by_department: list[AwppbAnalysisBucket]
    by_category: list[AwppbAnalysisBucket]
    by_state_hq: list[AwppbAnalysisBucket]