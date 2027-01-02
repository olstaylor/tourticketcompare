#!/usr/bin/env node
// Major US shows cross-check (owner decision 2026-12-29: "we shouldn't be missing
// major tours ... regardless of our three a week limit", and cover shows sold only
// through SeatGeek). Everything else that finds shows reads Ticketmaster, so a show
// Ticketmaster labels oddly was skipped every night with nobody told: U2 Baltimore
// and Arlington from 27 Nov, Bon Jovi Nashville and Atlanta, Foo Fighters Fenway.
// This reads SeatGeek's own US schedule instead and answers two questions:
//
//   node scripts/check-major-shows.mjs --missing [--issue]
//       Arena and stadium shows by artists we cover that the site does not list.
//       Exits 1 when there are any, so the lane goes red and automation-health
//       reports it; --issue also keeps one rolling issue naming artist, date,
//       venue and why the Ticketmaster recogniser skipped it.
//   node scripts/check-major-shows.mjs --missing --add-seatgeek-only <dir>
//       Writes the ones SeatGeek sells and Ticketmaster never lists as a
//       candidate batch for apply-artists.mjs (exit 0; nothing is published here).
//   node scripts/check-major-shows.mjs --tours <out.json> [--merge <names.txt>]
//       Major tours by artists we do not cover, put at the front of the day's
//       candidate list. auto-promote.mjs lifts the weekly limit for these.
//   node scripts/check-major-shows.mjs --performers 123,456 --tours <out.json> [--merge <names.txt>]
//       The same for named SeatGeek performers only, hours after an announcement
//       (major-tour-watch.mjs). Reads their own US schedule, not the whole country's.
//   node scripts/check-major-shows.mjs --self-test
//
// No SeatGeek price is read. Capacities and scores are compared, then dropped.
// Env: SEATGEEK_CLIENT_ID; TICKETMASTER_API_KEY (optional, for the skip reason);
// GITHUB_TOKEN and GITHUB_REPOSITORY with --issue.

import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { COLLISION_PATTERN, normalizeName, parseDenylist } from "./lib/artist-screen.mjs";
import { slugify } from "./lib/slugify.mjs";
import { eventLocalDateIso } from "./lib/event-local-date.mjs";
import { INDEXABLE_ARTIST_STATUS } from "../functions/_artist-indexability.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const LABEL = "automation:missed-major-shows";
const TITLE = "Major US shows missing from the site";
const DAY = 86400000;
const HORIZON_DAYS = 400;
const WINDOW_DAYS = 5;
const PAGE = 500;
const PARALLEL = 2;

// SeatGeek gives real capacities, so no guessing from the venue's name.
export const ARENA_CAPACITY = 8000;
export const STADIUM_CAPACITY = 25000;
// An arena date counts 1 and a stadium date 2, the same bar as BIG_TOUR_MIN_DEMAND.
export const MAJOR_TOUR_SCORE = 10;
// A ballpark's small side stage carries the ballpark's capacity (Petco Park's
// Gallagher Square). On 2026-12-29 those shows scored 0.28-0.44 on SeatGeek's
// popularity scale and real stadium headliners 0.53 and up.
export const STADIUM_MIN_SCORE = 0.5;
// SeatGeek adds a new show within a day or so of our own evening lane.
export const GRACE_DAYS = 2;
const NOT_A_SHOW =
  /\b(parking|deposit|upgrade|vip|meet (?:&|and) greet|merch(?:andise)?|no ticket|not include|down payment|suite|shuttle|(?:\d|two|three|four)[- ]day|pass(?:es)?|festival|fest)\b/i;

/** The top-billed act plus any co-headliner SeatGeek marks as primary. */
export const headliners = (event) => (event.performers || []).filter((p, i) => i === 0 || p.primary);
export const localDate = (event) => String(event.datetime_local || "").slice(0, 10);
const capacity = (event) => Number(event.venue?.capacity) || 0;
// SeatGeek leaves many arenas' capacity blank (MVP Arena, Paycom Center), which hid
// for KING + COUNTRY and Judas Priest on 2026-12-30. For spotting tours only, a blank
// is read from the venue's name; it never counts as a stadium.
const NAMED_ARENA = /\b(?:arena|coliseum|amphitheat(?:re|er)|center|centre|pavilion|garden)\b/i;
const NOT_AN_ARENA = /perform|\barts?\b|theat(?:re|er)\b|convention|community|civic|cultural|music center|college|school|gardens/i;
export const arenaSized = (event) =>
  capacity(event) ? capacity(event) >= ARENA_CAPACITY : NAMED_ARENA.test(event.venue?.name || "") && !NOT_AN_ARENA.test(event.venue?.name || "");
/** Sold by SeatGeek for the venue, or tied by SeatGeek to a Ticketmaster listing. A bare resale listing can be a guess. */
export const sellsHere = (event) => Boolean(event.is_open);
export const isConfirmed = (event) => sellsHere(event) || (event.links || []).some((l) => l.provider === "ticketmaster" && l.id);
export const isShow = (event) => ["", "normal"].includes(String(event.status || "").toLowerCase()) && !event.date_tbd && !NOT_A_SHOW.test(event.title || "") && !COLLISION_PATTERN.test(event.title || "");

/** Confirmed arena/stadium shows headlined by a covered artist on a date the site has no row for. */
export function missingShows(sgEvents, { identities, artists, events, now }) {
  const live = new Set(artists.filter((a) => a.indexing_status === INDEXABLE_ARTIST_STATUS).map((a) => a.slug));
  const slugById = new Map(identities.filter((a) => a.seatgeek_performer_id && live.has(a.slug)).map((a) => [Number(a.seatgeek_performer_id), a.slug]));
  const listed = new Set(events.map((e) => `${e.artist_slug}|${eventLocalDateIso(e)}`));
  const found = new Map();
  for (const event of sgEvents) {
    // Every covered co-headliner is checked: one having the date must not hide another lacking it.
    const slugs = new Set(headliners(event).map((p) => slugById.get(p.id)).filter(Boolean));
    if (!slugs.size || !isShow(event) || !isConfirmed(event)) continue;
    // A SeatGeek-run venue counts at any size: Ticketmaster may never list it.
    if (capacity(event) < ARENA_CAPACITY && !sellsHere(event)) continue;
    if (Date.parse(event.announce_date || 0) > now - GRACE_DAYS * DAY) continue;
    for (const slug of slugs) {
      const key = `${slug}|${localDate(event)}`;
      if (listed.has(key) || found.has(key)) continue;
      found.set(key, { event, slug, artist: artists.find((a) => a.slug === slug).name, date: localDate(event), venue: event.venue?.name || "", city: event.venue?.city || "", seller: sellsHere(event) ? "SeatGeek" : "Ticketmaster", stadium: capacity(event) >= STADIUM_CAPACITY });
    }
  }
  return [...found.values()].sort((a, b) => a.date.localeCompare(b.date));
}

export const isStadiumShow = (event) =>
  capacity(event) >= STADIUM_CAPACITY && /\b(stadium|field|park|dome|superdome|bowl|coliseum|speedway)\b/i.test(event.venue?.name || "") && !/music park|amphitheat/i.test(event.venue?.name || "") && Number(event.score) >= STADIUM_MIN_SCORE;

/** Acts we do not cover with a headline US stadium date, or arena/stadium dates worth MAJOR_TOUR_SCORE.
 * `confirmed: false` is for a tour listed hours ago: SeatGeek ties a new listing to Ticketmaster days
 * later (54 of 981 on 2027-01-02), so the caller asks Ticketmaster itself.
 */
export function majorTours(sgEvents, { identities, artists, denylist, confirmed = true }) {
  const coveredIds = new Set(identities.map((a) => Number(a.seatgeek_performer_id)).filter(Boolean));
  // A review_required shell has no public page, so its act still counts as uncovered.
  const coveredNames = new Set(artists.filter((a) => a.indexing_status !== "review_required").map((a) => normalizeName(a.name)));
  const denied = new Set((denylist.names || []).map(normalizeName));
  const acts = new Map();
  const seen = new Set();
  for (const event of sgEvents) {
    if (!isShow(event) || (confirmed && !isConfirmed(event)) || !arenaSized(event)) continue;
    const stadium = isStadiumShow(event);
    // Each co-headliner on its own: a covered act on the bill must not hide an uncovered one.
    for (const act of headliners(event)) {
      if (!act.id || coveredIds.has(act.id) || coveredNames.has(normalizeName(act.name)) || denied.has(normalizeName(act.name)) || COLLISION_PATTERN.test(act.name)) continue;
      const key = `${act.id}|${localDate(event)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const row = acts.get(act.id) || { seatgeek_performer_id: act.id, name: act.name, stadiums: 0, arenas: 0 };
      row[stadium ? "stadiums" : "arenas"] += 1;
      if (stadium) row.stadium_date ||= localDate(event);
      acts.set(act.id, row);
    }
  }
  return [...acts.values()]
    .map((row) => ({ ...row, score: row.stadiums * 2 + row.arenas }))
    .filter((row) => row.stadiums > 0 || row.score >= MAJOR_TOUR_SCORE)
    .sort((a, b) => b.stadiums - a.stadiums || b.score - a.score || a.name.localeCompare(b.name));
}

/**
 * Major tours first; a name already listed keeps its own line (id and "requested" mark). A stadium
 * act is marked "requested": the 8-show volume floor (D3, D4) asks "is this a real headliner", and a
 * headline stadium date answers it. Identity, denylist, music, page and price checks still apply.
 */
export function mergeNames(tours, text) {
  const lines = String(text || "").split("\n").map((l) => l.trim()).filter(Boolean);
  const key = (line) => normalizeName(line.split("\t")[0]);
  const listed = new Map(lines.map((line) => [key(line), line]));
  const front = tours.map((t) => {
    const [name, id = ""] = (listed.get(normalizeName(t.name)) || t.name).split("\t");
    return t.stadiums > 0 ? `${name}\t${id || t.ticketmaster_attraction_id || ""}\trequested` : listed.get(normalizeName(t.name)) || t.name;
  });
  const taken = new Set(front.map(key));
  return `${[...front, ...lines.filter((line) => !taken.has(key(line)))].join("\n")}\n`;
}

/** How long to wait before asking SeatGeek again; 0 gives up. A 429 needs its minute to pass, anything else a moment. */
export function retryDelayMs(status, retryAfter, attempt) {
  const steps = status === 429 ? [15, 30, 60, 60, 60] : [2, 4, 6];
  if (attempt >= steps.length) return 0;
  const asked = status === 429 ? Number(retryAfter) || 0 : 0;
  return Math.min(120, Math.max(steps[attempt], asked)) * 1000;
}

export async function sgGet(params) {
  const query = new URLSearchParams({ ...params, client_id: process.env.SEATGEEK_CLIENT_ID });
  if (process.env.SEATGEEK_CLIENT_SECRET) query.set("client_secret", process.env.SEATGEEK_CLIENT_SECRET);
  for (let attempt = 0; ; attempt += 1) {
    const res = await fetch(`https://api.seatgeek.com/2/events?${query}`, { signal: AbortSignal.timeout(40000) }).catch(() => null);
    if (res?.ok) return res.json();
    const wait = retryDelayMs(res?.status, res?.headers.get("retry-after"), attempt);
    // Never the URL: it carries the key.
    if (!wait) throw new Error(`SeatGeek answered ${res?.status || "nothing"}`);
    await new Promise((r) => setTimeout(r, wait));
  }
}

/** Every US concert SeatGeek lists for the next HORIZON_DAYS, in short windows so no query is truncated. Throws on any gap. */
async function fetchUsConcerts(now) {
  const day = (offset) => new Date(now + offset * DAY).toISOString().slice(0, 10);
  const starts = Array.from({ length: HORIZON_DAYS / WINDOW_DAYS }, (_, i) => i * WINDOW_DAYS);
  const all = new Map();
  await Promise.all(Array.from({ length: PARALLEL }, async () => {
    while (starts.length) {
      const from = starts.shift();
      for (let page = 1, got = 0; ; page += 1) {
        const body = await sgGet({ type: "concert", "venue.country": "US", "datetime_local.gte": day(from), "datetime_local.lt": day(from + WINDOW_DAYS), per_page: PAGE, page });
        for (const event of body.events) all.set(event.id, event);
        got += body.events.length;
        if (got >= body.meta.total) break;
        if (!body.events.length) throw new Error(`SeatGeek returned ${got} of ${body.meta.total} concerts from ${day(from)}`);
      }
    }
  }));
  return [...all.values()];
}

/** The US concerts of the named SeatGeek performers. */
async function fetchPerformerConcerts(ids) {
  const all = new Map();
  for (const id of ids) {
    for (let page = 1, got = 0; ; page += 1) {
      const body = await sgGet({ type: "concert", "venue.country": "US", "performers.id": id, per_page: "100", page });
      for (const event of body.events) all.set(event.id, event);
      got += body.events.length;
      if (got >= body.meta.total || !body.events.length) break;
    }
  }
  return [...all.values()];
}

export const performerIds = (text) => {
  const ids = String(text || "").split(",").map((id) => id.trim()).filter(Boolean);
  if (!ids.length || ids.some((id) => !/^\d{1,9}$/.test(id))) throw new Error("--performers takes SeatGeek performer ids, comma separated");
  return ids;
};

export const NOT_ON_TICKETMASTER = "Ticketmaster does not list this date";

/**
 * The candidate row for a show SeatGeek sells for the venue and Ticketmaster never lists (casinos,
 * mostly), or null when any fact is missing. Every value is SeatGeek's own; no price is read.
 */
export function seatGeekOnlyRow(show) {
  const { event, slug, artist } = show;
  const url = String(event.url || "").split(/[?#]/)[0];
  const { name: venue, city, timezone } = event.venue || {};
  if (!sellsHere(event) || !/^https:\/\/seatgeek\.com\/.+\/concert\/\d+$/.test(url) || !/T\d{2}:\d{2}/.test(event.datetime_utc || "") || event.time_tbd) return null;
  if (!venue || !city || !String(timezone || "").includes("/")) return null;
  return {
    id: `sg-${slug}-${show.date.slice(0, 4)}-${slugify(city)}-${event.id}`,
    artist_slug: slug, artist_name: artist, country: "United States Of America", city, venue,
    datetime_iso: `${event.datetime_utc.slice(0, 19)}Z`, timezone, event_name: event.title, status: "on-sale", seatgeek_url: url,
  };
}

const csvCell = (value) => (/[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);

/** Why the Ticketmaster recogniser did not list this date, in its own reason codes. */
async function skipReason(show) {
  if (!process.env.TICKETMASTER_API_KEY) return "not checked";
  const out = await new Promise((resolve) => execFile("python3", [path.join(root, "scripts/sync-ticketmaster-events.py"), "--artist", show.slug, "--dry-run", "--json"], { maxBuffer: 64e6 }, (_, stdout) => resolve(stdout)));
  try {
    const report = JSON.parse(out);
    // A failed or partial read must never pass as "not on Ticketmaster".
    if (!report.artists?.length || report.artists.some((a) => a.live_lookup !== "ok" || a.warnings?.length)) return "not checked";
    const rows = (report.artists || [report]).flatMap((a) => a.rows || []).filter((r) => eventLocalDateIso(r) === show.date);
    if (!rows.length) return NOT_ON_TICKETMASTER;
    if (rows.some((r) => r.disposition === "proposed")) return "recognised now; should appear after the next new-shows run";
    return [...new Set(rows.flatMap((r) => r.withheld_reason_codes))].join(", ");
  } catch {
    return "not checked";
  }
}

export function issueBody(missing) {
  return `Arena and stadium shows on SeatGeek's schedule, by artists we cover, that the site does not list. The SeatGeek CTA sync stays red until this is empty.\n\n| Artist | Date | Venue | Sold by | Why it was skipped |\n|---|---|---|---|---|\n${missing
    .map((m) => `| ${m.slug} | ${m.date} | ${m.venue}, ${m.city} | ${m.seller} | ${m.reason} |`)
    .join("\n")}\n\nFix the rule that skipped it, not just the row. Written by \`scripts/check-major-shows.mjs\`.`;
}

async function syncIssue(missing) {
  const gh = async (method, url, body) => {
    const res = await fetch(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}${url}`, {
      method,
      headers: { Authorization: `Bearer ${process.env.GITHUB_TOKEN}`, Accept: "application/vnd.github+json" },
      body: body && JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`GitHub ${method} ${url}: ${res.status}`);
    return res.json();
  };
  const [open] = await gh("GET", `/issues?state=open&labels=${encodeURIComponent(LABEL)}`);
  if (missing.length && open) await gh("PATCH", `/issues/${open.number}`, { body: issueBody(missing) });
  else if (missing.length) await gh("POST", "/issues", { title: TITLE, body: issueBody(missing), labels: [LABEL] });
  else if (open) await gh("PATCH", `/issues/${open.number}`, { state: "closed" });
}

/**
 * Ticketmaster can hold two records under one name, and the screen refuses to guess. For a stadium act,
 * the right record is the one exact-name match that lists the stadium date itself; "" if none or several do.
 */
async function attractionOnDate(tour) {
  const key = process.env.TICKETMASTER_API_KEY;
  if (!key || !tour.stadium_date) return "";
  const get = async (kind, params) => {
    const res = await fetch(`https://app.ticketmaster.com/discovery/v2/${kind}.json?${new URLSearchParams({ ...params, apikey: key })}`, { signal: AbortSignal.timeout(20000) }).catch(() => null);
    return res?.ok ? (await res.json())._embedded?.[kind] || [] : [];
  };
  const matches = (await get("attractions", { keyword: tour.name, size: "50" })).filter((a) => normalizeName(a.name) === normalizeName(tour.name));
  const onDate = [];
  for (const { id } of matches) {
    const events = await get("events", { attractionId: id, countryCode: "US", size: "100" });
    if (events.some((e) => e.dates?.start?.localDate === tour.stadium_date)) onDate.push(id);
  }
  return onDate.length === 1 ? onDate[0] : "";
}

const readJson = async (file) => JSON.parse(await fs.readFile(path.join(root, file), "utf8"));

async function main(argv) {
  const arg = (name) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : "");
  if (!process.env.SEATGEEK_CLIENT_ID) throw new Error("SEATGEEK_CLIENT_ID is not set");
  const now = Date.now();
  const [identities, artists, events, denylist] = await Promise.all([
    readJson("data/provider-identities.json").then((d) => d.artists),
    readJson("public/data/artists.json"),
    readJson("public/data/events.json"),
    fs.readFile(path.join(root, "data/artist-denylist.json"), "utf8").then(parseDenylist),
  ]);
  const named = argv.includes("--performers") ? performerIds(arg("--performers")) : null;
  const sgEvents = named ? await fetchPerformerConcerts(named) : await fetchUsConcerts(now);
  console.log(`SeatGeek US concerts read: ${sgEvents.length}`);
  if (argv.includes("--tours")) {
    const tours = majorTours(sgEvents, { identities, artists, denylist, confirmed: !named }).filter((t) => !named || named.includes(String(t.seatgeek_performer_id)));
    for (const t of tours) if (t.stadiums > 0) t.ticketmaster_attraction_id = await attractionOnDate(t);
    for (const t of tours) console.log(`  major tour without a page: ${t.name} (${t.stadiums} stadium, ${t.arenas} arena dates)`);
    await fs.writeFile(arg("--tours"), `${JSON.stringify({ tours }, null, 2)}\n`);
    if (arg("--merge")) await fs.writeFile(arg("--merge"), mergeNames(tours, await fs.readFile(arg("--merge"), "utf8").catch(() => "")));
  }
  if (!argv.includes("--missing")) return 0;
  const missing = missingShows(sgEvents, { identities, artists, events, now });
  for (const show of missing) {
    show.reason = await skipReason(show);
    console.log(`::error::Major show missing: ${show.slug}, ${show.date}, ${show.venue}, ${show.city}. Skipped because: ${show.reason}`);
  }
  if (arg("--add-seatgeek-only")) {
    const rows = missing.filter((m) => m.reason === NOT_ON_TICKETMASTER).map(seatGeekOnlyRow).filter(Boolean);
    const columns = Object.keys(rows[0] || { id: "" });
    await fs.mkdir(arg("--add-seatgeek-only"), { recursive: true });
    await fs.writeFile(path.join(arg("--add-seatgeek-only"), "events.csv"), `${[columns, ...rows.map((r) => Object.values(r))].map((r) => r.map(csvCell).join(",")).join("\n")}\n`);
    await fs.writeFile(path.join(arg("--add-seatgeek-only"), "events.rejected.json"), "[]\n");
    console.log(`${rows.length} show(s) sold only by SeatGeek written for apply-artists.mjs`);
    return 0;
  }
  if (argv.includes("--issue")) await syncIssue(missing);
  console.log(`${missing.length} major show(s) by covered artists missing from the site.`);
  return missing.length ? 1 : 0;
}

function selfTest() {
  let failed = 0;
  const check = (ok, name) => { if (!ok) { failed += 1; console.error(`  FAIL ${name}`); } };
  const now = Date.parse("2026-12-29T12:00:00Z");
  const show = (over = {}) => ({ title: "U2", datetime_local: "2027-08-20T19:30:00", date_tbd: false, is_open: false, score: 0.7, announce_date: "2026-11-23T00:00:00", performers: [{ id: 1, name: "U2", primary: true }], venue: { name: "M&T Bank Stadium", city: "Baltimore", capacity: 71008 }, links: [{ provider: "ticketmaster", id: "15" }], ...over });
  const ctx = { identities: [{ slug: "u2", seatgeek_performer_id: 1 }], artists: [{ slug: "u2", name: "U2", indexing_status: INDEXABLE_ARTIST_STATUS }], events: [], denylist: { names: ["Denied Act"] }, now };
  const missing = (over, more = {}) => missingShows([show(over)], { ...ctx, ...more }).length;
  check(retryDelayMs(429, null, 0) === 15000 && retryDelayMs(429, "90", 0) === 90000 && retryDelayMs(429, "9999", 0) === 120000 && retryDelayMs(429, null, 5) === 0 && retryDelayMs(500, null, 0) === 2000 && retryDelayMs(undefined, null, 3) === 0, "a rate limit is waited out, within bounds");
  check(missing() === 1, "a stadium show the site lacks is reported");
  check(missing({}, { events: [{ artist_slug: "u2", datetime_iso: "2027-08-20T23:30:00Z", timezone: "America/New_York" }] }) === 0, "a listed date is not reported");
  check(missing({}, { events: [{ artist_slug: "u2", datetime_iso: "2027-08-23T00:30:00Z", timezone: "America/New_York" }] }) === 1, "a different night does not hide it");
  check(missing({ status: "cancelled" }) === 0 && missing({ status: "cancelled", links: [], is_open: true }) === 0, "a cancelled listing is neither missing nor a candidate");
  const pair = { identities: [...ctx.identities, { slug: "b", seatgeek_performer_id: 2 }], artists: [...ctx.artists, { slug: "b", name: "B", indexing_status: INDEXABLE_ARTIST_STATUS }], events: [{ artist_slug: "u2", datetime_iso: "2027-08-20T23:30:00Z", timezone: "America/New_York" }] };
  check(missingShows([show({ performers: [{ id: 1, name: "U2", primary: true }, { id: 2, name: "B", primary: true }] })], { ...ctx, ...pair }).map((m) => m.slug).join() === "b", "a co-headliner without the date is reported even when the first act has it");
  check(missing({ links: [] }) === 0, "a resale-only listing nobody confirms is not reported");
  check(missing({ links: [], is_open: true, venue: { name: "FTL War Memorial", city: "Fort Lauderdale", capacity: 0 } }) === 1, "a show SeatGeek itself sells is reported at any size, on Ticketmaster or not");
  check(missing({ venue: { name: "Club", city: "X", capacity: 900 } }) === 0, "a club show is not a major show");
  for (const title of ["Premium Seating Deposit: Bon Jovi", "Meet & Greet Upgrade (NO TICKET INCLUDED)", "Parking: U2", "Warped Tour - 2 Day Pass"]) check(missing({ title }) === 0, `'${title}' is not a show`);
  check(missing({ announce_date: "2026-12-28T10:00:00" }) === 0, "a show announced yesterday gets time to arrive on its own");
  check(missing({}, { artists: [{ slug: "u2", name: "U2", indexing_status: "review_required" }] }) === 0, "an unpublished shell is not a covered artist");
  const sgShow = missingShows([show({ id: 7, is_open: true, links: [], url: "https://seatgeek.com/u2-tickets/x/concert/7?aid=1", datetime_utc: "2027-08-20T23:30:00", venue: { name: "Casino", city: "Norman", capacity: 900, timezone: "America/Chicago" } })], ctx)[0];
  const sgRow = seatGeekOnlyRow(sgShow);
  check(sgRow.id === "sg-u2-2027-norman-7" && sgRow.datetime_iso === "2027-08-20T23:30:00Z" && sgRow.seatgeek_url === "https://seatgeek.com/u2-tickets/x/concert/7" && !("ticketmaster_url" in sgRow), "a SeatGeek-only show becomes a row with its own facts and a clean link");
  check(seatGeekOnlyRow({ ...sgShow, event: { ...sgShow.event, is_open: false } }) === null && seatGeekOnlyRow({ ...sgShow, event: { ...sgShow.event, time_tbd: true } }) === null, "a resale-only or untimed listing never becomes a row");
  const act = (id, name, i, over = {}) => show({ title: name, performers: [{ id, name, primary: true }], datetime_local: `2027-07-${String(i + 1).padStart(2, "0")}T19:00:00`, venue: { name: "Arena", city: "X", capacity: 15000 }, ...over });
  const tours = (list) => majorTours(list, ctx).map((t) => t.name).join();
  check(tours(Array.from({ length: 10 }, (_, i) => act(2, "Creed", i))) === "Creed" && tours(Array.from({ length: 9 }, (_, i) => act(2, "Creed", i))) === "", "ten arena dates make a major tour, nine do not");
  const blank = (name) => tours(Array.from({ length: 10 }, (_, i) => act(5, "Judas Priest", i, { venue: { name, city: "X", capacity: 0 } })));
  check(blank("MVP Arena") === "Judas Priest" && blank("Hall Performing Arts Center") === "" && blank("The Fillmore") === "", "an arena with no listed capacity still counts, a theatre or club does not");
  const bowl = { name: "Rose Bowl Stadium", city: "Pasadena", capacity: 92542 };
  check(tours([act(3, "SOAD", 1, { venue: bowl })]) === "SOAD", "one headline stadium date is enough");
  check(tours([act(1, "U2", 1, { venue: bowl, performers: [{ id: 1, name: "U2", primary: true }, { id: 4, name: "Co Act", primary: true }, { id: 5, name: "Opener" }] })]) === "Co Act", "an uncovered co-headliner counts beside a covered act, an opener does not");
  check(tours([act(3, "Side Stage", 1, { venue: { name: "Petco Park", city: "San Diego", capacity: 40222 }, score: 0.43 })]) === "", "a ballpark side stage is not a stadium date");
  check(tours([act(1, "U2", 1, { venue: bowl }), act(9, "Denied Act", 2, { venue: bowl }), act(8, "Any Festival", 3, { title: "Any Festival", venue: bowl })]) === "", "covered, denied and festival names are left out");
  const unlinked = Array.from({ length: 10 }, (_, i) => act(2, "Creed", i, { links: [] }));
  check(tours(unlinked) === "" && majorTours(unlinked, { ...ctx, confirmed: false }).length === 1, "a tour listed hours ago counts before SeatGeek links it to Ticketmaster, only when asked");
  let refused = 0;
  for (const bad of ["", "12;ls", "abc", "1,,x"]) try { performerIds(bad); } catch { refused += 1; }
  check(performerIds("12, 34").join() === "12,34" && refused === 4, "only performer ids are accepted");
  check(mergeNames([{ name: "Creed" }, { name: "Asked" }], "Other\tK1\nAsked\tK2\trequested\n") === "Creed\nAsked\tK2\trequested\nOther\tK1\n", "major tours lead the list and keep an existing line");
  check(mergeNames([{ name: "Creed", stadiums: 1 }], "Creed\tK1\n") === "Creed\tK1\trequested\n", "a stadium act is not held for a short run of dates");
  check(/u2 \| 2027-08-20 \| M&T Bank Stadium, Baltimore \| Ticketmaster \| host_not_allowlisted/.test(issueBody([{ ...missingShows([show()], ctx)[0], reason: "host_not_allowlisted" }])), "the alert names artist, date, venue and reason");
  console.log(`[check-major-shows] self-test: ${failed ? `${failed} failure(s)` : "all assertions passed"}`);
  return failed ? 1 : 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes("--self-test")) process.exit(selfTest());
  main(process.argv.slice(2)).then((code) => process.exit(code), (error) => {
    console.error(`::error::Major-show check could not finish: ${error.message}`);
    process.exit(1);
  });
}
