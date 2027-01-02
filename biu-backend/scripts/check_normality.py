import sys
import json
import numpy as np
import pandas as pd
from scipy import stats


def check_normality(series: pd.Series):
    s = pd.to_numeric(series, errors="coerce").dropna()
    n = len(s)
    if n < 3:
        return {"n": n, "note": "Need at least 3 numeric values"}

    out = {
        "n": int(n),
        "mean": float(s.mean()),
        "median": float(s.median()),
        "std": float(s.std(ddof=1)) if n > 1 else 0.0,
        "skew": float(stats.skew(s, bias=False)) if n >= 3 else None,
        "kurtosis_excess": float(stats.kurtosis(s, fisher=True, bias=False)) if n >= 4 else None,
    }

    if n <= 5000:
        _, sw_p = stats.shapiro(s)
        out["shapiro_p"] = float(sw_p)

    if out["std"] > 0:
        z = (s - out["mean"]) / out["std"]
        _, ks_p = stats.kstest(z, "norm")
        out["ks_norm_p"] = float(ks_p)

    return out


if __name__ == "__main__":
    if len(sys.argv) < 3:
        print("Usage: python scripts/check_normality.py <path-to-csv> <column-name>")
        sys.exit(1)

    csv_path, col = sys.argv[1], sys.argv[2]
    df = pd.read_csv(csv_path)
    if col not in df.columns:
        print(f"Column '{col}' not found. Available: {list(df.columns)}")
        sys.exit(1)

    print(json.dumps(check_normality(df[col]), indent=2))
