import pytest


def test_username_validation_and_uniqueness(client):
    # Too short (<= 4 chars) rejected
    res = client.post(
        "/api/v1/auth/register",
        json={
            "email": "short@example.com",
            "password": "password123",
            "display_name": "Short User",
            "username": "abcd",
        },
    )
    assert res.status_code == 400
    assert "at least 5" in res.json()["detail"].lower()

    # Dangerous / security-risk characters rejected
    for bad in [
        "<script>",
        "user;drop",
        "bad'name",
        "user/path",
        "name with space",
        "user@home",
        "admin",
        "1startsnum",
        "endsdot.",
        "two..dots",
        "invis\u200bname",
    ]:
        check = client.get("/api/v1/auth/username-available", params={"username": bad})
        assert check.status_code == 200
        body = check.json()
        assert body["valid"] is False, f"Expected {bad!r} to be invalid"
        assert body["available"] is False

    # Valid registration with mixed case -> normalized lowercase
    r1 = client.post(
        "/api/v1/auth/register",
        json={
            "email": "alice@example.com",
            "password": "password123",
            "display_name": "Alice Wonderland",
            "username": "Alice_01",
        },
    )
    assert r1.status_code == 201
    user1 = r1.json()["user"]
    assert user1["username"] == "alice_01"
    assert user1["profile_completed"] is True

    # Availability endpoint reports taken (case-insensitive)
    avail = client.get("/api/v1/auth/username-available", params={"username": "ALICE_01"})
    assert avail.status_code == 200
    assert avail.json()["valid"] is True
    assert avail.json()["available"] is False

    # Second user cannot claim same username (409)
    r2 = client.post(
        "/api/v1/auth/register",
        json={
            "email": "bob@example.com",
            "password": "password123",
            "display_name": "Bob Builder",
            "username": "alice_01",
        },
    )
    assert r2.status_code == 409

    # SVG avatar rejected for XSS protection
    r_svg = client.post(
        "/api/v1/auth/register",
        json={
            "email": "svg@example.com",
            "password": "password123",
            "display_name": "Svg User",
            "username": "svg_user",
            "profile_picture": "data:image/svg+xml;base64,PHN2Zz4=",
        },
    )
    assert r_svg.status_code == 400
    assert "svg" in r_svg.json()["detail"].lower()

    # Bob registers without username -> profile_completed is False, then completes via PATCH /auth/me
    r_bob = client.post(
        "/api/v1/auth/register",
        json={"email": "bob2@example.com", "password": "password123"},
    )
    assert r_bob.status_code == 201
    bob_token = r_bob.json()["access_token"]
    assert r_bob.json()["user"]["profile_completed"] is False

    # Bob cannot steal Alice's username
    steal = client.patch(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {bob_token}"},
        json={"username": "alice_01"},
    )
    assert steal.status_code == 409

    # Bob completes profile with valid username & name
    done = client.patch(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {bob_token}"},
        json={"display_name": "Bob Farzad", "username": "bob_farzad"},
    )
    assert done.status_code == 200
    assert done.json()["username"] == "bob_farzad"
    assert done.json()["profile_completed"] is True
