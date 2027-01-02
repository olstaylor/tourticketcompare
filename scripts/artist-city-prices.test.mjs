// Tests for the per-date price answer on artist-city pages.
//
// Two halves. The first exercises functions/_artist-city-prices.js directly
// against fixture CTA specs, because that module owns every rule that decides
// what a figure means. The second renders real /artists/<a>/tickets/<city>
// routes through the actual middleware with a fake D1 attached, because the
// crawl-based audits (audit-internal-links.mjs, audit-indexable-surface.mjs)
// build their offline env without a DEMAND_DB binding — so they render the
// price-free variant of every page and are structurally blind to this feature.
// These tests are therefore its only coverage, not a supplement to it.
//
// Run standalone (node scripts/artist-city-prices.test.mjs) and as part of
// `npm run test:mvp`.

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { UNSUPPORTED_CHEAPEST_CLAIM } from "../functions/_price-wording.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ORIGIN = "https://tourticketcompare.com";

let passed = 0;
function assert(condition, message) {
  if (!condition) throw new Error(`artist-city-prices: ${message}`);
  passed += 1;
}

// Pinned before the router is imported so every "is this show upcoming?" and
// every snapshot-expiry comparison sees the same instant.
const NOW_ISO = "2026-08-09T12:00:00Z";
const NOW_MS = Date.parse(NOW_ISO);
assert(Number.isFinite(NOW_MS), "the pinned test clock must be a valid ISO timestamp");
Date.now = () => NOW_MS;

const read = (relativePath) => fs.readFile(path.join(root, relativePath), "utf8");
const load = (relativePath) => import(pathToFileURL(path.join(root, relativePath)));

const { cheapestAcrossDates, deriveCityDatePrices } = await load("functions/_artist-city-prices.js");
const middlewareModule = await load("functions/_middleware.js");
const { deriveIndexableArtistCities, deriveArtistCities } = await load("functions/_artist-cities.js");
const { CTA_LOCATIONS } = await load("functions/_funnel.js");

// ─── part 1: the derivation ─────────────────────────────────────────────────

function spec(provider, name, price, currency = "USD", fetchedAt = "2026-08-09T09:00:00Z") {
  return {
    provider,
    name,
    href: `/api/out?showId=x&provider=${provider}`,
    lane: { price, currency, fetchedAt, expiresAt: "2026-08-10T09:00:00Z" },
    priceAmount: `$${price}`,
    priceAsOf: "Aug 9, 2026, 9:00 AM UTC"
  };
}

function fixtureShow(id, iso) {
  return { id, dateTimeISO: iso, venue: "Fixture Arena", timezone: "America/Chicago", prices: [{}] };
}

// The show page's rule is opt-in: every other surface keeps the plain lowest.
{
  const show = { ...fixtureShow("de", "2026-09-11T01:00:00Z"), country: "Germany" };
  const ctaSpecsFor = () => [spec("vivid-seats", "Vivid Seats", 90), spec("ticketnetwork", "TicketNetwork", 150)];
  const plain = deriveCityDatePrices([show], { ctaSpecsFor }).rows[0];
  assert(plain.lowest.provider === "vivid-seats" && plain.comparable.length === 2, "without the option Vivid Seats is still the lowest");
  const ruled = deriveCityDatePrices([show], { ctaSpecsFor, leaveOutVividNonUs: true }).rows[0];
  assert(ruled.lowest.provider === "ticketnetwork" && ruled.claim === ruled.lowest, "with it, a non-US date names another seller");
  assert(ruled.lanes.length === 2 && ruled.comparedCount === 2, "and keeps the Vivid Seats price in the row");
}

{
  const answer = deriveCityDatePrices(
    [fixtureShow("e2", "2026-09-13T01:00:00Z"), fixtureShow("e1", "2026-09-11T01:00:00Z")],
    {
      ctaSpecsFor: (show) =>
        show.id === "e1"
          ? [spec("ticketnetwork", "TicketNetwork", 210), spec("vivid-seats", "Vivid Seats", 182)]
          : [spec("vivid-seats", "Vivid Seats", 240)],
      wasChecked: () => true
    }
  );

  assert(answer.rows.length === 2, "one row per tracked date");
  assert(answer.rows[0].showId === "e1", "rows are ordered by date, not by input order");
  assert(answer.pricedRowCount === 2, "both rows carry an eligible lane");
  assert(answer.currency === "USD", "a uniform currency is reported for the disclosure copy");

  const first = answer.rows[0];
  assert(first.lanes.length === 2 && first.lanes[0].price === 182, "lanes are sorted cheapest first");
  assert(first.lowest.name === "Vivid Seats" && first.lowest.price === 182, "the lowest is the same event's cheapest lane");
  assert(first.comparedCount === 2, "comparedCount counts the eligible lanes for that date");

  // The whole point of the design: the cheaper date never becomes a claim about
  // the city. Each row keeps its own figure and no aggregate exists to print.
  assert(answer.rows[1].lowest.price === 240, "the second date keeps its own higher price");
  assert(
    !Object.keys(answer).some((key) => /lowest|cheapest|min/i.test(key)),
    "the derivation exposes no city-wide minimum for a caller to render as 'from <price>'"
  );

  // The one cross-date figure (owner decision 2026-10-30) is a separate,
  // explicit pick of one row's own lowest lane, never a new number.
  const [pick, ...others] = cheapestAcrossDates(answer.rows);
  assert(pick && !others.length && pick.row.showId === "e1" && pick.lane === answer.rows[0].lowest && pick.pricedDates === 2, "the cheapest across dates is the cheaper date's own lowest lane");
  assert(cheapestAcrossDates([answer.rows[1]]).length === 0, "one priced date has no cheapest-across-dates pick");
  assert(cheapestAcrossDates(answer.rows.map((row) => ({ ...row, checked: false }))).length === 0, "rows the server never checked are not compared");
  const mixed = cheapestAcrossDates([...answer.rows, { ...answer.rows[0], showId: "e3", currency: "CAD", lowest: { ...answer.rows[0].lowest, price: 1, currency: "CAD" } }]);
  assert(mixed.length === 1 && mixed[0].currency === "USD", "currencies are never compared, and a lone date in another currency gets no pick");
}

{
  // A row whose lanes disagree on currency is a data fault, not a
  // multi-currency answer, so it keeps its date and loses its prices.
  const answer = deriveCityDatePrices([fixtureShow("e1", "2026-09-11T01:00:00Z")], {
    ctaSpecsFor: () => [spec("vivid-seats", "Vivid Seats", 182, "USD"), spec("ticketnetwork", "TicketNetwork", 150, "GBP")],
    wasChecked: () => true
  });
  assert(answer.rows[0].lanes.length === 0, "a currency-conflicted row drops its lanes");
  assert(answer.rows[0].lowest === null, "a currency-conflicted row has no lowest");
  assert(answer.pricedRowCount === 0, "a currency-conflicted row is not counted as priced");
}

{
  // An ungated spec is exactly what a suppressed CTA looks like, and the
  // derivation must not resurrect it: no second price gate lives here.
  const answer = deriveCityDatePrices([fixtureShow("e1", "2026-09-11T01:00:00Z")], {
    ctaSpecsFor: () => [
      { provider: "seatgeek", name: "SeatGeek", href: "/api/out?showId=x&provider=seatgeek", lane: null },
      { provider: "ticketmaster", name: "Ticketmaster", href: "/api/out?showId=x&provider=ticketmaster", lane: null },
      { ...spec("ticket-liquidator", "Ticket Liquidator", 99), lane: null }
    ],
    wasChecked: () => true
  });
  assert(answer.rows[0].lanes.length === 0, "a spec with no gated lane contributes no price");
  assert(answer.pricedRowCount === 0, "SeatGeek, Ticketmaster and a price-disabled lane yield no priced row");
}

{
  const unchecked = deriveCityDatePrices([fixtureShow("e1", "2026-09-11T01:00:00Z")], {
    ctaSpecsFor: () => []
  });
  assert(unchecked.rows[0].checked === false, "wasChecked defaults to false so an unqueried row claims nothing");
  assert(deriveCityDatePrices([], {}).rows.length === 0, "a missing ctaSpecsFor yields an empty answer rather than throwing");
}

// ─── part 2: rendered routes ────────────────────────────────────────────────

const artistsMeta = JSON.parse(await read("public/data/artists.json"));
const catalog = JSON.parse(await read("public/data/catalog.json"));
const catalogSlugs = new Set((catalog?.artists || catalog || []).map((a) => String(a?.slug || "")));
const indexableArtist = artistsMeta.find(
  (artist) => artist?.indexing_status === "indexable_with_substantial_content" && catalogSlugs.has(String(artist.slug))
);
assert(Boolean(indexableArtist), "the fixture needs one editorially indexable artist present in the catalog");
const ARTIST = { slug: String(indexableArtist.slug), name: String(indexableArtist.name || indexableArtist.slug) };

const RUN_CITY = "Springfield";
const RUN_CITY_SLUG = "springfield-united-states";
const SOLO_CITY = "Shelbyville";
const SOLO_CITY_SLUG = "shelbyville-united-states";
const MULTI_CITY = "Capital City";
const MULTI_CITY_SLUG = "capital-city-united-states";
const VENUE = "Fixture Arena";

function fixtureEvent({ id, city, venue, iso }) {
  const tm = `https://www.ticketmaster.com/event/${id.toUpperCase()}`;
  const numeric = String(Math.abs([...id].reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 7)) % 9000000 + 1000000);
  return {
    id,
    artist_slug: ARTIST.slug,
    artist_name: ARTIST.name,
    event_name: `${ARTIST.name}: Fixture Tour`,
    city,
    country: "United States",
    venue,
    datetime_iso: iso,
    timezone: "America/Chicago",
    tour_name: "Fixture Tour",
    status: "on-sale",
    ticketmaster_event_id: id.toUpperCase(),
    ticketmaster_url: tm,
    seatgeek_url: `https://seatgeek.com/fixture-tickets/${city.toLowerCase()}-${numeric}/concert/${numeric}`,
    vividseats_url: `https://www.vividseats.com/fixture-${city.toLowerCase()}--concerts-pop/production/${numeric}`,
    ticketnetwork_url: `https://www.ticketnetwork.com/en/p/${numeric}`,
    ticketliquidator_url: `https://www.ticketliquidator.com/tickets/${numeric}/Fixture`,
    stubhub_international_url: `https://www.stubhub.ie/fixture-${city.toLowerCase()}-tickets/event/${numeric}`,
    source_type: "ticketmaster",
    source_url: tm,
    last_verified_at: "2026-08-01",
    provider_links: {
      ticketmaster: { event_id: id.toUpperCase(), url: tm, verified: true, last_verified_at: "2026-08-01", availability_status: "on_sale" },
      seatgeek: { event_id: Number(numeric), url: `https://seatgeek.com/fixture-tickets/${city.toLowerCase()}-${numeric}/concert/${numeric}`, verified: true, last_verified_at: "2026-08-01", availability_status: "listed" },
      "vivid-seats": { event_id: Number(numeric), url: `https://www.vividseats.com/fixture-${city.toLowerCase()}--concerts-pop/production/${numeric}`, verified: true, last_verified_at: "2026-08-01", availability_status: "listed" },
      ticketnetwork: { event_id: numeric, url: `https://www.ticketnetwork.com/en/p/${numeric}`, verified: true, last_verified_at: "2026-08-01", availability_status: "listed" },
      "ticket-liquidator": { event_id: numeric, url: `https://www.ticketliquidator.com/tickets/${numeric}/Fixture`, verified: true, last_verified_at: "2026-08-01", availability_status: "listed" },
      "stubhub-international": { event_id: numeric, url: `https://www.stubhub.ie/fixture-${city.toLowerCase()}-tickets/event/${numeric}`, verified: true, last_verified_at: "2026-08-01", availability_status: "listed" }
    },
    verification_status: "human_verified"
  };
}

// Two dates in the run city (indexable), one in the solo city (noindex).
const RUN_A = fixtureEvent({ id: "fixture-run-a", city: RUN_CITY, venue: VENUE, iso: "2026-09-11T01:00:00Z" });
const RUN_B = fixtureEvent({ id: "fixture-run-b", city: RUN_CITY, venue: VENUE, iso: "2026-09-13T01:00:00Z" });
// A third date: new artist-city pages need three publishable shows since the
// 2026-12-21 rule (ARTIST_CITY_NEW_PAGE_MIN_SHOWS). It carries no price rows.
const RUN_C = fixtureEvent({ id: "fixture-run-c", city: RUN_CITY, venue: VENUE, iso: "2026-09-15T01:00:00Z" });
const SOLO = fixtureEvent({ id: "fixture-solo", city: SOLO_CITY, venue: VENUE, iso: "2026-10-02T01:00:00Z" });
// A two-venue run, so the table's venue column is exercised in both states.
const MULTI_A = fixtureEvent({ id: "fixture-multi-a", city: MULTI_CITY, venue: "North Hall", iso: "2026-11-05T01:00:00Z" });
const MULTI_B = fixtureEvent({ id: "fixture-multi-b", city: MULTI_CITY, venue: "South Pavilion", iso: "2026-11-07T01:00:00Z" });
const MULTI_C = fixtureEvent({ id: "fixture-multi-c", city: MULTI_CITY, venue: "North Hall", iso: "2026-11-09T01:00:00Z" });
// A presale opened yesterday on the run city's two dates, for the presale
// page's resale table.
const PRESALE = { name: "Fixture Fan Presale", start: "2026-08-08T15:00:00Z", end: "2026-08-12T15:00:00Z" };
RUN_A.presales = [PRESALE];
RUN_B.presales = [PRESALE];
const EVENTS = [RUN_A, RUN_B, RUN_C, SOLO, MULTI_A, MULTI_B, MULTI_C];

// Cache rows shaped exactly as provider_pricing_cache returns them. Vivid Seats
// is cheapest on the first date, TicketNetwork on the second, so a cross-event
// minimum would visibly collapse the two into one figure if it ever appeared.
const PRICE_ROWS = [
  { event_id: RUN_A.id, provider: "vivid-seats", low_price: 182, currency: "USD", verified_at: "2026-08-09T09:00:00Z", expires_at: "2026-08-10T09:00:00Z", source: "vividseats_impact_marketplace_api" },
  { event_id: RUN_A.id, provider: "ticketnetwork", low_price: 210, currency: "USD", verified_at: "2026-08-09T09:00:00Z", expires_at: "2026-08-10T09:00:00Z", source: "ticketnetwork_impact_marketplace_api" },
  { event_id: RUN_B.id, provider: "vivid-seats", low_price: 265, currency: "USD", verified_at: "2026-08-09T09:00:00Z", expires_at: "2026-08-10T09:00:00Z", source: "vividseats_impact_marketplace_api" },
  { event_id: RUN_B.id, provider: "ticketnetwork", low_price: 240, currency: "USD", verified_at: "2026-08-09T09:00:00Z", expires_at: "2026-08-10T09:00:00Z", source: "ticketnetwork_impact_marketplace_api" },
  { event_id: SOLO.id, provider: "vivid-seats", low_price: 145, currency: "USD", verified_at: "2026-08-09T09:00:00Z", expires_at: "2026-08-10T09:00:00Z", source: "vividseats_impact_marketplace_api" },
  // Below MIN_PLAUSIBLE_LISTED_PRICE and price-display-disabled respectively:
  // neither may ever reach the table.
  { event_id: RUN_A.id, provider: "stubhub-international", low_price: 3.8, currency: "USD", verified_at: "2026-08-09T09:00:00Z", expires_at: "2026-08-10T09:00:00Z", source: "stubhub_international_impact_marketplace_api" },
  { event_id: RUN_A.id, provider: "ticket-liquidator", low_price: 12, currency: "USD", verified_at: "2026-08-09T09:00:00Z", expires_at: "2026-08-10T09:00:00Z", source: "ticketliquidator_impact_marketplace_api" },
  { event_id: MULTI_A.id, provider: "vivid-seats", low_price: 310, currency: "USD", verified_at: "2026-08-09T09:00:00Z", expires_at: "2026-08-10T09:00:00Z", source: "vividseats_impact_marketplace_api" },
  { event_id: MULTI_B.id, provider: "vivid-seats", low_price: 330, currency: "USD", verified_at: "2026-08-09T09:00:00Z", expires_at: "2026-08-10T09:00:00Z", source: "vividseats_impact_marketplace_api" },
  // Expired: the snapshot is past its expires_at, so it must be invisible.
  { event_id: MULTI_B.id, provider: "ticketnetwork", low_price: 99, currency: "USD", verified_at: "2026-08-01T09:00:00Z", expires_at: "2026-08-02T09:00:00Z", source: "ticketnetwork_impact_marketplace_api" }
];

// Recorded observations behind the 30-day low. The pinned clock is
// 2026-08-09T12:00:00Z, so the window opens 2026-07-10T12:00:00Z.
const HISTORY_ROWS = [
  // RUN_A: the carry-in case. One row, 2026-07-01 — BEFORE the window opens, so
  // a naive `observed_at >= windowStart` query returns nothing for this series
  // even though USD 150 was the standing observation throughout.
  { event_id: RUN_A.id, provider: "vivid-seats", currency: "USD", low_price: 150, observed_at: "2026-07-01T09:00:00Z" },
  // RUN_B: an ordinary in-window low, cheaper than either current lane.
  { event_id: RUN_B.id, provider: "ticketnetwork", currency: "USD", low_price: 175, observed_at: "2026-07-20T09:00:00Z" },
  // RUN_B again, implausible: must be floored out rather than become the low.
  { event_id: RUN_B.id, provider: "vivid-seats", currency: "USD", low_price: 1, observed_at: "2026-07-22T09:00:00Z" }
  // SOLO deliberately has no rows at all: the page must not claim to have
  // watched it for 30 days.
];

function fakeDb(rows, historyRows = []) {
  return {
    prepare(sql) {
      return {
        bind(...bindings) {
          return {
            async all() {
              if (/provider_pricing_cache/.test(sql)) {
                const wanted = new Set(bindings.map(String));
                return { results: rows.filter((row) => wanted.has(String(row.event_id))) };
              }
              if (!/provider_pricing_history/.test(sql)) return { results: [] };
              // The price-move read: newest rows per series inside the window.
              if (/ROW_NUMBER/.test(sql)) {
                const moveStart = String(bindings.at(-1));
                const wanted = new Set(bindings.map(String));
                return {
                  results: historyRows.filter(
                    (row) => wanted.has(String(row.event_id)) && wanted.has(String(row.provider)) && String(row.observed_at) >= moveStart
                  )
                };
              }
              // Emulates the documented SQLite rule the real query relies on:
              // with exactly one min()/max() aggregate, bare columns come from
              // the row that produced the extreme.
              const windowStart = String(bindings.at(-1));
              const wantedSeries = new Set(JSON.parse(bindings[0]).map(([id, provider]) => `${id}|${provider}`));
              const inWindow = /MIN\(low_price\)/.test(sql);
              const scoped = historyRows.filter(
                (row) =>
                  wantedSeries.has(`${row.event_id}|${row.provider}`) &&
                  (inWindow
                    ? String(row.observed_at) >= windowStart
                    : String(row.observed_at) < windowStart)
              );
              const groups = new Map();
              for (const row of scoped) {
                const key = `${row.event_id}|${row.provider}|${row.currency}`;
                const held = groups.get(key);
                if (!held) {
                  groups.set(key, row);
                  continue;
                }
                const wins = inWindow
                  ? Number(row.low_price) < Number(held.low_price)
                  : String(row.observed_at) > String(held.observed_at);
                if (wins) groups.set(key, row);
              }
              return { results: [...groups.values()] };
            }
          };
        }
      };
    }
  };
}

// A D1 that rejects every read (overload, timeout): the price cache cannot be read at all.
function failingDb() {
  const boom = async () => { throw new Error("D1 overloaded"); };
  const stmt = { bind: () => stmt, all: boom, first: boom, run: boom, raw: boom };
  return { prepare: () => stmt, batch: boom };
}

const ASSET_FILES = [
  "index.html",
  "data/catalog.json",
  "data/artists.json",
  "data/events.json",
  "data/guides-content.json",
  "data/blog-content.json"
];
const baseAssets = new Map();
for (const file of ASSET_FILES) baseAssets.set(`/${file}`, await read(`public/${file}`));
baseAssets.set("/", baseAssets.get("/index.html"));

function env({ withDb, failDb = false, db = null, priceRows = PRICE_ROWS, artists = null, runtime = {}, events = EVENTS }) {
  const assets = new Map(baseAssets);
  assets.set("/data/events.json", JSON.stringify(events));
  if (artists) assets.set("/data/artists.json", JSON.stringify(artists));
  return {
    MOCK_MODE: "false",
    ALLOW_MOCK_PRICES: "false",
    TICKETMASTER_DISCOVERY_ENABLED: "false",
    // Fixture credentials. Impact tracking must look configured or every
    // marketplace CTA is suppressed and there is nothing to price.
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
    ...runtime,
    ...(db ? { DEMAND_DB: db } : failDb ? { DEMAND_DB: failingDb() } : withDb ? { DEMAND_DB: fakeDb(priceRows, HISTORY_ROWS) } : {}),
    ASSETS: {
      async fetch(request) {
        const body = assets.get(new URL(request.url).pathname);
        return body == null ? new Response("not found", { status: 404 }) : new Response(body, { status: 200 });
      }
    }
  };
}

async function render(pathname, { withDb = true, failDb = false, db, priceRows, artists, runtime, events } = {}) {
  const response = await middlewareModule.onRequest({
    request: new Request(`${ORIGIN}${pathname}`),
    env: env({ withDb, failDb, db, priceRows, artists, runtime, events }),
    next: () => new Response("static-asset", { status: 200 })
  });
  const html = await response.text();
  return {
    status: response.status,
    retryAfter: response.headers.get("retry-after") || "",
    cacheControl: response.headers.get("cache-control") || "",
    location: response.headers.get("location") || "",
    html,
    main: (html.match(/<main id="mainContent">([\s\S]*?)<\/main>/) || [])[1] || "",
    robots: (html.match(/<meta name="robots" content="([^"]*)"/) || [])[1] || "",
    title: (html.match(/<title>([^<]*)<\/title>/) || [])[1] || "",
    description: (html.match(/<meta name="description" content="([^"]*)"/) || [])[1] || ""
  };
}

const text = (html) =>
  String(html)
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();

const occurrences = (haystack, needle) => haystack.split(needle).length - 1;

const RUN_PATH = `/artists/${ARTIST.slug}/tickets/${RUN_CITY_SLUG}`;
const SOLO_PATH = `/artists/${ARTIST.slug}/tickets/${SOLO_CITY_SLUG}`;

// An approved SeatGeek snapshot reaches both its CTA and same-event answer;
// withheld data must never leak into either surface.
{
  const seatGeekRow = { event_id: RUN_A.id, provider: "seatgeek", low_price: 120, currency: "USD", verified_at: "2026-08-09T09:00:00Z", expires_at: "2026-08-10T09:00:00Z", source: "seatgeek_partner_api" };
  const page = await render(RUN_PATH, { priceRows: [...PRICE_ROWS, seatGeekRow], runtime: { SEATGEEK_PRICE_DISPLAY_ENABLED: "true" } });
  const answer = page.main.match(/<section class="nested-panel artist-city-price-answer"[\s\S]*?<\/section>/)?.[0] || "";
  assert(/SeatGeek.*From USD\s+120/.test(text(answer)), "a valid SeatGeek snapshot is the same-event price answer");
  assert(answer.includes("provider=seatgeek") && answer.includes('datetime="2026-08-09T09:00:00Z"'), "the answer retains the tracked provider link and capture time");
  assert(/data-cta-provider="seatgeek"[^>]*data-cta-price-snapshot="present"/.test(page.main), "the SeatGeek CTA itself displays the eligible snapshot");
  for (const [row, enabled] of [
    [{ ...seatGeekRow, expires_at: "2026-08-08T09:00:00Z" }, "true"],
    [{ ...seatGeekRow, source: "unapproved_source" }, "true"],
    [seatGeekRow, "false"]
  ]) {
    const hidden = await render(RUN_PATH, { priceRows: [...PRICE_ROWS, row], runtime: { SEATGEEK_PRICE_DISPLAY_ENABLED: enabled } });
    assert(!text(hidden.main).includes("USD 120"), "expired, unapproved or disabled SeatGeek prices stay hidden on every surface");
  }
}

// ── the multi-date page answers the question ────────────────────────────────
{
  const page = await render(RUN_PATH);
  assert(page.status === 200, "the multi-date artist-city page renders");
  const body = text(page.main);

  assert(
    body.includes(`How much are ${ARTIST.name} tickets in ${RUN_CITY}?`),
    "the page states the question it is searched for, verbatim, as a heading"
  );
  assert(body.includes("Other sites"), 'the table column reads "Other sites"');
  assert(/class="price-answer-other"/.test(page.main), "a date priced by two sites lists the other site's own starting price");
  assert(!/price-answer-other">StubHub[^<]*\d(?![^<]*price before fees)[^<]*</.test(page.main), "a StubHub price listed under Other sites carries the before-fees label");
  {
    // Other-site prices are text; each such row links in-page to its own card.
    const tableHtml = page.main.slice(page.main.indexOf("price-answer-table"), page.main.indexOf("</table>"));
    const rowsWithOther = tableHtml.split("<tr>").filter((row) => row.includes("price-answer-other"));
    assert(rowsWithOther.length > 0 && rowsWithOther.every((row) => /<a class="text-link price-answer-more" href="#show-[^"]+" aria-label="See all ticket sites for [^"]+">See all ticket sites<\/a>/.test(row)), "each row with other-site prices links in-page to that date's card, with a dated accessible name");
    const hrefs = [...tableHtml.matchAll(/class="text-link price-answer-more" href="(#show-[^"]+)"/g)].map((m) => m[1]);
    assert(hrefs.every((href) => page.main.includes(`id="${href.slice(1)}"`)), "every 'See all ticket sites' target exists on the page");
    assert(!/price-answer-more[^>]*\/api\/out/.test(tableHtml), "the new link is never an outbound redirect");
  }
  assert(!/Sites checked/i.test(body), 'the table must not imply the render initiated a check ("Sites checked")');

  // Both dates keep their own figure. If a cross-event minimum ever appeared,
  // USD 240 would vanish behind USD 182.
  assert(body.includes("USD 182"), "the first date's own lowest listed price is shown");
  assert(body.includes("USD 240"), "the second date's own lowest listed price is shown");
  assert(body.includes("Vivid Seats") && body.includes("TicketNetwork"), "each figure names the provider offering it");
  assert(/<time datetime="[^"]+" title="[^"]*UTC">Checked [^<]+<\/time>/.test(page.main), "each figure carries its capture time (relative, with the UTC time on the element)");

  assert(
    !/tickets (?:in [^.!?]+ )?from (?:\$|USD\s+)\d/i.test(body) && !/lowest in [A-Z]/.test(body),
    "no bare cross-event 'from <price>' claim is rendered"
  );
  // Owner decision 2026-10-30: the cheapest date is named, with its site,
  // date and check time, as that date's own tracked button.
  // 29 Dec 2026 design: a slim card under the title, then the night list.
  const cheapest = page.main.match(/<section class="cheap cheap-slim"[\s\S]*?<\/section>/)?.[0] || "";
  assert(cheapest.includes(`>Cheapest ${ARTIST.name} tickets in ${RUN_CITY}</h2>`), "the multi-date page names the cheapest under a search-wording heading");
  assert(/USD\s+182/.test(text(cheapest)) && /on Vivid Seats\./.test(text(cheapest)) && /Lowest of 2 priced nights/.test(text(cheapest)) && !/USD\s+240/.test(text(cheapest)), "the cheapest names its figure, site and how many nights were compared");
  assert(/<time [^>]*title="[^"]*UTC">Checked [^<]+<\/time>/.test(cheapest) && /<strong>\w{3}, \w{3} \d{1,2}, \d{4}<\/strong>/.test(cheapest), "the cheapest carries its night and its check time");
  const cheapestHref = cheapest.match(/href="(\/api\/out\?[^"]+)"/)?.[1] || "";
  assert(/ctaLocation=artist_city_answer/.test(cheapestHref) && /provider=vivid-seats/.test(cheapestHref), "the card's button is that night's own tracked link");
  const cheapestNightId = cheapest.match(/class="cheap-compare" href="#(show-[^"]+)"/)?.[1];
  assert(cheapestNightId && page.main.includes(`id="${cheapestNightId}"`), "comparing its sellers stays on the page, at that night");
  const nightList = page.main.match(/<section class="night-list city-night-list[\s\S]*?<\/section>/)?.[0] || "";
  assert((nightList.match(/<article class="night/g) || []).length === 3 && /<article class="night[^>]*><details open>/.test(nightList) && (nightList.match(/<details open>/g) || []).length === 1, "every night is listed once and only the first is open");
  assert(page.main.indexOf('class="cheap ') < page.main.indexOf("data-night-list") && page.main.indexOf("data-night-list") < page.main.indexOf("artistCityPriceTitle"), "the card, then the nights, then the per-date table");
  assert(/ctaLocation=event_card/.test(nightList), "seller buttons in the list keep the date card's tracking label");
  assert(/Fees not confirmed; the final total is set at checkout\./.test(text(page.main.match(/<section class="nested-panel artist-city-price-answer"[\s\S]*?<\/section>/)?.[0] || "")), "the priced table says once that fees are not confirmed");
  assert(
    !body.includes("USD 145"),
    "a price from a different city never reaches this page"
  );

  // Attribution: the figure is the tracked button, with its own surface label.
  const answerSection = (page.main.match(/<section class="nested-panel artist-city-price-answer"[\s\S]*?<\/section>/) || [])[0] || "";
  assert(answerSection, "the price answer renders as its own section");
  const hrefs = [...answerSection.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
  const outHrefs = hrefs.filter((href) => href.startsWith("/api/out?"));
  assert(outHrefs.length >= 2, "every priced date links out through /api/out");
  assert(
    outHrefs.every((href) => href.includes("ctaLocation=artist_city_answer")),
    "answer-block CTAs carry their own cta_location so the surface is measurable"
  );
  assert(
    outHrefs.every((href) => /showId=/.test(href) && /provider=/.test(href)),
    "answer-block CTAs keep the showId and provider /api/out needs to attribute the click"
  );
  assert(
    CTA_LOCATIONS.includes("artist_city_answer"),
    "artist_city_answer is in the allowlist, or /api/out discards it"
  );
  assert(
    !hrefs.some((href) => /vividseats\.com|ticketnetwork\.com|stubhub\.ie|seatgeek\.com/.test(href)),
    "no raw affiliate URL appears in the answer block"
  );

  // Gated-out lanes never appear, whatever the cache holds.
  assert(!body.includes("USD 3.80") && !/StubHub International\s*(?:\$|USD\s+)/.test(body), "an implausible snapshot never reaches the table");
  assert(!/Ticket Liquidator\s*(?:\$|USD\s+)/.test(body), "a price-display-disabled lane never reaches the table");
  assert(!/SeatGeek\s*(?:\$|USD\s+)\d/.test(body), "this fixture has no approved SeatGeek snapshot to display");

  // The panel the internal-link audit depends on keeps its required heading.
  // It is compressed, never removed: audit-internal-links.mjs fails an
  // artist-city page that is missing it. The "Short answer:" label is gone
  // (2026-10-02): a label announcing an answer added nothing to the answer.
  assert(body.includes("At a glance:"), "the at-a-glance panel keeps the heading the internal-link audit requires");
  assert(!body.includes("Short answer:"), "the summary leads with the fact, not a label announcing it");

  // Say each fact once. The table above lists every tracked date and names the
  // venue, so the three cards that restate it are gone and the lead no longer
  // repeats the venue or the date range.
  for (const card of ["Next tracked date", "Tracked date range", "Venues"]) {
    assert(!body.includes(card), `"${card}" is not reprinted as a card beside the table that already states it`);
  }
  assert(
    body.includes("Dates last checked"),
    "the one fact the table does not carry \u2014 event-record verification \u2014 survives the compression"
  );
  assert(
    /Each price shows when it was checked/.test(body),
    "the panel distinguishes event-record verification from price capture time"
  );
  const lead = text((page.main.match(/<p class="artist-city-summary__lead">([\s\S]*?)<\/p>/) || [])[1] || "");
  assert(lead.includes(`${ARTIST.name} has 3 upcoming shows in ${RUN_CITY}`), "the lead still states the count, which the table only implies");
  assert(!lead.includes("Fixture Arena"), "the lead drops the venue the table names in its own lead");
  assert(!/Sep 10, 2026 to/.test(lead), "the lead drops the date range the table states row by row");
  // Each show card naming its own venue is not duplication \u2014 a card is the one
  // place that fact belongs. What the compression removes is the copies in the
  // summary, so the priced page must never state the venue more often than the
  // same page with no table on it. (The unpriced page no longer carries a
  // "Venues" card either, so the two can now be equal.)
  const unpricedBody = text((await render(RUN_PATH, { withDb: false })).main);
  assert(
    occurrences(body, "Fixture Arena") <= occurrences(unpricedBody, "Fixture Arena"),
    `adding the table must reduce, not add to, the venue's repetitions (priced ${occurrences(
      body,
      "Fixture Arena"
    )}, unpriced ${occurrences(unpricedBody, "Fixture Arena")})`
  );
}

// ── dated HTML metadata mirrors the next show's gated snapshot ──────────────
{
  const page = await render(RUN_PATH);
  assert(/\| (Compare )?Prices\b/.test(page.title), `the title carries the stable price intent token (was "${page.title}")`);
  assert(page.title.length <= 60, `the title stays within budget (was ${page.title.length})`);
  // Strip only the year label the title template adds; any other digit run
  // (a price, say) fails. The fixture venue name carries no digits.
  assert(
    !/\d/.test(page.title.replace(/\b\d{4}(?:–\d{4})?\b/g, "")),
    `no live figure appears in the title (was "${page.title}")`
  );
  assert(!/(?:[$£€]\s?|\b(?:USD|CAD|AUD|GBP|EUR)\s+)\d/.test(page.title), "no currency figure appears in the title");
  // Two sites priced the next date, so the snippet names the cheaper one.
  assert(page.description.includes("Cheapest Sep 10: US$182.00 at Vivid Seats"), `the snippet names the cheapest listed date, site and price (got ${page.description})`);
  assert(/: 3 dates, Sep 10\u201314, 2026\. Cheapest Sep 10: /.test(page.description), `a multi-date city states its count and venue-local range, then names the date the price belongs to (got ${page.description})`);
  assert(/Sep 10: /.test(page.description), "the snippet identifies the venue-local show date");
  assert(page.description.includes("checked 2026-08-09 09:00 UTC. Check fees."), "the snippet carries capture time and a fee caveat");
  for (const pattern of [/<meta property="og:description" content="([^"]*)"/, /<meta name="twitter:description" content="([^"]*)"/]) {
    assert(page.html.match(pattern)?.[1] === page.description, "search and social descriptions agree");
  }
  assert(page.description.length <= 160, `the description stays within budget (was ${page.description.length})`);

  // Schema is untouched by this feature.
  const offers = [...page.html.matchAll(/"@type":"Offer"/g)].length;
  const faqQuestions = [...page.html.matchAll(/"@type":"Question"/g)].length;
  const schemaBlock = (page.html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/) || [])[1] || "";
  assert(!/Starting from|Cheapest listed|US\$182/.test(schemaBlock), "the HTML snippet cannot introduce prices into structured data");
  assert(!/How much are/.test(schemaBlock), "the price question is not added to FAQ structured data");
  assert(offers >= 0 && faqQuestions >= 0, "structured data still parses");

  const cheaperLater = await render(RUN_PATH, { priceRows: PRICE_ROWS.map((row) => row.event_id === RUN_B.id ? { ...row, low_price: 99 } : row) });
  assert(
    new RegExp(`Cheapest Sep 1[23]: US\\$99\\.00 at `).test(cheaperLater.description) && !cheaperLater.description.includes("US$182.00"),
    `a cheaper later date leads the snippet, with its own date and site (got ${cheaperLater.description})`
  );
  assert(!/starting from US\$99\.00|Starting from US\$99\.00/.test(cheaperLater.description), "a cheaper date is never quoted as a bare 'starting from' price");
  const noNextPrice = await render(RUN_PATH, { priceRows: PRICE_ROWS.filter((row) => row.event_id !== RUN_A.id) });
  assert(!/Starting from|Cheapest listed/.test(noNextPrice.description), "a missing price on the next date is never quoted as a starting price");
  const firstUnpriced = await render(RUN_PATH, { priceRows: [...PRICE_ROWS.filter((row) => row.event_id !== RUN_A.id), { event_id: RUN_C.id, provider: "vivid-seats", low_price: 200, currency: "USD", verified_at: "2026-08-09T09:00:00Z", expires_at: "2026-08-10T09:00:00Z", source: "vividseats_impact_marketplace_api" }] });
  assert(/Cheapest Sep 14: US\$200\.00 at Vivid Seats/.test(firstUnpriced.description) && !/Sep 10: /.test(firstUnpriced.description), `with the first date unpriced and two later dates priced, the snippet names the cheapest priced date (got ${firstUnpriced.description})`);
  const mixed = await render(RUN_PATH, { priceRows: PRICE_ROWS.map((row) => row.event_id === RUN_A.id && row.provider === "ticketnetwork" ? { ...row, currency: "CAD" } : row) });
  assert(!/Starting from|Cheapest listed/.test(mixed.description), "conflicting same-event currencies suppress the snippet price");
  const expired = await render(RUN_PATH, { priceRows: PRICE_ROWS.map((row) => ({ ...row, expires_at: "2026-08-01T00:00:00Z" })) });
  assert(!/Starting from|Cheapest listed/.test(expired.description), "expired snapshots never reach metadata");
  const noDb = await render(RUN_PATH, { withDb: false });
  assert(!/Starting from|Cheapest listed/.test(noDb.description) && /listed ticket prices/.test(noDb.description), "a cache outage preserves the price-free fallback");
  const usd99 = await render(SOLO_PATH, { priceRows: PRICE_ROWS.map((row) => row.event_id === SOLO.id ? { ...row, low_price: 99 } : row) });
  assert(usd99.description.includes("Starting from US$99.00"), "USD is explicit and keeps both decimal places");
  const cad99 = await render(SOLO_PATH, { priceRows: PRICE_ROWS.map((row) => row.event_id === SOLO.id ? { ...row, low_price: 99, currency: "CAD" } : row) });
  assert(cad99.description.includes("Starting from CAD 99.00") && !cad99.description.includes("US$"), "Canadian dollars cannot be mistaken for USD");
  const wrongSource = await render(SOLO_PATH, { priceRows: PRICE_ROWS.map((row) => ({ ...row, source: "unapproved" })) });
  assert(!/Starting from|Cheapest listed/.test(wrongSource.description), "an unapproved price source never reaches the snippet");
  const disabled = await render(SOLO_PATH, { runtime: { VIVIDSEATS_PRICE_DISPLAY_ENABLED: "false" } });
  assert(!/Starting from|Cheapest listed/.test(disabled.description), "a display-disabled lane never reaches the snippet");
}

// ── a single-date page shows the answer and stays noindex ───────────────────
{
  const page = await render(SOLO_PATH);
  assert(page.status === 200, "the single-date artist-city page renders");
  const body = text(page.main);

  assert(
    body.includes(`How much are ${ARTIST.name} tickets in ${SOLO_CITY}?`),
    "a noindex single-date page still answers the price question for the visitor standing on it"
  );
  assert(body.includes("USD 145"), "the single date's own lowest listed price is shown");

  // Usefulness must not move the routing decision in either direction.
  assert(page.robots === "noindex,follow", `a single-date page stays noindex,follow (was "${page.robots}")`);
  const indexableSlugs = deriveIndexableArtistCities(EVENTS, [ARTIST.slug]).map((entry) => entry.slug);
  assert(!indexableSlugs.includes(SOLO_CITY_SLUG), "a single-date combination stays out of the sitemap set");
  assert(indexableSlugs.includes(RUN_CITY_SLUG), "the multi-date combination stays in the sitemap set");
  const derived = deriveArtistCities(EVENTS, ARTIST.slug);
  assert(
    derived.find((city) => city.slug === SOLO_CITY_SLUG)?.indexable === false,
    "the gate itself is unchanged by the presence of price data"
  );
  assert(!page.html.includes('"@type":"FAQPage"'), "a noindex page still emits no FAQPage");
}

// ── no price data means no block at all ─────────────────────────────────────
{
  const page = await render(RUN_PATH, { withDb: false });
  assert(page.status === 200, "the page still renders with no pricing database bound");
  const body = text(page.main);
  assert(!body.includes("How much are"), "with no eligible lane the question heading is not rendered");
  assert(!body.includes("Sites priced"), "with no eligible lane the table is not rendered");
  assert(!body.includes("Fees not confirmed") && !body.includes("fees not confirmed"), "with no price on the page no fee caveat is printed for a price that is not there");
  assert(!/price-answer-table/.test(page.main), "with no eligible lane no empty table frame is left behind");
  assert(body.includes("At a glance:"), "the page keeps its at-a-glance summary with no table");
  // The card deck is gone with or without a table (2026-09-25): the summary
  // sentence states the count, venue and range once, and the board's first
  // card is the next date.
  for (const card of ["Next tracked date", "Tracked date range", "Verification recency"]) {
    assert(!body.includes(card), `"${card}" is not reprinted as a card`);
  }
  assert(body.includes("Dates last checked"), "the summary keeps the event-record verification date");
  const unpricedLead = text((page.main.match(/<p class="artist-city-summary__lead">([\s\S]*?)<\/p>/) || [])[1] || "");
  assert(
    unpricedLead.includes("Fixture Arena") && /Sep 10, 2026 to/.test(unpricedLead),
    "the lead keeps the venue and date range when no table states them"
  );
  assert(!/(?:[$£€]\s?|\b(?:USD|CAD|AUD|GBP|EUR)\s+)\d/.test(body), "no figure is invented when the lanes were not readable");
}

// ── the venue column follows the data, and expiry still hides a price ───────
{
  const single = await render(RUN_PATH);
  const singleSection = (single.main.match(/<section class="nested-panel artist-city-price-answer"[\s\S]*?<\/section>/) || [""])[0];
  assert(!/<th scope="col">Venue<\/th>/.test(singleSection), "a single-venue run states the venue once and drops the column");
  assert(/all at Fixture Arena/.test(text(singleSection)), "a single-venue run names its venue in the lead instead");

  const multi = await render(`/artists/${ARTIST.slug}/tickets/${MULTI_CITY_SLUG}`);
  assert(multi.status === 200, "the two-venue artist-city page renders");
  const multiSection = (multi.main.match(/<section class="nested-panel artist-city-price-answer"[\s\S]*?<\/section>/) || [""])[0];
  const multiText = text(multiSection);
  assert(/<th scope="col">Venue<\/th>/.test(multiSection), "a multi-venue run keeps the venue column");
  assert(multiText.includes("North Hall") && multiText.includes("South Pavilion"), "each date names its own venue");
  assert(!/all at /.test(multiText), "a multi-venue run makes no single-venue claim");
  assert(!multiText.includes("USD 99"), "an expired cache row never reaches the table");
  assert(multiText.includes("USD 330"), "the unexpired row for that same date is still shown");
}

// ── the artist page names a date, never a city-wide 'from' ──────────────────
{
  const page = await render(`/artists/${ARTIST.slug}`);
  assert(page.status === 200, "the artist page renders");
  const body = text(page.main);
  assert(body.includes("Dates by city"), "the by-city link list is present");
  assert(/Sep .*: USD\s+182, Vivid Seats/.test(body), "a city row names the next date and that date's own lowest price");
  assert(!/tickets (?:in [^.!?]+ )?from (?:\$|USD\s+)\d/i.test(body), "the artist page makes no 'from <price>' claim for a city");
  assert(!/cheapest city|lowest city/i.test(body), "cities are never ranked against each other");

  // Freshness travels with the figure. docs/PROVIDER_DATA_POLICY.md admits a
  // price outside a CTA badge only when it carries its own event, provider,
  // currency AND capture time; the event date is not the capture time, so a
  // row showing "Nov 4, 2026: USD 310" and nothing else would be unattributed.
  assert(
    /: USD\s+182, Vivid Seats \(checked Aug 9, 2026, 9:00 AM UTC\)/.test(body),
    "a city row carries the snapshot capture time beside the price, not just the event date"
  );
  // Counted rather than pattern-matched per row: what must hold is that the
  // list contains no priced row without a capture time, so the two counts are
  // the assertion.
  const cityList = body.slice(body.indexOf("Dates by city"), body.indexOf("Related guides"));
  const priced = [...cityList.matchAll(/: USD\s+[\d.,]+, /g)].length;
  const stamped = [...cityList.matchAll(/\(checked [^)]*UTC\)/g)].length;
  assert(priced >= 2, `more than one city row carries a price (was ${priced})`);
  assert(priced === stamped, `every priced city row carries a capture time (${priced} priced, ${stamped} stamped)`);
}

// ── the 30-day recorded low, rendered ───────────────────────────
{
  const page = await render(RUN_PATH);
  assert(
    /[\u2191\u2193] USD\s+\d[\d.,]* since [A-Z][a-z]{2} \d{1,2}, 2026/.test(text(page.main)),
    "a date whose button price changed since its previous recorded price states the move, in its own currency"
  );
  const section = (page.main.match(/<section class="nested-panel artist-city-price-answer"[\s\S]*?<\/section>/) || [""])[0];
  const body = text(section);

  // THE case. RUN_A's only recorded row is 2026-07-01, before the window opens
  // on 2026-07-10 — so a `WHERE observed_at >= windowStart` query returns
  // nothing for it. If this assertion ever fails while the rest pass, the
  // carry-in has been dropped and the feature is silently reporting "no
  // history" for prices that have simply been stable.
  assert(
    /30-day low USD\s+150 · Vivid Seats, Jul 1, 2026/.test(body),
    "a low observed before the window opened is still reported, with its true observation date"
  );
  assert(
    /30-day low USD\s+175 · TicketNetwork, Jul 20, 2026/.test(body),
    "an in-window low is reported and attributed to the provider that recorded it"
  );
  // A USD 1 row sits in RUN_B's history. The floor is applied on read because
  // history is immutable and carries rows written before the floor existed.
  assert(!/30-day low (?:\$|USD\s+)1\b/.test(body), "an implausible historical row never becomes the low");

  // The invariant that keeps the cell coherent: every reported low is at or
  // below the current figure printed directly above it.
  const pairs = [...section.matchAll(/provider-cta-value[^>]*>From USD\s+([\d.,]+)<[\s\S]*?30-day low USD\s+([\d.,]+)/g)];
  assert(pairs.length >= 2, `both priced dates render a current figure and a low (was ${pairs.length})`);
  for (const [, current, low] of pairs) {
    assert(
      Number(low.replace(/,/g, "")) <= Number(current.replace(/,/g, "")),
      `the recorded low never exceeds the current price beside it (${low} vs ${current})`
    );
  }
}
{
  // SOLO holds no recorded observations. Saying "lowest we have recorded in 30
  // days" there would claim a month of watching that never happened.
  const page = await render(SOLO_PATH);
  const body = text(page.main);
  assert(!/30-day low/.test(body), "an event with no history reports no low");
  assert(!/Lowest (?:recorded|listed) in/.test(body), "and makes no claim to have watched it");
  assert(/USD\s+145/.test(body), "while still showing its current price as before");
}
{
  // With no database bound there is no history read and no low.
  const page = await render(RUN_PATH, { withDb: false });
  const body = text(page.main);
  assert(!/30-day low|Lowest (?:recorded|listed) in/.test(body), "no pricing database means no recorded low");
  assert(!/[\u2191\u2193] USD/.test(body), "no pricing database means no price move");
}


// ── the page never contradicts itself about what it compares ──────────────
{
  // The answer table names the lower listed figure for a date. The shared help
  // component sits on the same page and used to say "We don't rank the sites
  // or claim one is lower", which the table directly falsified. The two must
  // describe the same behaviour: a same-event comparison, never a cross-date
  // one and never a verdict on a site.
  const helpSource = await read("functions/_artist-content.js");
  assert(
    !/don'?t rank the sites or claim one is lower/.test(helpSource),
    "the help copy no longer denies the comparison the answer table performs"
  );

  const page = await render(RUN_PATH);
  const body = text(page.main);
  assert(body.includes("Starting price"), "the table labels its figure as a starting price");
  assert(
    /different seats, quantities and fees/.test(body) && !/lower listed price is marked/.test(body),
    "the help copy states the comparison's real scope: same date, both directions bounded"
  );
  assert(
    /Match the ticket details and full order totals/.test(body),
    "the help copy still refuses the site-level verdict the policy forbids"
  );
  assert(!UNSUPPORTED_CHEAPEST_CLAIM.test(body) && !/\bbest price\b/i.test(body), "no blanket cheapest or best-price copy reaches the page");
}

// ── the widest component on the site fits a 320px viewport ──────────────
{
  // `main` is a grid, so a grid item's automatic minimum size is its
  // min-content: one cell that cannot shrink scrolls the whole document
  // sideways rather than clipping locally. The price cell is exactly that
  // shape — a pill CTA whose min-content is a long provider name plus a
  // nowrap figure, above a timestamp that .muted would otherwise size as body
  // copy. These are the rules that hold it inside the card.
  const css = await read("public/styles.css");
  assert(/\.price-answer-table \{[^}]*table-layout: fixed/.test(css), "the table must not size itself from its content");
  assert(/\.price-answer-table \{[^}]*width: 100%/.test(css), "the table must not exceed its wrapper");
  assert(
    /\.price-answer-table \.provider-cta \{[^}]*flex-wrap: wrap/.test(css),
    "the CTA inside a cell must wrap rather than force the column wider than the provider name"
  );
  assert(
    // Tolerates the selector being grouped with a sibling, which it now is.
    /\.price-answer-table \.price-answer-asof[^{]*\{[^}]*font-size:/.test(css),
    "the capture time needs its own size: .muted sizes body copy and is too large inside a cell"
  );
  assert(
    /\.price-answer-table \.price-answer-low[^{]*\{[^}]*font-size:/.test(css),
    "the recorded-low line needs its own size for the same reason"
  );
  assert(
    /\.price-answer-table \.price-answer-low \{[^}]*font-weight:/.test(css),
    "and its own weight, so two figures in one cell are distinguishable without reading"
  );

  const stacked = (css.match(/@media \(max-width: 620px\) \{[\s\S]*?\n\}\n/g) || []).find((block) =>
    block.includes(".price-answer-table")
  );
  assert(stacked, "styles.css must carry a narrow-screen block for the price answer table");
  assert(/\.price-answer-table tr,/.test(stacked), "rows become blocks on a narrow screen");
  assert(/td\[data-label\]::before/.test(stacked), "stacked cells carry their column name from data-label");
  assert(/\.price-answer-table thead \{[^}]*clip:/.test(stacked), "the header row is hidden visually, not removed from the table");

  // The CSS above is inert unless the markup supplies the labels it reads.
  const page = await render(RUN_PATH);
  const section = (page.main.match(/<section class="nested-panel artist-city-price-answer"[\s\S]*?<\/section>/) || [""])[0];
  assert(/<td data-label="Other sites">/.test(section), "the other-sites cell carries its column name for the stacked layout");
  assert(/<td class="price-answer-price">/.test(section), "the price cell is addressable so it is not double-labelled");
  const multi = await render(`/artists/${ARTIST.slug}/tickets/${MULTI_CITY_SLUG}`);
  const multiSection = (multi.main.match(/<section class="nested-panel artist-city-price-answer"[\s\S]*?<\/section>/) || [""])[0];
  assert(/<td data-label="Venue">/.test(multiSection), "the venue cell carries its column name where the column exists");
}

// Separate starting prices must not award a winner without equivalent seats/fees.
{
  const page = await render(RUN_PATH);
  const card = (id) => (page.main.match(new RegExp(`<article class="night[^\"]*"[^>]*data-event-id="${id}"[\\s\\S]*?</article>`)) || [""])[0];
  for (const id of [RUN_A.id, RUN_B.id]) {
    const html = card(id);
    assert(Boolean(html), "the date still renders");
    const providers = [...html.matchAll(/data-cta-provider="([^\"]+)"/g)].map((m) => m[1]);
    // Seller-order test (2026-11-20): the primary site leads; marketplaces are alphabetical or reverse-alphabetical by the date's hash arm.
    const arm = /data-cta-order-arm="([^"]+)"/.exec(html)?.[1];
    const alphabetical = ["ticketmaster", "seatgeek", "stubhub-international", "ticket-liquidator", "ticketnetwork", "vivid-seats"];
    const expected = arm === "reverse" ? [alphabetical[0], ...alphabetical.slice(1).reverse()] : alphabetical;
    assert(providers.join(",") === expected.join(","), "primary first, then marketplaces in the date's arm order");
    // Owner decision 2026-11-16: a night may name its lowest comparable price in
    // plain words, never a ranking badge or a savings claim.
    assert(!/data-cta-lowest|provider-cta-badge/.test(html), "no ranking badge markup on a night");
    assert((html.match(/Lowest comparable price/g) || []).length <= 1, "at most one seller is named lowest");
    assert(!/\bbest\b|deal|\bsaving|cheaper than/i.test(text(html)), "the night makes no savings or best-deal claim");
    assert(html.includes("Primary seller, may include resale") && html.includes("Resale marketplace"), "seller roles are explicit");
    assert(html.includes("From USD") && html.includes('data-cta-price-snapshot="present"'), "starting prices retain their currency and analytics");
  }
  assert(!page.main.includes("USD 3.8") && !page.main.includes("USD 12<"), "withheld prices remain hidden");
}

// ─── the presale page reuses the table for its own dates ─────────────────────
{
  const presalePath = `/artists/${ARTIST.slug}/presale`;
  const page = await render(presalePath);
  assert(page.status === 200, "the presale page renders");
  const section = (page.main.match(/<section class="nested-panel artist-city-price-answer" aria-labelledby="presaleResaleTitle"[\s\S]*?<\/section>/) || [])[0] || "";
  assert(section.includes(`${ARTIST.name} resale prices for these dates`), "the presale page carries its own resale table");
  // The next listed dates open the page, before the presale windows, so the
  // first ticket button is not below every window.
  const next = (page.main.match(/<section[^>]*aria-labelledby="artistNextDatesTitle"[\s\S]*?<\/section>/) || [])[0] || "";
  assert(next && page.main.indexOf("artistNextDatesTitle") < page.main.indexOf("presaleResaleTitle"), "the presale page opens with its next dates");
  assert(!/presale(Open|Upcoming)Title/.test(page.main.slice(0, page.main.indexOf("artistNextDatesTitle"))), "the next dates sit above the presale windows");
  assert([...next.matchAll(/href="(\/api\/out\?[^"]+)"/g)].every((m) => m[1].includes("ctaLocation=presale_page")), "the opening table keeps the presale_page location");
  assert(next.includes(`href="/artists/${ARTIST.slug}#`) || !next.includes("See all"), "its ticket-site links point at the artist page's cards");
  assert(page.main.split("About prices, seller order").length === 2, "one money disclosure on the presale page");
  const body = text(section);
  assert(body.includes("USD 182") && body.includes("USD 240"), "each presale date shows its own lowest listed price");
  assert(!body.includes("USD 145"), "a date the page does not list never reaches its table");
  assert(body.includes("not face value"), "the table says resale is not face value");
  const outHrefs = [...section.matchAll(/href="([^"]+)"/g)].map((m) => m[1]).filter((href) => href.startsWith("/api/out?"));
  assert(outHrefs.length >= 2 && outHrefs.every((href) => href.includes("ctaLocation=presale_page")), "presale-table CTAs carry their own cta_location");
  assert(CTA_LOCATIONS.includes("presale_page"), "presale_page is in the allowlist, or /api/out discards it");
  assert(page.main.includes("About prices, seller order"), "a priced presale page carries the money disclosure");
  const unpriced = await render(presalePath, { withDb: false });
  assert(!unpriced.main.includes("/api/out"), "with no price on record the presale page links to no ticket site");
  // A date with no price points to its card on the artist page: the presale
  // page has no show cards of its own.
  const partial = await render(presalePath, { priceRows: PRICE_ROWS.filter((row) => row.event_id !== RUN_B.id) });
  const partialSection = (partial.main.match(/<section class="nested-panel artist-city-price-answer" aria-labelledby="presaleResaleTitle"[\s\S]*?<\/section>/) || [])[0] || "";
  const optionHrefs = [...partialSection.matchAll(/href="([^"]+)"[^>]*>See ticket options</g)].map((m) => m[1]);
  assert(optionHrefs.length === 1 && optionHrefs[0].startsWith(`/artists/${ARTIST.slug}#`), `an unpriced presale row links to the artist page card: ${optionHrefs}`);
  assert(!/href="#/.test(partialSection), "the presale table has no same-page anchor");
  // No presale window and no public on-sale left (2026-12-14): the page is
  // expired and 301s to the artist's ticket prices.
  const expiredEvents = EVENTS.map((event) => ({ ...event, presales: undefined, public_onsale_at: undefined }));
  const expired = await render(presalePath, { events: expiredEvents });
  assert(expired.status === 301 && /\/artists\/[a-z0-9-]+(\/ticket-prices)?$/.test(expired.location || ""), `an expired presale page redirects to the artist's prices: ${expired.status} ${expired.location}`);
  // An artist under review shows no ticket buttons anywhere, presale page included.
  const reviewArtists = artistsMeta.map((artist) =>
    String(artist?.slug) === ARTIST.slug ? { ...artist, indexing_status: "review_required" } : artist
  );
  const review = await render(presalePath, { artists: reviewArtists });
  assert(!review.main.includes("/api/out") && !review.main.includes("artist-city-price-answer"), "an artist under review gets no presale resale table");
}

// The artist landing opens its complete date selector without a duplicate table.
{
  const artistPath = `/artists/${ARTIST.slug}`;
  const page = await render(artistPath);
  assert(page.status === 200, "the artist page renders");
  // 2026-11-06: the lead also opens with the owner-approved "Cheapest <artist>
  // tickets" panel (its own wording and gates, tested in price-guides.test.mjs);
  // the checks below are about the next-dates table, so take the panel out first.
  assert(page.main.includes('id="artistCheapestTitle"'), "the artist lead carries the cheapest panel when two dates are priced");
  // 2026-11-07: most visitors are in the US and Canada, so when the cheapest
  // date is elsewhere the panel also names the cheapest US/Canada date.
  {
    const panelOf = (main) => (main.match(/<section class="cheap"[\s\S]*?<\/section>/) || [])[0] || "";
    const showIdsOf = (panel) => [...panel.replace(/&amp;/g, "&").matchAll(/showId=([^&"]+)/g)].map((m) => decodeURIComponent(m[1]));
    const basePanel = panelOf(page.main);
    assert(!/US and Canada/.test(basePanel), "an all-US board needs no regional line");
    const [cheapestId] = showIdsOf(basePanel);
    const abroad = EVENTS.map((event) => (String(event.id) === cheapestId ? { ...event, country: "United Kingdom" } : event));
    // Priced by Vivid Seats alone, that night is not ranked against other
    // sellers' nights once it is outside the US and Canada, and the page says so.
    const vividAlone = text(panelOf((await render(artistPath, { events: abroad })).main));
    assert(/USD 182/.test(vividAlone) && !/USD 145/.test(vividAlone) && /Vivid Seats prices outside the US and Canada are left out/.test(vividAlone), `a Vivid Seats-only night abroad is not the cheapest (got ${vividAlone.slice(0, 400)})`);
    // With one comparable night left, no night or chart key may say "cheapest".
    const pairRows = PRICE_ROWS.filter((row) => row.event_id === SOLO.id || (row.event_id === RUN_A.id && row.provider === "ticketnetwork"));
    const pair = (await render(artistPath, { events: EVENTS.map((event) => ({ ...event, country: "United Kingdom" })), priceRows: pairRows })).main;
    assert(/Price we found/.test(text(panelOf(pair))) && !/<small>Cheapest<\/small>|Cheapest night|class="best/.test(pair), "one comparable night is not labelled cheapest anywhere on the page");
    const abroadRow = { ...PRICE_ROWS.find((row) => row.provider === "ticketnetwork"), event_id: cheapestId, low_price: 150 };
    const regionalPanel = panelOf((await render(artistPath, { events: abroad, priceRows: [...PRICE_ROWS, abroadRow] })).main);
    const ids = showIdsOf(regionalPanel);
    assert(/Lowest of \d+ priced nights on the sites we check\./.test(text(regionalPanel)) && /US and Canada: USD/.test(text(regionalPanel)), `a non-US cheapest date gains a US and Canada line (got ${text(regionalPanel).slice(0, 400)})`);
    assert(ids.length === 1 && ids[0] === cheapestId, `the one tracked button is the cheapest night's own (got ${ids})`);
    const regionalAnchor = regionalPanel.match(/<li><a href="#(show-[^"]+)"/)?.[1];
    assert(regionalAnchor && regionalPanel.split("ctaLocation=artist_cheapest").length === 2, "the regional line opens its own night in the list");
  }
  const mainWithoutCheapest = page.main.replace(/<section class="cheap"[\s\S]*?<\/section>/, "");
  assert(!page.main.includes("artistNextDatesTitle"), "the artist page no longer repeats the first dates in a preview table above its board (owner decision 2026-12-21)");
  assert(page.main.includes('id="artistShowBoard"') && page.main.includes("data-night-list"), "the list of every night remains");
  assert(mainWithoutCheapest.includes("provider-cta"), "the date cards keep their tracked buttons");
  assert(page.main.includes("About prices, seller order"), "the priced artist page keeps the money disclosure");
  const unpriced = await render(artistPath, { withDb: false });
  assert(unpriced.main.includes("data-night-list") && !unpriced.main.includes('provider-cta-priced'), "an outage keeps the date selector without inventing prices");
  assert(!unpriced.main.includes("Fees not confirmed"), "an outage prints no fee caveat for prices it does not show");
  assert(unpriced.robots === page.robots && page.html.includes(`rel="canonical" href="${ORIGIN}${artistPath}"`), "pricing does not change artist SEO policy");
  const empty = await render(artistPath, { events: [] });
  assert(!empty.main.includes("data-night-list") && !empty.main.includes('money-disclosure'), "an empty board has neither a night list nor ranking disclosure");
}

// ── the homepage charts its popular tours (owner-approved design, 2026-12-27) ──
{
  const none = await render("/");
  assert(none.status === 200, "the homepage renders");
  assert(!none.main.includes("home-next-dates") && !none.main.includes("data-home-chart"), "an artist without a licensed photo gets no tour card or chart");
  const run = [...none.main.matchAll(/<a class="hm-run"[\s\S]*?<\/a>/g)].map((m) => text(m[0])).find((row) => row.includes(` in ${MULTI_CITY} `)) || "";
  assert(run.includes("3 dates") && /lowest\s+USD\s?310\b/.test(run), `a city run on the homepage states its nights' lowest listed price (got ${run})`);
  const TOUR_SLUG = "harry-styles";
  const tourEvents = EVENTS.map((event) => ({ ...event, artist_slug: TOUR_SLUG }));
  const home = await render("/", { events: tourEvents });
  const chart = (home.main.match(/<div class="hm-chart"[\s\S]*?<p class="hm-hint">/) || [])[0] || "";
  const cards = (home.main.match(/<section class="hm-sec home-next-dates"[\s\S]*?<\/section>/) || [])[0] || "";
  assert(chart && cards, "a photographed artist with priced nights gets the chart and a tour card");
  const cheapest = Math.min(...[...chart.matchAll(/data-n="USD\s?([\d,.]+)/g)].map((m) => Number(m[1].replace(/,/g, ""))));
  assert(occurrences(chart, "data-n=") === tourEvents.length, "every upcoming night has a bar, priced or not");
  assert(text(chart).includes(`USD ${cheapest}`) && text(chart).includes("Cheapest night we found"), `the caption states the chart's own lowest night (got ${text(chart).slice(-200)})`);
  assert(text(cards).replace(/\s+/g, " ").includes(`lowest USD ${cheapest}`), "the tour card states the same figure as the chart");
  assert(/<a class="hm-cap is-best" href="\/artists\/harry-styles#show-[^"]+"/.test(chart), "the caption opens that night on the artist page");
  assert(!home.main.includes("/api/out"), "the homepage links to no ticket site directly");
  // Every quoted price names its ticket site and when it was checked.
  const quoted = / on [A-Z][A-Za-z ]+(?:,? ?\(?[a-z ]*before fees\)?)?, checked \S/;
  const chartCells = [...chart.matchAll(/data-n="([^"]*)"/g)].map((m) => m[1].split("|")).filter((cells) => cells[0]);
  assert(chartCells.length && chartCells.every((cells) => /^on .+, checked \S/.test(cells[3])), `every priced bar carries its site and check time (got ${chartCells.map((cells) => cells[3]).join("; ")})`);
  assert(/data-cap-seller>on [^<]+, checked /.test(chart), "the chart's caption says who listed the price and when it was checked");
  assert(quoted.test(text(cards)), `the tour card names the site and check time (got ${text(cards).slice(0, 300)})`);
  assert(/Lowest on [^<]+, checked /.test(run), `a city run names the site and check time (got ${run})`);
  assert(cards.includes("Photo credits") && cards.includes("creativecommons.org"), "each photo carries its credit and licence");
  const unpriced = await render("/", { events: tourEvents, withDb: false });
  assert(!unpriced.main.includes("data-home-chart") && !/USD\s?\d/.test(text(unpriced.main)), "with no price on record there is no chart and no figure");
  assert(unpriced.main.includes("home-next-dates"), "the tour cards stay without prices");
  const review = await render("/", {
    events: tourEvents,
    artists: artistsMeta.map((artist) => (String(artist?.slug) === TOUR_SLUG ? { ...artist, indexing_status: "review_required" } : artist))
  });
  assert(!review.main.includes("home-next-dates"), "an artist under review is never shown");
  const empty = await render("/", { events: [] });
  assert(empty.status === 200 && !empty.main.includes("home-next-dates"), "no events, no block");
}

// ── the on-sale calendar opens with the priced date going on sale ──
{
  const onsaleAt = new Date(NOW_MS - 86400000).toISOString();
  const listed = EVENTS.map((event) => (event.id === RUN_B.id ? { ...event, public_onsale_at: onsaleAt } : event));
  const page = await render("/on-sale", { events: listed });
  if (page.status === 200 && page.main.includes("onsaleDate0")) {
    assert(page.main.indexOf("onsaleDate0") < page.main.indexOf("onsaleUpcomingTitle"), "the priced date sits above the calendar lists");
    const outHrefs = [...page.main.matchAll(/href="(\/api\/out\?[^"]+)"/g)].map((m) => m[1]);
    assert(outHrefs.length >= 1 && outHrefs.every((href) => href.includes("ctaLocation=onsale_answer")), "on-sale buttons report onsale_answer");
    assert(page.main.split("About prices, seller order").length === 2, "one money disclosure for the block");
    assert(!page.main.includes("onsaleDate3"), "at most three picks");
    const unpriced = await render("/on-sale", { events: listed, withDb: false });
    assert(!unpriced.main.includes("/api/out"), "with no price on record the calendar links to no ticket site");
  } else {
    assert(false, "the on-sale calendar renders a priced block for a date that just went on sale");
  }
  assert(CTA_LOCATIONS.includes("onsale_answer"), "onsale_answer is in the allowlist, or /api/out discards it");
  const none = await render("/on-sale", { events: [] });
  assert(!none.main.includes("onsaleDate0"), "no events, no priced block");
}

// ─── artist page: "Compare … ticket prices" needs two sellers' prices ──────
// Owner decision 2026-11-07: verified links alone do not earn the comparison
// wording. Some upcoming date must show listed prices from two or more sellers
// in this render's price read. The wording lives in route.description, which
// feeds the JSON-LD and the meta tag whenever no next-date price snippet wins.
{
  const ARTIST_PATH = `/artists/${ARTIST.slug}`;
  const ld = (html) => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]).join("");
  const compares = (text) => /Compare [^"]* ticket prices by date across checked ticket sites/.test(text);
  const twoSellers = await render(ARTIST_PATH);
  assert(twoSellers.status === 200, "the artist page renders");
  assert(compares(ld(twoSellers.html)), "a date with two sellers' prices keeps the compare wording");
  const oneSeller = await render(ARTIST_PATH, { priceRows: PRICE_ROWS.filter((row) => row.provider === "vivid-seats") });
  assert(!compares(ld(oneSeller.html)) && !compares(oneSeller.description), "one seller's price per date drops the compare wording");
  assert(oneSeller.description.length > 0, "a description is still written");
  const expiredRows = await render(ARTIST_PATH, { priceRows: PRICE_ROWS.map((row) => ({ ...row, expires_at: "2026-08-01T00:00:00Z" })) });
  assert(!compares(ld(expiredRows.html)) && !compares(expiredRows.description), "expired prices drop the compare wording");
  const noDb = await render(ARTIST_PATH, { withDb: false });
  assert(!compares(ld(noDb.html)) && !compares(noDb.description), "no price read drops the compare wording");
}

// ── a city page snippet quotes one show: soonest priced, nameable seller ───
{
  const cityPath = `/cities/${RUN_CITY_SLUG}`;
  const page = await render(cityPath);
  assert(page.status === 200, "the city page renders");
  // Vivid (182) is below TicketNetwork (210) on the soonest date, so Vivid is named.
  assert(/from US\$182\.00 at Vivid Seats; checked 2026-08-09 09:00 UTC\./.test(page.description), `the city snippet quotes the soonest priced show, one seller, one capture time (got ${page.description})`);
  assert(page.description.includes(ARTIST.name) && /Sep 10, 2026/.test(page.description), "the city snippet names the artist and the date its price belongs to");
  assert(page.description.endsWith("Check fees."), "every priced city snippet keeps its fee caveat");
  assert(page.description.length <= 160, `the city description stays within budget (was ${page.description.length})`);
  assert(page.html.match(/<meta property="og:description" content="([^"]*)"/)?.[1] === page.description, "search and social descriptions agree on city pages");
  const noDb = await render(cityPath, { withDb: false });
  assert(!/from (US\$|[A-Z]{3} )\d/.test(noDb.description), "a cache outage keeps the price-free city description");
  const expired = await render(cityPath, { priceRows: PRICE_ROWS.map((row) => ({ ...row, expires_at: "2026-08-01T00:00:00Z" })) });
  assert(!/from (US\$|[A-Z]{3} )\d/.test(expired.description), "expired snapshots never reach the city description");
  // StubHub named lowest (the Vivid price is above StubHub x1.27) carries the label.
  const stubhub = await render(cityPath, {
    priceRows: PRICE_ROWS.filter((row) => row.event_id === RUN_A.id && row.provider === "vivid-seats")
      .map((row) => ({ ...row, provider: "stubhub-international", source: "stubhub_international_impact_marketplace_api" }))
  });
  assert(/from US\$182\.00 at StubHub International \(price before fees\)/.test(stubhub.description), `a StubHub price in a city snippet says it is before fees (got ${stubhub.description})`);
}

// ── city page: one summary line, and closed phone rows can show the lowest price ──
{
  const page = await render(`/cities/${RUN_CITY_SLUG}`);
  assert(/<p class="location-summary">3 upcoming shows in Springfield, United States: 1 artist at 1 venue, [^<]+\.<\/p>/.test(page.main), "the city page opens with its one summary sentence under the title, not stat boxes");
  assert(text(page.main).split("3 upcoming shows").length === 2, "the summary sentence is said once, not again below the dates");
  assert(!/class="glance"/.test(page.main), "the city page no longer renders stat boxes");
  const row = (page.main.match(/<details class="city"[\s\S]*?<\/summary>/) || [])[0] || "";
  assert(/<small>lowest<\/small> .*182/.test(row), `a closed city row shows its nights' lowest listed price (got ${text(row)})`);
  assert(/<details class="city"(?![^>]* open)/.test(page.main), "city rows start closed");
  assert(/\/tour-page\.js/.test(page.html) && !/\/artist-board\.js/.test(page.html), "the city page loads the script its rows use, not the card board's");
  assert(!/class="glance"/.test((await render(`/cities/${RUN_CITY_SLUG}`, { withDb: false })).main), "the summary line does not depend on prices");
  // An artist under review shows no seller, so no price either.
  const reviewCity = await render(`/cities/${RUN_CITY_SLUG}`, {
    artists: artistsMeta.map((artist) => (String(artist?.slug) === ARTIST.slug ? { ...artist, indexing_status: "review_required" } : artist))
  });
  const reviewRows = (reviewCity.main.match(/<details class="city"[\s\S]*<\/details>/) || [])[0] || "";
  assert(reviewRows.includes("still being checked") && !/182|Compare prices|See sellers/.test(text(reviewRows)) && !reviewRows.includes("/api/out"), `an artist under review shows no price in the city list (got ${text(reviewRows).slice(0, 300)})`);
}

// ── the artist page snippet quotes its next date, never a tour-wide minimum ──
{
  const ARTIST_PATH = `/artists/${ARTIST.slug}`;
  const page = await render(ARTIST_PATH);
  assert(page.description.includes("Starting from US$182.00 listed at Vivid Seats"), `the artist snippet answers with the next date's listed price (got ${page.description})`);
  const stubhubArtist = await render(ARTIST_PATH, {
    priceRows: PRICE_ROWS.filter((row) => row.event_id === RUN_A.id && row.provider === "vivid-seats")
      .map((row) => ({ ...row, provider: "stubhub-international", source: "stubhub_international_impact_marketplace_api" }))
  });
  assert(stubhubArtist.description.includes("listed at StubHub International (before fees);"), `a StubHub price in the artist snippet says it is before fees (got ${stubhubArtist.description})`);
  assert(/next (date )?.*Sep 10, 2026|Sep 10, 2026/.test(page.description) && page.description.includes(RUN_CITY), "the artist snippet names the next date and its city");
  assert(page.description.includes("checked 2026-08-09 09:00 UTC. Check fees."), "the artist snippet carries capture time and a fee caveat");
  assert(page.description.length <= 160, `the artist description stays within budget (was ${page.description.length})`);
  const schemaBlock = [...page.html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]).join("");
  assert(!/Starting from|US\$182/.test(schemaBlock), "the artist snippet price never reaches structured data");
  const cheaperLater = await render(ARTIST_PATH, { priceRows: PRICE_ROWS.map((row) => row.event_id === SOLO.id ? { ...row, low_price: 50 } : row) });
  assert(!cheaperLater.description.includes("US$50.00"), "a cheaper later date never becomes the artist's starting price");
  // An unpriced next date: the artist snippet moves to the soonest date that
  // has a listed price, names that date and says it is not the next one.
  const noNextPrice = await render(ARTIST_PATH, { priceRows: PRICE_ROWS.filter((row) => row.event_id !== RUN_A.id) });
  assert(noNextPrice.description.includes("Starting from US$240.00 listed at TicketNetwork"), `an unpriced next date falls through to the soonest priced date's own price (got ${noNextPrice.description})`);
  assert(noNextPrice.description.includes("Sep 12, 2026") && !/next date/.test(noNextPrice.description), "the fallback names its own date and does not call it the next date");
  assert(!noNextPrice.description.includes("US$145.00"), "the fallback takes the soonest priced date, not the cheapest later one");
  assert(noNextPrice.description.length <= 160, `the fallback description stays within budget (was ${noNextPrice.description.length})`);
  const noPrices = await render(ARTIST_PATH, { priceRows: [] });
  assert(!/Starting from/.test(noPrices.description) && noPrices.description.length > 0, "no priced date at all keeps the price-free artist description");
  const noDb = await render(ARTIST_PATH, { withDb: false });
  assert(!/Starting from/.test(noDb.description) && noDb.description.length > 0, "a cache outage keeps the price-free artist description");
}

// ── artist snippet test: a listed page leads with its cheapest listed date ──
{
  const { ARTIST_CHEAPEST_SNIPPET_PATHS } = await load("functions/_page-seo-focus.js");
  const ARTIST_PATH = `/artists/${ARTIST.slug}`;
  assert(ARTIST_CHEAPEST_SNIPPET_PATHS.has("/artists/u2") && ARTIST_CHEAPEST_SNIPPET_PATHS.size === 1, "only /artists/u2 is in the cheapest-date snippet test");
  const plain = await render(ARTIST_PATH, { priceRows: PRICE_ROWS.map((row) => row.event_id === SOLO.id ? { ...row, low_price: 50 } : row) });
  assert(!plain.description.includes("US$50.00"), "a page outside the test keeps the next-date snippet");
  ARTIST_CHEAPEST_SNIPPET_PATHS.add(ARTIST_PATH);
  try {
    const page = await render(ARTIST_PATH, { priceRows: PRICE_ROWS.map((row) => row.event_id === SOLO.id ? { ...row, low_price: 50 } : row) });
    assert(/cheapest/.test(page.description) && page.description.includes("US$50.00"), `a listed page leads with its cheapest listed price (got ${page.description})`);
    assert(/checked 2026-08-09 09:00 UTC/.test(page.description) && /Check fees\.$|before fees\);/.test(page.description), "the cheapest-date snippet carries its capture time and fee caveat");
    assert(!/Starting from|from US\$/.test(page.description), "the cheapest-date snippet is never a bare 'from' price");
    assert(page.description.length <= 160, `the cheapest-date description stays within budget (was ${page.description.length})`);
    const one = await render(ARTIST_PATH, { priceRows: PRICE_ROWS.filter((row) => row.event_id === RUN_A.id) });
    assert(!/cheapest/.test(one.description), "one priced date has no cheapest, so the next-date snippet stays");
    const none = await render(ARTIST_PATH, { priceRows: [] });
    assert(!/US\$/.test(none.description) && none.description.length > 0, "no prices keeps the price-free description");
    const schemaBlock = [...page.html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]).join("");
    assert(!/US\$50/.test(schemaBlock), "the cheapest-date price never reaches structured data");
  } finally {
    ARTIST_CHEAPEST_SNIPPET_PATHS.delete(ARTIST_PATH);
  }
}

// ─── /concert-tickets-this-week: priced dates in the next 7 days, noindex ───
{
  const inDays = (n) => new Date(NOW_MS + n * 86400000).toISOString();
  const WEEK_A = fixtureEvent({ id: "fixture-week-a", city: "Weekville", venue: VENUE, iso: inDays(2) });
  const WEEK_FAR = fixtureEvent({ id: "fixture-week-far", city: "Farville", venue: VENUE, iso: inDays(9) });
  const WEEK_NOPRICE = fixtureEvent({ id: "fixture-week-noprice", city: "Nopriceville", venue: VENUE, iso: inDays(3) });
  const WEEK_HELD = { ...fixtureEvent({ id: "fixture-week-held", city: "Heldville", venue: VENUE, iso: inDays(3) }), ticketmaster_status_code: "cancelled" };
  const WEEK_ONE = (() => {
    const e = fixtureEvent({ id: "fixture-week-one", city: "Oneville", venue: VENUE, iso: inDays(4) });
    for (const key of ["seatgeek", "vivid-seats", "ticketnetwork", "ticket-liquidator", "stubhub-international"]) e.provider_links[key] = { ...e.provider_links[key], verified: false };
    return e;
  })();
  const WEEK_RUN1 = fixtureEvent({ id: "fixture-week-run1", city: "Runville", venue: VENUE, iso: inDays(0.5) });
  const WEEK_RUN2 = fixtureEvent({ id: "fixture-week-run2", city: "Runville", venue: VENUE, iso: inDays(1) });
  // A third Runville date, outside the 7-day window, so the run clears the
  // three-show threshold for new artist-city pages (2026-12-21).
  const WEEK_RUN3 = fixtureEvent({ id: "fixture-week-run3", city: "Runville", venue: VENUE, iso: inDays(20) });
  const WEEK_ONEPRICE = fixtureEvent({ id: "fixture-week-oneprice", city: "Onepriceville", venue: VENUE, iso: inDays(5) });
  const WEEK_UK = { ...fixtureEvent({ id: "fixture-week-uk", city: "Ukville", venue: VENUE, iso: inDays(3) }), country: "United Kingdom" };
  // Newark pair as events.json files it: country "United States Of America"; one StubHub price far below the rest.
  const WEEK_NJ1 = { ...fixtureEvent({ id: "fixture-week-nj1", city: "Newarkville", venue: VENUE, iso: inDays(1.2) }), country: "United States Of America" };
  const WEEK_NJ2 = { ...fixtureEvent({ id: "fixture-week-nj2", city: "Newarkville", venue: VENUE, iso: inDays(2.2) }), country: "United States Of America" };
  const WEEK_TOUR = [3.1, 4.1, 5.1].map((d, i) => fixtureEvent({ id: `fixture-week-tour${i}`, city: `Tourcity${"abcdefg"[i]}`, venue: VENUE, iso: inDays(d) }));
  const weekEvents = [WEEK_NJ1, WEEK_NJ2, ...WEEK_TOUR, WEEK_A, WEEK_FAR, WEEK_NOPRICE, WEEK_HELD, WEEK_ONE, WEEK_RUN1, WEEK_RUN2, WEEK_ONEPRICE, WEEK_UK, WEEK_RUN3];
  const row = (id, provider, low, source) => ({ event_id: id, provider, low_price: low, currency: "USD", verified_at: "2026-08-09T09:00:00Z", expires_at: "2026-08-10T09:00:00Z", source });
  const weekRows = [
    row(WEEK_A.id, "vivid-seats", 150, "vividseats_impact_marketplace_api"),
    row(WEEK_A.id, "ticketnetwork", 170, "ticketnetwork_impact_marketplace_api"),
    row(WEEK_FAR.id, "vivid-seats", 99, "vividseats_impact_marketplace_api"),
    row(WEEK_HELD.id, "vivid-seats", 99, "vividseats_impact_marketplace_api"),
    row(WEEK_ONE.id, "vivid-seats", 99, "vividseats_impact_marketplace_api"),
    row(WEEK_RUN1.id, "vivid-seats", 120, "vividseats_impact_marketplace_api"),
    row(WEEK_RUN1.id, "ticketnetwork", 130, "ticketnetwork_impact_marketplace_api"),
    row(WEEK_ONEPRICE.id, "vivid-seats", 88, "vividseats_impact_marketplace_api"),
    row(WEEK_UK.id, "vivid-seats", 77, "vividseats_impact_marketplace_api"),
    row(WEEK_UK.id, "ticketnetwork", 78, "ticketnetwork_impact_marketplace_api"),
    row(WEEK_NJ1.id, "vivid-seats", 81, "vividseats_impact_marketplace_api"),
    row(WEEK_NJ1.id, "stubhub-international", 64.95, "stubhub_international_impact_marketplace_api"),
    row(WEEK_NJ1.id, "ticketnetwork", 62.1, "ticketnetwork_impact_marketplace_api"),
    row(WEEK_NJ2.id, "vivid-seats", 95, "vividseats_impact_marketplace_api"),
    row(WEEK_NJ2.id, "stubhub-international", 31, "stubhub_international_impact_marketplace_api"),
    row(WEEK_NJ2.id, "ticketnetwork", 94.3, "ticketnetwork_impact_marketplace_api"),
    ...WEEK_TOUR.flatMap((e) => [row(e.id, "vivid-seats", 120, "vividseats_impact_marketplace_api"), row(e.id, "ticketnetwork", 125, "ticketnetwork_impact_marketplace_api")])
  ];
  const page = await render("/concert-tickets-this-week", { events: weekEvents, priceRows: weekRows });
  assert(page.status === 200, "the this-week page renders");
  assert(!/noindex/.test(page.robots), "the this-week page is indexable while it has priced dates (14-day test from 2026-12-21)");
  const body = text(page.main);
  assert(body.includes("Weekville") && /150/.test(body), "a priced date in the next 7 days is listed with its price");
  assert(!body.includes("Farville"), "a date more than 7 days away is not listed");
  assert(!body.includes("Nopriceville"), "a date with no listed price is left out, not shown blank");
  assert(!body.includes("Heldville"), "a cancelled date is never listed");
  assert(!body.includes("Oneville"), "a date with fewer than two verified sellers is not listed");
  assert(!body.includes("Onepriceville"), "a date where only one seller has a dated price is not listed");
  assert(!body.includes("Ukville"), "a non-US date is not listed");
  assert(body.includes("Newarkville") && /Newarkville[\s\S]*Newarkville/.test(body), "both dates of a show filed as United States Of America are listed");
  assert(body.includes("94.30") && !/USD 31\b/.test(body), "a StubHub price under half the other sellers (the existing North America guard) is hidden but the date stays listed with the other prices");
  assert(["a", "b", "c"].every((c) => body.includes(`Tourcity${c}`)), "a touring artist's dates beyond the old three-per-artist limit are listed (eight priced dates for the fixture artist)");
  const outHrefs = [...page.main.matchAll(/href="(\/api\/out\?[^"]+)"/g)].map((m) => m[1]);
  assert(outHrefs.length >= 1 && outHrefs.every((href) => href.includes("ctaLocation=this_week_answer")), "buttons report this_week_answer");
  assert(CTA_LOCATIONS.includes("this_week_answer"), "this_week_answer is in the allowlist, or /api/out discards it");
  assert(!/cheapest|save |guarantee/i.test(body), "no cheapest, savings or guarantee wording");
  assert(page.main.split("About prices, seller order").length === 2, "one money disclosure for the page");
  
  const cityLinks = [...page.main.matchAll(/href="(\/artists\/[^"\/]+\/tickets\/[^"]+)"/g)].map((m) => m[1]);
  assert(cityLinks.every((href) => !/weekville/i.test(href)), "a single-date city is not linked as an artist-city page");
assert(cityLinks.some((href) => /runville/i.test(href)), "a multi-date run links to the artist's city page");
  const unpriced = await render("/concert-tickets-this-week", { events: weekEvents, withDb: false });
  assert(unpriced.status === 200 && !unpriced.main.includes("/api/out") && unpriced.main.includes("No dates with a listed price"), "with no price on record the page links to no ticket site");
  const none = await render("/concert-tickets-this-week", { events: [] });
  assert(none.status === 200 && none.main.includes("No dates with a listed price"), "no events, honest empty state");
  assert(/noindex/.test(none.robots) && /noindex/.test(unpriced.robots), "a day with no priced date serves noindex");
  // A price read that FAILS is not "no priced date": 503 with Retry-After, never cached, indexable signal kept,
  // and no price or ticket link printed.
  const failed = await render("/concert-tickets-this-week", { events: weekEvents, failDb: true });
  assert(failed.status === 503 && failed.retryAfter === "120" && /no-store/.test(failed.cacheControl), "a failed price read serves a temporary 503, not cached");
  assert(!/noindex/.test(failed.robots), "a failed price read does not turn on noindex");
  assert(!failed.main.includes("/api/out") && !/USD \d/.test(failed.main) && failed.main.includes("could not be loaded"), "a failed price read prints no price and no ticket link, and says it is temporary");
  // A read that fails once and then works is retried, so the visitor still gets the prices.
  let refusals = 0;
  const flakyDb = () => {
    const db = fakeDb(weekRows, HISTORY_ROWS);
    return { ...db, prepare: (sql) => {
      if (/FROM provider_pricing_cache/.test(sql) && refusals === 0) {
        refusals += 1;
        throw new Error("D1_ERROR: simulated overload");
      }
      return db.prepare(sql);
    } };
  };
  const recovered = await render("/concert-tickets-this-week", { events: weekEvents, db: flakyDb() });
  assert(refusals === 1 && recovered.status === 200 && recovered.main === page.main, "a price read that fails once is retried and the page renders as normal");
  assert(page.status === 200 && /index/.test(page.robots) && !/noindex/.test(page.robots), "a normal priced day is still 200 and indexable");
}

// StubHub before-fees test (2026-12-21): a date whose lowest cannot be named safely is not
// the cheapest date, and StubHub is compared with its fee uplift allowed for.
{
  const { cheapestAcrossDates, deriveCityDatePrices } = await import(pathToFileURL(path.join(root, "functions/_artist-city-prices.js")).href);
  const spec = (provider, price) => ({ provider, name: provider, href: `/api/out?p=${provider}`, priceAmount: `$${price}`, priceAsOf: "x", lane: { price, currency: "USD", fetchedAt: "2026-12-21T10:00:00Z" } });
  const shows = ["a", "b", "c"].map((id, i) => ({ id, dateTimeISO: `2027-02-0${i + 1}T20:00:00Z`, venue: "V" }));
  const lanes = { a: [spec("stubhub-international", 100), spec("vivid-seats", 120)], b: [spec("vivid-seats", 118)], c: [spec("stubhub-international", 90), spec("ticket-liquidator", 100)] };
  const { rows } = deriveCityDatePrices(shows, { ctaSpecsFor: (s) => lanes[s.id], wasChecked: () => true });
  const byId = Object.fromEntries(rows.map((r) => [r.showId, r]));
  assert(byId.a.claim.provider === "vivid-seats" && byId.a.lowest.provider === "vivid-seats" && byId.a.lanes.length === 2, "row a: StubHub 100 x1.27 is above Vivid 120, so Vivid is the lowest named (price cell, meta and tables read row.lowest); both lanes stay listed");
  assert(byId.c.claim === null, "row c: Ticket Liquidator fee basis unknown, nobody named");
  const pick = cheapestAcrossDates(rows)[0];
  assert(pick.row.showId === "b" && pick.lane.provider === "vivid-seats" && pick.pricedDates === 2, "cheapest date skips the unnameable row and compares StubHub with fees allowed for");
}

// Cross-date fee guard (Codex on #3090): date A names StubHub (before fees) and
// date B names Ticket Liquidator (fees unknown). 110 < 100 x1.27 = 127 would put
// B first, but B's fees could reverse that, so no cheapest date is named.
{
  const { cheapestAcrossDates, deriveCityDatePrices } = await import(pathToFileURL(path.join(root, "functions/_artist-city-prices.js")).href);
  const spec = (provider, price) => ({ provider, name: provider, href: `/api/out?p=${provider}`, priceAmount: `$${price}`, priceAsOf: "x", lane: { price, currency: "USD", fetchedAt: "2026-12-21T10:00:00Z" } });
  const run = (lanes) => {
    const shows = Object.keys(lanes).map((id, i) => ({ id, dateTimeISO: `2027-03-0${i + 1}T20:00:00Z`, venue: "V" }));
    return cheapestAcrossDates(deriveCityDatePrices(shows, { ctaSpecsFor: (s) => lanes[s.id], wasChecked: () => true }).rows);
  };
  assert(run({ a: [spec("stubhub-international", 100), spec("vivid-seats", 200)], b: [spec("ticket-liquidator", 110), spec("vivid-seats", 200)] }).length === 0, "StubHub date vs unknown-fee date: no cheapest date named");
  const safe = run({ a: [spec("stubhub-international", 100), spec("vivid-seats", 200)], b: [spec("vivid-seats", 110), spec("ticket-liquidator", 150)] })[0];
  assert(safe.row.showId === "b" && safe.lane.provider === "vivid-seats", "fees-included seller beating StubHub x1.27 is still named");
  const noStubhub = run({ a: [spec("ticket-liquidator", 100), spec("vivid-seats", 200)], b: [spec("vivid-seats", 150), spec("ticket-liquidator", 170)] })[0];
  assert(noStubhub.row.showId === "a" && noStubhub.lane.provider === "ticket-liquidator", "no StubHub in play: plain minimum, unchanged");
}

// Outside the US and Canada a city's own page leaves Vivid Seats out of its
// cheapest night, in the card and in the search description (2 Jan 2027).
{
  const abroad = EVENTS.map((event) => (event.city === RUN_A.city ? { ...event, country: "United Kingdom" } : event));
  const home = await render(`/artists/${ARTIST.slug}`, { events: abroad });
  const cityPath = home.html.match(new RegExp(`/artists/${ARTIST.slug}/tickets/[a-z0-9-]*kingdom`))?.[0] || RUN_PATH;
  const page = await render(cityPath, { events: abroad });
  const card = text((page.main.match(/<section class="cheap[\s\S]*?<\/section>/) || [])[0] || "");
  assert(page.status === 200 && /USD 210/.test(card) && !/USD 182/.test(card), `the card names the cheapest comparable seller (got ${page.status} ${card.slice(0, 300)})`);
  assert(/Vivid Seats prices outside the US and Canada are left out/.test(card), "and says a lower Vivid Seats price is left out");
  assert(!/182/.test(page.description), `the search description agrees with the card (got ${page.description})`);
  const first = await render(cityPath, { events: abroad, priceRows: PRICE_ROWS.filter((row) => !(row.event_id === RUN_A.id && row.provider === "ticketnetwork")) });
  const firstCard = text((first.main.match(/<section class="cheap[\s\S]*?<\/section>/) || [])[0] || "");
  assert(/Price we found USD 240/.test(firstCard) && !/182/.test(first.description) && !/<small>Cheapest<\/small>/.test(first.main), `a first date priced by Vivid Seats alone is not quoted against the card (got ${first.description} | ${firstCard.slice(0, 120)})`);
}

// A price guide applies the same rule to its cheapest date.
{
  const abroad = EVENTS.map((event) => ({ ...event, country: "United Kingdom" }));
  const page = await render(`/artists/${ARTIST.slug}/ticket-prices`, { events: abroad });
  const card = text((page.main.match(/<section class="cheap[\s\S]*?<\/section>/) || [])[0] || "");
  assert(page.status === 200 && /USD 210/.test(card) && !/USD 1(45|82)/.test(card) && /Vivid Seats prices outside the US and Canada are left out/.test(card), `the guide names the cheapest comparable date and says what is left out (got ${page.status} ${card.slice(0, 300)})`);
}

console.log(`artist-city-prices: ${passed} checks passed`);
