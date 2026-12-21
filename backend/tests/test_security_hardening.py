from datetime import datetime, timedelta, timezone

from jose import jwt

from app.core.config import get_settings
from app.core.database import get_db
from app.core.rate_limit import rate_limiter
from app.core.security import hash_token
from app.main import app
from app.models.models import User


def _register_and_token(client, email: str, password: str = "StrongPass123!"):
    rate_limiter.reset()
    res = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": password, "display_name": "Sec User"},
    )
    assert res.status_code == 201, res.text
    return res.json()


def test_security_headers_present(client):
    rate_limiter.reset()
    res = client.get("/health")
    assert res.status_code == 200
    assert res.headers.get("X-Content-Type-Options") == "nosniff"
    assert res.headers.get("X-Frame-Options") == "DENY"
    assert res.headers.get("Referrer-Policy") == "strict-origin-when-cross-origin"
    assert "camera=()" in res.headers.get("Permissions-Policy", "")
    assert res.headers.get("Cross-Origin-Opener-Policy") == "same-origin"

    # Auth endpoints must send Cache-Control: no-store
    auth_res = client.get("/api/v1/auth/username-available", params={"username": "valid_name"})
    assert auth_res.headers.get("Cache-Control") == "no-store"


def test_jwt_revocation_on_password_change(client):
    data = _register_and_token(client, "revoke@example.com")
    old_access = data["access_token"]
    old_refresh = data["refresh_token"]

    # Works before password change
    me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {old_access}"})
    assert me.status_code == 200

    # Change password -> bumps token_version
    chg = client.post(
        "/api/v1/auth/change-password",
        headers={"Authorization": f"Bearer {old_access}"},
        json={"current_password": "StrongPass123!", "new_password": "NewStrongPass456!"},
    )
    assert chg.status_code == 200

    # Old access token and old refresh token must now be rejected
    assert (
        client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {old_access}"}).status_code
        == 401
    )
    assert client.post("/api/v1/auth/refresh", json={"refresh_token": old_refresh}).status_code == 401


def test_reset_token_hashed_and_single_use(client):
    _register_and_token(client, "reset@example.com")
    raw_token = "super-random-one-time-reset-token-xyz"
    db_gen = client.app.dependency_overrides[get_db]()
    db = next(db_gen)
    try:
        user = db.query(User).filter(User.email == "reset@example.com").first()
        user.reset_token = hash_token(raw_token)
        user.reset_token_expires_at = datetime.now(timezone.utc) + timedelta(hours=1)
        db.commit()
    finally:
        db.close()

    # Raw token cannot match directly in DB
    db_gen2 = client.app.dependency_overrides[get_db]()
    db2 = next(db_gen2)
    try:
        user = db2.query(User).filter(User.email == "reset@example.com").first()
        assert user.reset_token != raw_token
    finally:
        db2.close()

    # First reset succeeds
    r1 = client.post(
        "/api/v1/auth/reset-password",
        json={"token": raw_token, "new_password": "UpdatedPassword789!"},
    )
    assert r1.status_code == 200

    # Replaying the same token fails
    r2 = client.post(
        "/api/v1/auth/reset-password",
        json={"token": raw_token, "new_password": "AnotherPassword999!"},
    )
    assert r2.status_code == 400


def test_jwt_wrong_issuer_rejected(client):
    data = _register_and_token(client, "iss@example.com")
    settings = get_settings()
    forged = jwt.encode(
        {
            "sub": data["user"]["id"],
            "type": "access",
            "iss": "evil-issuer",
            "aud": "chronosflow-client",
            "exp": int((datetime.now(timezone.utc) + timedelta(minutes=30)).timestamp()),
        },
        settings.JWT_SECRET,
        algorithm=settings.JWT_ALGORITHM,
    )
    res = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {forged}"})
    assert res.status_code == 401


def test_mock_payment_blocked_in_production(client, monkeypatch):
    data = _register_and_token(client, "pay@example.com")
    token = data["access_token"]
    settings = get_settings()
    monkeypatch.setattr(settings, "ENVIRONMENT", "production")
    monkeypatch.setattr(settings, "PAYMENT_PROVIDER", "mock")

    res = client.post(
        "/api/v1/subscriptions/checkout",
        headers={"Authorization": f"Bearer {token}"},
        json={"plan": "yearly", "provider": "mock"},
    )
    assert res.status_code == 400


def test_login_rate_limiting(client):
    rate_limiter.reset()
    for _ in range(10):
        res = client.post(
            "/api/v1/auth/login",
            json={"email": "nobody@example.com", "password": "wrongpassword"},
        )
        assert res.status_code == 401

    blocked = client.post(
        "/api/v1/auth/login",
        json={"email": "nobody@example.com", "password": "wrongpassword"},
    )
    assert blocked.status_code == 429
    assert "Retry-After" in blocked.headers


def test_entity_id_traversal_and_sync_batch_cap(client):
    data = _register_and_token(client, "sync@example.com")
    headers = {"Authorization": f"Bearer {data['access_token']}"}

    # Path traversal characters in item_id rejected
    bad = client.put(
        "/api/v1/entities/tasks/bad..id",
        headers=headers,
        json={"title": "Sneaky"},
    )
    assert bad.status_code == 400

    # Sync batch > 200 rejected
    now = datetime.now(timezone.utc).isoformat()
    huge = [
        {"entity": "tasks", "operation": "upsert", "id": f"t-{i}", "client_updated_at": now, "data": {"title": "x"}}
        for i in range(201)
    ]
    res = client.post("/api/v1/sync/push", headers=headers, json={"mutations": huge})
    assert res.status_code == 422


def test_partner_reaction_allowlist(client):
    u1 = _register_and_token(client, "p1@example.com")
    u2 = _register_and_token(client, "p2@example.com")
    h1 = {"Authorization": f"Bearer {u1['access_token']}"}
    h2 = {"Authorization": f"Bearer {u2['access_token']}"}

    inv = client.post("/api/v1/partner/invite", headers=h1)
    assert inv.status_code == 200
    code = inv.json()["code"]

    acc = client.post("/api/v1/partner/accept", headers=h2, json={"code": code})
    assert acc.status_code == 200

    # Create shared task for u1
    client.put(
        "/api/v1/entities/tasks/shared-1",
        headers=h1,
        json={"title": "Shared goal", "visibility": "partner"},
    )

    # Disallowed reaction string rejected
    bad = client.post(
        "/api/v1/partner/tasks/shared-1/reaction",
        headers=h2,
        json={"emoji": "<script>"},
    )
    assert bad.status_code == 400

    # Allowed emoji succeeds
    ok = client.post(
        "/api/v1/partner/tasks/shared-1/reaction",
        headers=h2,
        json={"emoji": "🔥"},
    )
    assert ok.status_code == 200
