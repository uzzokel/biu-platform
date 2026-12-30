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

STATE_ALIASES: dict[str, str] = {
    "ab": "abia",
    "ad": "adamawa",
    "ak": "akwa ibom",
    "akwa-ibom": "akwa ibom",
    "an": "anambra",
    "ba": "bauchi",
    "by": "bayelsa",
    "be": "benue",
    "bo": "borno",
    "cr": "cross river",
    "de": "delta",
    "eb": "ebonyi",
    "ed": "edo",
    "ek": "ekiti",
    "en": "enugu",
    "abuja": "fct",
    "fct - abuja": "fct",
    "fct abuja": "fct",
    "federal capital territory": "fct",
    "go": "gombe",
    "im": "imo",
    "ji": "jigawa",
    "kd": "kaduna",
    "kn": "kano",
    "kt": "katsina",
    "ke": "kebbi",
    "ko": "kogi",
    "kw": "kwara",
    "la": "lagos",
    "na": "nasarawa",
    "ni": "niger",
    "og": "ogun",
    "on": "ondo",
    "os": "osun",
    "oy": "oyo",
    "pl": "plateau",
    "ri": "rivers",
    "so": "sokoto",
    "ta": "taraba",
    "yo": "yobe",
    "za": "zamfara",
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
        "workspace:read", "workspace:write", "workspace:export",
        "analytics:read", "analytics:export",
        "odk:read", "odk:write",
        "department:read", "department:write",
        "parastatal:read", "parastatal:write",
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

def normalize_state_key(state_value: str) -> str | None:
    cleaned = " ".join(state_value.strip().lower().replace("_", " ").split())
    if not cleaned:
        return None
    canonical = STATE_ALIASES.get(cleaned, cleaned)
    return canonical if canonical in STATE_ABBR_MAP else None

def generate_username(role_key: str, state_name: str, sequence_id: int) -> str:
    role_norm = normalize_role(role_key)
    state_key = normalize_state_key(state_name)
    if role_norm not in ROLE_PREFIX_MAP:
        raise ValueError(f"Unsupported role for username generation: {role_key}")
    if not state_key:
        raise ValueError(f"Unsupported state/FCT: {state_name}")
    if sequence_id < 1:
        raise ValueError("sequence_id must be >= 1")
    return f"{ROLE_PREFIX_MAP[role_norm]}-{STATE_ABBR_MAP[state_key]}-{sequence_id:03d}"

def is_superadmin_email(email: str, allowlist_csv: str) -> bool:
    normalized = email.strip().lower()
    allowed = {e.strip().lower() for e in allowlist_csv.split(",") if e.strip()}
    return normalized in allowed
