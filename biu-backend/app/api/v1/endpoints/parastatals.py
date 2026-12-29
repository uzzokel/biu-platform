from app.auth_routes import require_superadmin
from io import BytesIO
import httpx
from fastapi import APIRouter, Depends, File, UploadFile
from fastapi import HTTPException, Query, Response, status
from app.auth_routes import require_export_user
from fastapi.responses import StreamingResponse
from openpyxl import Workbook, load_workbook
from pydantic import ValidationError
from sqlalchemy import or_
from sqlalchemy.orm import Session
from app.core.config import settings
from app.db.session import get_db
from app.models.parastatal import ParastatalRecord
from app.schemas.beneficiary import ParastatalRcLookupResponse
from app.schemas.parastatal import ParastatalRecordCreate, ParastatalRecordResponse

router = APIRouter(prefix="/api/v1/parastatals", tags=["Parastatals"])

TEMPLATE_HEADERS = [
    "parastatal_code",
    "company_name",
    "registration_number",
    "registration_date",
    "state",
    "sector",
    "record_year",
    "reporting_period",
    "key_result_area",
    "objective",
    "kpi_title",
    "baseline_value",
    "target_value",
    "achieved_value",
    "legal_status",
    "share_capital",
    "loan_amount",
    "disbursement_status",
    "active_status",
    "commodity_or_product",
    "cert_or_license_status",
    "employee_count",
    "address",
    "narrative",
]

PLACEHOLDER_COMPANIES: dict[str, ParastatalRcLookupResponse] = {
    "RC-104829": ParastatalRcLookupResponse(
        found=True,
        source="Placeholder Registry (Dev Fallback)",
        rc_number="RC-104829",
        company_name="Amina Bello Agro Ventures Ltd",
        state="FCT - Abuja",
        sector="Agro-Processing",
        address="Plot 12 Wuse II Market Rd, Abuja",
        registration_year="2024",
        legal_status="Private Limited (LTD)",
        message="Loaded from built-in placeholder registry.",
    ),
    "RC-209411": ParastatalRcLookupResponse(
        found=True,
        source="Placeholder Registry (Dev Fallback)",
        rc_number="RC-209411",
        company_name="Ikeja Precision Foods Nigeria Ltd",
        state="Lagos",
        sector="Manufacturing & Agro-Processing",
        address="18 Oba Akran Avenue, Ikeja, Lagos",
        registration_year="2023",
        legal_status="Private Limited (LTD)",
        message="Loaded from built-in placeholder registry.",
    ),
    "BN-234910": ParastatalRcLookupResponse(
        found=True,
        source="Placeholder Registry (Dev Fallback)",
        rc_number="BN-234910",
        company_name="Kano Shea & Textiles Enterprise",
        state="Kano",
        sector="Textiles & Apparel",
        address="44 Kantin Kwari Commercial Layout, Kano",
        registration_year="2025",
        legal_status="Business Name",
        message="Loaded from built-in placeholder registry.",
    ),
}


async def _lookup_external_parastatal_api(
    rc: str,
) -> ParastatalRcLookupResponse | None:
    base_url = (settings.PARASTATAL_LOOKUP_URL or "").strip()
    if not base_url:
        return None

    headers: dict[str, str] = {"Accept": "application/json"}
    if settings.PARASTATAL_LOOKUP_API_KEY:
        headers["Authorization"] = f"Bearer {settings.PARASTATAL_LOOKUP_API_KEY}"

    sep = "&" if "?" in base_url else "?"
    url = f"{base_url}{sep}rc={rc}"

    try:
        async with httpx.AsyncClient(timeout=settings.PARASTATAL_LOOKUP_TIMEOUT) as client:
            resp = await client.get(url, headers=headers)
            if resp.status_code == 404:
                return None
            resp.raise_for_status()
            payload = resp.json()
    except Exception:
        return None

    data = (
        payload.get("data")
        if isinstance(payload, dict) and isinstance(payload.get("data"), dict)
        else payload
    )
    if not isinstance(data, dict):
        return None

    company_name = (
        data.get("company_name") or data.get("name") or data.get("entity_name")
    )
    if not company_name and payload.get("found") is not True:
        return None

    reg_date = str(
        data.get("registration_date") or data.get("date_of_registration") or ""
    )
    reg_year = str(
        data.get("registration_year")
        or (reg_date[:4] if len(reg_date) >= 4 else "")
        or ""
    )

    return ParastatalRcLookupResponse(
        found=True,
        source=str(data.get("source") or "Parastatals Digital Infrastructure"),
        rc_number=str(
            data.get("rc_number") or data.get("registration_number") or rc
        ),
        company_name=str(company_name or ""),
        state=str(data.get("state") or ""),
        sector=str(data.get("sector") or data.get("industry") or ""),
        address=str(data.get("address") or ""),
        registration_year=reg_year or None,
        legal_status=str(
            data.get("legal_status") or data.get("classification") or ""
        ),
    )


def calculate_achievement_rate(
    baseline: float,
    target: float,
    achieved: float,
) -> float:
    denom = target - baseline
    if denom <= 0:
        return round((achieved / target) * 100, 2) if target > 0 else 0.0
    return round(((achieved - baseline) / denom) * 100, 2)


@router.get("/records", response_model=list[ParastatalRecordResponse])
def list_parastatal_records(
    parastatal: str | None = Query(default=None),
    state: str | None = Query(default=None),
    sector: str | None = Query(default=None),
    year: str | None = Query(default=None),
    search: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    query = db.query(ParastatalRecord)
    if parastatal:
        query = query.filter(ParastatalRecord.parastatal_code == parastatal.lower())
    if state:
        query = query.filter(ParastatalRecord.state == state)
    if sector:
        query = query.filter(ParastatalRecord.sector.ilike(f"%{sector}%"))
    if year:
        query = query.filter(ParastatalRecord.record_year == year)
    if search:
        pattern = f"%{search.strip()}%"
        query = query.filter(
            or_(
                ParastatalRecord.company_name.ilike(pattern),
                ParastatalRecord.registration_number.ilike(pattern),
                ParastatalRecord.kpi_title.ilike(pattern),
                ParastatalRecord.key_result_area.ilike(pattern),
            )
        )
    return query.order_by(ParastatalRecord.id.desc()).all()


@router.post("/records", response_model=ParastatalRecordResponse, status_code=status.HTTP_201_CREATED)
def create_parastatal_record(payload: ParastatalRecordCreate, db: Session = Depends(get_db)):
    data = payload.model_dump()
    data["parastatal_code"] = data["parastatal_code"].lower().strip()
    rate = calculate_achievement_rate(
        payload.baseline_value,
        payload.target_value,
        payload.achieved_value,
    )
    record = ParastatalRecord(**data, achievement_rate=rate)
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


@router.get("/records/template")
def download_parastatal_template(parastatal: str = Query(default="cac")):
    code = parastatal.lower().strip()
    wb = Workbook()
    ws = wb.active
    ws.title = "Parastatal_Records"
    ws.append(TEMPLATE_HEADERS)
    ws.append([
        code,
        "Sample Agro Industrial Ltd",
        "RC-104829",
        "2026-02-10",
        "Lagos",
        "Manufacturing & Agro-Processing",
        "2026",
        "Q4 2026",
        "Industrial Output & Compliance",
        "Expand verified enterprise filings",
        "Annual Compliance & Output Target",
        50,
        100,
        85,
        "Private Limited (LTD)" if code == "cac" else "",
        1000000 if code == "cac" else 0,
        50000000 if code == "boi" else 0,
        "Disbursed" if code == "boi" else "",
        "Active" if code == "boi" else "",
        "Processed Cassava Flour" if code not in ("cac", "boi") else "",
        "Active License" if code not in ("cac", "boi") else "",
        40 if code not in ("cac", "boi") else 0,
        "Ikeja Industrial Estate, Lagos",
        "Sample row — replace or delete before uploading",
    ])

    buffer = BytesIO()
    wb.save(buffer)
    buffer.seek(0)
    filename = f"{code}_parastatal_template.xlsx"
    return StreamingResponse(
        buffer,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.post("/records/upload", response_model=list[ParastatalRecordResponse], status_code=status.HTTP_201_CREATED)
async def upload_parastatal_records(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    if not file.filename or not file.filename.lower().endswith(".xlsx"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please upload a valid .xlsx Excel file.",
        )

    content = await file.read()
    try:
        wb = load_workbook(filename=BytesIO(content), data_only=True)
        ws = wb.active
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unable to parse the uploaded Excel file.",
        )

    rows = list(ws.iter_rows(values_only=True))
    if len(rows) < 2:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Excel file must contain a header row and at least one data row.",
        )

    headers = [str(cell).strip() if cell is not None else "" for cell in rows[0]]
    if headers != TEMPLATE_HEADERS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid template headers. Expected: {', '.join(TEMPLATE_HEADERS)}",
        )

    string_fields = {
        "parastatal_code", "company_name", "registration_number", "registration_date",
        "state", "sector", "record_year", "reporting_period", "key_result_area",
        "objective", "kpi_title", "legal_status", "disbursement_status",
        "active_status", "commodity_or_product", "cert_or_license_status",
        "address", "narrative",
    }
    numeric_defaults = {
        "baseline_value": 0.0,
        "target_value": 0.0,
        "achieved_value": 0.0,
        "share_capital": 0.0,
        "loan_amount": 0.0,
        "employee_count": 0,
    }

    created_records: list[ParastatalRecord] = []
    validation_errors: list[str] = []

    for row_index, row in enumerate(rows[1:], start=2):
        if all(cell is None or str(cell).strip() == "" for cell in row):
            continue

        row_dict = dict(zip(TEMPLATE_HEADERS, row))
        for field in string_fields:
            val = row_dict.get(field)
            row_dict[field] = "" if val is None else str(val).strip()

        row_dict["parastatal_code"] = row_dict["parastatal_code"].lower()
        if not row_dict["record_year"]:
            row_dict["record_year"] = "2026"

        for num_field, default_val in numeric_defaults.items():
            if row_dict.get(num_field) in (None, ""):
                row_dict[num_field] = default_val

        try:
            validated = ParastatalRecordCreate(**row_dict)
        except ValidationError as exc:
            first_err = exc.errors()[0]
            loc = first_err.get("loc") or ("row",)
            validation_errors.append(f"Row {row_index} ({loc[0]}): {first_err['msg']}")
            continue

        data = validated.model_dump()
        rate = calculate_achievement_rate(
            validated.baseline_value,
            validated.target_value,
            validated.achieved_value,
        )
        record = ParastatalRecord(**data, achievement_rate=rate)
        db.add(record)
        created_records.append(record)

    if validation_errors:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={"message": "Validation failed in uploaded Excel file", "row_errors": validation_errors},
        )

    if not created_records:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No non-empty parastatal rows found in the Excel file.",
        )

    db.commit()
    for record in created_records:
        db.refresh(record)
    return created_records


@router.delete("/records/{record_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_parastatal_record(record_id: int, db: Session = Depends(get_db), _: dict = Depends(require_superadmin)):
    record = db.query(ParastatalRecord).filter(ParastatalRecord.id == record_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Parastatal record not found")
    db.delete(record)
    db.commit()


@router.get("/export-excel", dependencies=[Depends(require_export_user)])
def export_parastatal_excel(parastatal: str = Query(...), db: Session = Depends(get_db)):
    records = (
        db.query(ParastatalRecord)
        .filter(ParastatalRecord.parastatal_code == parastatal.lower())
        .order_by(ParastatalRecord.id.desc())
        .all()
    )
    wb = Workbook()
    ws = wb.active
    ws.title = f"{parastatal.upper()} Registry"
    ws.append([
        "ID", "Parastatal", "Company Name", "Registration Number", "Registration Date",
        "State", "Sector", "Year", "Reporting Period",
        "Key Result Area", "Objective", "KPI", "Baseline", "Target", "Achieved", "Achievement Rate (%)",
        "Legal Status", "Share Capital", "Loan Amount", "Disbursement Status", "Active Status",
        "Commodity/Product", "License Status", "Employees", "Address", "Narrative", "Custom Attributes",
    ])
    for r in records:
        custom_str = "; ".join(f"{k}: {v}" for k, v in (r.extra_payload or {}).items())
        ws.append([
            r.id, r.parastatal_code.upper(), r.company_name, r.registration_number, r.registration_date,
            r.state, r.sector, r.record_year, r.reporting_period,
            r.key_result_area, r.objective, r.kpi_title, r.baseline_value, r.target_value, r.achieved_value, r.achievement_rate,
            r.legal_status, r.share_capital, r.loan_amount, r.disbursement_status, r.active_status,
            r.commodity_or_product, r.cert_or_license_status, r.employee_count,
            r.address, r.narrative, custom_str,
        ])
    stream = BytesIO()
    wb.save(stream)
    stream.seek(0)
    filename = f"{parastatal.lower()}_parastatal_kpis.xlsx"
    return StreamingResponse(
        stream,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/lookup-rc", response_model=ParastatalRcLookupResponse)
async def lookup_rc_number(
    rc: str = Query(..., min_length=1),
    db: Session = Depends(get_db),
):
    cleaned = rc.strip()
    upper_key = cleaned.upper()

    # 1. Try configured Parastatals Digital Infrastructure / External API first
    external_match = await _lookup_external_parastatal_api(cleaned)
    if external_match and external_match.found:
        return external_match

    # 2. Check existing ParastatalRecord rows by registration_number (case-insensitive)
    match = (
        db.query(ParastatalRecord)
        .filter(ParastatalRecord.registration_number.ilike(cleaned))
        .order_by(ParastatalRecord.id.desc())
        .first()
    )
    if match:
        reg_year = match.record_year or (
            match.registration_date[:4] if match.registration_date else None
        )
        return ParastatalRcLookupResponse(
            found=True,
            source=f"BIU Parastatals ({match.parastatal_code.upper()})",
            rc_number=match.registration_number,
            company_name=match.company_name,
            state=match.state,
            sector=match.sector,
            address=match.address,
            registration_year=reg_year,
            legal_status=match.legal_status,
        )

    # 3. Hardcoded placeholder fallback when external API is not configured or unconfigured RC
    if (
        settings.PARASTATAL_LOOKUP_USE_PLACEHOLDERS
        and upper_key in PLACEHOLDER_COMPANIES
    ):
        return PLACEHOLDER_COMPANIES[upper_key]

    return ParastatalRcLookupResponse(
        found=False,
        rc_number=cleaned,
        message=f'No record matching "{cleaned}" in Parastatals Registry yet.',
    )