#!/usr/bin/env node
// Weekly read-only Bing Webmaster export (query and page stats, last 28 days) so
// the Monday report can read Bing data without a manual upload. Rewrites the
// rolling `automation:bing-export` issue. Writes no repository file.
// The AI Performance report has no API (CSV download in the Bing UI only).
//
//   BING_WEBMASTER_API_KEY=... GITHUB_TOKEN=... GITHUB_REPOSITORY=... \
//     node scripts/export-bing-webmaster.mjs [--issue] [--json out.json]
//   node scripts/export-bing-webmaster.mjs --self-test
import { writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { upsertIssue as upsertRolling } from "./export-search-console.mjs";

export const SITE = "https://tourticketcompare.com/";
export const LABEL = "automation:bing-export";
export const ISSUE_TITLE = "Bing Webmaster export (last 28 days)";
const API = "https://ssl.bing.com/webmaster/api.svc/json";
const DAYS = 28;
const TOP = 100;
// Per-page queries: the pages with the most impressions, a few queries each.
// GetPageQueryStats is one read-only call per page, so the count stays small.
const PAGE_QUERY_PAGES = 15;
const PAGE_QUERY_MIN_IMPRESSIONS = 20;
const PAGE_QUERY_TOP = 10;

export const parseDate = (s) => {
  const m = /\/Date\((-?\d+)/.exec(String(s || ""));
  return m ? new Date(Number(m[1])) : null;
};

export function aggregate(rows, keyField, now = new Date(), days = DAYS) {
  const cutoff = now.getTime() - days * 86400000;
  const map = new Map();
  for (const r of rows || []) {
    const d = parseDate(r.Date);
    if (d && d.getTime() < cutoff) continue;
    const key = r[keyField];
    if (!key) continue;
    const a = map.get(key) || { key, clicks: 0, impressions: 0, posW: 0 };
    a.clicks += r.Clicks || 0;
    a.impressions += r.Impressions || 0;
    a.posW += (r.AvgImpressionPosition ?? 0) * (r.Impressions || 0);
    map.set(key, a);
  }
  return [...map.values()]
    .map((a) => ({ key: a.key, clicks: a.clicks, impressions: a.impressions, position: a.impressions ? a.posW / a.impressions : 0 }))
    .sort((x, y) => y.clicks - x.clicks || y.impressions - x.impressions);
}

const cell = (t) => String(t).replace(/\|/g, "\\|").replace(/\s+/g, " ").trim();
function table(title, rows) {
  const top = rows.slice(0, TOP);
  const out = [`## ${title} (top ${top.length} of ${rows.length} by clicks)`, "", "| Clicks | Impressions | Avg position | Key |", "|---:|---:|---:|---|"];
  for (const r of top) out.push(`| ${r.clicks} | ${r.impressions} | ${r.position.toFixed(1)} | ${cell(r.key)} |`);
  return out.join("\n");
}

function pageQueryTables(pageQueries) {
  const out = [];
  for (const { page, rows } of pageQueries || []) {
    const top = rows.slice(0, PAGE_QUERY_TOP);
    if (!top.length) continue;
    out.push(`### ${cell(page)}`, "", "| Clicks | Impressions | Avg position | Query |", "|---:|---:|---:|---|");
    for (const r of top) out.push(`| ${r.clicks} | ${r.impressions} | ${r.position.toFixed(1)} | ${cell(r.key)} |`);
    out.push("");
  }
  return out.length
    ? [`## Queries per page (top ${PAGE_QUERY_PAGES} pages by impressions, ${PAGE_QUERY_MIN_IMPRESSIONS}+ impressions)`, "", ...out].join("\n")
    : "";
}

export function render({ queries, pages, pageQueries = [] }, generatedAt = new Date().toISOString()) {
  const sum = (rows, k) => rows.reduce((s, r) => s + r[k], 0);
  return [
    `# ${ISSUE_TITLE}`,
    "",
    `Source: Bing Webmaster API \`${SITE}\`, last ${DAYS} days. Generated ${generatedAt} by \`scripts/export-bing-webmaster.mjs\`. Rewritten weekly; do not edit by hand. The AI Performance report (citations) has no API; it is a manual CSV download in Bing Webmaster Tools.`,
    "",
    `Totals: ${sum(pages, "clicks")} clicks and ${sum(pages, "impressions")} impressions by page; ${sum(queries, "clicks")} clicks and ${sum(queries, "impressions")} impressions by query.`,
    "",
    table("Pages", pages),
    "",
    table("Queries", queries),
    "",
    pageQueryTables(pageQueries),
    ""
  ].join("\n");
}

async function call(method, key, fetchImpl = globalThis.fetch, extra = "") {
  // The key travels in the query string; never print the URL.
  const url = `${API}/${method}?apikey=${encodeURIComponent(key)}&siteUrl=${encodeURIComponent(SITE)}${extra}`;
  const res = await fetchImpl(url, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`Bing ${method} returned ${res.status}`);
  const body = await res.json();
  if (!Array.isArray(body?.d)) throw new Error(`Bing ${method} returned no data array`);
  return body.d;
}

export async function fetchBing(key, fetchImpl, now = new Date()) {
  const [q, p] = [await call("GetQueryStats", key, fetchImpl), await call("GetPageStats", key, fetchImpl)];
  const queries = aggregate(q, "Query", now);
  const pages = aggregate(p, "Query", now);
  // One page failing must not lose the rest of the export: skip it and go on.
  const pageQueries = [];
  const targets = pages.filter((row) => row.impressions >= PAGE_QUERY_MIN_IMPRESSIONS)
    .sort((a, b) => b.impressions - a.impressions || b.clicks - a.clicks)
    .slice(0, PAGE_QUERY_PAGES);
  for (const { key: page } of targets) {
    try {
      const rows = await call("GetPageQueryStats", key, fetchImpl, `&page=${encodeURIComponent(page)}`);
      pageQueries.push({ page, rows: aggregate(rows, "Query", now) });
    } catch {
      // read-only extra; the page and query tables above are the contract
    }
  }
  return { queries, pages, pageQueries };
}

async function selfTest() {
  const now = new Date("2026-12-21T00:00:00Z");
  const d = (iso) => `/Date(${Date.parse(iso)})/`;
  const rows = [
    { Query: "a | b", Clicks: 1, Impressions: 10, AvgImpressionPosition: 4, Date: d("2026-12-10") },
    { Query: "a | b", Clicks: 2, Impressions: 30, AvgImpressionPosition: 8, Date: d("2026-12-11") },
    { Query: "old", Clicks: 99, Impressions: 99, AvgImpressionPosition: 1, Date: d("2026-01-01") },
    { Query: "top", Clicks: 5, Impressions: 20, AvgImpressionPosition: 2, Date: d("2026-12-12") }
  ];
  const agg = aggregate(rows, "Query", now);
  assert.deepEqual(agg.map((r) => r.key), ["top", "a | b"], "drops old rows, ranks by clicks");
  assert.equal(agg[1].clicks, 3);
  assert.equal(agg[1].position, 7, "impression-weighted position");
  const md = render({ queries: agg, pages: agg }, "t");
  assert.ok(md.includes("a \\| b") && md.includes("no API"));
  const seen = [];
  const out = await fetchBing("SECRETKEY", async (url) => {
    seen.push(url);
    return { ok: true, status: 200, json: async () => ({ d: rows }) };
  }, now);
  assert.ok(seen[0].includes("GetQueryStats") && seen[1].includes("GetPageStats"));
  assert.equal(out.queries.length, 2);
  // Per-page queries: only pages with enough impressions, one read-only call each, key never in output.
  assert.ok(seen.slice(2).every((url) => url.includes("GetPageQueryStats") && url.includes("&page=")), "per-page calls use GetPageQueryStats");
  assert.equal(seen.length, 2 + out.pageQueries.length, "one call per qualifying page");
  assert.ok(out.pageQueries.length >= 1 && out.pageQueries.every((entry) => entry.rows.length >= 1));
  const withPages = render(out, "t");
  assert.ok(withPages.includes("## Queries per page") && !withPages.includes("SECRETKEY"));
  assert.ok(!render({ queries: agg, pages: agg }, "t").includes("## Queries per page"), "no section without per-page data");
  // A failing per-page call is skipped, not fatal.
  let n = 0;
  const partial = await fetchBing("SECRETKEY", async () => {
    n += 1;
    if (n > 2) return { ok: false, status: 500 };
    return { ok: true, status: 200, json: async () => ({ d: rows }) };
  }, now);
  assert.equal(partial.pageQueries.length, 0, "per-page failures are skipped");
  assert.equal(partial.queries.length, 2);
  await assert.rejects(() => fetchBing("SECRETKEY", async () => ({ ok: false, status: 401 }), now), (e) => !e.message.includes("SECRETKEY") && /401/.test(e.message));
  console.log("export-bing-webmaster: ok");
}

async function main(argv) {
  if (argv.includes("--self-test")) return selfTest();
  const key = process.env.BING_WEBMASTER_API_KEY;
  if (!key || !key.trim()) throw new Error("BING_WEBMASTER_API_KEY is not set");
  const data = await fetchBing(key.trim());
  const md = render(data);
  const at = argv.indexOf("--json");
  if (at >= 0) writeFileSync(argv[at + 1], JSON.stringify(data));
  if (argv.includes("--issue")) {
    const r = await upsertRolling(md, { label: LABEL, title: ISSUE_TITLE });
    console.log(`${r.created ? "Created" : "Updated"} issue #${r.number}`);
  } else {
    console.log(md);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(`export-bing-webmaster: ${error.message}`);
    process.exit(1);
  });
}
