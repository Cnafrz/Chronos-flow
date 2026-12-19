import json
import sqlite3
import uuid
from datetime import datetime, timezone
from pathlib import Path

DB_PATH = Path(__file__).resolve().parents[1] / "chronosflow.db"
TARGET_EMAIL = "test@gmail.com"
PARTNER_EMAIL = "sara.demo@chronosflow.app"


def main():
    conn = sqlite3.connect(DB_PATH)
    cur = conn.cursor()

    row = cur.execute("SELECT id FROM users WHERE email = ?", (TARGET_EMAIL,)).fetchone()
    if not row:
        raise SystemExit(f"{TARGET_EMAIL} not found in {DB_PATH}")
    user_id = row[0]

    existing = cur.execute("SELECT id FROM users WHERE email = ?", (PARTNER_EMAIL,)).fetchone()
    now_iso = datetime.now(timezone.utc).isoformat()
    if existing:
        partner_id = existing[0]
    else:
        partner_id = str(uuid.uuid4())
        cur.execute(
            """
            INSERT INTO users (
                id, email, password_hash, display_name, profile_picture,
                time_zone, preferred_language, theme_preference, partner_id,
                settings, subscription_status, subscription_plan, last_active_at, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                partner_id,
                PARTNER_EMAIL,
                "demo-not-loginable",
                "Sara Ahmadi",
                "",
                "Asia/Tehran",
                "fa-IR",
                "dark",
                user_id,
                json.dumps({"username": "sara_ahmadi"}),
                "active",
                "yearly",
                now_iso,
                now_iso,
                now_iso,
            ),
        )

    cur.execute("UPDATE users SET partner_id = ? WHERE id = ?", (partner_id, user_id))
    cur.execute("UPDATE users SET partner_id = ? WHERE id = ?", (user_id, partner_id))

    js_today = datetime.now().strftime("%a %b %d %Y")
    cur.execute("DELETE FROM tasks WHERE owner_id = ?", (partner_id,))
    sample_tasks = [
        ("demo-p-1", "Morning 5km run", "instance", js_today, "saturday", "health", 40, "07:00", "07:40", 1, 1, "partner"),
        ("demo-p-2", "Ship API docs update", "instance", js_today, "saturday", "work", 60, "10:00", "11:00", 1, 0, "partner"),
        ("demo-p-3", "Read 20 pages", "instance", js_today, "saturday", "personal", 30, "21:00", "21:30", 0, 1, "partner"),
        ("demo-p-4", "Weekly design sync", "weekly_recurring", js_today, "saturday", "work", 45, "15:00", "15:45", 0, 0, "partner"),
        ("demo-p-5", "Private journal", "instance", js_today, "saturday", "personal", 20, "22:00", "22:20", 0, 0, "private"),
    ]
    for tid, title, ttype, tdate, dow, cat, dur, st, et, comp, foc, vis in sample_tasks:
        cur.execute(
            """
            INSERT INTO tasks (
                id, owner_id, title, type, date, day_of_week, category, duration,
                start_time, end_time, completed, is_focus, "order", visibility,
                priority, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (tid, partner_id, title, ttype, tdate, dow, cat, dur, st, et, comp, foc, 0, vis, 2, now_iso, now_iso),
        )

    conn.commit()
    conn.close()
    print(f"Linked {TARGET_EMAIL} <-> Sara Ahmadi ({partner_id}) with 4 shared tasks (+1 private hidden).")


if __name__ == "__main__":
    main()
