from datetime import datetime
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field, model_validator

AdvisoryCategory = Literal["pricing", "outlets", "registration", "technical_assistance"]
DeliveryChannel = Literal["table", "email", "both"]
DeliveryStatus = Literal["pending", "sent", "failed"]
AdvisoryStatus = Literal["ai_answered", "pending_human", "human_verified", "closed"]
PostType = Literal["question", "insight", "product_showcase"]
ReactionType = Literal["like", "repost"]
ThreadType = Literal["group", "direct"]


class AdvisoryRequestCreate(BaseModel):
    reference_code: str = Field(..., min_length=3, max_length=64)
    officer_id: str = Field(..., min_length=2, max_length=64)
    state: str = Field(..., min_length=2, max_length=80)
    lga: str = Field(..., min_length=2, max_length=100)
    location: str = Field(..., min_length=2, max_length=160)
    client_or_agency: str = Field(default="", max_length=160)

    contact_email: str = Field(default="", max_length=160)
    contact_phone: str = Field(default="", max_length=40)
    delivery_channel: DeliveryChannel = "table"

    category: AdvisoryCategory
    question: str = Field(..., min_length=5)
    deliverable_summary: str = Field(default="")

    @model_validator(mode="after")
    def validate_contact_for_delivery(self):
        if self.delivery_channel in ("email", "both"):
            if not self.contact_email.strip() and not self.contact_phone.strip():
                raise ValueError(
                    "Provide contact_email or contact_phone when delivery_channel is 'email' or 'both'."
                )
        return self


class AdvisoryHumanReviewUpdate(BaseModel):
    human_reviewer_id: str = Field(..., min_length=2, max_length=64)
    human_response: str = Field(..., min_length=3)
    deliverable_summary: str | None = None
    status: AdvisoryStatus = "human_verified"
    resend_delivery: bool = False


class AdvisoryRequestOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    reference_code: str
    officer_id: str
    state: str
    lga: str
    location: str
    client_or_agency: str
    contact_email: str
    contact_phone: str
    delivery_channel: DeliveryChannel
    delivery_status: DeliveryStatus
    category: AdvisoryCategory
    question: str
    deliverable_summary: str
    status: AdvisoryStatus
    ai_response: str
    ai_confidence: str
    ai_answered_at: datetime | None
    human_response: str
    human_reviewer_id: str
    human_reviewed_at: datetime | None
    promoted_post_id: int | None
    created_at: datetime
    updated_at: datetime


class CommunityReplyOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    post_id: int
    author_officer_id: str
    body: str
    created_at: datetime


class CommunityReplyCreate(BaseModel):
    author_officer_id: str = Field(..., min_length=2, max_length=64)
    body: str = Field(..., min_length=1)


class CommunityPostCreate(BaseModel):
    author_officer_id: str = Field(..., min_length=2, max_length=64)
    author_state: str = Field(default="", max_length=80)
    author_location: str = Field(default="", max_length=160)
    post_type: PostType = "insight"
    body: str = Field(..., min_length=2)
    product_title: str = Field(default="", max_length=160)
    product_price_note: str = Field(default="", max_length=120)
    tags: str = Field(default="", max_length=240)
    media_urls: list[str] = Field(default_factory=list)
    repost_of_id: int | None = None


class CommunityPostOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    author_officer_id: str
    author_state: str
    author_location: str
    post_type: PostType
    body: str
    product_title: str
    product_price_note: str
    tags: str
    media_urls: list[str]
    repost_of_id: int | None
    likes_count: int
    reposts_count: int
    replies_count: int
    is_pinned: bool
    created_at: datetime
    replies: list[CommunityReplyOut] = []


class CommunityReactionRequest(BaseModel):
    officer_id: str = Field(..., min_length=2, max_length=64)
    reaction_type: ReactionType


class CommunityThreadCreate(BaseModel):
    title: str = Field(..., min_length=2, max_length=160)
    thread_type: ThreadType = "group"
    participants_csv: str = Field(default="", max_length=500)


class CommunityMessageCreate(BaseModel):
    sender_officer_id: str = Field(..., min_length=2, max_length=64)
    body: str = Field(..., min_length=1)


class CommunityMessageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    thread_id: int
    sender_officer_id: str
    body: str
    created_at: datetime


class CommunityThreadOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    thread_type: ThreadType
    participants_csv: str
    created_at: datetime
    messages: list[CommunityMessageOut] = []