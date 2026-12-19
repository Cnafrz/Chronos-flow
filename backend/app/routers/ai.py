from datetime import datetime, timezone

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..core.database import get_db
from ..core.security import get_current_user
from ..models.models import CalendarEvent, Category, Task, User
from ..schemas.schemas import (
    ParseTaskRequest,
    ParseTaskResponse,
    SuggestTodayResponse,
    WeeklySummaryResponse,
)
from ..services.ai_service import GeminiAIService
from ..services.analytics_service import (
    build_weekly_metrics,
    compute_free_slots,
    parse_hhmm,
    score_candidate_tasks,
)

router = APIRouter(prefix="/ai", tags=["ai"])


@router.post("/parse-task", response_model=ParseTaskResponse)
async def parse_task(
    payload: ParseTaskRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    cats = [
        c.name
        for c in db.query(Category)
        .filter(Category.owner_id == current_user.id, Category.deleted_at.is_(None))
        .all()
    ]
    result = await GeminiAIService.parse_natural_task(
        text=payload.text,
        default_date=payload.date,
        categories=cats or None,
    )
    return ParseTaskResponse(**result)


@router.get("/suggest-today", response_model=SuggestTodayResponse)
async def suggest_today(
    today: str | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    today_str = today or datetime.now(timezone.utc).strftime("%a %b %d %Y")
    tasks = (
        db.query(Task)
        .filter(Task.owner_id == current_user.id, Task.deleted_at.is_(None))
        .all()
    )
    events = (
        db.query(CalendarEvent)
        .filter(CalendarEvent.owner_id == current_user.id, CalendarEvent.deleted_at.is_(None))
        .all()
    )

    busy_intervals: list[tuple[int, int]] = []
    for t in tasks:
        if t.date == today_str and t.start_time:
            s = parse_hhmm(t.start_time)
            e = parse_hhmm(t.end_time) if t.end_time else (s + (t.duration or 30) if s is not None else None)
            if s is not None and e is not None:
                busy_intervals.append((s, e))

    for ev in events:
        if ev.date == today_str and not ev.all_day and ev.start_time:
            s = parse_hhmm(ev.start_time)
            e = parse_hhmm(ev.end_time) if ev.end_time else (s + 60 if s is not None else None)
            if s is not None and e is not None:
                busy_intervals.append((s, e))

    free_minutes, free_slots = compute_free_slots(busy_intervals)
    suggestions = score_candidate_tasks(tasks, today_str, free_minutes, free_slots)
    explanation, ai_used = await GeminiAIService.explain_today_suggestions(
        free_minutes=free_minutes,
        suggestions=suggestions,
        language=current_user.preferred_language or "fa-IR",
    )

    return SuggestTodayResponse(
        free_minutes=free_minutes,
        free_slots=free_slots,
        suggestions=suggestions,
        explanation=explanation,
        ai_used=ai_used,
    )


@router.get("/weekly-summary", response_model=WeeklySummaryResponse)
async def weekly_summary(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    tasks = (
        db.query(Task)
        .filter(Task.owner_id == current_user.id, Task.deleted_at.is_(None))
        .all()
    )
    metrics = build_weekly_metrics(tasks)
    summary_text, ai_used = await GeminiAIService.generate_weekly_summary(
        metrics=metrics,
        language=current_user.preferred_language or "fa-IR",
    )
    return WeeklySummaryResponse(
        **metrics,
        summary_text=summary_text,
        ai_used=ai_used,
    )
