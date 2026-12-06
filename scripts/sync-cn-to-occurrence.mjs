#!/usr/bin/env node
/**
 * Push Opcode-D10 cn/*.md into Occurrence lore_entries (Supabase).
 * Requires SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY in env (auto-loaded from ../backend-middle/src/config).
 *
 * Usage:
 *   node scripts/sync-cn-to-occurrence.mjs [--set-rule-type] [--dry-run]
 *
 * Mapping: scripts/cn-lore-map.json (ONLY touches the 12 mapped CN rulebook rows;
 * never touches world-setting lores such as 仓津市 / 南岛共和国 / 渚市：地下世界).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const MAP = JSON.parse(fs.readFileSync(path.join(__dirname, "cn-lore-map.json"), "utf8"));

const args = new Set(process.argv.slice(2));
const setRuleType = args.has("--set-rule-type");
const dryRun = args.has("--dry-run");
const wipeDocState = !args.has("--keep-doc-state");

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

const backendEnv = path.resolve(ROOT, "../backend-middle/src/config");
loadEnvFile(path.join(backendEnv, ".env.production"));
loadEnvFile(path.join(backendEnv, ".env"));

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_KEY;
if (!dryRun && (!url || !key)) {
  console.error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_KEY with write access).");
  process.exit(1);
}

const rest = url ? `${url.replace(/\/$/, "")}/rest/v1/lore_entries` : "";

for (const { id, file } of MAP) {
  const abs = path.join(ROOT, file);
  const content = fs.readFileSync(abs, "utf8");
  const patch = {
    content,
    updated_at: new Date().toISOString(),
    ...(wipeDocState ? { doc_state: null } : {}),
    ...(setRuleType ? { type: "rule", is_auto: false } : {}),
  };

  if (dryRun) {
    console.log(
      `[DRY-RUN] PATCH ${file} -> ${id} (${content.length} chars${setRuleType ? ", type=rule, is_auto=false" : ""}${wipeDocState ? ", doc_state=null" : ""})`
    );
    continue;
  }

  const response = await fetch(`${rest}?id=eq.${id}`, {
    method: "PATCH",
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      Prefer: "return=minimal",
    },
    body: JSON.stringify(patch),
  });
  if (!response.ok) {
    const body = await response.text();
    console.error(`FAIL ${file} (${id}): ${response.status} ${body}`);
    process.exit(1);
  }
  console.log(
    `OK ${file} -> ${id} (${content.length} chars${setRuleType ? ", type=rule" : ""}${wipeDocState ? ", doc_state wiped" : ""})`
  );
}

console.log(`${dryRun ? "[DRY-RUN] Verified" : "Synced"} ${MAP.length} CN rulebook entries.`);
