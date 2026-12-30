from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import desc, or_
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.auth_routes import require_superadmin
from app.models.risk_analysis import RiskEntry
from app.schemas.risk_analysis import (
    RiskEntryCreate,
    RiskEntryOut,
    RiskEntryUpdate,
    compute_rag_severity,
)

router = APIRouter(prefix="/api/v1/risk-analysis", tags=["Risk Analysis"])


def _apply_computed_scores(entry: RiskEntry) -> None:
    entry.risk_score = entry.probability * entry.impact
    entry.severity = compute_rag_severity(entry.risk_score)

    if entry.residual_probability is not None and entry.residual_impact is not None:
        entry.residual_score = entry.residual_probability * entry.residual_impact
        entry.residual_severity = compute_rag_severity(entry.residual_score)
    else:
        entry.residual_score = None
        entry.residual_severity = None


@router.get("", response_model=list[RiskEntryOut])
def list_risk_entries(
    search: str | None = Query(default=None),
    severity: str | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    mitigation_strategy: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    query = db.query(RiskEntry)

    if severity:
        query = query.filter(RiskEntry.severity == severity)
    if status_filter:
        query = query.filter(RiskEntry.status == status_filter)
    if mitigation_strategy:
        query = query.filter(RiskEntry.mitigation_strategy == mitigation_strategy)
    if search and search.strip():
        pattern = f"%{search.strip()}%"
        query = query.filter(
            or_(
                RiskEntry.risk_code.ilike(pattern),
                RiskEntry.risk_title.ilike(pattern),
                RiskEntry.risk_description.ilike(pattern),
                RiskEntry.risk_owner.ilike(pattern),
                RiskEntry.third_party_owner.ilike(pattern),
                RiskEntry.state.ilike(pattern),
                RiskEntry.lga.ilike(pattern),
                RiskEntry.cluster.ilike(pattern),
                RiskEntry.key_result_areas.ilike(pattern),
            )
        )

    return query.order_by(desc(RiskEntry.risk_score), desc(RiskEntry.id)).all()


@router.post("", response_model=RiskEntryOut, status_code=status.HTTP_201_CREATED)
def create_risk_entry(payload: RiskEntryCreate, db: Session = Depends(get_db)):
    exists = (
        db.query(RiskEntry.id)
        .filter(RiskEntry.risk_code == payload.risk_code)
        .first()
    )
    if exists:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Risk code '{payload.risk_code}' already exists.",
        )

    entry = RiskEntry(**payload.model_dump())
    _apply_computed_scores(entry)
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry


@router.put("/{risk_id}", response_model=RiskEntryOut)
def update_risk_entry(
    risk_id: int,
    payload: RiskEntryUpdate,
    db: Session = Depends(get_db),
):
    entry = db.query(RiskEntry).filter(RiskEntry.id == risk_id).first()
    if not entry:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Risk entry not found.")

    updates = payload.model_dump(exclude_unset=True)
    if "risk_code" in updates and updates["risk_code"] != entry.risk_code:
        duplicate = (
            db.query(RiskEntry.id)
            .filter(RiskEntry.risk_code == updates["risk_code"], RiskEntry.id != risk_id)
            .first()
        )
        if duplicate:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Risk code '{updates['risk_code']}' already exists.",
            )

    for key, value in updates.items():
        setattr(entry, key, value)

    _apply_computed_scores(entry)
    db.commit()
    db.refresh(entry)
    return entry


@router.delete("/{risk_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_risk_entry(risk_id: int, db: Session = Depends(get_db), _: dict = Depends(require_superadmin)):
    entry = db.query(RiskEntry).filter(RiskEntry.id == risk_id).first()
    if not entry:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Risk entry not found.")

    db.delete(entry)
    db.commit()