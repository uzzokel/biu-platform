from pathlib import Path
from typing import List, Optional
from uuid import uuid4

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.db.session import get_db  # adjust if your dependency has a different name
from app.auth_routes import require_superadmin
from app.models.odk_analytics import (
    ExternalReport,
    OdkSurvey,
    PolicyReport,
    ReportResponse,
)
from app.schemas.odk_analytics import (
    ExternalReportOut,
    OdkSurveyCreate,
    OdkSurveyOut,
    OdkSurveyUpdate,
    PolicyReportOut,
    PolicyReportUpsert,
    ReportResponseCreate,
    ReportResponseOut,
)

router = APIRouter(prefix="/api/v1/odk", tags=["odk-analytics"])

ODK_UPLOADS_DIR = Path("uploads/odk_reports")
ODK_UPLOADS_DIR.mkdir(parents=True, exist_ok=True)


@router.get("/surveys", response_model=List[OdkSurveyOut])
def list_surveys(db: Session = Depends(get_db)):
    return db.query(OdkSurvey).order_by(OdkSurvey.updated_at.desc()).all()


@router.post("/surveys", response_model=OdkSurveyOut, status_code=201)
def create_survey(payload: OdkSurveyCreate, db: Session = Depends(get_db)):
    survey = OdkSurvey(
        id=payload.id or str(uuid4()),
        **payload.model_dump(exclude={"id"}),
    )
    db.add(survey)
    db.commit()
    db.refresh(survey)
    return survey


@router.patch("/surveys/{survey_id}", response_model=OdkSurveyOut)
def update_survey(
    survey_id: str, payload: OdkSurveyUpdate, db: Session = Depends(get_db)
):
    survey = db.query(OdkSurvey).filter(OdkSurvey.id == survey_id).first()
    if not survey:
        raise HTTPException(status_code=404, detail="Survey not found")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(survey, field, value)
    db.commit()
    db.refresh(survey)
    return survey


@router.delete("/surveys/{survey_id}", status_code=204)
def delete_survey(survey_id: str, db: Session = Depends(get_db), _: dict = Depends(require_superadmin)):
    survey = db.query(OdkSurvey).filter(OdkSurvey.id == survey_id).first()
    if not survey:
        raise HTTPException(status_code=404, detail="Survey not found")
    db.delete(survey)
    db.commit()
    return None


@router.get("/policy-reports", response_model=Optional[PolicyReportOut])
def get_policy_report(
    scope: str = "odk",
    survey_id: Optional[str] = None,
    db: Session = Depends(get_db),
):
    q = db.query(PolicyReport).filter(PolicyReport.scope == scope)
    if survey_id:
        q = q.filter(PolicyReport.survey_id == survey_id)
    return q.order_by(PolicyReport.updated_at.desc()).first()


@router.put("/policy-reports", response_model=PolicyReportOut)
def upsert_policy_report(payload: PolicyReportUpsert, db: Session = Depends(get_db)):
    record = None
    if payload.id:
        record = db.query(PolicyReport).filter(PolicyReport.id == payload.id).first()
    if not record:
        q = db.query(PolicyReport).filter(PolicyReport.scope == payload.scope)
        if payload.survey_id:
            q = q.filter(PolicyReport.survey_id == payload.survey_id)
        record = q.order_by(PolicyReport.updated_at.desc()).first()

    if record:
        for field, value in payload.model_dump(exclude={"id"}, exclude_unset=True).items():
            setattr(record, field, value)
    else:
        record = PolicyReport(
            id=payload.id or str(uuid4()),
            **payload.model_dump(exclude={"id"}),
        )
        db.add(record)

    db.commit()
    db.refresh(record)
    return record


@router.get("/external-reports", response_model=List[ExternalReportOut])
def list_external_reports(
    scope: Optional[str] = None,
    survey_id: Optional[str] = None,
    db: Session = Depends(get_db),
):
    q = db.query(ExternalReport)
    if scope:
        q = q.filter(ExternalReport.scope == scope)
    if survey_id:
        q = q.filter(ExternalReport.survey_id == survey_id)
    return q.order_by(ExternalReport.uploaded_at.desc()).all()


@router.post("/external-reports", response_model=ExternalReportOut, status_code=201)
async def upload_external_report(
    scope: str = Form("odk"),
    title: str = Form(...),
    method: str = Form(...),
    tool_source: str = Form(...),
    summary: Optional[str] = Form(None),
    survey_id: Optional[str] = Form(None),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    report_id = str(uuid4())
    safe_name = Path(file.filename or "report.bin").name
    storage_key = f"odk_reports/{report_id}_{safe_name}"
    dest = Path("uploads") / storage_key
    dest.parent.mkdir(parents=True, exist_ok=True)

    content = await file.read()
    dest.write_bytes(content)

    report = ExternalReport(
        id=report_id,
        scope=scope,
        survey_id=survey_id,
        title=title,
        method=method,
        tool_source=tool_source,
        summary=summary,
        storage_key=storage_key,
        file_name=safe_name,
        file_size_kb=max(1, len(content) // 1024),
    )
    db.add(report)
    db.commit()
    db.refresh(report)
    return report


@router.get("/external-reports/{report_id}/download")
def download_external_report(report_id: str, db: Session = Depends(get_db)):
    report = (
        db.query(ExternalReport).filter(ExternalReport.id == report_id).first()
    )
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")

    file_path = (Path("uploads") / report.storage_key).resolve()
    uploads_root = Path("uploads").resolve()
    if not str(file_path).startswith(str(uploads_root)) or not file_path.exists():
        raise HTTPException(status_code=404, detail="Stored file missing")

    return FileResponse(
        path=str(file_path),
        filename=report.file_name,
        media_type="application/octet-stream",
    )


@router.delete("/external-reports/{report_id}", status_code=204)
def delete_external_report(report_id: str, db: Session = Depends(get_db), _: dict = Depends(require_superadmin)):
    report = (
        db.query(ExternalReport).filter(ExternalReport.id == report_id).first()
    )
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")

    file_path = (Path("uploads") / report.storage_key).resolve()
    uploads_root = Path("uploads").resolve()
    if str(file_path).startswith(str(uploads_root)) and file_path.exists():
        file_path.unlink()

    db.delete(report)
    db.commit()
    return None

@router.post(
    "/external-reports/{report_id}/responses",
    response_model=ReportResponseOut,
    status_code=201,
)
def add_report_response(
    report_id: str, payload: ReportResponseCreate, db: Session = Depends(get_db)
):
    report = (
        db.query(ExternalReport).filter(ExternalReport.id == report_id).first()
    )
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")

    response = ReportResponse(
        id=str(uuid4()),
        report_id=report_id,
        author=payload.author,
        role=payload.role,
        comment=payload.comment,
    )
    db.add(response)
    db.commit()
    db.refresh(response)
    return response