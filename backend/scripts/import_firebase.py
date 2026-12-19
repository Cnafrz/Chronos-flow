"""
Import a verified Firebase export JSON into ChronosFlow SQLAlchemy database (PostgreSQL or SQLite).

Usage:
    python backend/scripts/import_firebase.py exports/sample-export.json
"""
import json
import secrets
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from app.core.database import Base, SessionLocal, engine
from app.core.security import hash_password
from app.models.models import (
    CalendarEvent,
    Category,
    Goal,
    Notebook,
    Note,
    PartnerInvite,
    Task,
    Template,
    User,
)


def parse_dt(raw: str | None) -> datetime:
    if not raw:
        return datetime.now(timezone.utc)
    try:
        return datetime.fromisoformat(raw.replace("Z", "+00:00"))
    except ValueError:
        return datetime.now(timezone.utc)


def import_export_file(path_str: str) -> dict[str, int]:
    data = json.loads(Path(path_str).read_text(encoding="utf-8"))
    cols = data.get("collections", {})
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    imported: dict[str, int] = {}

    try:
        # 1. Users (random one-time temporary password per user, never written to disk)
        u_count = 0
        generated_credentials: list[tuple[str, str]] = []
        for u in cols.get("users", []):
            if db.query(User).filter(User.id == u["id"]).first():
                continue
            temp_password = secrets.token_urlsafe(12)
            email = u.get("email") or f"{u['id']}@migrated.local"
            db.add(
                User(
                    id=u["id"],
                    email=email,
                    password_hash=hash_password(temp_password),
                    must_change_password=True,
                    display_name=u.get("displayName") or "User",
                    profile_picture=u.get("profilePicture") or "",
                    time_zone=u.get("timeZone") or "Asia/Tehran",
                    preferred_language=u.get("preferredLanguage") or "fa-IR",
                    theme_preference=u.get("themePreference") or "system",
                    partner_id=u.get("partner_id"),
                    settings=u.get("settings") or {},
                    trial_ends_at=datetime.now(timezone.utc) + timedelta(days=3),
                    subscription_status="trial",
                    subscription_plan="trial",
                    created_at=parse_dt(u.get("createdAt")),
                    updated_at=parse_dt(u.get("updatedAt")),
                )
            )
            generated_credentials.append((email, temp_password))
            u_count += 1
        imported["users"] = u_count

        # 2. Tasks
        t_count = 0
        skipped_tasks = 0
        for t in cols.get("tasks", []):
            if not t.get("owner_id"):
                skipped_tasks += 1
                continue
            if db.query(Task).filter(Task.id == t["id"]).first():
                continue
            db.add(
                Task(
                    id=t["id"],
                    owner_id=t["owner_id"],
                    title=t.get("title") or "Untitled",
                    type=t.get("type") or "instance",
                    source=t.get("source"),
                    date=t.get("date"),
                    day_of_week=t.get("day_of_week"),
                    category=t.get("category"),
                    duration=t.get("duration"),
                    start_time=t.get("startTime") or t.get("start_time"),
                    end_time=t.get("endTime") or t.get("end_time"),
                    completed=bool(t.get("completed", False)),
                    is_focus=bool(t.get("is_focus", False)),
                    order=int(t.get("order") or 0),
                    visibility=t.get("visibility") or "private",
                    weekly_task_id=t.get("weeklyTaskId") or t.get("weekly_task_id"),
                    template_id=t.get("templateId") or t.get("template_id"),
                    reaction=t.get("reaction"),
                    created_at=parse_dt(t.get("createdAt")),
                    updated_at=parse_dt(t.get("updatedAt")),
                )
            )
            t_count += 1
        imported["tasks"] = t_count
        if skipped_tasks:
            imported["tasks_skipped_no_owner"] = skipped_tasks

        # 3. Categories, Templates, Events, Goals, Notebooks, Notes
        for key, model_cls, mapper in [
            ("categories", Category, lambda x: {"name": x.get("name", "General"), "color": x.get("color", "#3b82f6"), "icon": x.get("icon", "tag"), "order": int(x.get("order") or 0)}),
            ("templates", Template, lambda x: {"title": x.get("title", "Template"), "category": x.get("category"), "duration": x.get("duration"), "visibility": x.get("visibility", "private")}),
            ("calendarEvents", CalendarEvent, lambda x: {"title": x.get("title", "Event"), "date": x.get("date", ""), "start_time": x.get("startTime") or x.get("start_time"), "end_time": x.get("endTime") or x.get("end_time"), "all_day": bool(x.get("allDay", False)), "color": x.get("color"), "notes": x.get("notes")}),
            ("goals", Goal, lambda x: {"title": x.get("title", "Goal"), "description": x.get("description"), "target_date": x.get("targetDate") or x.get("target_date"), "progress": int(x.get("progress") or 0), "completed": bool(x.get("completed", False)), "category": x.get("category")}),
            ("notebooks", Notebook, lambda x: {"name": x.get("name", "Notebook")}),
            ("notes", Note, lambda x: {"notebook_id": x.get("notebookId") or x.get("notebook_id"), "title": x.get("title", ""), "content": x.get("content", "")}),
        ]:
            cnt = 0
            for item in cols.get(key, []):
                if not item.get("owner_id"):
                    continue
                if db.query(model_cls).filter(model_cls.id == item["id"]).first():
                    continue
                db.add(model_cls(id=item["id"], owner_id=item["owner_id"], **mapper(item)))
                cnt += 1
            imported[key] = cnt

        # 4. Partner invites
        inv_cnt = 0
        for inv in cols.get("partner_invites", []):
            code = inv.get("code") or inv.get("id")
            if not code or not inv.get("sender_id") or db.query(PartnerInvite).filter(PartnerInvite.code == code).first():
                continue
            db.add(
                PartnerInvite(
                    code=code,
                    sender_id=inv["sender_id"],
                    status=inv.get("status", "pending"),
                    accepted_by=inv.get("accepted_by"),
                )
            )
            inv_cnt += 1
        imported["partner_invites"] = inv_cnt

        db.commit()
        if generated_credentials:
            print("\n=== ONE-TIME TEMPORARY PASSWORDS (SHOWN ONCE, NOT SAVED TO DISK) ===")
            for email, temp_pw in generated_credentials:
                print(f"  {email} -> {temp_pw}")
            print("Users will be required to change their password on first login.\n")
    finally:
        db.close()

    return imported


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python backend/scripts/import_firebase.py <export.json>")
        sys.exit(1)
    summary = import_export_file(sys.argv[1])
    print("Imported into database:", summary)
