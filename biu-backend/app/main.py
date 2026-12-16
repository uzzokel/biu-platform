from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.v1.endpoints import departments, field_odk
from app.core.config import settings
from app.db.session import Base, engine
from app.models import field_odk as field_odk_models  # noqa: F401

Base.metadata.create_all(bind=engine)

app = FastAPI(title=settings.APP_NAME)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(departments.router)
app.include_router(field_odk.router)


@app.get("/health")
def health_check():
    return {"status": "ok", "service": settings.APP_NAME}