from datetime import datetime, timedelta, timezone
from types import SimpleNamespace

from app.services.analytics_service import (
    build_weekly_metrics,
    calculate_streak,
    compute_free_slots,
    score_candidate_tasks,
)


def test_streak_calculation():
    ref = datetime(2026, 12, 19, 12, 0, tzinfo=timezone.utc)
    tasks = [
        SimpleNamespace(completed=True, date="2026-12-19"),
        SimpleNamespace(completed=True, date="Fri Dec 18 2026"),
        SimpleNamespace(completed=True, date="2026-12-17"),
        # Gap on Dec 16
        SimpleNamespace(completed=True, date="2026-12-15"),
    ]
    assert calculate_streak(tasks, reference_date=ref) == 3

    # Yesterday-active grace when today has no completed task yet
    tasks_yesterday = [
        SimpleNamespace(completed=False, date="2026-12-19"),
        SimpleNamespace(completed=True, date="2026-12-18"),
        SimpleNamespace(completed=True, date="2026-12-17"),
    ]
    assert calculate_streak(tasks_yesterday, reference_date=ref) == 2


def test_free_slots_and_flexible_task_scoring():
    busy = [(9 * 60, 11 * 60), (10 * 60, 12 * 60), (14 * 60, 15 * 60)]
    free_min, slots = compute_free_slots(busy, day_start=8 * 60, day_end=18 * 60)
    # 8-9 (60), 12-14 (120), 15-18 (180) => 360 min
    assert free_min == 360
    assert slots == [
        {"start": "08:00", "end": "09:00"},
        {"start": "12:00", "end": "14:00"},
        {"start": "15:00", "end": "18:00"},
    ]

    today_str = "Sat Dec 19 2026"
    tasks = [
        SimpleNamespace(id="1", title="Deep Focus", type="instance", completed=False, is_focus=True, priority=3, duration=60, date=today_str, deleted_at=None),
        SimpleNamespace(id="2", title="Low Prio", type="instance", completed=False, is_focus=False, priority=1, duration=30, date=today_str, deleted_at=None),
        SimpleNamespace(id="3", title="Deep Focus", type="instance", completed=True, is_focus=False, priority=2, duration=60, date="2026-12-18", deleted_at=None),
    ]
    scored = score_candidate_tasks(tasks, today_str, free_min, slots)
    assert scored[0]["id"] == "1"
    assert scored[0]["recommended_slot"] == "08:00-09:00"


def test_weekly_metrics():
    ref = datetime(2026, 12, 19, 12, 0, tzinfo=timezone.utc)
    tasks = [
        SimpleNamespace(type="instance", completed=True, date="2026-12-19", category="work", deleted_at=None),
        SimpleNamespace(type="instance", completed=True, date="2026-12-18", category="work", deleted_at=None),
        SimpleNamespace(type="instance", completed=False, date="2026-12-17", category="health", deleted_at=None),
        SimpleNamespace(type="instance", completed=True, date="2026-11-01", category="old", deleted_at=None),
    ]
    m = build_weekly_metrics(tasks, reference_date=ref)
    assert m["total_tasks"] == 3
    assert m["completed_tasks"] == 2
    assert m["completion_rate"] == 66.7
    assert m["top_category"] == "work"
    assert m["streak_days"] == 2


def test_offline_sync_lww_and_subscription_checkout(client):
    resp = client.post("/api/v1/auth/register", json={"email": "sync@example.com", "password": "Password123!"})
    headers = {"Authorization": f"Bearer {resp.json()['access_token']}"}

    t1 = datetime(2026, 12, 19, 10, 0, tzinfo=timezone.utc).isoformat()
    t2 = datetime(2026, 12, 19, 11, 0, tzinfo=timezone.utc).isoformat()
    t_old = datetime(2026, 12, 19, 9, 0, tzinfo=timezone.utc).isoformat()

    # Push initial task at t1
    r1 = client.post(
        "/api/v1/sync/push",
        headers=headers,
        json={
            "mutations": [
                {
                    "entity": "tasks",
                    "operation": "upsert",
                    "id": "sync-1",
                    "client_updated_at": t1,
                    "data": {"title": "Initial", "completed": False},
                }
            ]
        },
    ).json()
    assert r1["applied"] == ["sync-1"]

    # Push newer update at t2 -> wins
    r2 = client.post(
        "/api/v1/sync/push",
        headers=headers,
        json={
            "mutations": [
                {
                    "entity": "tasks",
                    "operation": "upsert",
                    "id": "sync-1",
                    "client_updated_at": t2,
                    "data": {"title": "Updated", "completed": True},
                }
            ]
        },
    ).json()
    assert r2["applied"] == ["sync-1"]

    # Push stale update at t_old -> rejected as stale_client
    r3 = client.post(
        "/api/v1/sync/push",
        headers=headers,
        json={
            "mutations": [
                {
                    "entity": "tasks",
                    "operation": "upsert",
                    "id": "sync-1",
                    "client_updated_at": t_old,
                    "data": {"title": "Stale Overwrite"},
                }
            ]
        },
    ).json()
    assert len(r3["conflicts"]) == 1
    assert r3["conflicts"][0]["reason"] == "stale_client"

    # Pull confirms 'Updated'
    pulled = client.get("/api/v1/sync/pull", headers=headers).json()
    assert pulled["tasks"][0]["title"] == "Updated"

    # Subscription mock checkout + verify
    checkout = client.post(
        "/api/v1/subscriptions/checkout",
        headers=headers,
        json={"plan": "monthly", "provider": "mock"},
    ).json()
    assert checkout["provider"] == "mock"
    verify = client.post(
        f"/api/v1/subscriptions/verify?transaction_id={checkout['transaction_id']}",
        headers=headers,
    ).json()
    assert verify["verified"] is True

    status_after = client.get("/api/v1/subscriptions/status", headers=headers).json()
    assert status_after["status"] == "active"
    assert status_after["plan"] == "monthly"


def test_ai_endpoints_deterministic_fallback(client):
    resp = client.post("/api/v1/auth/register", json={"email": "ai@example.com", "password": "Password123!"})
    headers = {"Authorization": f"Bearer {resp.json()['access_token']}"}

    parsed = client.post(
        "/api/v1/ai/parse-task",
        headers=headers,
        json={"text": "جلسه تیمی 14:30 به مدت 45 دقیقه فوری"},
    )
    assert parsed.status_code == 200
    body = parsed.json()
    assert body["start_time"] == "14:30"
    assert body["duration"] == 45
    assert body["priority"] == 3

    sug = client.get("/api/v1/ai/suggest-today", headers=headers)
    assert sug.status_code == 200
    assert "explanation" in sug.json()

    weekly = client.get("/api/v1/ai/weekly-summary", headers=headers)
    assert weekly.status_code == 200
    assert "summary_text" in weekly.json()
