// Tests for how a show card explains its price, or the lack of one.
//
// Covers the 2026-09-24 Phase 1 changes (launch-readiness audit, PR #1125, §1):
//   - city pages query the price cache, so their cards print snapshots the way
//     venue and artist pages already did;
//   - a card with no price says why: the lanes and time of the last recorded
//     check, or that the date is not matched on any price-supplying site;
//   - a check older than the quote window is not quoted;
//   - a failed cache read renders the unchecked (silent) state instead of
//     claiming no snapshot exists;
//   - the writers' price-check SQL (scripts/lib/price-checks.mjs).
//
// Renders real routes through the middleware with a fake D1, like
// artist-city-prices.test.mjs, because the crawl-based audits run without a
// DEMAND_DB binding and never see a priced card.

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ORIGIN = "https://tourticketcompare.com";

let passed = 0;
function assert(condition, message) {
  if (!condition) throw new Error(`price-notes: ${message}`);
  passed += 1;
}

const NOW_ISO = "2026-08-09T12:00:00Z";
const NOW_MS = Date.parse(NOW_ISO);
Date.now = () => NOW_MS;

const read = (relativePath) => fs.readFile(path.join(root, relativePath), "utf8");
const load = (relativePath) => import(pathToFileURL(path.join(root, relativePath)));

const middlewareModule = await load("functions/_middleware.js");
const { buildPriceChecksSql, PRICE_CHECKS_SCHEMA_SQL } = await load("scripts/lib/price-checks.mjs");

// ─── part 1: the writers' SQL ───────────────────────────────────────────────

{
  assert(buildPriceChecksSql([], NOW_ISO) === "", "nothing to record writes nothing");
  const sql = buildPriceChecksSql(
    [
      { event_id: "e1", provider: "vivid-seats", outcome: "priced" },
      { event_id: "o'brien", provider: "ticketnetwork", outcome: "no_price" },
      { event_id: "e3", provider: "ticketnetwork", outcome: "made_up" }
    ],
    NOW_ISO
  );
  assert(sql.startsWith(PRICE_CHECKS_SCHEMA_SQL), "the SQL creates its own table idempotently");
  assert(/CREATE TABLE IF NOT EXISTS provider_price_checks/.test(sql), "the schema is IF NOT EXISTS");
  assert(/ON CONFLICT\(event_id, provider\) DO UPDATE/.test(sql), "a re-check upserts rather than duplicating");
  assert(sql.includes("'o''brien'"), "text values are SQL-escaped");
  assert(!sql.includes("e3"), "an unknown outcome is dropped rather than written");
  assert(!/DELETE|DROP/i.test(sql), "no destructive statements");
  const many = buildPriceChecksSql(
    Array.from({ length: 250 }, (_, i) => ({ event_id: `e${i}`, provider: "vivid-seats", outcome: "no_price" })),
    NOW_ISO
  );
  assert((many.match(/INSERT INTO provider_price_checks/g) || []).length === 3, "rows are chunked 100 per statement");
  let threw = false;
  try { buildPriceChecksSql([{ event_id: "e1", provider: "vivid-seats", outcome: "priced" }], "not-a-date"); } catch { threw = true; }
  assert(threw, "an invalid check time is refused, not written");
}

// ─── part 2: rendered routes ────────────────────────────────────────────────

const artistsMeta = JSON.parse(await read("public/data/artists.json"));
const catalog = JSON.parse(await read("public/data/catalog.json"));
const catalogSlugs = new Set((catalog?.artists || catalog || []).map((a) => String(a?.slug || "")));
const indexableArtist = artistsMeta.find(
  (artist) => artist?.indexing_status === "indexable_with_substantial_content" && catalogSlugs.has(String(artist.slug)) && artist.promotion_source !== "auto"
);
assert(Boolean(indexableArtist), "the fixture needs one editorially indexable artist");
const ARTIST = { slug: String(indexableArtist.slug), name: String(indexableArtist.name || indexableArtist.slug) };
const CITY = "Springfield";
const CITY_SLUG = "springfield-united-states";
const VENUE = "Fixture Arena";
const VENUE_SLUG = "fixture-arena-springfield";

// lanes: which of the three price-supplying lanes the date is mapped on.
function fixtureEvent(id, iso, { lanes = ["vivid-seats", "ticketnetwork", "stubhub-international"], seatgeek = true, onsaleAt = "" } = {}) {
  const tm = `https://www.ticketmaster.com/event/${id.toUpperCase()}`;
  const numeric = String(Math.abs([...id].reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 7)) % 9000000 + 1000000);
  const sg = `https://seatgeek.com/fixture-tickets/springfield-${numeric}/concert/${numeric}`;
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
    city: CITY,
    country: "United States",
    venue: VENUE,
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
    provider_links: {
      ticketmaster: { event_id: id.toUpperCase(), url: tm, verified: true, last_verified_at: "2026-08-01", availability_status: "on_sale" },
      seatgeek: { event_id: Number(numeric), url: sg, verified: true, last_verified_at: "2026-08-01", availability_status: "listed" }
    },
    verification_status: "human_verified"
  };
  if (!seatgeek) {
    event.seatgeek_url = "";
    delete event.provider_links.seatgeek;
  }
  if (onsaleAt) {
    event.status = "announced";
    event.public_onsale_at = onsaleAt;
  }
  for (const lane of lanes) {
    const [field, url] = urls[lane];
    event[field] = url;
    event.provider_links[lane] = { event_id: numeric, url, verified: true, last_verified_at: "2026-08-01", availability_status: "listed" };
  }
  return event;
}

const PRICED = fixtureEvent("fixture-priced", "2026-09-11T01:00:00Z");
const CHECKED = fixtureEvent("fixture-checked", "2026-09-12T01:00:00Z", { lanes: ["vivid-seats", "ticketnetwork"] });
const UNMAPPED = fixtureEvent("fixture-unmapped", "2026-09-13T01:00:00Z", { lanes: [] });
const UNCHECKED = fixtureEvent("fixture-unchecked", "2026-09-14T01:00:00Z", { lanes: ["vivid-seats"] });
const STALE_CHECK = fixtureEvent("fixture-stale-check", "2026-09-15T01:00:00Z", { lanes: ["ticketnetwork"] });
// Before the public on-sale: verified resale lanes render, Ticketmaster does not.
const PENDING_RESALE = fixtureEvent("fixture-pending-resale", "2026-09-16T01:00:00Z", { lanes: ["vivid-seats"], seatgeek: false, onsaleAt: "2026-08-20T15:00:00Z" });
const PENDING_BARE = fixtureEvent("fixture-pending-bare", "2026-09-17T01:00:00Z", { lanes: [], seatgeek: false, onsaleAt: "2026-08-20T15:00:00Z" });
const UK_USD = { ...fixtureEvent("fixture-uk-usd", "2026-09-18T19:00:00Z"), city: "London", country: "Great Britain", timezone: "Europe/London" };
const UK_GBP = { ...fixtureEvent("fixture-uk-gbp", "2026-09-19T19:00:00Z"), city: "London", country: "Great Britain", timezone: "Europe/London" };
// "Last seen" fallback (owner-approved 2026-11-03): an expired snapshot under
// 7 days old shows as a dated note, never as a price; older ones stay hidden,
// and a later no-price check outranks it.
const LAST_SEEN = fixtureEvent("fixture-last-seen", "2026-09-20T01:00:00Z", { lanes: ["vivid-seats", "ticketnetwork"] });
const TOO_OLD = fixtureEvent("fixture-too-old", "2026-09-21T01:00:00Z", { lanes: ["vivid-seats"] });
const SUPERSEDED = fixtureEvent("fixture-superseded", "2026-09-22T01:00:00Z", { lanes: ["vivid-seats"] });
const OUTLIER = fixtureEvent("fixture-outlier", "2026-09-23T01:00:00Z");
// Comparison honesty (owner-approved 2026-11-24): "Lowest listed" needs two
// fresh prices in one currency; mixed currencies and one stale lane get none.
const MIXED_CCY = fixtureEvent("fixture-mixed-ccy", "2026-09-24T01:00:00Z", { lanes: ["vivid-seats", "ticketnetwork"] });
const ONE_STALE = fixtureEvent("fixture-one-stale", "2026-09-25T01:00:00Z", { lanes: ["vivid-seats", "ticketnetwork"] });
const DECIMALS = fixtureEvent("fixture-decimals", "2026-09-26T01:00:00Z", { lanes: ["vivid-seats", "ticketnetwork"] });
const SH_LOW = fixtureEvent("fixture-stubhub-low", "2026-09-12T01:00:00Z", { lanes: ["vivid-seats", "stubhub-international"] });
// StubHub before-fees test (2026-12-21): 200 before fees is ~254 with fees, above Vivid's 240.
const SH_NOT_LOW = fixtureEvent("fixture-stubhub-not-low", "2026-09-12T03:00:00Z", { lanes: ["vivid-seats", "stubhub-international"] });
const EVENTS = [SH_NOT_LOW, SH_LOW, MIXED_CCY, ONE_STALE, DECIMALS, PRICED, CHECKED, UNMAPPED, UNCHECKED, STALE_CHECK, PENDING_RESALE, PENDING_BARE, UK_USD, UK_GBP, LAST_SEEN, TOO_OLD, SUPERSEDED, OUTLIER];

const PRICE_ROWS = [
  { event_id: MIXED_CCY.id, provider: "vivid-seats", low_price: 100, currency: "USD", verified_at: "2026-08-09T09:00:00Z", expires_at: "2026-08-10T09:00:00Z", source: "vividseats_impact_marketplace_api" },
  { event_id: MIXED_CCY.id, provider: "ticketnetwork", low_price: 90, currency: "GBP", verified_at: "2026-08-09T09:00:00Z", expires_at: "2026-08-10T09:00:00Z", source: "ticketnetwork_impact_marketplace_api" },
  { event_id: ONE_STALE.id, provider: "vivid-seats", low_price: 100, currency: "USD", verified_at: "2026-08-09T09:00:00Z", expires_at: "2026-08-10T09:00:00Z", source: "vividseats_impact_marketplace_api" },
  { event_id: ONE_STALE.id, provider: "ticketnetwork", low_price: 80, currency: "USD", verified_at: "2026-08-07T09:00:00Z", expires_at: "2026-08-08T09:00:00Z", source: "ticketnetwork_impact_marketplace_api" },
  { event_id: DECIMALS.id, provider: "vivid-seats", low_price: 120.25, currency: "USD", verified_at: "2026-08-09T10:30:00Z", expires_at: "2026-08-10T10:30:00Z", source: "vividseats_impact_marketplace_api" },
  { event_id: DECIMALS.id, provider: "ticketnetwork", low_price: 99.5, currency: "USD", verified_at: "2026-08-09T09:00:00Z", expires_at: "2026-08-10T09:00:00Z", source: "ticketnetwork_impact_marketplace_api" },
  ...[UK_USD, UK_GBP].map((event, index) => ({ event_id: event.id, provider: "vivid-seats", low_price: 125, currency: index ? "GBP" : "USD", verified_at: "2026-08-09T09:00:00Z", expires_at: "2026-08-10T09:00:00Z", source: "vividseats_impact_marketplace_api" })),
  { event_id: SH_LOW.id, provider: "vivid-seats", low_price: 240, currency: "USD", verified_at: "2026-08-09T09:00:00Z", expires_at: "2026-08-10T09:00:00Z", source: "vividseats_impact_marketplace_api" },
  { event_id: SH_NOT_LOW.id, provider: "vivid-seats", low_price: 240, currency: "USD", verified_at: "2026-08-09T09:00:00Z", expires_at: "2026-08-10T09:00:00Z", source: "vividseats_impact_marketplace_api" },
  { event_id: SH_NOT_LOW.id, provider: "stubhub-international", low_price: 200, currency: "USD", verified_at: "2026-08-09T09:00:00Z", expires_at: "2026-08-10T09:00:00Z", source: "stubhub_international_impact_marketplace_api" },
  { event_id: SH_LOW.id, provider: "stubhub-international", low_price: 150, currency: "USD", verified_at: "2026-08-09T09:00:00Z", expires_at: "2026-08-10T09:00:00Z", source: "stubhub_international_impact_marketplace_api" },
  { event_id: PRICED.id, provider: "vivid-seats", low_price: 182, currency: "USD", verified_at: "2026-08-09T09:00:00Z", expires_at: "2026-08-10T09:00:00Z", source: "vividseats_impact_marketplace_api" },
  { event_id: PENDING_RESALE.id, provider: "vivid-seats", low_price: 240, currency: "USD", verified_at: "2026-08-09T09:00:00Z", expires_at: "2026-08-10T09:00:00Z", source: "vividseats_impact_marketplace_api" },
  { event_id: PRICED.id, provider: "ticketnetwork", low_price: 190, currency: "USD", verified_at: "2026-08-09T09:00:00Z", expires_at: "2026-08-10T09:00:00Z", source: "ticketnetwork_impact_marketplace_api" },
  // Expired 3 days ago (writers stopped), 3.1 and 4 days old: shown as last seen.
  { event_id: LAST_SEEN.id, provider: "vivid-seats", low_price: 62, currency: "USD", verified_at: "2026-08-06T09:00:00Z", expires_at: "2026-08-07T09:00:00Z", source: "vividseats_impact_marketplace_api" },
  { event_id: LAST_SEEN.id, provider: "ticketnetwork", low_price: 58, currency: "USD", verified_at: "2026-08-05T12:00:00Z", expires_at: "2026-08-06T12:00:00Z", source: "ticketnetwork_impact_marketplace_api" },
  // All expired; the cross-site guard still rejects the implausibly low one.
  ...[["vivid-seats", 371, "vividseats"], ["ticketnetwork", 481.85, "ticketnetwork"], ["stubhub-international", 50.59, "stubhub_international"]].map(([provider, low, src]) => ({ event_id: OUTLIER.id, provider, low_price: low, currency: "USD", verified_at: "2026-08-06T09:00:00Z", expires_at: "2026-08-07T09:00:00Z", source: `${src}_impact_marketplace_api` })),
  // 10 days old: past the 7-day window, stays hidden.
  { event_id: TOO_OLD.id, provider: "vivid-seats", low_price: 71, currency: "USD", verified_at: "2026-07-30T09:00:00Z", expires_at: "2026-07-31T09:00:00Z", source: "vividseats_impact_marketplace_api" },
  // Expired, but a later check found no listed price: not shown.
  { event_id: SUPERSEDED.id, provider: "vivid-seats", low_price: 83, currency: "USD", verified_at: "2026-08-06T09:00:00Z", expires_at: "2026-08-07T09:00:00Z", source: "vividseats_impact_marketplace_api" }
];
const CHECK_ROWS = [
  { event_id: PRICED.id, provider: "vivid-seats", checked_at: "2026-08-09T09:00:00.000Z", outcome: "priced" },
  { event_id: CHECKED.id, provider: "vivid-seats", checked_at: "2026-08-09T09:30:00.000Z", outcome: "no_price" },
  { event_id: CHECKED.id, provider: "ticketnetwork", checked_at: "2026-08-09T10:05:00.000Z", outcome: "no_price" },
  // A 'priced' check whose row the display gate withholds: never quoted as "no listed price".
  { event_id: UNCHECKED.id, provider: "vivid-seats", checked_at: "2026-08-09T11:00:00.000Z", outcome: "priced" },
  // 60h old: past the 36h quote window, so it must not be quoted.
  { event_id: STALE_CHECK.id, provider: "ticketnetwork", checked_at: "2026-08-07T00:00:00.000Z", outcome: "no_price" },
  { event_id: SUPERSEDED.id, provider: "vivid-seats", checked_at: "2026-08-08T09:00:00.000Z", outcome: "no_price" }
];

function fakeDb({ failCache = false, failChecks = false } = {}) {
  return {
    prepare(sql) {
      return {
        bind(...bindings) {
          const wanted = new Set(bindings.map(String));
          return {
            async all() {
              if (/provider_pricing_cache/.test(sql)) {
                if (failCache) throw new Error("D1_ERROR: simulated cache read failure");
                return { results: PRICE_ROWS.filter((row) => wanted.has(String(row.event_id))) };
              }
              if (/provider_price_checks/.test(sql)) {
                if (failChecks) throw new Error("D1_ERROR: no such table: provider_price_checks");
                const onlyNoPrice = /outcome = 'no_price'/.test(sql);
                return { results: CHECK_ROWS.filter((row) => wanted.has(String(row.event_id)) && (!onlyNoPrice || row.outcome === "no_price")) };
              }
              return { results: [] };
            }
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

function env(db) {
  const assets = new Map(baseAssets);
  assets.set("/data/events.json", JSON.stringify(EVENTS));
  return {
    MOCK_MODE: "false",
    ALLOW_MOCK_PRICES: "false",
    TICKETMASTER_DISCOVERY_ENABLED: "false",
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
    ...(db ? { DEMAND_DB: db } : {}),
    ASSETS: {
      async fetch(request) {
        const body = assets.get(new URL(request.url).pathname);
        return body == null ? new Response("not found", { status: 404 }) : new Response(body, { status: 200 });
      }
    }
  };
}

async function render(pathname, db) {
  const response = await middlewareModule.onRequest({
    request: new Request(`${ORIGIN}${pathname}`),
    env: env(db),
    next: () => new Response("static-asset", { status: 200 })
  });
  return { status: response.status, html: await response.text() };
}

const text = (html) =>
  String(html).replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();

// The show card for one event: the smallest <article> holding its buttons.
// Searched from the first card, so the artist page's next-dates table above
// the board (same show ids, no <article>) is skipped.
function card(html, eventId) {
  const marker = `data-cta-show-id="${eventId}"`;
  const at = html.indexOf(marker, Math.max(0, html.indexOf("<article")));
  if (at < 0) return "";
  const start = html.lastIndexOf("<article", at);
  const end = html.indexOf("</article>", at);
  return html.slice(start, end);
}

const PRICE_UNAVAILABLE_NOTE = "No listed price yet.";

for (const pathname of [`/cities/${CITY_SLUG}`, `/venues/${VENUE_SLUG}`, `/artists/${ARTIST.slug}`]) {
  const { status, html } = await render(pathname, fakeDb());
  assert(status === 200, `${pathname} renders`);
  // City and venue boards render compact rows after the first dates of each
  // venue group (2026-12-09): no seller buttons and no price notes, only the
  // lowest listed line and a link to the date's own page. The notes below are
  // checked on every full card; the artist page renders every date in full.
  const compactIds = new Set([...html.matchAll(/data-event-id="([^"]+)" data-card-compact/g)].map((m) => m[1]));
  const full = (event) => !compactIds.has(String(event.id));
  if (pathname.startsWith("/artists/")) assert(compactIds.size === 0, `${pathname}: artist boards render no compact rows`);
  else assert(compactIds.size > 0, `${pathname}: later dates in a venue group render compact rows`);
  for (const id of compactIds) {
    const at = html.indexOf(`data-event-id="${id}" data-card-compact`);
    const row = html.slice(html.lastIndexOf("<article", at), html.indexOf("</article>", at));
    assert(row.includes("show-card"), `${pathname}: compact row ${id} is found`);
    assert(!/provider-cta-group|No listed price|Last seen/.test(row), `${pathname}: a compact row carries no seller button and no price note`);
  }

  if (full(PRICED)) {
  const priced = card(html, PRICED.id);
  assert(/provider-cta-priced/.test(priced), `${pathname}: the priced date shows its snapshot on the button`);
  assert(/USD\s+182/.test(priced), `${pathname}: the Vivid Seats figure is the cached one`);
  assert(/provider-cta-lowest-note" title="[^"]*Vivid Seats: [^"]*">Checked /.test(priced) || /Checked <time datetime="[^"]+" title="[^"]*Vivid Seats: [^"]*">[^<]+<\/time>/.test(priced), `${pathname}: each priced lane's capture time and provider name stay on the page (the lowest line's tooltip, or the shared check note when the ages differ)`);

  }

  if (full(CHECKED)) {
  const checked = text(card(html, CHECKED.id));
  assert(
    checked.includes("No listed price from TicketNetwork and Vivid Seats at the last check (Aug 9, 2026, 10:05 AM UTC)."),
    `${pathname}: an unpriced date names the checked lanes and the latest check time — got: ${checked.slice(-260)}`
  );
  assert(!/available|sold out/i.test(checked.replace(PRICE_UNAVAILABLE_NOTE, "")), `${pathname}: the checked note makes no availability claim`);

  }

  if (full(UNMAPPED)) {
  const unmapped = text(card(html, UNMAPPED.id));
  // 2026-10-06: a card with no price-supplying button gets no note at all.
  // Nothing on it claims a price, and the old "isn't matched yet" line
  // repeated on every date of a Ticketmaster-only tour.
  assert(
    !/No listed price|isn't matched yet/.test(unmapped),
    `${pathname}: a date with no price-supplying lane carries no price note`
  );

  }

  if (full(UNCHECKED)) assert(text(card(html, UNCHECKED.id)).includes(PRICE_UNAVAILABLE_NOTE), `${pathname}: a mapped date with no recorded no-price check keeps the undated note (a 'priced' check is never quoted)`);
  if (full(STALE_CHECK)) assert(text(card(html, STALE_CHECK.id)).includes(PRICE_UNAVAILABLE_NOTE), `${pathname}: a check older than the quote window is not quoted`);

  if (full(PENDING_RESALE)) {
  const pending = card(html, PENDING_RESALE.id);
  assert(/provider=vivid-seats/.test(pending), `${pathname}: a verified resale lane renders before the public on-sale`);
  assert(!/provider=ticketmaster/.test(pending), `${pathname}: Ticketmaster stays hidden until the public on-sale`);
  assert(/USD\s+240/.test(pending), `${pathname}: a pre-on-sale resale lane carries its gated snapshot`);
  assert(text(pending).includes("Public on-sale Aug 20, 2026") && text(pending).includes("resale listings"), `${pathname}: the pre-on-sale card states the on-sale time and that these are resale listings`);
  }
  assert(!html.includes(`showId=${PENDING_BARE.id}`), `${pathname}: a pre-on-sale date with no verified resale lane renders no button`);
  assert(text(html).includes("Public on-sale Aug 20, 2026"), `${pathname}: it still states the on-sale time`);

  if (full(LAST_SEEN)) {
  const lastSeen = card(html, LAST_SEEN.id);
  // The note lists figures in button order, which follows the date's seller-order arm (2026-11-20 test).
  const lastSeenArm = /data-cta-order-arm="([^"]+)"/.exec(lastSeen)?.[1];
  const lastSeenExpected = lastSeenArm === "reverse"
    ? "Last seen USD 62 at Vivid Seats on 6 Aug and USD 58 at TicketNetwork on 5 Aug."
    : "Last seen USD 58 at TicketNetwork on 5 Aug and USD 62 at Vivid Seats on 6 Aug.";
  assert(
    text(lastSeen).includes(`${lastSeenExpected} Not checked since, so it may have changed.`),
    `${pathname}: an expired snapshot under 7 days old is shown dated, per site, in button order — got: ${text(lastSeen).slice(-260)}`
  );
  assert(!/provider-cta-priced/.test(lastSeen) && !/From USD/.test(text(lastSeen)), `${pathname}: a last-seen figure is never a button price`);
  assert(!/cheapest|lowest/i.test(text(lastSeen)), `${pathname}: a last-seen card makes no cheapest claim`);
  }
  const jsonLd = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]).join("\n");
  assert(!/"price":\s*"?(62|58)\b/.test(jsonLd), `${pathname}: a last-seen figure never reaches JSON-LD offers`);
  if (full(TOO_OLD)) assert(!/Last seen/.test(card(html, TOO_OLD.id)) && text(card(html, TOO_OLD.id)).includes(PRICE_UNAVAILABLE_NOTE), `${pathname}: a snapshot older than 7 days stays hidden`);
  if (full(SUPERSEDED)) assert(!/Last seen|USD 83/.test(text(card(html, SUPERSEDED.id))), `${pathname}: a later no-price check outranks an older figure`);
  if (full(OUTLIER)) {
  const outlier = text(card(html, OUTLIER.id));
  assert(/Last seen/.test(outlier) && /USD 371/.test(outlier) && !/50\.59/.test(outlier), `${pathname}: expiry does not revive a figure the cross-site guard rejects — got: ${outlier.slice(-260)}`);
  }
}

// A cache read that throws establishes nothing: no card may claim absence.
{
  const { status, html } = await render(`/cities/${CITY_SLUG}`, fakeDb({ failCache: true }));
  assert(status === 200, "the page survives a failed cache read");
  assert(!/provider-cta-priced/.test(html), "a failed read prints no price");
  assert(!/No listed price/.test(html), "a failed read renders the unchecked state, not a claim that no snapshot exists");
}

// A missing check table (before the first writer run) falls back cleanly.
{
  const { html } = await render(`/cities/${CITY_SLUG}`, fakeDb({ failChecks: true }));
  assert(/provider-cta-priced/.test(card(html, PRICED.id)), "prices still render when the check table is missing");
  assert(text(card(html, CHECKED.id)).includes(PRICE_UNAVAILABLE_NOTE), "without the check table the note is the undated one");
}

{
  const { html } = await render(`/artists/${ARTIST.slug}`, fakeDb());
  const foreign = card(html, UK_USD.id);
  const local = card(html, UK_GBP.id);
  assert(/From USD\s+125/.test(text(foreign)), "a UK event preserves USD without converting it");
  assert(foreign.includes("This UK event has prices in a foreign currency"), "the UK buyer sees currency context beside the actual price");
  assert(/From GBP\s+125/.test(text(local)) && !local.includes("foreign currency"), "a GBP price gets no foreign-currency warning");
  assert(!/fees are added at checkout/.test(html), "shared copy does not invent missing fee treatment");
}

// The artist page's closed night rows name the same lowest seller as the full
// cards, and give no figure where the cards name none.
{
  const { html } = await render(`/artists/${ARTIST.slug}`, fakeDb());
  const row = (id) => text(/<summary class="night-row">([\s\S]*?)<\/summary>/.exec(card(html, id))?.[1]);
  assert(/Vivid Seats USD\s+182$/.test(row(PRICED.id)), `the row names the lower of two sellers (got ${row(PRICED.id)})`);
  assert(/StubHub International USD\s+150 before fees$/.test(row(SH_LOW.id)), `a StubHub row says before fees (got ${row(SH_LOW.id)})`);
  assert(/Vivid Seats USD\s+240$/.test(row(SH_NOT_LOW.id)), `StubHub's smaller before-fee figure is not the row's price (got ${row(SH_NOT_LOW.id)})`);
  assert(text(card(html, SH_NOT_LOW.id)).includes("Why not StubHub at USD 200? That price is before fees"), "and the open night says why");
  assert(/sellers with a price Compare$/.test(row(MIXED_CCY.id)), `two currencies give no figure (got ${row(MIXED_CCY.id)})`);
  assert(!/\d/.test(row(CHECKED.id).replace(/^\w+, \w+ \d+(?:, \d+)?/, "")) && /See sellers$/.test(row(CHECKED.id)), `no fresh price gives no figure (got ${row(CHECKED.id)})`);
  const fees = text(card(html, PRICED.id));
  assert(fees.includes("Resale, says fees are included") && fees.includes("Resale, fees not confirmed"), "each priced seller states its fee basis");
}

// The "Lowest listed" line is qualified, and never appears on an incomplete comparison.
{
  const { html } = await render(`/artists/${ARTIST.slug}/tickets/${CITY_SLUG}`, fakeDb());
  const low = (id) => /<p class="provider-cta-lowest">([\s\S]*?)<\/p>/.exec(card(html, id))?.[1] || "";
  const priced = text(low(PRICED.id));
  assert(/Lowest listed: USD\s+182 on Vivid Seats/.test(priced), "two fresh same-currency prices name the lower one");
  assert(priced.includes("Checked 3 hours ago") && !priced.includes("fees not confirmed"), "the line carries its own check age; the fee caveat is stated once on the page");
  assert(!priced.includes("StubHub"), "a card whose lowest seller is not StubHub International keeps the plain fee note");
  const shLow = text(low(SH_LOW.id));
  assert(/Lowest listed: USD\s+150 on StubHub International/.test(shLow), "StubHub International can be the named lowest seller when it is still lowest with fees allowed for");
  assert(shLow.includes("Checked") && shLow.includes("price before fees"), "when StubHub International is the lowest listed seller the note says the price is before fees");
  assert(!/\d+%|\$\s?\d|USD\s+1[6-9]\d|USD\s+2\d\d/.test(shLow.replace(/Lowest listed: USD\s+150/, "")), "the note states no fee amount or estimate");
  const shNot = text(low(SH_NOT_LOW.id));
  assert(/Lowest listed: USD\s+240 on Vivid Seats/.test(shNot) && !shNot.includes("StubHub"), "StubHub is not named lowest when its price with fees allowed for is above Vivid Seats");
  assert(/From USD\s+200/.test(text(card(html, SH_NOT_LOW.id))) && text(card(html, SH_NOT_LOW.id)).includes("Resale marketplace · price before fees"), "its own button still shows the listed 200, labelled before fees");
  assert(text(card(html, SH_NOT_LOW.id)).includes("StubHub prices are before fees, about 27% more on its site (21 Dec check)."), "each card with a StubHub price carries the one fee line");
  const dec = text(low(DECIMALS.id));
  assert(/Lowest listed: USD\s+99\.50 on TicketNetwork/.test(dec), "decimals keep two places and pick the numerically lower price");
  assert(dec.includes("Checked 3 hours ago"), "the age is the lowest lane's own, not the newest lane's");
  assert(low(MIXED_CCY.id) === "", "mixed currencies are never compared");
  assert(/USD\s+100/.test(text(card(html, MIXED_CCY.id))) && /GBP\s+90/.test(text(card(html, MIXED_CCY.id))), "mixed-currency prices still show separately, unconverted");
  assert(low(ONE_STALE.id) === "", "a stale lane drops out, leaving one price and no comparison");
  assert(!/USD\s+80/.test(text(card(html, ONE_STALE.id))), "the stale price is not shown as current");
  assert(low(CHECKED.id) === "" && low(UNMAPPED.id) === "", "cards with no fresh price have no comparison line");
  assert(!/fees included|all-in|total price/i.test(priced), "the line makes no fee-inclusive or total claim");
}

// Client hydration must not drop a last-seen-only card (it used to replace
// only cards with a fresh price).
{
  const appJs = await read("public/app.js");
  const gates = appJs.match(/hasApprovedMarketplacePrice\(pricedShow\) && !hasLastSeenPrice\(pricedShow\)/g) || [];
  assert(gates.length === 2, `both hydration gates let last-seen-only cards through (found ${gates.length})`);
}

// A phone date row must never answer "lowest" differently from its open card: the row only reads the
// card's own "Lowest listed" line (the pickLowestListed result) and computes no price of its own.
{
  const boardJs = await fs.readFile(path.join(root, "public/artist-board.js"), "utf8");
  const rows = boardJs.slice(boardJs.indexOf("function setupRows"));
  assert(rows.includes('card.querySelector(".provider-cta-lowest")') && rows.includes("strong.textContent"), "the date row reads the card's own lowest-listed line");
  assert(!/pickLowest|lowestListed|Math\.min|\* ?1\.27/.test(rows), "the date row computes no lowest price of its own, so open and closed always agree");
}

console.log(`price-notes: ${passed} assertions passed`);
