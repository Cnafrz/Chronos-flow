from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from ..core.config import get_settings
from ..core.database import get_db
from ..core.security import get_current_user, has_active_subscription
from ..models.models import PaymentTransaction, User
from ..schemas.schemas import CheckoutRequest, CheckoutResponse, SubscriptionStatusOut
from ..services.payment_service import PLAN_PRICING, get_payment_provider

router = APIRouter(prefix="/subscriptions", tags=["subscriptions"])


@router.get("/status", response_model=SubscriptionStatusOut)
def get_subscription_status(current_user: User = Depends(get_current_user)):
    settings = get_settings()
    now = datetime.now(timezone.utc)
    target_end = (
        current_user.subscription_expires_at
        if current_user.subscription_status == "active"
        else current_user.trial_ends_at
    )
    days_remaining = 0
    if target_end is not None:
        dt = target_end if target_end.tzinfo else target_end.replace(tzinfo=timezone.utc)
        days_remaining = max(0, (dt - now).days + (1 if (dt - now).seconds > 0 and dt > now else 0))

    return SubscriptionStatusOut(
        status=current_user.subscription_status,
        plan=current_user.subscription_plan,
        trial_ends_at=current_user.trial_ends_at,
        expires_at=current_user.subscription_expires_at,
        days_remaining=days_remaining,
        has_active_access=has_active_subscription(current_user),
        provider=settings.PAYMENT_PROVIDER,
    )


@router.post("/checkout", response_model=CheckoutResponse)
async def create_checkout(
    payload: CheckoutRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    settings = get_settings()
    try:
        provider = get_payment_provider(payload.provider)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    tx = PaymentTransaction(
        user_id=current_user.id,
        provider=provider.name,
        plan=payload.plan,
        amount=0,
        currency="USD",
        status="pending",
    )
    db.add(tx)
    db.flush()

    callback_url = f"{settings.APP_BASE_URL}/#/settings"
    try:
        session = await provider.create_checkout(
            transaction_id=tx.id,
            plan=payload.plan,
            user_email=current_user.email,
            callback_url=callback_url,
        )
    except ValueError as exc:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    tx.provider_ref = session.provider_ref
    tx.checkout_url = session.checkout_url
    tx.amount = session.amount
    tx.currency = session.currency
    db.commit()

    return CheckoutResponse(
        transaction_id=tx.id,
        provider=provider.name,
        checkout_url=session.checkout_url,
        status=tx.status,
    )


@router.post("/verify")
async def verify_checkout(
    transaction_id: str = Query(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    tx = (
        db.query(PaymentTransaction)
        .filter(PaymentTransaction.id == transaction_id, PaymentTransaction.user_id == current_user.id)
        .first()
    )
    if not tx:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Transaction not found")

    if tx.status == "paid":
        return {"verified": True, "plan": tx.plan}

    provider = get_payment_provider(tx.provider)
    ok = await provider.verify_payment(tx.provider_ref or "", tx.amount)
    if not ok:
        tx.status = "failed"
        db.commit()
        raise HTTPException(status_code=status.HTTP_402_PAYMENT_REQUIRED, detail="Payment verification failed")

    now = datetime.now(timezone.utc)
    days = PLAN_PRICING[tx.plan]["days"]
    tx.status = "paid"
    current_user.subscription_status = "active"
    current_user.subscription_plan = tx.plan
    current_user.subscription_expires_at = now + timedelta(days=days)
    db.commit()

    return {
        "verified": True,
        "plan": tx.plan,
        "expires_at": current_user.subscription_expires_at.isoformat(),
    }
