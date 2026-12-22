#!/usr/bin/env node
// Writes verified Ticombo event pages onto US events from a local copy of the
// Ticombo Partnerize product feed (a private URL: download it yourself, never
// commit it, never pass the URL here). Exact artist + venue + city + date
// matches only (scripts/match-seller-feed.mjs); ambiguous matches are skipped.
// Dry run by default. --apply updates public/data/events.json; then run
// `npm run events:partition`. US shows only (owner scope 2026-12-22); the link
// is dark until TICOMBO_PUBLIC_ENABLED + TICOMBO_CAMREF are set (docs/PROVIDER_DATA_POLICY.md).
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { matchFeed } from "./match-seller-feed.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const EVENT_PATH = /^\/[a-z]{2}(?:-[a-z]{2})?\/discover\/event\/[a-z0-9][a-z0-9-]*$/i;

export function parseCsv(text) {
  const rows = [];
  let row = [], field = "", quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i += 1; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(field); field = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i += 1;
      row.push(field); field = "";
      if (row.length > 1 || row[0] !== "") rows.push(row);
      row = [];
    } else field += ch;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const [header, ...body] = rows;
  return body.map((cells) => Object.fromEntries(header.map((name, i) => [name, cells[i] ?? ""])));
}

// The feed's deep_link wraps the real event page in `destination:`; keep only
// the plain ticombo.com page (our tracking link is built at click time).
export function destinationOf(deepLink) {
  const marker = "destination:";
  const at = String(deepLink || "").indexOf(marker);
  if (at < 0) return "";
  try {
    const url = new URL(decodeURIComponent(deepLink.slice(at + marker.length)));
    if (url.protocol !== "https:" || !["ticombo.com", "www.ticombo.com"].includes(url.hostname) || url.search || url.hash) return "";
    return EVENT_PATH.test(url.pathname) ? url.toString() : "";
  } catch { return ""; }
}

export function feedRowsToListings(records) {
  return records
    .filter((r) => r.category === "music")
    .map((r) => ({ id: r.event_id, name: r.event_name, venue: r.venue_name, city: r.venue_city, date: String(r.event_start_date || "").slice(0, 10), start: String(r.event_start_date || "").slice(0, 16), url: destinationOf(r.deep_link) }))
    .filter((r) => r.id && r.url && /^\d{4}-\d{2}-\d{2}$/.test(r.date))
    // Ticombo page addresses end in the local start (yymmddHHMM). When that date
    // disagrees with the feed's own date the listing is ambiguous: drop it.
    .filter((r) => {
      const m = r.url.match(/-(\d{2})(\d{2})(\d{2})\d{4}$/);
      return !m || `20${m[1]}-${m[2]}-${m[3]}` === r.date;
    });
}

const isUs = (event) => /^united states/i.test(String(event?.country || ""));

export function applyLinks(events, outcomes, today) {
  const byId = new Map(events.map((e) => [e.id, e]));
  const keep = new Set();
  let written = 0;
  for (const o of outcomes) {
    if (o.action !== "add" || !o.url) continue;
    const event = byId.get(o.id);
    if (!event || !isUs(event)) continue;
    keep.add(event.id);
    event.ticombo_url = o.url;
    event.provider_links = { ...(event.provider_links || {}), ticombo: { event_id: o.feedId || null, url: o.url, verified: true, last_verified_at: today, availability_status: "listed" } };
    written += 1;
  }
  // A refresh drops links the current feed no longer matches exactly (show left
  // the feed, or became ambiguous), so a stale Ticombo page never stays live.
  let removed = 0;
  for (const event of events) {
    if (keep.has(event.id) || (!event.ticombo_url && !event.provider_links?.ticombo)) continue;
    delete event.ticombo_url;
    if (event.provider_links) delete event.provider_links.ticombo;
    removed += 1;
  }
  return { written, removed };
}

function selfTest() {
  const csv = 'event_id,event_name,category,deep_link\n1,"A, B",music,https://ticombo.prf.hn/click/camref:X/creativeref:Y/destination:https%3A%2F%2Fwww.ticombo.com%2Fen%2Fdiscover%2Fevent%2Fa-b-1\n2,Z,music,https://ticombo.prf.hn/click/camref:X/destination:https%3A%2F%2Fevil.example%2Fen%2Fdiscover%2Fevent%2Fz\n';
  const rows = parseCsv(csv);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].event_name, "A, B");
  assert.equal(destinationOf(rows[0].deep_link), "https://www.ticombo.com/en/discover/event/a-b-1");
  assert.equal(destinationOf(rows[1].deep_link), "", "off-host destination dropped");
  const events = [{ id: "us1", country: "United States Of America" }, { id: "gb1", country: "Great Britain" }];
  const { written: n } = applyLinks(events, [{ id: "us1", action: "add", url: "https://www.ticombo.com/en/discover/event/x-1" }, { id: "gb1", action: "add", url: "https://www.ticombo.com/en/discover/event/y-1" }, { id: "us1", action: "conflict", url: "" }], "2026-12-22");
  assert.equal(n, 1, "US only");
  assert.equal(events[0].ticombo_url, "https://www.ticombo.com/en/discover/event/x-1");
  assert.equal(events[0].provider_links.ticombo.verified, true);
  assert.equal(events[1].ticombo_url, undefined);
  const stale = [{ id: "us2", country: "United States", ticombo_url: "https://www.ticombo.com/en/discover/event/old-1", provider_links: { ticombo: { verified: true }, seatgeek: { verified: true } } }];
  assert.deepEqual(applyLinks(stale, [], "2026-12-22"), { written: 0, removed: 1 }, "unmatched link is dropped on refresh");
  assert.equal(stale[0].ticombo_url, undefined);
  assert.deepEqual(Object.keys(stale[0].provider_links), ["seatgeek"], "other sellers untouched");
  return 10;
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes("--self-test")) return console.log(`Ticombo link applier self-test passed (${selfTest()} checks).`);
  const feedPath = args[args.indexOf("--feed") + 1];
  if (!args.includes("--feed") || !feedPath) throw new Error("usage: node scripts/apply-ticombo-links.mjs --feed <local feed.csv> [--apply]");
  const read = async (p) => JSON.parse(await fs.readFile(path.join(ROOT, p), "utf8"));
  const events = await read("public/data/events.json");
  const registryPayload = await read("data/provider-identities.json");
  const artists = await read("public/data/artists.json");
  const listings = feedRowsToListings(parseCsv(await fs.readFile(feedPath, "utf8")));
  const result = matchFeed({ rows: listings, events, registry: Array.isArray(registryPayload) ? registryPayload : registryPayload?.artists, artists, allowedHosts: ["ticombo.com"] });
  const usAdds = result.outcomes.filter((o) => o.action === "add" && isUs(events.find((e) => e.id === o.id)));
  console.log(`${listings.length} music listings; ${result.eventsChecked} events checked; ${result.wouldAdd} exact matches (${usAdds.length} US); ${result.ambiguous} ambiguous skipped.`);
  if (!args.includes("--apply")) return console.log("Dry run. Re-run with --apply to write public/data/events.json.");
  const today = new Date().toISOString().slice(0, 10);
  const { written, removed } = applyLinks(events, result.outcomes, today);
  await fs.writeFile(path.join(ROOT, "public/data/events.json"), JSON.stringify(events, null, 2) + "\n");
  console.log(`Wrote ticombo_url and provider_links.ticombo on ${written} US events; removed ${removed} stale. Now run: npm run events:partition`);
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((error) => { console.error(error?.message || error); process.exitCode = 1; });
