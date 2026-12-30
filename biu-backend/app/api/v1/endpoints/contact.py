import urllib.request
import json
import logging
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


logger = logging.getLogger(__name__)

def _send_resend_email(sender_name: str, sender_email: str, message: str) -> bool:
    api_key = os.getenv("RESEND_API_KEY", "").strip()
    if not api_key:
        return False
    from_addr = (
        os.getenv("MAIL_FROM")
        or os.getenv("SMTP_FROM")
        or "onboarding@resend.dev"
    ).strip()
    payload = {
        "from": from_addr,
        "to": [SUPERADMIN_EMAIL],
        "reply_to": sender_email,
        "subject": f"[TIIU Contact] Inquiry from {sender_name}",
        "text": (
            f"Name / Agency: {sender_name}\n"
            f"Email: {sender_email}\n\n"
            f"{message}"
        ),
    }
    req = urllib.request.Request(
        "https://api.resend.com/emails",
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=15) as resp:
        return 200 <= resp.status < 300

def _send_smtp_email(sender_name: str, sender_email: str, message: str) -> None:
    host = (os.getenv("SMTP_HOST") or "").strip()
    if not host:
        raise RuntimeError("SMTP_HOST is not configured")

    port = int(os.getenv("SMTP_PORT", "587"))
    user = (os.getenv("SMTP_USER") or "").strip()
    password = (os.getenv("SMTP_PASS") or "").strip()
    from_addr = (os.getenv("SMTP_FROM") or user or SUPERADMIN_EMAIL).strip()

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

    if port == 465:
        with smtplib.SMTP_SSL(host, port, timeout=15) as server:
            if user and password:
                server.login(user, password)
            server.send_message(msg)
    else:
        with smtplib.SMTP(host, port, timeout=15) as server:
            server.ehlo()
            server.starttls()
            server.ehlo()
            if user and password:
                server.login(user, password)
            server.send_message(msg)


@router.post("")
def submit_contact_inquiry(payload: ContactInquiryIn):
    if payload.website:
        return {"ok": True, "queued": True}

    name = payload.name.strip()
    sender_email = str(payload.email)
    body = payload.message.strip()
    try:
        if not _send_resend_email(name, sender_email, body):
            _send_smtp_email(name, sender_email, body)
    except Exception as exc:
        logger.exception("Contact inquiry delivery failed: %s", exc)
        raise HTTPException(
            status_code=502,
            detail="Unable to send inquiry right now. Please try again or email uzzokel@gmail.com.",
        ) from exc

    return {"ok": True, "recipient": SUPERADMIN_EMAIL}
