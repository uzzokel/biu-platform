import uuid
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.auth_routes import require_superadmin
from app.models.lessons_learned import LessonLearnedRecord, PolicyReportRecord
from app.schemas.lessons_learned import (
    LessonLearnedCreate,
    LessonLearnedResponse,
    LessonLearnedUpdate,
    PolicyReportCreate,
    PolicyReportResponse,
    PolicyReportUpdate,
)

router = APIRouter(prefix="/api/v1/lessons-learned", tags=["Lessons Learned"])


def _unique_code(prefix: str, candidate: str | None) -> str:
    cleaned = (candidate or "").strip()
    if cleaned:
        return cleaned
    return f"{prefix}-{uuid.uuid4().hex[:8].upper()}"


@router.get("", response_model=list[LessonLearnedResponse])
def list_lessons(
    q: str | None = Query(default=None),
    severity: str | None = Query(default=None),
    state: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    query = db.query(LessonLearnedRecord)
    if severity and severity.strip():
        query = query.filter(LessonLearnedRecord.severity == severity.strip().lower())
    if state and state.strip():
        query = query.filter(LessonLearnedRecord.state.ilike(f"%{state.strip()}%"))
    if q and q.strip():
        pattern = f"%{q.strip()}%"
        query = query.filter(
            or_(
                LessonLearnedRecord.reference_code.ilike(pattern),
                LessonLearnedRecord.reporting_officer_id.ilike(pattern),
                LessonLearnedRecord.state.ilike(pattern),
                LessonLearnedRecord.lga.ilike(pattern),
                LessonLearnedRecord.cluster.ilike(pattern),
                LessonLearnedRecord.business_name.ilike(pattern),
                LessonLearnedRecord.observed_issues.ilike(pattern),
                LessonLearnedRecord.key_result_areas.ilike(pattern),
            )
        )
    return query.order_by(LessonLearnedRecord.id.desc()).all()


@router.post(
    "",
    response_model=LessonLearnedResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_lesson(payload: LessonLearnedCreate, db: Session = Depends(get_db)):
    data = payload.model_dump()
    data["reference_code"] = _unique_code("LL", data.get("reference_code"))
    record = LessonLearnedRecord(**data)
    db.add(record)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Reference code '{record.reference_code}' already exists.",
        )
    db.refresh(record)
    return record


@router.patch("/{lesson_id}", response_model=LessonLearnedResponse)
def update_lesson(
    lesson_id: int,
    payload: LessonLearnedUpdate,
    db: Session = Depends(get_db),
):
    record = (
        db.query(LessonLearnedRecord)
        .filter(LessonLearnedRecord.id == lesson_id)
        .first()
    )
    if not record:
        raise HTTPException(status_code=404, detail="Lesson learned not found.")

    updates = payload.model_dump(exclude_unset=True)
    for key, val in updates.items():
        setattr(record, key, val)

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Duplicate reference code.",
        )
    db.refresh(record)
    return record


@router.delete("/{lesson_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_lesson(lesson_id: int, db: Session = Depends(get_db), _: dict = Depends(require_superadmin)):
    record = (
        db.query(LessonLearnedRecord)
        .filter(LessonLearnedRecord.id == lesson_id)
        .first()
    )
    if not record:
        raise HTTPException(status_code=404, detail="Lesson learned not found.")
    db.delete(record)
    db.commit()
    return None


@router.get("/policy-reports", response_model=list[PolicyReportResponse])
def list_policy_reports(
    lesson_id: int | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
):
    query = db.query(PolicyReportRecord)
    if lesson_id is not None:
        query = query.filter(PolicyReportRecord.lesson_id == lesson_id)
    if status_filter and status_filter.strip():
        query = query.filter(PolicyReportRecord.status == status_filter.strip())
    return query.order_by(PolicyReportRecord.id.desc()).all()


@router.post(
    "/policy-reports",
    response_model=PolicyReportResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_policy_report(
    payload: PolicyReportCreate,
    db: Session = Depends(get_db),
):
    lesson = (
        db.query(LessonLearnedRecord)
        .filter(LessonLearnedRecord.id == payload.lesson_id)
        .first()
    )
    if not lesson:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Linked lesson learned not found.",
        )

    data = payload.model_dump()
    data["report_code"] = _unique_code("POL", data.get("report_code"))
    data["lesson_reference_code"] = lesson.reference_code

    report = PolicyReportRecord(**data)
    db.add(report)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Policy report code '{report.report_code}' already exists.",
        )
    db.refresh(report)
    return report


@router.patch(
    "/policy-reports/{report_id}",
    response_model=PolicyReportResponse,
)
def update_policy_report(
    report_id: int,
    payload: PolicyReportUpdate,
    db: Session = Depends(get_db),
):
    report = (
        db.query(PolicyReportRecord)
        .filter(PolicyReportRecord.id == report_id)
        .first()
    )
    if not report:
        raise HTTPException(status_code=404, detail="Policy report not found.")

    updates = payload.model_dump(exclude_unset=True)
    for key, val in updates.items():
        setattr(report, key, val)

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Duplicate policy report code.",
        )
    db.refresh(report)
    return report


@router.delete(
    "/policy-reports/{report_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_policy_report(report_id: int, db: Session = Depends(get_db), _: dict = Depends(require_superadmin)):
    report = (
        db.query(PolicyReportRecord)
        .filter(PolicyReportRecord.id == report_id)
        .first()
    )
    if not report:
        raise HTTPException(status_code=404, detail="Policy report not found.")
    db.delete(report)
    db.commit()
    return None