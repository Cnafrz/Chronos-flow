import json
import re
from datetime import datetime, timezone
from typing import Any

import httpx

from ..core.config import get_settings


class GeminiAIService:
    """
    Google Gemini AI integration for:
      1. Natural language task parsing
      2. Explaining code-calculated task suggestions for today
      3. Generating weekly summary narratives
    Falls back cleanly to deterministic output when GEMINI_API_KEY is not configured.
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
            "generationConfig": {"temperature": 0.3},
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
            "Extract a structured task from the user input. Input may be Persian or English.\n"
            f"Default date: {today_str}\n"
            f"Available categories: {cat_list}\n"
            f"User input: {text}\n\n"
            "Return JSON with keys: title (string), date (string, keep default_date if today), "
            "start_time (HH:MM 24h or null), end_time (HH:MM 24h or null), "
            "duration (integer minutes or null), category (string or null), "
            "priority (1=low, 2=medium, 3=high), is_focus (boolean)."
        )

        raw = await cls._call_gemini(prompt, json_mode=True)
        if raw:
            try:
                parsed = json.loads(raw)
                if isinstance(parsed, dict) and parsed.get("title"):
                    return {
                        "title": str(parsed["title"]).strip(),
                        "date": str(parsed.get("date") or today_str),
                        "start_time": parsed.get("start_time"),
                        "end_time": parsed.get("end_time"),
                        "duration": parsed.get("duration"),
                        "category": parsed.get("category"),
                        "priority": int(parsed.get("priority") or 2),
                        "is_focus": bool(parsed.get("is_focus", False)),
                        "ai_used": True,
                    }
            except (json.JSONDecodeError, ValueError, TypeError):
                pass

        # Deterministic fallback parser
        time_match = re.search(r"\b(\d{1,2}):(\d{2})\b", text)
        start_time = None
        if time_match:
            hh, mm = int(time_match.group(1)), int(time_match.group(2))
            if 0 <= hh <= 23 and 0 <= mm <= 59:
                start_time = f"{hh:02d}:{mm:02d}"

        dur_match = re.search(r"(\d+)\s*(?:min|mins|minute|minutes|دقیقه)", text, re.IGNORECASE)
        duration = int(dur_match.group(1)) if dur_match else None

        hour_match = re.search(r"(\d+)\s*(?:h|hr|hour|hours|ساعت)", text, re.IGNORECASE)
        if not duration and hour_match:
            duration = int(hour_match.group(1)) * 60

        is_urgent = any(w in text.lower() for w in ("urgent", "important", "فوری", "مهم"))
        clean_title = re.sub(r"\b\d{1,2}:\d{2}\b", "", text).strip() or text.strip()

        return {
            "title": clean_title,
            "date": today_str,
            "start_time": start_time,
            "end_time": None,
            "duration": duration,
            "category": None,
            "priority": 3 if is_urgent else 2,
            "is_focus": is_urgent,
            "ai_used": False,
        }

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
