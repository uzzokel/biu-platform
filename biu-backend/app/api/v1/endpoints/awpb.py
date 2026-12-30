from collections import defaultdict
from decimal import Decimal, ROUND_HALF_UP
import uuid

from fastapi import APIRouter, Depends
from fastapi import HTTPException, Query, Response, status
from app.auth_routes import require_export_user
from app.auth_routes import require_superadmin
from sqlalchemy import or_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.db.session import get_db
from app.models.awpb import AwppbPerformanceEntry, AwppbWorkplanItem
from app.schemas.awpb import (
    AwppbAnalysisBucket,
    AwppbAnalysisResponse,
    AwppbPerformanceResponse,
    AwppbPerformanceRow,
    AwppbPerformanceUpsert,
    AwppbWorkplanCreate,
    AwppbWorkplanResponse,
    AwppbWorkplanUpdate,
)
from app.services.awpb_exports import (
    build_performance_pdf,
    build_workplan_excel,
    build_workplan_pdf,
)

router = APIRouter(prefix="/api/v1/awpb", tags=["AWPB"])

TWO_DP = Decimal("0.01")


def _quantize_money(val: Decimal | int | float | str | None) -> Decimal:
    if val is None:
        return Decimal("0.00")
    dec = val if isinstance(val, Decimal) else Decimal(str(val))
    return dec.quantize(TWO_DP, rounding=ROUND_HALF_UP)


def _generate_activity_code(period: str) -> str:
    clean_period = "".join(ch for ch in period if ch.isalnum()).upper() or "2026"
    return f"AWPB-{clean_period}-{uuid.uuid4().hex[:6].upper()}"


def _compute_rag_status(pct: Decimal) -> str:
    if pct > Decimal("100.00"):
        return "overrun"
    if pct <= Decimal("50.00"):
        return "red"
    if pct <= Decimal("90.00"):
        return "amber"
    return "green"


def _compute_pct(disbursed: Decimal, total_cost: Decimal) -> Decimal:
    if total_cost <= Decimal("0"):
        return Decimal("0.00")
    return _quantize_money((disbursed / total_cost) * Decimal("100"))


def _recalculate_performance(entry: AwppbPerformanceEntry, total_cost: Decimal) -> None:
    disbursed = Decimal(entry.amount_disbursed or 0)
    pct = _compute_pct(disbursed, total_cost)
    entry.pct_achieved = pct
    entry.rag_status = _compute_rag_status(pct)


def _apply_filters(
    query,
    state_hq: str | None,
    component_department: str | None,
    category: str | None,
    period: str | None,
    q: str | None,
):
    if state_hq and state_hq.strip():
        query = query.filter(AwppbWorkplanItem.state_hq == state_hq.strip())
    if component_department and component_department.strip():
        query = query.filter(
            AwppbWorkplanItem.component_department == component_department.strip()
        )
    if category and category.strip():
        query = query.filter(AwppbWorkplanItem.category == category.strip())
    if period and period.strip():
        query = query.filter(AwppbWorkplanItem.period == period.strip())
    if q and q.strip():
        pattern = f"%{q.strip()}%"
        query = query.filter(
            or_(
                AwppbWorkplanItem.activity_code.ilike(pattern),
                AwppbWorkplanItem.description.ilike(pattern),
                AwppbWorkplanItem.component_department.ilike(pattern),
                AwppbWorkplanItem.responsible_officer.ilike(pattern),
            )
        )
    return query


def _filter_summary(
    state_hq: str | None,
    component_department: str | None,
    category: str | None,
    period: str | None,
    q: str | None,
) -> str:
    parts = []
    if state_hq:
        parts.append(f"State/HQ={state_hq}")
    if component_department:
        parts.append(f"Dept={component_department}")
    if category:
        parts.append(f"Category={category}")
    if period:
        parts.append(f"Period={period}")
    if q:
        parts.append(f"Search={q}")
    return ", ".join(parts) if parts else "Unfiltered"


@router.get("/items", response_model=list[AwppbWorkplanResponse])
def list_workplan_items(
    state_hq: str | None = Query(default=None),
    component_department: str | None = Query(default=None),
    category: str | None = Query(default=None),
    period: str | None = Query(default=None),
    q: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    query = db.query(AwppbWorkplanItem).options(
        joinedload(AwppbWorkplanItem.performance)
    )
    query = _apply_filters(query, state_hq, component_department, category, period, q)
    return query.order_by(AwppbWorkplanItem.id.desc()).all()


@router.get("/items/export-excel", dependencies=[Depends(require_export_user)])
def export_workplan_excel(
    state_hq: str | None = Query(default=None),
    component_department: str | None = Query(default=None),
    category: str | None = Query(default=None),
    period: str | None = Query(default=None),
    q: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    query = db.query(AwppbWorkplanItem).options(
        joinedload(AwppbWorkplanItem.performance)
    )
    query = _apply_filters(query, state_hq, component_department, category, period, q)
    items = query.order_by(AwppbWorkplanItem.id.asc()).all()

    content, media_type, filename = build_workplan_excel(items)
    return Response(
        content=content,
        media_type=media_type,
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "X-Content-Type-Options": "nosniff",
        },
    )


@router.get("/items/export-pdf", dependencies=[Depends(require_export_user)])
def export_workplan_pdf(
    state_hq: str | None = Query(default=None),
    component_department: str | None = Query(default=None),
    category: str | None = Query(default=None),
    period: str | None = Query(default=None),
    q: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    query = db.query(AwppbWorkplanItem).options(
        joinedload(AwppbWorkplanItem.performance)
    )
    query = _apply_filters(query, state_hq, component_department, category, period, q)
    items = query.order_by(AwppbWorkplanItem.id.asc()).all()

    pdf_bytes = build_workplan_pdf(
        items, _filter_summary(state_hq, component_department, category, period, q)
    )
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": 'attachment; filename="awpb-budget-construction.pdf"',
            "X-Content-Type-Options": "nosniff",
        },
    )


@router.post(
    "/items",
    response_model=AwppbWorkplanResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_workplan_item(
    payload: AwppbWorkplanCreate,
    db: Session = Depends(get_db),
):
    explicit_code = payload.activity_code.strip() if payload.activity_code else None
    if explicit_code:
        exists = (
            db.query(AwppbWorkplanItem)
            .filter(AwppbWorkplanItem.activity_code == explicit_code)
            .first()
        )
        if exists:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Activity code '{explicit_code}' already exists.",
            )
        activity_code = explicit_code
    else:
        activity_code = _generate_activity_code(payload.period)

    total_cost = _quantize_money(
        Decimal(payload.unit_cost) * Decimal(payload.quantity)
    )

    for attempt in range(3):
        item = AwppbWorkplanItem(
            activity_code=activity_code,
            component_department=payload.component_department.strip(),
            category=payload.category,
            state_hq=payload.state_hq.strip(),
            currency=payload.currency,
            description=payload.description.strip(),
            unit_cost=_quantize_money(Decimal(payload.unit_cost)),
            quantity=_quantize_money(Decimal(payload.quantity)),
            total_cost=total_cost,
            period=payload.period.strip(),
            responsible_officer=payload.responsible_officer.strip(),
            remarks=payload.remarks.strip() if payload.remarks else None,
        )
        db.add(item)
        try:
            db.commit()
            db.refresh(item)
            return item
        except IntegrityError:
            db.rollback()
            if explicit_code or attempt == 2:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Activity code '{activity_code}' already exists.",
                )
            activity_code = _generate_activity_code(payload.period)


@router.patch("/items/{item_id}", response_model=AwppbWorkplanResponse)
def update_workplan_item(
    item_id: int,
    payload: AwppbWorkplanUpdate,
    db: Session = Depends(get_db),
):
    item = (
        db.query(AwppbWorkplanItem)
        .options(joinedload(AwppbWorkplanItem.performance))
        .filter(AwppbWorkplanItem.id == item_id)
        .first()
    )
    if not item:
        raise HTTPException(status_code=404, detail="Workplan item not found.")

    data = payload.model_dump(exclude_unset=True)
    if "activity_code" in data and data["activity_code"]:
        cleaned_code = data["activity_code"].strip()
        conflict = (
            db.query(AwppbWorkplanItem)
            .filter(
                AwppbWorkplanItem.activity_code == cleaned_code,
                AwppbWorkplanItem.id != item_id,
            )
            .first()
        )
        if conflict:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Activity code '{cleaned_code}' already exists.",
            )
        data["activity_code"] = cleaned_code

    for field, value in data.items():
        if isinstance(value, str):
            value = value.strip()
        setattr(item, field, value)

    item.unit_cost = _quantize_money(Decimal(item.unit_cost))
    item.quantity = _quantize_money(Decimal(item.quantity))
    item.total_cost = _quantize_money(item.unit_cost * item.quantity)

    if item.performance:
        _recalculate_performance(item.performance, item.total_cost)

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Activity code '{item.activity_code}' already exists.",
        )
    db.refresh(item)
    return item


@router.delete("/items/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_workplan_item(item_id: int, db: Session = Depends(get_db), _: dict = Depends(require_superadmin)):
    item = (
        db.query(AwppbWorkplanItem)
        .filter(AwppbWorkplanItem.id == item_id)
        .first()
    )
    if not item:
        raise HTTPException(status_code=404, detail="Workplan item not found.")
    db.delete(item)
    db.commit()
    return None


@router.get("/performance", response_model=list[AwppbPerformanceRow])
def list_performance_rows(
    state_hq: str | None = Query(default=None),
    component_department: str | None = Query(default=None),
    category: str | None = Query(default=None),
    period: str | None = Query(default=None),
    q: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    query = db.query(AwppbWorkplanItem).options(
        joinedload(AwppbWorkplanItem.performance)
    )
    query = _apply_filters(query, state_hq, component_department, category, period, q)
    items = query.order_by(AwppbWorkplanItem.id.asc()).all()

    rows: list[AwppbPerformanceRow] = []
    for item in items:
        perf = item.performance
        disbursed = (
            _quantize_money(Decimal(perf.amount_disbursed))
            if perf
            else Decimal("0.00")
        )
        pct = _compute_pct(disbursed, Decimal(item.total_cost))
        rows.append(
            AwppbPerformanceRow(
                workplan_item_id=item.id,
                activity_code=item.activity_code,
                component_department=item.component_department,
                category=item.category,
                state_hq=item.state_hq,
                currency=item.currency,
                description=item.description,
                period=item.period,
                responsible_officer=item.responsible_officer,
                total_cost=_quantize_money(Decimal(item.total_cost)),
                amount_disbursed=disbursed,
                pct_achieved=pct,
                rag_status=perf.rag_status if perf else _compute_rag_status(pct),
                observations=perf.observations if perf else None,
                corrective_action=perf.corrective_action if perf else None,
                updated_at=perf.updated_at if perf else None,
            )
        )
    return rows


@router.get("/performance/export-pdf", dependencies=[Depends(require_export_user)])
def export_performance_pdf(
    state_hq: str | None = Query(default=None),
    component_department: str | None = Query(default=None),
    category: str | None = Query(default=None),
    period: str | None = Query(default=None),
    q: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    query = db.query(AwppbWorkplanItem).options(
        joinedload(AwppbWorkplanItem.performance)
    )
    query = _apply_filters(query, state_hq, component_department, category, period, q)
    items = query.order_by(AwppbWorkplanItem.id.asc()).all()

    pdf_bytes = build_performance_pdf(
        items, _filter_summary(state_hq, component_department, category, period, q)
    )
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": 'attachment; filename="awpb-budget-performance.pdf"',
            "X-Content-Type-Options": "nosniff",
        },
    )


@router.put(
    "/performance/{workplan_item_id}",
    response_model=AwppbPerformanceResponse,
)
def upsert_performance_entry(
    workplan_item_id: int,
    payload: AwppbPerformanceUpsert,
    db: Session = Depends(get_db),
):
    item = (
        db.query(AwppbWorkplanItem)
        .filter(AwppbWorkplanItem.id == workplan_item_id)
        .first()
    )
    if not item:
        raise HTTPException(status_code=404, detail="Workplan item not found.")

    entry = (
        db.query(AwppbPerformanceEntry)
        .filter(AwppbPerformanceEntry.workplan_item_id == workplan_item_id)
        .first()
    )
    if not entry:
        entry = AwppbPerformanceEntry(workplan_item_id=workplan_item_id)
        db.add(entry)

    entry.amount_disbursed = _quantize_money(Decimal(payload.amount_disbursed))
    entry.observations = (
        payload.observations.strip() if payload.observations else None
    )
    entry.corrective_action = (
        payload.corrective_action.strip() if payload.corrective_action else None
    )
    _recalculate_performance(entry, Decimal(item.total_cost))

    db.commit()
    db.refresh(entry)
    return entry


@router.get("/analysis", response_model=AwppbAnalysisResponse)
def get_analysis(
    state_hq: str | None = Query(default=None),
    component_department: str | None = Query(default=None),
    category: str | None = Query(default=None),
    period: str | None = Query(default=None),
    q: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    query = db.query(AwppbWorkplanItem).options(
        joinedload(AwppbWorkplanItem.performance)
    )
    query = _apply_filters(query, state_hq, component_department, category, period, q)
    items = query.all()

    def build_buckets(key_fn) -> list[AwppbAnalysisBucket]:
        grouped: dict[str, dict[str, Decimal | int]] = defaultdict(
            lambda: {"budget": Decimal("0.00"), "disbursed": Decimal("0.00"), "count": 0}
        )
        for item in items:
            key = key_fn(item) or "Unspecified"
            budget = Decimal(str(item.total_cost or 0))
            disbursed = (
                Decimal(str(item.performance.amount_disbursed or 0))
                if item.performance
                else Decimal("0.00")
            )
            grouped[key]["budget"] = Decimal(grouped[key]["budget"]) + budget
            grouped[key]["disbursed"] = Decimal(grouped[key]["disbursed"]) + disbursed
            grouped[key]["count"] = int(grouped[key]["count"]) + 1

        buckets: list[AwppbAnalysisBucket] = []
        for label, agg in sorted(grouped.items(), key=lambda kv: kv[0].lower()):
            budget = _quantize_money(Decimal(agg["budget"]))
            disbursed = _quantize_money(Decimal(agg["disbursed"]))
            pct = _compute_pct(disbursed, budget)
            buckets.append(
                AwppbAnalysisBucket(
                    label=label,
                    total_budget=budget,
                    total_disbursed=disbursed,
                    pct_achieved=pct,
                    rag_status=_compute_rag_status(pct),
                    item_count=int(agg["count"]),
                )
            )
        return buckets

    total_budget = _quantize_money(
        sum(
            (Decimal(str(i.total_cost or 0)) for i in items),
            Decimal("0.00"),
        )
    )
    total_disbursed = _quantize_money(
        sum(
            (
                Decimal(str(i.performance.amount_disbursed or 0))
                if i.performance
                else Decimal("0.00")
            )
            for i in items
        ))

    return AwppbAnalysisResponse(
        summary_total_budget=total_budget,
        summary_total_disbursed=total_disbursed,
        summary_pct_achieved=_compute_pct(total_disbursed, total_budget),
        by_department=build_buckets(lambda i: i.component_department),
        by_category=build_buckets(lambda i: i.category),
        by_state_hq=build_buckets(lambda i: i.state_hq),
    )
