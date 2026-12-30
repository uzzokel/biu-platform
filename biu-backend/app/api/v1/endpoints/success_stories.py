from pathlib import Path
from uuid import uuid4
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from sqlalchemy import desc, or_
from sqlalchemy.orm import Session, selectinload

from app.db.session import get_db
from app.auth_routes import require_superadmin
from app.models.success_story import SuccessStory, SuccessStoryPhoto
from app.schemas.success_story import (
    SuccessStoryCreate,
    SuccessStoryOut,
    SuccessStoryPhotoOut,
    SuccessStoryUpdate,
)

router = APIRouter(prefix="/api/v1/success-stories", tags=["Success Stories"])

UPLOAD_ROOT = Path("uploads/success_stories")
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".gif"}
MAX_FILE_BYTES = 8 * 1024 * 1024  # 8 MB


def _save_upload_file(story_id: int, file: UploadFile) -> str:
    ext = Path(file.filename or "").suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported image type '{ext}'. Allowed: jpg, jpeg, png, webp, gif.",
        )

    content = file.file.read()
    if not content:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded image file is empty.",
        )
    if len(content) > MAX_FILE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Image exceeds the 8 MB upload limit.",
        )

    target_dir = UPLOAD_ROOT / str(story_id)
    target_dir.mkdir(parents=True, exist_ok=True)
    filename = f"{uuid4().hex}{ext}"
    disk_path = target_dir / filename
    disk_path.write_bytes(content)
    return f"/uploads/success_stories/{story_id}/{filename}"


def _delete_disk_file(file_path: str) -> None:
    rel = file_path.lstrip("/")
    path = Path(rel)
    if path.exists() and path.is_file():
        path.unlink(missing_ok=True)


@router.get("", response_model=list[SuccessStoryOut])
def list_success_stories(
    search: str | None = Query(default=None),
    replicability: str | None = Query(default=None),
    verification_status: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    query = db.query(SuccessStory).options(selectinload(SuccessStory.photos))

    if replicability:
        query = query.filter(SuccessStory.replicability == replicability)
    if verification_status:
        query = query.filter(SuccessStory.verification_status == verification_status)
    if search and search.strip():
        pattern = f"%{search.strip()}%"
        query = query.filter(
            or_(
                SuccessStory.reference_code.ilike(pattern),
                SuccessStory.story_title.ilike(pattern),
                SuccessStory.reporting_officer_id.ilike(pattern),
                SuccessStory.state.ilike(pattern),
                SuccessStory.lga.ilike(pattern),
                SuccessStory.cluster.ilike(pattern),
                SuccessStory.business_name.ilike(pattern),
                SuccessStory.unexpected_positive_outcome.ilike(pattern),
                SuccessStory.key_result_areas.ilike(pattern),
            )
        )

    return query.order_by(desc(SuccessStory.created_at), desc(SuccessStory.id)).all()


@router.post("", response_model=SuccessStoryOut, status_code=status.HTTP_201_CREATED)
def create_success_story(payload: SuccessStoryCreate, db: Session = Depends(get_db)):
    exists = (
        db.query(SuccessStory.id)
        .filter(SuccessStory.reference_code == payload.reference_code)
        .first()
    )
    if exists:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Reference code '{payload.reference_code}' already exists.",
        )

    story = SuccessStory(**payload.model_dump())
    db.add(story)
    db.commit()
    db.refresh(story)
    return story


@router.put("/{story_id}", response_model=SuccessStoryOut)
def update_success_story(
    story_id: int,
    payload: SuccessStoryUpdate,
    db: Session = Depends(get_db),
):
    story = (
        db.query(SuccessStory)
        .options(selectinload(SuccessStory.photos))
        .filter(SuccessStory.id == story_id)
        .first()
    )
    if not story:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Story not found.")

    updates = payload.model_dump(exclude_unset=True)
    if "reference_code" in updates and updates["reference_code"] != story.reference_code:
        duplicate = (
            db.query(SuccessStory.id)
            .filter(
                SuccessStory.reference_code == updates["reference_code"],
                SuccessStory.id != story_id,
            )
            .first()
        )
        if duplicate:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Reference code '{updates['reference_code']}' already exists.",
            )

    for key, value in updates.items():
        setattr(story, key, value)

    db.commit()
    db.refresh(story)
    return story


@router.delete("/{story_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_success_story(story_id: int, db: Session = Depends(get_db), _: dict = Depends(require_superadmin)):
    story = (
        db.query(SuccessStory)
        .options(selectinload(SuccessStory.photos))
        .filter(SuccessStory.id == story_id)
        .first()
    )
    if not story:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Story not found.")

    photo_paths = [photo.file_path for photo in story.photos]
    db.delete(story)
    db.commit()

    for file_path in photo_paths:
        _delete_disk_file(file_path)


@router.post(
    "/{story_id}/photos",
    response_model=list[SuccessStoryPhotoOut],
    status_code=status.HTTP_201_CREATED,
)
def upload_success_story_photos(
    story_id: int,
    files: list[UploadFile] = File(...),
    caption: str = Form(default=""),
    db: Session = Depends(get_db),
):
    story = db.query(SuccessStory).filter(SuccessStory.id == story_id).first()
    if not story:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Story not found.")

    created: list[SuccessStoryPhoto] = []
    for file in files:
        file_path = _save_upload_file(story_id, file)
        photo = SuccessStoryPhoto(
            story_id=story_id,
            file_path=file_path,
            caption=caption.strip(),
        )
        db.add(photo)
        created.append(photo)

    db.commit()
    for photo in created:
        db.refresh(photo)
    return created


@router.delete("/{story_id}/photos/{photo_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_success_story_photo(
    story_id: int,
    photo_id: int,
    db: Session = Depends(get_db), _: dict = Depends(require_superadmin),
):
    photo = (
        db.query(SuccessStoryPhoto)
        .filter(
            SuccessStoryPhoto.id == photo_id,
            SuccessStoryPhoto.story_id == story_id,
        )
        .first()
    )
    if not photo:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Photo not found.")

    file_path = photo.file_path
    db.delete(photo)
    db.commit()
    _delete_disk_file(file_path)