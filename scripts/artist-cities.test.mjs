// Focused unit tests for the artist-city derivation in
// functions/_artist-cities.js. Run standalone
// (node scripts/artist-cities.test.mjs) and as part of `npm run test:mvp`.
//
// These lock the data-derived half of the artist-city lifecycle: which
// combinations qualify for an indexable page, how single-event, multi-event,
// multi-venue, expired, accented, and duplicate-city-name cases behave, and
// that every URL is a deterministic, self-referencing slug.

import {
  deriveArtistCities,
  findArtistCity,
  artistCityFootprint,
  deriveIndexableArtistCities,
  deriveRenderedArtistCities
} from "../functions/_artist-cities.js";
import { ARTIST_CITY_MIN_SHOWS, ARTIST_CITY_NEW_PAGE_MIN_SHOWS, EXCLUSION_REASONS } from "../functions/_route-indexability.js";

let passed = 0;
function assert(condition, message) {
  if (!condition) throw new Error(`artist-cities: ${message}`);
  passed += 1;
}

const NOW = Date.parse("2026-07-01T00:00:00Z");
const opts = { now: NOW };
const future1 = "2026-08-01T19:00:00Z";
const future2 = "2026-08-15T19:00:00Z";
const future3 = "2026-09-10T19:00:00Z";
const past = "2026-05-01T19:00:00Z";

function ev(overrides) {
  return {
    id: overrides.id || `id-${Math.random().toString(36).slice(2)}`,
    artist_slug: "test-artist",
    artist_name: "Test Artist",
    city: "London",
    country: "United Kingdom",
    venue: "The O2",
    datetime_iso: future1,
    tour_name: "Test Tour",
    event_name: "Test Artist Live",
    verification_status: "human_verified",
    provider_links: { ticketmaster: { verified: true } },
    last_verified_at: "2026-06-01",
    ...overrides
  };
}

// --- Single upcoming event: renders, but is NOT indexable -------------------
// The route-usefulness policy treats a one-date city as the artist page
// filtered to one show card: it stays reachable (hasPublishable) and
// noindex,follow (indexable === false).
{
  const events = [ev({ id: "a1" })];
  const cities = deriveArtistCities(events, "test-artist", opts);
  assert(cities.length === 1, "a single upcoming event should yield one artist-city group");
  const city = cities[0];
  assert(city.slug === "london-united-kingdom", "slug should be city + normalized country");
  assert(city.showCount === 1 && city.venueCount === 1, "counts should reflect the single show/venue");
  assert(city.hasPublishable === true, "a human_verified event should be publishable");
  assert(city.publishableCount === 1, "publishableCount counts the publishable upcoming shows");
  assert(city.indexable === false, "a single-date city run is not indexable");
  assert(
    city.exclusionReasons.includes(EXCLUSION_REASONS.BELOW_SHOW_THRESHOLD),
    "a single-date city run reports the show-threshold exclusion reason"
  );
  assert(city.label === "London", "unambiguous city keeps a bare label");
  assert(city.providers.includes("Ticketmaster"), "verified Ticketmaster link should surface as a provider");
  assert(city.multiNightSameVenue === false, "a single date is not a multi-night run");
  // It still renders, so it still appears in the rendered set the router and
  // the internal-link audit walk.
  const rendered = deriveRenderedArtistCities(events, ["test-artist"], opts);
  assert(rendered.length === 1, "a single-date combination still renders");
  assert(rendered[0].indexable === false, "the rendered entry carries indexable: false");
  assert(deriveIndexableArtistCities(events, ["test-artist"], opts).length === 0, "and never enters the indexable/sitemap set");
}

// Event timezone must survive the projection used by the artist-city prose.
// This keeps the summary in the venue's local date rather than falling back to UTC.
{
  const events = [ev({ id: "timezone-1", datetime_iso: "2026-08-29T01:00:00Z", timezone: "America/Chicago" })];
  const city = deriveArtistCities(events, "test-artist", opts)[0];
  assert(city.shows[0].timezone === "America/Chicago", "artist-city shows preserve the event timezone");
}

// Two listed-price lanes on one date: comparison data
// (docs/ROUTE_INDEXABILITY_POLICY.md § Comparison data).
const priced = {
  provider_links: {
    ticketmaster: { verified: true },
    "vivid-seats": { verified: true, url: "https://www.vividseats.com/test-artist-tickets/production/1" },
    "stubhub-international": { verified: true, url: "https://www.stubhub.ie/test-artist-tickets/event/1" }
  }
};
// The artist also plays a second city, so this page is not the artist page again.
const elsewhere = { city: "Manchester", venue: "AO Arena", datetime_iso: future3 };

// --- Multiple events, same venue: multi-night run, indexable ----------------
{
  const events = [
    ev({ id: "b1", datetime_iso: future1, ...priced }),
    ev({ id: "b2", datetime_iso: future2 }),
    ev({ id: "b3", datetime_iso: future3 }),
    ev({ id: "b0", ...elsewhere })
  ];
  const city = deriveArtistCities(events, "test-artist", opts)[0];
  assert(city.showCount === 3 && city.venueCount === 1, "three dates at one venue");
  assert(city.multiNightSameVenue === true, "three dates at one venue is a multi-night run");
  assert(city.earliestISO === future1 && city.latestISO === future3, "earliest/latest span every date");
  assert(city.shows[0].id === "b1", "shows sort chronologically");
  assert(ARTIST_CITY_MIN_SHOWS === 2, "established artist-city pages keep the two-show threshold");
  assert(ARTIST_CITY_NEW_PAGE_MIN_SHOWS === 3, "a new artist-city page (like this fixture) needs three publishable shows");
  assert(city.indexable === true, "a multi-date city run is indexable");
  assert(city.exclusionReasons.length === 0, "an indexable run reports no exclusion reasons");
  assert(deriveIndexableArtistCities(events, ["test-artist"], opts).length === 1, "the multi-date run enters the indexable set");
}

// --- Comparison data and the artist page -------------------------------------
{
  const unpriced = deriveArtistCities(
    [ev({ id: "p1", datetime_iso: future1 }), ev({ id: "p2", datetime_iso: future2 }), ev({ id: "p0", ...elsewhere })],
    "test-artist",
    opts
  ).find((city) => city.slug === "london-united-kingdom");
  assert(unpriced.publishableCount === 2 && unpriced.pricedCount === 0, "two publishable dates, neither with a listed price");
  assert(
    unpriced.indexable === false && unpriced.exclusionReasons.includes(EXCLUSION_REASONS.NO_LISTED_PRICE),
    "a multi-date run with no listed-price data is not indexable, whatever its date count"
  );

  const onePriceSite = {
    provider_links: { "stubhub-international": { verified: true, url: "https://www.stubhub.ie/test-artist-tickets/event/2" } }
  };
  const oneLane = deriveArtistCities(
    [ev({ id: "r1", datetime_iso: future1, ...onePriceSite }), ev({ id: "r2", datetime_iso: future2 }), ev({ id: "r3", datetime_iso: future3 }), ev({ id: "r0", ...elsewhere })],
    "test-artist",
    opts
  ).find((city) => city.slug === "london-united-kingdom");
  assert(oneLane.comparableCount === 0 && oneLane.pricedCount === 1, "one date listed on one price site");
  assert(oneLane.indexable === true, "a multi-date run with one listed-price lane is indexable without a two-lane comparison");

  const onlyCity = deriveArtistCities([ev({ id: "q1", datetime_iso: future1, ...priced }), ev({ id: "q2", datetime_iso: future2, ...priced })], "test-artist", opts)[0];
  assert(onlyCity.artistCityCount === 1, "the artist plays one city");
  assert(
    onlyCity.indexable === false && onlyCity.exclusionReasons.includes(EXCLUSION_REASONS.DUPLICATES_ARTIST_PAGE),
    "the artist's only city repeats the artist page and stays out of the index"
  );
}

// --- Two upcoming dates, only one publishable: not indexable ----------------
// The threshold counts publishable shows, not raw dates: a second CTA-
// suppressed date adds a row to the board but no comparable ticket option.
{
  const events = [
    ev({ id: "b3", datetime_iso: future1 }),
    ev({ id: "b4", datetime_iso: future2, verification_status: "needs_recheck", provider_links: {} })
  ];
  const city = deriveArtistCities(events, "test-artist", opts)[0];
  assert(city.showCount === 2, "both upcoming dates are grouped");
  assert(city.publishableCount === 1, "only the publishable date counts toward the threshold");
  assert(city.indexable === false, "two dates with one publishable destination is not indexable");
  assert(city.hasPublishable === true, "the page still renders, because one date can lead somewhere");
}

// --- Multiple events across venues ------------------------------------------
{
  const events = [
    ev({ id: "c1", venue: "The O2", datetime_iso: future1 }),
    ev({ id: "c2", venue: "Wembley Stadium", datetime_iso: future2 })
  ];
  const city = deriveArtistCities(events, "test-artist", opts)[0];
  assert(city.venueCount === 2, "distinct venues should be counted");
  assert(city.multiNightSameVenue === false, "two venues is not a same-venue run");
  assert(city.venues.length === 2, "venue labels list both venues");
}

// --- Expired events are excluded --------------------------------------------
{
  const events = [ev({ id: "d1", datetime_iso: past })];
  assert(deriveArtistCities(events, "test-artist", opts).length === 0, "past-only events yield no upcoming group");
  const footprint = artistCityFootprint(events, "test-artist");
  assert(footprint.has("london-united-kingdom"), "footprint should still include a past-only city (for selective redirect)");
}

// --- Non-publishable upcoming: group exists but does not qualify -------------
{
  const events = [ev({ id: "e1", verification_status: "needs_recheck", provider_links: {} })];
  const cities = deriveArtistCities(events, "test-artist", opts);
  assert(cities.length === 1, "an incomplete-but-upcoming event still forms a group");
  assert(cities[0].hasPublishable === false, "a needs_recheck event with no verified link is not publishable");
  const indexable = deriveIndexableArtistCities(events, ["test-artist"], opts);
  assert(indexable.length === 0, "a non-publishable city must not enter the indexable set (never sitemapped)");
}

// --- Country normalization: US aliases merge into one slug ------------------
{
  const events = [
    ev({ id: "f1", city: "New York", country: "United States", venue: "MSG" }),
    ev({ id: "f2", city: "New York", country: "United States Of America", venue: "MSG", datetime_iso: future2 })
  ];
  const cities = deriveArtistCities(events, "test-artist", opts);
  assert(cities.length === 1, "country aliases must merge into a single artist-city page");
  assert(cities[0].slug === "new-york-united-states", "normalized country produces one canonical slug");
  assert(cities[0].showCount === 2, "both alias spellings count toward the same city");
}

// --- Accented city name: deterministic, round-trips via findArtistCity -------
{
  const events = [ev({ id: "g1", city: "Düsseldorf", country: "Germany", venue: "Merkur Spiel-Arena" })];
  const city = deriveArtistCities(events, "test-artist", opts)[0];
  assert(city.slug === "d-sseldorf-germany", "accented city slug is deterministic (matches /cities slugify)");
  assert(findArtistCity(events, "test-artist", city.slug, opts)?.slug === city.slug, "the slug round-trips through findArtistCity");
}

// --- Duplicate city name across countries for one artist: label disambiguates -
{
  const events = [
    ev({ id: "h1", city: "London", country: "United Kingdom", venue: "The O2" }),
    ev({ id: "h2", city: "London", country: "Canada", venue: "Budweiser Gardens", datetime_iso: future2 })
  ];
  const cities = deriveArtistCities(events, "test-artist", opts);
  assert(cities.length === 2, "same-named cities in different countries stay distinct pages");
  for (const city of cities) {
    assert(city.label.includes(","), `ambiguous city label should carry the country (${city.label})`);
  }
  const slugs = cities.map((c) => c.slug);
  assert(new Set(slugs).size === 2 && slugs.includes("london-united-kingdom") && slugs.includes("london-canada"), "each duplicate city has its own slug");
}

// --- Unknown artist / unknown city ------------------------------------------
{
  const events = [ev({ id: "i1" })];
  assert(deriveArtistCities(events, "no-such-artist", opts).length === 0, "unknown artist yields no groups");
  assert(findArtistCity(events, "test-artist", "no-such-city", opts) === null, "unknown city slug resolves to null");
  assert(artistCityFootprint(events, "no-such-artist").size === 0, "unknown artist has an empty footprint");
}

// --- Indexable set gates on the caller-supplied artist allowlist ------------
{
  const events = [ev({ id: "j1", ...priced }), ev({ id: "j2", datetime_iso: future2 }), ev({ id: "j3", datetime_iso: future3 }), ev({ id: "j0", ...elsewhere })];
  assert(deriveIndexableArtistCities(events, [], opts).length === 0, "no indexable artists -> no indexable artist-city pages");
  assert(deriveRenderedArtistCities(events, [], opts).length === 0, "an editorially non-indexable artist renders no artist-city pages either");
  const entries = deriveIndexableArtistCities(events, ["test-artist"], opts);
  assert(entries.length === 1, "an indexable artist with a qualifying city run yields one entry");
  assert(entries[0].path === "/artists/test-artist/tickets/london-united-kingdom", "entry path is the canonical route shape");
  assert(entries[0].lastmod === "2026-06-01", "entry carries the latest verification date as lastmod");
  assert(entries[0].publishableCount === 3, "entry carries the publishable count the gate was decided on");
  assert(entries[0].indexable === true, "entries returned by deriveIndexableArtistCities are indexable by construction");
}

// --- Sorting: most shows first ----------------------------------------------
{
  const events = [
    ev({ id: "k1", city: "Paris", country: "France", venue: "Accor Arena" }),
    ev({ id: "k2", city: "Berlin", country: "Germany", venue: "Uber Arena", datetime_iso: future2 }),
    ev({ id: "k3", city: "Berlin", country: "Germany", venue: "Uber Arena", datetime_iso: future3 })
  ];
  const cities = deriveArtistCities(events, "test-artist", opts);
  assert(cities[0].city === "Berlin", "the city with more shows should sort first");
}

// --- Real events.json: qualifying set is non-empty and well-formed ----------
{
  const fs = await import("node:fs/promises");
  const path = await import("node:path");
  const { fileURLToPath } = await import("node:url");
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const events = JSON.parse(await fs.readFile(path.join(root, "public/data/events.json"), "utf8"));
  const artistsMeta = JSON.parse(await fs.readFile(path.join(root, "public/data/artists.json"), "utf8"));
  const indexableSlugs = artistsMeta
    .filter((artist) => artist?.indexing_status === "indexable_with_substantial_content")
    .map((artist) => artist.slug);
  const entries = deriveIndexableArtistCities(events, indexableSlugs);
  assert(entries.length > 0, "real data should currently produce qualifying artist-city pages");
  for (const entry of entries) {
    assert(/^\/artists\/[a-z0-9-]+\/tickets\/[a-z0-9-]+$/.test(entry.path), `entry path must match the canonical route shape (${entry.path})`);
    assert(indexableSlugs.includes(entry.artistSlug), "every entry belongs to an indexable artist");
  }
  const paths = entries.map((entry) => entry.path);
  assert(new Set(paths).size === paths.length, "artist-city paths are unique (no duplicate URLs)");
}

// A cancellation can leave a city above its own floor while its auto-promoted
// parent falls below three live dates. The city still serves useful cards, but
// its robots, FAQ and MusicEvent schema must follow the parent gate together.
{
  const fs = await import("node:fs/promises");
  const { onRequest } = await import("../functions/[[path]].js");
  const catalog = JSON.parse(await fs.readFile(new URL("../public/data/catalog.json", import.meta.url), "utf8"));
  // An established artist-city key (two-show threshold), so a two-date London
  // run clears its own gate while the parent can still fall below its floor.
  const artist = catalog.artists.find((entry) => entry.slug === "olivia-rodrigo");
  const at = (days) => new Date(Date.now() + days * 86400000).toISOString();
  const fixture = (id, city, days) => ev({
    id, artist_slug: artist.slug, artist_name: artist.name, city,
    country: "United Kingdom", venue: `Fixture Hall ${city}`, datetime_iso: at(days), timezone: "Europe/London",
    ticketmaster_event_id: "0000000000000001", ticketmaster_url: "https://www.ticketmaster.co.uk/event/0000000000000001",
    provider_links: {
      ticketmaster: { verified: true },
      "vivid-seats": { verified: true, url: "https://www.vividseats.com/fixture-tickets/production/12345", event_id: 12345 }
    }
  });
  const live = [fixture("city-parent-1", "London", 30), fixture("city-parent-2", "London", 31), fixture("city-parent-3", "Manchester", 32)];
  const held = live.map((event, i) => i === 2 ? { ...event, ticketmaster_status_code: "cancelled" } : event);
  for (const [rows, source, indexable] of [[live, "auto", true], [held, "auto", false], [held, "manual", true]]) {
    const city = deriveArtistCities(rows, artist.slug).find((entry) => entry.city === "London");
    assert(city.indexable, "the city itself still clears its data thresholds");
    const replacements = new Map([
      ["/data/catalog.json", { ...catalog, artists: [artist] }],
      ["/data/artists.json", [{ ...artist, indexing_status: "indexable_with_substantial_content", promotion_source: source }]],
      ["/data/events.json", rows],
      ["/data/events/_shards/manifest.json", { count: rows.length, shards: [{ path: "/data/events/_shards/000.json", count: rows.length }] }],
      ["/data/events/_shards/000.json", rows]
    ]);
    const env = { ASSETS: { async fetch(input) {
      const pathname = new URL(input instanceof Request ? input.url : input).pathname;
      if (replacements.has(pathname)) return new Response(JSON.stringify(replacements.get(pathname)));
      try { return new Response(await fs.readFile(new URL(`../public${pathname === "/" ? "/index.html" : pathname}`, import.meta.url))); }
      catch { return new Response("not found", { status: 404 }); }
    } } };
    const response = await onRequest({ request: new Request(`https://tourticketcompare.com/artists/${artist.slug}/tickets/${city.slug}`), env });
    const html = await response.text();
    const robots = html.match(/<meta\s+name="robots"\s+content="([^"]*)"/i)?.[1] || "";
    const graph = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1])["@graph"];
    assert(response.status === 200, "a parent below its floor keeps the city page served");
    assert(robots.includes("noindex") === !indexable, `${source} parent and cancellation determine city robots`);
    assert(graph.some((node) => node["@type"] === "FAQPage") === indexable, "FAQ schema follows city indexability");
    assert(graph.filter((node) => node["@type"] === "MusicEvent").length === (indexable ? 2 : 0), "city event schema follows the parent gate");
  }
}

// A long tour's artist page links every one of its city pages (2026-12-29).
// The by-city lists used to stop at 60 single dates and 40 multi-date runs, so
// a 62-city tour left two served pages with no link from their artist.
{
  const [{ onRequest }, { default: fs }] = await Promise.all([import("../functions/[[path]].js"), import("node:fs/promises")]);
  const catalog = JSON.parse(await fs.readFile(new URL("../public/data/catalog.json", import.meta.url)));
  const artist = catalog.artists.find((entry) => entry.slug === "ed-sheeran");
  const rows = [];
  const add = (city, day) => rows.push(ev({
    id: `long-tour-${rows.length}`, artist_slug: artist.slug, artist_name: artist.name, city, venue: `${city} Arena`,
    datetime_iso: new Date(Date.now() + day * 86_400_000).toISOString(),
    ticketmaster_event_id: "0000000000000001", ticketmaster_url: "https://www.ticketmaster.co.uk/event/0000000000000001",
    provider_links: {
      ticketmaster: { verified: true },
      "vivid-seats": { verified: true, url: "https://www.vividseats.com/fixture-tickets/production/12345", event_id: 12345 }
    }
  }));
  for (let i = 0; i < 65; i += 1) add(`Single ${i}`, 30 + i);
  for (let i = 0; i < 45; i += 1) for (let night = 0; night < 3; night += 1) add(`Run ${i}`, 100 + i * 3 + night);
  const cities = deriveArtistCities(rows, artist.slug).filter((city) => city.hasPublishable);
  assert(cities.filter((city) => city.indexable).length === 45 && cities.length === 110, "fixture covers 45 runs and 65 single dates");
  const replacements = new Map([
    ["/data/catalog.json", { ...catalog, artists: [artist] }],
    ["/data/artists.json", [{ ...artist, indexing_status: "indexable_with_substantial_content", promotion_source: "manual" }]],
    ["/data/events.json", rows],
    [`/data/events/${artist.slug}.json`, rows],
    ["/data/events/_shards/manifest.json", { count: rows.length, shards: [{ path: "/data/events/_shards/000.json", count: rows.length }] }],
    ["/data/events/_shards/000.json", rows]
  ]);
  const env = { ASSETS: { async fetch(input) {
    const pathname = new URL(input instanceof Request ? input.url : input).pathname;
    if (replacements.has(pathname)) return new Response(JSON.stringify(replacements.get(pathname)));
    try { return new Response(await fs.readFile(new URL(`../public${pathname === "/" ? "/index.html" : pathname}`, import.meta.url))); }
    catch { return new Response("not found", { status: 404 }); }
  } } };
  const html = await (await onRequest({ request: new Request(`https://tourticketcompare.com/artists/${artist.slug}`), env })).text();
  const unlinked = cities.filter((city) => !html.includes(`href="/artists/${artist.slug}/tickets/${city.slug}"`));
  assert(unlinked.length === 0, `artist page links every city page on a long tour (missing ${unlinked.map((city) => city.slug).join(", ")})`);
}

// Speed guard (2026-12-22): a page asks for many artist-city groups from one
// events array, so a repeat question must not re-read every record.
{
  let reads = 0;
  const events = [ev({ id: "s1" }), ev({ id: "s2", artist_slug: "someone-else" })].map((record) => {
    const slug = record.artist_slug;
    return Object.defineProperty(record, "artist_slug", { get: () => { reads += 1; return slug; } });
  });
  deriveArtistCities(events, "test-artist", opts);
  const afterFirst = reads;
  deriveArtistCities(events, "test-artist", opts);
  deriveArtistCities(events, "someone-else", opts);
  assert(afterFirst > 0 && reads === afterFirst, "records are grouped by artist once per events array");
}

console.log(`artist-cities: ${passed} assertions passed`);
