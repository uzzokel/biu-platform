from __future__ import annotations

import os
from pathlib import Path
from datetime import datetime, timedelta, timezone

import bcrypt
import jwt
from dotenv import load_dotenv
from fastapi import APIRouter, Depends, Header, HTTPException, status
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.auth_identity import (
    ROLE_PERMISSIONS,
    ROLE_PREFIX_MAP,
    STATE_ABBR_MAP,
    generate_username,
    is_superadmin_email,
    normalize_role,
)
from app.auth_models import Base, UserAccount
from app.auth_schemas import LoginRequest, RegisterRequest, RegistrationOut
from app.auth_db import SessionLocal, engine, get_db

load_dotenv(Path(__file__).resolve().parent.parent / ".env", override=True)
Base.metadata.create_all(bind=engine)

auth_router = APIRouter(tags=["auth"])

JWT_SECRET = os.getenv("JWT_SECRET", "change-me-in-env")
JWT_ALGORITHM = "HS256"
SUPERADMIN_EMAILS = os.getenv("SUPERADMIN_EMAILS", "uzzokel@gmail.com")
SUPERADMIN_PASSWORD_HASH = os.getenv("SUPERADMIN_PASSWORD_HASH", "")

def hash_password(raw: str) -> str:
    return bcrypt.hashpw(raw.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")

def verify_password(raw: str, hashed: str) -> bool:
    if not hashed:
        return False
    try:
        return bcrypt.checkpw(raw.encode("utf-8"), hashed.encode("utf-8"))
    except ValueError:
        return False

def create_access_token(payload: dict, expires_hours: int = 12) -> str:
    data = {**payload, "exp": datetime.now(timezone.utc) + timedelta(hours=expires_hours)}
    return jwt.encode(data, JWT_SECRET, algorithm=JWT_ALGORITHM)

def get_current_user(authorization: str | None = Header(default=None)) -> dict:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing token")
    token = authorization.split(" ", 1)[1].strip()
    try:
        return jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    except jwt.PyJWTError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")

def require_superadmin(user: dict = Depends(get_current_user)) -> dict:
    if user.get("role") != "superadmin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Superadmin access required")
    return user

@auth_router.post("/auth/register", status_code=status.HTTP_201_CREATED)
def register_user(req: RegisterRequest, db: Session = Depends(get_db)):
    if req.password != req.confirm_password:
        raise HTTPException(status_code=400, detail="Passwords do not match")

    email_norm = req.official_email.strip().lower()
    existing = db.query(UserAccount).filter(UserAccount.official_email == email_norm).first()
    if existing:
        raise HTTPException(status_code=409, detail="Registration already exists for this email")

    account = UserAccount(
        full_name=req.full_name.strip(),
        gender=req.gender,
        state=req.state.strip(),
        designation=req.designation.strip(),
        title=req.title,
        role=normalize_role(req.title),
        official_email=email_norm,
        phone_number=req.phone_number.strip(),
        password_hash=hash_password(req.password),
        username=None,
        status="pending",
    )
    db.add(account)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Registration already exists for this email")
    db.refresh(account)

    return {
        "id": account.id,
        "status": account.status,
        "message": "Registration submitted. Please check your official email once approved by Superadmin for your username and password.",
    }

@auth_router.post("/auth/login")
def login(req: LoginRequest, db: Session = Depends(get_db)):
    ident = req.identifier.strip().lower()

    if "@" in ident and is_superadmin_email(ident, SUPERADMIN_EMAILS):
        if not verify_password(req.password, os.getenv("SUPERADMIN_PASSWORD_HASH", SUPERADMIN_PASSWORD_HASH)):
            raise HTTPException(status_code=401, detail="Invalid superadmin credentials")
        perms = sorted(ROLE_PERMISSIONS["superadmin"])
        token = create_access_token({"sub": ident, "email": ident, "role": "superadmin", "permissions": perms})
        return {
            "access_token": token,
            "token_type": "bearer",
            "user": {"email": ident, "username": "SUPERADMIN", "role": "superadmin", "permissions": perms},
        }

    user = (
        db.query(UserAccount)
        .filter((UserAccount.username == ident.upper()) | (UserAccount.official_email == ident))
        .first()
    )
    if not user or user.status != "approved":
        raise HTTPException(status_code=401, detail="Invalid credentials or account not approved")
    if not verify_password(req.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid credentials")

    perms = sorted(ROLE_PERMISSIONS.get(user.role, set()))
    token = create_access_token({
        "sub": user.username,
        "email": user.official_email,
        "role": user.role,
        "state": user.state,
        "permissions": perms,
    })
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "username": user.username,
            "email": user.official_email,
            "full_name": user.full_name,
            "role": user.role,
            "state": user.state,
            "permissions": perms,
        },
    }

@auth_router.get("/admin/registrations", response_model=list[RegistrationOut])
def list_registrations(
    status_filter: str | None = None,
    db: Session = Depends(get_db),
    _: dict = Depends(require_superadmin),
):
    q = db.query(UserAccount)
    if status_filter:
        q = q.filter(UserAccount.status == status_filter)
    return q.order_by(UserAccount.id.desc()).all()

@auth_router.post("/admin/registrations/{reg_id}/approve")
def approve_registration(
    reg_id: int,
    db: Session = Depends(get_db),
    admin: dict = Depends(require_superadmin),
):
    reg = db.query(UserAccount).filter(UserAccount.id == reg_id).first()
    if not reg:
        raise HTTPException(status_code=404, detail="Registration not found")
    if reg.status == "approved" and reg.username:
        return {"id": reg.id, "status": "approved", "username": reg.username}

    role_norm = normalize_role(reg.role)
    prefix = ROLE_PREFIX_MAP[role_norm]
    state_abbr = STATE_ABBR_MAP[reg.state.strip().lower()]
    pattern = f"{prefix}-{state_abbr}-%"

    # Retry loop guards unique-constraint races on concurrent approvals
    for _ in range(5):
        current_count = (
            db.query(func.count(UserAccount.id))
            .filter(UserAccount.username.like(pattern))
            .scalar()
            or 0
        )
        candidate = generate_username(role_norm, reg.state, current_count + 1)
        reg.username = candidate
        reg.status = "approved"
        reg.approved_by = admin["sub"]
        reg.approved_at = datetime.now(timezone.utc)
        try:
            db.commit()
            db.refresh(reg)
            break
        except IntegrityError:
            db.rollback()
    else:
        raise HTTPException(status_code=409, detail="Could not allocate a unique username; retry")

    return {
        "id": reg.id,
        "status": reg.status,
        "username": reg.username,
        "official_email": reg.official_email,
        "email_dispatch": "queued",
    }

