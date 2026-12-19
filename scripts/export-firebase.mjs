/**
 * Complete Firebase Firestore Export Script for ChronosFlow
 *
 * Usage:
 *   GOOGLE_APPLICATION_CREDENTIALS=./serviceAccountKey.json node scripts/export-firebase.mjs
 *   node scripts/export-firebase.mjs --service-account ./serviceAccountKey.json --out ./exports/backup.json
 *   node scripts/export-firebase.mjs --sample --out ./exports/sample-export.json
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const COLLECTIONS = [
  "users",
  "tasks",
  "templates",
  "categories",
  "calendarEvents",
  "goals",
  "notebooks",
  "notes",
  "partner_invites",
];

function parseArgs(argv) {
  const args = { sample: false, out: null, serviceAccount: process.env.GOOGLE_APPLICATION_CREDENTIALS || null };
  for (let i = 2; i < argv.length; i += 1) {
    if (argv[i] === "--sample") args.sample = true;
    else if (argv[i] === "--out" && argv[i + 1]) args.out = argv[++i];
    else if (argv[i] === "--service-account" && argv[i + 1]) args.serviceAccount = argv[++i];
  }
  return args;
}

function serializeValue(val) {
  if (val === null || val === undefined) return val;
  if (typeof val === "object" && typeof val.toDate === "function") {
    return val.toDate().toISOString();
  }
  if (val instanceof Date) return val.toISOString();
  if (Array.isArray(val)) return val.map(serializeValue);
  if (typeof val === "object") {
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      out[k] = serializeValue(v);
    }
    return out;
  }
  return val;
}

function buildSampleExport() {
  const now = new Date().toISOString();
  const userId = "sample-user-1";
  return {
    users: [
      {
        id: userId,
        email: "demo@chronosflow.app",
        displayName: "Demo User",
        timeZone: "Asia/Tehran",
        preferredLanguage: "fa-IR",
        themePreference: "system",
        partner_id: null,
        settings: {
          notificationPreferences: { desktop: true, mobile: true, email: false },
          reminderDefaultTime: 30,
          defaultCategories: ["personal", "work", "health"],
          calendarSystem: "jalali",
        },
        createdAt: now,
        updatedAt: now,
      },
    ],
    tasks: [
      {
        id: "sample-task-1",
        owner_id: userId,
        title: "Morning Deep Work",
        type: "instance",
        source: "quick_capture",
        date: new Date().toDateString(),
        startTime: "09:00",
        endTime: "10:30",
        duration: 90,
        completed: false,
        is_focus: true,
        visibility: "private",
        createdAt: now,
        updatedAt: now,
      },
    ],
    templates: [],
    categories: [
      { id: "sample-cat-1", owner_id: userId, name: "Work", color: "#3b82f6", icon: "briefcase", order: 0 },
    ],
    calendarEvents: [],
    goals: [],
    notebooks: [],
    notes: [],
    partner_invites: [],
  };
}

async function exportFromFirestore(serviceAccountPath) {
  let appMod, firestoreMod;
  try {
    appMod = await import("firebase-admin/app");
    firestoreMod = await import("firebase-admin/firestore");
  } catch {
    throw new Error(
      "firebase-admin is not installed. Run `npm install --no-save firebase-admin` or pass `--sample` for local testing."
    );
  }

  if (!serviceAccountPath || !fs.existsSync(serviceAccountPath)) {
    throw new Error(
      `Service account JSON not found (${serviceAccountPath || "unset"}). Pass --service-account <path> or set GOOGLE_APPLICATION_CREDENTIALS.`
    );
  }

  const serviceAccount = JSON.parse(fs.readFileSync(serviceAccountPath, "utf-8"));
  if (!appMod.getApps().length) {
    appMod.initializeApp({
      credential: appMod.cert(serviceAccount),
    });
  }

  const db = firestoreMod.getFirestore();
  const data = {};

  for (const colName of COLLECTIONS) {
    const snap = await db.collection(colName).get();
    data[colName] = snap.docs.map((doc) => ({
      id: doc.id,
      ...serializeValue(doc.data()),
    }));
  }
  return data;
}

async function main() {
  const args = parseArgs(process.argv);
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const outPath = args.out || path.join("exports", `firebase-export-${timestamp}.json`);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });

  const collections = args.sample
    ? buildSampleExport()
    : await exportFromFirestore(args.serviceAccount);

  const counts = {};
  const checksums = {};
  for (const colName of COLLECTIONS) {
    const docs = collections[colName] || [];
    counts[colName] = docs.length;
    checksums[colName] = crypto
      .createHash("sha256")
      .update(JSON.stringify(docs))
      .digest("hex");
  }

  const payload = {
    meta: {
      version: 1,
      exportedAt: new Date().toISOString(),
      source: args.sample ? "sample" : "firestore",
      counts,
      checksums,
    },
    collections,
  };

  fs.writeFileSync(outPath, JSON.stringify(payload, null, 2), "utf-8");
  console.log(`Exported Firebase data to ${outPath}`);
  console.table(counts);
}

main().catch((err) => {
  console.error("Export failed:", err.message);
  process.exit(1);
});
