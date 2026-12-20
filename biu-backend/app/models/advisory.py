from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.db.session import Base


class AdvisoryRequest(Base):
    __tablename__ = "advisory_requests"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    reference_code: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)

    # Officer profile snapshot (opaque ID from existing convention until auth is wired)
    officer_id: Mapped[str] = mapped_column(String(64), index=True, nullable=False)
    state: Mapped[str] = mapped_column(String(80), index=True, nullable=False)
    lga: Mapped[str] = mapped_column(String(100), nullable=False)
    location: Mapped[str] = mapped_column(String(160), nullable=False)
    client_or_agency: Mapped[str] = mapped_column(String(160), default="", nullable=False)

    # Delivery & contact
    contact_email: Mapped[str] = mapped_column(String(160), default="", nullable=False)
    contact_phone: Mapped[str] = mapped_column(String(40), default="", nullable=False)
    delivery_channel: Mapped[str] = mapped_column(String(20), default="table", nullable=False)  # table | email | both
    delivery_status: Mapped[str] = mapped_column(String(20), default="pending", nullable=False)  # pending | sent | failed

    # Request & deliverables
    category: Mapped[str] = mapped_column(String(40), index=True, nullable=False)  # pricing | outlets | registration | technical_assistance
    question: Mapped[str] = mapped_column(Text, nullable=False)
    deliverable_summary: Mapped[str] = mapped_column(Text, default="", nullable=False)
    status: Mapped[str] = mapped_column(String(24), default="pending_human", index=True, nullable=False)  # ai_answered | pending_human | human_verified | closed

    # Tier 1: AI response
    ai_response: Mapped[str] = mapped_column(Text, default="", nullable=False)
    ai_confidence: Mapped[str] = mapped_column(String(24), default="draft", nullable=False)
    ai_answered_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    # Tier 2: Human agent response
    human_response: Mapped[str] = mapped_column(Text, default="", nullable=False)
    human_reviewer_id: Mapped[str] = mapped_column(String(64), default="", nullable=False)
    human_reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    promoted_post_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("community_posts.id", ondelete="SET NULL"), nullable=True
    )


class CommunityPost(Base):
    __tablename__ = "community_posts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    author_officer_id: Mapped[str] = mapped_column(String(64), index=True, nullable=False)
    author_state: Mapped[str] = mapped_column(String(80), default="", nullable=False)
    author_location: Mapped[str] = mapped_column(String(160), default="", nullable=False)

    post_type: Mapped[str] = mapped_column(String(24), default="insight", index=True, nullable=False)  # question | insight | product_showcase
    body: Mapped[str] = mapped_column(Text, nullable=False)
    product_title: Mapped[str] = mapped_column(String(160), default="", nullable=False)
    product_price_note: Mapped[str] = mapped_column(String(120), default="", nullable=False)
    tags: Mapped[str] = mapped_column(String(240), default="", nullable=False)
    media_urls: Mapped[str] = mapped_column(Text, default="[]", nullable=False)  # JSON array of relative/resolved paths

    repost_of_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("community_posts.id", ondelete="SET NULL"), nullable=True
    )
    likes_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    reposts_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    replies_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    is_pinned: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    replies: Mapped[list["CommunityReply"]] = relationship(
        "CommunityReply",
        back_populates="post",
        cascade="all, delete-orphan",
        order_by="CommunityReply.id",
    )
    reactions: Mapped[list["CommunityPostReaction"]] = relationship(
        "CommunityPostReaction",
        back_populates="post",
        cascade="all, delete-orphan",
    )


class CommunityReply(Base):
    __tablename__ = "community_replies"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    post_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("community_posts.id", ondelete="CASCADE"), index=True, nullable=False
    )
    author_officer_id: Mapped[str] = mapped_column(String(64), index=True, nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    post: Mapped["CommunityPost"] = relationship("CommunityPost", back_populates="replies")


class CommunityPostReaction(Base):
    __tablename__ = "community_post_reactions"
    __table_args__ = (
        UniqueConstraint("post_id", "officer_id", "reaction_type", name="uq_post_officer_reaction"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    post_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("community_posts.id", ondelete="CASCADE"), index=True, nullable=False
    )
    officer_id: Mapped[str] = mapped_column(String(64), index=True, nullable=False)
    reaction_type: Mapped[str] = mapped_column(String(16), nullable=False)  # like | repost
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    post: Mapped["CommunityPost"] = relationship("CommunityPost", back_populates="reactions")


class CommunityThread(Base):
    __tablename__ = "community_threads"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    thread_type: Mapped[str] = mapped_column(String(16), default="group", nullable=False)  # group | direct
    participants_csv: Mapped[str] = mapped_column(String(500), default="", nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    messages: Mapped[list["CommunityMessage"]] = relationship(
        "CommunityMessage",
        back_populates="thread",
        cascade="all, delete-orphan",
        order_by="CommunityMessage.id",
    )


class CommunityMessage(Base):
    __tablename__ = "community_messages"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    thread_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("community_threads.id", ondelete="CASCADE"), index=True, nullable=False
    )
    sender_officer_id: Mapped[str] = mapped_column(String(64), index=True, nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    thread: Mapped["CommunityThread"] = relationship("CommunityThread", back_populates="messages")