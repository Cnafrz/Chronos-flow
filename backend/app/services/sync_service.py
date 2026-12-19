from datetime import datetime, timezone
from typing import Any

from sqlalchemy.orm import Session

from ..models.models import (
    CalendarEvent,
    Category,
    Goal,
    Notebook,
    Note,
    Task,
    Template,
)
from ..schemas.schemas import SyncMutation

MODEL_MAP = {
    "tasks": Task,
    "templates": Template,
    "categories": Category,
    "calendar_events": CalendarEvent,
    "goals": Goal,
    "notebooks": Notebook,
    "notes": Note,
}

ALLOWED_FIELDS = {
    "tasks": {
        "title", "type", "source", "date", "day_of_week", "category",
        "duration", "start_time", "end_time", "completed", "is_focus",
        "order", "visibility", "weekly_task_id", "template_id", "reaction", "priority",
    },
    "templates": {"title", "category", "duration", "visibility"},
    "categories": {"name", "color", "icon", "order"},
    "calendar_events": {"title", "date", "start_time", "end_time", "all_day", "color", "notes"},
    "goals": {"title", "description", "target_date", "progress", "completed", "category"},
    "notebooks": {"name"},
    "notes": {"notebook_id", "title", "content"},
}

CAMEL_TO_SNAKE = {
    "startTime": "start_time",
    "endTime": "end_time",
    "weeklyTaskId": "weekly_task_id",
    "templateId": "template_id",
    "allDay": "all_day",
    "targetDate": "target_date",
    "notebookId": "notebook_id",
}


def _normalize_dt(dt: datetime | None) -> datetime:
    if dt is None:
        return datetime.min.replace(tzinfo=timezone.utc)
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def _sanitize_data(entity: str, raw: dict[str, Any]) -> dict[str, Any]:
    allowed = ALLOWED_FIELDS[entity]
    cleaned: dict[str, Any] = {}
    for k, v in raw.items():
        snake = CAMEL_TO_SNAKE.get(k, k)
        if snake in allowed:
            cleaned[snake] = v
    return cleaned


def apply_mutations(
    db: Session,
    user_id: str,
    mutations: list[SyncMutation],
) -> tuple[list[str], list[dict[str, Any]], datetime]:
    """
    Applies offline client mutations using Last-Write-Wins (LWW) based on `updated_at`.
    Ownership is strictly enforced: users can only mutate records with owner_id == user_id.
    """
    applied: list[str] = []
    conflicts: list[dict[str, Any]] = []
    now = datetime.now(timezone.utc)

    for mut in mutations:
        model = MODEL_MAP[mut.entity]
        existing = db.query(model).filter(model.id == mut.id).first()
        client_ts = _normalize_dt(mut.client_updated_at)

        if existing is not None:
            if existing.owner_id != user_id:
                conflicts.append({
                    "id": mut.id,
                    "entity": mut.entity,
                    "reason": "forbidden",
                })
                continue

            server_ts = _normalize_dt(existing.updated_at)
            if client_ts < server_ts:
                conflicts.append({
                    "id": mut.id,
                    "entity": mut.entity,
                    "reason": "stale_client",
                    "server_updated_at": server_ts.isoformat(),
                })
                continue

            if mut.operation == "delete":
                existing.deleted_at = now
                existing.updated_at = client_ts if client_ts > server_ts else now
            else:
                updates = _sanitize_data(mut.entity, mut.data)
                for k, v in updates.items():
                    setattr(existing, k, v)
                existing.deleted_at = None
                existing.updated_at = client_ts if client_ts > server_ts else now
            applied.append(mut.id)
        else:
            if mut.operation == "delete":
                # Record doesn't exist on server; nothing to delete
                applied.append(mut.id)
                continue
            fields = _sanitize_data(mut.entity, mut.data)
            if mut.entity == "tasks" and "title" not in fields:
                fields["title"] = "Untitled"
            if mut.entity == "categories" and "name" not in fields:
                fields["name"] = "General"
            if mut.entity == "calendar_events":
                fields.setdefault("title", "Event")
                fields.setdefault("date", now.date().isoformat())
            if mut.entity == "goals" and "title" not in fields:
                fields["title"] = "Goal"
            if mut.entity == "notebooks" and "name" not in fields:
                fields["name"] = "Notebook"
            if mut.entity == "templates" and "title" not in fields:
                fields["title"] = "Template"

            obj = model(
                id=mut.id,
                owner_id=user_id,
                created_at=now,
                updated_at=client_ts if client_ts > datetime.min.replace(tzinfo=timezone.utc) else now,
                **fields,
            )
            db.add(obj)
            applied.append(mut.id)

    db.commit()
    return applied, conflicts, now


def serialize_row(obj: Any) -> dict[str, Any]:
    out = {}
    for col in obj.__table__.columns:
        val = getattr(obj, col.name)
        if isinstance(val, datetime):
            out[col.name] = val.isoformat()
        else:
            out[col.name] = val
    return out


def pull_changes(db: Session, user_id: str, since: datetime | None = None) -> dict[str, Any]:
    now = datetime.now(timezone.utc)
    result: dict[str, Any] = {"server_time": now}
    for entity, model in MODEL_MAP.items():
        q = db.query(model).filter(model.owner_id == user_id)
        if since is not None:
            q = q.filter(model.updated_at >= since)
        else:
            q = q.filter(model.deleted_at.is_(None))
        result[entity] = [serialize_row(row) for row in q.all()]
    return result
