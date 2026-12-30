// Date-controlled tests for the shared city and venue page templates.
// Run standalone (node scripts/location-pages.test.mjs) and as part of
// `npm run test:mvp`.
//
// These templates render every /cities/<slug> and /venues/<slug> URL, so a
// sentence added to either is published hundreds of times over. The tests lock
// the contract that keeps them useful:
//
//   * every visible claim is derived from the upcoming events the page lists;
//   * the counts are stated once, in the lead, and never restated;
//   * the removed filler (an "at a glance" summary, a coverage panel, a
//     verification-recency paragraph, a templated FAQ) does not come back, and
//     nothing was generated to replace it;
//   * a record with no upcoming shows produces a short, accurate empty state
//     rather than a page-shaped frame around nothing;
//   * metadata, canonical URL, structured data and indexability are unchanged
//     by the trim — including the FAQPage node, which had to go with the
//     visible FAQ it mirrored.
//
// The fixture is synthetic and rendered against a pinned clock, so it exercises
// city and venue records with a fixed shape rather than whatever today's
// events.json happens to contain. Real-data coverage of the same routes stays
// in scripts/audit-internal-links.mjs and scripts/smoke-prelaunch.mjs.

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ORIGIN = "https://tourticketcompare.com";

let passed = 0;
function assert(condition, message) {
  if (!condition) throw new Error(`location-pages: ${message}`);
  passed += 1;
}

// The clock is pinned before the router is imported so every "is this show
// upcoming?" comparison in the derivations sees the same instant.
const NOW_ISO = "2026-08-09T12:00:00Z";
const NOW_MS = Date.parse(NOW_ISO);
assert(Number.isFinite(NOW_MS), "the pinned test clock must be a valid ISO timestamp");
Date.now = () => NOW_MS;

const read = (relativePath) => fs.readFile(path.join(root, relativePath), "utf8");
const load = (relativePath) => import(pathToFileURL(path.join(root, relativePath)));

const [middlewareModule, routerModule] = await Promise.all([
  load("functions/_middleware.js"),
  load("functions/[[path]].js")
]);
const { renderCityPageBody, renderVenuePageBody } = routerModule;
assert(typeof renderCityPageBody === "function", "the router exports renderCityPageBody");
assert(typeof renderVenuePageBody === "function", "the router exports renderVenuePageBody");

const { deriveCities, findCity } = await load("functions/_cities.js");
const { deriveVenues, findVenue } = await load("functions/_venues.js");

// ─── fixture ────────────────────────────────────────────────────────────────

// Two artists whose editorial record is indexable, so the templates take their
// linking path rather than the plain-text fallback.
const artistsMeta = JSON.parse(await read("public/data/artists.json"));
const indexableArtists = artistsMeta
  .filter((artist) => artist?.indexing_status === "indexable_with_substantial_content")
  .slice(0, 2);
assert(indexableArtists.length === 2, "the fixture needs two editorially indexable artists to link to");
const [artistA, artistB] = indexableArtists.map((artist) => ({
  slug: String(artist.slug),
  name: String(artist.name || artist.slug)
}));

const CITY = "Springfield";
const COUNTRY = "United States";
const CITY_SLUG = "springfield-united-states";
const MAIN_VENUE = "Springfield Arena";
const MAIN_VENUE_SLUG = "springfield-arena-springfield";
const SECOND_VENUE = "Riverside Hall";

// A US evening show is already the next calendar day in UTC. The fixture keeps
// that case in every row so a regression back to UTC labelling is visible as a
// wrong weekday rather than as an invisible off-by-one.
function fixtureEvent({ id, artist, venue, iso }) {
  const ticketmasterUrl = `https://www.ticketmaster.com/event/${id.toUpperCase()}`;
  return {
    id,
    artist_slug: artist.slug,
    artist_name: artist.name,
    event_name: `${artist.name}: Fixture Tour`,
    city: CITY,
    country: COUNTRY,
    venue,
    datetime_iso: iso,
    timezone: "America/Chicago",
    tour_name: "Fixture Tour",
    status: "announced",
    ticketmaster_event_id: id.toUpperCase(),
    ticketmaster_url: ticketmasterUrl,
    seatgeek_url: "",
    vividseats_url: "",
    source_type: "ticketmaster",
    source_url: ticketmasterUrl,
    last_verified_at: "2026-08-01",
    provider_links: {
      ticketmaster: {
        event_id: id.toUpperCase(),
        url: ticketmasterUrl,
        verified: true,
        last_verified_at: "2026-08-01",
        availability_status: "on_sale"
      }
    },
    verification_status: "human_verified"
  };
}

function withPriceLanes(event) {
  return {
    ...event,
    provider_links: {
      ...event.provider_links,
      "vivid-seats": { verified: true, url: `https://www.vividseats.com/fixture-tickets/production/${event.id}` },
      ticketnetwork: { verified: true, url: `https://www.ticketnetwork.com/tickets/${event.id}` }
    }
  };
}

// 5 upcoming shows / 2 artists / 2 venues, all with two listed-price lanes,
// clears the city gate; the 4 shows and 2 artists at Springfield Arena clear the
// venue gate (both need a run of comparable dates, CITY_MIN_COMPARABLE_SHOWS and
// VENUE_MIN_COMPARABLE_SHOWS).
const UPCOMING_EVENTS = [
  // Two listed-price lanes on every date: the comparison data every location
  // gate needs (docs/ROUTE_INDEXABILITY_POLICY.md § Comparison data).
  withPriceLanes(fixtureEvent({ id: "fixture-a1", artist: artistA, venue: MAIN_VENUE, iso: "2026-09-11T01:00:00Z" })),
  withPriceLanes(fixtureEvent({ id: "fixture-a2", artist: artistA, venue: MAIN_VENUE, iso: "2026-09-13T01:00:00Z" })),
  withPriceLanes(fixtureEvent({ id: "fixture-a4", artist: artistA, venue: MAIN_VENUE, iso: "2026-09-20T01:00:00Z" })),
  withPriceLanes(fixtureEvent({ id: "fixture-b1", artist: artistB, venue: MAIN_VENUE, iso: "2026-10-03T01:00:00Z" })),
  withPriceLanes(fixtureEvent({ id: "fixture-b2", artist: artistB, venue: SECOND_VENUE, iso: "2026-10-17T01:00:00Z" })),
  // Both artists also play a second city, so their Springfield artist-city
  // pages are not the artist page again (duplicates_artist_page).
  { ...fixtureEvent({ id: "fixture-a3", artist: artistA, venue: "Shelbyville Hall", iso: "2026-11-01T01:00:00Z" }), city: "Shelbyville" },
  { ...fixtureEvent({ id: "fixture-b3", artist: artistB, venue: "Shelbyville Hall", iso: "2026-11-02T01:00:00Z" }), city: "Shelbyville" }
];

// The same shows, every one of them in the past. This is what the site looks
// like once a run finishes and nothing new has been verified yet.
const EXPIRED_EVENTS = UPCOMING_EVENTS.map((event, index) => ({
  ...event,
  datetime_iso: `2026-0${index + 1}-05T01:00:00Z`
}));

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

function envWithEvents(events) {
  const assets = new Map(baseAssets);
  assets.set("/data/events.json", JSON.stringify(events));
  return {
    MOCK_MODE: "false",
    ALLOW_MOCK_PRICES: "false",
    TICKETMASTER_DISCOVERY_ENABLED: "false",
    ASSETS: {
      async fetch(request) {
        const body = assets.get(new URL(request.url).pathname);
        return body == null ? new Response("not found", { status: 404 }) : new Response(body, { status: 200 });
      }
    }
  };
}

async function render(pathname, events) {
  const response = await middlewareModule.onRequest({
    request: new Request(`${ORIGIN}${pathname}`),
    env: envWithEvents(events),
    next: () => new Response("static-asset", { status: 200 })
  });
  const html = await response.text();
  return {
    status: response.status,
    location: response.headers.get("Location") || "",
    html,
    main: (html.match(/<main id="mainContent">([\s\S]*?)<\/main>/) || [])[1] || "",
    robots: (html.match(/<meta name="robots" content="([^"]*)"/) || [])[1] || "",
    canonical: (html.match(/<link rel="canonical" href="([^"]*)"/) || [])[1] || "",
    title: (html.match(/<title>([^<]*)<\/title>/) || [])[1] || "",
    description: (html.match(/<meta name="description" content="([^"]*)"/) || [])[1] || "",
    schemaTypes: [...html.matchAll(/"@type":"([^"]+)"/g)].map((match) => match[1])
  };
}

function text(html) {
  return String(html)
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

function occurrences(haystack, needle) {
  return haystack.split(needle).length - 1;
}

// Copy that used to appear on every location page. None of it may return, and
// none of it may be replaced with a differently worded equivalent — the point
// of the trim was to remove the sections, not to rewrite them.
const FILLER_MARKERS = [
  "Short answer:",
  "At a glance:",
  "At a glance",
  "Verification recency",
  "Tracked date range",
  "Next tracked show",
  "Coverage",
  "concert FAQ",
  "<details>",
  "how the site works",
  "was verified",
  "Expired dates are removed automatically",
  "selective Tour Ticket Compare coverage",
  "verification and freshness gates",
  "runtime gates"
];

// ─── city page, with upcoming shows ─────────────────────────────────────────

const cityRecord = findCity(UPCOMING_EVENTS, CITY_SLUG);
assert(cityRecord?.showCount === 5, "fixture city derives five upcoming shows");
assert(cityRecord.indexable, "fixture city clears the show / artist / venue / publishable / comparable-date gate");

const cityPage = await render(`/cities/${CITY_SLUG}`, UPCOMING_EVENTS);
assert(cityPage.status === 200, "city page with upcoming shows returns 200");
const cityText = text(cityPage.main);

// One factual introduction, built from the record — counts and span both.
assert(
  cityText.includes(
    `5 upcoming shows in ${CITY}, ${COUNTRY}: 2 artists at 2 venues, from Thu, Sep 10, 2026 to Fri, Oct 16, 2026.`
  ),
  "city lead states the derived counts and local date span in one sentence"
);
assert(
  cityText.includes(`Checked tour dates only, not every event in ${CITY}.`),
  "city page keeps the selective-coverage disclosure the policy requires"
);
// Stated once. A second copy is the summary-of-the-summary the trim removed.
assert(occurrences(cityText, "5 upcoming shows") === 1, "city page states its show count exactly once");
assert(occurrences(cityText, "2 artists") === 1, "city page states its artist count exactly once");

// The dates themselves: every upcoming show is listed, labelled with the day it
// happens locally rather than in UTC.
assert(
  occurrences(cityPage.main, "<time datetime=") === cityRecord.showCount,
  "city page renders one dated listing per upcoming show"
);
assert(cityText.includes("Thu, Sep 10, 2026"), "city page labels a 01:00Z show with its local date, not the UTC one");
assert(!cityText.includes("Fri, Sep 11, 2026"), "city page uses no UTC date labels anywhere");
assert(cityText.includes(MAIN_VENUE) && cityText.includes(SECOND_VENUE), "city page groups shows under both venues");
// An artist with an indexable artist-city page here (three dates) is linked to
// that page rather than to an event-card anchor on the artist page.
assert(
  cityPage.main.includes(`href="/artists/${artistA.slug}/tickets/${CITY_SLUG}"`),
  "city page links an artist with an indexable artist-city page to that page"
);
// artistB has two Springfield dates. A new artist-city page needs three
// (ARTIST_CITY_NEW_PAGE_MIN_SHOWS, 2026-12-21), so its cards link the show card
// on the artist page instead of a noindex artist-city page.
assert(
  !cityPage.main.includes(`href="/artists/${artistB.slug}/tickets/${CITY_SLUG}"`) && cityPage.main.includes(`/artists/${artistB.slug}#show-`),
  "an artist with two dates on a new artist-city page links the artist-page card instead"
);
// One row per artist and venue, with the nights inside it (29 Dec 2026).
const cityRows = [...cityPage.main.matchAll(/<details class="city"[\s\S]*?<div class="city-body">[\s\S]*?<\/div><\/details>/g)].map((m) => m[0]);
assert(
  cityRows.some((row) => row.includes(`<h3>${artistA.name}</h3>`) && row.includes(`href="/artists/${artistA.slug}/tickets/${CITY_SLUG}"`)),
  "city page keeps each artist detail link inside that artist's row"
);
assert(
  /href="\/api\/out\?showId=[^"]+&amp;provider=ticketmaster/.test(cityPage.main),
  "city page surfaces the existing gated event-level ticket destination"
);
assert(
  occurrences(cityPage.main, '<article class="night') === cityRecord.showCount,
  "city page renders one night per upcoming source show"
);
assert(
  cityRows.every((row) => row.includes(`<h3>${artistA.name}</h3>`) || row.includes(`<h3>${artistB.name}</h3>`)) &&
    cityPage.main.includes(`<h3>${artistA.name}</h3>`) &&
    cityPage.main.includes(`<h3>${artistB.name}</h3>`),
  "city rows identify the performer even when the event name adds nothing"
);
assert(
  !cityPage.main.includes('data-copy-show-link='),
  "city cards omit copy-link controls until their client behavior is loaded on city routes"
);

// Ticket-comparison guidance is retained.
assert(cityText.includes(`Compare tickets for a ${CITY} concert`), "city page keeps its ticket-comparison section");
assert(
  cityText.includes("Each date's buttons open that exact show on the ticket site") &&
    cityText.includes("leads to more dates from that artist"),
  "city guidance directs visitors to the direct ticket CTA and retains artist pages for details"
);
assert(
  cityPage.main.includes('href="/guides/how-to-compare-concert-ticket-prices"') &&
    cityPage.main.includes('href="/guides/concert-ticket-fees-explained"'),
  "city page links the buying guides rather than restating them"
);
assert(cityText.includes("By Tour Ticket Compare"), "city page carries the site byline");
assert(!cityPage.main.includes('href="/about/ollie-taylor"'), "city page byline does not link the creator page");

// The nights are native <details> rows, so the FAQ marker is checked outside them.
const cityOutsideNights = cityPage.main.replace(/<article class="night[\s\S]*?<\/article>/g, "");
for (const marker of FILLER_MARKERS) {
  assert(!cityOutsideNights.includes(marker), `city page no longer renders template filler: "${marker}"`);
}

// Metadata, canonical, indexability and structured data survive the trim.
assert(cityPage.robots.startsWith("index,follow"), "indexable city page stays index,follow");
assert(cityPage.canonical === `${ORIGIN}/cities/${CITY_SLUG}`, "city page keeps its self-referencing canonical");
assert(cityPage.title.includes(`Concerts in ${CITY}`), "city page keeps its title");
assert(cityPage.description.includes(CITY), "city page keeps its meta description");
for (const type of ["Place", "CollectionPage", "BreadcrumbList", "MusicEvent"]) {
  assert(cityPage.schemaTypes.includes(type), `city page still emits ${type} structured data`);
}
// The FAQ is gone from the page, so its mirror is gone from the graph: schema
// never describes content the page does not show.
assert(!cityPage.schemaTypes.includes("FAQPage"), "city page emits no FAQPage without a visible FAQ");

// ─── city page, with no upcoming shows ──────────────────────────────────────

// Once every date has passed the route 301s to the cities index (owner-approved
// 2026-09-24; it used to 404), keeping the links the page earned. A slug we
// never tracked still 404s.
assert(deriveCities(EXPIRED_EVENTS).length === 0, "a city with only past shows derives no record");
const expiredCity = await render(`/cities/${CITY_SLUG}`, EXPIRED_EVENTS);
assert(expiredCity.status === 301, "a city whose dates have all passed redirects permanently");
assert(new URL(expiredCity.location, ORIGIN).pathname === "/cities", "an expired city redirects to the cities index");
assert((await render("/cities/never-tracked-nowhere", EXPIRED_EVENTS)).status === 404, "a city we never tracked still 404s");

// The template still has to answer for the record it is handed. This is the
// state between a date passing and the derivation seeing it.
const emptyCityBody = renderCityPageBody({
  type: "city",
  path: `/cities/${CITY_SLUG}`,
  city: { slug: CITY_SLUG, city: CITY, country: COUNTRY, shows: [], showCount: 0, artistCount: 0, venueCount: 0 },
  breadcrumb: [
    { name: "Cities", path: "/cities" },
    { name: `${CITY}, ${COUNTRY}`, path: `/cities/${CITY_SLUG}` }
  ]
});
const emptyCityText = text(emptyCityBody);
assert(
  emptyCityText.includes(`No upcoming shows in ${CITY}, ${COUNTRY} are listed right now.`),
  "empty city page states plainly that nothing is listed"
);
assert(emptyCityBody.includes('href="/cities"') && emptyCityBody.includes('href="/artists"'), "empty city page offers a way onward");
assert(!emptyCityBody.includes("<time datetime="), "empty city page renders no dated listings");
assert(
  !/\b\d+ upcoming shows?\b/.test(emptyCityText),
  "empty city page claims no show count"
);
for (const marker of FILLER_MARKERS) {
  assert(!emptyCityBody.includes(marker), `empty city page renders no filler: "${marker}"`);
}
// Short means short: heading, one sentence, two links, byline.
assert(emptyCityText.split(" ").length < 40, `empty city page stays brief (was ${emptyCityText.split(" ").length} words)`);

// ─── venue page, with upcoming shows ────────────────────────────────────────

const venueRecord = findVenue(UPCOMING_EVENTS, MAIN_VENUE_SLUG);
assert(venueRecord?.showCount === 4, "fixture venue derives four upcoming shows");
assert(venueRecord.indexable, "fixture venue clears the show / artist / publishable / comparable-date gate");

const venuePage = await render(`/venues/${MAIN_VENUE_SLUG}`, UPCOMING_EVENTS);
assert(venuePage.status === 200, "venue page with upcoming shows returns 200");
const venueText = text(venuePage.main);

assert(
  venueText.includes(
    `4 upcoming shows at ${MAIN_VENUE} in ${CITY}, ${COUNTRY}: 2 artists, from Thu, Sep 10, 2026 to Fri, Oct 2, 2026.`
  ),
  "venue lead states the derived counts and local date span in one sentence"
);
assert(
  venueText.includes(`Checked tour dates only, not every event at ${MAIN_VENUE}.`),
  "venue page keeps its selective-coverage disclosure"
);
assert(occurrences(venueText, "4 upcoming shows") === 1, "venue page states its show count exactly once");
assert(occurrences(venueText, "2 artists") === 1, "venue page states its artist count exactly once");

assert(venueText.includes("Who's playing"), "venue page keeps its schedule heading");
// The lead's span and the show cards below it are formatted by different code
// paths; a UTC fallback in either would make the page contradict itself.
assert(!venueText.includes("Fri, Sep 11, 2026"), "venue page uses no UTC date labels anywhere");
assert(!venueText.includes(SECOND_VENUE), "venue page lists only shows at this venue");
assert(
  venuePage.main.includes(`href="/artists/${artistA.slug}"`) && venuePage.main.includes(`href="/artists/${artistB.slug}"`),
  "venue page links out to both artists' pages"
);
// The venue schedule is the show-card component, so the event-level CTA and its
// gating are unchanged by the template trim.
assert(
  /href="\/api\/out\?showId=fixture-[^"]+&amp;provider=/.test(venuePage.main),
  "venue page still renders gated event-level provider CTAs"
);

assert(venueText.includes(`Getting tickets at ${MAIN_VENUE}`), "venue page keeps its ticket guidance section");
assert(
  venuePage.main.includes('href="/guides/how-to-compare-concert-ticket-prices"') &&
    venuePage.main.includes('href="/guides/concert-ticket-fees-explained"'),
  "venue page links the buying guides"
);
assert(venuePage.main.includes(`href="/cities/${CITY_SLUG}"`), "venue page links back to its city page");
// P4 (owner-approved 2026-09-24): the one "How this site makes money" statement sits
// next to the buttons on location pages too, not only in the footer — one line in
// the date board's header, directly above the first date (2026-09-25).
for (const [label, page] of [["city", cityPage], ["venue", venuePage]]) {
  assert(
    page.main.includes("About prices, seller order") && page.main.includes('href="/affiliate-disclosure"'),
    `${label} page carries the how-this-site-makes-money disclosure with its link`
  );
  assert(page.main.includes("Dates checked nightly for changes"), `${label} page states the nightly re-check (P8)`);
  // 2026-09-25 (owner request): the coverage note sits under the date list.
  // 2026-12-22 (agreed with the coordinator): the summary sentence is under the title;
  // the one-line price caveat stays above the dates, and the commission line and the
  // "About prices, seller order & affiliate links" fold sit directly under the list.
  const listAt = page.main.indexOf("data-night-list");
  const notesAt = page.main.indexOf('class="location-page-notes"');
  const firstCardAt = page.main.indexOf('class="city-row', listAt);
  assert(listAt !== -1 && notesAt > listAt, `${label} page renders its summary and coverage note after the date list`);
  assert(page.main.indexOf("Checked tour dates only") > listAt, `${label} page has no coverage note above the date list`);
  const moneyAt = page.main.indexOf("About prices, seller order");
  assert(moneyAt > firstCardAt && moneyAt < notesAt, `${label} page states how the site makes money directly under the date list`);
  assert(page.main.includes("Starting prices only. Seats and fees vary") && page.main.indexOf("Starting prices only. Seats and fees vary") < firstCardAt, `${label} page keeps the price caveat above the first date`);
  assert(page.main.includes("Tour Ticket Compare may earn a commission if you buy through these links."), `${label} page says plainly that it may earn commission, under the list`);
  assert(occurrences(page.main, "About prices, seller order") === 1, `${label} page states how the site makes money once`);
  assert(page.main.includes(`<h2 id="placeBoardTitle">Who's playing</h2>`), `${label} page's board heading does not repeat the page title`);
}
assert(venueText.includes("By Tour Ticket Compare"), "venue page carries the site byline");
assert(!venuePage.main.includes('href="/about/ollie-taylor"'), "venue page byline does not link the creator page");

const venueOutsideNights = venuePage.main.replace(/<article class="night[\s\S]*?<\/article>/g, "");
for (const marker of FILLER_MARKERS) {
  assert(!venueOutsideNights.includes(marker), `venue page no longer renders template filler: "${marker}"`);
}

assert(venuePage.robots.startsWith("index,follow"), "indexable venue page stays index,follow");
assert(venuePage.canonical === `${ORIGIN}/venues/${MAIN_VENUE_SLUG}`, "venue page keeps its self-referencing canonical");
assert(venuePage.title.includes(MAIN_VENUE), "venue page keeps its title");
assert(venuePage.description.includes(MAIN_VENUE), "venue page keeps its meta description");
for (const type of ["MusicVenue", "CollectionPage", "BreadcrumbList", "MusicEvent"]) {
  assert(venuePage.schemaTypes.includes(type), `venue page still emits ${type} structured data`);
}
assert(!venuePage.schemaTypes.includes("FAQPage"), "venue page emits no FAQPage without a visible FAQ");

// ─── venue page, with no upcoming shows ─────────────────────────────────────

assert(deriveVenues(EXPIRED_EVENTS).length === 0, "a venue with only past shows derives no record");
const expiredVenue = await render(`/venues/${MAIN_VENUE_SLUG}`, EXPIRED_EVENTS);
assert(expiredVenue.status === 301, "a venue whose dates have all passed redirects permanently");
assert(new URL(expiredVenue.location, ORIGIN).pathname === "/venues", "with its city also expired, it redirects to the venues index");
// The venue is done but its city still has an upcoming show elsewhere: the
// city page is the more useful destination.
const cityStillLive = EXPIRED_EVENTS.map((event) => (event.id === "fixture-b2" ? { ...event, datetime_iso: "2026-10-17T01:00:00Z" } : event));
const expiredVenueLiveCity = await render(`/venues/${MAIN_VENUE_SLUG}`, cityStillLive);
assert(
  expiredVenueLiveCity.status === 301 && new URL(expiredVenueLiveCity.location, ORIGIN).pathname === `/cities/${CITY_SLUG}`,
  "an expired venue redirects to its city page while that city has upcoming dates"
);
assert((await render("/venues/never-tracked-hall", EXPIRED_EVENTS)).status === 404, "a venue we never tracked still 404s");

const emptyVenueBody = renderVenuePageBody(
  {
    type: "venue",
    path: `/venues/${MAIN_VENUE_SLUG}`,
    venue: { slug: MAIN_VENUE_SLUG, venue: MAIN_VENUE, city: CITY, country: COUNTRY, shows: [], showCount: 0, artistSlugs: [] },
    breadcrumb: [
      { name: "Venues", path: "/venues" },
      { name: MAIN_VENUE, path: `/venues/${MAIN_VENUE_SLUG}` }
    ]
  },
  []
);
const emptyVenueText = text(emptyVenueBody);
assert(
  emptyVenueText.includes(`No upcoming shows at ${MAIN_VENUE} are listed right now.`),
  "empty venue page states plainly that nothing is listed"
);
assert(emptyVenueBody.includes('href="/venues"') && emptyVenueBody.includes('href="/artists"'), "empty venue page offers a way onward");
assert(!emptyVenueBody.includes("/api/out?"), "empty venue page renders no ticket CTAs");
assert(!/\b\d+ upcoming shows?\b/.test(emptyVenueText), "empty venue page claims no show count");
for (const marker of FILLER_MARKERS) {
  assert(!emptyVenueBody.includes(marker), `empty venue page renders no filler: "${marker}"`);
}
assert(emptyVenueText.split(" ").length < 40, `empty venue page stays brief (was ${emptyVenueText.split(" ").length} words)`);

// ─── same venue name in two cities ──────────────────────────────────────────
// Each gets its own page, so each H1 names its city; a bare shared name would
// give two pages the same H1. A name used once keeps the bare H1.

const TWIN_EVENTS = UPCOMING_EVENTS.map((event) =>
  event.id === "fixture-b2" ? { ...event, venue: MAIN_VENUE, city: "Shelbyville" } : event
);
const twinVenues = deriveVenues(TWIN_EVENTS).filter((venue) => venue.venue === MAIN_VENUE);
assert(twinVenues.length === 2, "one venue name in two cities derives two venue records");
assert(twinVenues.every((venue) => venue.sharedName), "both records are flagged as sharing their name");
const twinH1s = twinVenues.map((venue) =>
  text(renderVenuePageBody({ type: "venue", path: `/venues/${venue.slug}`, venue, breadcrumb: [] }, TWIN_EVENTS).match(/<h1[^>]*>(.*?)<\/h1>/)[1])
);
assert(twinH1s.includes(`${MAIN_VENUE}, ${CITY} concerts and upcoming shows`), "a shared-name venue H1 names its city");
assert(new Set(twinH1s).size === 2, "same-name venues in different cities get distinct H1s");
assert(
  deriveVenues(UPCOMING_EVENTS).every((venue) => !venue.sharedName),
  "a venue name used once is not flagged"
);

// ─── venue page links an artist's price page only where a live one exists ───
// Same wording as the city page's price links ("<Artist> ticket prices"),
// placed in the artist's own link line, so no new block is added.

const priceLinkVenue = deriveVenues(UPCOMING_EVENTS).find((venue) => venue.venue === MAIN_VENUE);
const priceLinkArtist = priceLinkVenue.shows[0].artist_slug;
const priceLinkArtistName = priceLinkVenue.shows[0].artist_name;
const noPriceLinks = renderVenuePageBody({ type: "venue", path: `/venues/${priceLinkVenue.slug}`, venue: priceLinkVenue, breadcrumb: [] }, UPCOMING_EVENTS);
assert(!noPriceLinks.includes("/ticket-prices"), "a venue page links no price page when none is live");
const withPriceLinks = renderVenuePageBody(
  {
    type: "venue",
    path: `/venues/${priceLinkVenue.slug}`,
    venue: priceLinkVenue,
    priceGuides: [{ slug: priceLinkArtist, name: priceLinkArtistName, path: `/artists/${priceLinkArtist}/ticket-prices` }],
    breadcrumb: []
  },
  UPCOMING_EVENTS
);
assert(
  withPriceLinks.includes(`<a class="text-link" href="/artists/${priceLinkArtist}/ticket-prices">${priceLinkArtistName} ticket prices</a>`),
  "a venue page links the artist's live price page with the shared wording"
);
assert(
  (withPriceLinks.match(/\/ticket-prices"/g) || []).length === 1,
  "only the artist with a live price page gets the link"
);

// ─── announced date whose public on-sale is still ahead ─────────────────────
// Ticketmaster lists it, but nothing is buyable yet: the card keeps its date,
// drops every ticket button, and states the on-sale time with its source.

const PENDING_EVENTS = UPCOMING_EVENTS.map((event) =>
  event.id === "fixture-a1" ? { ...event, public_onsale_at: "2026-08-14T15:00:00Z" } : event
);
const pendingPage = await render(`/cities/${CITY_SLUG}`, PENDING_EVENTS);
assert(pendingPage.status === 200, "city page with a pending on-sale date returns 200");
assert(!pendingPage.main.includes("showId=fixture-a1"), "a pending on-sale date renders no ticket CTA");
assert(
  pendingPage.main.includes("showId=fixture-a2"),
  "the pending gate leaves the artist's on-sale dates untouched"
);
assert(
  text(pendingPage.main).includes("Public on-sale Aug 14, 2026, 10:00 AM CDT per Ticketmaster."),
  "a pending date states Ticketmaster's public on-sale time in the venue's zone"
);
const pastOnsalePage = await render(
  `/cities/${CITY_SLUG}`,
  UPCOMING_EVENTS.map((event) => (event.id === "fixture-a1" ? { ...event, public_onsale_at: "2026-08-01T15:00:00Z" } : event))
);
assert(pastOnsalePage.main.includes("showId=fixture-a1"), "an on-sale time already passed no longer suppresses the CTA");

// ─── aliased city spelling (CITY_ALIASES): one hop, never a chain ───────────

{
  const stPete = (overrides) => ({
    ...fixtureEvent({ venue: "Jannus Live", ...overrides }),
    city: overrides.city || "St Petersburg"
  });
  // Upcoming: the alias URL lands on the merged page.
  const live = [
    stPete({ id: "alias-1", artist: artistA, iso: "2026-09-11T01:00:00Z" }),
    stPete({ id: "alias-2", artist: artistB, iso: "2026-09-12T01:00:00Z", city: "Saint Petersburg" })
  ];
  const liveVenue = await render("/venues/jannus-live-saint-petersburg", live);
  assert(liveVenue.status === 301 && liveVenue.location.endsWith("/venues/jannus-live-st-petersburg"), "an alias venue URL 301s to the merged venue page");
  // Expired: straight to where the canonical page itself redirects, not via it.
  const past = live.map((event) => ({ ...event, datetime_iso: "2026-07-01T01:00:00Z" }));
  const canonicalPast = await render("/venues/jannus-live-st-petersburg", past);
  const aliasPast = await render("/venues/jannus-live-saint-petersburg", past);
  assert(canonicalPast.status === 301, "the expired canonical venue page redirects");
  assert(aliasPast.status === 301 && aliasPast.location === canonicalPast.location, "the expired alias URL goes straight to the same destination in one hop");
  // An artist who never played there: a direct 404, not a 301 to a 404.
  const unplayed = await render("/artists/no-such-run/tickets/saint-petersburg-united-states", live);
  assert(unplayed.status === 404, "an alias URL that resolves to nothing is a plain 404");
  // A real city whose name merely contains the alias text is left alone.
  const beach = [
    stPete({ id: "beach-1", artist: artistA, iso: "2026-09-11T01:00:00Z", city: "Saint Petersburg Beach" }),
    stPete({ id: "beach-2", artist: artistB, iso: "2026-09-12T01:00:00Z", city: "Saint Petersburg Beach" })
  ];
  const beachVenue = await render("/venues/jannus-live-saint-petersburg-beach", beach);
  assert(beachVenue.status === 200, "a real page whose slug contains the alias text renders, not redirects");
}

console.log(`location-pages: ${passed} assertions passed`);
