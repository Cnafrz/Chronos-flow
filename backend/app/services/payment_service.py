from abc import ABC, abstractmethod
from dataclasses import dataclass

import httpx

from ..core.config import get_settings


PLAN_PRICING = {
    "monthly": {"usd_cents": 900, "irr_toman": 190_000, "days": 30},
    "yearly": {"usd_cents": 7900, "irr_toman": 1_790_000, "days": 365},
}


@dataclass
class CheckoutSession:
    provider_ref: str
    checkout_url: str
    amount: int
    currency: str


class PaymentProvider(ABC):
    name: str

    @abstractmethod
    async def create_checkout(
        self,
        transaction_id: str,
        plan: str,
        user_email: str,
        callback_url: str,
    ) -> CheckoutSession:
        raise NotImplementedError

    @abstractmethod
    async def verify_payment(self, provider_ref: str, amount: int) -> bool:
        raise NotImplementedError


class MockPaymentProvider(PaymentProvider):
    name = "mock"

    async def create_checkout(
        self,
        transaction_id: str,
        plan: str,
        user_email: str,
        callback_url: str,
    ) -> CheckoutSession:
        amount = PLAN_PRICING[plan]["usd_cents"]
        ref = f"mock_ref_{transaction_id}"
        return CheckoutSession(
            provider_ref=ref,
            checkout_url=f"{callback_url}?tx={transaction_id}&ref={ref}&mock_paid=1",
            amount=amount,
            currency="USD",
        )

    async def verify_payment(self, provider_ref: str, amount: int) -> bool:
        settings = get_settings()
        if settings.ENVIRONMENT not in ("development", "test"):
            return False
        return provider_ref.startswith("mock_ref_")


class StripePaymentProvider(PaymentProvider):
    name = "stripe"

    def __init__(self, secret_key: str):
        self.secret_key = secret_key

    async def create_checkout(
        self,
        transaction_id: str,
        plan: str,
        user_email: str,
        callback_url: str,
    ) -> CheckoutSession:
        if not self.secret_key:
            raise ValueError("STRIPE_SECRET_KEY is not configured")

        amount = PLAN_PRICING[plan]["usd_cents"]
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.post(
                "https://api.stripe.com/v1/checkout/sessions",
                auth=(self.secret_key, ""),
                data={
                    "mode": "payment",
                    "customer_email": user_email,
                    "success_url": f"{callback_url}?tx={transaction_id}&status=success",
                    "cancel_url": f"{callback_url}?tx={transaction_id}&status=cancel",
                    "line_items[0][price_data][currency]": "usd",
                    "line_items[0][price_data][unit_amount]": str(amount),
                    "line_items[0][price_data][product_data][name]": f"ChronosFlow Pro ({plan})",
                    "line_items[0][quantity]": "1",
                    "metadata[transaction_id]": transaction_id,
                },
            )
            resp.raise_for_status()
            data = resp.json()
            return CheckoutSession(
                provider_ref=data["id"],
                checkout_url=data["url"],
                amount=amount,
                currency="USD",
            )

    async def verify_payment(self, provider_ref: str, amount: int) -> bool:
        if not self.secret_key:
            return False
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.get(
                f"https://api.stripe.com/v1/checkout/sessions/{provider_ref}",
                auth=(self.secret_key, ""),
            )
            resp.raise_for_status()
            data = resp.json()
            return data.get("payment_status") == "paid"


class ZarinpalPaymentProvider(PaymentProvider):
    name = "zarinpal"

    def __init__(self, merchant_id: str, sandbox: bool = True):
        self.merchant_id = merchant_id
        self.base = "https://sandbox.zarinpal.com/pg" if sandbox else "https://api.zarinpal.com/pg"

    async def create_checkout(
        self,
        transaction_id: str,
        plan: str,
        user_email: str,
        callback_url: str,
    ) -> CheckoutSession:
        if not self.merchant_id:
            raise ValueError("ZARINPAL_MERCHANT_ID is not configured")

        amount_rials = PLAN_PRICING[plan]["irr_toman"] * 10
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.post(
                f"{self.base}/v4/payment/request.json",
                json={
                    "merchant_id": self.merchant_id,
                    "amount": amount_rials,
                    "callback_url": f"{callback_url}?tx={transaction_id}",
                    "description": f"ChronosFlow Pro ({plan}) - {user_email}",
                },
            )
            resp.raise_for_status()
            authority = resp.json()["data"]["authority"]
            return CheckoutSession(
                provider_ref=authority,
                checkout_url=f"{self.base}/StartPay/{authority}",
                amount=amount_rials,
                currency="IRR",
            )

    async def verify_payment(self, provider_ref: str, amount: int) -> bool:
        if not self.merchant_id:
            return False
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.post(
                f"{self.base}/v4/payment/verify.json",
                json={
                    "merchant_id": self.merchant_id,
                    "amount": amount,
                    "authority": provider_ref,
                },
            )
            resp.raise_for_status()
            code = resp.json().get("data", {}).get("code")
            return code in (100, 101)


def get_payment_provider(provider_name: str | None = None) -> PaymentProvider:
    settings = get_settings()
    is_non_prod = settings.ENVIRONMENT in ("development", "test")
    # Never allow client-side override to 'mock' outside dev/test environments
    if is_non_prod:
        selected = (provider_name or settings.PAYMENT_PROVIDER or "mock").lower()
    else:
        selected = (settings.PAYMENT_PROVIDER or "").lower()
        if selected == "mock" or not selected:
            raise ValueError("Payment provider is not configured for production")

    if selected == "stripe":
        return StripePaymentProvider(settings.STRIPE_SECRET_KEY)
    if selected == "zarinpal":
        return ZarinpalPaymentProvider(settings.ZARINPAL_MERCHANT_ID, settings.ZARINPAL_SANDBOX)
    if selected == "mock" and is_non_prod:
        return MockPaymentProvider()
    raise ValueError("Unsupported payment provider")
