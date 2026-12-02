// Tour price history: the real SQL against an in-memory SQLite copy of
// provider_pricing_daily, then the per-site derivation.
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { TOUR_HISTORY_DAYS, deriveTourPriceHistory, fetchTourPriceHistory } from "../functions/_tour-price-history.js";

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
console.log("tour-price-history tests passed");
