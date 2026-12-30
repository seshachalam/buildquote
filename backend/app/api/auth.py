import hmac

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.core.config import settings
from app.core.security import TOKEN_LIFETIME_HOURS, create_access_token, require_authenticated_user

router = APIRouter()


class LoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=100)
    password: str = Field(min_length=1, max_length=200)


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int


class AuthenticatedUserRead(BaseModel):
    username: str
    role: str = "admin"


@router.post("/login", response_model=LoginResponse)
def login(payload: LoginRequest) -> LoginResponse:
    username_matches = hmac.compare_digest(payload.username.encode("utf-8"), settings.admin_username.encode("utf-8"))
    password_matches = hmac.compare_digest(payload.password.encode("utf-8"), settings.admin_password.encode("utf-8"))
    if not (username_matches and password_matches):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid username or password")

    return LoginResponse(
        access_token=create_access_token(settings.admin_username),
        expires_in=TOKEN_LIFETIME_HOURS * 60 * 60,
    )


@router.get("/me", response_model=AuthenticatedUserRead)
def get_current_user(username: str = Depends(require_authenticated_user)) -> AuthenticatedUserRead:
    return AuthenticatedUserRead(username=username)
