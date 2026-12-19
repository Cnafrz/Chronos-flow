def _register_and_headers(client, email: str, password: str = "Secret123!"):
    resp = client.post("/api/v1/auth/register", json={"email": email, "password": password})
    assert resp.status_code == 201, resp.text
    data = resp.json()
    return {"Authorization": f"Bearer {data['access_token']}"}, data["user"]


def test_unauthenticated_requests_rejected(client):
    assert client.get("/api/v1/auth/me").status_code == 401
    assert client.get("/api/v1/entities/tasks").status_code == 401
    assert client.get("/api/v1/partner/tasks").status_code == 401
    assert client.get("/api/v1/subscriptions/status").status_code == 401


def test_trial_is_3_days_on_signup(client):
    headers, user = _register_and_headers(client, "trial@example.com")
    assert user["subscription_status"] == "trial"
    assert user["has_active_access"] is True
    sub = client.get("/api/v1/subscriptions/status", headers=headers).json()
    assert 2 <= sub["days_remaining"] <= 3
    assert sub["has_active_access"] is True


def test_cross_user_isolation(client):
    headers_a, _ = _register_and_headers(client, "alice@example.com")
    headers_b, _ = _register_and_headers(client, "bob@example.com")

    res = client.put(
        "/api/v1/entities/tasks/task-a1",
        headers=headers_a,
        json={"title": "Alice Secret Task", "visibility": "private"},
    )
    assert res.status_code == 200

    # Bob cannot list Alice's task
    bob_tasks = client.get("/api/v1/entities/tasks", headers=headers_b).json()
    assert bob_tasks == []

    # Bob cannot overwrite or delete Alice's task
    assert (
        client.put("/api/v1/entities/tasks/task-a1", headers=headers_b, json={"title": "Hacked"}).status_code
        == 403
    )
    assert client.delete("/api/v1/entities/tasks/task-a1", headers=headers_b).status_code == 403


def test_partner_privacy_and_isolation(client):
    headers_a, _ = _register_and_headers(client, "partner1@example.com")
    headers_b, _ = _register_and_headers(client, "partner2@example.com")

    # Alice creates a private task and a partner-visible task
    client.put(
        "/api/v1/entities/tasks/t-priv",
        headers=headers_a,
        json={"title": "Private Journal", "visibility": "private"},
    )
    client.put(
        "/api/v1/entities/tasks/t-shared",
        headers=headers_a,
        json={"title": "Shared Workout", "visibility": "partner", "completed": True},
    )

    # Link partner
    code = client.post("/api/v1/partner/invite", headers=headers_a).json()["code"]
    assert client.post("/api/v1/partner/accept", headers=headers_b, json={"code": code}).status_code == 200

    # Bob sees ONLY the partner-visible task, never the private one
    partner_tasks = client.get("/api/v1/partner/tasks", headers=headers_b).json()
    titles = [t["title"] for t in partner_tasks]
    assert "Shared Workout" in titles
    assert "Private Journal" not in titles

    # Bob can react to shared task, but NOT to private task
    assert (
        client.post("/api/v1/partner/tasks/t-shared/reaction", headers=headers_b, json={"emoji": "🔥"}).status_code
        == 200
    )
    assert (
        client.post("/api/v1/partner/tasks/t-priv/reaction", headers=headers_b, json={"emoji": "🔥"}).status_code
        == 403
    )

    # Partner profile never exposes email or settings
    profile = client.get("/api/v1/partner/profile", headers=headers_b).json()
    assert "email" not in profile
    assert "settings" not in profile
