from datetime import datetime, timedelta, timezone
from typing import Any


def parse_hhmm(value: str | None) -> int | None:
    if not value or ":" not in value:
        return None
    try:
        h, m = value.strip().split(":", 1)
        hh, mm = int(h), int(m)
        if 0 <= hh <= 23 and 0 <= mm <= 59:
            return hh * 60 + mm
    except ValueError:
        return None
    return None


def format_hhmm(minutes: int) -> str:
    hh = max(0, min(23, minutes // 60))
    mm = max(0, min(59, minutes % 60))
    return f"{hh:02d}:{mm:02d}"


def calculate_streak(tasks: list[Any], reference_date: datetime | None = None) -> int:
    """
    Calculates consecutive days (ending today or yesterday) with at least one completed task.
    Works with both JS `toDateString()` format (e.g., 'Sat Dec 19 2026') and ISO 'YYYY-MM-DD'.
    """
    completed_dates: set[str] = set()
    for t in tasks:
        if not getattr(t, "completed", False):
            continue
        raw_date = getattr(t, "date", None)
        if not raw_date:
            continue
        parsed = parse_flexible_date(raw_date)
        if parsed:
            completed_dates.add(parsed.strftime("%Y-%m-%d"))

    if not completed_dates:
        return 0

    today = (reference_date or datetime.now(timezone.utc)).date()
    cursor = today
    if cursor.strftime("%Y-%m-%d") not in completed_dates:
        yesterday = today - timedelta(days=1)
        if yesterday.strftime("%Y-%m-%d") not in completed_dates:
            return 0
        cursor = yesterday

    streak = 0
    while cursor.strftime("%Y-%m-%d") in completed_dates:
        streak += 1
        cursor -= timedelta(days=1)
    return streak


def parse_flexible_date(raw: str | None) -> datetime | None:
    if not raw:
        return None
    raw = raw.strip()
    for fmt in ("%Y-%m-%d", "%a %b %d %Y"):
        try:
            return datetime.strptime(raw, fmt)
        except ValueError:
            continue
    try:
        return datetime.fromisoformat(raw.replace("Z", "+00:00"))
    except ValueError:
        return None


def compute_free_slots(
    timed_items: list[tuple[int, int]],
    day_start: int = 8 * 60,
    day_end: int = 22 * 60,
) -> tuple[int, list[dict[str, str]]]:
    """
    Given busy intervals [(start_min, end_min)], merges overlaps and returns
    (total_free_minutes, [{"start": "HH:MM", "end": "HH:MM"}, ...]).
    """
    clipped = sorted(
        (max(day_start, s), min(day_end, e))
        for s, e in timed_items
        if e > day_start and s < day_end and e > s
    )
    merged: list[tuple[int, int]] = []
    for s, e in clipped:
        if not merged or s > merged[-1][1]:
            merged.append((s, e))
        else:
            merged[-1] = (merged[-1][0], max(merged[-1][1], e))

    slots: list[dict[str, str]] = []
    cursor = day_start
    total_free = 0
    for s, e in merged:
        if s > cursor:
            slots.append({"start": format_hhmm(cursor), "end": format_hhmm(s)})
            total_free += s - cursor
        cursor = max(cursor, e)
    if cursor < day_end:
        slots.append({"start": format_hhmm(cursor), "end": format_hhmm(day_end)})
        total_free += day_end - cursor

    return total_free, slots


def score_candidate_tasks(
    all_tasks: list[Any],
    today_str: str,
    free_minutes: int,
    free_slots: list[dict[str, str]],
    limit: int = 5,
) -> list[dict[str, Any]]:
    """
    Deterministic scoring of pending tasks/templates based on priority, focus flag,
    historical completion frequency of same title/category, and fit within free time.
    """
    # Historical completion count by normalized title
    completion_history: dict[str, int] = {}
    for t in all_tasks:
        if getattr(t, "completed", False):
            key = (getattr(t, "title", "") or "").strip().lower()
            completion_history[key] = completion_history.get(key, 0) + 1

    candidates = [
        t
        for t in all_tasks
        if not getattr(t, "completed", False)
        and getattr(t, "deleted_at", None) is None
        and getattr(t, "type", "instance") == "instance"
    ]

    scored = []
    for t in candidates:
        title = getattr(t, "title", "")
        priority = getattr(t, "priority", 2) or 2
        is_focus = bool(getattr(t, "is_focus", False))
        duration = getattr(t, "duration", None) or 30
        t_date = getattr(t, "date", None)
        hist_count = completion_history.get(title.strip().lower(), 0)

        score = priority * 25.0
        reason_code = "priority"
        if is_focus:
            score += 30.0
            reason_code = "focus"
        if t_date == today_str:
            score += 20.0
        if duration <= free_minutes:
            score += 15.0
        else:
            score -= 20.0
        if hist_count > 0:
            score += min(hist_count * 3.0, 15.0)
            if reason_code == "priority" and hist_count >= 3:
                reason_code = "habit_momentum"

        recommended_slot = None
        for slot in free_slots:
            s_min = parse_hhmm(slot["start"])
            e_min = parse_hhmm(slot["end"])
            if s_min is not None and e_min is not None and (e_min - s_min) >= duration:
                recommended_slot = f"{slot['start']}-{format_hhmm(s_min + duration)}"
                break

        scored.append(
            {
                "id": t.id,
                "title": title,
                "score": round(score, 1),
                "reason_code": reason_code,
                "duration": duration,
                "recommended_slot": recommended_slot,
            }
        )

    scored.sort(key=lambda x: x["score"], reverse=True)
    return scored[:limit]


def build_weekly_metrics(tasks: list[Any], reference_date: datetime | None = None) -> dict[str, Any]:
    now = reference_date or datetime.now(timezone.utc)
    week_ago = (now - timedelta(days=6)).date()
    today = now.date()

    weekly_tasks = []
    category_counts: dict[str, int] = {}
    for t in tasks:
        if getattr(t, "deleted_at", None) is not None:
            continue
        if getattr(t, "type", "instance") != "instance":
            continue
        d = parse_flexible_date(getattr(t, "date", None))
        if d and week_ago <= d.date() <= today:
            weekly_tasks.append(t)
            if getattr(t, "completed", False) and getattr(t, "category", None):
                cat = t.category
                category_counts[cat] = category_counts.get(cat, 0) + 1

    total = len(weekly_tasks)
    completed = sum(1 for t in weekly_tasks if getattr(t, "completed", False))
    rate = round((completed / total) * 100.0, 1) if total > 0 else 0.0
    top_cat = max(category_counts, key=category_counts.get) if category_counts else None
    streak = calculate_streak(tasks, now)

    return {
        "total_tasks": total,
        "completed_tasks": completed,
        "completion_rate": rate,
        "streak_days": streak,
        "top_category": top_cat,
    }
