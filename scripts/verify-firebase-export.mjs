/**
 * Verifies integrity, checksums, schema, and referential consistency of a Firebase export JSON.
 *
 * Usage:
 *   node scripts/verify-firebase-export.mjs ./exports/sample-export.json
 */
import fs from "node:fs";
import crypto from "node:crypto";

const EXPECTED_COLLECTIONS = [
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

function verifyExport(filePath) {
  if (!filePath || !fs.existsSync(filePath)) {
    throw new Error(`Export file not found: ${filePath}`);
  }

  const raw = fs.readFileSync(filePath, "utf-8");
  const payload = JSON.parse(raw);

  const errors = [];
  const warnings = [];

  if (!payload.meta || !payload.collections) {
    throw new Error("Invalid export format: missing `meta` or `collections`");
  }

  for (const col of EXPECTED_COLLECTIONS) {
    if (!Array.isArray(payload.collections[col])) {
      errors.push(`Missing or non-array collection: ${col}`);
      continue;
    }
    const docs = payload.collections[col];
    if (payload.meta.counts?.[col] !== docs.length) {
      errors.push(`Count mismatch for ${col}: meta=${payload.meta.counts?.[col]}, actual=${docs.length}`);
    }
    const actualHash = crypto.createHash("sha256").update(JSON.stringify(docs)).digest("hex");
    if (payload.meta.checksums?.[col] !== actualHash) {
      errors.push(`Checksum mismatch for ${col}`);
    }

    const seenIds = new Set();
    for (const doc of docs) {
      if (!doc.id) errors.push(`${col}: document missing 'id'`);
      else if (seenIds.has(doc.id)) errors.push(`${col}: duplicate id '${doc.id}'`);
      else seenIds.add(doc.id);
    }
  }

  const userIds = new Set((payload.collections.users || []).map((u) => u.id));

  // Referential integrity: owner_id exists in users
  for (const col of ["tasks", "templates", "categories", "calendarEvents", "goals", "notebooks", "notes"]) {
    for (const doc of payload.collections[col] || []) {
      if (!doc.owner_id) {
        errors.push(`${col}[${doc.id}]: missing owner_id`);
      } else if (!userIds.has(doc.owner_id)) {
        warnings.push(`${col}[${doc.id}]: orphan owner_id '${doc.owner_id}' not in users`);
      }
    }
  }

  // Partner symmetry check
  const userMap = new Map((payload.collections.users || []).map((u) => [u.id, u]));
  for (const user of payload.collections.users || []) {
    if (user.partner_id) {
      const partner = userMap.get(user.partner_id);
      if (!partner) {
        warnings.push(`user[${user.id}]: partner_id '${user.partner_id}' does not exist`);
      } else if (partner.partner_id !== user.id) {
        warnings.push(`user[${user.id}]: asymmetric partner_id with '${user.partner_id}'`);
      }
    }
  }

  return { errors, warnings, counts: payload.meta.counts };
}

const target = process.argv[2];
try {
  const result = verifyExport(target);
  console.log("Verification summary:", result.counts);
  if (result.warnings.length) {
    console.warn("Warnings:");
    result.warnings.forEach((w) => console.warn("  -", w));
  }
  if (result.errors.length) {
    console.error("Errors:");
    result.errors.forEach((e) => console.error("  -", e));
    process.exit(1);
  }
  console.log("Export integrity check PASSED.");
} catch (err) {
  console.error("Verification failed:", err.message);
  process.exit(1);
}
