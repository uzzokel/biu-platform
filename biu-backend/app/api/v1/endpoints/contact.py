import os
import smtplib
from email.message import EmailMessage

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, EmailStr, Field

router = APIRouter(prefix="/contact", tags=["contact"])

from pathlib import Path as _Path
try:
    from dotenv import load_dotenv as _load_dotenv
    _load_dotenv(_Path(__file__).resolve().parents[3] / ".env", override=False)
except Exception:
    pass

SUPERADMIN_EMAIL = os.getenv("SUPERADMIN_CONTACT_EMAIL", "uzzokel@gmail.com")


class ContactInquiryIn(BaseModel):
    name: str = Field(..., min_length=2, max_length=160)
    email: EmailStr
    message: str = Field(..., min_length=5, max_length=4000)
    website: str | None = None  # honeypot


def _send_smtp_email(sender_name: str, sender_email: str, message: str) -> None:
    host = os.getenv("SMTP_HOST")
    if not host:
        raise RuntimeError("SMTP_HOST is not configured")

    port = int(os.getenv("SMTP_PORT", "587"))
    user = os.getenv("SMTP_USER", "")
    password = os.getenv("SMTP_PASS", "")
    from_addr = os.getenv("SMTP_FROM", user or SUPERADMIN_EMAIL)

    msg = EmailMessage()
    msg["Subject"] = f"[TIIU Contact] Inquiry from {sender_name}"
    msg["From"] = from_addr
    msg["To"] = SUPERADMIN_EMAIL
    msg["Reply-To"] = sender_email
    msg.set_content(
        f"Name / Agency: {sender_name}\n"
        f"Email: {sender_email}\n\n"
        f"{message}"
    )

    with smtplib.SMTP(host, port, timeout=15) as server:
        server.starttls()
        if user and password:
            server.login(user, password)
        server.send_message(msg)


@router.post("")
def submit_contact_inquiry(payload: ContactInquiryIn):
    if payload.website:
        return {"ok": True, "queued": True}

    try:
        _send_smtp_email(payload.name.strip(), str(payload.email), payload.message.strip())
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail="Unable to send inquiry right now. Please try again or email uzzokel@gmail.com.",
        ) from exc

    return {"ok": True, "recipient": SUPERADMIN_EMAIL}
