#!/usr/bin/env node
// Off-platform backup of the price history tables (read-only against D1).
//
// Why: D1 Time Travel only restores the last ~30 days, and provider_pricing_daily
// is the one record that cannot be re-collected. This writes each table as
// gzipped NDJSON plus a manifest (row counts, sha256) so a weekly workflow can
// keep a copy outside Cloudflare. It only runs SELECTs: nothing is changed,
// pruned or deleted, and it never reads or writes any other table.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { gzipSync, gunzipSync } from "node:zlib";

const execFileAsync = promisify(execFile);
const DEFAULT_DB = "tourticketcompare-demand";
const CHUNK_DAYS = 3;

// Date column used to slice each table into small, non-blocking reads.
export const TABLES = [
  { name: "provider_pricing_daily", dateColumn: "observed_date" },
  { name: "provider_pricing_history", dateColumn: "observed_at" },
  { name: "event_price_timing_checkpoints", dateColumn: null },
  { name: "event_price_timing_events", dateColumn: null }
];

export function dayRanges(minDay, maxDay, step = CHUNK_DAYS) {
  const out = [];
  let cur = Date.parse(`${minDay}T00:00:00Z`);
  const end = Date.parse(`${maxDay}T00:00:00Z`) + 86400000;
  while (cur < end) {
    const next = Math.min(cur + step * 86400000, end);
    out.push([new Date(cur).toISOString().slice(0, 10), new Date(next).toISOString().slice(0, 10)]);
    cur = next;
  }
  return out;
}

export function ndjson(rows) {
  return rows.map((r) => JSON.stringify(r)).join("\n") + (rows.length ? "\n" : "");
}

async function d1(sql, options, runner) {
  const args = ["wrangler", "d1", "execute", options.database, "--remote", "--json", "--command", sql];
  // D1 answers "overloaded" (code 7429) when other jobs burst within a 10 s window:
  // wait and retry, since the export is read-only and safe to repeat.
  let stdout;
  for (let attempt = 0; ; attempt++) {
    try {
      ({ stdout } = await (runner ? runner(args) : execFileAsync("npx", args, { maxBuffer: 64 * 1024 * 1024 })));
      break;
    } catch (error) {
      const overloaded = /7429|overloaded/i.test(`${error?.stdout || ""}${error?.stderr || ""}${error?.message || ""}`);
      if (!overloaded || attempt >= 6) throw error;
      await new Promise((resolve) => setTimeout(resolve, options.retryDelayMs ?? 15000 * (attempt + 1)));
    }
  }
  const root = JSON.parse(stdout);
  return (Array.isArray(root) ? root[0] : root)?.results || [];
}

export async function exportTable(table, options, runner) {
  const [{ n }] = await d1(`SELECT COUNT(*) AS n FROM ${table.name}`, options, runner);
  let rows = [];
  if (!table.dateColumn) {
    rows = await d1(`SELECT * FROM ${table.name} ORDER BY rowid`, options, runner);
  } else {
    const [{ lo, hi }] = await d1(`SELECT substr(MIN(${table.dateColumn}),1,10) AS lo, substr(MAX(${table.dateColumn}),1,10) AS hi FROM ${table.name}`, options, runner);
    if (lo && hi) {
      for (const [from, to] of dayRanges(lo, hi)) {
        // ISO text compares correctly; the upper bound is exclusive.
        rows.push(...(await d1(`SELECT * FROM ${table.name} WHERE ${table.dateColumn} >= '${from}' AND ${table.dateColumn} < '${to}' ORDER BY rowid`, options, runner)));
      }
    }
  }
  // The table can gain rows while we read; a short export is the failure to catch.
  assert.ok(rows.length >= Number(n) * 0.995, `${table.name}: exported ${rows.length} of ${n} rows`);
  return rows;
}

export async function run(options, runner) {
  mkdirSync(options.out, { recursive: true });
  const manifest = { exported_at: new Date().toISOString(), database: options.database, tables: {} };
  for (const table of TABLES) {
    const rows = await exportTable(table, options, runner);
    const gz = gzipSync(ndjson(rows));
    const file = `${table.name}.ndjson.gz`;
    writeFileSync(path.join(options.out, file), gz);
    manifest.tables[table.name] = { file, rows: rows.length, bytes: gz.length, sha256: createHash("sha256").update(gz).digest("hex") };
  }
  writeFileSync(path.join(options.out, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  return manifest;
}

async function selfTest() {
  assert.deepEqual(dayRanges("2026-07-22", "2026-07-25"), [["2026-07-22", "2026-07-25"], ["2026-07-25", "2026-07-26"]]);
  assert.equal(dayRanges("2026-12-08", "2026-12-08").length, 1);
  const data = { provider_pricing_daily: [{ id: "a", observed_date: "2026-12-01" }, { id: "b", observed_date: "2026-12-05" }] };
  const seen = [];
  const runner = async (args) => {
    const sql = args[args.length - 1];
    seen.push(sql);
    assert.match(sql, /^SELECT/, "read-only");
    const t = Object.keys(data).find((k) => sql.includes(` ${k}`));
    let results = [];
    if (/COUNT/.test(sql)) results = [{ n: (data[t] || []).length }];
    else if (/MIN\(/.test(sql)) results = [{ lo: "2026-12-01", hi: "2026-12-05" }];
    else if (t) { const m = sql.match(/>= '([\d-]+)' AND .* < '([\d-]+)'/); results = data[t].filter((r) => r.observed_date >= m[1] && r.observed_date < m[2]); }
    return { stdout: JSON.stringify([{ results }]) };
  };
  const dir = path.join(process.env.TMPDIR || "/tmp", `export-selftest-${process.pid}`);
  const manifest = await run({ out: dir, database: "x" }, runner);
  assert.equal(manifest.tables.provider_pricing_daily.rows, 2);
  assert.ok(seen.every((s) => !/DELETE|UPDATE|INSERT|DROP/i.test(s)));
  assert.equal(gunzipSync((await import("node:fs")).readFileSync(path.join(dir, "provider_pricing_daily.ndjson.gz"))).toString().trim().split("\n").length, 2);
  console.log("export-price-history self-test passed");
}

if (process.argv[1] && import.meta.url === new URL(`file://${path.resolve(process.argv[1])}`).href) {
  const args = process.argv.slice(2);
  const get = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
  if (args.includes("--self-test")) await selfTest();
  else if (args.includes("--help")) console.log("Usage: node scripts/export-price-history.mjs --out <dir> [--database <name>]  (read-only; backs up price history tables)");
  else {
    const manifest = await run({ out: get("--out", "price-history-export"), database: get("--database", DEFAULT_DB) });
    console.log(JSON.stringify(manifest, null, 2));
  }
}
