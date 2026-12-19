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

EVENT_KEYWORDS = (
    "مهمونی", "مهمانی", "جشن", "تولد", "قرار", "دکتر", "ویزیت", "کلاس", "امتحان",
    "مصاحبه", "جلسه", "میتینگ", "شام", "ناهار", "سینما", "کافه", "سفر", "پرواز",
    "party", "meeting", "appointment", "dinner", "lunch", "event", "birthday",
    "exam", "interview", "doctor", "dentist", "flight", "coffee",
)
EVENING_KEYWORDS = (
    "مهمونی", "مهمانی", "جشن", "تولد", "شام", "شب", "عصر", "بعدازظهر", "بعد از ظهر",
    "غروب", "evening", "night", "party", "dinner", "tonight", "pm", "afternoon",
)
MORNING_KEYWORDS = ("صبح", "بامداد", "morning", "am")
NOON_KEYWORDS = ("ظهر", "ناهار", "noon", "lunch", "midday")

COLLOQUIAL_DURATIONS = [
    (r"(?:یک\s*ربع|ربع\s*ساعت|quarter\s*(?:of\s*)?(?:an\s*)?hour)", 15),
    (r"(?:نیم[\s\u200c]?ساعت|half\s*(?:an\s*)?hour)", 30),
    (r"(?:یک\s*ساعت\s*و\s*نیم|یه\s*ساعت\s*و\s*نیم|1\.5\s*(?:h|hr|hour|hours|ساعت))", 90),
    (r"(?:(?:یک|یه)\s*ساعت|an\s*hour|one\s*hour)", 60),
    (r"(?:دو\s*ساعت|two\s*hours)", 120),
    (r"(?:سه\s*ساعت|three\s*hours)", 180),
]

RELATIVE_DATE_RULES = [
    (r"(?:پس[\s\u200c]?فردا|day\s+after\s+tomorrow)", 2),
    (r"(?:فردا|\btomorrow\b)", 1),
    (r"(?:امروز|امشب|\btoday\b|\btonight\b)", 0),
]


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

    # 1. Weekday or relative date detection
    day_of_week = None
    matched_weekday_span = None
    relative_days = None
    matched_rel_span = None

    for pattern, delta in RELATIVE_DATE_RULES:
        m = re.search(pattern, lower)
        if m:
            relative_days = delta
            matched_rel_span = m.group(0)
            break

    for pattern, dow in WEEKDAY_MAP:
        m = re.search(pattern, lower)
        if m:
            day_of_week = dow
            matched_weekday_span = m.group(0)
            break

    # 2. Time / range detection
    start_time = None
    end_time = None
    duration = None
    matched_time_spans: list[str] = []
    is_evening = any(w in lower for w in EVENING_KEYWORDS)
    is_morning = any(w in lower for w in MORNING_KEYWORDS)
    is_noon = any(w in lower for w in NOON_KEYWORDS)

    range_match = re.search(
        r"(?:ساعت|از|at|from)?\s*(\d{1,2})(?::(\d{2}))?\s*(?:تا|to|-|–)\s*(\d{1,2})(?::(\d{2}))?(?:\s*(am|pm))?",
        lower,
    )
    if range_match:
        sh, sm = int(range_match.group(1)), int(range_match.group(2) or 0)
        eh, em = int(range_match.group(3)), int(range_match.group(4) or 0)
        ampm = range_match.group(5)
        if ampm == "pm" and eh < 12:
            eh += 12
            if sh < 12:
                sh += 12
        elif is_evening and not is_morning and sh < 12 and eh < 12:
            sh += 12
            eh += 12
        if 0 <= sh <= 23 and 0 <= eh <= 23 and (eh * 60 + em) > (sh * 60 + sm):
            start_time = _fmt_hhmm(sh, sm)
            end_time = _fmt_hhmm(eh, em)
            duration = (eh * 60 + em) - (sh * 60 + sm)
            matched_time_spans.append(range_match.group(0))
    else:
        hhmm_match = re.search(r"(?:ساعت|at)?\s*\b(\d{1,2}):(\d{2})\b(?:\s*(am|pm))?", lower)
        if hhmm_match:
            hh, mm = int(hhmm_match.group(1)), int(hhmm_match.group(2))
            if hhmm_match.group(3) == "pm" and hh < 12:
                hh += 12
            elif is_evening and not is_morning and hh < 12:
                hh += 12
            if 0 <= hh <= 23 and 0 <= mm <= 59:
                start_time = _fmt_hhmm(hh, mm)
                matched_time_spans.append(hhmm_match.group(0))
        else:
            # Single hour: "ساعت 6", "ساعت 10 صبح", "at 6pm", "6 عصر"
            single_hr = re.search(
                r"(?:(?:ساعت|at)\s*(\d{1,2})(?:\s*(am|pm))?|\b(\d{1,2})\s*(am|pm)\b)",
                lower,
            )
            if single_hr:
                hh = int(single_hr.group(1) or single_hr.group(3))
                ampm = single_hr.group(2) or single_hr.group(4)
                if ampm == "pm" and hh < 12:
                    hh += 12
                elif ampm == "am" and hh == 12:
                    hh = 0
                elif not ampm and is_evening and not is_morning and hh < 12:
                    hh += 12
                if 0 <= hh <= 23:
                    start_time = _fmt_hhmm(hh, 0)
                    matched_time_spans.append(single_hr.group(0))
            elif is_morning:
                start_time = "09:00"
            elif is_noon:
                start_time = "12:30"
            elif "بعدازظهر" in lower or "بعد از ظهر" in lower or "afternoon" in lower:
                start_time = "15:00"
            elif "عصر" in lower or "evening" in lower:
                start_time = "17:00"
            elif "شب" in lower or "امشب" in lower or "tonight" in lower or "night" in lower:
                start_time = "20:00"

    # 3. Duration detection (when not already derived from a range)
    matched_dur_span = None
    if duration is None:
        for pat, mins in COLLOQUIAL_DURATIONS:
            dm = re.search(pat, lower)
            if dm:
                duration = mins
                matched_dur_span = dm.group(0)
                break
    if duration is None:
        dur_match = re.search(r"(\d+)\s*(?:minutes|minute|mins|min|دقیقه|m\b)", lower)
        if dur_match:
            duration = int(dur_match.group(1))
            matched_dur_span = dur_match.group(0)
        else:
            hour_match = re.search(r"(\d+)\s*(?:hours|hour|hrs|hr|ساعت|h\b)", lower)
            if hour_match and not any(hour_match.group(0) in s for s in matched_time_spans):
                duration = int(hour_match.group(1)) * 60
                matched_dur_span = hour_match.group(0)

    if start_time and duration and not end_time:
        sh, sm = map(int, start_time.split(":"))
        total = min(23 * 60 + 59, sh * 60 + sm + duration)
        end_time = _fmt_hhmm(total // 60, total % 60)

    # 4. Destination routing (today | weekly | calendar_event)
    is_recurring = bool(re.search(r"(?:(?<!\S)(?:هر|هفتگی)(?!\S)|\b(?:every|weekly|recurring)\b)", lower))
    is_event = any(w in lower for w in EVENT_KEYWORDS)
    is_future_relative = relative_days is not None and relative_days > 0

    if is_recurring and day_of_week:
        destination = "weekly"
    elif day_of_week or is_future_relative or is_event:
        destination = "calendar_event"
    else:
        destination = "today"

    if day_of_week and destination == "calendar_event":
        target_date = _next_date_for_weekday(day_of_week)
    elif relative_days is not None and relative_days > 0:
        target_date = (datetime.now(timezone.utc) + timedelta(days=relative_days)).strftime("%Y-%m-%d")
    else:
        target_date = today_str

    is_urgent = bool(re.search(r"(?:(?<!\S)(?:فوری|مهم|ضرب‌الاجل|ضروری)(?!\S)|\b(?:urgent|important|asap)\b)", lower))

    # 5. Clean title (strip time/duration/weekday/filler words cleanly)
    cleaned = norm
    if matched_weekday_span:
        cleaned = re.sub(re.escape(matched_weekday_span), " ", cleaned, flags=re.IGNORECASE)
    if matched_rel_span:
        cleaned = re.sub(re.escape(matched_rel_span), " ", cleaned, flags=re.IGNORECASE)
    for sp in matched_time_spans:
        cleaned = re.sub(re.escape(sp), " ", cleaned, flags=re.IGNORECASE)
    if matched_dur_span:
        cleaned = re.sub(re.escape(matched_dur_span), " ", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\b(?:urgent|important|asap|at|for|weekly|every|am|pm)\b", " ", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"(?<!\S)(?:فوری|مهم|ضرب‌الاجل|ضروری|هفتگی|هر|ساعت|صبح|ظهر|عصر|شب|بعدازظهر|به\s*مدت|باید|برم|بام|تا)(?!\S)", " ", cleaned)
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
