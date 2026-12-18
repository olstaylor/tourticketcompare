// Revenue intelligence report: which sources, pages, artists and sellers earn
// Impact commission. READ-ONLY: one D1 SELECT over impact_action_ledger (written
// nightly by sync-impact-action-ledger.mjs) joined to analytics_events through
// the click id. It never touches /api/out, tracking or Impact.
//
//   node scripts/report-revenue-by-page.mjs [--since YYYY-MM-DD] [--markdown <file>] [--local]
//   node scripts/report-revenue-by-page.mjs --self-test
//
// Status columns: PENDING = tracked, not locked; APPROVED = locked by Impact;
// REVERSED = commission removed. "Paid" is NOT reported: the Impact Actions API
// gives no order-level payment status, so approved is the strongest state here.
// Referral source comes from the visit that carried the clicked link
// (analytics_events.request_key). Only a page view logged at or before the click counts as the visit; orders without one (e.g. before
// source capture started on 14 Dec, or visitors who declined cookies) show as "unknown", never guessed.

import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { buildD1ReadArgs } from "./lib/d1-read.mjs";
import { humanRedirectSql } from "./lib/human-clicks.mjs";
import { classifyPageType } from "../functions/_funnel.js";

const execFileAsync = promisify(execFile);
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATABASE = "tourticketcompare-demand";
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

export function buildQuery(since) {
  assert.match(since, ISO_DAY);
  return `SELECT l.action_id, l.provider, l.state, l.event_date, l.lock_date, l.payout, l.currency,
  l.attribution, l.artist_slug, l.clicked_at, l.source_path,
  COALESCE(v.lp, l.source_path) landing,
  v.lp visit_landing, v.ref referrer, v.src acquisition_source
FROM impact_action_ledger l
LEFT JOIN (
  SELECT c.click_id,
    (SELECT MIN(COALESCE(p.landing_path, p.source_path)) FROM analytics_events p WHERE p.request_key = c.request_key AND p.created_at >= date('${since}', '-3 days') AND p.created_at <= c.created_at AND p.event_name = 'page_view') lp,
    (SELECT MIN(p.referrer) FROM analytics_events p WHERE p.request_key = c.request_key AND p.created_at >= date('${since}', '-3 days') AND p.created_at <= c.created_at AND p.event_name = 'page_view' AND p.referrer IS NOT NULL) ref,
    (SELECT MIN(p.acquisition_source) FROM analytics_events p WHERE p.request_key = c.request_key AND p.created_at >= date('${since}', '-3 days') AND p.created_at <= c.created_at AND p.event_name = 'page_view' AND p.acquisition_source IN ('ai_assistant','organic_search','social','referral')) src
  FROM analytics_events c WHERE c.event_name = 'outbound_click' AND c.click_id IS NOT NULL AND c.created_at >= date('${since}', '-3 days') AND c.click_id IN (SELECT click_id FROM impact_action_ledger WHERE event_date >= '${since}') GROUP BY c.click_id
) v ON v.click_id = l.click_id
WHERE l.event_date >= '${since}'
ORDER BY l.event_date, l.action_id`;
}

// Human-only seller clicks by page type: page-backed /api/out redirects
// (scripts/lib/human-clicks.mjs), so crawler redirects never enter the table.
export function buildHumanClicksQuery(since) {
  assert.match(since, ISO_DAY);
  return `SELECT COALESCE(page_type, 'other') page_type, COUNT(*) clicks, COUNT(DISTINCT request_key || '|' || substr(created_at, 1, 10)) clickers
FROM analytics_events WHERE ${humanRedirectSql()} AND created_at >= '${since}' GROUP BY 1 ORDER BY clicks DESC`;
}

// Human clicks beside matched-order commission, by the page type the clicked
// button sat on. Observed only: no rate, no projection.
export function renderPageTypes(clickRows, orders, since) {
  const by = new Map();
  const row = (t) => { if (!by.has(t)) by.set(t, { clicks: 0, clickers: 0, orders: 0, gbp: 0 }); return by.get(t); };
  for (const r of clickRows) { const x = row(r.page_type); x.clicks += Number(r.clicks || 0); x.clickers += Number(r.clickers || 0); }
  for (const o of orders.filter((r) => r.attribution === "matched" && r.state !== "REVERSED")) {
    const x = row(o.source_path ? classifyPageType(o.source_path) : "unknown"); x.orders += 1; x.gbp += Number(o.payout || 0);
  }
  const lines = ["", `### Human seller clicks and commission by page type (from ${since}, observed only)`, "",
    "| Page type | Human seller clicks | Visitor-days that clicked | Matched orders | Commission (pending + approved) | Commission per click |", "|---|---|---|---|---|---|"];
  for (const [t, x] of [...by.entries()].sort((a, b) => b[1].gbp - a[1].gbp || b[1].clicks - a[1].clicks))
    lines.push(`| ${t} | ${x.clicks} | ${x.clickers} | ${x.orders} | ${money(x.gbp)} | ${x.clicks ? money(x.gbp / x.clicks) : "n/a"} |`);
  lines.push("", "Clicks are page-backed redirects with suspected-bot home-page redirects removed (not proof of a person). Orders are Impact orders matched to a TTC click, reversed ones excluded. Samples are small: compare page types as observed, not as rates or forecasts.", "");
  return lines.join("\n");
}

// AI-assistant referral line: visitors (distinct request_key, as in
// plans/ai-referral-report-query.sql), those who clicked a seller, matched orders
// and commission by state. Observed only; small samples, no projection.
export function buildAiQuery(since) {
  assert.match(since, ISO_DAY);
  return `WITH ai AS (
  SELECT request_key FROM analytics_events
  WHERE event_name = 'page_view' AND acquisition_source = 'ai_assistant' AND created_at >= '${since}' GROUP BY request_key),
clk AS (
  SELECT DISTINCT request_key, click_id FROM analytics_events
  WHERE event_name = 'outbound_click' AND created_at >= '${since}' AND request_key IN (SELECT request_key FROM ai))
SELECT (SELECT COUNT(*) FROM ai) visitors,
  COUNT(DISTINCT clk.request_key) clickers,
  COUNT(DISTINCT l.action_id) orders,
  ROUND(COALESCE(SUM(CASE WHEN l.state = 'PENDING' THEN l.payout END), 0), 2) pending_gbp,
  ROUND(COALESCE(SUM(CASE WHEN l.state = 'APPROVED' THEN l.payout END), 0), 2) locked_gbp
FROM clk LEFT JOIN impact_action_ledger l ON l.click_id = clk.click_id`;
}

export function renderAi(row, since) {
  const v = Number(row.visitors || 0);
  const total = Number(row.pending_gbp || 0) + Number(row.locked_gbp || 0);
  return ["", `### AI-assistant referrals (visits from ${since}, observed only)`, "",
    "| AI visitors | Visitors who clicked a seller | Attributed orders | Pending | Locked (approved) | Commission per visitor |", "|---|---|---|---|---|---|",
    `| ${v} | ${row.clickers || 0} | ${row.orders || 0} | ${money(row.pending_gbp)} | ${money(row.locked_gbp)} | ${v ? money(total / v) : "n/a"} |`, "",
    `Sample sizes are small (${v} visitors, ${row.orders || 0} orders): treat as observed, not a rate or forecast. A visitor is one request key, not a person. Source capture began 14 Dec, so earlier AI visits may be undercounted.`, ""].join("\n");
}

const HOSTS = [
  [/chatgpt\.com|openai\.com/, "ChatGPT"], [/perplexity/, "Perplexity"], [/gemini\.google|bard\./, "Gemini"],
  [/copilot\.microsoft/, "Copilot"], [/claude\.ai/, "Claude"], [/duckduckgo/, "DuckDuckGo"],
  [/bing\.com/, "Bing"], [/google\./, "Google"], [/yahoo\./, "Yahoo"], [/ecosia/, "Ecosia"]
];

// Source label for one order. No visit recorded -> "unknown", never a guess.
export function sourceOf(row) {
  const ref = String(row.referrer || "").toLowerCase();
  if (ref) {
    for (const [re, name] of HOSTS) if (re.test(ref)) return name;
    return "other referral";
  }
  if (row.acquisition_source === "ai_assistant") return "AI assistant (unnamed)";
  // A recorded visit with no referrer is direct; no recorded visit is unknown.
  return row.visit_landing ? "direct" : "unknown";
}

export function summarise(rows) {
  const bySource = new Map();
  for (const r of rows) {
    const key = sourceOf(r);
    const s = bySource.get(key) || { orders: 0, PENDING: 0, APPROVED: 0, REVERSED: 0 };
    s.orders += 1;
    s[r.state] = (s[r.state] || 0) + Number(r.payout || 0);
    bySource.set(key, s);
  }
  return bySource;
}

const money = (n) => `£${Number(n || 0).toFixed(2)}`;
const clickDay = (v) => (v ? String(v).slice(0, 10) : "");

export function renderMarkdown(rows, since) {
  const matched = rows.filter((r) => r.attribution === "matched");
  const unmatched = rows.filter((r) => r.attribution !== "matched");
  const lines = [`## Revenue by source and page (orders from ${since})`, "",
    "Tracked = pending, Approved = locked by Impact, Reversed = removed. **Paid status is not available** from the Impact Actions API, so approved is the strongest state shown. Only orders matched to a TTC click are attributed below.", ""];
  const bySource = [...summarise(matched).entries()].sort((a, b) => (b[1].PENDING + b[1].APPROVED) - (a[1].PENDING + a[1].APPROVED));
  lines.push("| Source | Orders | Tracked (pending) | Approved | Reversed |", "|---|---|---|---|---|");
  for (const [k, s] of bySource) lines.push(`| ${k} | ${s.orders} | ${money(s.PENDING)} | ${money(s.APPROVED)} | ${money(s.REVERSED)} |`);
  lines.push("", "| Order date | Source | Landing page | Artist | Seller | Click date | State | Commission | Locks |", "|---|---|---|---|---|---|---|---|---|");
  for (const r of matched) lines.push(`| ${r.event_date} | ${sourceOf(r)} | ${r.landing || ""} | ${r.artist_slug || ""} | ${r.provider || ""} | ${clickDay(r.clicked_at)} | ${r.state} | ${money(r.payout)} | ${r.lock_date || ""} |`);
  if (unmatched.length) {
    const t = unmatched.reduce((a, r) => a + Number(r.payout || 0), 0);
    lines.push("", `Not matched to a TTC click: ${unmatched.length} orders, ${money(t)} (no valid Sub ID or no eligible click; not assumed to be TTC).`);
  }
  return lines.join("\n") + "\n";
}

function selfTest() {
  assert.equal(sourceOf({ referrer: "https://chatgpt.com", landing: "/x" }), "ChatGPT");
  assert.equal(sourceOf({ referrer: "https://duckduckgo.com", landing: "/x" }), "DuckDuckGo");
  assert.equal(sourceOf({ referrer: null, visit_landing: "/x" }), "direct");
  assert.equal(sourceOf({ referrer: null, landing: "/x", visit_landing: null }), "unknown");
  const rows = [
    { state: "PENDING", payout: 50.48, referrer: "https://chatgpt.com", landing: "/e", attribution: "matched" },
    { state: "APPROVED", payout: 10, referrer: "https://chatgpt.com", landing: "/e", attribution: "matched" },
    { state: "REVERSED", payout: 5, referrer: "https://chatgpt.com", landing: "/e", attribution: "matched" }
  ];
  const s = summarise(rows).get("ChatGPT");
  assert.deepEqual([s.orders, s.PENDING, s.APPROVED, s.REVERSED], [3, 50.48, 10, 5]);
  assert.throws(() => buildQuery("x'; DROP"));
  assert.throws(() => buildAiQuery("x'; DROP"));
  assert.match(renderAi({ visitors: 44, clickers: 5, orders: 3, pending_gbp: 67.54, locked_gbp: 0 }, "2026-12-01"), /£1\.54/);
  assert.throws(() => buildHumanClicksQuery("x'; DROP"));
  assert.match(buildHumanClicksQuery("2026-12-01"), /outbound_click/);
  const pt = renderPageTypes([{ page_type: "artist", clicks: 10, clickers: 6 }, { page_type: "guide", clicks: 4, clickers: 3 }],
    [{ attribution: "matched", state: "PENDING", payout: 5, source_path: "/artists/x" }, { attribution: "matched", state: "REVERSED", payout: 9, source_path: "/artists/x" }], "2026-12-01");
  assert.match(pt, /\| artist \| 10 \| 6 \| 1 \| £5\.00 \| £0\.50 \|/);
  assert.match(pt, /\| guide \| 4 \| 3 \| 0 \| £0\.00 \| £0\.00 \|/);
  console.log("revenue-by-page self-test ok");
}

async function main() {
  const argv = process.argv.slice(2);
  if (argv.includes("--self-test")) return selfTest();
  const arg = (n) => (argv.includes(n) ? argv[argv.indexOf(n) + 1] : null);
  const since = arg("--since") || "2026-12-01";
  const args = buildD1ReadArgs({ database: DATABASE, remote: !argv.includes("--local"), statements: [{ sql: buildQuery(since) }, { sql: buildAiQuery(since) }, { sql: buildHumanClicksQuery(since) }] });
  const { stdout } = await execFileAsync("npx", args, { cwd: REPO_ROOT, maxBuffer: 1024 * 1024 * 10 });
  const parsed = JSON.parse(stdout);
  if (!parsed[0] || parsed[0].success !== true) throw new Error("revenue query failed");
  if (!parsed[1] || parsed[1].success !== true) throw new Error("AI referral query failed");
  if (!parsed[2] || parsed[2].success !== true) throw new Error("human clicks query failed");
  const md = renderMarkdown(parsed[0].results, since) + renderAi(parsed[1].results[0] || {}, since) + renderPageTypes(parsed[2].results, parsed[0].results, since);
  const out = arg("--markdown");
  if (out) writeFileSync(out, md);
  console.log(md);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(e.message); process.exit(1); });
}
