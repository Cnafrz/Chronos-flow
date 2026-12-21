import secrets
import string
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from ..core.database import get_db
from ..core.rate_limit import get_client_ip, rate_limiter
from ..core.security import get_current_user

ALLOWED_REACTIONS = frozenset({"❤️", "👍", "🔥", "🎉", "👏", "💪", "✅", "⭐"})
INVITE_TTL_DAYS = 7
from ..models.models import PartnerInvite, Task, User
from ..schemas.schemas import (
    PartnerAcceptRequest,
    PartnerProfileOut,
    PartnerReactionRequest,
    PartnerTaskOut,
)

router = APIRouter(prefix="/partner", tags=["partner"])


def _generate_code(length: int = 6) -> str:
    alphabet = string.ascii_uppercase + string.digits
    return "".join(secrets.choice(alphabet) for _ in range(length))


@router.post("/invite")
def generate_invite(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.partner_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="You already have a partner linked")

    code = _generate_code()
    while db.query(PartnerInvite).filter(PartnerInvite.code == code).first():
        code = _generate_code()

    invite = PartnerInvite(code=code, sender_id=current_user.id, status="pending")
    db.add(invite)
    db.commit()
    return {"code": code}


@router.post("/accept")
def accept_invite(
    payload: PartnerAcceptRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rate_limiter.check(f"partner_accept_ip:{get_client_ip(request)}", limit=15, window_seconds=300)
    rate_limiter.check(f"partner_accept_user:{current_user.id}", limit=10, window_seconds=300)
    code = payload.code.strip().upper()
    invite = db.query(PartnerInvite).filter(PartnerInvite.code == code).first()
    if not invite:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invalid invite code")
    if invite.status != "pending":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Invite code already used")
    if invite.created_at:
        created = invite.created_at if invite.created_at.tzinfo else invite.created_at.replace(tzinfo=timezone.utc)
        if datetime.now(timezone.utc) - created > timedelta(days=INVITE_TTL_DAYS):
            raise HTTPException(status_code=status.HTTP_410_GONE, detail="Invite code has expired")
    if invite.sender_id == current_user.id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot use your own invite code")

    sender = db.query(User).filter(User.id == invite.sender_id).first()
    if not sender:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Partner account not found")
    if sender.partner_id or current_user.partner_id:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="One of the accounts is already linked")

    now = datetime.now(timezone.utc)
    sender.partner_id = current_user.id
    current_user.partner_id = sender.id
    invite.status = "accepted"
    invite.accepted_by = current_user.id
    invite.accepted_at = now
    db.commit()

    return {"partner_id": sender.id}


@router.post("/disconnect")
def disconnect_partner(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not current_user.partner_id:
        return {"disconnected": True}

    partner = db.query(User).filter(User.id == current_user.partner_id).first()
    if partner and partner.partner_id == current_user.id:
        partner.partner_id = None
    current_user.partner_id = None
    db.commit()
    return {"disconnected": True}


@router.get("/profile", response_model=PartnerProfileOut)
def get_partner_profile(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not current_user.partner_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No partner linked")

    partner = db.query(User).filter(User.id == current_user.partner_id).first()
    if not partner or partner.partner_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Partner link is not mutual")
    return partner


@router.get("/tasks", response_model=list[PartnerTaskOut])
def get_partner_tasks(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not current_user.partner_id:
        return []

    partner = db.query(User).filter(User.id == current_user.partner_id).first()
    if not partner or partner.partner_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Partner link is not mutual")

    # Strict privacy filter: NEVER expose tasks marked visibility == 'private'
    tasks = (
        db.query(Task)
        .filter(
            Task.owner_id == partner.id,
            Task.deleted_at.is_(None),
            Task.visibility != "private",
        )
        .all()
    )
    return tasks


@router.post("/tasks/{task_id}/reaction")
def react_to_partner_task(
    task_id: str,
    payload: PartnerReactionRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not current_user.partner_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="No partner linked")

    partner = db.query(User).filter(User.id == current_user.partner_id).first()
    if not partner or partner.partner_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Partner link is not mutual")

    if payload.emoji is not None and payload.emoji not in ALLOWED_REACTIONS:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Unsupported reaction")

    task = db.query(Task).filter(Task.id == task_id, Task.deleted_at.is_(None)).first()
    if not task or task.owner_id != current_user.partner_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Partner task not found")
    if task.visibility == "private":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Cannot react to private task")

    task.reaction = payload.emoji
    task.updated_at = datetime.now(timezone.utc)
    db.commit()
    return {"id": task.id, "reaction": task.reaction}
