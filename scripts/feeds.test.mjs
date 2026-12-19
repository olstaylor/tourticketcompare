// Tests for the Atom feeds (functions/_feeds.js, functions/feeds/[[path]].js).
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
function assert(condition, message) {
  if (!condition) throw new Error(`feeds: ${message}`);
}
const load = (p) => import(pathToFileURL(path.join(root, p)));
const { priceDropEntries, onSaleEntries, renderAtom, artistFeedPath } = await load("functions/_feeds.js");

const now = Date.parse("2026-11-24T12:00:00Z");
const days = ["2026-11-17", "2026-11-18", "2026-11-19", "2026-11-20", "2026-11-21", "2026-11-22", "2026-11-23", "2026-11-24"];
const rows = days.map((d, i) => ({
  event_id: "drop", artist_slug: "amy", provider: "vivid-seats", source: "s", currency: "USD", observed_date: d,
  low_price_min: i < 5 ? 200 : 120, low_price_last: i < 5 ? 200 : 120, last_observed_at: `${d}T09:00:00Z`, priority_rank: 1
}));
const ev = (id, extra = {}) => ({ id, artist_slug: "amy", artist_name: "Amy & Co", city: "Austin", venue: "Moody Center", country: "United States", datetime_iso: "2026-12-20T20:00:00Z", timezone: "America/Chicago", ...extra });
const catalog = { artists: [{ slug: "amy", name: "Amy & Co" }] };

const drops = priceDropEntries(rows, [ev("drop")], catalog, ["amy"], now);
assert(drops.length === 1, "one qualifying drop");
assert(drops[0].summary.includes("$200") && drops[0].summary.includes("$120") && drops[0].summary.includes("Vivid Seats"), "both dated prices and site");
assert(drops[0].path === "/artists/amy#show-drop", "links to the site's own artist page");
assert(!/cheapest|save |guarantee is|forecast:/i.test(drops[0].summary), "no cheapest or savings wording");

const onsale = onSaleEntries([
  ev("a", { public_onsale_at: "2026-11-25T15:00:00Z" }),
  ev("b", { public_onsale_at: "2026-11-25T15:00:00Z", city: "Dallas" }),
  ev("past", { public_onsale_at: "2026-11-22T15:00:00Z" }),
  ev("cxl", { public_onsale_at: "2026-11-26T15:00:00Z", ticketmaster_status_code: "cancelled" }),
  ev("tba", { public_onsale_at: "9999-12-31T00:00:00Z" })
], now);
assert(onsale.length === 2, `one entry per artist per day (got ${onsale.length})`);
const multi = onsale.find((e) => e.title.includes("2 dates"));
assert(multi && multi.path === "/artists/amy" && multi.slug === "amy", "grouped entry links to the artist page");

const xml = renderAtom({ origin: "https://tourticketcompare.com", selfPath: "/feeds/on-sale.xml", title: "T", subtitle: "S", entries: [...onsale, ...drops], now });
assert(xml.includes("<feed") && xml.includes("Amy &amp; Co") && !xml.includes("Amy & Co"), "XML escaped");
assert(!/href="https?:\/\/(?!tourticketcompare\.com)/.test(xml.replace('xmlns="http://www.w3.org/2005/Atom"', "")), "no outbound seller links");
assert(!xml.includes("/api/out"), "feed never carries redirect links");
assert(/<updated>2026-11-24T09:00:00.000Z<\/updated>/.test(xml.split("<entry>")[0]) || xml.includes("<updated>"), "feed has updated");
assert(artistFeedPath("on-sale", "amy") === "/feeds/artists/amy/on-sale.xml", "artist feed path");

const { renderPriceMoversBody, renderOnsaleCalendarBody } = await load("functions/[[path]].js");
assert(renderPriceMoversBody({ path: "/price-movers", movers: { movers: [], total: 0 } }).includes('href="/feeds/price-drops.xml"'), "/price-movers shows a visible feed link");
assert(renderOnsaleCalendarBody({ path: "/on-sale", calendar: {} }).includes('href="/feeds/on-sale.xml"'), "/on-sale shows a visible feed link");

// Handler: routing, 404 for unknown artist, 503 without data.
const { onRequestGet } = await load("functions/feeds/[[path]].js");
const assets = {
  fetch: async (req) => {
    const p = new URL(req.url).pathname;
    if (p === "/data/events/_shards/manifest.json") return new Response("{}", { status: 404 });
    if (p === "/data/events.json") return Response.json([ev("a", { public_onsale_at: new Date(Date.now() + 86400000).toISOString(), datetime_iso: new Date(Date.now() + 40 * 86400000).toISOString() })]);
    if (p === "/data/catalog.json") return Response.json(catalog);
    if (p === "/data/artists.json") return Response.json([{ slug: "amy", indexing_status: "indexable" }]);
    return new Response("", { status: 404 });
  }
};
const get = (p) => onRequestGet({ request: new Request(`https://tourticketcompare.com${p}`), env: { ASSETS: assets } });
const site = await get("/feeds/on-sale.xml");
assert(site.status === 200 && site.headers.get("Content-Type").includes("application/atom+xml"), "site-wide on-sale feed serves Atom");
assert((await site.text()).includes("Amy &amp; Co"), "on-sale feed has the artist");
assert((await (await get("/feeds/artists/amy/on-sale.xml")).text()).includes("<entry>"), "per-artist feed has entry");
assert((await get("/feeds/artists/nobody/on-sale.xml")).status === 404, "unknown artist is 404");
assert((await get("/feeds/other.xml")).status === 404, "unknown feed is 404");
assert((await get("/feeds/price-drops.xml")).status === 200, "price-drops feed is valid with no D1 (empty)");
assert((await get("/feeds/last-minute-drops.xml")).status === 200, "last-minute feed is valid with no D1 (empty)");
assert((await get("/feeds/artists/amy/last-minute-drops.xml")).status === 404, "no per-artist last-minute feed");

console.log("feeds tests passed");
