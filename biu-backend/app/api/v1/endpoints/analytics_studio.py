from datetime import datetime, timezone
from io import BytesIO
import json
import math
from pathlib import Path
from typing import Literal
import uuid

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field
import pandas as pd
from sqlalchemy.orm import Session

from app.db.session import Base, get_db
from app.models.analytics_studio import StudioDataset, StudioLayout

router = APIRouter(prefix="/api/analytics/studio", tags=["analytics-studio"])

Scope = Literal["departments", "parastatals", "odk"]
ChartType = Literal[
    "card",
    "indicator",
    "gauge",
    "pie",
    "donut",
    "line",
    "bar",
    "histogram",
    "area",
    "yoy_dual_line",
    "categorical",
    "table",
]

STORAGE_ROOT = Path("storage/datasets")
BRANDING_ROOT = Path("storage/branding")


class StudioSlotIn(BaseModel):
    slotId: str
    band: Literal["kpi", "chart", "categorical", "yearly", "yoy", "table"]
    chartType: ChartType
    title: str
    column: str | None = None
    columns: list[str] = Field(default_factory=list)
    xColumn: str | None = None
    yColumn: str | None = None
    yAxisLabel: str | None = None
    aggregation: Literal["sum", "avg", "mean", "median", "latest", "count"] | None = None
    unit: str | None = None
    caption: str | None = None
    cachedValue: float | int | str | None = None
    bins: int | None = None
    series: list[dict] | None = None
    referenceLine: dict | None = None
    indicator: dict | None = None
    pie: dict | None = None


class LayoutUpdateIn(BaseModel):
    activeDatasetId: str | None = None
    slots: list[StudioSlotIn] = Field(default_factory=list)
    headerTitle: str | None = None
    headerSubtitle: str | None = None
    headerImageUrl: str | None = None
    quartoMode: bool | None = None


def get_owner_key(user=Depends(lambda: {"id": "demo-user"})) -> str:
    return f"user:{user['id']}"


def infer_column_type(series: pd.Series) -> str:
    if pd.api.types.is_bool_dtype(series):
        return "boolean"
    if pd.api.types.is_numeric_dtype(series):
        return "numeric"
    if pd.api.types.is_datetime64_any_dtype(series):
        return "date"
    nunique = series.dropna().nunique()
    if nunique > 0 and nunique <= max(20, int(len(series) * 0.2)):
        return "categorical"
    return "text"


def sanitize_cells(df: pd.DataFrame) -> pd.DataFrame:
    def _clean(val):
        if isinstance(val, str) and val.startswith(("=", "+", "-", "@")):
            return "'" + val
        return val

    return df.map(_clean) if hasattr(df, "map") else df.applymap(_clean)


def _json_safe_records(df: pd.DataFrame, limit: int) -> list[dict]:
    sliced = df.head(limit).copy()
    records = sliced.to_dict(orient="records")
    cleaned: list[dict] = []
    for row in records:
        item = {}
        for k, v in row.items():
            if v is None:
                item[str(k)] = None
            elif isinstance(v, float) and (math.isnan(v) or math.isinf(v)):
                item[str(k)] = None
            elif hasattr(v, "isoformat"):
                item[str(k)] = v.isoformat()
            else:
                item[str(k)] = v
        cleaned.append(item)
    return cleaned


def _get_latest_dataset(
    db: Session, scope: str, owner_key: str, dataset_id: str | None = None
) -> StudioDataset | None:
    q = db.query(StudioDataset).filter(
        StudioDataset.scope == scope,
        StudioDataset.owner_key == owner_key,
    )
    if dataset_id:
        ds = q.filter(StudioDataset.id == dataset_id).first()
        if ds:
            return ds
    return q.order_by(StudioDataset.version.desc(), StudioDataset.created_at.desc()).first()


def _get_or_create_layout(db: Session, scope: str, owner_key: str) -> StudioLayout:
    layout = (
        db.query(StudioLayout)
        .filter(StudioLayout.scope == scope, StudioLayout.owner_key == owner_key)
        .order_by(StudioLayout.id.desc())
        .first()
    )
    if not layout:
        layout = StudioLayout(
            owner_key=owner_key,
            scope=scope,
            active_dataset_id=None,
            slots_json=[],
            header_title=None,
            header_subtitle=None,
            header_image_url=None,
            quarto_mode=False,
        )
        db.add(layout)
        db.flush()
    return layout


def _load_rows_for_dataset(ds: StudioDataset | None, limit: int = 5000) -> list[dict]:
    if not ds:
        return []
    if ds.parquet_path and Path(ds.parquet_path).exists():
        try:
            df = pd.read_parquet(ds.parquet_path)
            df = sanitize_cells(df)
            return _json_safe_records(df, limit)
        except Exception:
            pass
    return list(ds.preview_rows_json or [])[:limit]


@router.get("/{scope}/state")
def get_studio_state(
    scope: Scope,
    owner_key: str = Depends(get_owner_key),
    db: Session = Depends(get_db),
):
    layout = _get_or_create_layout(db, scope, owner_key)
    ds = _get_latest_dataset(db, scope, owner_key, layout.active_dataset_id)

    rows = _load_rows_for_dataset(ds, limit=5000)
    columns = list(ds.columns_json or []) if ds else []

    return {
        "scope": scope,
        "mode": "studio",
        "activeDatasetId": ds.id if ds else layout.active_dataset_id,
        "datasetVersion": ds.version if ds else 0,
        "filename": ds.filename if ds else None,
        "rowCount": ds.row_count if ds else 0,
        "columns": columns,
        "rows": rows,
        "previewRows": rows[:4],
        "slots": list(layout.slots_json or []),
        "header": {
            "title": layout.header_title,
            "subtitle": layout.header_subtitle,
            "imageUrl": layout.header_image_url,
        },
        "quartoMode": bool(layout.quarto_mode),
        "quarto": {
            "available": False,
            "status": "idle",
        },
    }


@router.post("/{scope}/upload")
async def upload_dataset(
    scope: Scope,
    file: UploadFile = File(...),
    owner_key: str = Depends(get_owner_key),
    db: Session = Depends(get_db),
):
    suffix = Path(file.filename or "").suffix.lower()
    if suffix not in {".csv", ".xlsx"}:
        raise HTTPException(status_code=400, detail="Only .csv and .xlsx files are supported.")

    raw_bytes = await file.read()
    if len(raw_bytes) > 25 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="File exceeds 25 MB limit.")

    df = pd.read_csv(BytesIO(raw_bytes)) if suffix == ".csv" else pd.read_excel(BytesIO(raw_bytes))
    df = sanitize_cells(df)

    prev = _get_latest_dataset(db, scope, owner_key)
    version = (prev.version + 1) if prev else 1
    dataset_id = f"ds_{uuid.uuid4().hex[:10]}"

    target_dir = STORAGE_ROOT / scope / dataset_id
    target_dir.mkdir(parents=True, exist_ok=True)
    parquet_path = target_dir / "source.parquet"
    df.to_parquet(parquet_path, index=False)

    columns = [{"name": str(col), "type": infer_column_type(df[col])} for col in df.columns]
    preview_rows = _json_safe_records(df, limit=200)
    rows = _json_safe_records(df, limit=5000)

    manifest = {
        "id": dataset_id,
        "scope": scope,
        "ownerKey": owner_key,
        "version": version,
        "filename": file.filename,
        "rowCount": int(len(df)),
        "columns": columns,
        "uploadedAt": datetime.now(timezone.utc).isoformat(),
    }
    (target_dir / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")

    ds = StudioDataset(
        id=dataset_id,
        owner_key=owner_key,
        scope=scope,
        version=version,
        filename=file.filename or "upload",
        row_count=len(df),
        parquet_path=str(parquet_path),
        columns_json=columns,
        preview_rows_json=preview_rows,
    )
    db.add(ds)
    layout = _get_or_create_layout(db, scope, owner_key)
    layout.active_dataset_id = dataset_id
    db.commit()

    return {
        "datasetId": dataset_id,
        "version": version,
        "filename": file.filename,
        "rowCount": int(len(df)),
        "columns": columns,
        "rows": rows,
        "previewRows": rows[:4],
    }


@router.put("/{scope}/layout")
def save_layout(
    scope: Scope,
    payload: LayoutUpdateIn,
    owner_key: str = Depends(get_owner_key),
    db: Session = Depends(get_db),
):
    layout = _get_or_create_layout(db, scope, owner_key)
    layout.active_dataset_id = payload.activeDatasetId or layout.active_dataset_id
    layout.slots_json = [s.model_dump() for s in payload.slots]

    if payload.headerTitle is not None:
        layout.header_title = payload.headerTitle
    if payload.headerSubtitle is not None:
        layout.header_subtitle = payload.headerSubtitle
    if payload.headerImageUrl is not None:
        layout.header_image_url = payload.headerImageUrl
    if payload.quartoMode is not None:
        layout.quarto_mode = payload.quartoMode

    db.commit()
    return {
        "ok": True,
        "slotCount": len(payload.slots),
        "header": {
            "title": layout.header_title,
            "subtitle": layout.header_subtitle,
            "imageUrl": layout.header_image_url,
        },
        "quartoMode": bool(layout.quarto_mode),
    }


@router.post("/branding/logo")
async def upload_branding_logo(
    file: UploadFile = File(...),
    owner_key: str = Depends(get_owner_key),
):
    suffix = Path(file.filename or "").suffix.lower()
    if suffix not in {".png", ".jpg", ".jpeg", ".webp", ".svg"}:
        raise HTTPException(status_code=400, detail="Unsupported image format.")

    raw_bytes = await file.read()
    if len(raw_bytes) > 5 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Logo exceeds 5 MB limit.")

    safe_owner = "".join(c if c.isalnum() else "_" for c in owner_key)
    owner_dir = BRANDING_ROOT / safe_owner
    owner_dir.mkdir(parents=True, exist_ok=True)
    filename = f"logo_{uuid.uuid4().hex[:8]}{suffix}"
    dest = owner_dir / filename
    dest.write_bytes(raw_bytes)

    return {"url": f"/api/analytics/studio/branding/logo/{safe_owner}/{filename}"}


@router.get("/branding/logo/{owner_dir}/{filename}")
def get_branding_logo(owner_dir: str, filename: str):
    safe_owner = Path(owner_dir).name
    safe_file = Path(filename).name
    target = (BRANDING_ROOT / safe_owner / safe_file).resolve()
    root = BRANDING_ROOT.resolve()
    if root not in target.parents or not target.exists():
        raise HTTPException(status_code=404, detail="Logo not found.")
    return FileResponse(target)
