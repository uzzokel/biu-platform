from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
import pandas as pd
import sys
from pathlib import Path
from typing import Any

BACKEND_SCRIPTS = Path(__file__).resolve().parents[2] / "scripts"
if str(BACKEND_SCRIPTS) not in sys.path:
    sys.path.insert(0, str(BACKEND_SCRIPTS))

from check_normality import check_normality  # noqa: E402


def declare_normality(result: dict[str, Any]) -> dict[str, str]:
    n = result.get("n", 0)
    std = result.get("std")
    if n < 3 or std is None or not isinstance(std, (int, float)) or std == 0:
        return {"label": "Inconclusive", "reason": "Need n >= 3 with non-zero spread"}

    skew = abs(result["skew"]) if isinstance(result.get("skew"), (int, float)) else 0.0
    kurt = (
        abs(result["kurtosis_excess"])
        if isinstance(result.get("kurtosis_excess"), (int, float))
        else 0.0
    )
    shapiro_p = result.get("shapiro_p")
    ks_p = result.get("ks_norm_p")

    shapiro_ok = shapiro_p >= 0.05 if isinstance(shapiro_p, (int, float)) else True
    ks_ok = ks_p >= 0.05 if isinstance(ks_p, (int, float)) else True

    if shapiro_ok and ks_ok and skew <= 0.5 and kurt <= 1.0:
        return {"label": "Normal", "reason": "p >= 0.05 and shape within bounds"}

    strong_departure = (
        (isinstance(shapiro_p, (int, float)) and shapiro_p < 0.05 and not ks_ok)
        or skew > 1.0
        or kurt > 2.0
    )
    if strong_departure:
        return {
            "label": "Non-Normal",
            "reason": "Formal test or skew/kurtosis outside bounds",
        }

    return {
        "label": "Borderline",
        "reason": "Mixed signals; check histogram & sample size",
    }


class NormalityRequest(BaseModel):
    values: list[float | int | str | None] = Field(default_factory=list)


router = APIRouter(prefix="/api/analytics", tags=["analytics"])


@router.post("/normality")
def normality_endpoint(payload: NormalityRequest) -> dict[str, Any]:
    if len(payload.values) < 3:
        raise HTTPException(status_code=400, detail="Need at least 3 values")
    series = pd.Series(payload.values)
    result = check_normality(series)
    verdict = declare_normality(result)
    result["declaration"] = verdict["label"]
    result["declaration_reason"] = verdict["reason"]
    return result
