from datetime import datetime, timezone
import os
from google import genai
from google.genai import types

from app.models.advisory import AdvisoryRequest

SYSTEM_INSTRUCTION = (
    "You are a Tier-1 agricultural and market advisory assistant for BIU field "
    "officers in Nigeria. Draft a concise, cautious initial response and end "
    "with a short 'Verify in Tier-2' checklist. Do not invent live prices, "
    "fees, or outlet approvals as confirmed facts."
)


def _fallback_tier1_draft(request: AdvisoryRequest) -> tuple[str, str]:
    location_ctx = f"{request.state} / {request.lga} ({request.location})"
    draft = (
        f"[AI Tier-1 Draft — Pending Human Verification]\n"
        f"Category: {request.category.replace('_', ' ').title()} | Context: {location_ctx}\n"
        f"Initial guidance for '{request.question.strip()}':\n"
        f"- Confirm current local fees, outlet addresses, and registry checklists with the state desk "
        f"before advising beneficiaries.\n"
        f"- Document any receipt numbers or agency officer names for auditability."
    )
    return draft, "draft_pending_review"


def generate_tier1_ai_response(request: AdvisoryRequest) -> tuple[str, str]:
    """
    First-tier AI draft via Google Gen AI SDK, with deterministic fallback
    if GEMINI_API_KEY is missing or the call fails.
    """
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        return _fallback_tier1_draft(request)

    model = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite").strip() or "gemini-3.5-flash-lite"
    prompt = (
        f"Category: {request.category}\n"
        f"Location: {request.state}, {request.lga} - {request.location}\n"
        f"Client/Agency: {request.client_or_agency or 'N/A'}\n"
        f"Deliverable: {request.deliverable_summary or 'N/A'}\n"
        f"Question: {request.question.strip()}\n"
    )

    client = genai.Client(api_key=api_key)
    try:
        response = client.models.generate_content(
            model=model,
            contents=prompt,
            config=types.GenerateContentConfig(
                system_instruction=SYSTEM_INSTRUCTION,
                temperature=0.3,
                max_output_tokens=400,
            ),
        )
        text = (response.text or "").strip()
        if not text:
            return _fallback_tier1_draft(request)
        draft = f"[AI Tier-1 Draft — Pending Human Verification]\n{text}"
        return draft, f"gemini:{model}"
    except Exception as exc:
        fallback_text, _ = _fallback_tier1_draft(request)
        return f"{fallback_text}\n(Gemini fallback reason: {exc})", "fallback_error"
    finally:
        client.close()


def dispatch_advisory_notification(request: AdvisoryRequest, stage: str) -> str:
    """
    Placeholder delivery hook for email/SMS/WhatsApp.
    Returns 'pending' for table-only requests, or 'sent' once wired to SMTP/provider.
    """
    if request.delivery_channel == "table":
        return "pending"
    # Wire SMTP / mail queue here using request.contact_email / request.contact_phone and `stage`
    _ = (stage, request.contact_email, request.contact_phone)
    return "sent"


def mark_ai_answered(request: AdvisoryRequest) -> None:
    ai_text, confidence = generate_tier1_ai_response(request)
    request.ai_response = ai_text
    request.ai_confidence = confidence
    request.ai_answered_at = datetime.now(timezone.utc)
    request.status = "pending_human"
    request.delivery_status = dispatch_advisory_notification(request, stage="tier1_ai")