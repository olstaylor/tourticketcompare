// Focused tests for the shared route-usefulness policy in
// functions/_route-indexability.js and its application in the city and venue
// derivations, plus the artist-city redirect map.
//
// Run standalone (node scripts/route-indexability.test.mjs) and as part of
// `npm run test:mvp`. Everything here is offline: fixture events for the gate
// behaviour, and the in-process Pages Functions harness for the redirect map.
//
// Policy: docs/ROUTE_INDEXABILITY_POLICY.md

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import {
  CITY_MIN_SHOWS,
  CITY_MIN_ARTISTS,
  VENUE_MIN_SHOWS,
  VENUE_MIN_ARTISTS,
  ARTIST_CITY_MIN_SHOWS,
  ARTIST_CITY_MIN_ARTIST_CITIES,
  CITY_MIN_VENUES,
  CITY_MIN_COMPARABLE_SHOWS,
  VENUE_MIN_COMPARABLE_SHOWS,
  COMPARISON_MIN_PRICE_PROVIDERS,
  PRICE_SNAPSHOT_PROVIDERS,
  EXCLUSION_REASONS,
  eventPriceComparable,
  eventPriceSnapshotProviders,
  eventPublishable,
  eventStatusPublishable,
  cityGate,
  CITY_SEARCH_HOLDOUT_SLUGS,
  VENUE_SEARCH_HOLDOUT_SLUGS,
  venueGate,
  artistCityGate,
  ARTIST_CITY_SEARCH_HOLDOUT_KEYS,
  ARTIST_CITY_ESTABLISHED_KEYS,
  CANONICAL_TWIN_PATHS,
  canonicalTwinTarget,
  ARTIST_CITY_NEW_PAGE_MIN_SHOWS,
  artistCityMinShows,
  PRICE_GUIDE_SEARCH_HOLDOUT_SLUGS,
  priceGuideGate
} from "../functions/_route-indexability.js";
import { citySlug, deriveCities, metroCity, metroSlugRedirect, rawCitySlug } from "../functions/_cities.js";
import { deriveArtistCities } from "../functions/_artist-cities.js";
import { priceGuideRouteDecision } from "../functions/_price-guides.js";
import { canonicalLocationPath, deriveVenues } from "../functions/_venues.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

let passed = 0;
function assert(condition, message) {
  if (!condition) throw new Error(`route-indexability: ${message}`);
  passed += 1;
}

const NOW = Date.parse("2026-07-01T00:00:00Z");
const opts = { now: NOW };
const futureA = "2026-08-01T19:00:00Z";
const futureB = "2026-08-05T19:00:00Z";
const futureC = "2026-08-09T19:00:00Z";
const futureD = "2026-08-14T19:00:00Z";
const futureE = "2026-08-18T19:00:00Z";
const past = "2026-05-01T19:00:00Z";

function ev(overrides = {}) {
  return {
    id: overrides.id || `id-${Math.random().toString(36).slice(2)}`,
    artist_slug: "artist-one",
    artist_name: "Artist One",
    city: "Leeds",
    country: "United Kingdom",
    venue: "First Direct Arena",
    datetime_iso: futureA,
    ticketmaster_url: "https://www.ticketmaster.com/artist-one-leeds/event/ABC123",
    verification_status: "human_verified",
    provider_links: { ticketmaster: { verified: true } },
    last_verified_at: "2026-06-01",
    ...overrides
  };
}

// Two listed-price lanes: a date carrying comparison data
// (docs/ROUTE_INDEXABILITY_POLICY.md § Comparison data).
const priced = {
  provider_links: {
    ticketmaster: { verified: true },
    "vivid-seats": { verified: true, url: "https://www.vividseats.com/artist-one-tickets/production/1" },
    ticketnetwork: { verified: true, url: "https://www.ticketnetwork.com/tickets/1" }
  }
};

// --- Publishability -------------------------------------------------------
{
  assert(eventPublishable(ev()) === true, "human_verified is publishable");
  assert(eventPublishable(ev({ verification_status: "machine_high_confidence" })) === true, "machine_high_confidence is publishable");
  // Not yet on public sale: the renderer shows no CTA and no MusicEvent node,
  // so the route gates and schema must not count it either.
  const pending = ev({ public_onsale_at: "2999-01-01T15:00:00Z" });
  assert(eventPublishable(pending) === false && eventStatusPublishable(pending) === false, "a pending public on-sale is not publishable");
  assert(eventPublishable(ev({ public_onsale_at: "2000-01-01T15:00:00Z" })) === true, "a passed public on-sale no longer suppresses");
  // Since 2026-09-24 a verified resale destination publishes before the
  // public on-sale (the card renders it), so the route gates count it; schema
  // (eventStatusPublishable) still waits for the on-sale.
  const pendingResale = ev({
    public_onsale_at: "2999-01-01T15:00:00Z",
    provider_links: { "vivid-seats": { verified: true, url: "https://www.vividseats.com/x--concerts/production/1" } }
  });
  assert(eventPublishable(pendingResale) === true, "a pending on-sale with a verified resale URL leads somewhere");
  assert(eventStatusPublishable(pendingResale) === false, "it still gets no MusicEvent node before the on-sale");
  const onsale = Date.parse("2999-01-01T15:00:00Z");
  assert(eventPublishable(pending, onsale + 1) === true && eventStatusPublishable(pending, onsale + 1) === true, "the gate follows the evaluation clock, not the wall clock");
  assert(
    eventPublishable(ev({ verification_status: "needs_recheck", provider_links: {} })) === true,
    "needs_recheck does not suppress a stored Ticketmaster destination"
  );
  assert(
    eventPublishable({ provider_links: { ticketmaster: { verified: true } } }) === true,
    "a statusless record falls back to the verified Ticketmaster link"
  );
  assert(eventPublishable({ provider_links: {} }) === false, "a statusless record with no verified link is not publishable");
  assert(eventPublishable(null) === false, "a missing record is not publishable");
}

// --- Standalone marketplace destinations on needs_recheck rows --------------
// This is the shape that dominates the real data: Arlington, Houston and
// Sunrise are entirely needs_recheck rows carrying verified SeatGeek links, and
// every one of them renders a working SeatGeek CTA. A destination test that
// looked only at the row status would call those pages dead ends.
{
  const standalone = ev({
    verification_status: "needs_recheck",
    provider_links: {
      ticketmaster: { verified: false, url: "https://www.ticketmaster.com/event/ABC" },
      seatgeek: { verified: true, url: "https://seatgeek.com/artist-one-tickets/leeds" }
    }
  });
  assert(eventPublishable(standalone) === true, "a needs_recheck row with a verified SeatGeek destination can lead somewhere");
  assert(
    eventStatusPublishable(standalone) === true,
    "...and its stored Ticketmaster destination also supports MusicEvent emission"
  );

  // Provenance without a destination is not a destination: the renderer's
  // safe-URL check would drop the button, so counting it would promise a
  // reachable page with no reachable link.
  const noUrl = ev({
    verification_status: "needs_recheck",
    ticketmaster_url: "",
    provider_links: { seatgeek: { verified: true, url: "" } }
  });
  assert(eventPublishable(noUrl) === false, "verified: true with no stored URL is not a publishable destination");

  // A stored Ticketmaster destination is enough regardless of the retained
  // provenance status; the redirect validator remains the safety boundary.
  const tmOnly = ev({
    verification_status: "needs_recheck",
    provider_links: { ticketmaster: { verified: true, url: "https://www.ticketmaster.com/event/ABC" } }
  });
  assert(eventPublishable(tmOnly) === true, "a stored Ticketmaster destination is publishable regardless of status");

  // Any approved marketplace lane counts, not just SeatGeek.
  for (const provider of ["vivid-seats", "ticketnetwork", "stubhub-international"]) {
    const row = ev({
      verification_status: "needs_recheck",
      provider_links: { [provider]: { verified: true, url: "https://example.com/event/1" } }
    });
    assert(eventPublishable(row) === true, `a verified ${provider} destination counts as publishable`);
  }

  // A fully verified row is publishable under both gates.
  assert(eventStatusPublishable(ev()) === true, "a stored Ticketmaster destination passes the event-status gate too");
}

// --- Comparison data ------------------------------------------------------
{
  assert(COMPARISON_MIN_PRICE_PROVIDERS === 2, "a comparison needs two listed-price lanes");
  assert(
    JSON.stringify([...PRICE_SNAPSHOT_PROVIDERS].sort()) === JSON.stringify(["stubhub-international", "ticketnetwork", "vivid-seats"]),
    "only the lanes with price display rights count"
  );
  assert(eventPriceComparable(ev(priced), NOW) === true, "two verified, URL-bearing price lanes make a date comparable");
  const one = ev({ provider_links: { ticketmaster: { verified: true }, "vivid-seats": { verified: true, url: "https://www.vividseats.com/x/production/1" } } });
  assert(eventPriceComparable(one, NOW) === false, "one price lane is not a comparison");
  const seatgeek = ev({
    provider_links: {
      "vivid-seats": { verified: true, url: "https://www.vividseats.com/x/production/1" },
      seatgeek: { verified: true, url: "https://seatgeek.com/x" }
    }
  });
  assert(eventPriceComparable(seatgeek, NOW) === false, "SeatGeek is not an SEO comparison lane until numeric feed data is reliable");
  const noUrl = ev({
    provider_links: {
      "vivid-seats": { verified: true, url: "https://www.vividseats.com/x/production/1" },
      ticketnetwork: { verified: true, url: "" }
    }
  });
  assert(eventPriceSnapshotProviders(noUrl).length === 1, "provenance without a stored URL is not a price lane");
  const held = ev({ ...priced, ticketmaster_status_code: "cancelled" });
  assert(eventPriceComparable(held, NOW) === false, "a cancelled date is never comparison data");
}

// --- Gate units -----------------------------------------------------------
{
  const city = { showCount: CITY_MIN_SHOWS, artistCount: CITY_MIN_ARTISTS, venueCount: CITY_MIN_VENUES, publishableCount: CITY_MIN_COMPARABLE_SHOWS, comparableCount: CITY_MIN_COMPARABLE_SHOWS };
  assert(cityGate(city).indexable, "a city exactly on every threshold is indexable");
  assert(CITY_SEARCH_HOLDOUT_SLUGS.size === 34, "the owner-reviewed city search holdout is the 33 cities approved on 2026-12-06 plus 1 confirmed on 2027-01-02");
  const held = cityGate({ ...city, slug: "minneapolis-united-states", showCount: 40, comparableCount: 40, publishableCount: 40 });
  assert(
    !held.indexable && held.reasons.includes(EXCLUSION_REASONS.OWNER_SEARCH_HOLDOUT),
    "a holdout city stays noindex and out of the sitemap even when it clears every data gate"
  );
  assert(cityGate({ ...city, slug: "london-united-kingdom" }).indexable, "a city outside the holdout keeps the data gates only");
  assert(PRICE_GUIDE_SEARCH_HOLDOUT_SLUGS.size === 4, "the owner-approved price-guide search holdout is the 4 guides approved on 2026-12-19");
  {
    const strong = { showCount: 20, cityCount: 5, publishableCount: 20, snapshotReadyCount: 20, comparableCount: 20 };
    assert(priceGuideGate({ ...strong, artistSlug: "olivia-rodrigo" }).indexable, "a guide outside the holdout still follows its data gate");
    const held = priceGuideGate({ ...strong, artistSlug: "bryan-adams" });
    assert(!held.indexable && held.reasons.includes("owner_search_holdout"), "a held guide is noindex with owner_search_holdout whatever its data");
    assert(priceGuideRouteDecision({ ...strong, indexable: false, reasons: held.reasons }, { registered: false, artistEditoriallyIndexable: true }) === "render", "a guide held only by the owner holdout still renders for visitors (noindex,follow)");
    assert(priceGuideRouteDecision({ ...strong, indexable: false, reasons: ["owner_search_holdout", "below_show_threshold"] }, { registered: false, artistEditoriallyIndexable: true }) === "redirect", "a held guide that also fails a data gate still redirects");
  }
  assert(ARTIST_CITY_SEARCH_HOLDOUT_KEYS.size === 202, "the owner-approved artist-city search holdout is the 155 pages approved on 2026-12-19 plus 47 confirmed on 2027-01-02");
  const [heldArtist, heldCity] = [...ARTIST_CITY_SEARCH_HOLDOUT_KEYS][0].split("/");
  const acOk = { showCount: 4, publishableCount: 4, comparableCount: 4, pricedCount: 4, artistCityCount: 4 };
  assert(artistCityGate({ ...acOk, artistSlug: heldArtist, slug: heldCity }).reasons.includes(EXCLUSION_REASONS.OWNER_SEARCH_HOLDOUT), "a holdout artist-city page stays noindex even when it clears every data gate");
  assert(artistCityGate({ ...acOk, artistSlug: "olivia-rodrigo", slug: "boston-united-states" }).indexable, "an artist-city page outside the holdout keeps the data gates only");
  assert(VENUE_SEARCH_HOLDOUT_SLUGS.size === 111, "the owner-reviewed venue search holdout is the 98 venues approved on 2026-12-09 plus 13 confirmed on 2027-01-02");
  const heldVenue = [...VENUE_SEARCH_HOLDOUT_SLUGS][0];
  const venueOk = { showCount: 40, artistCount: 10, publishableCount: 40, comparableCount: 40 };
  assert(venueGate({ ...venueOk, slug: "the-o2-london" }).indexable, "a venue outside the holdout keeps the data gates only");
  assert(
    venueGate({ ...venueOk, slug: heldVenue }).reasons.includes(EXCLUSION_REASONS.OWNER_SEARCH_HOLDOUT),
    "a holdout venue stays noindex even when it clears every data gate"
  );
  assert(
    cityGate({ ...city, comparableCount: 0 }).reasons.includes(EXCLUSION_REASONS.NO_PRICE_COMPARISON),
    "a city with no date carrying two price lanes reports no_price_comparison, whatever its date count"
  );
  assert(
    !cityGate({ ...city, showCount: 40, comparableCount: 0 }).indexable,
    "date count does not substitute for comparison data"
  );
  assert(
    cityGate({ ...city, venueCount: 1 }).reasons.includes(EXCLUSION_REASONS.BELOW_VENUE_THRESHOLD),
    "a single-venue city defers to its venue page with below_venue_threshold"
  );
  assert(
    !cityGate({ ...city, publishableCount: 0, comparableCount: 0 }).reasons.includes(EXCLUSION_REASONS.NO_PRICE_COMPARISON),
    "a city that leads nowhere reports the destination reason, not also the comparison reason"
  );
  assert(
    !venueGate({ showCount: VENUE_MIN_SHOWS, artistCount: VENUE_MIN_ARTISTS, publishableCount: 1, comparableCount: 0 }).indexable,
    "a venue with no comparison data is excluded"
  );
  assert(
    artistCityGate({ showCount: 2, publishableCount: 2, comparableCount: 0, pricedCount: 0, artistCityCount: 2 }).reasons.includes(EXCLUSION_REASONS.NO_LISTED_PRICE),
    "a multi-date artist-city with no listed price on any date reports no_listed_price"
  );
  assert(
    artistCityGate({ showCount: 3, publishableCount: 3, comparableCount: 0, pricedCount: 1, artistCityCount: 2 }).indexable,
    "a multi-date artist-city with one listed-price lane is indexable without a two-lane comparison"
  );
  assert(
    artistCityGate({ showCount: 3, publishableCount: 3, comparableCount: 3, pricedCount: 3, artistCityCount: 1 }).reasons.includes(EXCLUSION_REASONS.DUPLICATES_ARTIST_PAGE),
    "the artist's only city repeats the artist page and reports duplicates_artist_page"
  );
  assert(
    cityGate({ ...city, comparableCount: CITY_MIN_COMPARABLE_SHOWS - 1 }).reasons.includes(EXCLUSION_REASONS.BELOW_PRICE_COVERAGE_THRESHOLD),
    "a city one comparable date short reports below_price_coverage_threshold"
  );
  assert(
    venueGate({ showCount: VENUE_MIN_SHOWS, artistCount: VENUE_MIN_ARTISTS, publishableCount: 1, comparableCount: VENUE_MIN_COMPARABLE_SHOWS - 1 }).reasons.includes(
      EXCLUSION_REASONS.BELOW_PRICE_COVERAGE_THRESHOLD
    ),
    "a venue one comparable date short reports below_price_coverage_threshold"
  );
  assert(ARTIST_CITY_MIN_ARTIST_CITIES === 2, "an artist-city needs the artist to play a second city");
}
{
  assert(
    cityGate({ showCount: CITY_MIN_SHOWS - 1, artistCount: CITY_MIN_ARTISTS, publishableCount: 1 }).reasons.includes(
      EXCLUSION_REASONS.BELOW_SHOW_THRESHOLD
    ),
    "one show short of the city threshold reports below_show_threshold"
  );
  assert(
    cityGate({ showCount: CITY_MIN_SHOWS, artistCount: 1, publishableCount: 1 }).reasons.includes(EXCLUSION_REASONS.BELOW_ARTIST_THRESHOLD),
    "a single-artist city reports below_artist_threshold"
  );
  assert(
    cityGate({ showCount: CITY_MIN_SHOWS, artistCount: CITY_MIN_ARTISTS, publishableCount: 0 }).reasons.includes(
      EXCLUSION_REASONS.NO_PUBLISHABLE_DESTINATION
    ),
    "a city whose dates all lead nowhere reports no_publishable_destination"
  );
  assert(
    cityGate({ showCount: 0, artistCount: 0, publishableCount: 0 }).reasons.includes(EXCLUSION_REASONS.NO_UPCOMING_SHOWS),
    "an empty city reports no_upcoming_shows rather than a threshold miss"
  );

  assert(venueGate({ showCount: VENUE_MIN_SHOWS, artistCount: VENUE_MIN_ARTISTS, publishableCount: VENUE_MIN_COMPARABLE_SHOWS, comparableCount: VENUE_MIN_COMPARABLE_SHOWS }).indexable, "a venue exactly on every threshold is indexable");
  assert(
    !venueGate({ showCount: VENUE_MIN_SHOWS, artistCount: VENUE_MIN_ARTISTS, publishableCount: 0 }).indexable,
    "a venue with no publishable destination is excluded"
  );

  assert(ARTIST_CITY_ESTABLISHED_KEYS.size === 136, "the established artist-city set is the 183 pages in the sitemap on 2026-12-21, less the 47 held out on 2027-01-02");
  assert(CANONICAL_TWIN_PATHS.size === 2, "the canonical twins are the 2 pages confirmed on 2027-01-02");
  for (const [twin, target] of CANONICAL_TWIN_PATHS) {
    assert(twin !== target && !CANONICAL_TWIN_PATHS.has(target), `canonical twin ${twin} points at a page that is not itself a twin`);
    const [, kind, slug] = twin.split("/");
    assert(!(kind === "cities" ? CITY_SEARCH_HOLDOUT_SLUGS : VENUE_SEARCH_HOLDOUT_SLUGS).has(slug), `canonical twin ${twin} is not also held out (a canonicalised page stays index,follow)`);
  }
  assert(canonicalTwinTarget("/cities/asheville-united-states") === "/venues/harrah-s-cherokee-center-asheville-asheville", "a twin resolves to its canonical page");
  assert(canonicalTwinTarget("/cities/london-united-kingdom") === "", "any other page is self-canonical");
  assert(ARTIST_CITY_NEW_PAGE_MIN_SHOWS === 3, "a new artist-city page needs three publishable shows (owner decision 2026-12-21)");
  for (const key of ARTIST_CITY_ESTABLISHED_KEYS) {
    assert(!ARTIST_CITY_SEARCH_HOLDOUT_KEYS.has(key), `established artist-city key ${key} is not also in the owner holdout`);
  }
  const [estArtist, estCity] = [...ARTIST_CITY_ESTABLISHED_KEYS][0].split("/");
  const onThreshold = { showCount: 2, publishableCount: ARTIST_CITY_MIN_SHOWS, comparableCount: 1, pricedCount: 1, artistCityCount: 2 };
  assert(artistCityMinShows({ artistSlug: estArtist, slug: estCity }) === ARTIST_CITY_MIN_SHOWS, "an established page keeps the two-show threshold");
  assert(
    artistCityGate({ ...onThreshold, artistSlug: estArtist, slug: estCity }).indexable,
    "an established artist-city run on the two-show threshold is indexable"
  );
  assert(
    artistCityGate({ ...onThreshold, artistSlug: "new-artist", slug: "new-city" }).reasons.includes(EXCLUSION_REASONS.BELOW_SHOW_THRESHOLD),
    "a new artist-city page with two shows reports below_show_threshold"
  );
  assert(
    artistCityGate({ ...onThreshold, showCount: 3, publishableCount: ARTIST_CITY_NEW_PAGE_MIN_SHOWS, artistSlug: "new-artist", slug: "new-city" }).indexable,
    "a new artist-city page with three publishable shows is indexable"
  );
  assert(
    artistCityGate({ showCount: 1, publishableCount: 1 }).reasons.includes(EXCLUSION_REASONS.BELOW_SHOW_THRESHOLD),
    "a single-date artist-city reports below_show_threshold"
  );
  assert(
    artistCityGate({ showCount: 3, publishableCount: 0 }).reasons.includes(EXCLUSION_REASONS.NO_PUBLISHABLE_DESTINATION),
    "an artist-city with no publishable date reports no_publishable_destination, not a threshold miss"
  );
  const noPublishable = artistCityGate({ showCount: 3, publishableCount: 0 });
  assert(
    !noPublishable.reasons.includes(EXCLUSION_REASONS.BELOW_SHOW_THRESHOLD),
    "the two artist-city exclusion reasons are mutually exclusive, so the report cannot double-count"
  );
}

// --- City derivation ------------------------------------------------------
{
  // Five shows, two artists, all publishable and comparable -> indexable.
  const events = [
    ev({ ...priced, id: "c1", datetime_iso: futureA }),
    ev({ ...priced, id: "c2", datetime_iso: futureB }),
    ev({ ...priced, id: "c3", artist_slug: "artist-two", artist_name: "Artist Two", venue: "O2 Academy Leeds", datetime_iso: futureC }),
    ev({ ...priced, id: "c4", artist_slug: "artist-two", artist_name: "Artist Two", venue: "O2 Academy Leeds", datetime_iso: futureD }),
    ev({ ...priced, id: "c5", artist_slug: "artist-two", artist_name: "Artist Two", venue: "O2 Academy Leeds", datetime_iso: futureE })
  ];
  const city = deriveCities(events, opts)[0];
  assert(city.showCount === 5 && city.artistCount === 2, "the fixture city has five shows across two artists");
  assert(city.publishableCount === 5 && city.hasPublishable === true, "all five fixture dates are publishable");
  assert(city.indexable === true, "a five-show two-artist city with comparable dates is indexable");
  const fourComparable = deriveCities(events.slice(0, 4), opts)[0];
  assert(
    fourComparable.indexable === false && fourComparable.exclusionReasons.includes(EXCLUSION_REASONS.BELOW_PRICE_COVERAGE_THRESHOLD),
    "four comparable dates are one short of the city minimum"
  );
  assert(city.exclusionReasons.length === 0, "an indexable city reports no exclusion reasons");
}
{
  // Same shape, but every date is CTA-suppressed: the page lists dates that
  // cannot lead anywhere, so it must not be indexed.
  const suppressed = { ticketmaster_url: "", verification_status: "needs_recheck", provider_links: {} };
  const events = [
    ev({ id: "d1", datetime_iso: futureA, ...suppressed }),
    ev({ id: "d2", datetime_iso: futureB, ...suppressed }),
    ev({ id: "d3", artist_slug: "artist-two", datetime_iso: futureC, ...suppressed }),
    ev({ id: "d4", artist_slug: "artist-two", datetime_iso: futureD, ...suppressed })
  ];
  const city = deriveCities(events, opts)[0];
  assert(city.showCount === 4 && city.artistCount === 2, "the suppressed fixture still clears the count thresholds");
  assert(city.publishableCount === 0, "no date in the suppressed fixture is publishable");
  assert(city.indexable === false, "a city whose every date is CTA-suppressed is not indexable");
  assert(
    city.exclusionReasons.includes(EXCLUSION_REASONS.NO_PUBLISHABLE_DESTINATION),
    "and it says so with the no_publishable_destination reason"
  );
}
{
  // One publishable date is enough to clear the destination gate.
  const events = [
    ev({ ...priced, id: "e1", datetime_iso: futureA }),
    ev({ id: "e2", datetime_iso: futureB, ticketmaster_url: "", verification_status: "needs_recheck", provider_links: {} }),
    ev({ id: "e3", artist_slug: "artist-two", venue: "O2 Academy Leeds", datetime_iso: futureC, ticketmaster_url: "", verification_status: "needs_recheck", provider_links: {} }),
    ev({ id: "e4", artist_slug: "artist-two", datetime_iso: futureD, ticketmaster_url: "", verification_status: "needs_recheck", provider_links: {} })
  ];
  const city = deriveCities(events, opts)[0];
  assert(
    city.publishableCount === 1 && !city.exclusionReasons.includes(EXCLUSION_REASONS.NO_PUBLISHABLE_DESTINATION),
    "one reachable destination clears the city destination gate"
  );
}
{
  // Same city, every date publishable but on one price lane only: a schedule,
  // not a comparison, so it stays out of the index however many dates it has.
  const oneLane = { provider_links: { ticketmaster: { verified: true }, "vivid-seats": { verified: true, url: "https://www.vividseats.com/x/production/1" } } };
  const events = [
    ev({ id: "j1", datetime_iso: futureA, ...oneLane }),
    ev({ id: "j2", datetime_iso: futureB, ...oneLane }),
    ev({ id: "j3", artist_slug: "artist-two", venue: "O2 Academy Leeds", datetime_iso: futureC, ...oneLane }),
    ev({ id: "j4", artist_slug: "artist-two", venue: "O2 Academy Leeds", datetime_iso: futureD, ...oneLane })
  ];
  const city = deriveCities(events, opts)[0];
  assert(city.publishableCount === 4 && city.comparableCount === 0, "four publishable dates, none comparable");
  assert(city.indexable === false && city.exclusionReasons.includes(EXCLUSION_REASONS.NO_PRICE_COMPARISON), "the city is excluded for no_price_comparison");
  const venue = deriveVenues(events, opts).find((entry) => entry.showCount === 2 && entry.venue !== "O2 Academy Leeds") || deriveVenues(events, opts)[0];
  assert(venue.comparableCount === 0, "the venue derivation counts comparison data the same way");
}
{
  // Every date at one venue: the city page is the venue page again.
  const events = [
    ev({ ...priced, id: "k1", datetime_iso: futureA }),
    ev({ ...priced, id: "k2", datetime_iso: futureB }),
    ev({ ...priced, id: "k3", artist_slug: "artist-two", datetime_iso: futureC }),
    ev({ ...priced, id: "k4", artist_slug: "artist-two", datetime_iso: futureD })
  ];
  const city = deriveCities(events, opts)[0];
  const venue = deriveVenues(events, opts)[0];
  assert(city.indexable === false && city.exclusionReasons.includes(EXCLUSION_REASONS.BELOW_VENUE_THRESHOLD), "a single-venue city is excluded for below_venue_threshold");
  assert(venue.indexable === true, "while its venue page, listing the same dates, stays indexable");
}
{
  const events = [ev({ id: "f1", datetime_iso: past })];
  assert(deriveCities(events, opts).length === 0, "past-only events produce no city record at all");
}

// --- Venue derivation -----------------------------------------------------
{
  const events = [
    ev({ ...priced, id: "g1", datetime_iso: futureA }),
    ev({ ...priced, id: "g2", datetime_iso: futureB }),
    ev({ ...priced, id: "g3", artist_slug: "artist-two", datetime_iso: futureC }),
    ev({ ...priced, id: "g4", artist_slug: "artist-two", datetime_iso: futureD })
  ];
  const venue = deriveVenues(events, opts)[0];
  assert(venue.showCount === 4 && venue.artistCount === 2, "the fixture venue has four shows across two artists");
  assert(venue.indexable === true, "a four-show two-artist venue with comparable dates is indexable");
  const threeComparable = deriveVenues(events.slice(0, 3), opts)[0];
  assert(
    threeComparable.indexable === false && threeComparable.exclusionReasons.includes(EXCLUSION_REASONS.BELOW_PRICE_COVERAGE_THRESHOLD),
    "three comparable dates are one short of the venue minimum"
  );
}
{
  const suppressed = { ticketmaster_url: "", verification_status: "needs_recheck", provider_links: {} };
  const events = [
    ev({ id: "h1", datetime_iso: futureA, ...suppressed }),
    ev({ id: "h2", datetime_iso: futureB, ...suppressed }),
    ev({ id: "h3", artist_slug: "artist-two", datetime_iso: futureC, ...suppressed })
  ];
  const venue = deriveVenues(events, opts)[0];
  assert(venue.indexable === false, "a venue whose every date is CTA-suppressed is not indexable");
  assert(venue.exclusionReasons.includes(EXCLUSION_REASONS.NO_PUBLISHABLE_DESTINATION), "with the destination reason recorded");
}
{
  const events = [
    ev({ id: "i1", datetime_iso: futureA }),
    ev({ id: "i2", datetime_iso: futureB }),
    ev({ id: "i3", datetime_iso: futureC })
  ];
  const venue = deriveVenues(events, opts)[0];
  assert(venue.indexable === false, "three shows from a single artist do not make a venue page indexable");
  assert(venue.exclusionReasons.includes(EXCLUSION_REASONS.BELOW_ARTIST_THRESHOLD), "with the artist-threshold reason recorded");
}

// --- City aliases: one place, one page -------------------------------------
// Ticketmaster spells Jannus Live's city both "St Petersburg" and "Saint
// Petersburg"; the derivations must merge them rather than split the venue.
{
  const events = [
    ev({ ...priced, id: "sp1", city: "St Petersburg", country: "United States", venue: "Jannus Live", datetime_iso: futureA }),
    ev({ ...priced, id: "sp2", city: "Saint Petersburg", country: "United States", venue: "Jannus Live", datetime_iso: futureB })
  ];
  const venues = deriveVenues(events, opts);
  assert(venues.length === 1 && venues[0].slug === "jannus-live-st-petersburg" && venues[0].showCount === 2, "both spellings merge into one venue page");
  const cities = deriveCities(events, opts);
  assert(cities.length === 1 && cities[0].slug === "st-petersburg-united-states", "and one city page");
  assert(canonicalLocationPath("/venues/jannus-live-saint-petersburg") === "/venues/jannus-live-st-petersburg", "the alias venue URL maps to the merged page");
  assert(canonicalLocationPath("/cities/saint-petersburg-united-states") === "/cities/st-petersburg-united-states", "the alias city URL maps to the merged page");
  assert(
    canonicalLocationPath("/artists/x/tickets/saint-petersburg-united-states") === "/artists/x/tickets/st-petersburg-united-states",
    "the alias artist-city URL maps to the merged page"
  );
  assert(canonicalLocationPath("/venues/jannus-live-st-petersburg") === "", "a canonical URL is left alone");
  assert(canonicalLocationPath("/cities/saint-paul-united-states") === "", "no general Saint -> St rewrite");
}

// --- Redirect map: canonical destination behaviour -------------------------
// The only redirects this policy relies on are the ones the router already
// owned. These assertions lock their canonical destinations and prove the map
// has no chains and no loops: every destination is a 200 that is not itself a
// redirect, and no destination is a source.
{
  const middleware = await import(pathToFileURL(path.join(root, "functions/_middleware.js")));
  const artistCities = await import(pathToFileURL(path.join(root, "functions/_artist-cities.js")));
  const ORIGIN = "https://tourticketcompare.com";

  const assetMap = new Map();
  for (const file of [
    "index.html",
    "data/catalog.json",
    "data/artists.json",
    "data/events.json",
    "data/guides-content.json"
  ]) {
    assetMap.set(`/${file}`, await fs.readFile(path.join(root, "public", file), "utf8"));
  }
  assetMap.set("/", assetMap.get("/index.html"));
  const env = {
    MOCK_MODE: "false",
    ALLOW_MOCK_PRICES: "false",
    ASSETS: {
      async fetch(request) {
        const body = assetMap.get(new URL(request.url).pathname);
        return body == null ? new Response("not found", { status: 404 }) : new Response(body, { status: 200 });
      }
    }
  };
  const request = async (pathname) => {
    const response = await middleware.onRequest({
      request: new Request(`${ORIGIN}${pathname}`),
      env,
      next: () => new Response("static-asset", { status: 200 })
    });
    return { status: response.status, location: response.headers.get("location") || "", body: await response.text() };
  };

  const events = JSON.parse(await fs.readFile(path.join(root, "public/data/events.json"), "utf8"));
  const artistsMeta = JSON.parse(await fs.readFile(path.join(root, "public/data/artists.json"), "utf8"));
  const indexableSlugs = artistsMeta
    .filter((artist) => artist?.indexing_status === "indexable_with_substantial_content")
    .map((artist) => String(artist?.slug || "").trim())
    .filter(Boolean);

  // Build the artist-city redirect map: real footprint cities with no
  // publishable upcoming show. Cap the sample so the suite stays quick.
  const redirectMap = [];
  for (const slug of indexableSlugs) {
    const active = new Set(
      artistCities.deriveRenderedArtistCities(events, [slug]).map((entry) => entry.slug)
    );
    for (const citySlug of artistCities.artistCityFootprint(events, slug)) {
      if (active.has(citySlug)) continue;
      redirectMap.push({ from: `/artists/${slug}/tickets/${citySlug}`, to: `/artists/${slug}` });
      break;
    }
    if (redirectMap.length >= 6) break;
  }
  assert(redirectMap.length > 0, "current data should contain at least one inactive artist-city combination to redirect");

  const sources = new Set(redirectMap.map((entry) => entry.from));
  for (const entry of redirectMap) {
    const hop = await request(entry.from);
    assert(hop.status >= 300 && hop.status < 400, `${entry.from} should redirect (got ${hop.status})`);
    assert(hop.location.endsWith(entry.to), `${entry.from} should redirect to ${entry.to} (got ${hop.location})`);
    // No chain: the destination is a terminal 200.
    const destination = await request(entry.to);
    assert(destination.status === 200, `redirect destination ${entry.to} should be a 200 (got ${destination.status})`);
    // No loop: the destination is never itself a redirect source.
    assert(!sources.has(entry.to), `redirect destination ${entry.to} must not itself be a redirect source`);
    // Never to the homepage: a useful old route keeps a relevant destination.
    assert(entry.to !== "/", `${entry.from} must not redirect to the homepage`);
  }

  // A single-date artist-city page is NOT redirected — it renders 200 and is
  // noindex,follow. This is the guard against a future change quietly turning
  // the de-indexing decision into a mass redirect.
  const singleDate = artistCities
    .deriveRenderedArtistCities(events, indexableSlugs)
    .find((entry) => !entry.indexable);
  if (singleDate) {
    const page = await request(singleDate.path);
    assert(page.status === 200, `single-date ${singleDate.path} must render 200, not redirect`);
    assert(/content="noindex,follow"/.test(page.body), `single-date ${singleDate.path} must be noindex,follow`);
    assert(
      page.body.includes(`<link rel="canonical" href="${ORIGIN}${singleDate.path}"`),
      `single-date ${singleDate.path} must keep a self-referencing canonical (no cross-canonical to the artist hub)`
    );
  }

  // The legacy /artists/<slug>/tickets duplicate keeps its existing redirect.
  const ticketsDuplicate = await request(`/artists/${indexableSlugs[0]}/tickets`);
  assert(
    ticketsDuplicate.status >= 300 && ticketsDuplicate.status < 400 && ticketsDuplicate.location.endsWith(`/artists/${indexableSlugs[0]}`),
    "/artists/<slug>/tickets should still redirect to the artist hub"
  );

  // An unknown city for a real artist stays a hard 404 — no doorway page and no
  // speculative redirect for arbitrary slugs.
  const unknown = await request(`/artists/${indexableSlugs[0]}/tickets/no-such-city-anywhere-xyz`);
  assert(unknown.status === 404, "an unknown artist-city slug must 404 rather than redirect");

  // A Ticketmaster suburb city (Docklands) folds into its metro: the old city
  // and artist-city URLs 301 to the metro slug.
  const suburbCity = await request("/cities/docklands-australia");
  assert(
    suburbCity.status === 301 && suburbCity.location.endsWith("/cities/melbourne-australia"),
    "/cities/docklands-australia should 301 to /cities/melbourne-australia"
  );
  // An artist who played the suburb gets exactly one hop: to the metro page
  // when it renders, otherwise to the artist hub (never metro -> hub).
  const suburbPlayer = events.find((event) => event.city === "Sydney Olympic Park" && indexableSlugs.includes(event.artist_slug));
  if (suburbPlayer) {
    const hop = await request(`/artists/${suburbPlayer.artist_slug}/tickets/sydney-olympic-park-australia`);
    assert(hop.status === 301, "a suburb artist-city URL the artist played should 301");
    const target = new URL(hop.location).pathname;
    assert(
      target === `/artists/${suburbPlayer.artist_slug}/tickets/sydney-australia` || target === `/artists/${suburbPlayer.artist_slug}`,
      "a suburb artist-city URL should 301 to the metro page or the artist hub"
    );
    const landed = await request(target);
    assert(landed.status === 200, "the suburb redirect should land on a rendering page in one hop");
  }
  // An artist who never played the suburb gets a 404, not a redirect to a
  // metro page they have no dates for.
  const nonPlayer = indexableSlugs.find((slug) => !events.some((event) => event.artist_slug === slug && event.city === "Sydney Olympic Park"));
  const strayAlias = await request(`/artists/${nonPlayer}/tickets/sydney-olympic-park-australia`);
  assert(strayAlias.status === 404, "a suburb slug the artist never played should 404");
}

{
  // Suburb-to-metro folding is grouping only: the venue slug keeps the city
  // Ticketmaster gave, and an unlisted city or another country is untouched.
  assert(metroCity("Docklands", "Australia") === "Melbourne", "Docklands folds into Melbourne");
  assert(metroCity("Burswood", "Australia") === "Perth", "Burswood folds into Perth");
  assert(metroCity("St. Paul", "United States Of America") === "Saint Paul", "St. and Saint Paul are one city");
  assert(metroCity("Ft Lauderdale", "United States Of America") === "Fort Lauderdale", "Ft and Fort Lauderdale are one city");
  assert(metroCity("Praha 9", "Czech Republic") === "Prague", "Prague districts are one city");
  assert(metroSlugRedirect("m-xico-mexico") === "ciudad-de-m-xico-mexico", "the old Mexico City URL maps to the kept one");
  assert(metroCity("Milton", "United States") === "Milton", "a same-named suburb abroad is not folded");
  assert(citySlug("Sydney Olympic Park", "Australia") === "sydney-australia", "suburb slug is the metro slug");
  assert(metroSlugRedirect("docklands-australia") === "melbourne-australia", "old suburb slug maps to the metro slug");
  assert(metroSlugRedirect("melbourne-australia") === "", "a metro slug is not redirected");
  assert(rawCitySlug("Docklands", "Australia") === "docklands-australia", "raw slug keeps the suburb");
  assert(
    rawCitySlug("Saint Petersburg", "United States") === "saint-petersburg-united-states",
    "raw slug keeps Ticketmaster's own spelling (CITY_ALIASES is route-facing only)"
  );
  const aus = [
    ev({ id: "aus-1", city: "Docklands", country: "Australia", venue: "Marvel Stadium", datetime_iso: futureA }),
    ev({ id: "aus-2", city: "West Melbourne", country: "Australia", venue: "Festival Hall Melbourne", datetime_iso: futureB })
  ];
  const melbourne = deriveCities(aus, opts).find((city) => city.slug === "melbourne-australia");
  assert(melbourne && melbourne.city === "Melbourne" && melbourne.showCount === 2, "suburb shows group under the metro city page");
  assert(melbourne.venueSlugs.length === 2, "venue slugs stay distinct per venue");
  const artistMelbourne = deriveArtistCities(aus, "artist-one", opts);
  assert(artistMelbourne.length === 1 && artistMelbourne[0].slug === "melbourne-australia" && artistMelbourne[0].label === "Melbourne", "artist-city groups suburbs under the metro");
}

console.log(`route-indexability: ${passed} assertions passed`);
