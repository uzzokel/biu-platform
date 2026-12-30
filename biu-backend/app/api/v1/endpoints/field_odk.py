from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from sqlalchemy.orm import Session
from app.db.session import get_db
from app.auth_routes import require_superadmin
from app.models.field_odk import OdkFormDefinition, OdkSubmission
from app.schemas.field_odk import OdkFormCreate, OdkFormResponse, OdkSubmissionResponse
from app.services.odk_xml_parser import (
    compute_md5,
    extract_form_metadata,
    parse_submission_xml,
)

router = APIRouter(prefix="/api/v1/field-odk", tags=["Field ODK"])


@router.get("/forms", response_model=list[OdkFormResponse])
def list_odk_forms(db: Session = Depends(get_db)):
    return db.query(OdkFormDefinition).order_by(OdkFormDefinition.id.desc()).all()


@router.post("/forms", response_model=OdkFormResponse, status_code=status.HTTP_201_CREATED)
def register_odk_form(payload: OdkFormCreate, db: Session = Depends(get_db)):
    xml_form_id, xml_version = extract_form_metadata(payload.xml_content)
    resolved_form_id = (payload.form_id or xml_form_id or "").strip()
    if not resolved_form_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="form_id must be provided or present on the XML <instance id='...'> element.",
        )

    existing = (
        db.query(OdkFormDefinition)
        .filter(OdkFormDefinition.form_id == resolved_form_id)
        .first()
    )
    md5_hash = compute_md5(payload.xml_content)
    resolved_version = (payload.version or xml_version or "1").strip()

    if existing:
        existing.title = payload.title
        existing.version = resolved_version
        existing.default_period = payload.default_period
        existing.xml_content = payload.xml_content
        existing.md5_hash = md5_hash
        db.commit()
        db.refresh(existing)
        return existing

    record = OdkFormDefinition(
        form_id=resolved_form_id,
        title=payload.title,
        version=resolved_version,
        default_period=payload.default_period,
        xml_content=payload.xml_content,
        md5_hash=md5_hash,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


@router.get("/openrosa/formList")
def openrosa_form_list(request: Request, db: Session = Depends(get_db)):
    forms = db.query(OdkFormDefinition).order_by(OdkFormDefinition.id.asc()).all()
    base_url = str(request.base_url).rstrip("/")

    items_xml = []
    for form in forms:
        download_url = f"{base_url}/api/v1/field-odk/openrosa/xforms/{form.form_id}"
        items_xml.append(
            f"""  <xform>
    <formID>{form.form_id}</formID>
    <name>{form.title}</name>
    <version>{form.version}</version>
    <hash>md5:{form.md5_hash}</hash>
    <downloadUrl>{download_url}</downloadUrl>
  </xform>"""
        )

    xml_body = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<xforms xmlns="http://openrosa.org/xforms/xformsList">\n'
        + "\n".join(items_xml)
        + "\n</xforms>"
    )
    return Response(
        content=xml_body,
        media_type="application/xml",
        headers={"X-OpenRosa-Version": "1.0"},
    )


@router.get("/openrosa/xforms/{form_id}")
def openrosa_download_xform(form_id: str, db: Session = Depends(get_db)):
    form = (
        db.query(OdkFormDefinition)
        .filter(OdkFormDefinition.form_id == form_id)
        .first()
    )
    if not form:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"ODK form '{form_id}' not found.",
        )

    return Response(
        content=form.xml_content,
        media_type="application/xml",
        headers={"X-OpenRosa-Version": "1.0"},
    )


@router.post("/openrosa/submission", status_code=status.HTTP_201_CREATED)
async def openrosa_receive_submission(request: Request, db: Session = Depends(get_db)):
    body = await request.body()
    content_type = request.headers.get("content-type", "")

    xml_bytes: bytes | None = None
    if "multipart/form-data" in content_type:
        form_data = await request.form()
        for _, value in form_data.multi_items():
            if hasattr(value, "read"):
                raw = await value.read()
                if raw.lstrip().startswith(b"<"):
                    xml_bytes = raw
                    break
    else:
        xml_bytes = body

    if not xml_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No XML submission payload found.",
        )

    form_id, form_version, instance_id, answers = parse_submission_xml(xml_bytes)

    existing = (
        db.query(OdkSubmission)
        .filter(OdkSubmission.instance_id == instance_id)
        .first()
    )
    if not existing:
        form_def = (
            db.query(OdkFormDefinition)
            .filter(OdkFormDefinition.form_id == form_id)
            .first()
        )
        survey_title = form_def.title if form_def else form_id
        reporting_period = (
            str(answers.get("reporting_period") or "").strip()
            or (form_def.default_period if form_def and form_def.default_period else None)
            or "Unspecified"
        )
        enumerator_id = (
            str(answers.get("enumerator_id") or answers.get("enumerator") or "").strip()
            or None
        )
        location_label = (
            str(answers.get("location_label") or answers.get("location") or answers.get("state") or "").strip()
            or None
        )

        submission = OdkSubmission(
            instance_id=instance_id,
            form_id=form_id,
            survey_title=survey_title,
            form_version=form_version,
            reporting_period=reporting_period,
            enumerator_id=enumerator_id,
            location_label=location_label,
            survey_answers=answers,
        )
        db.add(submission)
        db.commit()

    ack_xml = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<OpenRosaResponse xmlns="http://openrosa.org/http/response">\n'
        "  <message>Submission received by BIU Field ODK</message>\n"
        "</OpenRosaResponse>"
    )
    return Response(
        content=ack_xml,
        media_type="application/xml",
        status_code=status.HTTP_201_CREATED,
        headers={"X-OpenRosa-Version": "1.0"},
    )


@router.get("/submissions", response_model=list[OdkSubmissionResponse])
def list_odk_submissions(
    form_id: str | None = Query(default=None),
    reporting_period: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    query = db.query(OdkSubmission)
    if form_id and form_id.strip():
        query = query.filter(OdkSubmission.form_id == form_id.strip())
    if reporting_period and reporting_period.strip():
        query = query.filter(OdkSubmission.reporting_period == reporting_period.strip())
    return query.order_by(OdkSubmission.id.desc()).all()


@router.delete("/submissions/{submission_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_odk_submission(submission_id: int, db: Session = Depends(get_db), _: dict = Depends(require_superadmin)):
    row = db.query(OdkSubmission).filter(OdkSubmission.id == submission_id).first()
    if not row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Submission not found.",
        )
    db.delete(row)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)