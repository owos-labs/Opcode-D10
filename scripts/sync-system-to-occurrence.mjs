#!/usr/bin/env node
/**
 * Idempotently upsert Opcode-D10 system/*.md modules into Occurrence lore_entries (Supabase)
 * as type='system', entry_visibility='hidden'.
 *
 * Usage:
 *   node scripts/sync-system-to-occurrence.mjs [--dry-run]
 *
 * Behavior:
 *   - Reads system/manifest.json
 *   - Validates hard TRPG engine caps (content <= 4000 chars, summary <= 180 chars)
 *   - Matches existing rows by entry.id first, or by (parent_id, title, type='system')
 *   - Updates existing rows in place, inserts missing rows, and writes back resolved IDs
 *     into system/manifest.json so repeated runs never create duplicates
 *   - Never touches any non-system lore rows (world-setting lores or human-readable rules)
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const MANIFEST_PATH = path.join(ROOT, "system", "manifest.json");
const MAX_CONTENT_CHARS = 4000;
const MAX_SUMMARY_CHARS = 180;

const args = new Set(process.argv.slice(2));
const dryRun = args.has("--dry-run");

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  for (const line of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith("'") && value.endsWith("'")) ||
      (value.startsWith('"') && value.endsWith('"'))
    ) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = value;
  }
}

const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"));
const worldId = manifest.target_world_id;
if (!worldId || !Array.isArray(manifest.entries) || manifest.entries.length === 0) {
  console.error("Invalid system/manifest.json: missing target_world_id or entries.");
  process.exit(1);
}

// Validate all entries before touching Supabase
const prepared = [];
let hasErrors = false;
for (const entry of manifest.entries) {
  const abs = path.join(ROOT, entry.file);
  if (!fs.existsSync(abs)) {
    console.error(`MISSING FILE: ${entry.file}`);
    hasErrors = true;
    continue;
  }
  const content = fs.readFileSync(abs, "utf8").trim();
  const summary = String(entry.summary || "").trim();
  if (content.length === 0 || content.length > MAX_CONTENT_CHARS) {
    console.error(`CAP VIOLATION content (${content.length}/${MAX_CONTENT_CHARS}): ${entry.file}`);
    hasErrors = true;
  }
  if (summary.length === 0 || summary.length > MAX_SUMMARY_CHARS) {
    console.error(`CAP VIOLATION summary (${summary.length}/${MAX_SUMMARY_CHARS}): ${entry.file}`);
    hasErrors = true;
  }
  prepared.push({ entry, content, summary });
}

if (hasErrors) {
  process.exit(1);
}

if (dryRun) {
  for (const { entry, content, summary } of prepared) {
    console.log(
      `[DRY-RUN] ${entry.id ? "PATCH" : "UPSERT"} ${entry.title} | content=${content.length}/${MAX_CONTENT_CHARS} | summary=${summary.length}/${MAX_SUMMARY_CHARS} | is_auto=${Boolean(entry.is_auto)} | vis=${entry.entry_visibility}`
    );
  }
  console.log(`[DRY-RUN] Validated ${prepared.length}/${prepared.length} system rule modules (0 cap violations).`);
  process.exit(0);
}

const backendEnv = path.resolve(ROOT, "../backend-middle/src/config");
loadEnvFile(path.join(backendEnv, ".env.production"));
loadEnvFile(path.join(backendEnv, ".env"));

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_KEY;
if (!url || !key) {
  console.error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_KEY with write access).");
  process.exit(1);
}

const rest = `${url.replace(/\/$/, "")}/rest/v1/lore_entries`;
const worldsRest = `${url.replace(/\/$/, "")}/rest/v1/worlds`;
const headers = {
  apikey: key,
  Authorization: `Bearer ${key}`,
  "Content-Type": "application/json",
};

// Resolve world owner for NOT NULL `created_by` on INSERT
const worldRes = await fetch(
  `${worldsRest}?id=eq.${encodeURIComponent(worldId)}&select=id,created_by`,
  { headers }
);
if (!worldRes.ok) {
  console.error(`Failed to query target world: ${worldRes.status} ${await worldRes.text()}`);
  process.exit(1);
}
const worldRows = await worldRes.json();
const worldCreatedBy = worldRows?.[0]?.created_by;
if (!worldCreatedBy) {
  console.error(`Target world ${worldId} not found or missing created_by.`);
  process.exit(1);
}

// Fetch existing system entries in target world for idempotent title matching
const existingRes = await fetch(
  `${rest}?parent_type=eq.world&parent_id=eq.${encodeURIComponent(worldId)}&type=eq.system&select=id,title`,
  { headers }
);
if (!existingRes.ok) {
  console.error(`Failed to query existing system entries: ${existingRes.status} ${await existingRes.text()}`);
  process.exit(1);
}
const existingRows = await existingRes.json();
const existingById = new Set(existingRows.map((r) => String(r.id)));
const existingByTitle = new Map(existingRows.map((r) => [String(r.title), String(r.id)]));

let manifestUpdated = false;
for (const { entry, content, summary } of prepared) {
  const matchedId =
    (entry.id && existingById.has(String(entry.id)) ? String(entry.id) : null) ??
    existingByTitle.get(entry.title) ??
    null;

  const payload = {
    parent_type: "world",
    parent_id: worldId,
    title: entry.title,
    content,
    summary,
    type: "system",
    is_auto: Boolean(entry.is_auto),
    entry_visibility: entry.entry_visibility || "hidden",
    weight: Number.isFinite(entry.weight) ? entry.weight : 50,
    tags: Array.isArray(entry.tags) ? entry.tags : [],
    doc_state: null,
    updated_at: new Date().toISOString(),
  };

  if (matchedId) {
    const res = await fetch(`${rest}?id=eq.${encodeURIComponent(matchedId)}`, {
      method: "PATCH",
      headers: { ...headers, Prefer: "return=minimal" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      console.error(`FAIL PATCH ${entry.title} (${matchedId}): ${res.status} ${await res.text()}`);
      process.exit(1);
    }
    if (entry.id !== matchedId) {
      entry.id = matchedId;
      manifestUpdated = true;
    }
    console.log(`OK PATCH ${entry.title} -> ${matchedId} (${content.length} chars)`);
  } else {
    const res = await fetch(rest, {
      method: "POST",
      headers: { ...headers, Prefer: "return=representation" },
      body: JSON.stringify({ ...payload, created_by: worldCreatedBy }),
    });
    if (!res.ok) {
      console.error(`FAIL INSERT ${entry.title}: ${res.status} ${await res.text()}`);
      process.exit(1);
    }
    const inserted = await res.json();
    const newId = String(inserted?.[0]?.id || "");
    if (newId) {
      entry.id = newId;
      manifestUpdated = true;
    }
    console.log(`OK INSERT ${entry.title} -> ${newId} (${content.length} chars)`);
  }
}

if (manifestUpdated) {
  fs.writeFileSync(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  console.log("Updated system/manifest.json with resolved Supabase UUIDs.");
}

console.log(`Synced ${prepared.length} system rule modules to world ${worldId}.`);
