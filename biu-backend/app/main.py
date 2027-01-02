from contextlib import asynccontextmanager
import logging
import os
from pathlib import Path

try:
    from dotenv import load_dotenv

    load_dotenv()
except ImportError:
    pass

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.api.normality import router as normality_router
from app.api.v1.endpoints import (
    analytics_studio,
    advisory,
    awpb,
    beneficiaries,
    departments,
    contact,
    field_experiences,
    field_odk,
    lessons_learned,
    odk_analytics,
    odk_analyzed_files,
    parastatals,
    risk_analysis,
    success_stories,
)
from app.core.config import settings
from app.db.session import Base, engine, ensure_sqlite_baseline_columns
from app.models import (  # noqa: F401
    advisory as advisory_models,
    awpb as awpb_models,
    beneficiary,
    department,
    field_experience as field_experience_models,
    field_odk as field_odk_models,
    lessons_learned as lessons_learned_models,
    odk_analytics as odk_analytics_models,
    odk_analyzed_file as odk_analyzed_file_models,
    parastatal,
    risk_analysis as risk_analysis_models,
    success_story as success_story_models,
)

logger = logging.getLogger("biu.main")


@asynccontextmanager
async def lifespan(app: FastAPI):
    import app.models.analytics_studio  # noqa: F401
    Base.metadata.create_all(bind=engine)
    ensure_sqlite_baseline_columns()
    if os.getenv("GEMINI_API_KEY", "").strip():
        model = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
        logger.info("Advisory Tier-1 AI enabled (model=%s)", model)
    else:
        logger.warning(
            "GEMINI_API_KEY not set; Advisory Tier-1 AI will use fallback drafts."
        )
    yield


app = FastAPI(title=settings.APP_NAME, lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

uploads_dir = Path("uploads")
uploads_dir.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=str(uploads_dir)), name="uploads")

app.include_router(departments.router)
app.include_router(contact.router, prefix="/api/v1")
app.include_router(parastatals.router)
app.include_router(beneficiaries.router)
app.include_router(field_odk.router)
app.include_router(awpb.router)
app.include_router(lessons_learned.router)
app.include_router(success_stories.router)
app.include_router(risk_analysis.router)
app.include_router(field_experiences.router)
app.include_router(advisory.router)
app.include_router(odk_analytics.router)
app.include_router(odk_analyzed_files.router)
app.include_router(analytics_studio.router)
app.include_router(normality_router)


@app.get("/health")
def health_check():
    return {"status": "ok", "service": settings.APP_NAME}


from app.auth_routes import auth_router

# --- auto-load .env ---
try:
    from dotenv import load_dotenv as _load_dotenv
except ImportError:
    _load_dotenv = None


def _bootstrap_env() -> None:
    import os as _os
    from pathlib import Path as _Path
    env_path = _Path(__file__).resolve().parents[1] / ".env"
    if not env_path.exists():
        return
    if _load_dotenv is not None:
        _load_dotenv(dotenv_path=env_path, override=False)
        return
    for raw in env_path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        key = key.strip()
        val = val.strip().strip('"').strip("'")
        if key and key not in _os.environ:
            _os.environ[key] = val


_bootstrap_env()
# --- end auto-load .env ---


app.include_router(auth_router, prefix="/api/v1")
app.include_router(auth_router, prefix="", tags=["auth-compat"])