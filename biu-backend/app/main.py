from contextlib import asynccontextmanager
from pathlib import Path
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.api.v1.endpoints import beneficiaries, departments, field_odk, parastatals
from app.core.config import settings
from app.db.session import Base, engine
from app.models import beneficiary, department, field_odk as field_odk_models, parastatal  # noqa: F401


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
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
app.include_router(parastatals.router)
app.include_router(beneficiaries.router)
app.include_router(field_odk.router)


@app.get("/health")
def health_check():
    return {"status": "ok", "service": settings.APP_NAME}