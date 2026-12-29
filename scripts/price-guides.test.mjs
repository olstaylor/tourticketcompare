// Tests for artist price guides (/artists/<artist>/ticket-prices).
//
// Three parts: the pure derivation and gate (functions/_price-guides.js), the
// price-move rule (functions/_event-price-moves.js), and real renders through
// the middleware with a fake D1 attached. The crawl-based audits render with no
// DEMAND_DB binding, so they only ever see the price-free variant of the page;
// every priced assertion here is this feature's only coverage.
//
// Run standalone (node scripts/price-guides.test.mjs) and in test:quick.

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ORIGIN = "https://tourticketcompare.com";

let passed = 0;
function assert(condition, message) {
  if (!condition) throw new Error(`price-guides: ${message}`);
  passed += 1;
}

const NOW_ISO = "2026-08-09T12:00:00Z";
const NOW_MS = Date.parse(NOW_ISO);
Date.now = () => NOW_MS;

const read = (relativePath) => fs.readFile(path.join(root, relativePath), "utf8");
const load = (relativePath) => import(pathToFileURL(path.join(root, relativePath)));

const guides = await load("functions/_price-guides.js");
const moves = await load("functions/_event-price-moves.js");
const policy = await load("functions/_route-indexability.js");
const router = await load("functions/[[path]].js");
const middlewareModule = await load("functions/_middleware.js");
const { CTA_LOCATIONS, classifyPageType } = await load("functions/_funnel.js");
const { UNSUPPORTED_CHEAPEST_CLAIM } = await load("functions/_price-wording.js");

// ─── part 1: derivation and gate ────────────────────────────────────────────

assert(
  JSON.stringify([...guides.PRICE_GUIDE_SNAPSHOT_PROVIDERS].sort()) ===
    JSON.stringify([...router.SCHEMA_OFFERS_APPROVED_PROVIDERS].sort()),
  "the snapshot-ready lanes match the lanes with owner-confirmed price display rights"
);
assert(guides.priceGuidePath("Oasis") === "/artists/oasis/ticket-prices", "one URL per artist, no year and no tour");
{
  const decide = (guide, registered, artistEditoriallyIndexable = true) =>
    guides.priceGuideRouteDecision(guide, { registered, artistEditoriallyIndexable });
  assert(decide({ indexable: true, publishableCount: 6 }, false) === "render", "an unlisted guide that clears its gate goes live on its own");
  assert(decide({ indexable: false, publishableCount: 6 }, false) === "redirect", "an unlisted guide below its gate redirects to the artist page");
  assert(decide({ indexable: true, publishableCount: 6 }, false, false) === "not_found", "an unlisted artist under review has no guide");
  assert(decide({ indexable: false, publishableCount: 2 }, true) === "render", "a listed guide stays live below its gate");
}
assert(guides.PRICE_GUIDE_ARTISTS.every((slug) => /^[a-z0-9-]+$/.test(slug)), "registry entries are slugs");
assert(new Set(guides.PRICE_GUIDE_ARTISTS).size === guides.PRICE_GUIDE_ARTISTS.length, "registry entries are unique");
{
  const catalog = JSON.parse(await read("public/data/catalog.json"));
  const slugs = new Set((catalog.artists || []).map((artist) => artist.slug));
  assert(guides.PRICE_GUIDE_ARTISTS.every((slug) => slugs.has(slug)), "every registered guide names a catalog artist");
}

{
  const gate = policy.priceGuideGate({ showCount: 6, cityCount: 2, publishableCount: 6, snapshotReadyCount: 3, comparableCount: 1 });
  assert(gate.indexable && gate.reasons.length === 0, "a multi-city run with snapshot-ready dates is indexable");
  const unpriced = policy.priceGuideGate({ showCount: 6, cityCount: 2, publishableCount: 6, snapshotReadyCount: 6, comparableCount: 0 });
  assert(
    !unpriced.indexable && unpriced.reasons.includes("no_price_comparison"),
    "snapshot-ready dates on one lane each are not comparison data (no_price_comparison)"
  );
  const thin = policy.priceGuideGate({ showCount: 5, cityCount: 1, publishableCount: 5, snapshotReadyCount: 2 });
  assert(!thin.indexable, "a short single-city run is not indexable");
  for (const reason of ["below_show_threshold", "below_city_threshold", "below_price_coverage_threshold"]) {
    assert(thin.reasons.includes(reason), `the gate reports ${reason}`);
  }
  const residency = policy.priceGuideGate({ showCount: 10, cityCount: 1, publishableCount: 10, snapshotReadyCount: 10, comparableCount: 4 });
  assert(residency.indexable && residency.reasons.length === 0, "a 10-date single-city residency with priced dates is indexable");
  const shortRun = policy.priceGuideGate({ showCount: 9, cityCount: 1, publishableCount: 9, snapshotReadyCount: 9, comparableCount: 4 });
  assert(!shortRun.indexable && shortRun.reasons.includes("below_city_threshold"), "nine dates in one city is still below the city threshold");
  const unpricedResidency = policy.priceGuideGate({ showCount: 14, cityCount: 1, publishableCount: 14, snapshotReadyCount: 14, comparableCount: 0 });
  assert(!unpricedResidency.indexable && unpricedResidency.reasons.includes("no_price_comparison"), "a residency still needs a date with 2+ priced sites");
}

// ─── part 2: price moves ────────────────────────────────────────────────────

{
  const lane = { provider: "vivid-seats", name: "Vivid Seats", price: 180, currency: "USD", fetchedAt: "2026-08-09T10:00:00Z" };
  const move = moves.derivePriceMove(lane, [
    { price: 180, currency: "USD", observedAt: "2026-08-05T10:00:00Z" },
    { price: 240, currency: "USD", observedAt: "2026-08-01T10:00:00Z" }
  ]);
  assert(move && move.direction === "down" && move.delta === -60, "a lower current price is a move down by the difference");
  assert(move.from === 240 && move.fromObservedAt === "2026-08-01T10:00:00Z", "the previous figure keeps its own observation time");
  assert(move.changedAt === "2026-08-05T10:00:00Z", "the change is dated to when the current price was first recorded");
  assert(move.name === "Vivid Seats", "a move keeps its provider attribution");

  const lagging = moves.derivePriceMove(lane, [{ price: 150, currency: "USD", observedAt: "2026-08-03T10:00:00Z" }]);
  assert(lagging?.direction === "up" && lagging.changedAt === lane.fetchedAt, "history behind the cache dates the move to the capture time");

  assert(moves.derivePriceMove(lane, [{ price: 180, currency: "USD", observedAt: "2026-08-01T10:00:00Z" }]) === null, "an unchanged price is not a move");
  assert(moves.derivePriceMove(lane, [{ price: 99, currency: "EUR", observedAt: "2026-08-01T10:00:00Z" }]) === null, "another currency is never compared");
  assert(moves.derivePriceMove(lane, [{ price: 3.8, currency: "USD", observedAt: "2026-08-01T10:00:00Z" }]) === null, "an implausible row is floored out");
  assert(moves.derivePriceMove(lane, []) === null, "no history, no move");
}

// ─── part 3: rendered routes ────────────────────────────────────────────────

const ARTIST = { slug: "oasis", name: "Oasis" };
assert(guides.priceGuideRegistered(ARTIST.slug), "the fixture artist has an approved guide");

function fixtureEvent({ id, city, venue, iso, onsale = "" }) {
  const tm = `https://www.ticketmaster.com/event/${id.toUpperCase()}`;
  const numeric = String(Math.abs([...id].reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 7)) % 9000000 + 1000000);
  const vivid = `https://www.vividseats.com/fixture-${city.toLowerCase()}--concerts-pop/production/${numeric}`;
  const tn = `https://www.ticketnetwork.com/en/p/${numeric}`;
  return {
    id,
    artist_slug: ARTIST.slug,
    artist_name: ARTIST.name,
    event_name: `${ARTIST.name}: Fixture Tour`,
    city,
    country: "United Kingdom",
    venue,
    datetime_iso: iso,
    timezone: "Europe/London",
    tour_name: "",
    status: onsale ? "announced" : "on-sale",
    public_onsale_at: onsale,
    ticketmaster_event_id: id.toUpperCase(),
    ticketmaster_url: tm,
    vividseats_url: vivid,
    ticketnetwork_url: tn,
    source_type: "ticketmaster",
    source_url: tm,
    last_verified_at: "2026-08-01",
    provider_links: {
      ticketmaster: { event_id: id.toUpperCase(), url: tm, verified: true, last_verified_at: "2026-08-01" },
      "vivid-seats": { event_id: Number(numeric), url: vivid, verified: true, last_verified_at: "2026-08-01", availability_status: "listed" },
      ticketnetwork: { event_id: numeric, url: tn, verified: true, last_verified_at: "2026-08-01", availability_status: "listed" }
    },
    verification_status: "human_verified"
  };
}

const EVENTS = [
  fixtureEvent({ id: "pg-man-1", city: "Manchester", venue: "Heaton Park", iso: "2026-09-11T18:00:00Z" }),
  fixtureEvent({ id: "pg-man-2", city: "Manchester", venue: "Heaton Park", iso: "2026-09-12T18:00:00Z" }),
  fixtureEvent({ id: "pg-man-3", city: "Manchester", venue: "Heaton Park", iso: "2026-09-13T18:00:00Z" }),
  fixtureEvent({ id: "pg-lon-1", city: "London", venue: "Wembley Stadium", iso: "2026-09-18T18:00:00Z" }),
  fixtureEvent({ id: "pg-lon-2", city: "London", venue: "Wembley Stadium", iso: "2026-09-19T18:00:00Z" }),
  fixtureEvent({ id: "pg-cdf-1", city: "Cardiff", venue: "Principality Stadium", iso: "2026-10-02T18:00:00Z", onsale: "2026-08-20T09:00:00Z" }),
  // Past: must never appear.
  fixtureEvent({ id: "pg-past", city: "Dublin", venue: "Croke Park", iso: "2026-07-01T18:00:00Z" })
];

const snapshot = (eventId, provider, price, currency = "GBP") => ({
  event_id: eventId,
  provider,
  low_price: price,
  currency,
  verified_at: "2026-08-09T09:00:00Z",
  expires_at: "2026-08-10T09:00:00Z",
  source: provider === "vivid-seats" ? "vividseats_impact_marketplace_api" : "ticketnetwork_impact_marketplace_api"
});
// Two dates priced very differently, so any cross-date minimum or range would
// show up as a figure that belongs to neither.
const PRICE_ROWS = [
  snapshot("pg-man-1", "vivid-seats", 182),
  snapshot("pg-man-1", "ticketnetwork", 210),
  snapshot("pg-lon-1", "vivid-seats", 420),
  snapshot("pg-lon-1", "ticketnetwork", 395)
];
const HISTORY_ROWS = [
  // pg-man-1 on Vivid Seats: 240 → 182, the current price first recorded 5 Aug.
  { event_id: "pg-man-1", provider: "vivid-seats", currency: "GBP", low_price: 182, observed_at: "2026-08-05T09:00:00Z" },
  { event_id: "pg-man-1", provider: "vivid-seats", currency: "GBP", low_price: 240, observed_at: "2026-08-01T09:00:00Z" },
  // pg-lon-1 on TicketNetwork (its lowest lane): 350 → 395.
  { event_id: "pg-lon-1", provider: "ticketnetwork", currency: "GBP", low_price: 395, observed_at: "2026-08-07T09:00:00Z" },
  { event_id: "pg-lon-1", provider: "ticketnetwork", currency: "GBP", low_price: 350, observed_at: "2026-07-30T09:00:00Z" }
];

function fakeDb({ priceRows = PRICE_ROWS, historyRows = HISTORY_ROWS, historyFails = false, tourRows = [], finalRows = [], onFinal = null } = {}) {
  return {
    prepare(sql) {
      return {
        bind(...bindings) {
          return {
            async all() {
              const wanted = new Set(bindings.map(String));
              if (/provider_pricing_cache/.test(sql)) return { results: priceRows.filter((row) => wanted.has(row.event_id)) };
              if (historyFails) throw new Error("History unavailable");
              // The finished-tour recap (fetchFinalListedPrices): [id, show date] pairs.
              if (/last_day AS/.test(sql)) {
                if (onFinal) onFinal(JSON.parse(String(bindings[0] || "[]")), bindings.slice(1).map(String));
                return { results: finalRows };
              }
              // The tour price history read (functions/_tour-price-history.js): ids arrive as one JSON array.
              if (/json_each/.test(sql)) {
                const ids = new Set(JSON.parse(String(bindings[0] || "[]")));
                return { results: ids.size ? tourRows : [] };
              }
              // The move query (ROW_NUMBER over the window): newest rows per series.
              if (/ROW_NUMBER\(\)/.test(sql)) {
                const windowStart = String(bindings.at(-1));
                return { results: historyRows.filter((row) => wanted.has(row.event_id) && row.observed_at >= windowStart) };
              }
              return { results: [] };
            }
          };
        }
      };
    }
  };
}

// A D1 whose every read throws: the cache read failing must leave every card in
// the "never queried" state, so the page says nothing about prices at all.
function failingDb() {
  return {
    prepare() {
      return {
        bind() {
          return {
            async all() {
              throw new Error("D1 unavailable");
            }
          };
        }
      };
    }
  };
}

const baseAssets = new Map();
for (const file of ["index.html", "data/catalog.json", "data/artists.json", "data/guides-content.json", "data/blog-content.json"]) {
  baseAssets.set(`/${file}`, await read(`public/${file}`));
}
baseAssets.set("/", baseAssets.get("/index.html"));

function env({ withDb, events = EVENTS, dbOptions }) {
  const assets = new Map(baseAssets);
  assets.set("/data/events.json", JSON.stringify(events));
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
    STUBHUB_INTERNATIONAL_PUBLIC_ENABLED: "true",
    STUBHUB_INTERNATIONAL_PRICE_DISPLAY_ENABLED: "true",
    ...(withDb === "failing" ? { DEMAND_DB: failingDb() } : withDb ? { DEMAND_DB: fakeDb(dbOptions) } : {}),
    ASSETS: {
      async fetch(request) {
        const body = assets.get(new URL(request.url).pathname);
        return body == null ? new Response("not found", { status: 404 }) : new Response(body, { status: 200 });
      }
    }
  };
}

async function render(pathname, options = { withDb: true }) {
  const response = await middlewareModule.onRequest({
    request: new Request(`${ORIGIN}${pathname}`),
    env: env(options),
    next: () => new Response("static-asset", { status: 200 })
  });
  const html = await response.text();
  return {
    status: response.status,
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

// Currency codes must remain unambiguous even when a local dollar symbol
// would otherwise mean different currencies to US and Canadian readers.
{
  const { runInNewContext } = await import("node:vm");
  const server = await read("functions/[[path]].js");
  const client = await read("public/app.js");
  const definition = (source, name) => {
    const start = source.indexOf(`function ${name}(`);
    return source.slice(start, source.indexOf("\n}", start) + 2);
  };
  for (const locale of ["en-US", "en-CA", "en-GB"]) {
    const context = { Intl: { NumberFormat: function (requested, options) {
      return new Intl.NumberFormat(requested || locale, options);
    } } };
    runInNewContext(definition(server, "formatServerPrice") + "\n" +
      definition(client, "isValidCurrencyCode") + "\n" +
      definition(client, "formatProviderPrice"), context);
    for (const code of ["USD", "CAD", "GBP", "AUD", "EUR"]) {
      for (const amount of [96, 96.25, 0]) {
        const expected = code + String(amount);
        for (const formatter of [context.formatServerPrice, context.formatProviderPrice]) {
          assert(formatter(amount, code).replace(/\s/g, "") === expected,
            `${locale}: ${code} ${amount} retains its explicit currency and amount`);
        }
      }
    }
    assert(context.formatProviderPrice("not a price", "USD") === "", "invalid prices remain hidden");
    assert(context.formatProviderPrice(96, "INVALID") === "", "invalid currencies remain hidden");
  }
}

const GUIDE_PATH = "/artists/oasis/ticket-prices";

// The Lizzy artist winner receives price queries even when its next few dates
// have no snapshot. Reuse the guide's chronological answer above the board.
{
  const lizzyEvents = EVENTS.map((show) => ({
    ...show, artist_slug: "lizzy-mcalpine", artist_name: "Lizzy McAlpine",
    event_name: "Lizzy McAlpine: Fixture Tour"
  }));
  const priceRows = [
    ...PRICE_ROWS.filter((row) => row.event_id === "pg-lon-1"),
    snapshot("pg-cdf-1", "vivid-seats", 50)
  ];
  const options = { withDb: true, events: lizzyEvents, dbOptions: { priceRows } };
  const artist = await render("/artists/lizzy-mcalpine", options);
  const guide = await render("/artists/lizzy-mcalpine/ticket-prices", options);
  const lead = text(artist.html.match(/<div data-artist-lead>([\s\S]*?<p class="price-guide-link">[\s\S]*?<\/p>)/)?.[1]);
  const answer = text(guide.main.match(/<p class="lead">([\s\S]*?)<\/p>/)?.[1]);
  assert(artist.status === 200 && guide.status === 200, "Lizzy artist and existing guide both render");
  assert(lead.includes(answer), "the artist lead repeats exactly the guide's current attributed answer");
  assert(lead.includes("2 of 6 dates") && lead.includes("Fri, Sep 18, 2026 in London (Wembley Stadium)"), "unpriced early dates do not hide the first priced date");
  assert(lead.includes("GBP 395 on TicketNetwork, checked Aug 9, 2026, 9:00 AM UTC"), "the answer retains amount, currency, provider and capture time");
  const answerLine = text(artist.html.match(/<p class="price-guide-link">([\s\S]*?)<\/p>/)?.[1]);
  assert(answerLine.includes("GBP 395") && !answerLine.includes("GBP 50"), "a cheaper later date does not become a tour-wide minimum");
  // The first three dates (Manchester) are unpriced, so the next-dates table
  // shows the next dates that have a price, each with its own figure, and says so.
  assert(!artist.html.includes("artistNextDatesTitle"), "the artist page has no next-dates preview table (owner decision 2026-12-21); the guide keeps its own");
  assert(artist.html.indexOf("GBP 395") < artist.html.indexOf('id="artistShowBoard"'), "the first price now sits above the date board");
  const guideNext = guide.main.match(/<section[^>]*aria-labelledby="artistNextDatesTitle"[\s\S]*?<\/section>/)?.[0] || "";
  assert(text(guideNext).includes("with a listed price") && text(guideNext).includes("GBP 395"), "the price guide's next dates do the same");
  const guideAlert = guide.main.match(/<section[^>]*id="guideListingAlert"[\s\S]*?<\/section>/)?.[0] || "";
  assert(/Email me if Lizzy McAlpine \(London, [^)]*Sep 18, 2026\) tickets drop/.test(text(guideAlert)), "the guide offers an alert for the soonest priced date, named with city and date");
  assert(guideAlert.includes('data-price-alert-interest="lizzy-mcalpine"') && guideAlert.includes('data-event-id="') && !/cheapest|save/i.test(text(guideAlert)), "the guide alert posts to the existing handler and makes no price claim");
  assert(artist.html.indexOf(answer.split(" The soonest:")[0]) < artist.html.indexOf('id="artistShowBoard"'), "the answer appears before the date board");
  assert(artist.html.includes('href="/artists/lizzy-mcalpine/ticket-prices"'), "the existing guide remains the detailed price destination");
  assert(!/GBP|395|50/.test(artist.title), "the artist title stays price-free");
  assert(artist.description.includes("Starting from GBP 395.00 listed at TicketNetwork") && artist.description.includes("London") && artist.description.includes("Sep 18, 2026"), "the artist snippet quotes its soonest priced date with its site and date");
  assert(!artist.description.includes("GBP 50") && !/next date/.test(artist.description), "the snippet neither picks the cheaper later date nor calls the priced date the next date");
  const reportHref = 'href="/blog/lizzy-mcalpine-tour-ticket-prices-by-city"';
  assert(artist.html.includes(reportHref) && artist.html.indexOf(reportHref) < artist.html.indexOf('id="artistShowBoard"'), "the artist page links its city-by-city report before the date board");
  assert(guide.main.includes(reportHref) && guide.main.indexOf(reportHref) < guide.main.indexOf('id="priceGuideDatesTitle"'), "the price guide links the city report above the tables");
  assert(!answerLine.includes("GBP 50") && !text(artist.html.match(/<p class="artist-city-report-link">([\s\S]*?)<\/p>/)?.[1]).match(/[$£]\s?\d/), "the city report link carries no price");
  assert(text(artist.html.match(/<p class="artist-city-report-link">([\s\S]*?)<\/p>/)?.[1]).startsWith("Which Lizzy McAlpine city has the lowest listed price?"), "with upcoming dates the report link asks which city is cheapest");
  for (const [withDb, dbOptions, expected] of [
    [true, { priceRows: [] }, "No listed resale price is showing"],
    [true, { priceRows: priceRows.map((row) => ({ ...row, expires_at: "2026-08-08T09:00:00Z" })) }, "No listed resale price is showing"],
    ["failing", {}, "Prices couldn't be loaded"]
  ]) {
    const fallback = await render("/artists/lizzy-mcalpine", { withDb, events: lizzyEvents, dbOptions });
    const fallbackLead = text(fallback.html.match(/<div data-artist-lead>([\s\S]*?)id="artistShowBoard"/)?.[1]);
    assert(fallbackLead.includes(expected) && !fallbackLead.includes("GBP 395"), "missing, expired or unavailable snapshots retain the guide's honest fallback");
  }
  const other = await render("/artists/oasis");
  const otherLead = text(other.html.match(/<div data-artist-lead>([\s\S]*?)id="artistShowBoard"/)?.[1]);
  assert(!otherLead.includes("dates show a listed resale price right now"), "other artist leads do not receive the Lizzy pilot");
}

// Long artist names (Trans-Siberian Orchestra, 24 characters): at a figure with
// cents the priced title and snippet used to overflow their budgets and fall
// back to the price-free text (12 of 188 live guides, 27 Nov 2026). The shorter
// candidates keep the same one-date, one-site, timestamped figure.
{
  const slug = "trans-siberian-orchestra";
  const name = "Trans-Siberian Orchestra";
  const longEvents = EVENTS.slice(0, 6).map((show, index) => ({
    ...show, id: `tso-${index}`, artist_slug: slug, artist_name: name, event_name: `${name}: Fixture`,
    country: "United States", timezone: "America/New_York", datetime_iso: `2026-09-${11 + index}T18:00:00Z`
  }));
  const priceRows = longEvents.flatMap((show, index) => [
    snapshot(show.id, "vivid-seats", 60.5 + index * 7, "USD"),
    snapshot(show.id, "ticketnetwork", 33.35 + index * 9, "USD")
  ]);
  const page = await render(`/artists/${slug}/ticket-prices`, { withDb: true, events: longEvents, dbOptions: { priceRows } });
  assert(page.status === 200, "the long-name guide renders");
  assert(page.title.replace(/\s/g, " ") === `${name} Ticket Prices: Cheapest USD 33.35`, `a long name keeps a priced title (got ${page.title})`);
  assert(page.title.length <= 60, "the shorter title still fits the title budget");
  assert(
    page.description.replace(/\s/g, " ") === `${name} 2026 ticket prices: soonest Sep 11, 2026, Manchester, USD 33.35 on TicketNetwork, checked 2026-08-09 09:00 UTC. Check fees.`,
    `a long-name focus guide falls back to the plain priced snippet (got ${page.description})`
  );
  assert(page.description.length <= 160, "the fallback snippet fits the description budget");
  assert(text(page.main).includes("USD 33.35 on TicketNetwork"), "the title and snippet figure is the one the page prints");
  const unpriced = await render(`/artists/${slug}/ticket-prices`, { withDb: true, events: longEvents, dbOptions: { priceRows: [] } });
  assert(!/USD|Cheapest/.test(unpriced.title + unpriced.description), "no snapshot, no price in the title or snippet");
}

// UK line on a multi-country guide (GSC 28 Nov 2026: UK/London price searches
// landed on the all-countries guide, whose first table starts elsewhere). It
// restates only the page's own UK rows, in their own currency; a UK-only or
// US-only guide, or one UK date, never gets it.
{
  const slug = "trans-siberian-orchestra";
  const name = "Trans-Siberian Orchestra";
  const mixed = EVENTS.slice(0, 6).map((show, index) => ({
    ...show, id: `tso-uk-${index}`, artist_slug: slug, artist_name: name, event_name: `${name}: Fixture`,
    ...(index < 3
      ? { city: "Chicago", country: "United States", timezone: "America/Chicago", datetime_iso: `2026-09-${11 + index}T18:00:00Z` }
      : { city: "London", country: "United Kingdom", timezone: "Europe/London", datetime_iso: `2026-09-${20 + index}T18:00:00Z` })
  }));
  const priceRows = mixed.flatMap((show, index) => [
    snapshot(show.id, "vivid-seats", 90 + index * 10, index < 3 ? "USD" : "GBP")
  ]);
  const page = await render(`/artists/${slug}/ticket-prices`, { withDb: true, events: mixed, dbOptions: { priceRows } });
  assert(page.status === 200, "the mixed-country guide renders");
  const line = text((page.main.match(/<p[^>]*id="priceGuideUk"[\s\S]*?<\/p>/) || [])[0] || "");
  assert(line.includes("UK dates:") && line.includes("3 dates in London"), `the UK line counts the UK dates (got ${line})`);
  assert(line.includes("Of 3 UK dates with a listed price, the lowest is GBP 120 on Vivid Seats"), `it states the UK lowest in its own currency (got ${line})`);
  assert(line.includes("checked") && line.includes("fees not confirmed"), "it carries the checked time and the fee caveat");
  assert(!line.includes("USD"), "no US price or conversion in the UK line");
  const single = await render(`/artists/${slug}/ticket-prices`, { withDb: true, events: mixed.slice(0, 4), dbOptions: { priceRows } });
  assert(!single.html.includes('id="priceGuideUk"'), "a single UK date never gets the line");
  const ukOnly = await render(GUIDE_PATH);
  assert(!ukOnly.html.includes('id="priceGuideUk"'), "a UK-only guide never gets the line");
  const usOnly = await render(`/artists/${slug}/ticket-prices`, { withDb: true, events: mixed.slice(0, 3), dbOptions: { priceRows } });
  assert(!usOnly.html.includes('id="priceGuideUk"'), "a US-only guide never gets the line");
}

{
  const page = await render(GUIDE_PATH);
  assert(page.status === 200, "an approved guide renders");
  assert(page.robots.startsWith("index,follow"), "a guide passing its gate is indexable");
  assert(page.title.startsWith("Oasis Ticket Prices 2026"), "the title carries the year read off the upcoming dates");
  // 2026-10-30 (owner OK): with two or more priced dates the title names the
  // cheapest of their own lowest prices and its check date, the same pick the
  // page's "Cheapest" panel prints.
  assert(page.title === "Oasis Ticket Prices 2026: Cheapest GBP 182, Checked Aug 9", `the title names the cheapest priced date and its check date (got ${page.title})`);
  assert(text(page.main).replace(/\s/g, " ").includes("Cheapest listed price of 2 priced dates: GBP 182 on Vivid Seats"), "the title's figure is the one the Cheapest panel prints");
  assert(page.html.includes(`<meta property="og:title" content="${page.title}"`) && page.html.includes(`<meta name="twitter:title" content="${page.title}"`), "social titles carry the same title");
  assert(!/"name":"Oasis Ticket Prices 2026: Cheapest/.test(page.html), "JSON-LD keeps the price-free route title");
  // Focus pages (functions/_page-seo-focus.js) lead with the searched question;
  // the figure, site and check date stay the page's own.
  const focus = await load("functions/_page-seo-focus.js");
  focus.PRICE_GUIDE_FOCUS_PATHS.add(GUIDE_PATH);
  const focused = await render(GUIDE_PATH);
  focus.PRICE_GUIDE_FOCUS_PATHS.delete(GUIDE_PATH);
  assert(focused.title === "How Much Are Oasis Tickets? Cheapest GBP 182, Checked Aug 9", `a focus guide's title leads with the question (got ${focused.title})`);
  assert(focused.description.startsWith("How much are Oasis tickets? Soonest priced date:") && /checked .* UTC\. Check fees\./.test(focused.description), `a focus guide's snippet leads with the question and keeps attribution (got ${focused.description})`);
  // A check date more than two days old is never quoted in a title.
  Date.now = () => NOW_MS + 3 * 86400000;
  const staleTitle = (await render(GUIDE_PATH)).title;
  Date.now = () => NOW_MS;
  assert(!/cheapest/i.test(staleTitle), `a price checked three days ago is not put in the title (got ${staleTitle})`);
  // 2026-10-25 (owner OK): the HTML snippet may carry the lead's one chronological,
  // attributed example, in the same shape as the artist-city snippet.
  assert(
    /soonest Sep 11, 2026, Manchester, GBP\s182 on Vivid Seats, checked 2026-08-09 09:00 UTC\. Check fees\./.test(page.description) && page.description.length <= 160,
    `the snippet answers how much with one dated, attributed, timestamped example (got ${page.description})`
  );
  assert(!/minimum|cheapest/i.test(page.description), "the snippet never claims a minimum across dates");
  // Where the cheapest date is not the soonest, the snippet names both, each
  // with its own date, place and site, so it cannot read as contradicting the
  // title's cheapest figure.
  const split = await render(GUIDE_PATH, { withDb: true, dbOptions: { priceRows: [snapshot("pg-man-1", "vivid-seats", 200), snapshot("pg-lon-1", "vivid-seats", 150)] } });
  assert(split.title === "Oasis Ticket Prices 2026: Cheapest GBP 150, Checked Aug 9", `the title names the cheapest date's price (got ${split.title})`);
  assert(
    /ticket prices: cheapest Sep 18, 2026, London, GBP\s150 on Vivid Seats; soonest Sep 11, 2026, GBP\s200\. Checked 2026-08-09 09:00 UTC\. Check fees\./.test(split.description) && split.description.length <= 160,
    `a guide whose cheapest date is not its soonest names both (got ${split.description})`
  );
  const unpricedTitle = (await render(GUIDE_PATH, { withDb: false })).title;
  assert(text(unpricedTitle).includes("How Much Are Tickets?") && !/cheapest/i.test(unpricedTitle), "with no fresh price the title falls back to the price-question form");
  assert(page.description.startsWith("Oasis 2026 ticket prices:") && !page.description.includes("face value"), "metadata leads with the artist and year and describes the sourced listed prices");
  const lead = text(page.main.match(/<p class="lead">([\s\S]*?)<\/p>/)?.[1]);
  assert(lead.includes("Fri, Sep 11, 2026 in Manchester (Heaton Park)") && lead.includes("GBP 182 on Vivid Seats") && lead.includes("Aug 9, 2026"), "the first answer ties one chronological example to its venue, date, provider and check time");
  assert(lead.startsWith("2 of 6 dates show a listed resale price right now."), "the lead opens with the answer: how many dates have a price");
  // Owner decision 2026-10-30: the cheapest across dates may be named, always
  // with its date, place, site and check time, as that date's own button.
  const cheapest = page.main.match(/<section class="nested-panel price-cheapest"[\s\S]*?<\/section>/)?.[0] || "";
  assert(/<h2 id="priceGuideCheapestTitle">Cheapest Oasis tickets<\/h2>/.test(cheapest), "a guide with two priced dates names the cheapest under a search-wording heading");
  assert(
    text(cheapest).includes("Cheapest listed price of 2 priced dates: GBP 182 on Vivid Seats for Fri, Sep 11, 2026 in Manchester (Heaton Park).") && /datetime="2026-08-09T09:00/.test(cheapest),
    `the cheapest names its figure, site, date, place and check time (got ${text(cheapest).slice(0, 240)})`
  );
  assert(/href="\/api\/out\?[^"]*showId=pg-man-1[^"]*"/.test(cheapest.replace(/&amp;/g, "&")) && !/GBP\s?395/.test(cheapest), "the cheapest is that date's own tracked button, not a range");
  assert(/not every site/.test(cheapest) && !UNSUPPORTED_CHEAPEST_CLAIM.test(text(page.main)), "the panel says which sites it covers and makes no blanket promise");
  assert(page.main.indexOf('id="priceGuideCheapestTitle"') < page.main.indexOf('id="priceGuideDatesTitle"'), "the cheapest panel sits straight after the lead");
  // The artist page's US and Canada line (2026-11-07) is on the guide too: when
  // the overall cheapest date is abroad, a second line names the cheapest US or
  // Canada date, with its own tracked button; it never replaces the overall line.
  {
    const toUs = (event) => ({ ...event, country: "United States", timezone: "America/New_York" });
    const rowsFor = [snapshot("pg-man-1", "vivid-seats", 182), snapshot("pg-lon-1", "vivid-seats", 420), snapshot("pg-lon-2", "vivid-seats", 380)];
    const mixedEvents = EVENTS.map((event) => (event.id === "pg-lon-1" || event.id === "pg-lon-2" ? toUs(event) : event));
    const regional = await render(GUIDE_PATH, { withDb: true, events: mixedEvents, dbOptions: { priceRows: rowsFor } });
    const panel = regional.main.match(/<section class="nested-panel price-cheapest"[\s\S]*?<\/section>/)?.[0] || "";
    assert(text(panel).includes("Cheapest listed price of 3 priced dates: GBP 182 on Vivid Seats for Fri, Sep 11, 2026 in Manchester"), "the overall cheapest line stays first");
    assert(/Cheapest in the US and Canada, 2 priced dates: GBP\s380 on Vivid Seats for [A-Za-z]{3}, Sep 19, 2026 in London/.test(text(panel)), `a guide whose cheapest date is abroad gains a US and Canada line (got ${text(panel).slice(0, 500)})`);
    assert(panel.replace(/&amp;/g, "&").split("ctaLocation=price_guide").length === 3 && panel.includes("showId=pg-man-1") && panel.includes("showId=pg-lon-2"), "each line is its own date's tracked button");
    const allUs = await render(GUIDE_PATH, { withDb: true, events: EVENTS.map(toUs), dbOptions: { priceRows: rowsFor } });
    const usPanel = allUs.main.match(/<section class="nested-panel price-cheapest"[\s\S]*?<\/section>/)?.[0] || "";
    assert(!/US and Canada/.test(text(usPanel)), "when the overall cheapest is already a US date there is no second line");
    const oneUs = await render(GUIDE_PATH, { withDb: true, events: EVENTS.map((event) => (event.id === "pg-lon-1" ? toUs(event) : event)), dbOptions: { priceRows: rowsFor } });
    assert(!/US and Canada/.test(text(oneUs.main.match(/<section class="nested-panel price-cheapest"[\s\S]*?<\/section>/)?.[0] || "")), "a single priced US date gives no regional line");
  }
  // 2026-11-06: the artist page opens with the same cheapest pick (owner request
  // to make the cheapest ticket findable on the first phone screen).
  const artistPage = await render("/artists/oasis");
  const artistLead = artistPage.main.match(/<div data-artist-lead>[\s\S]*?(?=<div id="artistShowBoard"|$)/)?.[0] || "";
  const artistCheapest = artistLead.match(/<section class="nested-panel price-cheapest"[\s\S]*?<\/section>/)?.[0] || "";
  assert(/<h2 id="artistCheapestTitle">Cheapest Oasis tickets<\/h2>/.test(artistCheapest), "the artist page lead names the cheapest ticket");
  assert(
    (() => { const t = text(artistCheapest); return t.includes("GBP 182") && t.includes("listed price · fees not confirmed") && t.includes("Fri, Sep 11, 2026 · Manchester (Heaton Park)") && t.includes("View on Vivid Seats") && t.includes("Cheapest listed price of 2 priced dates."); })() && /datetime="2026-08-09T09:00/.test(artistCheapest),
    `the artist-page pick carries site, date, place and check time (got ${text(artistCheapest).slice(0, 240)})`
  );
  assert(artistCheapest.replace(/&amp;/g, "&").includes("ctaLocation=artist_cheapest") && artistLead.indexOf("price-cheapest") < artistLead.indexOf("price-guide-link"), "the artist-page pick sits under the intro, before the price-guide link, and reports its own cta location");
  assert(text(artistCheapest).includes("from GBP 182, Fri, Sep 11, 2026 · Manchester"), "the cheapest button names its price, date and city for screen readers (the visible label is \"View on <seller>\")");
  assert(/checked/i.test(text(artistCheapest)) && (text(artistCheapest).match(/fees not confirmed/g) || []).length === 1, "the artist-page pick shows its check time and states the fee basis once, beside the price");
  // 2026-11-22: the artist page also counts recent same-site price changes,
  // and says nothing about which date is dearest or cheapest.
  const dataBlock = artistPage.html.match(/<section class="nested-panel" aria-labelledby="artistPriceDataTitle"[\s\S]*?<\/section>/)?.[0] || "";
  assert(text(dataBlock).includes("Last 30 days"), "the artist page carries a price-data block");
  assert(text(dataBlock).includes("2 of 2 priced dates changed price (1 lower, 1 higher)."), "the block counts same-site moves");
  assert(text(dataBlock).includes("not a forecast") && !/GBP|highest|dearest|most expensive|cheapest/i.test(text(dataBlock)), "the block prints no figure, ranks no date and makes no timing claim");
  assert(artistPage.html.indexOf('id="artistPriceDataTitle"') > artistPage.html.indexOf('id="artistShowBoard"'), "the block sits below the date board, out of the lead");
  assert(!/<details[^>]*>(?:(?!<\/details>)[\s\S])*artistPriceDataTitle/.test(artistPage.html), "the block is outside every closed dropdown");
  const noDb = await render("/artists/oasis", { withDb: false });
  assert(!noDb.html.includes("artistPriceDataTitle"), "with no price data the block does not render");
  assert(/The cheapest listed price of the 2 priced dates is GBP\s182 on Vivid Seats, for Fri, Sep 11, 2026 in Manchester, checked/.test(text(page.main)), "the cheapest-tickets FAQ answers with the same pick");
  assert(/<div class="action-row"><a[^>]+href="\/artists\/oasis"[^>]*class="button button-primary"|<div class="action-row"><a[^>]+class="button button-primary"[^>]*href="\/artists\/oasis"/.test(page.main), "the lead's one primary action is comparing tickets on the artist page");
  // Owner review 2026-10-06: the summary comes straight after the lead, then
  // the per-date tables, then the supporting explanation.
  assert(page.main.indexOf('id="priceGuideCheapestTitle"') < page.main.indexOf('id="priceGuideDatesTitle"') && page.main.indexOf('id="priceGuideDatesTitle"') < page.main.indexOf('id="priceGuideFaceTitle"'), "the summary precedes the date tables, which precede supporting explanation");
  assert(/Where Oasis tickets are listed/.test(page.main) && /priceGuideMovesTitle/.test(page.main), "sites and recent movement keep their own sections (no duplicate at-a-glance cards)");
  assert((page.main.match(/>Compare this show<\/a>/g) || []).length === 6, "every date, including a priced date, links to all its exact-show ticket options");
  assert(page.main.includes('href="/artists/oasis#show-pg-man-1"'), "exact-show comparison goes to the artist card anchor");

  assert(/<h3 id="priceGuideCity-[^"]+">Oasis ticket prices in [^<]+/.test(page.main), "each city table is headed with the artist and city");
  const cityJumps = [...page.main.matchAll(/href="#(priceGuideCity-[^"]+)"/g)].map(match => match[1]);
  assert(cityJumps.length === 3 && new Set(cityJumps).size === cityJumps.length, "the city picker lists each current city once");
  for (const id of cityJumps) assert(page.main.includes(`<h3 id="${id}">`), "each city shortcut reaches its own displayed date table");
  assert(page.main.indexOf('id="priceGuideCheapestTitle"') < page.main.indexOf('<summary>Choose a city</summary>'), "the price summary remains before city navigation");
  const body = text(page.main);
  assert(body.includes("Face value: the official ticket price"), "the page answers the face-value question");
  assert(body.includes("This page doesn't show face value."), "and says plainly that it prints no face value");
  assert(body.includes("a date with no displayed price can still have tickets"), "missing displayed pricing is distinguished from ticket availability");
  assert(body.includes("Stale or unavailable prices are hidden"), "missing prices explain freshness without claiming inventory");
  assert(body.includes("GBP 182") && body.includes("GBP 395"), "each date keeps its own lowest listed price");
  assert(!body.includes("GBP 210") && !body.includes("GBP 420"), "only the same-event lowest lane is printed as the answer");
  const narrative = text(page.main.replace(/<a class="provider-cta[^\"]*"[^>]*>[\s\S]*?<\/a>/g, ""));
  assert(!/\bfrom (?:£|(?:USD|CAD|AUD|GBP|EUR)\s+)\d/i.test(narrative) && !/cheapest date/i.test(body) && !/price range/i.test(body), "no cross-date minimum, range or cheapest date");
  assert(!body.includes("Dublin"), "past dates never appear");
  assert(body.includes("Public on-sale"), "a date before its public on-sale says so");
  assert(body.includes("2 of 6 dates show a listed resale price right now"), "the at-a-glance count covers the checked dates");

  // Moves: one per priced date, attributed, newest change first.
  assert(body.includes("Vivid Seats down GBP 58: was GBP 240 on Aug 1, 2026, now GBP 182 since Aug 5, 2026"), "a fall is stated with its provider, size, previous figure and dates");
  assert(body.includes("TicketNetwork up GBP 45: was GBP 350 on Jul 30, 2026, now GBP 395"), "a rise is stated the same way");
  assert(body.indexOf("TicketNetwork up GBP 45") < body.indexOf("Vivid Seats down GBP 58"), "moves are ordered by when the price changed");
  assert(body.includes("1 lower and 1 higher"), "the summary counts per-date moves");

  // Every priced button is the tracked /api/out link with its own location.
  const outHrefs = [...page.main.matchAll(/href="(\/api\/out\?[^"]+)"/g)].map((m) => m[1]);
  assert(outHrefs.length >= 2, "priced dates link out through /api/out");
  assert(outHrefs.every((href) => href.includes("ctaLocation=price_guide")), "the guide's CTAs carry the price_guide location");
  // The next dates and their buttons open the guide, before the date tables.
  assert(page.main.indexOf('id="artistNextDatesTitle"') > page.main.indexOf('id="priceGuideTitle"') && page.main.indexOf('id="artistNextDatesTitle"') < page.main.indexOf('id="priceGuideDatesTitle"'), "the guide opens with its next dates");
  assert(!/href="#show-/.test(page.main.match(/<section[^>]*aria-labelledby="artistNextDatesTitle"[\s\S]*?<\/section>/)?.[0] || ""), "the guide's next dates link to the artist page's cards, not this page");
  assert(CTA_LOCATIONS.includes("price_guide"), "price_guide is in the allowlist, or /api/out discards it");
  assert(!/href="https:\/\/www\.(vividseats|ticketnetwork)/.test(page.main), "no raw affiliate URL on the page");
  assert(page.main.includes("About prices, seller order"), "a page with ticket buttons carries the money disclosure");

  // Cross-links: up to the artist page and across to the multi-date city page.
  assert(page.main.includes('href="/artists/oasis"'), "the guide links the transactional artist page");
  assert(page.main.includes('href="/artists/oasis/tickets/manchester-united-kingdom"'), "the guide links an indexable artist-city page");
  assert(!page.main.includes('href="/artists/oasis/tickets/cardiff-united-kingdom"'), "a single-date city is not linked");

  const schema = page.html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g) || [];
  const ld = schema.join("");
  assert(ld.includes('"WebPage"') && ld.includes('"BreadcrumbList"'), "the guide emits WebPage and BreadcrumbList");
  assert(!ld.includes('"MusicEvent"') && !ld.includes('"Offer"'), "the guide emits no MusicEvent or Offer");
  assert(ld.includes('"FAQPage"'), "the guide emits a FAQPage");
  const faqQuestions = [...ld.matchAll(/"@type":"Question","name":"([^"]+)"/g)].map((m) => m[1]);
  assert(faqQuestions.length >= 3 && faqQuestions.includes("How much are Oasis tickets?"), "the FAQPage answers how much tickets cost");
  assert(faqQuestions.every((question) => body.includes(question)), "every FAQPage question is visible on the page");
  assert(faqQuestions.includes("Do Oasis ticket prices include fees?") && faqQuestions.includes("Are Oasis resale tickets more than face value?"), "the FAQPage answers the fee and face-value questions");
  assert(body.includes("There isn't a reliable best moment to buy"), "the timing answer predicts nothing");
  assert(classifyPageType(GUIDE_PATH) === "artist_price_guide", "analytics records the guide as its own page type");
}

{
  const page = await render(GUIDE_PATH, { withDb: "failing" });
  const body = text(page.main);
  assert(page.status === 200, "the guide renders when D1 fails");
  assert(!body.includes("No listed price right now"), "a failed read never reports a snapshot as absent");
  assert(!body.includes("show a listed resale price right now"), "with no price read, the page claims nothing about prices");
  assert(!body.includes("How Oasis resale prices have moved"), "and renders no move section");
  assert(body.includes("Prices couldn't be loaded just now"), "failed reads are explained near the top without implying zero coverage");
}

// Tour price history: one chart per site in its own currency, near the top,
// only with 7+ recorded days, and no "cheapest/save" wording.
{
  const day = (n) => new Date(Date.parse("2026-07-20T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);
  const tourRows = [];
  for (let n = 0; n < 12; n += 1) tourRows.push({ provider: "vivid-seats", currency: "GBP", observed_date: day(n), low: 180 + n, shows: 2 });
  for (let n = 0; n < 3; n += 1) tourRows.push({ provider: "ticketnetwork", currency: "GBP", observed_date: day(n), low: 300, shows: 1 });
  const page = await render(GUIDE_PATH, { withDb: true, dbOptions: { tourRows } });
  const section = page.main.match(/<section[^>]*priceGuideHistoryTitle[^]*?<\/section>/)?.[0] || "";
  assert(section.includes("Oasis ticket prices over time"), "the price guide shows the tour price history section");
  assert((section.match(/<svg class="price-history-spark price-chart"/g) || []).length === 2, "one site with 7+ recorded days is charted, as a last-7-days view and an all-days view");
  assert(text(section).includes("Vivid Seats: GBP 180 to GBP 191 · 12 days"), "the chart names the site, currency, range and days");
  assert(text(section).includes("may not include all fees") && text(section).includes("final total") && !text(section).includes("before fees") && text(section).includes("sites are not compared"), "the section states the price basis");
  assert(!/\b(cheapest|save|guarantee)/i.test(text(section)), "no cheapest/save/guarantee wording in the history section");
  assert(page.main.indexOf("id=\"priceGuideHistoryTitle\"") > page.main.indexOf("id=\"priceGuideDatesTitle\""), "the date tables (with the buy buttons) sit above the history chart");
  const none = await render(GUIDE_PATH, { withDb: true, dbOptions: {} });
  assert(!none.main.includes("priceGuideHistoryTitle"), "no recorded history, no section");
}

// Week trend line: from recorded days only; stale recordings (the July fixture above) show none.
{
  const recent = (n) => new Date(Date.now() - (11 - n) * 86400000).toISOString().slice(0, 10);
  const tourRows = [];
  for (let n = 0; n < 12; n += 1) tourRows.push({ provider: "vivid-seats", currency: "GBP", observed_date: recent(n), low: 200 - n * 2, shows: 2 });
  const page = await render(GUIDE_PATH, { withDb: true, dbOptions: { tourRows } });
  const section = page.main.match(/<section[^>]*priceGuideHistoryTitle[^]*?<\/section>/)?.[0] || "";
  assert(/Vivid Seats[\s\S]*A week ago GBP 192 [^·]+ · now down 7%/.test(text(section)), "the history section states the week change from two recorded days");
  assert(!/\b(cheapest|save|guarantee)/i.test(text(section)), "the trend line adds no cheapest/save wording");
}

for (const dbOptions of [{ historyRows: [] }, { historyFails: true }]) {
  const page = await render(GUIDE_PATH, { withDb: true, dbOptions });
  const body = text(page.main);
  assert(body.includes("No recent price move can be shown") && !body.includes("No recorded change in the last"), "absent or failed history never asserts unchanged prices");
  assert(body.includes("GBP 182 on Vivid Seats"), "a history failure does not hide an eligible current price");
}

for (const priceRows of [[], PRICE_ROWS.map((row) => ({ ...row, expires_at: "2026-08-08T09:00:00Z" }))]) {
  const page = await render(GUIDE_PATH, { withDb: true, dbOptions: { priceRows } });
  const body = text(page.main);
  assert(body.includes("No listed resale price is showing for these dates right now") && !body.includes("GBP 182"), "empty and expired cache rows give an honest price-free answer");
  assert(body.includes("A fresh, verified SeatGeek price may be shown with its source and check time") && !body.includes("Ticketmaster, SeatGeek and Ticket Liquidator links carry no price"), "price guidance allows an attributed, fresh SeatGeek snapshot");
  assert(!body.includes("How Oasis resale prices have moved"), "withheld current prices cannot publish historical moves");
}

{
  const events = JSON.parse(await read("public/data/events.json"));
  const guidePath = "/artists/lizzy-mcalpine/ticket-prices";
  assert(guides.priceGuideRegistered("lizzy-mcalpine"), "Lizzy has the owner-requested approved guide");
  const page = await render(guidePath, { withDb: false, events });
  assert(page.status === 200 && page.robots.startsWith("index,follow"), "Lizzy's repository dates qualify for an indexable guide");
  assert(page.html.includes(`rel="canonical" href="${ORIGIN}${guidePath}"`), "Lizzy's canonical is the durable price-guide URL");
  assert(text(page.title) === "Lizzy McAlpine Ticket Prices 2027 | How Much Are Tickets?", "Lizzy's generated title matches the evidenced price intent");
  assert(text(page.main).includes("Lizzy McAlpine ticket prices for 2027"), "Lizzy's H1 retains the clear price intent");
  const artist = await render("/artists/lizzy-mcalpine", { withDb: false, events });
  assert(artist.main.includes(`href="${guidePath}"`), "Lizzy's artist page naturally links into the guide");
  // Once every date has passed, the report describes the last tour, not a
  // choice the reader can still make.
  const finished = await render("/artists/lizzy-mcalpine", { withDb: false, events: events.filter((e) => !JSON.stringify(e).includes("lizzy-mcalpine")) });
  const finishedLink = text(finished.html.match(/<p class="artist-city-report-link">([\s\S]*?)<\/p>/)?.[1] || "");
  assert(finishedLink === "How Lizzy McAlpine ticket prices compared city by city on the last tour", "with no upcoming dates the report link is past tense");
  const city = await render("/artists/lizzy-mcalpine/tickets/glasgow-united-kingdom", { withDb: false, events });
  assert(city.main.includes(`href="${guidePath}"`), "Lizzy's single-date city page also links into the guide");
}

{
  const artist = await render("/artists/oasis");
  assert(artist.main.includes(`href="${GUIDE_PATH}"`), "the artist page links its price guide");
  const city = await render("/artists/oasis/tickets/manchester-united-kingdom");
  assert(city.main.includes(`href="${GUIDE_PATH}"`), "the artist-city page links the price guide");
}

{
  const missing = await render("/artists/zach-bryan/ticket-prices");
  assert(
    missing.status === 404 || (missing.status === 301 && missing.location.endsWith("/artists/zach-bryan")),
    "an unlisted artist whose data does not clear the guide gate has no guide page"
  );
  const unknown = await render("/artists/not-an-artist/ticket-prices");
  assert(unknown.status === 404, "an unknown artist 404s");
  const between = await render(GUIDE_PATH, { withDb: true, events: EVENTS.filter((event) => event.id === "pg-past") });
  assert(between.status === 301 && between.location.endsWith("/artists/oasis"), "a guide with no upcoming date redirects to the artist page");
}

{
  const onlyOneCity = EVENTS.filter((event) => event.city === "Manchester");
  const page = await render(GUIDE_PATH, { withDb: true, events: onlyOneCity });
  assert(page.status === 200 && page.robots.startsWith("noindex"), "a guide below its gate renders noindex,follow");
}

// ─── part 4: the launch queue ───────────────────────────────────────────────

{
  const launch = EVENTS.slice(0, 6).map((event, index) => ({
    ...event,
    id: `launch-${index}`,
    artist_slug: "fixture-launch",
    public_onsale_at: "2026-08-01T09:00:00Z"
  }));
  const candidates = guides.priceGuideLaunchCandidates([...EVENTS, ...launch], [
    { slug: "oasis", name: "Oasis" },
    { slug: "fixture-launch", name: "Fixture Launch" }
  ]);
  assert(candidates.length === 1 && candidates[0].slug === "fixture-launch", "a fresh on-sale run is proposed and a live guide is not");
  assert(candidates[0].launchShowCount === 6 && candidates[0].wouldIndex, "the proposal carries its launch size and gate verdict");
}

// ─── part 5: the edge cache ─────────────────────────────────────────────────
// Workers' Cache API, faked: a guide render is stored on a miss, served from
// the colo cache while fresh, served stale with one background re-render, and
// nothing else (other routes, failed renders) is ever stored.

{
  const store = new Map();
  // The fixture's price rows expire at 2026-08-10T09:00Z.
  let now = Date.parse("2026-08-09T09:00:00Z");
  const realNow = Date.now;
  Date.now = () => now;
  globalThis.caches = {
    default: {
      async match(key) {
        const hit = store.get(key.url);
        return hit ? hit.clone() : undefined;
      },
      async put(key, response) {
        store.set(key.url, response);
      }
    }
  };
  let renders = 0;
  const storedFor = (pathname) => {
    const hit = [...store.entries()].find(([url]) => url.startsWith(`${ORIGIN}${pathname}?edge-v=`) && !url.includes("utm_"));
    return hit ? hit[1] : undefined;
  };
  let envOverrides = {};
  const serve = async (pathname, withDb = true) => {
    const pending = [];
    const baseEnv = { ...env({ withDb }), ...envOverrides };
    const countingEnv = {
      ...baseEnv,
      ASSETS: {
        fetch: (request) => {
          if (new URL(request.url).pathname === "/") renders += 1;
          return baseEnv.ASSETS.fetch(request);
        }
      }
    };
    const response = await middlewareModule.onRequest({
      request: new Request(`${ORIGIN}${pathname}?utm_source=x`),
      env: countingEnv,
      next: () => new Response("static-asset", { status: 200 }),
      waitUntil: (promise) => pending.push(promise)
    });
    const html = await response.text();
    await Promise.all(pending);
    return { response, html };
  };
  try {
    const miss = await serve(GUIDE_PATH);
    assert(miss.response.headers.get("x-ttc-edge-cache") === "MISS" && renders === 1, "a first guide request renders and reports a miss");
    assert(storedFor(GUIDE_PATH), "the render is stored under the path and config version, without the visitor's query string");
    assert(miss.response.headers.get("cache-control") === "no-cache, max-age=0, must-revalidate", "the browser header is unchanged");
    assert(!miss.response.headers.has("x-ttc-edge-valid-until"), "the render's validity bound never reaches the visitor");
    assert(text(miss.html).includes("GBP 182"), "the cached render carries live prices");

    now += 60_000;
    const hit = await serve(GUIDE_PATH);
    assert(hit.response.headers.get("x-ttc-edge-cache") === "HIT" && renders === 1, "a fresh copy is served without rendering");
    assert(hit.html === miss.html, "the cached copy is the same page");
    assert(hit.response.headers.get("cache-control") === "no-cache, max-age=0, must-revalidate", "a cached copy carries the browser header");
    assert(!hit.response.headers.has("x-ttc-rendered-at"), "the internal timestamp never reaches the visitor");

    now += 600_000;
    const stale = await serve(GUIDE_PATH);
    assert(stale.response.headers.get("x-ttc-edge-cache") === "STALE" && renders === 2, "a stale copy is served while one background render replaces it");
    assert(Number(storedFor(GUIDE_PATH).headers.get("x-ttc-rendered-at")) === now, "the background render refreshes the stored copy");

    now += 600_000;
    const before = renders;
    const burst = await Promise.all([serve(GUIDE_PATH), serve(GUIDE_PATH), serve(GUIDE_PATH)]);
    assert(burst.every((hit) => hit.response.headers.get("x-ttc-edge-cache") === "STALE") && renders === before + 1, "a burst of stale hits shares one background render");

    now += 5 * 3600_000;
    const rendersBeforeExpiry = renders;
    const expired = await serve(GUIDE_PATH);
    assert(expired.response.headers.get("x-ttc-edge-cache") === "MISS" && renders === rendersBeforeExpiry + 1, "past the stale window the visitor waits for a fresh render");

    let locationChecked = 0;
    const otherRoute = await serve("/artists");
    assert(!otherRoute.response.headers.has("x-ttc-edge-cache") && !storedFor("/artists"), "other routes are never edge cached");
    const artistMiss = await serve("/artists/oasis");
    assert(artistMiss.response.headers.get("x-ttc-edge-cache") === "MISS" && !artistMiss.response.headers.has("x-ttc-edge-valid-until"), "an artist page is rendered and stored on a miss, without leaking the validity bound");
    const artistRenders = renders;
    now += 30 * 1000;
    const artistHit = await serve("/artists/oasis");
    assert(artistHit.response.headers.get("x-ttc-edge-cache") === "HIT" && renders === artistRenders, "a fresh artist page copy is served without rendering");
    now += 40 * 1000;
    const artistStale = await serve("/artists/oasis");
    assert(artistStale.response.headers.get("x-ttc-edge-cache") === "STALE", "an artist page copy goes stale after one minute");
    now += 361 * 1000;
    const artistExpired = await serve("/artists/oasis");
    assert(artistExpired.response.headers.get("x-ttc-edge-cache") === "MISS", "an artist page copy is never served past five stale minutes");
    assert(Number(storedFor("/artists/oasis").headers.get("x-ttc-edge-expires-at")) <= Date.parse("2026-08-10T09:00:00Z"), "an artist page copy expires no later than its earliest price snapshot");
    // City and venue pages (2026-12-09) use the artist windows and the same bound.
    for (const locationPath of ["/cities/manchester-united-kingdom", "/venues/heaton-park-manchester"]) {
      const locationMiss = await serve(locationPath);
      if (locationMiss.response.status !== 200) continue;
      assert(locationMiss.response.headers.get("x-ttc-edge-cache") === "MISS" && !locationMiss.response.headers.has("x-ttc-edge-valid-until"), `${locationPath} is rendered and stored on a miss`);
      const locationRenders = renders;
      now += 30 * 1000;
      assert((await serve(locationPath)).response.headers.get("x-ttc-edge-cache") === "HIT" && renders === locationRenders, `${locationPath} serves a fresh copy without rendering`);
      assert(Number(storedFor(locationPath).headers.get("x-ttc-edge-expires-at")) <= Date.parse("2026-08-10T09:00:00Z"), `${locationPath} copy expires no later than its earliest price snapshot`);
      locationChecked += 1;
    }
    assert(locationChecked > 0, "at least one location page was exercised by the edge-cache test");
    // The home page (2026-12-11) uses the artist windows; its copy also dies at
    // the next on-sale or show start it could list.
    const homeMiss = await serve("/");
    assert(homeMiss.response.status === 200 && homeMiss.response.headers.get("x-ttc-edge-cache") === "MISS" && !homeMiss.response.headers.has("x-ttc-edge-valid-until"), "the home page is rendered and stored on a miss");
    assert(storedFor("/"), "the home render is stored");
    {
      const homeRenders = renders;
      now += 30 * 1000;
      assert((await serve("/")).response.headers.get("x-ttc-edge-cache") === "HIT" && renders === homeRenders, "the home page serves a fresh copy without rendering");
      assert(Number(storedFor("/").headers.get("x-ttc-edge-expires-at")) <= Date.parse("2026-08-10T09:00:00Z"), "the home copy expires no later than its earliest price snapshot");
    }
    now = Date.parse("2026-08-09T09:00:00Z") + 0;
    const unknown = await serve("/artists/not-an-artist/ticket-prices");
    assert(unknown.response.status !== 200 && !storedFor("/artists/not-an-artist/ticket-prices"), "a non-200 guide response is never stored");

    // A copy dies with the earliest price snapshot it shows, fresh or stale.
    store.clear();
    now = Date.parse("2026-08-10T08:58:00Z");
    await serve(GUIDE_PATH);
    assert(Number(storedFor(GUIDE_PATH).headers.get("x-ttc-edge-expires-at")) === Date.parse("2026-08-10T09:00:00Z"), "the stored copy expires with its earliest price snapshot");
    now = Date.parse("2026-08-10T08:59:00Z");
    assert((await serve(GUIDE_PATH)).response.headers.get("x-ttc-edge-cache") === "HIT", "before the snapshot expires the copy is served");
    now = Date.parse("2026-08-10T09:00:30Z");
    const afterExpiry = await serve(GUIDE_PATH);
    assert(afterExpiry.response.headers.get("x-ttc-edge-cache") === "MISS" && !text(afterExpiry.html).includes("GBP 182"), "after it expires the visitor gets a fresh render without the withdrawn price");

    // A kill switch or deploy changes the key, so old HTML is never served.
    store.clear();
    await serve(GUIDE_PATH);
    envOverrides = { VIVIDSEATS_PRICE_DISPLAY_ENABLED: "false" };
    const switched = await serve(GUIDE_PATH);
    assert(switched.response.headers.get("x-ttc-edge-cache") === "MISS" && store.size === 2, "flipping a provider flag starts a fresh cache key");
    envOverrides = {};

    // A render whose price read failed is served but never stored.
    store.clear();
    const failed = await serve(GUIDE_PATH, "failing");
    assert(failed.response.status === 200 && !storedFor(GUIDE_PATH), "a render with a failed price read is never stored");
  } finally {
    delete globalThis.caches;
    Date.now = realNow;
  }
}

// ─── part 4: comparison-guide reading order (owner review 2026-12-04) ──────
// Rendered through the middleware with priced dates: on each of the three
// guides with a buy path, the guide's own editorial sections come first and
// the "Compare prices for a real show" panel follows them, with its artist
// headings as h3 so they stay out of the "On this page" list.
for (const guidePath of router.GUIDE_BUY_PATHS) {
  const page = await render(guidePath);
  assert(page.status === 200, `${guidePath} renders`);
  const panelAt = page.main.indexOf('class="section-grid guide-buy-path"');
  assert(panelAt > 0, `${guidePath} shows the buy path when two sellers are priced`);
  const editorial = [...page.main.matchAll(/class="nested-panel editorial-section"/g)].map((m) => m.index);
  assert(editorial.length >= 2, `${guidePath} renders its editorial sections`);
  assert(editorial.every((index) => index < panelAt), `${guidePath}: every editorial section precedes the buy path`);
  const panel = page.main.slice(panelAt);
  assert((panel.match(/<h2\b/g) || []).length >= 1 && /<h3 id="guideBuy0">/.test(panel), `${guidePath}: artist headings in the panel are h3`);
  const contents = (page.main.match(/<nav aria-label="On this page">([\s\S]*?)<\/nav>/) || [])[1] || "";
  assert(contents && !contents.includes(`${ARTIST.name}: next date`), `${guidePath}: artist headings stay out of the contents list`);
}


// ─── finished-tour recap: last listed prices before recent past dates ───────
{
  const past = [
    fixtureEvent({ id: "pg-past-1", city: "Leeds", venue: "First Direct Arena", iso: "2026-07-20T18:00:00Z" }),
    fixtureEvent({ id: "pg-past-2", city: "Glasgow", venue: "OVO Hydro", iso: "2026-07-25T18:00:00Z" }),
    fixtureEvent({ id: "pg-past-3", city: "Cardiff", venue: "Utilita Arena", iso: "2026-07-28T18:00:00Z" })
  ];
  let asked = null;
  const finalRows = [
    { event_id: "pg-past-1", provider: "vivid-seats", currency: "GBP", observed_date: "2026-07-20", price: 61, sites: 2 },
    { event_id: "pg-past-1", provider: "ticketnetwork", currency: "GBP", observed_date: "2026-07-20", price: 75.5, sites: 2 },
    { event_id: "pg-past-2", provider: "ticketnetwork", currency: "GBP", observed_date: "2026-07-24", price: 88, sites: 1 },
    { event_id: "pg-past-3", provider: "seatgeek", currency: "USD", observed_date: "2026-07-28", price: 40, sites: 1 }
  ];
  const page = await render("/artists/oasis", { withDb: true, events: past, dbOptions: { finalRows, onFinal: (pairs, lanes) => { asked = { pairs, lanes }; } } });
  const section = page.html.match(/<section[^>]*aria-labelledby="artistPastPricesTitle"[\s\S]*?<\/section>/)?.[0] || "";
  assert(asked && asked.pairs.length === 3, "an artist with no upcoming date asks for its recent past dates");
  assert(asked.pairs.some(([id, day]) => id === "pg-past-2" && day === "2026-07-25"), "each past date is bounded by the UTC date its show started");
  assert(!asked.lanes.includes("seatgeek"), "a lane whose price display is off is never read");
  assert(section.includes("ticket prices before recent shows"), "the recap renders on the empty artist page");
  assert(text(section).includes("GBP 61 on Vivid Seats") && !text(section).includes("75.5"), "each date shows its lowest listed price per currency, with the site");
  assert(text(section).includes("Glasgow, OVO Hydro") && text(section).includes("GBP 88 on TicketNetwork"), "each row names the city, venue and site");
  assert(!text(section).includes("SeatGeek") && !text(section).includes("Cardiff"), "a site whose price display is off never prints, even if a row comes back");
  assert(text(section).includes("Listed prices, not what anyone paid"), "the note never claims what fans paid");
  assert(!/cheapest|save|deal/i.test(text(section)), "no unsupported buying claims");
  let readOnPopulated = false;
  const upcoming = await render("/artists/oasis", { withDb: true, dbOptions: { finalRows, onFinal: () => { readOnPopulated = true; } } });
  assert(!readOnPopulated && !upcoming.html.includes("artistPastPricesTitle"), "a page with upcoming dates neither reads nor renders the recap");
  const one = await render("/artists/oasis", { withDb: true, events: past, dbOptions: { finalRows: finalRows.slice(0, 1) } });
  assert(!one.html.includes("artistPastPricesTitle"), "a single priced date is not a tour recap");
}

// By-city ranking: a StubHub row carries "(before fees)" beside its price and a
// note explains its rank; Def Leppard alone shows the ranking under the
// cheapest panel, every other guide keeps it below the date tables.
{
  const withStubhub = (show) => {
    const url = `https://www.stubhub.ie/fixture-${show.id}-tickets/event/${show.id.length + 7000000}`;
    return { ...show, stubhub_international_url: url, provider_links: { ...(show.provider_links || {}), "stubhub-international": { event_id: String(show.id.length + 7000000), url, verified: true, last_verified_at: "2026-08-01", availability_status: "listed" } } };
  };
  const cityEvents = [
    fixtureEvent({ id: "rk-lee-1", city: "Leeds", venue: "First Direct Arena", iso: "2026-09-11T18:00:00Z" }),
    fixtureEvent({ id: "rk-gla-1", city: "Glasgow", venue: "OVO Hydro", iso: "2026-09-12T18:00:00Z" }),
    fixtureEvent({ id: "rk-bri-1", city: "Bristol", venue: "Ashton Gate", iso: "2026-09-13T18:00:00Z" }),
    fixtureEvent({ id: "rk-lon-1", city: "London", venue: "Wembley Stadium", iso: "2026-09-14T18:00:00Z" })
  ].map(withStubhub);
  const priceRows = [
    snapshot("rk-lee-1", "ticketnetwork", 120),
    snapshot("rk-gla-1", "vivid-seats", 130),
    snapshot("rk-bri-1", "ticketnetwork", 150),
    { ...snapshot("rk-lon-1", "stubhub-international", 110), source: "stubhub_international_impact_marketplace_api" }
  ];
  const rankOf = (html) => html.indexOf("lowest listed ticket by city");
  const oasis = await render("/artists/oasis/ticket-prices", { withDb: true, events: cityEvents, dbOptions: { priceRows } });
  assert(rankOf(oasis.main) > 0, "the by-city ranking renders for the fixture");
  const rank = oasis.main.slice(rankOf(oasis.main), oasis.main.indexOf("</section>", rankOf(oasis.main)));
  assert(/GBP\s?110(?:\.00)? \(before fees\)/.test(text(rank)), "a StubHub ranking row says its price is before fees");
  assert(!/GBP\s?120(?:\.00)? \(before fees\)/.test(text(rank)), "other sellers' rows carry no fee mark");
  assert(text(rank).includes("ranked as if about 27% higher"), "the ranking explains how StubHub rows are ordered");
  assert(oasis.main.indexOf("resale prices by date") < rankOf(oasis.main), "by default the ranking stays below the date tables");
  const leppardEvents = cityEvents.map((show) => ({ ...show, artist_slug: "def-leppard", artist_name: "Def Leppard", event_name: "Def Leppard: Fixture Tour" }));
  const leppard = await render("/artists/def-leppard/ticket-prices", { withDb: true, events: leppardEvents, dbOptions: { priceRows } });
  assert(leppard.status === 200 && rankOf(leppard.main) > 0, "the Def Leppard guide renders its ranking");
  assert(leppard.main.indexOf("Cheapest Def Leppard tickets") < rankOf(leppard.main) && rankOf(leppard.main) < leppard.main.indexOf("resale prices by date"), "Def Leppard's ranking sits under the cheapest panel and above the date tables");
  assert((leppard.main.match(/lowest listed ticket by city/g) || []).length === 1, "the ranking appears once");
}

console.log(`price-guides: ${passed} assertions passed.`);
