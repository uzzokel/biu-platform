from io import BytesIO
from pathlib import Path
from uuid import uuid4
from fastapi import APIRouter, Depends
from fastapi import File, Form, HTTPException, Query, UploadFile, status
from app.auth_routes import require_export_user
from app.auth_routes import require_superadmin
from fastapi.responses import StreamingResponse
from openpyxl import Workbook, load_workbook
from sqlalchemy import or_
from sqlalchemy.orm import Session
from app.db.session import get_db
from app.models.beneficiary import BeneficiaryRecord
from app.schemas.beneficiary import BeneficiaryResponse

router = APIRouter(prefix="/api/v1/beneficiaries", tags=["Beneficiaries"])

UPLOAD_DIR = Path("uploads/beneficiaries")
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

TEMPLATE_HEADERS = [
    "beneficiary_business_id",
    "name",
    "rc_number",
    "state",
    "lga",
    "address",
    "enterprise_type",
    "cluster_sector",
    "year_of_registration",
    "gender",
    "age",
    "education",
    "annual_turnover",
    "year",
    "gps_latitude",
    "gps_longitude",
    "registering_officer_id",
    "officer_state",
]


def _filtered_beneficiaries_query(
    db: Session,
    search: str | None = None,
    officer_id: str | None = None,
    officer_state: str | None = None,
    state: str | None = None,
    year: str | None = None,
):
    query = db.query(BeneficiaryRecord)

    if search and search.strip():
        pattern = f"%{search.strip()}%"
        query = query.filter(
            or_(
                BeneficiaryRecord.name.ilike(pattern),
                BeneficiaryRecord.beneficiary_business_id.ilike(pattern),
                BeneficiaryRecord.rc_number.ilike(pattern),
                BeneficiaryRecord.cluster_sector.ilike(pattern),
                BeneficiaryRecord.lga.ilike(pattern),
            )
        )
    if officer_id and officer_id.strip():
        query = query.filter(
            BeneficiaryRecord.registering_officer_id.ilike(f"%{officer_id.strip()}%")
        )
    if officer_state and officer_state != "ALL":
        query = query.filter(BeneficiaryRecord.officer_state == officer_state)
    if state and state != "ALL":
        query = query.filter(BeneficiaryRecord.state == state)
    if year and year != "ALL":
        query = query.filter(
            or_(
                BeneficiaryRecord.year == year,
                BeneficiaryRecord.year_of_registration == year,
            )
        )

    return query.order_by(BeneficiaryRecord.id.desc())


@router.get("/records/template")
def download_beneficiary_template():
    wb = Workbook()
    ws = wb.active
    ws.title = "Beneficiary_Records"
    ws.append(TEMPLATE_HEADERS)
    ws.append([
        "BEN-2026-001",
        "Amina Bello Agro Ventures",
        "RC-104829",
        "FCT - Abuja",
        "Municipal Area Council",
        "Plot 12 Wuse II Market Rd",
        "Sole Proprietorship",
        "Agro-Processing",
        "2024",
        "Female",
        34,
        "B.Sc / HND",
        2500000,
        "2026",
        9.0765,
        7.3986,
        "OFF-ABJ-042",
        "FCT - Abuja",
    ])

    buffer = BytesIO()
    wb.save(buffer)
    buffer.seek(0)
    return StreamingResponse(
        buffer,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": 'attachment; filename="beneficiaries_template.xlsx"'},
    )


@router.post(
    "/records/upload",
    response_model=list[BeneficiaryResponse],
    status_code=status.HTTP_201_CREATED,
)
async def upload_beneficiary_records(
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

    required_fields = (
        "beneficiary_business_id",
        "name",
        "state",
        "lga",
        "enterprise_type",
        "cluster_sector",
        "registering_officer_id",
        "officer_state",
    )

    created_records: list[BeneficiaryRecord] = []
    row_errors: list[str] = []

    for row_index, row in enumerate(rows[1:], start=2):
        if all(cell is None or str(cell).strip() == "" for cell in row):
            continue

        row_dict = dict(zip(TEMPLATE_HEADERS, row))
        for k, v in row_dict.items():
            if v is None:
                row_dict[k] = ""
            elif k not in {"age", "annual_turnover", "gps_latitude", "gps_longitude"}:
                row_dict[k] = str(v).strip()

        missing = [f for f in required_fields if not row_dict.get(f)]
        if missing:
            row_errors.append(f"Row {row_index}: missing required field(s): {', '.join(missing)}")
            continue

        try:
            age_val = int(float(row_dict["age"])) if row_dict["age"] != "" else None
            turnover_val = float(row_dict["annual_turnover"]) if row_dict["annual_turnover"] != "" else 0.0
            lat_val = float(row_dict["gps_latitude"]) if row_dict["gps_latitude"] != "" else None
            lng_val = float(row_dict["gps_longitude"]) if row_dict["gps_longitude"] != "" else None
        except ValueError:
            row_errors.append(f"Row {row_index}: invalid numeric value in age, annual_turnover, or GPS columns.")
            continue

        record = BeneficiaryRecord(
            beneficiary_business_id=row_dict["beneficiary_business_id"],
            name=row_dict["name"],
            rc_number=row_dict["rc_number"],
            state=row_dict["state"],
            lga=row_dict["lga"],
            address=row_dict["address"],
            enterprise_type=row_dict["enterprise_type"],
            cluster_sector=row_dict["cluster_sector"],
            year_of_registration=row_dict["year_of_registration"] or "2026",
            gender=row_dict["gender"] or "Female",
            age=age_val,
            education=row_dict["education"],
            annual_turnover=turnover_val,
            year=row_dict["year"] or "2026",
            gps_latitude=lat_val,
            gps_longitude=lng_val,
            registering_officer_id=row_dict["registering_officer_id"],
            officer_state=row_dict["officer_state"],
        )
        db.add(record)
        created_records.append(record)

    if row_errors:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={"message": "Validation failed in uploaded Excel file", "row_errors": row_errors},
        )

    if not created_records:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No non-empty beneficiary rows found in the Excel file.",
        )

    db.commit()
    for record in created_records:
        db.refresh(record)
    return created_records


@router.get("/records", response_model=list[BeneficiaryResponse])
def list_beneficiaries(
    search: str | None = Query(default=None),
    officer_id: str | None = Query(default=None),
    officer_state: str | None = Query(default=None),
    state: str | None = Query(default=None),
    year: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    return _filtered_beneficiaries_query(
        db=db,
        search=search,
        officer_id=officer_id,
        officer_state=officer_state,
        state=state,
        year=year,
    ).all()


@router.get("/export-excel", dependencies=[Depends(require_export_user)])
def export_beneficiaries_excel(
    search: str | None = Query(default=None),
    officer_id: str | None = Query(default=None),
    officer_state: str | None = Query(default=None),
    state: str | None = Query(default=None),
    year: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    records = _filtered_beneficiaries_query(
        db=db,
        search=search,
        officer_id=officer_id,
        officer_state=officer_state,
        state=state,
        year=year,
    ).all()

    wb = Workbook()
    ws = wb.active
    ws.title = "Beneficiaries_Register"
    ws.append([
        "ID",
        "Beneficiary / Business ID",
        "User / Owner / Group Name",
        "Phone Number",
        "RC / Incorporation Number",
        "Enterprise Type",
        "Business Cluster / Sector",
        "State",
        "LGA",
        "Address",
        "Year of Registration",
        "Reporting Year",
        "Gender",
        "Age",
        "Education",
        "Annual Turnover (₦)",
        "Registering Officer ID",
        "Officer State",
        "GPS Latitude",
        "GPS Longitude",
        "Image URL",
    ])

    for r in records:
        ws.append([
            r.id,
            r.beneficiary_business_id,
            r.name,
            r.phone_number or "",
            r.rc_number or "",
            r.enterprise_type,
            r.cluster_sector,
            r.state,
            r.lga,
            r.address or "",
            r.year_of_registration or "",
            r.year or "",
            r.gender or "",
            r.age if r.age is not None else "",
            r.education or "",
            r.annual_turnover,
            r.registering_officer_id,
            r.officer_state,
            r.gps_latitude if r.gps_latitude is not None else "",
            r.gps_longitude if r.gps_longitude is not None else "",
            r.image_url or "",
        ])

    stream = BytesIO()
    wb.save(stream)
    stream.seek(0)
    return StreamingResponse(
        stream,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": 'attachment; filename="beneficiaries_register.xlsx"'},
    )


@router.post("/records", response_model=BeneficiaryResponse, status_code=status.HTTP_201_CREATED)
async def create_beneficiary(
    beneficiary_business_id: str = Form(...),
    name: str = Form(...),
    phone_number: str = Form(""),
    rc_number: str = Form(""),
    state: str = Form(...),
    lga: str = Form(...),
    address: str = Form(""),
    enterprise_type: str = Form(...),
    cluster_sector: str = Form(...),
    year_of_registration: str = Form("2026"),
    gender: str = Form("Female"),
    age: int | None = Form(default=None),
    education: str = Form(""),
    annual_turnover: float = Form(0.0),
    year: str = Form("2026"),
    gps_latitude: float | None = Form(default=None),
    gps_longitude: float | None = Form(default=None),
    registering_officer_id: str = Form(...),
    officer_state: str = Form(...),
    image: UploadFile | None = File(default=None),
    db: Session = Depends(get_db),
):
    saved_image_url: str | None = None
    if image and image.filename:
        ext = Path(image.filename).suffix.lower()
        if ext not in {".png", ".jpg", ".jpeg", ".webp"}:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Image must be PNG, JPG, JPEG, or WEBP.",
            )
        unique_name = f"{uuid4().hex}{ext}"
        dest_path = UPLOAD_DIR / unique_name
        content = await image.read()
        dest_path.write_bytes(content)
        saved_image_url = f"/uploads/beneficiaries/{unique_name}"

    record = BeneficiaryRecord(
        beneficiary_business_id=beneficiary_business_id.strip(),
        name=name.strip(),
        phone_number=phone_number.strip(),
        rc_number=rc_number.strip(),
        state=state.strip(),
        lga=lga.strip(),
        address=address.strip(),
        enterprise_type=enterprise_type.strip(),
        cluster_sector=cluster_sector.strip(),
        year_of_registration=year_of_registration.strip() or "2026",
        gender=gender.strip(),
        age=age,
        education=education.strip(),
        annual_turnover=annual_turnover,
        year=year.strip() or "2026",
        image_url=saved_image_url,
        gps_latitude=gps_latitude,
        gps_longitude=gps_longitude,
        registering_officer_id=registering_officer_id.strip(),
        officer_state=officer_state.strip(),
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


@router.delete("/records/{record_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_beneficiary(record_id: int, db: Session = Depends(get_db), _: dict = Depends(require_superadmin)):
    record = db.query(BeneficiaryRecord).filter(BeneficiaryRecord.id == record_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Beneficiary record not found")
    db.delete(record)
    db.commit()