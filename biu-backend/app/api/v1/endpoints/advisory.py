import json
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session, selectinload

from app.db.session import get_db
from app.auth_routes import require_superadmin
from app.models.advisory import (
    AdvisoryRequest,
    CommunityMessage,
    CommunityPost,
    CommunityPostReaction,
    CommunityReply,
    CommunityThread,
)
from app.schemas.advisory import (
    AdvisoryHumanReviewUpdate,
    AdvisoryRequestCreate,
    AdvisoryRequestOut,
    CommunityMessageCreate,
    CommunityMessageOut,
    CommunityPostCreate,
    CommunityPostOut,
    CommunityReactionRequest,
    CommunityReplyCreate,
    CommunityReplyOut,
    CommunityThreadCreate,
    CommunityThreadOut,
)
from app.services.advisory_service import (
    dispatch_advisory_notification,
    mark_ai_answered,
)

router = APIRouter(prefix="/api/v1/advisory", tags=["Advisory Services & Community"])

UPLOAD_DIR = Path(__file__).resolve().parents[4] / "uploads" / "community_posts"
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".gif"}
MAX_UPLOAD_BYTES = 5 * 1024 * 1024  # 5 MB


def _serialize_post(post: CommunityPost) -> CommunityPostOut:
    try:
        parsed_media = json.loads(post.media_urls or "[]")
        media_list = parsed_media if isinstance(parsed_media, list) else []
    except json.JSONDecodeError:
        media_list = []

    return CommunityPostOut(
        id=post.id,
        author_officer_id=post.author_officer_id,
        author_state=post.author_state,
        author_location=post.author_location,
        post_type=post.post_type,  # type: ignore[arg-type]
        body=post.body,
        product_title=post.product_title,
        product_price_note=post.product_price_note,
        tags=post.tags,
        media_urls=media_list,
        repost_of_id=post.repost_of_id,
        likes_count=post.likes_count,
        reposts_count=post.reposts_count,
        replies_count=post.replies_count,
        is_pinned=post.is_pinned,
        created_at=post.created_at,
        replies=[CommunityReplyOut.model_validate(r) for r in post.replies],
    )


# --- Frame One: Tiered Advisory Desk ---

@router.get("/requests", response_model=list[AdvisoryRequestOut])
def list_advisory_requests(
    status_filter: str | None = Query(default=None, alias="status"),
    category: str | None = None,
    state: str | None = None,
    officer_id: str | None = None,
    db: Session = Depends(get_db),
):
    query = db.query(AdvisoryRequest)
    if status_filter:
        query = query.filter(AdvisoryRequest.status == status_filter)
    if category:
        query = query.filter(AdvisoryRequest.category == category)
    if state:
        query = query.filter(AdvisoryRequest.state.ilike(f"%{state}%"))
    if officer_id:
        query = query.filter(AdvisoryRequest.officer_id == officer_id)
    return query.order_by(AdvisoryRequest.id.desc()).all()


@router.post("/requests", response_model=AdvisoryRequestOut, status_code=status.HTTP_201_CREATED)
def create_advisory_request(payload: AdvisoryRequestCreate, db: Session = Depends(get_db)):
    existing = (
        db.query(AdvisoryRequest)
        .filter(AdvisoryRequest.reference_code == payload.reference_code)
        .first()
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Reference code '{payload.reference_code}' already exists.",
        )

    record = AdvisoryRequest(
        reference_code=payload.reference_code,
        officer_id=payload.officer_id,
        state=payload.state,
        lga=payload.lga,
        location=payload.location,
        client_or_agency=payload.client_or_agency,
        contact_email=payload.contact_email,
        contact_phone=payload.contact_phone,
        delivery_channel=payload.delivery_channel,
        category=payload.category,
        question=payload.question,
        deliverable_summary=payload.deliverable_summary,
    )
    mark_ai_answered(record)
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


@router.patch("/requests/{request_id}/human-review", response_model=AdvisoryRequestOut)
def submit_human_review(
    request_id: int,
    payload: AdvisoryHumanReviewUpdate,
    db: Session = Depends(get_db),
):
    record = db.query(AdvisoryRequest).filter(AdvisoryRequest.id == request_id).first()
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Advisory request not found.")

    record.human_reviewer_id = payload.human_reviewer_id
    record.human_response = payload.human_response
    if payload.deliverable_summary is not None:
        record.deliverable_summary = payload.deliverable_summary
    record.status = payload.status
    record.human_reviewed_at = datetime.now(timezone.utc)

    if payload.resend_delivery or record.delivery_channel in ("email", "both"):
        record.delivery_status = dispatch_advisory_notification(record, stage="tier2_human")

    db.commit()
    db.refresh(record)
    return record


@router.post("/requests/{request_id}/promote-to-forum", response_model=CommunityPostOut)
def promote_request_to_forum(request_id: int, db: Session = Depends(get_db)):
    record = db.query(AdvisoryRequest).filter(AdvisoryRequest.id == request_id).first()
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Advisory request not found.")

    answer_text = record.human_response.strip() or record.ai_response.strip()
    body = (
        f"Q ({record.category.replace('_', ' ')}): {record.question.strip()}\n\n"
        f"Answer: {answer_text}"
    )
    post = CommunityPost(
        author_officer_id=record.human_reviewer_id or record.officer_id,
        author_state=record.state,
        author_location=record.location,
        post_type="insight",
        body=body,
        tags=f"advisory,{record.category},{record.state.lower()}",
        media_urls="[]",
    )
    db.add(post)
    db.flush()
    record.promoted_post_id = post.id
    db.commit()
    db.refresh(post)
    return _serialize_post(post)


@router.delete("/requests/{request_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_advisory_request(request_id: int, db: Session = Depends(get_db), _: dict = Depends(require_superadmin)):
    record = db.query(AdvisoryRequest).filter(AdvisoryRequest.id == request_id).first()
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Advisory request not found.")

    db.delete(record)
    db.commit()
    return None


# --- Frame Two: Community Forum, Likes/Reposts, Product Showcases & Chats ---

@router.post("/community/uploads", status_code=status.HTTP_201_CREATED)
async def upload_community_image(file: UploadFile = File(...)):
    ext = Path(file.filename or "").suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported image format. Use JPG, PNG, WEBP, or GIF.",
        )

    content = await file.read()
    if len(content) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Image exceeds the 5 MB limit.",
        )

    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    stored_name = f"{uuid4().hex}{ext}"
    (UPLOAD_DIR / stored_name).write_bytes(content)

    return {"url": f"/api/v1/advisory/community/uploads/{stored_name}"}


@router.get("/community/uploads/{filename}")
def get_community_image(filename: str):
    safe_name = Path(filename).name
    target = UPLOAD_DIR / safe_name
    if not target.exists() or not target.is_file():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Image not found.")
    return FileResponse(target)


@router.get("/community/posts", response_model=list[CommunityPostOut])
def list_community_posts(
    post_type: str | None = None,
    state: str | None = None,
    db: Session = Depends(get_db),
):
    query = db.query(CommunityPost).options(selectinload(CommunityPost.replies))
    if post_type:
        query = query.filter(CommunityPost.post_type == post_type)
    if state:
        query = query.filter(CommunityPost.author_state.ilike(f"%{state}%"))
    posts = query.order_by(CommunityPost.is_pinned.desc(), CommunityPost.id.desc()).all()
    return [_serialize_post(p) for p in posts]


@router.post("/community/posts", response_model=CommunityPostOut, status_code=status.HTTP_201_CREATED)
def create_community_post(payload: CommunityPostCreate, db: Session = Depends(get_db)):
    if payload.repost_of_id is not None:
        original = db.query(CommunityPost).filter(CommunityPost.id == payload.repost_of_id).first()
        if not original:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Original post not found.")
        original.reposts_count += 1

    post = CommunityPost(
        author_officer_id=payload.author_officer_id,
        author_state=payload.author_state,
        author_location=payload.author_location,
        post_type=payload.post_type,
        body=payload.body,
        product_title=payload.product_title,
        product_price_note=payload.product_price_note,
        tags=payload.tags,
        media_urls=json.dumps(payload.media_urls),
        repost_of_id=payload.repost_of_id,
    )
    db.add(post)
    db.commit()
    db.refresh(post)
    return _serialize_post(post)


@router.post("/community/posts/{post_id}/react", response_model=CommunityPostOut)
def toggle_post_reaction(
    post_id: int,
    payload: CommunityReactionRequest,
    db: Session = Depends(get_db),
):
    post = (
        db.query(CommunityPost)
        .options(selectinload(CommunityPost.replies))
        .filter(CommunityPost.id == post_id)
        .first()
    )
    if not post:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found.")

    existing = (
        db.query(CommunityPostReaction)
        .filter(
            CommunityPostReaction.post_id == post_id,
            CommunityPostReaction.officer_id == payload.officer_id,
            CommunityPostReaction.reaction_type == payload.reaction_type,
        )
        .first()
    )

    if existing:
        db.delete(existing)
        if payload.reaction_type == "like":
            post.likes_count = max(0, post.likes_count - 1)
        else:
            post.reposts_count = max(0, post.reposts_count - 1)
    else:
        db.add(
            CommunityPostReaction(
                post_id=post_id,
                officer_id=payload.officer_id,
                reaction_type=payload.reaction_type,
            )
        )
        if payload.reaction_type == "like":
            post.likes_count += 1
        else:
            post.reposts_count += 1

    db.commit()
    db.refresh(post)
    return _serialize_post(post)


@router.delete("/community/posts/{post_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_community_post(post_id: int, db: Session = Depends(get_db), _: dict = Depends(require_superadmin)):
    post = db.query(CommunityPost).filter(CommunityPost.id == post_id).first()
    if not post:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found.")

    # Unlink references so foreign keys do not block deletion
    db.query(AdvisoryRequest).filter(AdvisoryRequest.promoted_post_id == post_id).update(
        {AdvisoryRequest.promoted_post_id: None},
        synchronize_session=False,
    )
    db.query(CommunityPost).filter(CommunityPost.repost_of_id == post_id).update(
        {CommunityPost.repost_of_id: None},
        synchronize_session=False,
    )
    db.query(CommunityPostReaction).filter(CommunityPostReaction.post_id == post_id).delete(
        synchronize_session=False
    )
    db.query(CommunityReply).filter(CommunityReply.post_id == post_id).delete(
        synchronize_session=False
    )

    db.delete(post)
    db.commit()
    return None


@router.post("/community/posts/{post_id}/replies", response_model=CommunityReplyOut, status_code=status.HTTP_201_CREATED)
def create_post_reply(
    post_id: int,
    payload: CommunityReplyCreate,
    db: Session = Depends(get_db),
):
    post = db.query(CommunityPost).filter(CommunityPost.id == post_id).first()
    if not post:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found.")

    reply = CommunityReply(
        post_id=post_id,
        author_officer_id=payload.author_officer_id,
        body=payload.body,
    )
    post.replies_count += 1
    db.add(reply)
    db.commit()
    db.refresh(reply)
    return reply


@router.get("/community/threads", response_model=list[CommunityThreadOut])
def list_threads(db: Session = Depends(get_db)):
    return (
        db.query(CommunityThread)
        .options(selectinload(CommunityThread.messages))
        .order_by(CommunityThread.id.desc())
        .all()
    )


@router.post("/community/threads", response_model=CommunityThreadOut, status_code=status.HTTP_201_CREATED)
def create_thread(payload: CommunityThreadCreate, db: Session = Depends(get_db)):
    thread = CommunityThread(
        title=payload.title,
        thread_type=payload.thread_type,
        participants_csv=payload.participants_csv,
    )
    db.add(thread)
    db.commit()
    db.refresh(thread)
    return thread


@router.post("/community/threads/{thread_id}/messages", response_model=CommunityMessageOut, status_code=status.HTTP_201_CREATED)
def post_thread_message(
    thread_id: int,
    payload: CommunityMessageCreate,
    db: Session = Depends(get_db),
):
    thread = db.query(CommunityThread).filter(CommunityThread.id == thread_id).first()
    if not thread:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Thread not found.")

    msg = CommunityMessage(
        thread_id=thread_id,
        sender_officer_id=payload.sender_officer_id,
        body=payload.body,
    )
    db.add(msg)
    db.commit()
    db.refresh(msg)
    return msg