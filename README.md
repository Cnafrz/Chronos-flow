# ChronosFlow — Cross-Platform Time & Focus Planner

> **From Paper to App (از کاغذ تا اپ)**
> ChronosFlow started as a daily paper-notebook ritual: three focus tasks at the top, a time-blocked schedule down the side, and a shared check-in with an accountability partner at night. Every feature in the app—from the 3-task Focus limit and flexible templates to the unified conflict-aware timeline and Partner Mode—was designed to keep the calm clarity of paper while adding cross-device sync, offline reliability, and intelligent planning.

---

## Architecture & Technical Decisions

| Layer | Decision | Why |
| :--- | :--- | :--- |
| **Frontend** | React 18 + Vite + Tailwind + Zustand | Single codebase powering **Web**, **Windows (Electron)**, and **Android (Capacitor)**. |
| **Service Layer** | `src/services/` (`apiClient`, `AuthService`, `TaskService`, `PartnerService`, `AiService`, `SubscriptionService`, `SyncService`) | Decouples UI from backend transport; zero direct Base44 or Firebase calls in components. |
| **Backend** | FastAPI + SQLAlchemy 2.0 + PostgreSQL | Full ownership of data, strict per-user & partner privacy enforcement, and VPS portability via Docker Compose. |
| **Offline-First Sync** | IndexedDB mutation queue + `POST /api/v1/sync/push` & `GET /api/v1/sync/pull` (Last-Write-Wins + soft-delete tombstones) | Works offline on desktop & mobile and reconciles cleanly on reconnect. |
| **Partner Security** | Mutual 6-char invite link + server-side `visibility != "private"` filter | Partners only see shared tasks and safe profile fields (`display_name`, `profile_picture`, `last_active_at`). |
| **AI Assistant** | Deterministic scoring in Python + **Google Gemini** for natural-language parsing & explanations | Math (free slots, streak, priority scoring) stays 100% testable in code; LLM handles language. |
| **Subscriptions** | 14-day trial + `PaymentProvider` interface (`Mock`, `Stripe`, `Zarinpal`) | Web manages billing & checkout; Windows & Android apps only read subscription status. |

---

## Key Features

- **Unified Daily Timeline & Conflict Detection**: Chronologically merges timed tasks, today's weekly recurring blocks, and calendar events, automatically flagging overlapping schedules.
- **Offline Sync (v1)**: Local IndexedDB queue with automatic sync on reconnect and LWW conflict handling.
- **Gemini AI Integration**:
  - Natural-language quick capture (`POST /api/v1/ai/parse-task`)
  - Smart Today Suggestions (`GET /api/v1/ai/suggest-today`)
  - Weekly Summary (`GET /api/v1/ai/weekly-summary`)
- **Accountability Partner Mode**: 6-character invite codes, shared progress feed, emoji reactions, and strict private-task isolation.
- **Jalali & Gregorian Calendars**, Streaks, Goals, Notes, and Native Desktop/Mobile Notifications.

---

## Local Development

### 1. Backend (FastAPI)

```bash
cd backend
cp .env.example .env
python -m venv .venv
# Windows: .venv\Scripts\activate | Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Run backend security & core logic tests:

```bash
backend/.venv/Scripts/pytest.exe backend/tests -v
```

### 2. Frontend (Web / Electron / Android)

```bash
cp .env.example .env.local
npm install
npm run dev
```

- **Web build**: `npm run build`
- **Windows desktop**: `npm run dist:win`
- **Android sync**: `npm run build && npx cap sync android`

---

## Firebase Migration & Data Verification

1. Export Firestore collections with SHA-256 checksums:
   ```bash
   node scripts/export-firebase.mjs --service-account ./serviceAccountKey.json --out ./exports/backup.json
   ```
2. Verify schema, checksums, and referential integrity:
   ```bash
   node scripts/verify-firebase-export.mjs ./exports/backup.json
   ```
3. Import into PostgreSQL / SQLite:
   ```bash
   python backend/scripts/import_firebase.py ./exports/backup.json
   ```

---

## VPS Deployment (Docker Compose + PostgreSQL)

1. Provision an Ubuntu VPS with Docker & Docker Compose.
2. Copy `backend/` to the server and configure `backend/.env` with `POSTGRES_PASSWORD`, a strong `JWT_SECRET`, `GEMINI_API_KEY`, and production `CORS_ORIGINS`.
3. Start PostgreSQL and FastAPI:
   ```bash
   cd backend
   docker compose up -d --build
   ```
4. Place Caddy or Nginx in front of port `8000` for automatic HTTPS.
