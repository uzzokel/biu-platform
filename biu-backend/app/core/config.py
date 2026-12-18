from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    APP_NAME: str = "Organization A - BIU API"
    DATABASE_URL: str = "sqlite:///./biu_dev.db"
    CORS_ORIGINS: list[str] = ["http://localhost:3000"]

    # External Parastatals / CAC Verification API (optional)
    PARASTATAL_LOOKUP_URL: str = ""
    PARASTATAL_LOOKUP_API_KEY: str = ""
    PARASTATAL_LOOKUP_TIMEOUT: float = 6.0
    PARASTATAL_LOOKUP_USE_PLACEHOLDERS: bool = True

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


settings = Settings()