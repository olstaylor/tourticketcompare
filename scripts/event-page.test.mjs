#!/usr/bin/env node
//
// Tests for the noindex individual event page, /events/<slug>-<key>.
//
// Renders real routes through the middleware with a fake D1 (the pattern of
// price-notes.test.mjs and event-lifecycle.test.mjs) and checks: routing (200,
// 301 for an out-of-date slug or a past event, 404 for anything that does not
// resolve to exactly one genuine performance), noindex and self-canonical on
// every page, venue-local dates, lifecycle holds, the page's one MusicEvent
// node (never an offer), and — the parity guarantee —
// that the event page's buttons and prices are the parent show card's, never a
// second interpretation of them.
//
// Usage: node scripts/event-page.test.mjs

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ORIGIN = "https://tourticketcompare.com";

let passed = 0;
function assert(condition, message) {
  if (!condition) throw new Error(`event-page: ${message}`);
  passed += 1;
}

const NOW_ISO = "2026-08-09T12:00:00Z";
const NOW_MS = Date.parse(NOW_ISO);
Date.now = () => NOW_MS;

const read = (relativePath) => fs.readFile(path.join(root, relativePath), "utf8");
const load = (relativePath) => import(pathToFileURL(path.join(root, relativePath)));

const middlewareModule = await load("functions/_middleware.js");
const eventPages = await load("functions/_event-pages.js");
const { resolveEventLocalDate } = await load("functions/_event-local-date.js");
const { classifyPageType, CTA_LOCATIONS } = await load("functions/_funnel.js");

// ─── fixture ────────────────────────────────────────────────────────────────

const artistsMeta = JSON.parse(await read("public/data/artists.json"));
const catalog = JSON.parse(await read("public/data/catalog.json"));
const catalogSlugs = new Set((catalog?.artists || []).map((a) => String(a?.slug || "")));
const indexableArtist = artistsMeta.find(
  (artist) => artist?.indexing_status === "indexable_with_substantial_content" && catalogSlugs.has(String(artist.slug)) && artist.promotion_source !== "auto"
);
const shellArtist = artistsMeta.find((artist) => artist?.indexing_status === "review_required" && catalogSlugs.has(String(artist.slug)));
assert(Boolean(indexableArtist) && Boolean(shellArtist), "the fixture needs an indexable artist and a review_required shell");
const ARTIST = { slug: String(indexableArtist.slug), name: String(indexableArtist.name || indexableArtist.slug) };
const CITY_SLUG = "springfield-united-states";
const LANES = ["vivid-seats", "ticketnetwork", "stubhub-international"];

function fixtureEvent(id, iso, extra = {}, { lanes = LANES, seatgeek = true, ticketmaster = true } = {}) {
  const tm = ticketmaster ? `https://www.ticketmaster.com/event/${id.toUpperCase()}` : "";
  const numeric = String(Math.abs([...id].reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 7)) % 9000000 + 1000000);
  const sg = seatgeek ? `https://seatgeek.com/fixture-tickets/springfield-${numeric}/concert/${numeric}` : "";
  const urls = {
    "vivid-seats": ["vividseats_url", `https://www.vividseats.com/fixture-springfield--concerts-pop/production/${numeric}`],
    ticketnetwork: ["ticketnetwork_url", `https://www.ticketnetwork.com/en/p/${numeric}`],
    "stubhub-international": ["stubhub_international_url", `https://www.stubhub.ie/fixture-springfield-tickets/event/${numeric}`]
  };
  const event = {
    id,
    artist_slug: ARTIST.slug,
    artist_name: ARTIST.name,
    event_name: `${ARTIST.name}: Fixture Tour`,
    city: "Springfield",
    country: "United States",
    venue: "Fixture Arena",
    datetime_iso: iso,
    timezone: "America/Chicago",
    tour_name: "Fixture Tour",
    status: "on-sale",
    ticketmaster_event_id: id.toUpperCase(),
    ticketmaster_url: tm,
    seatgeek_url: sg,
    source_type: "ticketmaster",
    source_url: tm,
    last_verified_at: "2026-08-01",
    provider_links: {},
    verification_status: "human_verified",
    ...extra
  };
  if (tm) event.provider_links.ticketmaster = { event_id: id.toUpperCase(), url: tm, verified: true, last_verified_at: "2026-08-01", availability_status: "on_sale" };
  if (sg) event.provider_links.seatgeek = { event_id: Number(numeric), url: sg, verified: true, last_verified_at: "2026-08-01", availability_status: "listed" };
  for (const lane of lanes) {
    const [field, url] = urls[lane];
    event[field] = url;
    event.provider_links[lane] = { event_id: numeric, url, verified: true, last_verified_at: "2026-08-01", availability_status: "listed" };
  }
  return event;
}

// Springfield, CT: a 20:00 show is already the next day in UTC.
const PRICED = fixtureEvent("fixture-priced", "2026-09-11T01:00:00Z");
const STALE = fixtureEvent("fixture-stale", "2026-09-12T01:00:00Z");
const RESCHEDULED = fixtureEvent("fixture-rescheduled", "2026-09-13T01:00:00Z", { ticketmaster_status_code: "rescheduled" });
const CANCELLED = fixtureEvent("fixture-cancelled", "2026-09-14T01:00:00Z", { ticketmaster_status_code: "cancelled" });
const POSTPONED = fixtureEvent("fixture-postponed", "2026-09-15T01:00:00Z", { ticketmaster_status_code: "postponed" });
const UNRECOGNISED = fixtureEvent("fixture-unrecognised", "2026-09-16T01:00:00Z", { ticketmaster_status_code: "paused" });
const PENDING_BARE = fixtureEvent("fixture-pending-bare", "2026-09-17T01:00:00Z", { status: "announced", public_onsale_at: "2026-08-20T15:00:00Z" }, { lanes: [], seatgeek: false });
const NO_DESTINATION = fixtureEvent("fixture-no-destination", "2026-09-18T01:00:00Z", {}, { lanes: [], seatgeek: false, ticketmaster: false });
const UPSELL = fixtureEvent("fixture-upsell", "2026-09-19T01:00:00Z", { event_name: `${ARTIST.name} | Box seat in the Ticketmaster Suite` });
const PAST_HERE = fixtureEvent("fixture-past-here", "2026-07-01T01:00:00Z");
const PAST_ELSEWHERE = fixtureEvent("fixture-past-elsewhere", "2026-07-02T01:00:00Z", { city: "Shelbyville", venue: "Shelby Hall" });
const PAST_CANCELLED = fixtureEvent("fixture-past-cancelled", "2026-07-03T01:00:00Z", { ticketmaster_status_code: "cancelled" });
// Düsseldorf, 00:30 local on 30 Aug: still 29 Aug in UTC.
const DUSSELDORF = fixtureEvent("fixture-dusseldorf", "2026-08-29T22:30:00Z", { city: "Düsseldorf", country: "Germany", venue: "Merkur Spiel-Arena", timezone: "Europe/Berlin" });
const SHELL = fixtureEvent("fixture-shell", "2026-09-20T01:00:00Z", { artist_slug: String(shellArtist.slug), artist_name: String(shellArtist.name || shellArtist.slug) });
// Six days out at NOW: close enough to show day for the 7-day change. Kept out of
// EVENTS and rendered only by its own block, so no other assertion sees it.
const NEAR = fixtureEvent("fixture-near", "2026-08-15T01:00:00Z");
const EVENTS = [PRICED, STALE, RESCHEDULED, CANCELLED, POSTPONED, UNRECOGNISED, PENDING_BARE, NO_DESTINATION, UPSELL, PAST_HERE, PAST_ELSEWHERE, PAST_CANCELLED, DUSSELDORF, SHELL];
const HELD = [CANCELLED, POSTPONED, UNRECOGNISED];

const cacheRow = (event, provider, price, source, expires = "2026-08-10T09:00:00Z") => ({
  event_id: event.id, provider, low_price: price, currency: "USD", verified_at: "2026-08-09T09:00:00Z", expires_at: expires, source
});
const PRICE_ROWS = [
  cacheRow(PRICED, "vivid-seats", 182, "vividseats_impact_marketplace_api"),
  cacheRow(PRICED, "ticketnetwork", 190, "ticketnetwork_impact_marketplace_api"),
  cacheRow(RESCHEDULED, "vivid-seats", 205, "vividseats_impact_marketplace_api"),
  cacheRow(NEAR, "vivid-seats", 182, "vividseats_impact_marketplace_api"),
  cacheRow(NEAR, "ticketnetwork", 190, "ticketnetwork_impact_marketplace_api"),
  // Expired: must be invisible on both surfaces.
  // Past the 7-day "last seen" window too (owner-approved 2026-11-03), so it shows nowhere.
  { ...cacheRow(STALE, "vivid-seats", 99, "vividseats_impact_marketplace_api", "2026-07-26T09:00:00Z"), verified_at: "2026-07-25T09:00:00Z" },
  // Held dates have fresh rows; neither surface may show them.
  ...HELD.map((event) => cacheRow(event, "vivid-seats", 150, "vividseats_impact_marketplace_api"))
];
// History for PRICED/Vivid Seats: a lower in-window figure and an earlier,
// higher one, so the page has a 30-day low and a recorded move to state.
const WINDOW_MIN_ROWS = [{ event_id: PRICED.id, provider: "vivid-seats", currency: "USD", low_price: 150, observed_at: "2026-07-20T09:00:00Z" }];
const SERIES_ROWS = [
  { event_id: PRICED.id, provider: "vivid-seats", currency: "USD", low_price: 182, observed_at: "2026-08-09T09:00:00Z" },
  { event_id: PRICED.id, provider: "vivid-seats", currency: "USD", low_price: 200, observed_at: "2026-08-01T09:00:00Z" },
  // NEAR/Vivid Seats: 224 standing a week ago, after a one-reading USD 40 glitch
  // that must never surface, then 182 now.
  { event_id: NEAR.id, provider: "vivid-seats", currency: "USD", low_price: 220, observed_at: "2026-07-30T09:00:00Z" },
  { event_id: NEAR.id, provider: "vivid-seats", currency: "USD", low_price: 40, observed_at: "2026-07-31T09:00:00Z" },
  { event_id: NEAR.id, provider: "vivid-seats", currency: "USD", low_price: 224, observed_at: "2026-08-01T09:00:00Z" },
  { event_id: NEAR.id, provider: "vivid-seats", currency: "USD", low_price: 182, observed_at: "2026-08-09T09:00:00Z" }
];

// Richer-page pilot (functions/_event-price-range.js): a pilot date with daily
// rollup rows, and one without.
const PILOT = fixtureEvent("tm-doja-cat-2026-toronto-1k7zvncbgagve_c", "2026-11-20T01:00:00Z", { city: "Toronto", country: "Canada", venue: "Scotiabank Arena", timezone: "America/Toronto" });
const PILOT_NO_HISTORY = fixtureEvent("tm-doja-cat-2026-orlando-1aefzbsgklnlnmt", "2026-11-21T01:00:00Z", { city: "Orlando", country: "United States", venue: "Kia Center", timezone: "America/New_York" });
const NON_PILOT_AT_PILOT_VENUE = fixtureEvent("fixture-not-pilot", "2026-11-22T01:00:00Z", { city: "Toronto", country: "Canada", venue: "Scotiabank Arena", timezone: "America/Toronto" });
PRICE_ROWS.push(
  cacheRow(PILOT, "vivid-seats", 182, "vividseats_impact_marketplace_api"),
  cacheRow(PILOT, "ticketnetwork", 190, "ticketnetwork_impact_marketplace_api"),
  cacheRow(PILOT_NO_HISTORY, "vivid-seats", 182, "vividseats_impact_marketplace_api"),
  cacheRow(NON_PILOT_AT_PILOT_VENUE, "vivid-seats", 182, "vividseats_impact_marketplace_api")
);
const DAILY_RANGE_ROWS = [
  { event_id: PILOT.id, provider: "vivid-seats", currency: "USD", low: 150, high: 210, days: 40, first_day: "2026-07-01", last_day: "2026-08-09" },
  { event_id: PILOT.id, provider: "ticketnetwork", currency: "USD", low: 190, high: 260, days: 3, first_day: "2026-08-07", last_day: "2026-08-09" }
];

// Across-sites chart: StubHub's before-fee price is the smallest number, but it
// is not the lowest the page may name. One US date, one where StubHub wins with
// fees allowed for, and one outside the US and Canada.
const CHART_US = fixtureEvent("fixture-chart-us", "2026-11-23T01:00:00Z");
const CHART_STUBHUB = fixtureEvent("fixture-chart-stubhub", "2026-11-24T01:00:00Z");
const CHART_DE = fixtureEvent("fixture-chart-de", "2026-11-25T01:00:00Z", { city: "Berlin", country: "Germany", venue: "Uber Arena", timezone: "Europe/Berlin" });
// Vivid Seats is the plain cheapest here. The Berlin ones must still name the
// seller the card names, or the only other priced seller when the card names none.
const VIVID_LOW_US = fixtureEvent("fixture-vivid-low-us", "2026-11-26T01:00:00Z");
const VIVID_LOW_DE = fixtureEvent("fixture-vivid-low-de", "2026-11-27T01:00:00Z", { city: "Berlin", country: "Germany", venue: "Uber Arena", timezone: "Europe/Berlin" });
const VIVID_PAIR_DE = fixtureEvent("fixture-vivid-pair-de", "2026-11-28T01:00:00Z", { city: "Berlin", country: "Germany", venue: "Uber Arena", timezone: "Europe/Berlin" });
const VIVID_ONLY_DE = fixtureEvent("fixture-vivid-only-de", "2026-11-29T01:00:00Z", { city: "Berlin", country: "Germany", venue: "Uber Arena", timezone: "Europe/Berlin" });
const VIVID_STUBHUB_DE = fixtureEvent("fixture-vivid-stubhub-de", "2026-12-01T01:00:00Z", { city: "Berlin", country: "Germany", venue: "Uber Arena", timezone: "Europe/Berlin" });
PRICE_ROWS.push(cacheRow(VIVID_STUBHUB_DE, "vivid-seats", 30, "vividseats_impact_marketplace_api"), cacheRow(VIVID_STUBHUB_DE, "stubhub-international", 100, "stubhub_international_impact_marketplace_api"));
for (const [event, sellers] of [[VIVID_LOW_US, 3], [VIVID_LOW_DE, 3], [VIVID_PAIR_DE, 2], [VIVID_ONLY_DE, 1]]) {
  for (const [provider, price, source] of [["vivid-seats", 90, "vividseats_impact_marketplace_api"], ["ticketnetwork", 150, "ticketnetwork_impact_marketplace_api"], ["stubhub-international", 110, "stubhub_international_impact_marketplace_api"]].slice(0, sellers)) {
    PRICE_ROWS.push(cacheRow(event, provider, price, source));
  }
}
for (const [event, stubhub] of [[CHART_US, 96.87], [CHART_STUBHUB, 60], [CHART_DE, 96.87]]) {
  for (const [provider, price, source] of [["vivid-seats", 118, "vividseats_impact_marketplace_api"], ["ticketnetwork", 102.35, "ticketnetwork_impact_marketplace_api"], ["stubhub-international", stubhub, "stubhub_international_impact_marketplace_api"]]) {
    PRICE_ROWS.push(cacheRow(event, provider, price, source));
    DAILY_RANGE_ROWS.push({ event_id: event.id, provider, currency: "USD", low: price, high: price, days: 40, first_day: "2026-06-01", last_day: "2026-07-16" });
  }
}

const queriedIds = [];
function fakeDb() {
  return {
    prepare(sql) {
      return {
        bind(...bindings) {
          // The recorded-low read names its dates and price lanes in one JSON list.
          const wanted = new Set(bindings.flatMap((b) => (String(b).startsWith("[") ? JSON.parse(b).flat() : [b])).map(String));
          return {
            async all() {
              if (/provider_pricing_cache/.test(sql)) {
                queriedIds.push(...bindings.map(String).filter((b) => b.startsWith("fixture-")));
                return { results: PRICE_ROWS.filter((row) => wanted.has(String(row.event_id))) };
              }
              if (/provider_pricing_daily/.test(sql) && /SELECT provider, currency, observed_date/.test(sql)) {
                // The chart's per-day points: one row per recorded day, with a gap in the middle.
                const out = [];
                for (const row of DAILY_RANGE_ROWS.filter((r) => wanted.has(r.event_id))) {
                  for (let i = 0; i < Number(row.days); i += 1) {
                    const day = new Date(Date.parse("2026-06-01T00:00:00Z") + (i < 20 ? i : i + 6) * 86400000).toISOString().slice(0, 10);
                    out.push({ provider: row.provider, currency: row.currency, observed_date: day, low_price_last: row.low + ((row.high - row.low) * (i % 5)) / 4 });
                  }
                }
                return { results: out };
              }
              if (/provider_pricing_daily/.test(sql)) return { results: DAILY_RANGE_ROWS.filter((row) => wanted.has(row.event_id)) };
              if (/ROW_NUMBER/.test(sql)) return { results: SERIES_ROWS.filter((row) => wanted.has(row.event_id)) };
              if (/MIN\(low_price\)/.test(sql)) return { results: WINDOW_MIN_ROWS.filter((row) => wanted.has(row.event_id)) };
              return { results: [] };
            },
            async first() { return null; },
            async run() { return { success: true }; }
          };
        }
      };
    }
  };
}

const ASSET_FILES = ["index.html", "data/catalog.json", "data/artists.json", "data/guides-content.json", "data/blog-content.json"];
const baseAssets = new Map();
for (const file of ASSET_FILES) baseAssets.set(`/${file}`, await read(`public/${file}`));
baseAssets.set("/", baseAssets.get("/index.html"));

function env(events, tmChecks) {
  const assets = new Map(baseAssets);
  if (tmChecks) assets.set("/data/event-tm-checks.json", JSON.stringify(tmChecks));
  assets.set("/data/events.json", JSON.stringify(events));
  return {
    MOCK_MODE: "false",
    ALLOW_MOCK_PRICES: "false",
    TICKETMASTER_DISCOVERY_ENABLED: "false",
    SCHEMA_OFFERS_ENABLED: "true",
    IMPACT_SEATGEEK_ACCOUNT_SID: "fixture-sid",
    IMPACT_SEATGEEK_AUTH_TOKEN: "fixture-token",
    IMPACT_SEATGEEK_CAMPAIGN_ID: "1234",
    IMPACT_ACCOUNT_SID: "fixture-sid",
    IMPACT_AUTH_TOKEN: "fixture-token",
    IMPACT_VIVIDSEATS_CAMPAIGN_ID: "5678",
    VIVIDSEATS_PRICE_DISPLAY_ENABLED: "true",
    TICKETNETWORK_PUBLIC_ENABLED: "true",
    TICKETNETWORK_PRICE_DISPLAY_ENABLED: "true",
    TICKETLIQUIDATOR_PUBLIC_ENABLED: "true",
    TICKETLIQUIDATOR_PRICE_DISPLAY_ENABLED: "false",
    STUBHUB_INTERNATIONAL_PUBLIC_ENABLED: "true",
    STUBHUB_INTERNATIONAL_PRICE_DISPLAY_ENABLED: "true",
    DEMAND_DB: fakeDb(),
    ASSETS: {
      async fetch(request) {
        const body = assets.get(new URL(request.url).pathname);
        return body == null ? new Response("not found", { status: 404 }) : new Response(body, { status: 200 });
      }
    }
  };
}

async function render(pathname, events = EVENTS, tmChecks) {
  const response = await middlewareModule.onRequest({
    request: new Request(`${ORIGIN}${pathname}`),
    env: env(events, tmChecks),
    next: () => new Response("static-asset", { status: 200 })
  });
  const location = response.headers.get("location") || "";
  const html = await response.text();
  // style-src 'self' drops inline styles in the browser, so a chart that uses one draws nothing.
  assert(!/<[a-z][^>]*\sstyle="/i.test(html), `${pathname} carries no inline style`);
  return { status: response.status, location: location.replace(ORIGIN, ""), html };
}

const pathOf = (event) => eventPages.eventPath(event);
const meta = (html, pattern) => html.match(pattern)?.[1] || "";
const robots = (html) => meta(html, /<meta name="robots" content="([^"]+)"/);
const canonical = (html) => meta(html, /<link rel="canonical" href="([^"]+)"/);
const title = (html) => meta(html, /<title>([^<]*)<\/title>/);
const description = (html) => meta(html, /<meta name="description" content="([^"]*)"/);
const h1 = (html) => meta(html, /<h1[^>]*>([\s\S]*?)<\/h1>/).replace(/<[^>]+>/g, "").replace(/&amp;/g, "&");
const text = (html) => String(html).replace(/<[^>]+>/g, " ").replace(/&#39;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
// One seller button as link, price and nothing else: the line under the name
// is worded differently on the show page and the cards.
const sellerFacts = (cardHtml) => buttons(cardHtml).map((b) => `${b.split(" :: ")[0]} ${/(?:From \S+\s+[\d.,]+|See tickets|Check prices)$/.exec(b)?.[0]}`);
const mainOf = (html) => html.slice(html.indexOf("<main"), html.indexOf("</main>"));
const graphOf = (html) => JSON.parse(meta(html, /<script type="application\/ld\+json">([\s\S]*?)<\/script>/) || "{}")["@graph"] || [];
const musicEventOf = (html) => graphOf(html).filter((node) => node?.["@type"] === "MusicEvent");
function card(html, eventId) {
  // The card is the <article> carrying the id (the price-alert form also carries it).
  const m = new RegExp(`<article[^>]*data-event-id="${eventId}"`).exec(html);
  const at = m ? m.index + m[0].length - 1 : -1;
  if (at < 0) return "";
  return html.slice(html.lastIndexOf("<article", at), html.indexOf("</article>", at));
}
// The outbound buttons of one card: href and visible text, in order.
const buttons = (cardHtml) => [...cardHtml.matchAll(/<a\b[^>]*href="(\/api\/out\?[^"]+)"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => `${m[1]} :: ${text(m[2])}`);
const outLinks = (html, id) => (html.match(new RegExp(`/api/out\\?showId=${id}&`, "g")) || []).length;

// ─── a live, priced date ────────────────────────────────────────────────────

// A page listing several shows states one "last checked" day that is true of
// all of them: the oldest, or nothing when a show has never been checked.
{
  const ids = EVENTS.map((event) => event.id);
  const line = async (path, events, checks) => text(mainOf((await render(path, events, checks)).html)).match(/(?:Event dates|Dates) last checked ([A-Z][a-z]+ \d+, \d{4})/)?.[1] || "";
  for (const path of [`/artists/${ARTIST.slug}/tickets/${CITY_SLUG}`, `/artists/${ARTIST.slug}/ticket-prices`]) {
    assert(/2099/.test(await line(path, EVENTS, { dates: { "2099-01-02": ids } })), `${path}: every show checked shows that day`);
    const mixed = await line(path, EVENTS, { dates: { "2099-01-02": ids.filter((id) => id !== PRICED.id), "2098-01-02": [PRICED.id] } });
    assert(/2098/.test(mixed), `${path}: the oldest show's day is stated (got ${mixed})`);
    const unchecked = EVENTS.map((event) => (event.id === PRICED.id ? { ...event, last_verified_at: "" } : event));
    assert((await line(path, unchecked, { dates: { "2099-01-02": ids.filter((id) => id !== PRICED.id) } })) === "", `${path}: no line when a show has no check at all`);
  }
}

// The check line: the nightly Ticketmaster date-and-venue check is shown, and
// named, only when it is at least as new as the row's own verification date.
{
  const own = mainOf((await render(pathOf(PRICED))).html);
  assert(/Details last checked/.test(own) && !/with Ticketmaster\)/.test(own), "with no recorded check the row's own date and label stand");
  const newer = mainOf((await render(pathOf(PRICED), EVENTS, { dates: { "2099-01-02": [PRICED.id] } })).html);
  assert(/Last checked<\/dt><dd>[^<]*2099 \(date and venue, with Ticketmaster\)</.test(newer) && !/Details last checked/.test(newer), "a newer nightly check is shown under its own label");
  const older = mainOf((await render(pathOf(PRICED), EVENTS, { dates: { "2001-01-02": [PRICED.id] } })).html);
  assert(older === own, "an older nightly check never replaces a newer verification date");
}

const ARTIST_CITY = `/artists/${ARTIST.slug}/tickets/${CITY_SLUG}`;
{
  queriedIds.length = 0;
  const page = await render(pathOf(PRICED));
  assert(page.status === 200, `the canonical live event URL serves 200 (got ${page.status})`);
  assert(robots(page.html) === "noindex,follow", "an event page is noindex,follow");
  assert(canonical(page.html) === `${ORIGIN}${pathOf(PRICED)}`, "an event page's canonical is its own current path");
  assert(queriedIds[0] === PRICED.id && [PRICED, STALE, RESCHEDULED].every((e) => queriedIds.includes(e.id)) && !queriedIds.some((id) => HELD.some((e) => e.id === id)), `the page prices this date and the artist's other live nights in the city, never a held one (got ${[...new Set(queriedIds)].join(", ")})`);

  const localDate = resolveEventLocalDate(PRICED).iso;
  assert(localDate === "2026-09-10" && PRICED.datetime_iso.startsWith("2026-09-11"), "the fixture's venue-local date differs from its UTC date");
  assert(pathOf(PRICED).includes("-2026-09-10-"), "the path carries the venue-local date");
  assert(h1(page.html) === `${ARTIST.name} at Fixture Arena, Springfield — Thu, Sep 10, 2026`, `the H1 names artist, venue, city and venue-local date (got ${h1(page.html)})`);
  assert(!/Sep 11/.test(h1(page.html) + title(page.html)), "the UTC date never appears in the H1 or title");
  assert(/Sep 10, 2026/.test(title(page.html)) && / Tickets/.test(title(page.html)), `the title is factual (got ${title(page.html)})`);
  assert(!/(?:\$|USD\s+)/.test(title(page.html)), "the title stays stable as prices change");
  assert(/Starting from US\$182\.00 listed at Vivid Seats/.test(description(page.html)), `the event snippet names the cheaper of the two priced sites (got ${description(page.html)})`);
  assert(/Sep 10, 2026/.test(description(page.html)) && /checked .* UTC\. Check fees\./.test(description(page.html)), "the event snippet dates and qualifies its price");
  assert(!/Starting from|Cheapest listed/.test(JSON.stringify(graphOf(page.html))), "the price snippet is excluded from JSON-LD");
  assert(/Event details/.test(page.html) && /Fixture Arena/.test(text(mainOf(page.html))) && /Springfield, United States/.test(text(mainOf(page.html))), "the page states venue, city and country");
  assert(/8:00 PM local time/.test(text(mainOf(page.html))), "the page states the local start time");
  assert(/About prices, seller order/.test(page.html), "the money disclosure sits with the buttons");
  // Answer-first lead: who, where, when and the linked sites, directly under the title, said once.
  const lead = text(meta(page.html, /<\/h1>(<ul class="event-meta"[^>]*>[\s\S]*?<\/ul>)/));
  assert(/8:00 PM local time/.test(lead), `the lead states local time (got ${lead})`);
  assert(!/plays Fixture Arena/.test(lead), "the lead does not repeat the title's venue and date");
  // Buyer-journey trim (2026-12-21): no five-tile glance block repeating the title and price, the way back to the
  // other dates is the pill row under the title, and details/price notes are folded into the closed group.
  assert(!/class="glance/.test(page.html), "no glance tile block repeats the title, date and price");
  assert(mainOf(page.html).indexOf(`href="/artists/${ARTIST.slug}"`) < mainOf(page.html).indexOf("eventAnswerTitle"), "the way back to the artist's other dates sits in the breadcrumb, above the price answer");
  assert(/<details[^>]*>[\s\S]*?<summary[^>]*>[^<]*Event details[^<]*<\/summary>[\s\S]*eventFactsTitle/.test(mainOf(page.html)), "event details sit inside the folded group");
  // Revenue-per-visitor test 1 (2026-10-23): the cheapest listed price as a
  // button right under the lead, above the card, with its own cta_location.
  const answer = meta(page.html, /(<section[^>]*aria-labelledby="eventAnswerTitle"[\s\S]*?<\/section>)/);
  assert(answer && mainOf(page.html).indexOf("eventAnswerTitle") < mainOf(page.html).indexOf(`id="eventTicketsTitle"`), "a priced date opens with its cheapest-price answer, above the card");
  assert(/Lowest comparable price/.test(answer) && /USD\s+182/.test(text(answer)) && /Vivid Seats/.test(text(answer)), `the answer's button is the card's cheapest lane (got ${text(answer).slice(0, 200)})`);
  const sentence = meta(page.html, /(<p class="lead event-price-sentence"[\s\S]*?<\/p>)/);
  assert(sentence && /lowest listed starting price we have is USD\s+182/.test(text(sentence)) && /Vivid Seats/.test(text(sentence)) && /checked .* UTC/.test(text(sentence)) && !/cheapest|save/i.test(text(sentence)), `a priced date states one dated, attributed price in plain words (got ${text(sentence || "").slice(0, 200)})`);
  assert(mainOf(page.html).indexOf("event-price-sentence") > mainOf(page.html).indexOf("eventAnswerTitle"), "the plain price sentence sits under the seller buttons, not above them");
  const answerOut = [...answer.matchAll(/href="(\/api\/out\?[^"]+)"/g)].map((m) => m[1]);
  assert(answerOut.length === 1 && answerOut[0].includes("ctaLocation=event_answer"), "the answer has one ticket button, reported as event_answer");
  assert(CTA_LOCATIONS.includes("event_answer"), "event_answer is in the allowlist, or /api/out discards it");
  assert(page.html.includes(`id="show-${PRICED.id}"`) && /Compare sellers/.test(page.html), "every seller for the date is listed on the same page, under its #show- anchor");
  assert(page.html.split("About prices, seller order").length === 2, "still one money disclosure");
  const pageGraph = graphOf(page.html);
  const webPage = pageGraph.find((node) => node["@type"] === "WebPage");
  assert(webPage && /#event$/.test(webPage.about?.["@id"] || ""), "the event page carries a WebPage node about its MusicEvent");
  assert(/ live at Fixture Arena in Springfield on /.test(pageGraph.find((node) => node["@type"] === "MusicEvent")?.description || ""), "the MusicEvent has a factual description");

  // Parity: the event card is the parent card, button for button.
  const parent = await render(ARTIST_CITY);
  assert(parent.status === 200, "the parent artist-city page renders");
  const eventButtons = buttons(card(page.html, PRICED.id));
  const parentButtons = buttons(card(parent.html, PRICED.id));
  assert(eventButtons.length >= 4, `the event page has the date's ticket buttons (got ${eventButtons.length})`);
  // Same sellers, links, order and prices. The show page's list words the line
  // under each seller's name differently (it states the fee basis).
  const facts = (list) => list.map((b) => `${b.split(" :: ")[0]} ${/(?:From \S+\s+[\d.,]+|See tickets|Check prices)$/.exec(b)?.[0]}`);
  assert(JSON.stringify(facts(eventButtons)) === JSON.stringify(facts(parentButtons)), `event and parent cards carry identical buttons, hrefs and prices\n  event:  ${eventButtons.join("\n          ")}\n  parent: ${parentButtons.join("\n          ")}`);
  assert(eventButtons.some((b) => /USD\s+182/.test(b)) && eventButtons.some((b) => /USD\s+190/.test(b)), "the approved snapshots print on both");
  const artistPage = await render(`/artists/${ARTIST.slug}`);
  // The artist page alone adds generic "Check prices" buttons (event_card_check)
  // for a resale site with no matched link on the date; the matched buttons are
  // the same, so compare those.
  const matchedArtistButtons = buttons(card(artistPage.html, PRICED.id)).filter((b) => !b.includes("ctaLocation=event_card_check"));
  assert(JSON.stringify(facts(matchedArtistButtons)) === JSON.stringify(facts(eventButtons)), "the artist page's night matches too");

  // Recorded prices: the same figures the artist-city price answer states.
  const prices = text(meta(page.html, /(<section[^>]*aria-labelledby="eventPricesTitle"[\s\S]*?<\/section>)/));
  assert(/From USD\s+182 on Vivid Seats, checked Aug 9, 2026, 9:00 AM UTC/.test(prices), `the cheapest listed price matches the button, counts the sites and states its capture time (got ${prices.slice(0, 200)})`);
  assert(!/\bnow:/.test(prices), "a cached price is never labelled as current");
  assert(/30-day low USD\s+150 · Vivid Seats/.test(prices), "the recorded 30-day low is stated");
  assert(/<ul class="event-meta" data-event-meta>[\s\S]*?<li>30-day low USD\s+150 · Vivid Seats/.test(page.html), "the one-line header under the title carries the same dated 30-day low");
  assert(text(parent.html).includes("30-day low USD 150 · Vivid Seats"), "the parent price answer states the same low");
  assert(/Latest price change: Vivid Seats down USD\s+18: was USD\s+200 on/.test(prices), "the latest recorded move is stated");

  // public/shell.js reads this to credit the page view to the artist (Codex, #1195).
  assert(page.html.includes(`data-page-artist="${ARTIST.slug}"`), "the event page names its artist for analytics");

  // Links back to existing pages only.
  assert(page.html.includes(`href="${ARTIST_CITY}"`) && page.html.includes(`href="/artists/${ARTIST.slug}"`), "the page links back to the artist-city and artist pages");
  // Event pages stay a leaf: the per-show context names other dates without
  // linking their pages (scripts/audit-internal-links.mjs owns that rule).
  assert(!/href="\/events\//.test(mainOf(page.html)), "the page links to no other event page");

  // Per-show context: schedule position, neighbouring dates, other dates in the
  // city. Held (cancelled, postponed, unconfirmed) dates are never listed.
  const tour = text(meta(page.html, /(<section[^>]*aria-labelledby="eventTourTitle"[\s\S]*?<\/section>)/));
  assert(/This is date 2 of 6 upcoming dates on the \u201cFixture Tour\u201d listed here/.test(tour), `the schedule position is stated (got ${tour.slice(0, 240)})`);
  assert(/in 2 cities across 2 countries, between Aug 30, 2026 and Sep 17, 2026/.test(tour), "the schedule's span is stated");
  assert(/Merkur Spiel-Arena, Düsseldorf \(date before\)/.test(tour) && /\(date after\)/.test(tour), "the dates either side are listed");
  // Up to a dozen of the artist's nights in the city sit beside the sellers,
  // priced on the comparison's own basis; a longer list falls back to text.
  const sameCityHtml = meta(page.html, /(<section[^>]*aria-labelledby="eventNightsTitle"[\s\S]*?<\/section>)/);
  const sameCity = text(sameCityHtml);
  assert(/nights in Springfield/.test(sameCity) && /<div aria-current="page">[^]*?This show/.test(sameCityHtml) && sameCityHtml.includes(`href="/artists/${ARTIST.slug}#show-${STALE.id}"`), `the artist's other Springfield dates are listed (got ${sameCity.slice(0, 240)})`);
  for (const heldEvent of HELD) {
    const heldDate = resolveEventLocalDate(heldEvent).iso;
    assert(!mainOf(page.html).includes(eventPages.eventPath(heldEvent)), `a held date (${heldDate}) is never linked from the context`);
  }
  assert(!/Sep 14|Sep 15/.test(sameCity + tour), "cancelled and postponed dates are not listed as other dates");

  // Structured data: the site graph, the breadcrumb, and one MusicEvent for
  // this performance, identified by this page, with an Offer for each price
  // badge the page's own ticket buttons show (SCHEMA_OFFERS_ENABLED is on).
  // scripts/validate-route-schema.mjs checks every property against the page.
  const graph = graphOf(page.html);
  const nodes = graph.filter((node) => node?.["@type"] === "MusicEvent");
  assert(nodes.length === 1, `one MusicEvent on an event page (got ${nodes.length})`);
  const [node] = nodes;
  assert(node["@id"] === `${ORIGIN}${pathOf(PRICED)}#event` && node.url === `${ORIGIN}${pathOf(PRICED)}`, "the node is identified by the canonical event URL");
  assert(node.startDate === "2026-09-10T20:00:00-05:00", `startDate is the venue-local time the page states (got ${node.startDate})`);
  assert(node.eventStatus === "https://schema.org/EventScheduled", "a scheduled date is EventScheduled");
  assert(node.performer?.["@id"] === `${ORIGIN}/artists/${ARTIST.slug}#artist`, "the performer is the artist page's own entity");
  assert(node.name === `${ARTIST.name} at Fixture Arena` && node.location?.name === "Fixture Arena" && node.location?.address?.addressLocality === "Springfield", "name and location are the visible venue and city");
  const offers = Array.isArray(node.offers) ? node.offers : [];
  assert(offers.length >= 1, "a priced event page carries an Offer");
  assert(offers.every((offer) => offer["@type"] === "Offer" && mainOf(page.html).includes(String(Math.round(offer.price))) && offer.url.startsWith(`${ORIGIN}/api/out?`) && offer.priceValidUntil), "each Offer is a visible price with its tracked link and expiry");
  assert(!/availability/i.test(JSON.stringify(node)), "no availability claim in the event page's structured data");
  assert(graph.some((entry) => entry?.["@type"] === "BreadcrumbList"), "the visible breadcrumb is mirrored");

  // Stale snapshot: invisible on both surfaces.
  const stale = await render(pathOf(STALE));
  assert(!/(?:\$|USD\s+)99/.test(stale.html) && !/(?:\$|USD\s+)99/.test(card(parent.html, STALE.id)), "an expired snapshot past the last-seen window shows on neither surface");
  assert(JSON.stringify(sellerFacts(card(stale.html, STALE.id))) === JSON.stringify(sellerFacts(card(parent.html, STALE.id))), "the stale date's buttons match the parent's");
}

// ─── the 7-day change close to show day ─────────────────────────────────────

{
  const WEEK_LINE = "Lowest listed price on Vivid Seats down 19% over the last 7 days: USD 224 a week ago, USD 182 at the latest check.";
  const withNear = [...EVENTS, NEAR];
  const page = await render(pathOf(NEAR), withNear);
  const prices = text(meta(page.html, /(<section[^>]*aria-labelledby="eventPricesTitle"[\s\S]*?<\/section>)/));
  assert(prices.includes(`This week: ${WEEK_LINE}`), `a date six days out states its 7-day change (got ${prices.slice(0, 400)})`);
  assert(!/TicketNetwork (up|down) \d+%/.test(prices), "a lane with no history a week old says nothing");
  assert(!/(?:\$|USD\s+)40\b/.test(page.html), "the one-reading glitch never reaches the page");
  const parent = await render(ARTIST_CITY, withNear);
  assert(text(parent.html).includes(WEEK_LINE), "the parent price answer states the same change");
  const far = await render(pathOf(PRICED), withNear);
  assert(!/This week:/.test(far.html) && !/over the last 7 days/.test(far.html), "a date a month out states no weekly change");
}

// ─── out-of-date readable slugs and reschedules ─────────────────────────────

{
  const moved = { ...PRICED, venue: "Fixture Stadium" };
  const events = EVENTS.map((event) => (event.id === PRICED.id ? moved : event));
  const redirect = await render(pathOf(PRICED), events);
  assert(redirect.status === 301 && redirect.location === pathOf(moved), `a venue change 301s the old path to the current one (got ${redirect.status} ${redirect.location})`);
  const current = await render(pathOf(moved), events);
  assert(current.status === 200 && canonical(current.html) === `${ORIGIN}${pathOf(moved)}`, "the current path serves with itself as canonical");

  const rescheduledPage = await render(pathOf(RESCHEDULED));
  assert(rescheduledPage.status === 200 && outLinks(rescheduledPage.html, RESCHEDULED.id) > 0, "a rescheduled date keeps its page and buttons");
  assert(/Rescheduled, per Ticketmaster/.test(text(rescheduledPage.html)) && /Date changed: this is the new date/.test(text(rescheduledPage.html)), "a rescheduled date says so");
  const [rescheduledNode] = musicEventOf(rescheduledPage.html);
  assert(rescheduledNode?.eventStatus === "https://schema.org/EventRescheduled" && !("previousStartDate" in rescheduledNode), "a rescheduled date is EventRescheduled, with no invented previousStartDate");
  const newDate = { ...RESCHEDULED, datetime_iso: "2026-10-02T01:00:00Z" };
  const redated = EVENTS.map((event) => (event.id === RESCHEDULED.id ? newDate : event));
  const redirected = await render(pathOf(RESCHEDULED), redated);
  assert(redirected.status === 301 && redirected.location === pathOf(newDate) && pathOf(newDate).includes("-2026-10-01-"), "a moved date 301s to the path carrying the new local date");
  assert(!/application\/ld\+json/.test(redirected.html), "the old path answers with no structured data");
  const [movedNode] = musicEventOf((await render(pathOf(newDate), redated)).html);
  assert(movedNode?.url === `${ORIGIN}${pathOf(newDate)}` && movedNode.startDate.startsWith("2026-10-01"), "the current path's node carries the new date and URL");
  assert(eventPages.eventKey(newDate.id) === eventPages.eventKey(RESCHEDULED.id), "the key survives the move");
}

// ─── held dates ─────────────────────────────────────────────────────────────

for (const event of HELD) {
  const page = await render(pathOf(event));
  assert(page.status === 200, `${event.id}: a held future date keeps its page (got ${page.status})`);
  assert(robots(page.html) === "noindex,follow", `${event.id}: noindex,follow`);
  assert(outLinks(page.html, event.id) === 0 && !/\/api\/out/.test(mainOf(page.html)), `${event.id}: no ticket button`);
  assert(!/(?:\$|USD\s+)\d/.test(mainOf(page.html)) && !/price-history|eventPricesTitle|About prices, seller order/.test(page.html), `${event.id}: no price, price history or buying disclosure`);
  assert(/Ticket status/.test(page.html) && !/ Tickets/.test(title(page.html)), `${event.id}: no ticket-buying framing in the heading or title (got ${title(page.html)})`);
  assert(!/ plays /.test(mainOf(page.html)) && !/before you travel/.test(mainOf(page.html)), `${event.id}: the buying notes never say the held show goes ahead`);
  // Structured data agrees with the hold: a factual cancelled or postponed
  // node, never an unrecognised status, and never an offer, price or
  // availability, although a fresh approved row exists and the flag is on.
  const expected = { [CANCELLED.id]: "https://schema.org/EventCancelled", [POSTPONED.id]: "https://schema.org/EventPostponed" }[event.id];
  const nodes = musicEventOf(page.html);
  assert(expected ? nodes.length === 1 && nodes[0].eventStatus === expected : nodes.length === 0, `${event.id}: ${expected ? `one ${expected} node` : "no MusicEvent"} (got ${nodes.map((node) => node.eventStatus).join(", ") || "none"})`);
  assert(!graphOf(page.html).some((node) => node?.["@type"] === "Offer") && !nodes.some((node) => "offers" in node || /price|availability/i.test(JSON.stringify(node))), `${event.id}: no Offer, price or availability in structured data`);
}
{
  const cancelled = await render(pathOf(CANCELLED));
  assert(/\(Cancelled\)/.test(title(cancelled.html)) && /as cancelled/.test(description(cancelled.html)), "a cancelled page's title and description say cancelled");
  assert(/Cancelled, per Ticketmaster/.test(text(cancelled.html)) && /Ticketmaster lists this date as cancelled/.test(text(cancelled.html)), "a cancelled page states the status");
  const postponed = await render(pathOf(POSTPONED));
  assert(/\(Postponed\)/.test(title(postponed.html)) && /Postponed, per Ticketmaster/.test(text(postponed.html)), "a postponed page states postponed");
  const unknown = await render(pathOf(UNRECOGNISED));
  assert(/Being checked/.test(text(unknown.html)) && /status is being checked/.test(description(unknown.html)), "an unrecognised status fails closed with neutral wording");
}

// ─── not a concert page, or nowhere to lead ─────────────────────────────────

{
  const upsell = await render(pathOf(UPSELL));
  assert(upsell.status === 404 && /noindex/.test(robots(upsell.html)), "a non-performance listing gets no page");
  const shell = await render(pathOf(SHELL));
  assert(shell.status === 404, "an event of an artist under review gets no page");
  const nowhere = await render(pathOf(NO_DESTINATION));
  assert(nowhere.status === 301 && nowhere.location === ARTIST_CITY, `a date with no ticket destination 301s to its artist-city page (got ${nowhere.status} ${nowhere.location})`);
  const pending = await render(pathOf(PENDING_BARE));
  assert(pending.status === 200 && /Public on-sale/.test(text(pending.html)) && outLinks(pending.html, PENDING_BARE.id) === 0, "a pre-on-sale date with no resale link states its on-sale time");
  assert(musicEventOf(pending.html).length === 0, "a pre-on-sale date gets no MusicEvent, as on every parent board");
  assert(!/application\/ld\+json/.test(upsell.html) || musicEventOf(upsell.html).length === 0, "a non-performance listing has no event structured data");
}

// ─── past events ────────────────────────────────────────────────────────────

{
  const here = await render(pathOf(PAST_HERE));
  assert(here.status === 301 && here.location === ARTIST_CITY, `a past date 301s to the artist-city page while it renders (got ${here.location})`);
  const elsewhere = await render(pathOf(PAST_ELSEWHERE));
  assert(elsewhere.status === 301 && elsewhere.location === `/artists/${ARTIST.slug}`, `a past date with no live city page 301s to the artist page (got ${elsewhere.location})`);
  const pastCancelled = await render(pathOf(PAST_CANCELLED));
  assert(pastCancelled.status === 301 && pastCancelled.location === ARTIST_CITY, "a past cancelled date expires like any other");
  const stalePast = await render(pathOf({ ...PAST_HERE, venue: "Renamed Hall" }));
  assert(stalePast.status === 301 && stalePast.location === ARTIST_CITY, "an old slug of a past date takes one hop, straight to the parent");
}

// ─── non-US timezone, non-ASCII names ───────────────────────────────────────

{
  const p = pathOf(DUSSELDORF);
  assert(p.includes("-merkur-spiel-arena-dusseldorf-2026-08-30-"), `the path folds the accent and carries the local date (got ${p})`);
  const page = await render(p);
  assert(page.status === 200 && /Sun, Aug 30, 2026/.test(h1(page.html)) && !/Aug 29/.test(h1(page.html)), `the H1 carries the local date, not UTC (got ${h1(page.html)})`);
  assert(/Düsseldorf, Germany/.test(text(mainOf(page.html))) && /12:30 AM local time/.test(text(mainOf(page.html))), "the page keeps the real city name and local time");
  const [node] = musicEventOf(page.html);
  assert(node?.startDate === "2026-08-30T00:30:00+02:00" && node.location?.address?.addressLocality === "Düsseldorf" && node.location?.address?.addressCountry === "DE", `the node carries the local date, time and real city name (got ${node?.startDate})`);
}

// ─── resolution failures ────────────────────────────────────────────────────

{
  const key = eventPages.eventKey(PRICED.id);
  const cases = [
    [`/events/${ARTIST.slug}-fixture-arena-springfield-2026-09-10-0123456789abcdef`, "an unknown key"],
    [`/events/another-artist-fixture-arena-springfield-2026-09-10-${key}`, "another artist's readable part"],
    [`/events/${key}`, "a bare key"],
    [`/events/${ARTIST.slug}-${key.slice(2)}`, "a short key"],
    ["/events/", "the bare prefix"],
    ["/events", "the prefix without a slash"]
  ];
  for (const [candidate, label] of cases) {
    const page = await render(candidate);
    assert(page.status === 404 || (page.status === 301 && candidate.endsWith("/")), `${label} does not resolve (got ${page.status} for ${candidate})`);
  }
  const duplicated = [...EVENTS, { ...PRICED, venue: "Somewhere Else" }];
  const collided = await render(pathOf(PRICED), duplicated);
  assert(collided.status === 404, "a key held by two records fails closed");
}

// ─── parent boards link each date to its page ───────────────────────────────
//
// "Show details" on the artist, artist-city, city and venue cards: only to a
// page the router serves (200), always the event's current canonical path, and
// always beside — never instead of — the date's ticket buttons.

const CITY_PATH = `/cities/${CITY_SLUG}`;
const VENUE_PATH = "/venues/fixture-arena-springfield";
const PARENTS = [`/artists/${ARTIST.slug}`, ARTIST_CITY, CITY_PATH, VENUE_PATH];
const detailsLinks = (html) => [...mainOf(html).matchAll(/<a class="text-link show-details-link(?: night-open)?" href="([^"]+)"/g)].map((m) => m[1]);
const detailsLinkOf = (cardHtml) => cardHtml.match(/<a class="text-link show-details-link(?: night-open)?" href="([^"]+)"/)?.[1] || "";
{
  const pages = new Map();
  for (const parent of PARENTS) {
    const page = await render(parent);
    assert(page.status === 200, `${parent} renders (got ${page.status})`);
    pages.set(parent, page);
  }
  const served = [PRICED, STALE, RESCHEDULED, ...HELD, PENDING_BARE];
  for (const [parent, page] of pages) {
    for (const event of served) {
      const eventCard = card(page.html, event.id);
      assert(Boolean(eventCard), `${parent}: ${event.id} has a card`);
      assert(detailsLinkOf(eventCard) === pathOf(event), `${parent}: ${event.id} links its canonical event page (got "${detailsLinkOf(eventCard)}")`);
      assert(/>(?:Compare ticket options|Open this show)<span class="sr-only">/.test(eventCard), `${parent}: the link says what it opens`);
      // The fragment anchor stays the card's id, whatever else links to it.
      assert(eventCard.includes(`id="show-${event.id}"`), `${parent}: ${event.id} keeps its #show- anchor`);
    }
    for (const event of [UPSELL, NO_DESTINATION]) {
      const eventCard = card(page.html, event.id);
      if (eventCard) assert(!detailsLinkOf(eventCard), `${parent}: ${event.id} (no page of its own) gets no event link`);
    }
    // Only real, served paths: every link is one of the served events' own
    // (the artist board also carries the Düsseldorf date).
    const expected = parent === `/artists/${ARTIST.slug}` ? [...served, DUSSELDORF] : served;
    const links = detailsLinks(page.html);
    assert(links.length === expected.length, `${parent}: one event link per served date (got ${links.length})`);
    assert(links.every((link) => expected.some((event) => pathOf(event) === link)), `${parent}: every event link is a served event's canonical path`);
  }

  // The link sits after the buttons and price notes, is plain navigation
  // (no /api/out, no CTA tracking), and leaves the buttons as they were: the
  // card's buttons still equal the event page's, which the parity check above
  // pins to the pre-link card.
  const artistCity = pages.get(ARTIST_CITY);
  const pricedCard = card(artistCity.html, PRICED.id);
  const linkAt = pricedCard.indexOf("show-details-link");
  assert(linkAt > pricedCard.lastIndexOf("/api/out?") && linkAt > pricedCard.indexOf("provider-cta-notes"), "Show details follows the ticket buttons and price notes");
  assert(!/show-details-link[^>]*data-cta-/.test(pricedCard) && !/show-details-link" href="\/api\//.test(pricedCard), "Show details is not a CTA");
  assert(buttons(pricedCard).length >= 4 && buttons(pricedCard).some((b) => /USD\s+182/.test(b)), "the priced card keeps every ticket button and its price inline");
  assert(text(artistCity.html).includes("30-day low USD 150 · Vivid Seats"), "the artist-city price answer still compares the dates inline");
  const eventPage = await render(pathOf(PRICED));
  assert(JSON.stringify(sellerFacts(pricedCard)) === JSON.stringify(sellerFacts(card(eventPage.html, PRICED.id))), "parent and event cards still carry identical buttons");
  for (const parent of PARENTS) {
    const page = pages.get(parent);
    for (const event of [PRICED, STALE, RESCHEDULED]) {
      assert(outLinks(page.html, event.id) >= 4, `${parent}: ${event.id} keeps its ticket buttons beside Show details`);
    }
  }

  // Held dates link to the page that states their status; still no buttons.
  for (const event of HELD) {
    const heldCard = card(artistCity.html, event.id);
    assert(detailsLinkOf(heldCard) === pathOf(event) && outLinks(heldCard, event.id) === 0 && !/(?:\$|USD\s+)\d/.test(heldCard), `${event.id}: linked, with no ticket button or price`);
  }

  // The artist page's nights keep their #show- anchors, which other pages and
  // structured data link to. The show's own page is the link to share.
  assert(pages.get(`/artists/${ARTIST.slug}`).html.includes(`<article class="night" id="show-${PRICED.id}"`) || pages.get(`/artists/${ARTIST.slug}`).html.includes(`<article class="night night-best" id="show-${PRICED.id}"`), "a night keeps its card's #show- anchor");

  // City cards: one "details" link. The artist-page link keeps its fragment
  // and is named for what it adds.
  const cityCard = card(pages.get(CITY_PATH).html, PRICED.id);
  assert((text(cityCard).match(/Compare ticket options/gi) || []).length === 1, "a city card carries a single details link");
  // A single-date city has no indexable artist-city page, so its card keeps the
  // artist-page link, deep-linked to the date, now named "All <artist> dates".
  const { citySlug } = await load("functions/_cities.js");
  const single = await render(`/cities/${citySlug(DUSSELDORF.city, DUSSELDORF.country)}`);
  const singleCard = card(single.html, DUSSELDORF.id);
  assert(single.status === 200 && detailsLinkOf(singleCard) === pathOf(DUSSELDORF), "a single-date city card links its event page");
  assert(singleCard.includes(`href="/artists/${ARTIST.slug}#show-${DUSSELDORF.id}">All ${ARTIST.name} dates</a>`), "and keeps its artist-page deep link, renamed");
  assert((text(singleCard).match(/Compare ticket options/gi) || []).length === 1, "with a single details link");

  // Every link any parent emits renders 200 and is noindex,follow.
  for (const link of new Set([...pages.values()].flatMap((page) => detailsLinks(page.html)))) {
    const target = await render(link);
    assert(target.status === 200 && robots(target.html) === "noindex,follow", `${link} serves 200 noindex,follow (got ${target.status})`);
  }

  // Parent structured data does not point at event pages: their MusicEvent
  // nodes keep their #show-<id> urls until the event-indexing rollout decides.
  for (const [parent, page] of pages) {
    const jsonLd = [...page.html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]).join("");
    assert(!jsonLd.includes("/events/"), `${parent}: no structured data references an event page`);
  }
}
{
  // A shell artist's dates have no page, so their cards link nowhere.
  const shellPage = await render(`/artists/${shellArtist.slug}`);
  const shellCard = card(shellPage.html, SHELL.id);
  assert(!shellCard || !detailsLinkOf(shellCard), "a review_required artist's card has no event link");

  // The linker is the router's decision: no link for a past date (301), a date
  // with nowhere to lead (301), a non-performance listing or a shell (404).
  const link = eventPages.eventPageLinker(EVENTS, artistsMeta);
  for (const event of [PAST_HERE, PAST_CANCELLED, NO_DESTINATION, UPSELL, SHELL]) {
    assert(link(event.id) === "", `${event.id}: no event link`);
  }
  assert(link(PRICED.id) === pathOf(PRICED) && link(CANCELLED.id) === pathOf(CANCELLED), "a live or held date links its canonical path");
  assert(link("no-such-id") === "", "an unknown id links nowhere");
  assert(eventPages.eventPageLinkPath(EVENTS, [], PRICED) === "", "without the artist's record, no link (the router would 404)");

  // After a venue rename the board emits the current path, never the old one.
  const moved = { ...PRICED, venue: "Fixture Stadium" };
  const events = EVENTS.map((event) => (event.id === PRICED.id ? moved : event));
  const movedBoard = await render(ARTIST_CITY, events);
  const movedLink = detailsLinkOf(card(movedBoard.html, PRICED.id));
  assert(movedLink === pathOf(moved) && movedLink !== pathOf(PRICED), `a renamed venue's card links the current slug (got ${movedLink})`);
  const followed = await render(movedLink, events);
  assert(followed.status === 200, "and that path serves 200");
}
{
  // Indexing is unchanged: no event URL in the sitemap or llms.txt.
  const { onRequestGet: sitemapGet } = await load("functions/sitemap.xml.js");
  const { onRequestGet: llmsGet } = await load("functions/llms.txt.js");
  const sitemap = await (await sitemapGet({ request: new Request(`${ORIGIN}/sitemap.xml`), env: env(EVENTS) })).text();
  const llms = await (await llmsGet({ request: new Request(`${ORIGIN}/llms.txt`), env: env(EVENTS) })).text();
  assert(sitemap.includes("<urlset") && !sitemap.includes("/events/"), "the sitemap lists no event page");
  assert(llms.length > 0 && !llms.includes("/events/"), "llms.txt lists no event page");
  assert(llms.includes("## Start here") && llms.indexOf("## Start here") < llms.indexOf("## Buying guides"), "llms.txt opens with a Start here list ahead of the full guide index");
  assert(!/## Start here[\s\S]*?\/guides\/missing/.test(llms), "Start here only lists live guides");
}

// ─── per-show context (deriveEventContext) ──────────────────────────────────

{
  const { deriveEventContext } = await load("functions/_event-context.js");
  const other = artistsMeta.find(
    (artist) => artist?.indexing_status === "indexable_with_substantial_content" && String(artist.slug) !== ARTIST.slug
  );
  const neighbour = (id, iso, extra = {}) =>
    fixtureEvent(id, iso, { artist_slug: String(other.slug), artist_name: String(other.name || other.slug), tour_name: "", ...extra });
  const NEAR_VENUE = neighbour("fixture-neighbour-near", "2026-09-20T01:00:00Z");
  const NEAR_VENUE_LATER = neighbour("fixture-neighbour-later", "2026-09-21T01:00:00Z");
  const FAR_VENUE = neighbour("fixture-neighbour-far", "2026-12-20T01:00:00Z", { artist_slug: "x-far", artist_name: "Far" });
  const OTHER_VENUE = neighbour("fixture-neighbour-elsewhere", "2026-09-20T01:00:00Z", { venue: "Elsewhere Hall" });
  const HELD_NEIGHBOUR = neighbour("fixture-neighbour-held", "2026-09-12T01:00:00Z", { ticketmaster_status_code: "cancelled" });
  const SHELL_NEIGHBOUR = { ...SHELL, id: "fixture-shell-neighbour" };
  const WITH_SALES = {
    ...PRICED,
    public_onsale_at: "2026-08-20T15:00:00Z",
    presales: [
      { name: "Artist Presale", start: "2026-08-18T15:00:00Z", end: "2026-08-19T03:00:00Z" },
      { name: "Ended Presale", start: "2026-07-01T15:00:00Z", end: "2026-07-02T03:00:00Z" }
    ]
  };
  const list = [...EVENTS.filter((event) => event.id !== PRICED.id), WITH_SALES, NEAR_VENUE, NEAR_VENUE_LATER, FAR_VENUE, OTHER_VENUE, HELD_NEIGHBOUR, SHELL_NEIGHBOUR];
  const context = deriveEventContext(list, WITH_SALES, { now: NOW_MS, artists: artistsMeta, nonPerformanceMarkers: eventPages.nonPerformanceMarkers });

  assert(context.venueNeighbours.length === 1 && context.venueNeighbours[0].id === NEAR_VENUE.id, `one neighbour per artist, the closest date, at this venue only (got ${context.venueNeighbours.map((e) => e.id).join(", ")})`);
  assert(!context.venueNeighbours.some((e) => e.id === SHELL_NEIGHBOUR.id), "an artist under review is never a venue neighbour");
  assert(context.presales.length === 1 && context.presales[0].name === "Artist Presale", "an ended presale window is dropped");
  assert(context.publicOnsale?.pending === true, "a future public on-sale is pending");
  assert(context.schedule.tourName === "Fixture Tour" && context.schedule.position === 2 && context.schedule.total === 6, "the schedule counts this tour's upcoming, unheld dates");

  const heldContext = deriveEventContext(list, CANCELLED, { now: NOW_MS, artists: artistsMeta, nonPerformanceMarkers: eventPages.nonPerformanceMarkers });
  assert(heldContext.presales.length === 0 && heldContext.publicOnsale === null, "a held date states no sale windows");

  const untoured = deriveEventContext(list, { ...WITH_SALES, tour_name: "" }, { now: NOW_MS, artists: artistsMeta, nonPerformanceMarkers: eventPages.nonPerformanceMarkers });
  assert(untoured.schedule.tourName === "", "a date with no tour name is never given one");
}

// ─── the across-sites chart agrees with the page's lowest price ─────────────

{
  const list = [...EVENTS, CHART_US, CHART_STUBHUB, CHART_DE];
  const lowestOf = (body) => body.match(/lowest listed starting price we have is (.+?), checked/)?.[1];
  const chartOf = (html) => html.match(/<strong>Lowest across sites<\/strong>[^]*?<\/figure>/)?.[0] || "";
  const nowOf = (chart) => text(chart.match(/<div><dt>(?:Now|Last check)<\/dt>[^]*?<\/div>/)?.[0] || "");

  const us = await render(pathOf(CHART_US), list);
  const usBody = text(mainOf(us.html));
  const usChart = chartOf(us.html);
  assert(lowestOf(usBody) === "USD 102.35 on TicketNetwork", `the page names TicketNetwork (got ${lowestOf(usBody)})`);
  assert(/USD 102\.35/.test(nowOf(usChart)) && /TicketNetwork/.test(nowOf(usChart)), `the chart's Now is the same price and site (got ${nowOf(usChart)})`);
  assert(!usChart.includes("96.87"), "the before-fee price is not charted as the lowest");
  assert(!/123\.0|76\.2/.test(usBody), "the fee allowance is never shown as a price");
  assert(usBody.includes("StubHub's price is before fees"), "the chart says StubHub's price is before fees");
  assert(usBody.includes("StubHub International (before fees): USD 96.87"), "StubHub's own history is labelled before fees");
  assert(usBody.includes("From USD 96.87 on StubHub International (before fees)"), "so is its line in the price list");

  const stubhub = await render(pathOf(CHART_STUBHUB), list);
  assert(lowestOf(text(mainOf(stubhub.html))) === "USD 60 on StubHub International (before fees)", "a StubHub win is named, before fees");
  const stubhubNow = nowOf(chartOf(stubhub.html));
  assert(/USD 60/.test(stubhubNow) && /StubHub International \(before fees\)/.test(stubhubNow), `and the chart says the same (got ${stubhubNow})`);

  const de = await render(pathOf(CHART_DE), list);
  assert(de.status === 200 && chartOf(de.html) === "", "outside the US and Canada, Vivid Seats prices are not merged into one line");
  assert(text(mainOf(de.html)).includes("Vivid Seats: USD 118 to USD 118"), "each site's own history still shows there");
}

// ─── the top of the page and the card name the same lowest seller ───────────

{
  const list = [...EVENTS, VIVID_LOW_US, VIVID_LOW_DE, VIVID_PAIR_DE, VIVID_ONLY_DE, VIVID_STUBHUB_DE];
  const read = async (event) => {
    const page = await render(pathOf(event), list);
    const main = mainOf(page.html);
    const answer = main.match(/<section[^>]*aria-labelledby="eventAnswerTitle"[^]*?<\/section>/)?.[0] || "";
    return {
      body: text(main),
      top: text(main).match(/lowest listed starting price we have is (.+?), checked/)?.[1],
      button: answer.match(/provider=([a-z-]+)/)?.[1],
      answer: text(answer),
      card: text(main.match(/<a[^>]*class="[^"]*provider-cta-win[^"]*"[^]*?<\/a>/)?.[0] || "").replace(/^(.+?) (?:Resale|Marketplace).*? From (.+)$/, "$2 on $1")
    };
  };
  const LEFT_OUT = "Vivid Seats is not included";

  const us = await read(VIVID_LOW_US);
  assert(us.top === "USD 90 on Vivid Seats" && us.button === "vivid-seats" && us.card.includes("USD 90 on Vivid Seats"), `in the US Vivid Seats is still named lowest (got ${us.top}, ${us.card})`);
  assert(!us.body.includes(LEFT_OUT), "and nothing is said to be left out");
  assert(us.body.includes("StubHub prices are before fees") && !us.answer.includes("StubHub"), "a StubHub fee note about another seller sits under the list, not in the price card");

  const de = await read(VIVID_LOW_DE);
  assert(de.card.includes("USD 110 on StubHub International"), `outside the US and Canada the card leaves Vivid Seats out (got ${de.card})`);
  assert(de.top === "USD 110 on StubHub International (before fees)", `and so does the top of the page (got ${de.top})`);
  assert(de.button === "stubhub-international" && de.answer.includes("USD 110") && !de.answer.includes("USD 90"), `and its button (got ${de.button})`);
  assert(de.body.includes(LEFT_OUT) && de.body.includes("From USD 90 on Vivid Seats"), "the page says so, and still lists the Vivid Seats price");

  const pair = await read(VIVID_PAIR_DE);
  assert(pair.card === "" && pair.top === "USD 150 on TicketNetwork" && pair.button === "ticketnetwork", `with one other priced seller, that seller is named (got ${pair.top}, ${pair.button})`);
  assert(pair.body.includes(LEFT_OUT), "and the page says Vivid Seats is left out");

  const lone = await read(VIVID_STUBHUB_DE);
  assert(lone.top === "USD 100 on StubHub International (before fees)" && lone.answer.includes("StubHub's price is before fees"), `StubHub is the one comparable seller (got ${lone.top})`);
  assert(!lone.body.includes("still the lowest") && lone.answer.includes("The one price we can compare"), "and with nothing to compare it to, it is not called lowest");
  assert(!de.body.includes("still the lowest") && de.body.includes("the lowest of the prices we can compare, which leaves out Vivid Seats"), "with a cheaper Vivid Seats price in the list, the claim says what it covers");

  const only = await read(VIVID_ONLY_DE);
  assert(only.top === "USD 90 on Vivid Seats" && only.button === "vivid-seats" && !only.body.includes(LEFT_OUT), "a date only Vivid Seats prices still shows that price");
}

// ─── the venue's own seller is named as the official one ────────────────────

{
  const OFFICIAL = fixtureEvent("fixture-official-seatgeek", "2026-11-30T01:00:00Z", { official_seller: "seatgeek" }, { ticketmaster: false });
  const list = [...EVENTS, OFFICIAL];
  for (const target of [pathOf(OFFICIAL), `/artists/${ARTIST.slug}`]) {
    const cardHtml = card((await render(target, list)).html, OFFICIAL.id);
    assert(/SeatGeek Official seller, may include resale/.test(text(cardHtml)), `SeatGeek is named the official seller on ${target}`);
    assert(!/(?:StubHub International|TicketNetwork|Vivid Seats) Official seller/.test(text(cardHtml)), "and no other site is");
  }
  assert(!/Official seller/.test(text(card((await render(pathOf(PRICED), list)).html, PRICED.id))), "a date without that record names none");
}

// ─── richer-page pilot ──────────────────────────────────────────────────────

{
  const list = [...EVENTS, PILOT, PILOT_NO_HISTORY, NON_PILOT_AT_PILOT_VENUE];
  const page = await render(pathOf(PILOT), list);
  assert(page.status === 200, "a pilot date renders");
  const body = text(mainOf(page.html));
  assert(body.includes("Price history"), "a pilot date states how its listed prices have ranged");
  assert(body.includes("Vivid Seats: USD 150 to USD 210 · 40 days"), "each site's range names the site, the currency and the days it covers");
  assert(!/TicketNetwork: USD 190 to/.test(body), "a site with fewer than 7 tracked days has no range");
  assert(body.includes("not final totals"), "the range is qualified as listed prices, not totals");
  const pilotMain = mainOf(page.html);
  const charts = pilotMain.match(/<svg class="price-history-spark price-chart"/g) || [];
  assert(charts.length === 3, `one site with enough tracked days gets three views of its chart, the last 7 days, the last 30 days and all days (got ${charts.length})`);
  assert(/<polyline[^>]*points="/.test(pilotMain) && (pilotMain.match(/<polyline/g) || []).length >= 2, "a multi-day gap breaks the line into separate segments instead of joining it");
  assert(!/<svg[^>]*price-chart[^>]*>[^]*?<text/.test(pilotMain.replace(/<\/svg>[^]*/, "")), "the chart carries no text of its own");
  assert(/Vivid Seats · USD · /.test(text(pilotMain)) && /at last check/.test(text(pilotMain)), "the chart is captioned with site, currency, dates and the first and last figures");
  assert(text(pilotMain).includes("Gaps are days without a check"), "the chart says a gap is a missing check, not a price change");
  assert(!/\b(cheapest|save|guarantee)/i.test(text(pilotMain.match(/<section[^>]*eventPriceRangeTitle[^]*?<\/section>/)?.[0] || "")), "the chart section uses no cheapest/save/guarantee wording");
  assert(body.includes("Getting in at Scotiabank Arena"), "a pilot date at a sourced venue shows the venue's door rules");
  assert(body.includes("Bag check costs $25"), "the venue facts carry the venue's own figures");
  assert(page.html.includes('href="https://www.scotiabankarena.com/plan-your-visit/bag-policy"'), "the venue facts link their source");
  assert(!/\bfrom \$/.test(body), "the new copy never uses the 'from $' wording");
  assert(!/\b(best time|cheaper later|will drop|should buy)\b/i.test(body), "the range makes no timing claim");
  assert(!/href="\/events\//.test(mainOf(page.html).replace(/<link[^>]*>/g, "")), "the pilot sections add no event-to-event links");

  const noHistory = await render(pathOf(PILOT_NO_HISTORY), list);
  assert(!text(mainOf(noHistory.html)).includes("Listed price range"), "a pilot date with no daily rows states no range");
  assert(text(mainOf(noHistory.html)).includes("Getting in at Kia Center"), "its venue facts still render");

  const notPilot = await render(pathOf(NON_PILOT_AT_PILOT_VENUE), list);
  const notPilotBody = text(mainOf(notPilot.html));
  assert(!notPilotBody.includes("Listed price range"), "a date with no daily rows states no range");
  assert(notPilotBody.includes("Getting in at Scotiabank Arena"), "every live date at a sourced venue shows the venue's door rules, not only the original pilot");

  const ordinary = await render(pathOf(PRICED));
  assert(!text(mainOf(ordinary.html)).includes("Listed price range"), "an ordinary event page is unchanged");
}

{
  const { VENUE_FACTS } = await load("functions/_venue-facts.js");
  for (const [slug, record] of Object.entries(VENUE_FACTS)) {
    assert(/^https:\/\//.test(record.sourceUrl) && /^\d{4}-\d{2}-\d{2}$/.test(record.checked) && record.facts.length > 0, `venue facts ${slug} carry a source, a check date and facts`);
  }
}

// ─── analytics page type ────────────────────────────────────────────────────

assert(classifyPageType(pathOf(PRICED)) === "event", "analytics classifies an event page as its own page type");
assert(classifyPageType("/events") === "other", "the bare prefix is not an event page");

// The cookie banner is hidden, not removed, once answered: the phone price bar
// must come back then.
assert((await fs.readFile(path.join(root, "public/tour-page.css"), "utf8")).includes("body:has(.cookie-consent:not([hidden])) .show-bar"), "only a visible cookie banner hides the phone price bar");

console.log(`event-page: ${passed} checks passed`);
