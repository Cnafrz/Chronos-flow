from datetime import datetime, timezone
from typing import Any, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from ..core.database import get_db
from ..core.security import get_current_user
from ..models.models import User
from ..schemas.schemas import EntityName, SyncPullResponse, SyncPushRequest, SyncPushResult
from ..services.sync_service import (
    MODEL_MAP,
    _sanitize_data,
    apply_mutations,
    pull_changes,
    serialize_row,
)

router = APIRouter(tags=["data-and-sync"])


@router.post("/sync/push", response_model=SyncPushResult)
def sync_push(
    payload: SyncPushRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    applied, conflicts, server_time = apply_mutations(db, current_user.id, payload.mutations)
    return SyncPushResult(applied=applied, conflicts=conflicts, server_time=server_time)


@router.get("/sync/pull", response_model=SyncPullResponse)
def sync_pull(
    since: Optional[datetime] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return pull_changes(db, current_user.id, since=since)


@router.get("/entities/{entity}")
def list_entities(
    entity: EntityName,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    model = MODEL_MAP[entity]
    rows = (
        db.query(model)
        .filter(model.owner_id == current_user.id, model.deleted_at.is_(None))
        .all()
    )
    return [serialize_row(r) for r in rows]


@router.put("/entities/{entity}/{item_id}")
def upsert_entity(
    entity: EntityName,
    item_id: str,
    payload: dict[str, Any],
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    model = MODEL_MAP[entity]
    existing = db.query(model).filter(model.id == item_id).first()
    now = datetime.now(timezone.utc)
    fields = _sanitize_data(entity, payload)

    if existing:
        if existing.owner_id != current_user.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized")
        for k, v in fields.items():
            setattr(existing, k, v)
        existing.deleted_at = None
        existing.updated_at = now
        db.commit()
        db.refresh(existing)
        return serialize_row(existing)

    obj = model(id=item_id, owner_id=current_user.id, created_at=now, updated_at=now, **fields)
    db.add(obj)
    db.commit()
    db.refresh(obj)
    return serialize_row(obj)


@router.delete("/entities/{entity}/{item_id}")
def delete_entity(
    entity: EntityName,
    item_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    model = MODEL_MAP[entity]
    existing = db.query(model).filter(model.id == item_id).first()
    if not existing:
        return {"deleted": True}
    if existing.owner_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized")

    now = datetime.now(timezone.utc)
    existing.deleted_at = now
    existing.updated_at = now
    db.commit()
    return {"deleted": True, "id": item_id}
