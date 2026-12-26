#!/usr/bin/env node
// Dry-run matcher for a new seller's event feed (Gigsberg, Ticombo, any other
// programme that supplies event-level rows). Prepared before approval so the
// first real feed can be measured the day it arrives.
//
// It reads a LOCAL normalized JSON file and reports how many existing events
// have exactly one listing whose artist, venue, city and venue-local date all
// agree, using the same matcher the Impact lanes use. It never fetches
// anything, never writes public/data/events.json, and never creates a link.
// Turning a lane on (provider entry, allowlist, /api/out, flags) is a separate,
// owner-approved change: docs/ADDING_PROVIDERS.md.
//
// Input row shape (one object per listing):
//   { "id": "...", "name": "Artist - Tour", "venue": "...", "city": "...",
//     "date": "YYYY-MM-DD", "url": "https://...", "price": 123.4, "currency": "GBP" }
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { decideOutcome, evaluateCandidate, selectEvents } from "./sync-impact-marketplace-events.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function clean(value, max = 500) {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
}

export function rowToCandidate(row, allowedHosts = []) {
  let url = "";
  try {
    const parsed = new URL(clean(row?.url, 2000));
    const host = parsed.hostname.toLowerCase();
    const hostOk = allowedHosts.length === 0 || allowedHosts.some((h) => host === h || host.endsWith(`.${h}`));
    if (parsed.protocol === "https:" && hostOk) url = parsed.toString();
  } catch { /* invalid URL stays empty and fails the match */ }
  const price = Number(row?.price);
  const currency = clean(row?.currency, 12).toUpperCase();
  return {
    externalId: clean(row?.id, 255),
    normalizedUrl: url,
    // The row's own structured date (and start, when the feed gives one) is what
    // matching trusts; a date written inside the name is never allowed to override it.
    rowDate: /^\d{4}-\d{2}-\d{2}$/.test(clean(row?.date, 10)) ? clean(row.date, 10) : "",
    rowStart: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(clean(row?.start, 32)) ? clean(row.start, 16) : "",
    name: clean(row?.name, 200),
    searchableText: [row?.name, row?.venue, row?.city, row?.date].map((v) => clean(v, 1000)).filter(Boolean).join(" "),
    localStartTimes: [],
    price: Number.isFinite(price) && price >= 0 ? price : null,
    currency: /^[A-Z]{3}$/.test(currency) ? currency : ""
  };
}

// The show's date and time on the venue's own clock ("YYYY-MM-DD", "HH:MM").
export function venueLocalParts(event) {
  const t = Date.parse(event?.datetime_iso);
  if (!Number.isFinite(t)) return null;
  try {
    const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
      timeZone: event.timezone || "UTC", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit"
    }).formatToParts(new Date(t)).map((p) => [p.type, p.value]));
    return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
  } catch { return null; }
}

export function matchFeed({ rows, events, registry, artists, allowedHosts = [], now = new Date() }) {
  const candidates = rows.map((row) => rowToCandidate(row, allowedHosts)).filter((c) => c.externalId && c.normalizedUrl);
  const selected = selectEvents(events, registry, artists, {}, now);
  const byDate = new Map();
  for (const c of candidates) {
    const d = c.rowDate || clean(c.searchableText.match(/\d{4}-\d{2}-\d{2}/)?.[0], 10);
    if (!byDate.has(d)) byDate.set(d, []);
    byDate.get(d).push(c);
  }
  const outcomes = [];
  for (const { event, artistName } of selected) {
    // Only rows dated within a day of the show can match; bucketing by date keeps
    // large feeds (thousands of rows) fast.
    const t = Date.parse(event.datetime_iso);
    const pool = Number.isFinite(t)
      ? [-1, 0, 1].flatMap((k) => byDate.get(new Date(t + k * 86400000).toISOString().slice(0, 10)) || [])
      : candidates;
    const local = venueLocalParts(event);
    // A row must agree with the show's venue-local date, and with its start time
    // when the feed gives one, so a matinee and an evening show never share a row.
    const agrees = (c) => !local || ((!c.rowDate || c.rowDate === local.date) && (!c.rowStart || c.rowStart.slice(11, 16) === local.time));
    const evaluations = pool.filter(agrees).map((c) => evaluateCandidate(event, artistName, c, { matchStartTime: false }));
    const passing = evaluations.filter((e) => e.ok);
    const { action } = decideOutcome({ storedUrl: "", storedVerified: false, storedCandidate: null, passing, catalogComplete: true });
    outcomes.push({ id: event.id, artist: artistName, city: event.city, venue: event.venue, action, url: passing.length === 1 ? passing[0].url : "" });
  }
  // One listing can never stand for two shows: if several events would take the
  // same URL, none of them is an exact match.
  const claimed = new Map();
  for (const o of outcomes) if (o.action === "add" && o.url) claimed.set(o.url, (claimed.get(o.url) || 0) + 1);
  for (const o of outcomes) {
    if (o.action === "add" && o.url && claimed.get(o.url) > 1) { o.action = "conflict"; o.url = ""; }
  }
  const count = (a) => outcomes.filter((o) => o.action === a).length;
  return { feedRows: rows.length, usableRows: candidates.length, eventsChecked: selected.length, wouldAdd: count("add"), ambiguous: count("conflict"), none: count("none"), outcomes };
}

function usage() {
  return `Usage: node scripts/match-seller-feed.mjs --feed <file.json> [--hosts a.com,b.com] [--json]
       node scripts/match-seller-feed.mjs --self-test

Offline dry run only. Prints how many existing events a seller feed would
cover. Writes nothing and makes no network calls.`;
}

function selfTest() {
  const events = [
    { id: "e1", artist_slug: "demo", city: "London", venue: "O2 Arena", datetime_iso: "2099-03-01T19:30:00Z", timezone: "Europe/London" },
    { id: "e2", artist_slug: "demo", city: "Dublin", venue: "3Arena", datetime_iso: "2099-03-03T19:30:00Z", timezone: "Europe/Dublin" },
    { id: "e3", artist_slug: "demo", city: "Paris", venue: "Accor Arena", datetime_iso: "2099-03-05T19:30:00Z", timezone: "Europe/Paris" }
  ];
  const registry = [{ slug: "demo", review_status: "verified" }];
  const artists = [{ slug: "demo", name: "Demo Band" }];
  const rows = [
    { id: "1", name: "Demo Band", venue: "O2 Arena", city: "London", date: "2099-03-01", url: "https://seller.example/e/1", price: 90, currency: "GBP" },
    { id: "2", name: "Demo Band", venue: "3Arena", city: "Dublin", date: "2099-03-03", url: "https://seller.example/e/2" },
    { id: "3", name: "Demo Band", venue: "3Arena", city: "Dublin", date: "2099-03-03", url: "https://seller.example/e/3" },
    { id: "4", name: "Demo Band", venue: "Accor Arena", city: "Paris", date: "2099-03-06", url: "https://seller.example/e/4" },
    { id: "5", name: "Other Band", venue: "Accor Arena", city: "Paris", date: "2099-03-05", url: "https://seller.example/e/5" }
  ];
  const result = matchFeed({ rows, events, registry, artists, allowedHosts: ["seller.example"], now: new Date("2099-01-01") });
  assert.equal(result.wouldAdd, 1, "one exact match");
  assert.equal(result.ambiguous, 1, "two listings for one show is ambiguous, not written");
  assert.equal(result.none, 1, "wrong date or wrong artist is no match");
  assert.equal(result.outcomes.find((o) => o.id === "e1").url, "https://seller.example/e/1");
  const wrongHost = matchFeed({ rows, events, registry, artists, allowedHosts: ["other.example"], now: new Date("2099-01-01") });
  assert.equal(wrongHost.wouldAdd, 0, "URLs off the allowed host are dropped");
  // Matinee and evening on the same day: a date-only row fits neither, a timed row fits one.
  const twin = [
    { id: "m", artist_slug: "demo", city: "London", venue: "O2 Arena", datetime_iso: "2099-03-01T14:00:00Z", timezone: "Europe/London" },
    { id: "n", artist_slug: "demo", city: "London", venue: "O2 Arena", datetime_iso: "2099-03-01T19:00:00Z", timezone: "Europe/London" }
  ];
  const oneRow = [{ id: "9", name: "Demo Band", venue: "O2 Arena", city: "London", date: "2099-03-01", url: "https://seller.example/e/9" }];
  const shared = matchFeed({ rows: oneRow, events: twin, registry, artists, allowedHosts: ["seller.example"], now: new Date("2099-01-01") });
  assert.equal(shared.wouldAdd, 0, "one date-only row cannot stand for a matinee and an evening show");
  const timed = matchFeed({ rows: [{ ...oneRow[0], start: "2099-03-01T19:00" }], events: twin, registry, artists, allowedHosts: ["seller.example"], now: new Date("2099-01-01") });
  assert.equal(timed.wouldAdd, 1, "a timed row matches only the show at that time");
  assert.equal(timed.outcomes.find((o) => o.id === "n").url, "https://seller.example/e/9");
  // A date written in the name never overrides the row's own date.
  const named = matchFeed({ rows: [{ id: "8", name: "Demo Band 2099-03-01", venue: "O2 Arena", city: "London", date: "2099-03-02", url: "https://seller.example/e/8" }], events, registry, artists, allowedHosts: ["seller.example"], now: new Date("2099-01-01") });
  assert.equal(named.wouldAdd, 0, "name date does not beat the feed date");
  return 8;
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes("--help")) return console.log(usage());
  if (args.includes("--self-test")) return console.log(`Seller feed matcher self-test passed (${selfTest()} checks).`);
  const get = (flag) => { const i = args.indexOf(flag); return i >= 0 ? args[i + 1] : ""; };
  const feedPath = get("--feed");
  if (!feedPath) throw new Error("--feed is required");
  const read = async (p) => JSON.parse(await fs.readFile(p, "utf8"));
  const result = matchFeed({
    rows: await read(path.resolve(feedPath)),
    events: await read(path.join(ROOT, "public", "data", "events.json")),
    registry: (([payload]) => (Array.isArray(payload) ? payload : payload?.artists))([await read(path.join(ROOT, "data", "provider-identities.json"))]),
    artists: await read(path.join(ROOT, "public", "data", "artists.json")),
    allowedHosts: get("--hosts").split(",").map((h) => h.trim().toLowerCase()).filter(Boolean)
  });
  if (args.includes("--json")) return console.log(JSON.stringify(result, null, 2));
  console.log(`${result.feedRows} feed rows (${result.usableRows} usable), ${result.eventsChecked} events checked: ${result.wouldAdd} would match exactly, ${result.ambiguous} ambiguous (no write), ${result.none} no listing.`);
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((error) => { console.error(error?.message || error); process.exitCode = 1; });
