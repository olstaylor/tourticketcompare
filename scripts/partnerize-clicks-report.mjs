#!/usr/bin/env node
// Read-only Partnerize check (manual runs only, no schedule). Counts clicks and
// conversions the publisher account recorded in a time window, grouped by
// campaign, so we can confirm Ticombo US clicks (camref 1011l6yNFK) are
// attributed to us. It never prints keys, click ids, pubrefs or buyer data:
// only campaign ids, counts, statuses and click times.
//
// Needs PARTNERIZE_APPLICATION_KEY, PARTNERIZE_USER_API_KEY and
// PARTNERIZE_PUBLISHER_ID in the environment (GitHub Actions secrets).
//   node scripts/partnerize-clicks-report.mjs --since "2026-12-22 12:00:00" --until "2026-12-22 14:00:00" [--camref 1011l6yNFK] [--markdown out.md]
//   node scripts/partnerize-clicks-report.mjs --self-test
import assert from "node:assert/strict";
import fs from "node:fs/promises";

const BASE = "https://api.partnerize.com";
const PAGE = 300;
const MAX_PAGES = 20;

export function reportUrl(publisherId, type, since, until, offset = 0) {
  const url = new URL(`${BASE}/reporting/report_publisher/publisher/${encodeURIComponent(publisherId)}/${type}.json`);
  url.searchParams.set("start_date", since);
  url.searchParams.set("end_date", until);
  url.searchParams.set("limit", String(PAGE));
  url.searchParams.set("offset", String(offset));
  if (type === "conversion") for (const s of ["approved", "pending", "mixed", "rejected"]) url.searchParams.append("statuses[]", s);
  return url;
}

export function authHeader(appKey, userKey) {
  return `Basic ${Buffer.from(`${appKey}:${userKey}`).toString("base64")}`;
}

// Each item is { click: {...} } or { conversion_data: {...} } in Partnerize's JSON.
export function unwrap(items, key) {
  return (Array.isArray(items) ? items : []).map((item) => item?.[key] || item?.conversion_data || item).filter((x) => x && typeof x === "object");
}

export async function fetchAll({ publisherId, appKey, userKey, type, since, until, fetchImpl = fetch }) {
  const out = [];
  for (let page = 0; page < MAX_PAGES; page++) {
    const response = await fetchImpl(reportUrl(publisherId, type, since, until, page * PAGE), { headers: { Authorization: authHeader(appKey, userKey), Accept: "application/json" } });
    if (!response.ok) throw new Error(`Partnerize ${type} report failed: HTTP ${response.status}`);
    const body = await response.json();
    const items = unwrap(type === "click" ? body.clicks : body.conversions, type === "click" ? "click" : "conversion_data");
    out.push(...items);
    if (items.length < PAGE) break;
  }
  return out;
}

const minute = (value) => String(value || "").replace("T", " ").slice(0, 16);

export function summarize({ clicks, conversions, camref }) {
  const byCampaign = new Map();
  for (const c of clicks) {
    const id = String(c.campaign_id || "unknown");
    const row = byCampaign.get(id) || { clicks: 0, withPubref: 0, times: [] };
    row.clicks++;
    if (c.publisher_reference) row.withPubref++;
    row.times.push(minute(c.set_time || c.click_time));
    byCampaign.set(id, row);
  }
  const convByCampaign = new Map();
  for (const v of conversions) {
    const id = String(v.campaign_id || "unknown");
    const row = convByCampaign.get(id) || { total: 0, statuses: {} };
    row.total++;
    const status = String(v.conversion_status || v.status || "unknown");
    row.statuses[status] = (row.statuses[status] || 0) + 1;
    convByCampaign.set(id, row);
  }
  const target = byCampaign.get(String(camref)) || { clicks: 0, withPubref: 0, times: [] };
  return { byCampaign, convByCampaign, target };
}

export function toMarkdown({ since, until, camref, summary }) {
  const lines = [`# Partnerize check (${since} to ${until} UTC)`, "", `Campaign ${camref}: **${summary.target.clicks} click(s)**, ${summary.target.withPubref} carrying our click id (publisher reference).`];
  if (summary.target.times.length) lines.push("", `Click times (UTC): ${[...summary.target.times].sort().slice(0, 50).join(", ")}`);
  lines.push("", "## Clicks by campaign", "", "| Campaign | Clicks | Click times (UTC, up to 20) |", "|---|---|---|");
  for (const [id, row] of [...summary.byCampaign].sort((a, b) => b[1].clicks - a[1].clicks)) lines.push(`| ${id} | ${row.clicks} | ${[...row.times].sort().slice(0, 20).join(", ")} |`);
  lines.push("", "## Conversions by campaign", "", "| Campaign | Conversions | Statuses |", "|---|---|---|");
  if (!summary.convByCampaign.size) lines.push("| none | 0 | |");
  for (const [id, row] of summary.convByCampaign) lines.push(`| ${id} | ${row.total} | ${Object.entries(row.statuses).map(([k, v]) => `${k}: ${v}`).join(", ")} |`);
  return `${lines.join("\n")}\n`;
}

async function selfTest() {
  const calls = [];
  const fake = async (url, init) => {
    calls.push({ url: String(url), auth: init.headers.Authorization });
    const type = String(url).includes("/click.json") ? "click" : "conversion";
    if (type === "click") return { ok: true, json: async () => ({ clicks: [{ click: { campaign_id: "1011l6yNFK", set_time: "2026-12-22 12:21:05", publisher_reference: "abc" } }, { click: { campaign_id: "1011l6yNFV", set_time: "2026-12-22 12:30:00" } }] }) };
    return { ok: true, json: async () => ({ conversions: [{ conversion_data: { campaign_id: "1011l6yNFK", conversion_status: "pending" } }] }) };
  };
  const clicks = await fetchAll({ publisherId: "9", appKey: "app", userKey: "user", type: "click", since: "2026-12-22 12:00:00", until: "2026-12-22 14:00:00", fetchImpl: fake });
  const conversions = await fetchAll({ publisherId: "9", appKey: "app", userKey: "user", type: "conversion", since: "2026-12-22 12:00:00", until: "2026-12-22 14:00:00", fetchImpl: fake });
  assert.equal(clicks.length, 2);
  assert.equal(conversions.length, 1);
  assert.ok(calls.every((c) => !c.url.includes("app") || !c.url.includes("user")), "keys never go in the URL");
  assert.equal(calls[0].auth, `Basic ${Buffer.from("app:user").toString("base64")}`);
  const summary = summarize({ clicks, conversions, camref: "1011l6yNFK" });
  assert.equal(summary.target.clicks, 1);
  assert.equal(summary.target.withPubref, 1);
  const md = toMarkdown({ since: "a", until: "b", camref: "1011l6yNFK", summary });
  assert.ok(md.includes("1011l6yNFK: **1 click(s)**") && !md.includes("abc"), "publisher reference values are never printed");
  await assert.rejects(fetchAll({ publisherId: "9", appKey: "k", userKey: "k", type: "click", since: "a", until: "b", fetchImpl: async () => ({ ok: false, status: 401 }) }), /HTTP 401/);
  return 7;
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes("--self-test")) {
    console.log(`Partnerize report self-test passed (${await selfTest()} checks).`);
    return;
  }
  const arg = (name, fallback = "") => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : fallback; };
  const since = arg("--since");
  const until = arg("--until");
  const camref = arg("--camref", "1011l6yNFK");
  const stamp = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/;
  if (!stamp.test(since) || !stamp.test(until)) throw new Error('Give --since and --until as "YYYY-MM-DD HH:MM:SS" (UTC).');
  const { PARTNERIZE_APPLICATION_KEY: appKey, PARTNERIZE_USER_API_KEY: userKey, PARTNERIZE_PUBLISHER_ID: publisherId } = process.env;
  if (!appKey || !userKey || !publisherId) throw new Error("Partnerize secrets are not set in this environment.");
  const clicks = await fetchAll({ publisherId, appKey, userKey, type: "click", since, until });
  const conversions = await fetchAll({ publisherId, appKey, userKey, type: "conversion", since, until });
  const markdown = toMarkdown({ since, until, camref, summary: summarize({ clicks, conversions, camref }) });
  console.log(markdown);
  const out = arg("--markdown");
  if (out) await fs.writeFile(out, markdown);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((error) => { console.error(error.message); process.exit(1); });
}
