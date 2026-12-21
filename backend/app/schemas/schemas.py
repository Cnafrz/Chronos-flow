from datetime import datetime
from typing import Any, Literal, Optional
from pydantic import BaseModel, ConfigDict, EmailStr, Field


# ---- Auth & User ----
class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)
    display_name: Optional[str] = None
    username: Optional[str] = None
    profile_picture: Optional[str] = None
    time_zone: str = "Asia/Tehran"
    preferred_language: str = "fa-IR"


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class RefreshRequest(BaseModel):
    refresh_token: str


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str = Field(min_length=6, max_length=128)


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str = Field(min_length=8, max_length=128)


class UserProfileUpdate(BaseModel):
    display_name: Optional[str] = None
    username: Optional[str] = None
    profile_picture: Optional[str] = None
    time_zone: Optional[str] = None
    preferred_language: Optional[str] = None
    theme_preference: Optional[str] = None
    settings: Optional[dict[str, Any]] = None


class UsernameAvailabilityResponse(BaseModel):
    username: str
    valid: bool
    available: bool
    reason: Optional[str] = None


class UserOut(BaseModel):
    id: str
    email: EmailStr
    display_name: str
    username: Optional[str] = None
    profile_picture: str
    time_zone: str
    preferred_language: str
    theme_preference: str
    partner_id: Optional[str] = None
    settings: dict[str, Any] = Field(default_factory=dict)
    trial_ends_at: Optional[datetime] = None
    subscription_status: str
    subscription_plan: str
    subscription_expires_at: Optional[datetime] = None
    has_active_access: bool = True
    profile_completed: bool = False
    must_change_password: bool = False
    last_active_at: Optional[datetime] = None

    model_config = {"from_attributes": True}


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: UserOut


# ---- Partner (Strictly Filtered) ----
class PartnerProfileOut(BaseModel):
    id: str
    display_name: str
    username: Optional[str] = None
    profile_picture: str
    last_active_at: Optional[datetime] = None

    model_config = {"from_attributes": True}


class PartnerTaskOut(BaseModel):
    id: str
    title: str
    type: str
    date: Optional[str] = None
    day_of_week: Optional[str] = None
    category: Optional[str] = None
    duration: Optional[int] = None
    start_time: Optional[str] = None
    end_time: Optional[str] = None
    completed: bool
    is_focus: bool
    visibility: str
    reaction: Optional[str] = None
    updated_at: datetime

    model_config = {"from_attributes": True}


class PartnerAcceptRequest(BaseModel):
    code: str = Field(min_length=6, max_length=12)


class PartnerReactionRequest(BaseModel):
    emoji: Optional[str] = Field(default=None, max_length=16)


# ---- Offline Sync ----
EntityName = Literal[
    "tasks",
    "templates",
    "categories",
    "calendar_events",
    "goals",
    "notebooks",
    "notes",
]


class SyncMutation(BaseModel):
    entity: EntityName
    operation: Literal["upsert", "delete"]
    id: str
    client_updated_at: datetime
    data: dict[str, Any] = Field(default_factory=dict)


class SyncPushRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    mutations: list[SyncMutation] = Field(default_factory=list, max_length=200)


class SyncPushResult(BaseModel):
    applied: list[str]
    conflicts: list[dict[str, Any]]
    server_time: datetime


class SyncPullResponse(BaseModel):
    server_time: datetime
    tasks: list[dict[str, Any]]
    templates: list[dict[str, Any]]
    categories: list[dict[str, Any]]
    calendar_events: list[dict[str, Any]]
    goals: list[dict[str, Any]]
    notebooks: list[dict[str, Any]]
    notes: list[dict[str, Any]]


# ---- AI ----
class ParseTaskRequest(BaseModel):
    text: str = Field(min_length=1, max_length=500)
    date: Optional[str] = None


class ParseTaskResponse(BaseModel):
    title: str
    date: str
    start_time: Optional[str] = None
    end_time: Optional[str] = None
    duration: Optional[int] = None
    category: Optional[str] = None
    priority: int = 2
    is_focus: bool = False
    destination: Literal["today", "weekly", "calendar_event"] = "today"
    day_of_week: Optional[str] = None
    ai_used: bool = False


class SuggestedTaskItem(BaseModel):
    id: str
    title: str
    score: float
    reason_code: str
    duration: Optional[int] = None
    recommended_slot: Optional[str] = None


class SuggestTodayResponse(BaseModel):
    free_minutes: int
    free_slots: list[dict[str, str]]
    suggestions: list[SuggestedTaskItem]
    explanation: str
    ai_used: bool = False


class WeeklySummaryResponse(BaseModel):
    total_tasks: int
    completed_tasks: int
    completion_rate: float
    streak_days: int
    top_category: Optional[str] = None
    summary_text: str
    ai_used: bool = False


# ---- Subscription & Payment ----
class SubscriptionStatusOut(BaseModel):
    status: str
    plan: str
    trial_ends_at: Optional[datetime] = None
    expires_at: Optional[datetime] = None
    days_remaining: int
    has_active_access: bool
    provider: str


class CheckoutRequest(BaseModel):
    plan: Literal["monthly", "yearly"]
    provider: Optional[Literal["mock", "stripe", "zarinpal"]] = None


class CheckoutResponse(BaseModel):
    transaction_id: str
    provider: str
    checkout_url: str
    status: str
