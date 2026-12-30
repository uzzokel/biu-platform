from pathlib import Path
from uuid import uuid4
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from sqlalchemy import desc, or_
from sqlalchemy.orm import Session, selectinload

from app.db.session import get_db
from app.auth_routes import require_superadmin
from app.models.field_experience import FieldExperience, FieldExperienceMedia
from app.schemas.field_experience import (
    FieldExperienceCreate,
    FieldExperienceMediaOut,
    FieldExperienceOut,
    FieldExperienceUpdate,
)

router = APIRouter(prefix="/api/v1/field-experiences", tags=["Field Experiences"])

UPLOAD_ROOT = Path("uploads/field_experiences")
IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".gif"}
VIDEO_EXTENSIONS = {".mp4", ".webm", ".mov", ".m4v"}
MAX_IMAGE_BYTES = 8 * 1024 * 1024     # 8 MB
MAX_VIDEO_BYTES = 100 * 1024 * 1024   # 100 MB


def _save_media_file(experience_id: int, file: UploadFile) -> tuple[str, str]:
    ext = Path(file.filename or "").suffix.lower()
    if ext in IMAGE_EXTENSIONS:
        media_type = "image"
        max_bytes = MAX_IMAGE_BYTES
    elif ext in VIDEO_EXTENSIONS:
        media_type = "video"
        max_bytes = MAX_VIDEO_BYTES
    else:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Unsupported media type '{ext}'. "
                "Images: jpg, jpeg, png, webp, gif. Videos: mp4, webm, mov, m4v."
            ),
        )

    content = file.file.read()
    if not content:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded media file is empty.",
        )
    if len(content) > max_bytes:
        limit_mb = max_bytes // (1024 * 1024)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"{media_type.capitalize()} exceeds the {limit_mb} MB upload limit.",
        )

    target_dir = UPLOAD_ROOT / str(experience_id)
    target_dir.mkdir(parents=True, exist_ok=True)
    filename = f"{uuid4().hex}{ext}"
    (target_dir / filename).write_bytes(content)
    return media_type, f"/uploads/field_experiences/{experience_id}/{filename}"


def _delete_disk_file(file_path: str) -> None:
    rel = file_path.lstrip("/")
    path = Path(rel)
    if path.exists() and path.is_file():
        path.unlink(missing_ok=True)


@router.get("", response_model=list[FieldExperienceOut])
def list_field_experiences(
    search: str | None = Query(default=None),
    adoption_level: str | None = Query(default=None),
    verification_status: str | None = Query(default=None),
    state: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    query = db.query(FieldExperience).options(selectinload(FieldExperience.media))

    if adoption_level:
        query = query.filter(FieldExperience.adoption_level == adoption_level)
    if verification_status:
        query = query.filter(FieldExperience.verification_status == verification_status)
    if state and state.strip():
        query = query.filter(FieldExperience.state.ilike(f"%{state.strip()}%"))
    if search and search.strip():
        pattern = f"%{search.strip()}%"
        query = query.filter(
            or_(
                FieldExperience.reference_code.ilike(pattern),
                FieldExperience.reporting_officer_id.ilike(pattern),
                FieldExperience.state.ilike(pattern),
                FieldExperience.lga.ilike(pattern),
                FieldExperience.cluster.ilike(pattern),
                FieldExperience.location.ilike(pattern),
                FieldExperience.business_name.ilike(pattern),
                FieldExperience.activity_or_module.ilike(pattern),
                FieldExperience.technology_or_strategy_adopted.ilike(pattern),
                FieldExperience.observation_summary.ilike(pattern),
                FieldExperience.business_impact.ilike(pattern),
            )
        )

    return query.order_by(desc(FieldExperience.visit_date), desc(FieldExperience.id)).all()


@router.post("", response_model=FieldExperienceOut, status_code=status.HTTP_201_CREATED)
def create_field_experience(payload: FieldExperienceCreate, db: Session = Depends(get_db)):
    exists = (
        db.query(FieldExperience.id)
        .filter(FieldExperience.reference_code == payload.reference_code)
        .first()
    )
    if exists:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Reference code '{payload.reference_code}' already exists.",
        )

    record = FieldExperience(**payload.model_dump())
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


@router.put("/{experience_id}", response_model=FieldExperienceOut)
def update_field_experience(
    experience_id: int,
    payload: FieldExperienceUpdate,
    db: Session = Depends(get_db),
):
    record = (
        db.query(FieldExperience)
        .options(selectinload(FieldExperience.media))
        .filter(FieldExperience.id == experience_id)
        .first()
    )
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Field experience not found.")

    updates = payload.model_dump(exclude_unset=True)
    if "reference_code" in updates and updates["reference_code"] != record.reference_code:
        duplicate = (
            db.query(FieldExperience.id)
            .filter(
                FieldExperience.reference_code == updates["reference_code"],
                FieldExperience.id != experience_id,
            )
            .first()
        )
        if duplicate:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Reference code '{updates['reference_code']}' already exists.",
            )

    for key, value in updates.items():
        setattr(record, key, value)

    db.commit()
    db.refresh(record)
    return record


@router.delete("/{experience_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_field_experience(experience_id: int, db: Session = Depends(get_db), _: dict = Depends(require_superadmin)):
    record = (
        db.query(FieldExperience)
        .options(selectinload(FieldExperience.media))
        .filter(FieldExperience.id == experience_id)
        .first()
    )
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Field experience not found.")

    paths = [item.file_path for item in record.media]
    db.delete(record)
    db.commit()

    for file_path in paths:
        _delete_disk_file(file_path)


@router.post(
    "/{experience_id}/media",
    response_model=list[FieldExperienceMediaOut],
    status_code=status.HTTP_201_CREATED,
)
def upload_field_experience_media(
    experience_id: int,
    files: list[UploadFile] = File(...),
    caption: str = Form(default=""),
    db: Session = Depends(get_db),
):
    record = db.query(FieldExperience).filter(FieldExperience.id == experience_id).first()
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Field experience not found.")

    created: list[FieldExperienceMedia] = []
    for file in files:
        media_type, file_path = _save_media_file(experience_id, file)
        item = FieldExperienceMedia(
            experience_id=experience_id,
            media_type=media_type,
            file_path=file_path,
            caption=caption.strip(),
        )
        db.add(item)
        created.append(item)

    db.commit()
    for item in created:
        db.refresh(item)
    return created


@router.delete("/{experience_id}/media/{media_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_field_experience_media(
    experience_id: int,
    media_id: int,
    db: Session = Depends(get_db), _: dict = Depends(require_superadmin),
):
    item = (
        db.query(FieldExperienceMedia)
        .filter(
            FieldExperienceMedia.id == media_id,
            FieldExperienceMedia.experience_id == experience_id,
        )
        .first()
    )
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Media item not found.")

    file_path = item.file_path
    db.delete(item)
    db.commit()
    _delete_disk_file(file_path)