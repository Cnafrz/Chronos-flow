import json
import re
from datetime import datetime, timedelta, timezone
from typing import Any

import httpx

from ..core.config import get_settings

PERSIAN_DIGITS = str.maketrans("۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩", "01234567890123456789")

WEEKDAY_MAP = [
    (r"(?:پنج[\s\u200c]?شنبه|5[\s\u200c]?شنبه|thursday|\bthu\b)", "thursday"),
    (r"(?:سه[\s\u200c]?شنبه|3[\s\u200c]?شنبه|tuesday|\btue\b)", "tuesday"),
    (r"(?:چهار[\s\u200c]?شنبه|4[\s\u200c]?شنبه|wednesday|\bwed\b)", "wednesday"),
    (r"(?:یک[\s\u200c]?شنبه|1[\s\u200c]?شنبه|sunday|\bsun\b)", "sunday"),
    (r"(?:دو[\s\u200c]?شنبه|2[\s\u200c]?شنبه|monday|\bmon\b)", "monday"),
    (r"(?:جمعه|friday|\bfri\b)", "friday"),
    (r"(?:شنبه|saturday|\bsat\b)", "saturday"),
]

PYTHON_WEEKDAY = {
    "monday": 0,
    "tuesday": 1,
    "wednesday": 2,
    "thursday": 3,
    "friday": 4,
    "saturday": 5,
    "sunday": 6,
}

RECURRING_KEYWORDS = ("هر ", "هفتگی", "every ", "weekly", "recurring")
EVENT_KEYWORDS = ("مهمونی", "مهمانی", "جشن", "تولد", "قرار", "دکتر", "party", "meeting", "appointment", "dinner", "event")
EVENING_KEYWORDS = ("مهمونی", "مهمانی", "جشن", "تولد", "شام", "شب", "عصر", "evening", "night", "party", "dinner")
URGENT_KEYWORDS = ("urgent", "important", "فوری", "مهم")


def _next_date_for_weekday(target_dow: str) -> str:
    now = datetime.now(timezone.utc)
    target_idx = PYTHON_WEEKDAY[target_dow]
    delta = (target_idx - now.weekday()) % 7
    target_date = now + timedelta(days=delta)
    return target_date.strftime("%Y-%m-%d")


def _fmt_hhmm(hour: int, minute: int = 0) -> str:
    return f"{max(0, min(23, hour)):02d}:{max(0, min(59, minute)):02d}"


def _parse_deterministic(text: str, today_str: str) -> dict[str, Any]:
    norm = text.translate(PERSIAN_DIGITS)
    lower = norm.lower()

    # 1. Weekday detection
    day_of_week = None
    matched_weekday_span = None
    for pattern, dow in WEEKDAY_MAP:
        m = re.search(pattern, lower)
        if m:
            day_of_week = dow
            matched_weekday_span = m.group(0)
            break

    # 2. Time range detection (e.g. "ساعت 6 تا 9", "14:30-16:00", "14:30 تا 16:00", "6 to 9")
    start_time = None
    end_time = None
    duration = None
    is_evening = any(w in lower for w in EVENING_KEYWORDS)

    range_match = re.search(
        r"(?:ساعت|از|at|from)?\s*(\d{1,2})(?::(\d{2}))?\s*(?:تا|to|-|–)\s*(\d{1,2})(?::(\d{2}))?",
        lower,
    )
    if range_match:
        sh, sm = int(range_match.group(1)), int(range_match.group(2) or 0)
        eh, em = int(range_match.group(3)), int(range_match.group(4) or 0)
        if is_evening and sh < 12 and eh < 12:
            sh += 12
            eh += 12
        if 0 <= sh <= 23 and 0 <= eh <= 23 and (eh * 60 + em) > (sh * 60 + sm):
            start_time = _fmt_hhmm(sh, sm)
            end_time = _fmt_hhmm(eh, em)
            duration = (eh * 60 + em) - (sh * 60 + sm)
    else:
        single_match = re.search(r"(?:ساعت|at)?\s*\b(\d{1,2}):(\d{2})\b", lower)
        if single_match:
            hh, mm = int(single_match.group(1)), int(single_match.group(2))
            if 0 <= hh <= 23 and 0 <= mm <= 59:
                start_time = _fmt_hhmm(hh, mm)

    # 3. Duration detection (when not already derived from a range)
    if duration is None:
        dur_match = re.search(r"(\d+)\s*(?:min|mins|minute|minutes|m|دقیقه)", lower)
        if dur_match:
            duration = int(dur_match.group(1))
        else:
            hour_match = re.search(r"(\d+)\s*(?:h|hr|hour|hours|ساعت)", lower)
            if hour_match:
                duration = int(hour_match.group(1)) * 60

    if start_time and duration and not end_time:
        sh, sm = map(int, start_time.split(":"))
        total = min(23 * 60 + 59, sh * 60 + sm + duration)
        end_time = _fmt_hhmm(total // 60, total % 60)

    # 4. Destination routing (today | weekly | calendar_event)
    is_recurring = bool(re.search(r"(?:(?<!\S)(?:هر|هفتگی)(?!\S)|\b(?:every|weekly|recurring)\b)", lower))
    is_event = any(w in lower for w in EVENT_KEYWORDS)
    if is_recurring and day_of_week:
        destination = "weekly"
    elif day_of_week or is_event:
        destination = "calendar_event"
    else:
        destination = "today"

    target_date = _next_date_for_weekday(day_of_week) if (day_of_week and destination == "calendar_event") else today_str
    is_urgent = bool(re.search(r"(?:(?<!\S)(?:فوری|مهم)(?!\S)|\b(?:urgent|important)\b)", lower))

    # 5. Clean title (strip time/duration/weekday/filler words cleanly)
    cleaned = norm
    if matched_weekday_span:
        cleaned = re.sub(re.escape(matched_weekday_span), " ", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"(?:ساعت|از|at|from)?\s*\d{1,2}(?::\d{2})?\s*(?:تا|to|-|–)\s*\d{1,2}(?::\d{2})?", " ", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"(?:ساعت|at)?\s*\b\d{1,2}:\d{2}\b", " ", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"(?:به مدت|for)?\s*\d+\s*(?:min|mins|minute|minutes|m|h|hr|hour|hours|دقیقه|ساعت)\b", " ", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\b(?:urgent|important|at|for|weekly|every)\b", " ", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"(?<!\S)(?:فوری|مهم|هفتگی|هر)(?!\S)", " ", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip(" -–،,.")
    if not cleaned:
        cleaned = text.strip()

    return {
        "title": cleaned,
        "date": target_date,
        "start_time": start_time,
        "end_time": end_time,
        "duration": duration,
        "category": None,
        "priority": 3 if is_urgent else 2,
        "is_focus": is_urgent,
        "destination": destination,
        "day_of_week": day_of_week,
        "ai_used": False,
    }


class GeminiAIService:
    """
    Google Gemini AI integration for:
      1. Natural language task / weekly / event parsing & smart routing
      2. Explaining code-calculated task suggestions for today
      3. Generating weekly summary narratives
    Falls back cleanly to deterministic parser when GEMINI_API_KEY is not configured.
    """

    @staticmethod
    async def _call_gemini(prompt: str, json_mode: bool = False) -> str | None:
        settings = get_settings()
        if not settings.GEMINI_API_KEY:
            return None

        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{settings.GEMINI_MODEL}:generateContent?key={settings.GEMINI_API_KEY}"
        )
        body: dict[str, Any] = {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {"temperature": 0.2},
        }
        if json_mode:
            body["generationConfig"]["responseMimeType"] = "application/json"

        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                resp = await client.post(url, json=body)
                resp.raise_for_status()
                data = resp.json()
                return data["candidates"][0]["content"]["parts"][0]["text"]
        except Exception:
            return None

    @classmethod
    async def parse_natural_task(
        cls,
        text: str,
        default_date: str | None = None,
        categories: list[str] | None = None,
    ) -> dict[str, Any]:
        today_str = default_date or datetime.now(timezone.utc).strftime("%a %b %d %Y")
        cat_list = ", ".join(categories or ["personal", "work", "health"])
        prompt = (
            "Extract a structured task or event from the user input (Persian or English).\n"
            f"Default date: {today_str}\n"
            f"Available categories: {cat_list}\n"
            f"User input: {text}\n\n"
            "Return JSON with keys:\n"
            "- title (clean string without time/duration/weekday words)\n"
            "- date (YYYY-MM-DD for future calendar event, or default_date for today)\n"
            "- start_time (HH:MM 24h or null)\n"
            "- end_time (HH:MM 24h or null)\n"
            "- duration (integer minutes or null)\n"
            "- category (string or null)\n"
            "- priority (1=low, 2=medium, 3=high)\n"
            "- is_focus (boolean)\n"
            "- destination ('today' | 'weekly' | 'calendar_event'; use 'weekly' for recurring habits on a weekday, "
            "'calendar_event' for one-off events on a future weekday/date like a party or appointment, otherwise 'today')\n"
            "- day_of_week ('saturday'|'sunday'|'monday'|'tuesday'|'wednesday'|'thursday'|'friday' or null)."
        )

        raw = await cls._call_gemini(prompt, json_mode=True)
        if raw:
            try:
                parsed = json.loads(raw)
                if isinstance(parsed, dict) and parsed.get("title"):
                    dest = parsed.get("destination")
                    if dest not in ("today", "weekly", "calendar_event"):
                        dest = "today"
                    return {
                        "title": str(parsed["title"]).strip(),
                        "date": str(parsed.get("date") or today_str),
                        "start_time": parsed.get("start_time"),
                        "end_time": parsed.get("end_time"),
                        "duration": parsed.get("duration"),
                        "category": parsed.get("category"),
                        "priority": int(parsed.get("priority") or 2),
                        "is_focus": bool(parsed.get("is_focus", False)),
                        "destination": dest,
                        "day_of_week": parsed.get("day_of_week"),
                        "ai_used": True,
                    }
            except (json.JSONDecodeError, ValueError, TypeError):
                pass

        return _parse_deterministic(text, today_str)

    @classmethod
    async def explain_today_suggestions(
        cls,
        free_minutes: int,
        suggestions: list[dict[str, Any]],
        language: str = "fa-IR",
    ) -> tuple[str, bool]:
        if not suggestions:
            msg = (
                "امروز تسک معلقی نداری! وقت خوبیه برای برنامه‌ریزی یا استراحت."
                if language.startswith("fa")
                else "You have no pending tasks today. Great time to plan ahead or recharge."
            )
            return msg, False

        prompt = (
            f"You are a calm productivity coach. Language: {language}.\n"
            f"The user has {free_minutes} free minutes today.\n"
            f"Code-selected top tasks (in priority order): {json.dumps(suggestions, ensure_ascii=False)}\n"
            "Write a concise 2-3 sentence explanation of why these tasks fit today's free slots and priorities. "
            "Do not invent tasks not in the list."
        )
        raw = await cls._call_gemini(prompt, json_mode=False)
        if raw:
            return raw.strip(), True

        top_titles = "، ".join(s["title"] for s in suggestions[:3])
        if language.startswith("fa"):
            return (
                f"امروز حدود {free_minutes} دقیقه زمان آزاد داری. بر اساس اولویت، سابقه تکمیل و زمان خالی، "
                f"بهترین انتخاب‌ها برای شروع: {top_titles}."
            ), False
        return (
            f"You have ~{free_minutes} minutes of free time today. Based on priority, completion history, "
            f"and available slots, focus on: {top_titles}."
        ), False

    @classmethod
    async def generate_weekly_summary(
        cls,
        metrics: dict[str, Any],
        language: str = "fa-IR",
    ) -> tuple[str, bool]:
        prompt = (
            f"You are a supportive productivity assistant. Language: {language}.\n"
            f"Weekly metrics: {json.dumps(metrics, ensure_ascii=False)}\n"
            "Write a concise 3-sentence weekly review highlighting wins, streak, and one gentle suggestion for next week."
        )
        raw = await cls._call_gemini(prompt, json_mode=False)
        if raw:
            return raw.strip(), True

        if language.startswith("fa"):
            return (
                f"در این هفته {metrics['completed_tasks']} از {metrics['total_tasks']} تسک را تکمیل کردی "
                f"({metrics['completion_rate']}٪) و استریک فعلی تو {metrics['streak_days']} روز است. "
                f"ادامه دادن به کارهای کوچک و منظم بهترین مسیر برای هفته‌ی آینده است."
            ), False
        return (
            f"This week you completed {metrics['completed_tasks']} of {metrics['total_tasks']} tasks "
            f"({metrics['completion_rate']}%) with a {metrics['streak_days']}-day streak. "
            "Keep protecting your focus blocks next week."
        ), False
