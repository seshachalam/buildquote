from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import model_validator


class Settings(BaseSettings):
    app_name: str = "BuildQuote"
    app_env: str = "development"
    database_url: str = "sqlite:///./buildquote.db"
    jwt_secret: str = "development-only-change-this-secret"
    admin_username: str = "admin"
    admin_password: str = "admin"
    storage_type: str = "local"
    frontend_origin: str | None = None

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    @model_validator(mode="after")
    def require_production_credentials(self):
        if self.app_env.lower() == "production":
            if self.admin_password == "admin" or len(self.admin_password) < 16:
                raise ValueError("Production ADMIN_PASSWORD must be at least 16 characters and not the local demo password")
            if self.jwt_secret == "development-only-change-this-secret" or len(self.jwt_secret) < 32:
                raise ValueError("Production JWT_SECRET must be a unique value of at least 32 characters")
        return self

settings = Settings()
