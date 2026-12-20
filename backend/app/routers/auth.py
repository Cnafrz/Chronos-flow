import secrets
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from ..core.config import get_settings
from ..core.database import get_db
from ..core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    get_current_user,
    has_active_subscription,
    hash_password,
    verify_password,
)
from ..core.validators import (
    validate_display_name,
    validate_profile_picture,
    validate_username,
)
from ..models.models import User
from ..schemas.schemas import (
    ChangePasswordRequest,
    ForgotPasswordRequest,
    LoginRequest,
    RefreshRequest,
    RegisterRequest,
    ResetPasswordRequest,
    TokenResponse,
    UsernameAvailabilityResponse,
    UserOut,
    UserProfileUpdate,
)

router = APIRouter(prefix="/auth", tags=["auth"])


def _is_profile_completed(user: User) -> bool:
    name = (user.display_name or "").strip()
    return bool(user.username and len(name) >= 2 and name != "User")


def _to_user_out(user: User) -> UserOut:
    return UserOut(
        id=user.id,
        email=user.email,
        display_name=user.display_name,
        username=user.username,
        profile_picture=user.profile_picture or "",
        time_zone=user.time_zone,
        preferred_language=user.preferred_language,
        theme_preference=user.theme_preference,
        partner_id=user.partner_id,
        settings=user.settings or {},
        trial_ends_at=user.trial_ends_at,
        subscription_status=user.subscription_status,
        subscription_plan=user.subscription_plan,
        subscription_expires_at=user.subscription_expires_at,
        has_active_access=has_active_subscription(user),
        profile_completed=_is_profile_completed(user),
        must_change_password=bool(user.must_change_password),
        last_active_at=user.last_active_at,
    )


@router.get("/username-available", response_model=UsernameAvailabilityResponse)
def check_username_available(
    username: str = Query(..., min_length=1, max_length=64),
    exclude_user_id: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    try:
        normalized = validate_username(username)
    except ValueError as exc:
        return UsernameAvailabilityResponse(
            username=username.strip().lower(),
            valid=False,
            available=False,
            reason=str(exc),
        )

    query = db.query(User).filter(func.lower(User.username) == normalized)
    if exclude_user_id:
        query = query.filter(User.id != exclude_user_id)
    taken = query.first() is not None
    return UsernameAvailabilityResponse(
        username=normalized,
        valid=True,
        available=not taken,
        reason="This username is already taken" if taken else None,
    )


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    email = payload.email.lower().strip()
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already registered")

    clean_username = None
    if payload.username is not None and payload.username.strip() != "":
        try:
            clean_username = validate_username(payload.username)
        except ValueError as exc:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
        if db.query(User).filter(func.lower(User.username) == clean_username).first():
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="This username is already taken")

    clean_display_name = email.split("@")[0][:80]
    if payload.display_name is not None and payload.display_name.strip() != "":
        try:
            clean_display_name = validate_display_name(payload.display_name)
        except ValueError as exc:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    clean_picture = ""
    if payload.profile_picture:
        try:
            clean_picture = validate_profile_picture(payload.profile_picture)
        except ValueError as exc:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))

    settings = get_settings()
    now = datetime.now(timezone.utc)
    default_settings = {
        "notificationPreferences": {"desktop": True, "mobile": True, "email": False},
        "reminderDefaultTime": 30,
        "defaultCategories": ["personal", "work", "health"],
        "defaultFocusBehavior": "manual",
        "backgroundAnimationPreference": "subtle",
        "calendarSystem": "jalali",
    }

    user = User(
        email=email,
        password_hash=hash_password(payload.password),
        display_name=clean_display_name,
        username=clean_username,
        profile_picture=clean_picture,
        time_zone=payload.time_zone,
        preferred_language=payload.preferred_language,
        settings=default_settings,
        subscription_status="trial",
        subscription_plan="trial",
        trial_ends_at=now + timedelta(days=settings.TRIAL_DAYS),
        last_active_at=now,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    return TokenResponse(
        access_token=create_access_token(user.id),
        refresh_token=create_refresh_token(user.id),
        user=_to_user_out(user),
    )


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    email = payload.email.lower().strip()
    user = db.query(User).filter(User.email == email).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")

    user.last_active_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(user)

    return TokenResponse(
        access_token=create_access_token(user.id),
        refresh_token=create_refresh_token(user.id),
        user=_to_user_out(user),
    )


@router.post("/refresh", response_model=TokenResponse)
def refresh_tokens(payload: RefreshRequest, db: Session = Depends(get_db)):
    user_id = decode_token(payload.refresh_token, expected_type="refresh")
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")

    return TokenResponse(
        access_token=create_access_token(user.id),
        refresh_token=create_refresh_token(user.id),
        user=_to_user_out(user),
    )


@router.get("/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    current_user.last_active_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(current_user)
    return _to_user_out(current_user)


@router.patch("/me", response_model=UserOut)
def update_me(
    payload: UserProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.display_name is not None:
        try:
            current_user.display_name = validate_display_name(payload.display_name)
        except ValueError as exc:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
    if payload.username is not None:
        try:
            clean_username = validate_username(payload.username)
        except ValueError as exc:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
        conflict = (
            db.query(User)
            .filter(func.lower(User.username) == clean_username, User.id != current_user.id)
            .first()
        )
        if conflict:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="This username is already taken")
        current_user.username = clean_username
    if payload.profile_picture is not None:
        try:
            current_user.profile_picture = validate_profile_picture(payload.profile_picture)
        except ValueError as exc:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
    if payload.time_zone is not None:
        current_user.time_zone = payload.time_zone
    if payload.preferred_language is not None:
        current_user.preferred_language = payload.preferred_language
    if payload.theme_preference is not None:
        current_user.theme_preference = payload.theme_preference
    if payload.settings is not None:
        merged = dict(current_user.settings or {})
        merged.update(payload.settings)
        current_user.settings = merged

    current_user.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(current_user)
    return _to_user_out(current_user)


@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    email = payload.email.lower().strip()
    user = db.query(User).filter(User.email == email).first()
    if user:
        user.reset_token = secrets.token_urlsafe(32)
        user.reset_token_expires_at = datetime.now(timezone.utc) + timedelta(hours=1)
        db.commit()
    # Always return 200 to prevent email enumeration
    return {"message": "If an account exists for that email, a reset link has been prepared."}


@router.post("/reset-password")
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    now = datetime.now(timezone.utc)
    user = db.query(User).filter(User.reset_token == payload.token).first()
    if not user or not user.reset_token_expires_at:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired reset token")

    exp = user.reset_token_expires_at
    if exp.tzinfo is None:
        exp = exp.replace(tzinfo=timezone.utc)
    if exp < now:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Reset token expired")

    user.password_hash = hash_password(payload.new_password)
    user.reset_token = None
    user.reset_token_expires_at = None
    user.must_change_password = False
    db.commit()
    return {"message": "Password updated successfully"}


@router.post("/change-password", response_model=UserOut)
def change_password(
    payload: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Current password is incorrect")
    if payload.new_password == payload.current_password:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="New password must differ from current password")
    current_user.password_hash = hash_password(payload.new_password)
    current_user.must_change_password = False
    current_user.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(current_user)
    return _to_user_out(current_user)
