import os
import re
from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.auth_routes import require_superadmin
from app.models.odk_analyzed_file import OdkAnalyzedFile
from app.schemas.odk_analyzed_file import OdkAnalyzedFileResponse

router = APIRouter(
    prefix="/api/v1/odk-analytics/analyzed-files",
    tags=["BIU ODK Analyzed Files"],
)

ALLOWED_EXTENSIONS = {".xlsx", ".csv"}
MAX_FILE_BYTES = int(os.getenv("ODK_ANALYZED_MAX_BYTES", str(25 * 1024 * 1024)))  # 25 MB
STORAGE_DIR = Path(os.getenv("ODK_ANALYZED_STORAGE_DIR", "uploads/odk_analyzed")).resolve()


def _safe_storage_path(stored_filename: str) -> Path:
    STORAGE_DIR.mkdir(parents=True, exist_ok=True)
    candidate = (STORAGE_DIR / stored_filename).resolve()
    if STORAGE_DIR not in candidate.parents:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid file path.")
    return candidate


def _sanitize_download_name(filename: str) -> str:
    cleaned = re.sub(r"[^A-Za-z0-9._-]", "_", Path(filename).name)
    return cleaned or "analyzed_data.xlsx"


@router.get("/", response_model=list[OdkAnalyzedFileResponse])
def list_analyzed_files(
    reporting_period: str | None = Query(default=None),
    search: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    query = db.query(OdkAnalyzedFile)
    if reporting_period and reporting_period.strip():
        query = query.filter(OdkAnalyzedFile.reporting_period == reporting_period.strip())
    if search and search.strip():
        pattern = f"%{search.strip()}%"
        query = query.filter(
            OdkAnalyzedFile.original_filename.ilike(pattern)
            | OdkAnalyzedFile.notes.ilike(pattern)
            | OdkAnalyzedFile.uploaded_by.ilike(pattern)
        )
    return query.order_by(OdkAnalyzedFile.id.desc()).all()


@router.post("/upload", response_model=OdkAnalyzedFileResponse, status_code=status.HTTP_201_CREATED)
async def upload_analyzed_file(
    file: UploadFile = File(...),
    reporting_period: str = Form(default=""),
    notes: str = Form(default=""),
    uploaded_by: str = Form(default=""),
    db: Session = Depends(get_db),
):
    original_name = Path(file.filename or "").name
    ext = Path(original_name).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only .xlsx and .csv files are supported.",
        )

    STORAGE_DIR.mkdir(parents=True, exist_ok=True)
    stored_filename = f"{uuid4().hex}{ext}"
    dest_path = _safe_storage_path(stored_filename)

    total_bytes = 0
    try:
        with dest_path.open("wb") as out:
            while chunk := await file.read(1024 * 1024):
                total_bytes += len(chunk)
                if total_bytes > MAX_FILE_BYTES:
                    raise HTTPException(
                        status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                        detail=f"File exceeds max size of {MAX_FILE_BYTES // (1024 * 1024)} MB.",
                    )
                out.write(chunk)
    except HTTPException:
        dest_path.unlink(missing_ok=True)
        raise
    finally:
        await file.close()

    record = OdkAnalyzedFile(
        original_filename=original_name,
        stored_filename=stored_filename,
        content_type=file.content_type
        or (
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            if ext == ".xlsx"
            else "text/csv"
        ),
        file_size=total_bytes,
        reporting_period=reporting_period.strip(),
        notes=notes.strip(),
        uploaded_by=uploaded_by.strip(),
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


@router.get("/{file_id}/download")
def download_analyzed_file(file_id: int, db: Session = Depends(get_db)):
    record = db.query(OdkAnalyzedFile).filter(OdkAnalyzedFile.id == file_id).first()
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File not found.")

    file_path = _safe_storage_path(record.stored_filename)
    if not file_path.exists():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Stored file is missing on disk.",
        )

    return FileResponse(
        path=str(file_path),
        media_type=record.content_type or "application/octet-stream",
        filename=_sanitize_download_name(record.original_filename),
    )


@router.delete("/{file_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_analyzed_file(file_id: int, db: Session = Depends(get_db), _: dict = Depends(require_superadmin)):
    record = db.query(OdkAnalyzedFile).filter(OdkAnalyzedFile.id == file_id).first()
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File not found.")

    file_path = _safe_storage_path(record.stored_filename)
    db.delete(record)
    db.commit()
    file_path.unlink(missing_ok=True)
