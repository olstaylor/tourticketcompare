#!/usr/bin/env node
// Major-tour watch: a big US tour goes live within hours of its announcement instead
// of waiting for the evening run. Our daily lanes look once, around 18:00-19:00 UTC,
// so a tour announced just after waited a day (Foo Fighters, 2 Dec 2026: 37 hours).
//
//   node scripts/major-tour-watch.mjs [--dispatch]   (default: report only)
//   node scripts/major-tour-watch.mjs --self-test
//
// Reads SeatGeek's newest US concert listings (no Ticketmaster lookups, no price).
// In the 2 Dec-15 Dec 2026 replay a real tour landed there as one burst in its
// announcement hour. For each burst it asks Ticketmaster one question, "do you list
// it?", and only then starts an existing lane for that act alone:
//   act we do not cover  -> auto-promote.yml, major_ids=<SeatGeek performer id>
//   act we cover         -> tm-new-shows-pr.yml, artist=<slug>
// Those lanes keep every identity, screen, validation and merge gate. This file
// writes no data. Started every 30 minutes by workers/price-snapshot-cron.
// Env: SEATGEEK_CLIENT_ID, TICKETMASTER_API_KEY; GITHUB_TOKEN and GITHUB_REPOSITORY with --dispatch.

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { arenaSized, headliners, isShow, isStadiumShow, localDate, majorTours, sgGet } from "./check-major-shows.mjs";
import { normalizeName, parseDenylist } from "./lib/artist-screen.mjs";
import { eventLocalDateIso } from "./lib/event-local-date.mjs";
import { INDEXABLE_ARTIST_STATUS } from "../functions/_artist-indexability.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const HOUR = 3600000;
// A tour can need a few tries: Ticketmaster or the sellers' prices (screen D6) may trail the news.
export const WINDOW_HOURS = 36;
export const MAX_ATTEMPTS = 4;
export const RETRY_HOURS = 3;
// A covered act's new leg: a stadium date, or this many arena dates the site lacks.
export const COVERED_MIN_ARENAS = 3;
// The screen needs 8 dates of the act's own (D3); fewer is not worth a run yet.
const MIN_TM_DATES = 8;
// Ticketmaster questions per check, counted after acts that have had their tries are set aside.
const MAX_QUESTIONS = 8;
const MAX_PAGES = 45;
const LANES = { uncovered: "auto-promote.yml", covered: "tm-new-shows-pr.yml" };

const createdMs = (event) => Date.parse(`${String(event.created_at || "").slice(0, 19)}Z`);

/** Newest listings first, until two pages in a row are older than the window. */
export async function newestConcerts(now, get = sgGet) {
  const found = new Map();
  for (let page = 1, stale = 0; page <= MAX_PAGES && stale < 2; page += 1) {
    const { events = [] } = await get({ type: "concert", "venue.country": "US", sort: "id.desc", per_page: "100", page });
    if (!events.length) break;
    const fresh = events.filter((e) => now - createdMs(e) < WINDOW_HOURS * HOUR);
    for (const event of fresh) found.set(event.id, event);
    stale = fresh.length ? 0 : stale + 1;
  }
  return [...found.values()];
}

/** The bursts worth a question to Ticketmaster. */
export function findBursts(fresh, { identities, artists, events, denylist }) {
  const live = new Set(artists.filter((a) => a.indexing_status === INDEXABLE_ARTIST_STATUS).map((a) => a.slug));
  const coveredBy = new Map(identities.filter((a) => a.seatgeek_performer_id && a.ticketmaster_attraction_id && a.sync_enabled && live.has(a.slug)).map((a) => [Number(a.seatgeek_performer_id), a]));
  const listed = new Set(events.map((e) => `${e.artist_slug}|${eventLocalDateIso(e)}`));
  const legs = new Map();
  for (const event of fresh) {
    if (!isShow(event) || !arenaSized(event)) continue;
    for (const act of headliners(event)) {
      const identity = coveredBy.get(act.id);
      if (!identity || listed.has(`${identity.slug}|${localDate(event)}`)) continue;
      const leg = legs.get(identity.slug) || { kind: "covered", tag: identity.slug, name: act.name, attraction: identity.ticketmaster_attraction_id, dates: new Set(), stadium: false };
      leg.dates.add(localDate(event));
      leg.stadium ||= isStadiumShow(event);
      legs.set(identity.slug, leg);
    }
  }
  const covered = [...legs.values()].filter((l) => l.stadium || l.dates.size >= COVERED_MIN_ARENAS).map((l) => ({ ...l, dates: [...l.dates].sort() }));
  const uncovered = majorTours(fresh, { identities, artists, denylist, confirmed: false })
    .map((t) => ({ kind: "uncovered", tag: String(t.seatgeek_performer_id), name: t.name, dates: t.stadium_date ? [t.stadium_date] : [], stadium: t.stadiums > 0 }));
  return [...uncovered, ...covered];
}

/** Ticketmaster's own local dates for the act as first-billed attraction; null when it could not be read. */
async function ticketmasterDates(burst) {
  const params = { countryCode: "US", size: "200", apikey: process.env.TICKETMASTER_API_KEY, ...(burst.attraction ? { attractionId: burst.attraction } : { keyword: burst.name }) };
  const res = await fetch(`https://app.ticketmaster.com/discovery/v2/events.json?${new URLSearchParams(params)}`, { signal: AbortSignal.timeout(20000) }).catch(() => null);
  if (!res?.ok) return null;
  const events = (await res.json())._embedded?.events || [];
  return actDates(events, burst);
}

export function actDates(events, burst) {
  const own = (e) => {
    const first = e._embedded?.attractions?.[0];
    return burst.attraction ? (e._embedded?.attractions || []).some((a) => a.id === burst.attraction) : normalizeName(first?.name || "") === normalizeName(burst.name);
  };
  return [...new Set(events.filter(own).map((e) => e.dates?.start?.localDate).filter(Boolean))];
}

/** Ticketmaster lists enough of it for the lane to do something. */
export function isListed(burst, dates) {
  if (burst.dates.some((d) => dates.includes(d))) return true;
  return burst.kind === "uncovered" && !burst.stadium && dates.length >= MIN_TM_DATES;
}

/** Why a lane must not be started for this tag now, or "" when it may. Tags are read from each run's name. */
export function standDown(runs, tag, now) {
  // GitHub keeps one pending run per lane and drops the older one, so never queue behind a live run.
  if (runs.some((r) => r.status !== "completed" && now - Date.parse(r.created_at) < 6 * HOUR)) return "the lane is already running";
  const tries = runs.filter((r) => now - Date.parse(r.created_at) < WINDOW_HOURS * HOUR && (String(r.display_title || "").match(/\[([^\]]*)\]/)?.[1] || "").split(",").includes(tag));
  if (tries.length >= MAX_ATTEMPTS) return `tried ${tries.length} times; left to the daily run`;
  if (tries.some((r) => now - Date.parse(r.created_at) < RETRY_HOURS * HOUR)) return `tried in the last ${RETRY_HOURS} hours`;
  return "";
}

/** At most one start per lane per check: every new act in one auto-promote run, one covered act at a time. */
export function planStarts(ready) {
  const uncovered = ready.filter((b) => b.kind === "uncovered");
  const covered = ready.find((b) => b.kind === "covered");
  return [
    ...(uncovered.length ? [{ workflow: LANES.uncovered, inputs: { major_ids: uncovered.map((b) => b.tag).join(",") } }] : []),
    ...(covered ? [{ workflow: LANES.covered, inputs: { artist: covered.tag, mode: "write-pr", auto_merge: "true" } }] : []),
  ];
}

async function github(method, url, body) {
  const res = await fetch(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}/actions/workflows/${url}`, {
    method,
    headers: { Authorization: `Bearer ${process.env.GITHUB_TOKEN}`, Accept: "application/vnd.github+json" },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`GitHub ${method} ${url.split("?")[0]}: ${res.status}`);
  return method === "GET" ? res.json() : null;
}

async function main() {
  if (!process.env.SEATGEEK_CLIENT_ID || !process.env.TICKETMASTER_API_KEY) throw new Error("SEATGEEK_CLIENT_ID and TICKETMASTER_API_KEY are required");
  const dispatch = process.argv.includes("--dispatch");
  const now = Date.now();
  const json = async (file) => JSON.parse(await fs.readFile(path.join(root, file), "utf8"));
  const context = {
    identities: (await json("data/provider-identities.json")).artists,
    artists: await json("public/data/artists.json"),
    events: await json("public/data/events.json"),
    denylist: parseDenylist(await fs.readFile(path.join(root, "data/artist-denylist.json"), "utf8")),
  };
  const fresh = await newestConcerts(now);
  const bursts = findBursts(fresh, context);
  console.log(`${fresh.length} US concerts listed on SeatGeek in the last ${WINDOW_HOURS} hours; ${bursts.length} major tour(s) not on the site.`);
  const runs = {};
  const ready = [];
  let asked = 0;
  for (const burst of bursts) {
    const lane = LANES[burst.kind];
    if (dispatch) {
      runs[lane] ||= (await github("GET", `${lane}/runs?per_page=50`)).workflow_runs;
      const why = standDown(runs[lane], burst.tag, now);
      if (why) { console.log(`  ${burst.name}: ${why}`); continue; }
    }
    if (asked >= MAX_QUESTIONS) { console.log(`  ${burst.name}: left for the next check`); continue; }
    asked += 1;
    const dates = await ticketmasterDates(burst);
    const verdict = !dates ? "Ticketmaster could not be read" : isListed(burst, dates) ? "on Ticketmaster" : "not on Ticketmaster yet";
    console.log(`  ${burst.name} (${burst.kind}): ${verdict}`);
    if (verdict === "on Ticketmaster") ready.push(burst);
  }
  for (const start of planStarts(ready)) {
    if (dispatch) await github("POST", `${start.workflow}/dispatches`, { ref: "main", inputs: start.inputs });
    console.log(`${dispatch ? "Started" : "Would start"} ${start.workflow} ${JSON.stringify(start.inputs)}`);
  }
}

async function selfTest() {
  let failed = 0;
  const check = (ok, name) => { if (!ok) { failed += 1; console.error(`  FAIL ${name}`); } };
  const now = Date.parse("2026-12-07T15:30:00Z");
  const ago = (hours) => new Date(now - hours * HOUR).toISOString();
  const arena = { name: "Arena", city: "X", capacity: 15000 };
  const bowl = { name: "Rose Bowl Stadium", city: "Pasadena", capacity: 92542 };
  const show = (id, name, i, over = {}) => ({ id: id * 100 + i, title: name, created_at: ago(0.3).slice(0, 19), datetime_local: `2027-07-${String(i + 1).padStart(2, "0")}T19:00:00`, date_tbd: false, score: 0.7, performers: [{ id, name, primary: true }], venue: arena, links: [], ...over });
  const leg = (id, name, n, over) => Array.from({ length: n }, (_, i) => show(id, name, i, over));
  const ctx = {
    identities: [{ slug: "u2", seatgeek_performer_id: 1, ticketmaster_attraction_id: "K1", sync_enabled: true }],
    artists: [{ slug: "u2", name: "U2", indexing_status: INDEXABLE_ARTIST_STATUS }], events: [], denylist: { names: ["Denied Act"] },
  };
  const found = (list, more = {}) => findBursts(list, { ...ctx, ...more }).map((b) => `${b.kind}:${b.tag}`).join();
  check(found(leg(2, "Creed", 10)) === "uncovered:2" && found(leg(2, "Creed", 9)) === "", "ten new arena dates by an act we lack are a burst, nine are not");
  check(found([show(2, "Creed", 1, { venue: bowl })]) === "uncovered:2", "one stadium date is enough");
  check(found(leg(9, "Denied Act", 12)) === "", "a denied act is never a burst");
  check(found(leg(1, "U2", 3)) === "covered:u2" && found(leg(1, "U2", 2)) === "" && found([show(1, "U2", 1, { venue: bowl })]) === "covered:u2", "a covered act needs three arena dates or a stadium");
  check(found(leg(1, "U2", 3), { events: [{ artist_slug: "u2", datetime_iso: "2027-07-02T23:00:00Z", timezone: "America/New_York" }] }) === "", "dates already on the site do not count");
  check(found(leg(1, "U2", 5), { identities: [{ ...ctx.identities[0], sync_enabled: false }] }) === "", "a covered act with its sync switched off is left alone");
  check(findBursts(Array.from({ length: 12 }, (_, i) => leg(20 + i, `Act ${i}`, 10)).flat(), ctx).length === 12, "a busy day keeps every act, so held ones cannot crowd out a new one");
  const [creed] = findBursts(leg(2, "Creed", 10), ctx);
  const [u2] = findBursts(leg(1, "U2", 3), ctx);
  const tm = (name, localDate, id = "K9") => ({ dates: { start: { localDate } }, _embedded: { attractions: [{ id, name }] } });
  check(actDates([tm("Creed", "2027-07-01"), tm("Creed Tribute", "2027-07-02"), tm("Creed", "2027-07-01")], creed).join() === "2027-07-01", "only the act's own dates are read, once each");
  check(isListed(creed, Array(8).fill("x")) && !isListed(creed, Array(7).fill("x")), "a new act waits until Ticketmaster lists the eight dates the screen needs");
  check(isListed(u2, ["2027-07-02"]) && !isListed(u2, ["2027-01-01"]), "a covered act waits until Ticketmaster lists one of the new dates");
  const [stadium] = findBursts([show(2, "Creed", 1, { venue: bowl })], ctx);
  check(isListed(stadium, ["2027-07-02"]) && !isListed(stadium, Array(9).fill("x")), "a stadium act needs that stadium date on Ticketmaster");
  const run = (hours, tags, status = "completed") => ({ created_at: ago(hours), status, display_title: `Auto-promote artists [${tags}]` });
  check(standDown([], "2", now) === "" && standDown([run(20, ""), run(4, "22,3")], "2", now) === "", "other acts' runs do not count, nor does part of an id");
  check(/last 3 hours/.test(standDown([run(1, "2,3")], "2", now)) && standDown([run(4, "2")], "2", now) === "", "a try is given three hours");
  check(/left to the daily run/.test(standDown([4, 8, 12, 16].map((h) => run(h, "2")), "2", now)), "four tries, then the daily run has it");
  check(/already running/.test(standDown([run(0.5, "", "in_progress")], "2", now)) && standDown([run(900, "", "queued")], "2", now) === "", "never queued behind a live run; an abandoned one is ignored");
  check(JSON.stringify(planStarts([creed, { ...creed, tag: "3" }, u2, { ...u2, tag: "b" }])) === JSON.stringify([{ workflow: "auto-promote.yml", inputs: { major_ids: "2,3" } }, { workflow: "tm-new-shows-pr.yml", inputs: { artist: "u2", mode: "write-pr", auto_merge: "true" } }]), "one start per lane");
  const pages = [leg(2, "A", 2), leg(3, "B", 2, { created_at: ago(50).slice(0, 19) }), leg(4, "C", 1), leg(5, "D", 1, { created_at: ago(90).slice(0, 19) }), leg(6, "E", 1, { created_at: ago(91).slice(0, 19) }), leg(7, "F", 1)];
  const read = await newestConcerts(now, async ({ page }) => ({ events: pages[page - 1] || [] }));
  check(read.length === 3, "reading stops after two old pages, not one");
  console.log(`[major-tour-watch] self-test: ${failed ? `${failed} failure(s)` : "all assertions passed"}`);
  return failed ? 1 : 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  (process.argv.includes("--self-test") ? selfTest() : main()).then((code) => process.exit(code || 0), (error) => {
    console.error(`::error::Major-tour watch could not finish: ${error.message}`);
    process.exit(1);
  });
}
