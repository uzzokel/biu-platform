from io import BytesIO

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from fastapi.responses import StreamingResponse
from openpyxl import Workbook, load_workbook
from pydantic import ValidationError
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.auth_routes import require_superadmin
from app.models.department import DepartmentKPI
from app.schemas.department import DepartmentKPICreate, DepartmentKPIResponse

router = APIRouter(prefix="/api/v1/departments", tags=["BIU Departments"])

TEMPLATE_HEADERS = [
    "department_name",
    "area_of_focus",
    "objective",
    "kpi_title",
    "baseline_value",
    "target_value",
    "achieved_value",
    "reporting_period",
    "narrative",
]


def calculate_rate(baseline: float, target: float, achieved: float) -> float:
    denom = target - baseline
    if denom <= 0:
        return round((achieved / target) * 100, 2) if target > 0 else 0.0
    return round(((achieved - baseline) / denom) * 100, 2)


@router.get("/kpis", response_model=list[DepartmentKPIResponse])
def list_department_kpis(db: Session = Depends(get_db)):
    return db.query(DepartmentKPI).order_by(DepartmentKPI.id.desc()).all()


@router.post("/kpis", response_model=DepartmentKPIResponse, status_code=status.HTTP_201_CREATED)
def create_department_kpi(payload: DepartmentKPICreate, db: Session = Depends(get_db)):
    record = DepartmentKPI(
        department_name=payload.department_name,
        area_of_focus=payload.area_of_focus,
        objective=payload.objective,
        kpi_title=payload.kpi_title,
        baseline_value=payload.baseline_value,
        target_value=payload.target_value,
        achieved_value=payload.achieved_value,
        achievement_rate=calculate_rate(
            payload.baseline_value,
            payload.target_value,
            payload.achieved_value,
        ),
        reporting_period=payload.reporting_period,
        narrative=payload.narrative,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


@router.get("/kpis/template")
def download_kpi_template():
    wb = Workbook()
    ws = wb.active
    ws.title = "Department_KPIs"
    ws.append(TEMPLATE_HEADERS)
    ws.append([
        "Policy & Planning",
        "Service Delivery",
        "Improve turnaround time",
        "Policy briefs reviewed on schedule",
        10,
        20,
        18,
        "2026-Q4",
        "Sample row — replace or delete before uploading",
    ])

    buffer = BytesIO()
    wb.save(buffer)
    buffer.seek(0)

    return StreamingResponse(
        buffer,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=department_kpi_template.xlsx"},
    )


@router.post("/kpis/upload", response_model=list[DepartmentKPIResponse], status_code=status.HTTP_201_CREATED)
async def upload_department_kpis(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    if not file.filename or not file.filename.lower().endswith(".xlsx"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please upload a valid .xlsx Excel file.",
        )

    content = await file.read()
    try:
        wb = load_workbook(filename=BytesIO(content), data_only=True)
        ws = wb.active
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unable to parse the uploaded Excel file.",
        )

    rows = list(ws.iter_rows(values_only=True))
    if len(rows) < 2:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Excel file must contain a header row and at least one data row.",
        )

    headers = [str(cell).strip() if cell is not None else "" for cell in rows[0]]
    if headers != TEMPLATE_HEADERS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid template headers. Expected: {', '.join(TEMPLATE_HEADERS)}",
        )

    created_records: list[DepartmentKPI] = []
    validation_errors: list[str] = []

    for row_index, row in enumerate(rows[1:], start=2):
        if all(cell is None or str(cell).strip() == "" for cell in row):
            continue

        row_dict = dict(zip(TEMPLATE_HEADERS, row))
        for key in ("department_name", "area_of_focus", "objective", "kpi_title", "reporting_period"):
            val = row_dict.get(key)
            row_dict[key] = "" if val is None else str(val).strip()

        narrative_val = row_dict.get("narrative")
        row_dict["narrative"] = "" if narrative_val is None else str(narrative_val).strip()

        if row_dict.get("baseline_value") is None or str(row_dict.get("baseline_value")).strip() == "":
            row_dict["baseline_value"] = 0.0

        try:
            validated = DepartmentKPICreate(**row_dict)
        except ValidationError as exc:
            first_err = exc.errors()[0]
            field = first_err["loc"][0] if first_err.get("loc") else "row"
            validation_errors.append(f"Row {row_index} ({field}): {first_err['msg']}")
            continue

        record = DepartmentKPI(
            department_name=validated.department_name,
            area_of_focus=validated.area_of_focus,
            objective=validated.objective,
            kpi_title=validated.kpi_title,
            baseline_value=validated.baseline_value,
            target_value=validated.target_value,
            achieved_value=validated.achieved_value,
            achievement_rate=calculate_rate(
                validated.baseline_value,
                validated.target_value,
                validated.achieved_value,
            ),
            reporting_period=validated.reporting_period,
            narrative=validated.narrative,
        )
        db.add(record)
        created_records.append(record)

    if validation_errors:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={"message": "Validation failed in uploaded Excel file", "row_errors": validation_errors},
        )

    if not created_records:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No non-empty KPI rows found in the Excel file.",
        )

    db.commit()
    for record in created_records:
        db.refresh(record)
    return created_records


@router.delete("/kpis/{kpi_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_department_kpi(kpi_id: int, db: Session = Depends(get_db), _: dict = Depends(require_superadmin)):
    record = db.query(DepartmentKPI).filter(DepartmentKPI.id == kpi_id).first()
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="KPI record not found")
    db.delete(record)
    db.commit()
import re
from collections import defaultdict
from fastapi import Query
from app.schemas.department import (
    DepartmentKpiYoYPoint,
    DepartmentKpiYoYSeries,
    DepartmentSummaryResponse,
)

def _extract_year(reporting_period: str, created_at) -> str:
    match = re.search(r"(20\d{2}|19\d{2})", reporting_period or "")
    if match:
        return match.group(1)
    return str(created_at.year) if created_at else "Unknown"

@router.get("/summary", response_model=DepartmentSummaryResponse)
def get_department_summary(
    department_name: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    all_depts = [
        row[0]
        for row in db.query(DepartmentKPI.department_name)
        .distinct()
        .order_by(DepartmentKPI.department_name.asc())
        .all()
        if row[0]
    ]

    query = db.query(DepartmentKPI)
    label = "All Departments"
    if department_name and department_name.strip().lower() not in ("all", "all departments"):
        cleaned = department_name.strip()
        query = query.filter(DepartmentKPI.department_name.ilike(cleaned))
        label = cleaned

    records = query.order_by(DepartmentKPI.created_at.asc(), DepartmentKPI.id.asc()).all()
    if not records:
        return DepartmentSummaryResponse(
            department_name=label,
            total_records=0,
            total_kpis=0,
            avg_achievement_rate=0.0,
            on_target_count=0,
            latest_period=None,
            available_departments=all_depts,
            kpi_series=[],
        )

    grouped: dict[str, list[DepartmentKPI]] = defaultdict(list)
    for rec in records:
        grouped[rec.kpi_title.strip()].append(rec)

    series_list: list[DepartmentKpiYoYSeries] = []
    for kpi_title, kpi_records in grouped.items():
        by_year: dict[str, DepartmentKPI] = {}
        for rec in kpi_records:
            yr = _extract_year(rec.reporting_period, rec.created_at)
            by_year[yr] = rec

        sorted_years = sorted(by_year.keys())
        points = [
            DepartmentKpiYoYPoint(
                year=yr,
                reporting_period=by_year[yr].reporting_period,
                baseline_value=by_year[yr].baseline_value,
                target_value=by_year[yr].target_value,
                achieved_value=by_year[yr].achieved_value,
                achievement_rate=by_year[yr].achievement_rate,
                target_rate=100.0,
            )
            for yr in sorted_years
        ]

        latest = points[-1]
        yoy_delta = (
            round(latest.achievement_rate - points[-2].achievement_rate, 2)
            if len(points) >= 2
            else None
        )
        sample = by_year[latest.year]

        series_list.append(
            DepartmentKpiYoYSeries(
                kpi_title=kpi_title,
                area_of_focus=sample.area_of_focus,
                objective=sample.objective,
                latest_year=latest.year,
                latest_period=latest.reporting_period,
                latest_rate=latest.achievement_rate,
                yoy_delta_pct=yoy_delta,
                points=points,
            )
        )

    avg_rate = round(sum(s.latest_rate for s in series_list) / len(series_list), 2)
    on_target = sum(1 for s in series_list if s.latest_rate >= 100.0)
    latest_period = max(records, key=lambda r: (r.created_at or 0, r.id)).reporting_period

    return DepartmentSummaryResponse(
        department_name=label,
        total_records=len(records),
        total_kpis=len(series_list),
        avg_achievement_rate=avg_rate,
        on_target_count=on_target,
        latest_period=latest_period,
        available_departments=all_depts,
        kpi_series=series_list,
    )
