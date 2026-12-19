from datetime import datetime, timezone
from decimal import Decimal
from sqlalchemy import (
    Column,
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship

from app.db.session import Base


AWPB_CATEGORIES = (
    "Civil Works",
    "Goods & Equipment",
    "Management & Personnel",
    "Consultancy & Services",
    "Training & Workshop",
    "Grants & Support",
)


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class AwppbWorkplanItem(Base):
    __tablename__ = "awpb_workplan_items"

    id = Column(Integer, primary_key=True, index=True)
    activity_code = Column(String(64), unique=True, index=True, nullable=True)

    component_department = Column(String(160), index=True, nullable=False)
    category = Column(String(80), index=True, nullable=False)
    state_hq = Column(String(80), index=True, nullable=False)
    currency = Column(String(12), nullable=False, default="NGN")

    description = Column(Text, nullable=False)
    unit_cost = Column(Numeric(14, 2), nullable=False, default=Decimal("0.00"))
    quantity = Column(Numeric(12, 2), nullable=False, default=Decimal("1.00"))
    total_cost = Column(Numeric(16, 2), nullable=False, default=Decimal("0.00"))

    period = Column(String(40), index=True, nullable=False)
    responsible_officer = Column(String(160), nullable=False)
    remarks = Column(Text, nullable=True)

    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at = Column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )

    performance = relationship(
        "AwppbPerformanceEntry",
        back_populates="workplan_item",
        uselist=False,
        cascade="all, delete-orphan",
    )


class AwppbPerformanceEntry(Base):
    __tablename__ = "awpb_performance_entries"
    __table_args__ = (
        UniqueConstraint("workplan_item_id", name="uq_awpb_perf_workplan_item"),
    )

    id = Column(Integer, primary_key=True, index=True)
    workplan_item_id = Column(
        Integer,
        ForeignKey("awpb_workplan_items.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    amount_disbursed = Column(Numeric(16, 2), nullable=False, default=Decimal("0.00"))
    pct_achieved = Column(Numeric(8, 2), nullable=False, default=Decimal("0.00"))
    rag_status = Column(String(16), nullable=False, default="red")  # red | amber | green | overrun

    observations = Column(Text, nullable=True)
    corrective_action = Column(Text, nullable=True)

    created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at = Column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )

    workplan_item = relationship("AwppbWorkplanItem", back_populates="performance")