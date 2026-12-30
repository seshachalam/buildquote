from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "BuildQuote"
    database_url: str = "sqlite:///./buildquote.db"
    jwt_secret: str = "change-me-in-development"
    storage_type: str = "local"
    frontend_origin: str | None = None

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


settings = Settings()
