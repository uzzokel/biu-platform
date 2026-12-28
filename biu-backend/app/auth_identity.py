from __future__ import annotations

ROLE_PREFIX_MAP: dict[str, str] = {
    "department_officer": "DEP",
    "parastatal_officer": "PAR",
    "field_officer": "FLD",
    "admin1": "ADM",
}

STATE_ABBR_MAP: dict[str, str] = {
    "abia": "ABI",
    "adamawa": "ADA",
    "akwa ibom": "AKW",
    "anambra": "ANA",
    "bauchi": "BAU",
    "bayelsa": "BAY",
    "benue": "BEN",
    "borno": "BOR",
    "cross river": "CRS",
    "delta": "DEL",
    "ebonyi": "EBO",
    "edo": "EDO",
    "ekiti": "EKI",
    "enugu": "ENU",
    "fct": "ABJ",
    "gombe": "GOM",
    "imo": "IMO",
    "jigawa": "JIG",
    "kaduna": "KAD",
    "kano": "KAN",
    "katsina": "KAT",
    "kebbi": "KEB",
    "kogi": "KOG",
    "kwara": "KWA",
    "lagos": "LAG",
    "nasarawa": "NAS",
    "niger": "NIG",
    "ogun": "OGU",
    "ondo": "OND",
    "osun": "OSU",
    "oyo": "OYO",
    "plateau": "PLA",
    "rivers": "RIV",
    "sokoto": "SOK",
    "taraba": "TAR",
    "yobe": "YOB",
    "zamfara": "ZAM",
}

ROLE_PERMISSIONS: dict[str, set[str]] = {
    "superadmin": {
        "workspace:read", "workspace:write", "workspace:delete", "workspace:export",
        "analytics:read", "analytics:export",
        "odk:read", "odk:write",
        "department:read", "department:write",
        "parastatal:read", "parastatal:write",
        "admin:approve", "admin:export_pdf",
    },
    "admin1": {
        "workspace:read", "workspace:export",
        "analytics:read", "analytics:export",
    },
    "parastatal_officer": {
        "workspace:read", "workspace:write",
        "parastatal:read", "parastatal:write",
    },
    "department_officer": {
        "workspace:read", "workspace:write",
        "department:read", "department:write",
    },
    "field_officer": {
        "workspace:read", "workspace:write",
        "odk:read", "odk:write",
    },
}

def normalize_role(role_value: str) -> str:
    return role_value.strip().lower().replace(" ", "_")

def generate_username(role_key: str, state_name: str, sequence_id: int) -> str:
    role_norm = normalize_role(role_key)
    state_norm = state_name.strip().lower()
    if role_norm not in ROLE_PREFIX_MAP:
        raise ValueError(f"Unsupported role for username generation: {role_key}")
    if state_norm not in STATE_ABBR_MAP:
        raise ValueError(f"Unsupported state/FCT: {state_name}")
    if sequence_id < 1:
        raise ValueError("sequence_id must be >= 1")
    return f"{ROLE_PREFIX_MAP[role_norm]}-{STATE_ABBR_MAP[state_norm]}-{sequence_id:03d}"

def is_superadmin_email(email: str, allowlist_csv: str) -> bool:
    normalized = email.strip().lower()
    allowed = {e.strip().lower() for e in allowlist_csv.split(",") if e.strip()}
    return normalized in allowed
