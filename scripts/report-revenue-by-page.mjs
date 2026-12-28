// Revenue intelligence report: which sources, pages, artists and sellers earn
// Impact commission. READ-ONLY: one D1 SELECT over impact_action_ledger (written
// nightly by sync-impact-action-ledger.mjs) joined to analytics_events through
// the click id. It never touches /api/out, tracking or Impact.
//
//   node scripts/report-revenue-by-page.mjs [--since YYYY-MM-DD] [--markdown <file>] [--local]
//       [--click-from YYYY-MM-DD --click-to YYYY-MM-DD [--campaign <utm_campaign>] [--review-date YYYY-MM-DD]]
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
import { isPublicRun, WITHHELD } from "./lib/public-run.mjs";

const execFileAsync = promisify(execFile);
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATABASE = "tourticketcompare-demand";
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

export function buildQuery(since) {
  assert.match(since, ISO_DAY);
  return `SELECT l.action_id, l.provider, l.state, l.event_date, l.lock_date, l.payout, l.currency,
  l.attribution, l.artist_slug, l.clicked_at, l.source_path, l.click_id,
  COALESCE(v.lp, l.source_path) landing,
  v.lp visit_landing, v.ref referrer, v.src acquisition_source
FROM impact_action_ledger l
LEFT JOIN (
  SELECT c.click_id, pv.lp, pv.ref, pv.src FROM (
    SELECT c0.click_id, c0.request_key, c0.created_at,
      (SELECT p.id FROM analytics_events p WHERE p.request_key = c0.request_key AND p.created_at >= date('${since}', '-30 days') AND p.created_at <= c0.created_at AND p.event_name = 'page_view' ORDER BY (p.acquisition_source IS NULL), p.created_at DESC LIMIT 1) pid
    FROM analytics_events c0 WHERE c0.event_name = 'outbound_click' AND c0.click_id IS NOT NULL AND c0.created_at >= date('${since}', '-30 days') AND c0.click_id IN (SELECT click_id FROM impact_action_ledger WHERE event_date >= '${since}') GROUP BY c0.click_id
  ) c
  LEFT JOIN (SELECT id, COALESCE(landing_path, source_path) lp, referrer ref, acquisition_source src FROM analytics_events) pv ON pv.id = c.pid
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
  for (const o of orders.filter((r) => r.attribution === "matched" && r.state !== "REVERSED" && (!r.currency || r.currency === "GBP"))) {
    const x = row(o.source_path ? classifyPageType(o.source_path) : "unknown"); x.orders += 1; x.gbp += Number(o.payout || 0);
  }
  const lines = ["", `### Human seller clicks and commission by page type (from ${since}, observed only)`, "",
    "| Page type | Human seller clicks | Visitor-days that clicked | Matched orders | Commission (pending + approved) | Commission ÷ clicks (mixed dates, not a rate) |", "|---|---|---|---|---|---|"];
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
  SELECT request_key, MIN(created_at) first_ai FROM analytics_events
  WHERE event_name = 'page_view' AND acquisition_source = 'ai_assistant' AND created_at >= '${since}' GROUP BY request_key),
clk AS (
  SELECT DISTINCT c.request_key, c.click_id FROM analytics_events c JOIN ai ON ai.request_key = c.request_key
  WHERE c.event_name = 'outbound_click' AND c.created_at >= ai.first_ai)
SELECT (SELECT COUNT(*) FROM ai) visitors,
  COUNT(DISTINCT clk.request_key) clickers,
  COUNT(DISTINCT CASE WHEN l.currency IS NULL OR l.currency = 'GBP' THEN l.action_id END) orders,
  ROUND(COALESCE(SUM(CASE WHEN l.state = 'PENDING' AND (l.currency IS NULL OR l.currency = 'GBP') THEN l.payout END), 0), 2) pending_gbp,
  ROUND(COALESCE(SUM(CASE WHEN l.state = 'APPROVED' AND (l.currency IS NULL OR l.currency = 'GBP') THEN l.payout END), 0), 2) locked_gbp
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

// ---- Visitors, seller clicks and orders by page type and by source -----------
// Existing data only. Visitors are visitor-days (one request key per UTC day) with
// a page_view. Known crawlers are dropped at ingest, but the report may not read
// user_agent, so unflagged automation can remain in visitor counts. Clicks are
// page-backed redirects (bot redirects with no page view never enter).
const SOURCE_BUCKETS = "'ai_assistant','organic_search','social','referral','paid','email'";
const SOURCE_LABEL = { ai_assistant: "AI assistant", organic_search: "Search", social: "Social", referral: "Other referral", paid: "Paid", email: "Email", none: "Direct or unattributed", unknown: "No recorded visit (orders only)" };

// Days confirmed as bot traffic are left out of the visitor and click tables.
// Add a day only after checking it (the report cannot read user_agent).
//   2026-12-22: 441 visitor-days against ~100 normally, mostly old or fake
//   browsers (confirmed 23 Dec, see #2972).
//   2026-12-24: ~2,100 eligible seller clicks against ~135 a day, ~2,600 of the
//   day's raw clicks from one Windows Chrome/15x signature that normally sends
//   10 to 50 a day (checked 28 Dec). That signature also has real users, so the
//   whole day is left out of click columns instead of filtering by browser.
// Any other day above 3x the window median is only FLAGGED, never removed: a
// press story or a big on-sale is a real surge we want to see.
export const CONFIRMED_BOT_DAYS = ["2026-12-22", "2026-12-24"];
export function buildDailyVisitorsQuery(since) {
  assert.match(since, ISO_DAY);
  return `SELECT substr(created_at, 1, 10) day, COUNT(DISTINCT request_key) visitor_days
FROM analytics_events WHERE event_name = 'page_view' AND request_key IS NOT NULL AND created_at >= '${since}' GROUP BY 1`;
}

export function spikeDays(rows, factor = 3) {
  const v = rows.map((r) => Number(r.visitor_days || 0)).sort((a, b) => a - b);
  if (v.length < 5) return [];
  const mid = v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2;
  return rows.filter((r) => Number(r.visitor_days || 0) > factor * mid).map((r) => r.day).sort();
}

const excludeSql = (days, col = "created_at") => {
  for (const d of days) assert.match(d, ISO_DAY);
  return days.length ? ` AND substr(${col}, 1, 10) NOT IN (${days.map((d) => `'${d}'`).join(", ")})` : "";
};

// Human clicks per visitor-day, the same page-backed filter as the funnel report.
function clickDaysCte(since, exclude) {
  return `clk AS (
  SELECT request_key rk, substr(created_at, 1, 10) d, COUNT(*) clicks
  FROM analytics_events WHERE ${humanRedirectSql().replace('AND seen.request_key IS NOT NULL)', `AND seen.request_key IS NOT NULL AND seen.created_at >= '${since}')`)} AND created_at >= '${since}'${excludeSql(exclude)} GROUP BY 1, 2)`;
}

// Visitor-days per page type with the clickers taken from the SAME visitor-days
// (a visitor-day that viewed the type and clicked a seller that day), so a rate
// can never exceed 100%. Seller clicks by the clicked button's page type come
// from buildHumanClicksQuery and are shown beside it, not divided.
export function buildVisitorsByTypeQuery(since, exclude = []) {
  assert.match(since, ISO_DAY);
  return `WITH vd AS (
  SELECT COALESCE(page_type, 'other') pt, request_key rk, substr(created_at, 1, 10) d
  FROM analytics_events WHERE event_name = 'page_view' AND request_key IS NOT NULL AND created_at >= '${since}'${excludeSql(exclude)} GROUP BY 1, 2, 3),
${clickDaysCte(since, exclude)}
SELECT vd.pt page_type, COUNT(*) visitor_days, COUNT(clk.rk) clickers
FROM vd LEFT JOIN clk ON clk.rk = vd.rk AND clk.d = vd.d GROUP BY 1`;
}

// Source of a visitor-day = its FIRST labelled page view that day (a later visit
// from another source cannot take over an earlier click).
export function buildSourceFunnelQuery(since, exclude = []) {
  assert.match(since, ISO_DAY);
  return `WITH vd AS (
  SELECT request_key rk, substr(created_at, 1, 10) d,
    MIN(CASE WHEN acquisition_source IN (${SOURCE_BUCKETS}) THEN created_at || '|' || acquisition_source END) first_src
  FROM analytics_events WHERE event_name = 'page_view' AND request_key IS NOT NULL AND created_at >= '${since}'${excludeSql(exclude)} GROUP BY 1, 2),
${clickDaysCte(since, exclude)}
SELECT COALESCE(substr(vd.first_src, instr(vd.first_src, '|') + 1), 'none') src, COUNT(*) visitor_days, COUNT(clk.rk) clickers, COALESCE(SUM(clk.clicks), 0) clicks
FROM vd LEFT JOIN clk ON clk.rk = vd.rk AND clk.d = vd.d GROUP BY 1`;
}

// Bucket an order the same way as the visit sources above, from sourceOf() so
// the paid/email campaign channels and the exact-hostname matching are shared.
export function bucketOf(row) {
  const label = sourceOf(row);
  if (label === "paid" || label === "email" || label === "social" || label.startsWith("social ")) return label.split(" ")[0];
  if (label === "unknown") return "unknown";
  if (label === "direct or unattributed") return "none";
  if (label.startsWith("AI assistant") || ["ChatGPT", "Perplexity", "Gemini", "Copilot", "Claude"].includes(label)) return "ai_assistant";
  if (label.startsWith("search") || ["DuckDuckGo", "Bing", "Google", "Yahoo", "Ecosia"].includes(label)) return "organic_search";
  return "referral";
}

const pct = (n, d) => (d ? `${((100 * n) / d).toFixed(1)}%` : "n/a");

export function renderPerformanceViews(typeVisitors, typeClicks, srcRows, orders, since, excluded = [], busy = []) {
  const ok = orders.filter((r) => r.attribution === "matched" && r.state !== "REVERSED" && (!r.currency || r.currency === "GBP"));
  const types = new Map();
  const t = (k) => { if (!types.has(k)) types.set(k, { v: 0, cl: 0, c: 0, o: 0, g: 0 }); return types.get(k); };
  for (const r of typeVisitors) { const x = t(r.page_type); x.v += Number(r.visitor_days || 0); x.cl += Number(r.clickers || 0); }
  for (const r of typeClicks) t(r.page_type).c += Number(r.clicks || 0);
  for (const o of ok) { const x = t(o.source_path ? classifyPageType(o.source_path) : "unknown"); x.o += 1; x.g += Number(o.payout || 0); }
  const lines = ["", `### Performance by page type (from ${since}, observed only)`, "",
    "| Page type | Visitor-days | Visitor-days that clicked a seller | Click rate | Seller clicks | Matched orders | Commission |", "|---|---|---|---|---|---|---|"];
  for (const [k, x] of [...types.entries()].sort((a, b) => b[1].v - a[1].v)) lines.push(`| ${k} | ${x.v} | ${x.cl} | ${pct(x.cl, x.v)} | ${x.c} | ${x.o} | ${money(x.g)} |`);
  const src = new Map();
  const s = (k) => { if (!src.has(k)) src.set(k, { v: 0, cl: 0, c: 0, o: 0, g: 0 }); return src.get(k); };
  for (const r of srcRows) { const x = s(r.src); x.v += Number(r.visitor_days || 0); x.cl += Number(r.clickers || 0); x.c += Number(r.clicks || 0); }
  for (const o of ok) { const x = s(bucketOf(o)); x.o += 1; x.g += Number(o.payout || 0); }
  lines.push("", `### Performance by traffic source (from ${since}, observed only)`, "",
    "| Source | Visitor-days | Visitor-days that clicked a seller | Click rate | Seller clicks | Matched orders | Commission |", "|---|---|---|---|---|---|---|");
  for (const [k, x] of [...src.entries()].sort((a, b) => b[1].v - a[1].v)) lines.push(`| ${SOURCE_LABEL[k] || k} | ${x.v} | ${x.cl} | ${pct(x.cl, x.v)} | ${x.c} | ${x.o} | ${money(x.g)} |`);
  if (excluded.length) lines.push("", `Left out of the visitor and click columns above: ${excluded.join(", ")} (confirmed bot traffic). Commission columns still include every matched order.`);
  if (busy.length) lines.push("", `Unusually busy days, still counted: ${busy.join(", ")} (more than 3x the window median visitor-days). Check whether this is a real surge or automation before reading the rates.`);
  lines.push("", "A visitor-day is one anonymous visitor key on one UTC day, not a person. Known crawlers are dropped at ingest, but unflagged automation can remain in visitor counts, so click rates are a floor. Clicks are page-backed redirects only. Visitor-days are counted once per page type they viewed, so page-type rows add to more than the total; the click rate counts visitor-days of that page type that clicked a seller the same day, while seller clicks count the clicked button's own page type. A visitor-day takes the first labelled source it showed that day; orders take the source of the visit just before their click. Orders with no recorded visit sit in their own row. Source labels exist only from 14 Dec and many phone visitors carry no referrer, so \"Direct or unattributed\" is a catch-all. Commission is matched Impact orders (pending + approved); Ticombo sales are paid through Partnerize and are not included. Small samples: compare as observed, not as rates or forecasts.", "");
  return lines.join("\n");
}

// ---- Fixed click-date cohort (--click-from / --click-to) -------------------
// Membership is decided by the CLICK time only: human seller redirects (the same
// page-backed filter as the funnel report) inside [from, to] UTC days. Orders are
// the ledger rows whose click_id belongs to one of those clicks, read as they stand
// today. Order date never selects anything, so no per-click figure here divides
// orders chosen by one date by clicks chosen by another. Currencies stay apart,
// unmatched orders are a separate line, and PENDING is provisional (not zero, not
// approved). Paid is not reported (no payment status in the Actions API).
const CAMPAIGN = /^[a-z0-9][a-z0-9_-]{0,59}$/;

function windowSql(from, to, alias = "c") {
  assert.match(from, ISO_DAY); assert.match(to, ISO_DAY);
  assert.ok(from <= to, "click-from must not be after click-to");
  return `${alias}.created_at >= '${from}' AND ${alias}.created_at < date('${to}', '+1 day')`;
}
const dayKey = (a) => `(${a}.request_key || '|' || substr(${a}.created_at, 1, 10))`;

function campaignClause(from, to, campaign) {
  if (!campaign) return "";
  assert.match(campaign, CAMPAIGN);
  return ` AND ${dayKey("c")} IN (SELECT ${dayKey("t")} FROM analytics_events t WHERE t.event_name = 'page_view' AND t.utm_campaign = '${campaign}' AND t.request_key IS NOT NULL AND ${windowSql(from, to, "t")})`;
}

export function buildCohortTotalsQuery(from, to, campaign = null) {
  const w = windowSql(from, to);
  const visits = campaign
    ? `(SELECT COUNT(*) FROM (SELECT 1 FROM analytics_events c WHERE c.event_name = 'page_view' AND c.utm_campaign = '${(assert.match(campaign, CAMPAIGN), campaign)}' AND c.request_key IS NOT NULL AND ${w} GROUP BY c.request_key, substr(c.created_at, 1, 10)))`
    : `(SELECT COUNT(*) FROM (SELECT 1 FROM analytics_events c WHERE c.event_name = 'page_view' AND c.request_key IS NOT NULL AND ${w} GROUP BY c.request_key, substr(c.created_at, 1, 10)))`;
  const cc = campaignClause(from, to, campaign);
  return `SELECT ${visits} visitor_days,
  (SELECT COUNT(*) FROM analytics_events c WHERE ${humanRedirectSql("c")} AND ${w}${cc}) redirects,
  (SELECT COUNT(DISTINCT ${dayKey("c")}) FROM analytics_events c WHERE ${humanRedirectSql("c")} AND ${w}${cc}) clicker_days,
  (SELECT COUNT(DISTINCT c.click_id) FROM analytics_events c WHERE ${humanRedirectSql("c")} AND ${w}${cc} AND c.click_id IN (SELECT click_id FROM impact_action_ledger WHERE click_id IS NOT NULL)) clicks_with_order`;
}

export function buildCohortOrdersQuery(from, to, campaign = null) {
  const w = windowSql(from, to);
  return `SELECT l.state, COALESCE(l.currency, 'unknown') currency, l.payout, l.lock_date
FROM impact_action_ledger l
WHERE l.attribution = 'matched' AND l.click_id IN (SELECT c.click_id FROM analytics_events c WHERE ${humanRedirectSql("c")} AND c.click_id IS NOT NULL AND ${w}${campaignClause(from, to, campaign)})`;
}

// Orders that cannot be tied to a TTC click, by ORDER date in the same window.
// Reported apart; never added to the cohort.
export function buildCohortUnmatchedQuery(from, to) {
  assert.match(from, ISO_DAY); assert.match(to, ISO_DAY);
  return `SELECT attribution, state, COALESCE(currency, 'unknown') currency, COUNT(*) n, ROUND(COALESCE(SUM(payout), 0), 2) payout
FROM impact_action_ledger WHERE attribution != 'matched' AND event_date >= '${from}' AND event_date <= '${to}' GROUP BY 1, 2, 3 ORDER BY 1, 2, 3`;
}

// Pure aggregation: per currency, orders and commission by state, plus the pending
// amount that locks after the review date (lock_date strictly later, or unknown).
export function summariseCohort(orders, reviewDate) {
  const by = new Map();
  for (const o of orders) {
    const cur = o.currency || "unknown";
    const x = by.get(cur) || { orders: 0, PENDING: 0, APPROVED: 0, REVERSED: 0, locksAfter: 0, other: 0, unknownPayout: 0 };
    x.orders += 1;
    // A NULL payout is "not known", never a sourced zero: count it so totals can say they are incomplete.
    if (o.payout === null || o.payout === undefined) x.unknownPayout += 1;
    const amount = Number(o.payout || 0);
    if (o.state === "PENDING" || o.state === "APPROVED" || o.state === "REVERSED") x[o.state] += amount; else x.other += amount;
    if (o.state === "PENDING" && (!o.lock_date || String(o.lock_date).slice(0, 10) > reviewDate)) x.locksAfter += amount;
    by.set(cur, x);
  }
  return by;
}

const sym = (cur) => (cur === "GBP" ? "£" : `${cur} `);
const amt = (cur, n) => `${sym(cur)}${Number(n || 0).toFixed(2)}`;

export function renderCohort({ totals, orders, unmatched = [], from, to, review, campaign = null }) {
  const t = totals || {};
  const by = summariseCohort(orders, review);
  const label = campaign ? `campaign ${campaign}` : "all human seller clicks";
  const lines = ["", `### Click-date cohort: ${label}, clicks ${from} to ${to} UTC (read ${review})`, "",
    "| Cohort | Count |", "|---|---|",
    `| Visitor-days with a page view${campaign ? " tagged with the campaign" : ""} | ${t.visitor_days ?? 0} |`,
    `| Human seller redirects | ${t.redirects ?? 0} |`,
    `| Visitor-days that clicked a seller | ${t.clicker_days ?? 0} |`,
    `| Clicks that carry at least one matched order | ${t.clicks_with_order ?? 0} |`, "",
    "| Currency | Matched orders | Pending (provisional) | Approved | Reversed | Of pending: locks after " + review + " |", "|---|---|---|---|---|---|"];
  if (!by.size) lines.push("| none | 0 | 0 | 0 | 0 | 0 |");
  for (const [cur, x] of [...by.entries()].sort()) lines.push(`| ${cur} | ${x.orders} | ${amt(cur, x.PENDING)} | ${amt(cur, x.APPROVED)} | ${amt(cur, x.REVERSED)} | ${amt(cur, x.locksAfter)} |`);
  for (const [cur, x] of [...by.entries()].sort()) if (x.unknownPayout) lines.push("", `Incomplete: ${x.unknownPayout} ${cur} order(s) have an unknown payout, so the ${cur} totals above are a lower bound, not complete.`);
  lines.push("", "Paid: not verified (the Impact Actions API gives no payment status). Pending is provisional: not approved, not zero, not a forecast. One click can carry more than one order. A visitor-day is one visitor key on one UTC day, not a person; page-backed is not proof of a person.");
  if (campaign) lines.push("Campaign comes from the tagged page view on the same visitor-day as the click (no id is shared with the click), so it is an observed association, not a measured effect.");
  if (unmatched.length) {
    lines.push("", `Orders not tied to a TTC click, by order date ${from} to ${to} (separate; not in the cohort):`, "", "| Reason | State | Currency | Orders | Commission |", "|---|---|---|---|---|");
    for (const u of unmatched) lines.push(`| ${u.attribution} | ${u.state} | ${u.currency} | ${u.n} | ${amt(u.currency, u.payout)} |`);
  }
  return lines.join("\n") + "\n";
}

// Match stored origins on DNS label boundaries. Unknown regional domains
// keep their channel without guessing the engine from a substring.
const AI_HOSTS = [
  ["chatgpt.com", "ChatGPT"], ["openai.com", "ChatGPT"], ["perplexity.ai", "Perplexity"],
  ["gemini.google.com", "Gemini"], ["bard.google.com", "Gemini"],
  ["copilot.microsoft.com", "Copilot"], ["copilot.com", "Copilot"], ["claude.ai", "Claude"]
];
const SEARCH_HOSTS = [
  ["duckduckgo.com", "DuckDuckGo"], ["bing.com", "Bing"], ["ecosia.org", "Ecosia"],
  ["google.com", "Google"], ["google.co.uk", "Google"], ["google.ca", "Google"],
  ["google.com.au", "Google"], ["yahoo.com", "Yahoo"], ["yahoo.co.jp", "Yahoo"]
];

function originHost(ref) {
  if (!ref) return "";
  try {
    const url = new URL(ref);
    if (url.protocol === "http:" || url.protocol === "https:") return url.hostname.replace(/\.$/, "");
  } catch {
    // Malformed historical values cannot identify a provider.
  }
  return "";
}

export function sourceOf(row) {
  const source = row.acquisition_source;
  // Respect explicit campaign classifications from _funnel.js even when
  // the originating site is also a known search engine or assistant.
  if (source === "paid" || source === "email") return source;
  if (source === "social") return row.referrer ? "social" : "social (network not recorded)";
  const host = originHost(row.referrer);
  const matches = ([domain]) => host === domain || host.endsWith(`.${domain}`);
  const assistant = AI_HOSTS.find(matches);
  if (assistant) return assistant[1];
  if (source === "ai_assistant") return "AI assistant (unnamed)";
  const search = SEARCH_HOSTS.find(matches);
  if (search) return search[1];
  if (source === "organic_search") return "search (engine not recorded)";
  if (host) return "other referral";
  if (source === "referral" || row.referrer) return "referral (host not recorded)";
  // A recorded visit with no referrer and no source may be direct or unattributed
  // (privacy-stripped referrers look the same); no recorded visit is unknown.
  return row.visit_landing ? "direct or unattributed" : "unknown";
}

export function summarise(rows) {
  const bySource = new Map();
  for (const r of rows) {
    const key = sourceOf(r);
    const s = bySource.get(key) || { orders: 0, clicks: new Set(), PENDING: 0, APPROVED: 0, REVERSED: 0 };
    s.orders += 1;
    // One click can carry more than one order: count distinct converting clicks too.
    s.clicks.add(r.click_id || `order:${r.action_id}`);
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
  lines.push("| Source | Orders | Distinct converting clicks | Tracked (pending) | Approved | Reversed |", "|---|---|---|---|---|---|");
  for (const [k, s] of bySource) lines.push(`| ${k} | ${s.orders} | ${s.clicks.size} | ${money(s.PENDING)} | ${money(s.APPROVED)} | ${money(s.REVERSED)} |`);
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
  assert.match(buildQuery("2026-12-01"), /referrer ref, acquisition_source src/);
  for (const acquisition_source of ["email", "paid"]) {
    assert.equal(sourceOf({ acquisition_source, visit_landing: "/x" }), acquisition_source);
    assert.equal(sourceOf({ acquisition_source, referrer: "https://www.google.com" }), acquisition_source);
  }
  for (const referrer of ["https://notchatgpt.com", "https://notbing.com", "https://bing.com.example.org", "https://example.org/?via=chatgpt.com"]) {
    assert.equal(sourceOf({ referrer }), "other referral");
  }
  assert.equal(sourceOf({ referrer: "https://www.google.co.uk" }), "Google");
  assert.equal(sourceOf({ referrer: "https://gemini.google.com" }), "Gemini");
  assert.equal(sourceOf({ referrer: "https://www.google.de", acquisition_source: "organic_search" }), "search (engine not recorded)");
  assert.equal(sourceOf({ referrer: "https://www.bing.com", acquisition_source: "ai_assistant" }), "AI assistant (unnamed)");
  assert.equal(sourceOf({ referrer: null, visit_landing: "/x" }), "direct or unattributed");
  assert.equal(sourceOf({ referrer: null, acquisition_source: "referral", visit_landing: "/x" }), "referral (host not recorded)");
  assert.equal(sourceOf({ referrer: null, landing: "/x", visit_landing: null }), "unknown");
  const rows = [
    { state: "PENDING", payout: 50.48, referrer: "https://chatgpt.com", landing: "/e", attribution: "matched" },
    { state: "APPROVED", payout: 10, referrer: "https://chatgpt.com", landing: "/e", attribution: "matched" },
    { state: "REVERSED", payout: 5, referrer: "https://chatgpt.com", landing: "/e", attribution: "matched" }
  ];
  const dup = summarise([{ state: "PENDING", payout: 1, referrer: "https://chatgpt.com", click_id: "a" }, { state: "PENDING", payout: 2, referrer: "https://chatgpt.com", click_id: "a" }]).get("ChatGPT");
  assert.equal(dup.orders, 2);
  assert.equal(dup.clicks.size, 1);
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
  assert.throws(() => buildVisitorsByTypeQuery("x'; DROP"));
  assert.throws(() => buildSourceFunnelQuery("x'; DROP"));
  assert.match(buildSourceFunnelQuery("2026-12-01"), /seen\.created_at >= '2026-12-01'/);
  assert.deepEqual(spikeDays([100, 95, 117, 98, 441, 99].map((n, i) => ({ day: `2026-12-${17 + i}`, visitor_days: n }))), ["2026-12-21"]);
  assert.deepEqual(spikeDays([{ day: "a", visitor_days: 1 }]), []);
  assert.match(buildVisitorsByTypeQuery("2026-12-01", ["2026-12-22"]), /NOT IN \('2026-12-22'\)/);
  assert.match(buildSourceFunnelQuery("2026-12-01", ["2026-12-22"]), /NOT IN \('2026-12-22'\)[\s\S]*NOT IN \('2026-12-22'\)/);
  assert.match(renderPerformanceViews([], [], [], [], "2026-12-01", ["2026-12-22"]), /Left out of the visitor and click columns above: 2026-12-22 \(confirmed bot traffic\)/);
  assert.match(renderPerformanceViews([], [], [], [], "2026-12-01", [], ["2027-01-05"]), /Unusually busy days, still counted: 2027-01-05/);
  assert.deepEqual(CONFIRMED_BOT_DAYS, ["2026-12-22", "2026-12-24"]);
  assert.equal(bucketOf({ referrer: "https://chatgpt.com" }), "ai_assistant");
  assert.equal(bucketOf({ referrer: "https://www.bing.com/" }), "organic_search");
  assert.equal(bucketOf({ referrer: "https://notchatgpt.com" }), "referral");
  assert.equal(bucketOf({ acquisition_source: "paid", referrer: "https://www.google.com" }), "paid");
  assert.equal(bucketOf({ acquisition_source: "email" }), "email");
  assert.equal(bucketOf({ acquisition_source: "social" }), "social");
  assert.equal(bucketOf({}), "unknown");
  assert.equal(bucketOf({ visit_landing: "/x" }), "none");
  assert.match(buildVisitorsByTypeQuery("2026-12-01"), /vd\.rk AND clk\.d = vd\.d GROUP BY 1/);
  assert.match(buildSourceFunnelQuery("2026-12-01"), /MIN\(CASE WHEN/);
  assert.equal(bucketOf({ referrer: null, landing: "/x", visit_landing: null }), "unknown");
  const pv = renderPerformanceViews([{ page_type: "artist", visitor_days: 200, clickers: 20 }], [{ page_type: "artist", clicks: 30, clickers: 25 }],
    [{ src: "none", visitor_days: 150, clickers: 12, clicks: 18 }, { src: "ai_assistant", visitor_days: 50, clickers: 8, clicks: 12 }],
    [{ attribution: "matched", state: "PENDING", payout: 5, source_path: "/artists/x", referrer: "https://chatgpt.com" }], "2026-12-01");
  assert.match(pv, /\| artist \| 200 \| 20 \| 10\.0% \| 30 \| 1 \| £5\.00 \|/);
  assert.match(pv, /\| AI assistant \| 50 \| 8 \| 16\.0% \| 12 \| 1 \| £5\.00 \|/);
  assert.throws(() => buildCohortTotalsQuery("2026-12-18", "2026-12-01"));
  assert.throws(() => buildCohortOrdersQuery("2026-12-01", "2026-12-17", "x'; DROP"));
  assert.match(buildCohortOrdersQuery("2026-12-01", "2026-12-17"), /created_at < date\('2026-12-17', '\+1 day'\)/);
  assert.match(buildCohortTotalsQuery("2026-12-01", "2026-12-17", "eagles-sphere-jan"), /utm_campaign = 'eagles-sphere-jan'/);
  const co = summariseCohort([
    { state: "PENDING", currency: "GBP", payout: 5.78, lock_date: "2027-01-05" },
    { state: "PENDING", currency: "GBP", payout: 75.53, lock_date: "2027-01-16" },
    { state: "PENDING", currency: "GBP", payout: 10, lock_date: null },
    { state: "APPROVED", currency: "GBP", payout: 4 },
    { state: "PENDING", currency: "EUR", payout: 3, lock_date: "2027-01-15" }
  ], "2027-01-15");
  assert.equal(co.get("GBP").orders, 4);
  assert.equal(Number(co.get("GBP").PENDING.toFixed(2)), 91.31);
  assert.equal(Number(co.get("GBP").locksAfter.toFixed(2)), 85.53);
  assert.equal(co.get("EUR").locksAfter, 0);
  assert.equal(co.get("GBP").unknownPayout, 0);
  const unk = summariseCohort([{ state: "PENDING", currency: "GBP", payout: null, lock_date: "2027-02-01" }, { state: "PENDING", currency: "GBP", payout: 3, lock_date: "2027-02-01" }], "2027-01-15");
  assert.equal(unk.get("GBP").unknownPayout, 1);
  assert.match(renderCohort({ totals: {}, orders: [{ state: "PENDING", currency: "GBP", payout: null }], from: "2026-12-01", to: "2026-12-17", review: "2027-01-15" }), /Incomplete: 1 GBP order\(s\) have an unknown payout/);
  const md = renderCohort({ totals: { visitor_days: 10, redirects: 4, clicker_days: 3, clicks_with_order: 2 }, orders: [{ state: "PENDING", currency: "GBP", payout: 5, lock_date: "2027-02-01" }, { state: "PENDING", currency: "EUR", payout: 2, lock_date: "2027-01-01" }], unmatched: [{ attribution: "no_sub_id", state: "APPROVED", currency: "GBP", n: 1, payout: 4 }], from: "2026-12-01", to: "2026-12-17", review: "2027-01-15" });
  assert.match(md, /\| GBP \| 1 \| £5\.00 \| £0\.00 \| £0\.00 \| £5\.00 \|/);
  assert.match(md, /\| EUR \| 1 \| EUR 2\.00 \|/);
  assert.match(md, /not in the cohort/);
  console.log("revenue-by-page self-test ok");
}

async function main() {
  const argv = process.argv.slice(2);
  if (argv.includes("--self-test")) return selfTest();
  if (isPublicRun()) return console.log(WITHHELD);
  const arg = (n) => (argv.includes(n) ? argv[argv.indexOf(n) + 1] : null);
  const since = arg("--since") || "2026-12-01";
  // Visitor/click/commission views by page type and source. Opt-in and NOT used by
  // the scheduled workflow: this repo is public and Actions logs are public, so the
  // detailed tables are run on demand and shown in private places only.
  const perf = argv.includes("--performance");
  const cFrom = arg("--click-from"), cTo = arg("--click-to"), campaign = arg("--campaign");
  const review = arg("--review-date") || new Date().toISOString().slice(0, 10);
  assert.match(review, ISO_DAY);
  if ((cFrom || cTo) && !(cFrom && cTo)) throw new Error("--click-from and --click-to go together");
  if (campaign && !cFrom) throw new Error("--campaign needs --click-from and --click-to");
  const args = buildD1ReadArgs({ database: DATABASE, remote: !argv.includes("--local"), statements: [{ sql: buildQuery(since) }, { sql: buildAiQuery(since) }, { sql: buildHumanClicksQuery(since) }, ...(perf ? [{ sql: buildDailyVisitorsQuery(since) }] : [])] });
  const { stdout } = await execFileAsync("npx", args, { cwd: REPO_ROOT, maxBuffer: 1024 * 1024 * 10 });
  const parsed = JSON.parse(stdout);
  if (!parsed[0] || parsed[0].success !== true) throw new Error("revenue query failed");
  if (!parsed[1] || parsed[1].success !== true) throw new Error("AI referral query failed");
  if (!parsed[2] || parsed[2].success !== true) throw new Error("human clicks query failed");
  let md = renderMarkdown(parsed[0].results, since) + renderAi(parsed[1].results[0] || {}, since) + renderPageTypes(parsed[2].results, parsed[0].results, since);
  if (perf) {
    if (!parsed[3] || parsed[3].success !== true) throw new Error("daily visitors query failed");
    const excluded = CONFIRMED_BOT_DAYS.filter((d) => d >= since);
    const busy = spikeDays(parsed[3].results).filter((d) => !excluded.includes(d));
    const pArgs = buildD1ReadArgs({ database: DATABASE, remote: !argv.includes("--local"), statements: [{ sql: buildVisitorsByTypeQuery(since, excluded) }, { sql: buildSourceFunnelQuery(since, excluded) }, { sql: buildHumanClicksQuery(since).replace(" GROUP BY 1", `${excludeSql(excluded)} GROUP BY 1`) }] });
    const pOut = JSON.parse((await execFileAsync("npx", pArgs, { cwd: REPO_ROOT, maxBuffer: 1024 * 1024 * 10 })).stdout);
    if (![0, 1, 2].every((i) => pOut[i] && pOut[i].success === true)) throw new Error("performance views query failed");
    md += renderPerformanceViews(pOut[0].results, pOut[2].results, pOut[1].results, parsed[0].results, since, excluded, busy);
  }
  if (cFrom) {
    const cArgs = buildD1ReadArgs({ database: DATABASE, remote: !argv.includes("--local"), statements: [{ sql: buildCohortTotalsQuery(cFrom, cTo, campaign) }, { sql: buildCohortOrdersQuery(cFrom, cTo, campaign) }, { sql: buildCohortUnmatchedQuery(cFrom, cTo) }] });
    const cOut = JSON.parse((await execFileAsync("npx", cArgs, { cwd: REPO_ROOT, maxBuffer: 1024 * 1024 * 10 })).stdout);
    if (![0, 1, 2].every((i) => cOut[i] && cOut[i].success === true)) throw new Error("cohort query failed");
    md += renderCohort({ totals: cOut[0].results[0], orders: cOut[1].results, unmatched: campaign ? [] : cOut[2].results, from: cFrom, to: cTo, review, campaign });
  }
  const out = arg("--markdown");
  if (out) writeFileSync(out, md);
  console.log(md);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(e.message); process.exit(1); });
}
