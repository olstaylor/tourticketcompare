// Tests for /price-movers: real held one-site price falls only, noindex at launch.
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { DatabaseSync } from "node:sqlite";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
function assert(condition, message) {
  if (!condition) throw new Error(`price-movers: ${message}`);
}
const load = (p) => import(pathToFileURL(path.join(root, p)));
const { withEventPageLinks, derivePriceMovers, deriveLastMinuteDrops, fetchPriceMoverRows, PRICE_MOVERS_INDEXABLE } = await load("functions/_price-movers.js");
const { renderPriceMoversBody } = await load("functions/[[path]].js");

const now = Date.parse("2026-11-24T12:00:00Z");
assert(PRICE_MOVERS_INDEXABLE === false, "launches noindex");

const mk = (id, readings, extra = {}) => readings.map(([d, last]) => ({
  event_id: id, artist_slug: "amy", provider: extra.provider || "vivid-seats", source: "s", currency: extra.currency || "USD",
  observed_date: d, low_price_min: last, low_price_last: last, observations: extra.observations ?? 2, last_observed_at: `${d}T09:00:00Z`, priority_rank: extra.rank ?? 1
}));
const days = ["2026-11-17", "2026-11-18", "2026-11-19", "2026-11-20", "2026-11-21", "2026-11-22", "2026-11-23", "2026-11-24"];
const fall = (hi, lo) => days.map((d, i) => [d, i < 5 ? hi : lo]);
const ev = (id, extra = {}) => ({ id, artist_slug: "amy", city: "Austin", venue: "Moody Center", country: "United States", datetime_iso: "2026-12-20T20:00:00Z", timezone: "America/Chicago", ...extra });
const events = [ev("drop"), ev("small"), ev("soon", { datetime_iso: "2026-11-25T20:00:00Z" }), ev("cxl", { ticketmaster_status_code: "cancelled" }), ev("flat"), ev("gbp"), ev("single"), ev("nosite"), ev("other", { artist_slug: "bo" })];
const rows = [
  ...mk("drop", fall(200, 120)),
  ...mk("small", fall(200, 170)),
  ...mk("soon", fall(200, 100)),
  ...mk("cxl", fall(200, 100)),
  ...mk("flat", fall(200, 200)),
  ...mk("gbp", fall(200, 100), { currency: "GBP" }),
  ...mk("single", [["2026-11-17", 200], ["2026-11-24", 100]]),
  ...mk("nosite", fall(200, 100), { provider: "seatgeek" }),
  ...mk("other", fall(200, 100))
];
const catalog = { artists: [{ slug: "amy", name: "Amy" }, { slug: "bo", name: "Bo" }] };
const out = derivePriceMovers(rows, events, catalog, ["amy"], now);
const ids = out.movers.map((m) => m.eventId).sort();
assert(ids.join() === "drop,gbp", `expected only held 20%+ falls on upcoming indexable shows, got ${ids}`);
const drop = out.movers.find((m) => m.eventId === "drop");
assert(drop.from === 200 && drop.to === 120 && drop.site === "Vivid Seats" && drop.fromDate === "2026-11-17" && drop.toDate === "2026-11-24", "both dated prices kept");
assert(drop.path === "/artists/amy#show-drop", "links to the show on its artist page");
// A one-day dip (not held on two readings) and a stale reading are not listed.
const dip = days.map((d, i) => [d, i === 7 ? 100 : 200]);
assert(derivePriceMovers(mk("drop", dip), events, catalog, ["amy"], now).movers.length === 0, "a single-day dip is not a drop");
assert(derivePriceMovers(rows, events, catalog, ["amy"], now + 3 * 86400000).movers.length === 0, "stale readings are not listed");
assert(derivePriceMovers([], events, catalog, ["amy"], now).movers.length === 0, "no rows, no movers");

const html = renderPriceMoversBody({ path: "/price-movers", breadcrumb: [{ name: "Price drops", path: "/price-movers" }], movers: out });
assert(html.includes("Vivid Seats") && html.includes("$200") && html.includes("$120") && html.includes("Fees not confirmed"), "row shows site, both prices, caveat");
assert(!/cheapest|save |guarantee/i.test(html), "no cheapest, savings or guarantee wording");
assert(renderPriceMoversBody({ path: "/price-movers", movers: { movers: [], total: 0 } }).includes("No qualifying drops"), "empty state");

// Last-minute view: shows 0-2 days away, 15%+ and 15+ below the reading 2-3 days earlier, held.
const lmNow = Date.parse("2026-11-24T12:00:00Z");
const lmDays = ["2026-11-21", "2026-11-22", "2026-11-23", "2026-11-24"];
const lm = (id, prices, extra = {}) => mk(id, lmDays.map((d, i) => [d, prices[i]]), extra);
const lmEvents = [ev("lm", { datetime_iso: "2026-11-26T10:00:00Z" }), ev("lmsh", { datetime_iso: "2026-11-26T10:00:00Z" }), ev("lmhi", { datetime_iso: "2026-11-26T10:00:00Z" }), ev("lmcarry", { datetime_iso: "2026-11-26T10:00:00Z" }), ev("lmbounce", { datetime_iso: "2026-11-26T10:00:00Z" }), ev("lmsmall", { datetime_iso: "2026-11-26T10:00:00Z" }), ev("lmfar", { datetime_iso: "2026-12-05T20:00:00Z" }), ev("lmpast", { datetime_iso: "2026-11-23T20:00:00Z" }), ev("lmdip", { datetime_iso: "2026-11-26T10:00:00Z" }), ev("lmcxl", { datetime_iso: "2026-11-26T10:00:00Z", ticketmaster_status_code: "cancelled" })];
const lmRows = [...lm("lmsh", [100, 100, 80, 80], { provider: "stubhub-international" }), ...lm("lmhi", [1500, 1500, 1000, 1000]), ...lm("lmcarry", [100, 100, 80, 80], { observations: 0 }),...lm("lm", [100, 100, 80, 80]), ...lm("lmbounce", [100, 110, 80, 80]), ...lm("lmsmall", [100, 100, 95, 95]), ...lm("lmfar", [100, 100, 80, 80]), ...lm("lmpast", [100, 100, 80, 80]), ...lm("lmdip", [100, 100, 100, 80]), ...lm("lmcxl", [100, 100, 80, 80])];
const heldDrops = (prices) => deriveLastMinuteDrops(lm("lm", prices), lmEvents, catalog, ["amy"], lmNow).movers.length;
assert(heldDrops([80, 80, 68, 65]) === 0, "both readings must fall by at least 15 units, even when both meet 15%");
assert(heldDrops([80, 80, 65, 65]) === 1, "a held drop of exactly 15 units qualifies");
assert(heldDrops([80, 65, 65, 1000]) === 0, "a placeholder cannot count as a held price");
assert(heldDrops([80, 1000, 65, 65]) === 0, "an invalid intervening reading cannot hide a rebound");
const lmOut = deriveLastMinuteDrops(lmRows, lmEvents, catalog, ["amy"], lmNow);
assert(lmOut.movers.map((m) => m.eventId).join() === "lm", `last-minute lists only held 15%+ falls on shows 0-2 days out, got ${lmOut.movers.map((m) => m.eventId)}`);
assert(lmOut.movers[0].from === 100 && lmOut.movers[0].to === 80 && lmOut.movers[0].fromDate === "2026-11-21", "last-minute keeps both dated prices");
assert(deriveLastMinuteDrops(lmRows, lmEvents, catalog, ["amy"], lmNow).movers.length === 1, "last-minute skips StubHub International, 1,000+ placeholder prices and carried-forward readings");
assert(derivePriceMovers(lmRows, lmEvents, catalog, ["amy"], lmNow).movers.length === 0, "weekly view does not list shows under 3 days away");
const lmHtml = renderPriceMoversBody({ path: "/price-movers", breadcrumb: [], movers: { movers: [], total: 0 }, lastMinute: lmOut });
assert(lmHtml.includes("Last-minute price drops") && lmHtml.includes("$80") && lmHtml.includes("$100") && lmHtml.includes("/feeds/last-minute-drops.xml"), "page shows last-minute section with both prices and feed link");
assert(!/crash|cheapest|save |guarantee/i.test(lmHtml), "no crash, cheapest, savings or guarantee wording");

// Rows lead to the exact event page where one exists, else the artist page.
const linked = withEventPageLinks(lmOut, (id) => (id === "lm" ? "/events/amy-austin-abc-0123456789abcdef" : ""));
assert(linked.movers[0].path === "/events/amy-austin-abc-0123456789abcdef", "row links to the exact event page");
assert(withEventPageLinks(lmOut, () => "").movers[0].path === "/artists/amy#show-lm", "no event page: keeps the artist-page link");
assert(withEventPageLinks(lmOut, null).movers[0].path === "/artists/amy#show-lm", "no linker: unchanged");

// The production SQL runs against SQLite with bound parameters.
const sqlite = new DatabaseSync(":memory:");
sqlite.exec("CREATE TABLE provider_pricing_daily (event_id, artist_slug, provider, source, currency, observed_date, low_price_min, low_price_last, observations, last_observed_at); CREATE TABLE show_priority (event_id, rank);");
const ins = sqlite.prepare("INSERT INTO provider_pricing_daily VALUES (?,?,?,?,?,?,?,?,?,?)");
for (const r of rows) ins.run(r.event_id, r.artist_slug, r.provider, r.source, r.currency, r.observed_date, r.low_price_min, r.low_price_last, r.observations, r.last_observed_at);
sqlite.prepare("INSERT INTO show_priority VALUES ('drop', 1)").run();
const db = { prepare: (sql) => ({ bind: (...v) => ({ all: async () => ({ results: sqlite.prepare(sql).all(Object.fromEntries(v.map((x, i) => [`?${i + 1}`, x]))) }) }) }) };
const fetched = await fetchPriceMoverRows(db, now);
assert(fetched.length === 8 && fetched.every((r) => r.event_id === "drop"), "reader joins the priority list and keeps approved sites");
assert(derivePriceMovers(fetched, events, catalog, ["amy"], now).movers.length === 1, "database rows reach the page");
const slug = rows[0].artist_slug;
assert((await fetchPriceMoverRows(db, now, slug)).length === 8, "one artist's rows");
assert((await fetchPriceMoverRows(db, now, "someone-else")).length === 0, "another artist's rows are not read");
console.log("price-movers: ok");
