// Tour price history: the real SQL against an in-memory SQLite copy of
// provider_pricing_daily, then the per-site derivation.
import { deriveLowestAcrossSites } from "../functions/_event-price-range.js";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { TOUR_HISTORY_DAYS, deriveTourPriceHistory, deriveWeekTrend, deriveReadingNear, fetchTourPriceHistory, fetchFinalListedPrices } from "../functions/_tour-price-history.js";

const sqlite = new DatabaseSync(":memory:");
sqlite.exec(`CREATE TABLE provider_pricing_daily (event_id TEXT, provider TEXT, source TEXT, currency TEXT, observed_date TEXT, low_price_last REAL)`);
const insert = sqlite.prepare("INSERT INTO provider_pricing_daily VALUES (?, ?, ?, ?, ?, ?)");
const NOW = Date.parse("2026-12-02T12:00:00Z");
const day = (n) => new Date(NOW - n * 86400000).toISOString().slice(0, 10);
const lanes = [
  { provider: "Vivid Seats", dbKey: "vivid-seats", approvedSource: "vivid_api" },
  { provider: "TicketNetwork", dbKey: "ticketnetwork", approvedSource: "tn_api" },
  { provider: "StubHub International", dbKey: "stubhub-international", approvedSource: "sh_api" }
];
for (let n = 0; n < 10; n += 1) {
  insert.run("a", "vivid-seats", "vivid_api", "USD", day(n), 200 + n);
  insert.run("b", "vivid-seats", "vivid_api", "USD", day(n), 180 + n);
  insert.run("a", "ticketnetwork", "tn_api", "USD", day(n), 210);
  insert.run("b", "ticketnetwork", "tn_api", "USD", day(n), 230);
  // StubHub reads a USD 20 placeholder on date b every day: far below the other
  // sites for that date, so it must never set the tour low.
  insert.run("b", "stubhub-international", "sh_api", "USD", day(n), 20);
  insert.run("a", "stubhub-international", "sh_api", "USD", day(n), 190);
}
// A date that is no longer upcoming (not passed in) must not count.
for (let n = 0; n < 10; n += 1) insert.run("past", "vivid-seats", "vivid_api", "USD", day(n), 50);
// An unapproved source and an under-floor price are ignored.
for (let n = 0; n < 10; n += 1) insert.run("a", "vivid-seats", "scraped", "USD", day(n), 60);
insert.run("a", "ticketnetwork", "tn_api", "USD", day(11), 5);
// A one-day spike on date a for TicketNetwork is dropped by the spike rule.
sqlite.prepare("UPDATE provider_pricing_daily SET low_price_last = 2000 WHERE event_id = 'a' AND provider = 'ticketnetwork' AND observed_date = ?").run(day(4));
// Older than the window.
insert.run("a", "vivid-seats", "vivid_api", "USD", day(TOUR_HISTORY_DAYS + 5), 99);
// Only 3 days of GBP: too few to chart.
for (let n = 0; n < 3; n += 1) insert.run("c", "ticketnetwork", "tn_api", "GBP", day(n), 150);

const db = {
  prepare(sql) {
    return {
      bind: (...args) => ({
        all: async () => ({ results: sqlite.prepare(sql.replace(/\?(\d+)/g, "?")).all(...args) })
      })
    };
  }
};

const series = await fetchTourPriceHistory(db, ["a", "b", "c"], lanes, { now: NOW });
const vivid = series.get("vivid-seats").get("USD");
assert.equal(vivid.days, 10, "one point per recorded day inside the window");
assert.equal(vivid.low, 180, "the lowest listed price across the upcoming dates, past dates and unapproved sources excluded");
assert.equal(vivid.points.at(-1).price, 180, "the latest day is the lowest of that day's dates");
assert.equal(vivid.points[0].price, 189);
const tn = series.get("ticketnetwork").get("USD");
assert.equal(tn.high, 230, "an isolated one-day spike on one date does not set the high");
assert.ok(!tn.points.some((p) => p.price < 10), "under-floor prices are ignored");
const sh = series.get("stubhub-international").get("USD");
assert.equal(sh.low, 190, "a price below half the lowest other site's price for that date and day is dropped");

const sites = deriveTourPriceHistory(series, lanes);
assert.deepEqual(sites.map((s) => `${s.name}|${s.currency}`), ["StubHub International|USD", "TicketNetwork|USD", "Vivid Seats|USD"], "sites A-Z, short series left out");
assert.equal((await fetchTourPriceHistory(db, [], lanes, { now: NOW })).size, 0, "no dates, no read");
assert.equal((await fetchTourPriceHistory(null, ["a"], lanes, { now: NOW })).size, 0, "no database, nothing");

// Finished-tour recap: the last check on or before each show date.
{
  // Date "a" started on day(2) (UTC): that day and later must not count, so its
  // last check is day(3), where StubHub's 190 is the lowest of 190, 203 and 210.
  const finals = await fetchFinalListedPrices(db, [{ id: "a", day: day(2) }, { id: "b", day: day(-1) }, { id: "x", day: "not-a-date" }], lanes);
  const a = finals.get("a");
  assert.equal(a.length, 1, "one entry per currency");
  assert.deepEqual({ day: a[0].day, provider: a[0].provider, price: a[0].price }, { day: day(3), provider: "stubhub-international", price: 190 }, "the lowest listed price on the last check on or before the show date");
  const b = finals.get("b")[0];
  assert.equal(b.provider, "vivid-seats", "a placeholder far below the other sites that day is dropped");
  assert.equal(b.price, 180);
  assert.equal(b.sites, 3);
  assert.ok(!finals.has("x"), "a date without a valid show day is never read");
  assert.ok(!(await fetchFinalListedPrices(db, [{ id: "b", day: day(9) }], lanes)).has("b"), "a check on the UTC day the show started never counts");
  assert.equal((await fetchFinalListedPrices(db, [], lanes)).size, 0, "no dates, no read");
  assert.equal((await fetchFinalListedPrices(null, [{ id: "a", day: day(0) }], lanes)).size, 0, "no database, nothing");
  const gbp = await fetchFinalListedPrices(db, [{ id: "c", day: day(-1) }], lanes);
  assert.deepEqual(gbp.get("c").map((e) => `${e.currency} ${e.price}`), ["GBP 150"], "each currency is kept in its own currency");
}

// Week trend: only from recorded days 6 to 8 days apart, never guessed.
{
  const T = Date.parse("2026-12-14T12:00:00Z");
  const site = (pts) => ({ currency: "USD", points: pts.map(([d, price]) => ({ day: d, price, shows: 1 })) });
  const down = deriveWeekTrend(site([["2026-12-07", 100], ["2026-12-10", 95], ["2026-12-14", 88]]), { now: T });
  assert.deepEqual([down.direction, down.percent, down.from.price, down.to.price], ["down", 12, 100, 88], "down 12% from the price a week earlier");
  assert.equal(deriveWeekTrend(site([["2026-12-07", 100], ["2026-12-14", 101]]), { now: T }).direction, "level", "under 2% is level");
  assert.equal(deriveWeekTrend(site([["2026-12-07", 100], ["2026-12-14", 130]]), { now: T }).direction, "up");
  assert.equal(deriveWeekTrend(site([["2026-12-07", 100], ["2026-12-14", 101.5]]), { now: T }).direction, "level", "1.5% is level even though it would round to 2");
  assert.equal(deriveWeekTrend(site([["2026-12-11", 100], ["2026-12-14", 90]]), { now: T }), null, "no recorded day about a week earlier, no trend");
  assert.equal(deriveWeekTrend(site([["2026-12-01", 100], ["2026-12-08", 90]]), { now: T }), null, "a stale latest reading gives no trend");
  assert.equal(deriveWeekTrend({ points: [] }, { now: T }), null);
}

// Nearest recorded reading: within 2 days only, never interpolated.
{
  const pts = [{ day: "2026-11-14", price: 90 }, { day: "2026-11-20", price: 80 }, { day: "2026-12-14", price: 70 }];
  assert.equal(deriveReadingNear(pts, "2026-11-15").price, 90, "a recorded day within two days counts");
  assert.equal(deriveReadingNear(pts, "2026-11-17"), null, "no recorded day within two days gives no reading");
  assert.equal(deriveReadingNear([], "2026-11-15"), null);
}
console.log("tour-price-history tests passed");

{
  const mk = (name, currency, prices, start = 1) => ({
    name,
    currency,
    points: prices.map((price, n) => ({ day: `2026-08-${String(start + n).padStart(2, "0")}`, price }))
  });
  const a = mk("Site A", "USD", [100, 90, 95, 99, 98, 97, 96, 95]);
  const b = mk("Site B", "USD", [110, 85, 120, 80, 130, 90, 140, 100]);
  const both = deriveLowestAcrossSites([a, b]);
  assert.equal(both.points.length, 8);
  assert.equal(both.points[1].price, 85);
  assert.equal(both.points[1].by, "Site B");
  assert.equal(both.points[0].by, "Site A");
  // A site that starts late: only days where every site has a point count.
  const late = mk("Site C", "USD", [50, 50, 50, 50, 50, 50, 50, 50], 2);
  const partial = deriveLowestAcrossSites([a, late]);
  assert.equal(partial.points.length, 7);
  assert.equal(partial.points[0].day, "2026-08-02");
  // Under 7 shared days, other currencies, and a single site make no series.
  assert.equal(deriveLowestAcrossSites([a, mk("Site D", "USD", [1, 1, 1], 6)]), null);
  assert.equal(deriveLowestAcrossSites([a, mk("Site E", "GBP", [1, 1, 1, 1, 1, 1, 1, 1])]), null);
  assert.equal(deriveLowestAcrossSites([a]), null);

  // The page's own lowest rule decides each day (Harry Styles, Pasadena, 27 Dec
  // 2026: the page named TicketNetwork at 102.35 while the chart said 96.87,
  // StubHub's price before fees).
  const lane = (provider, name, prices) => ({ ...mk(name, "USD", prices), provider });
  const flat = (price) => Array(8).fill(price);
  const stubhub = lane("stubhub-international", "StubHub International", flat(96.87));
  const ticketnetwork = lane("ticketnetwork", "TicketNetwork", flat(102.35));
  const pasadena = deriveLowestAcrossSites([stubhub, ticketnetwork]);
  assert.deepEqual([pasadena.points.at(-1).price, pasadena.points.at(-1).by], [102.35, "TicketNetwork"], "a before-fee price is not named under one that includes fees");
  assert(pasadena.points.every((point) => point.price === 102.35), "the uplifted StubHub figure never becomes a charted price");
  const cheapStubhub = deriveLowestAcrossSites([lane("stubhub-international", "StubHub International", flat(60)), ticketnetwork]);
  assert.deepEqual([cheapStubhub.points[0].price, cheapStubhub.points[0].provider], [60, "stubhub-international"], "StubHub is still named when it is lowest with fees allowed for");
  // A seller whose fees are unknown cannot be named against StubHub: no points.
  assert.equal(deriveLowestAcrossSites([stubhub, lane("ticket-liquidator", "Ticket Liquidator", flat(97))]), null);

  // The page's current lowest is the last point, replacing that day's record.
  const live = { provider: "ticketnetwork", price: 99, currency: "USD", fetchedAt: "2026-08-08T20:00:00Z" };
  const anchored = deriveLowestAcrossSites([stubhub, ticketnetwork], live);
  assert.deepEqual([anchored.points.length, anchored.points.at(-1).price, anchored.lastDay], [8, 99, "2026-08-08"]);
  assert.equal(deriveLowestAcrossSites([stubhub, ticketnetwork], { ...live, fetchedAt: "2026-08-09T01:00:00Z" }).points.length, 9);
  assert.equal(deriveLowestAcrossSites([stubhub, ticketnetwork], null), null, "no seller named on the page, no line");
  assert.equal(deriveLowestAcrossSites([stubhub, ticketnetwork], { ...live, provider: "vivid-seats" }), null, "the page's lowest site is not charted, no line");
  assert.equal(deriveLowestAcrossSites([stubhub, ticketnetwork], { ...live, currency: "GBP" }), null);
  console.log("lowest-across-sites tests passed");
}
