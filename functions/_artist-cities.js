// @ts-check
// Shared artist-city derivation used by the HTML router ([[path]].js), the
// sitemap (sitemap.xml.js), llms.txt, and the internal-link audit so none of
// them can drift. Artist-city landing pages (`/artists/<artist>/tickets/<city>`)
// are a server-rendered aggregation over reviewed upcoming `events.json`
// records for one artist in one city — they invent no location facts. Every
// field here is composed only from already-verified event data (venue, city,
// country, date, tour name, verified provider links).
//
// This module owns the *data-derived* half of the indexability decision (does
// the artist have qualifying upcoming shows in this city?). The *editorial*
// half — whether the artist itself is indexable_with_substantial_content — is
// applied by the caller, exactly as the artist page router already gates on
// artists.json `indexing_status`. Keeping both halves in one deterministic
// derivation is what lets the router, sitemap, and audit agree on the same set
// of URLs.
//
// Two distinct thresholds matter here and must not be conflated:
//
//   hasPublishable (>=1 publishable upcoming show) decides whether the page
//     *renders at all*. Below it the router 301s to the artist hub, because a
//     board of CTA-suppressed dates helps nobody.
//   indexable (>=ARTIST_CITY_MIN_SHOWS publishable upcoming shows) decides
//     whether it is index,follow and in the sitemap. A single-date combination
//     renders, stays linked, and is noindex,follow — it is the artist page
//     filtered to one show card, so it earns navigation but not a listing.

import { showStartMs } from "./_upcoming.js";
import { slugify, normalizeCountry, citySlug, metroCity } from "./_cities.js";
import { canonicalCity, venueSlug } from "./_venues.js";
import { artistCityGate, eventPriceComparable, eventPriceListed, eventPublishable, eventStatusPublishable } from "./_route-indexability.js";

// Providers, in a stable display order, that carry a verified stored link on an
// event. Data-backed only: a provider appears when its provider_links entry is
// verified === true. Runtime CTA availability (Impact configuration) is still
// gated at render time; this list only reports which checked links exist in the
// reviewed data.
const PROVIDER_DISPLAY_ORDER = [
  ["seatgeek", "SeatGeek"],
  ["vivid-seats", "Vivid Seats"],
  ["ticketnetwork", "TicketNetwork"],
  ["ticketliquidator", "Ticket Liquidator"],
  ["stubhub-international", "StubHub International"],
  ["ticketmaster", "Ticketmaster"]
];

function verifiedProvidersForEvent(event) {
  const links = event?.provider_links && typeof event.provider_links === "object" ? event.provider_links : {};
  const names = [];
  for (const [slug, name] of PROVIDER_DISPLAY_ORDER) {
    if (links?.[slug]?.verified === true) names.push(name);
  }
  return names;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

// One artist's records, in file order. An event page asks for its artist-city
// group once per cohort member it decides, so re-reading every record each time
// cost hundreds of milliseconds of CPU on every board that shows cohort events
// (2026-12-22). The index is built once per events array, which callers treat
// as read-only (the same rule deriveCities and deriveVenues rely on).
const RECORDS_BY_ARTIST = new WeakMap();
const NO_RECORDS = Object.freeze([]);

function artistRecords(events, target) {
  if (!Array.isArray(events)) return NO_RECORDS;
  let index = RECORDS_BY_ARTIST.get(events);
  if (!index) {
    index = new Map();
    for (const event of events) {
      if (!event || typeof event !== "object") continue;
      const slug = slugify(event.artist_slug);
      const records = index.get(slug);
      if (records) records.push(event);
      else index.set(slug, [event]);
    }
    RECORDS_BY_ARTIST.set(events, index);
  }
  return index.get(target) || NO_RECORDS;
}

/**
 * @typedef {Object} ArtistCityShow
 * @property {string} id
 * @property {string} venue
 * @property {string} venue_slug
 * @property {string} datetime_iso
 * @property {string} timezone
 * @property {number} ts
 * @property {string} tour_name
 * @property {string} event_name
 * @property {string} last_verified_at
 * @property {string} artist_name
 * @property {boolean} publishable
 */

/**
 * @typedef {Object} ArtistCity
 * @property {string} artistSlug
 * @property {string} slug          City slug (city + normalized country), matches /cities/<slug>.
 * @property {string} city
 * @property {string} country
 * @property {string} label         Display label ("City" or "City, Country" when the artist plays a same-named city in more than one country).
 * @property {ArtistCityShow[]} shows
 * @property {string[]} venues
 * @property {string[]} venueSlugs
 * @property {number} showCount
 * @property {number} venueCount
 * @property {number} publishableCount
 * @property {boolean} hasPublishable
 * @property {boolean} multiNightSameVenue
 * @property {string[]} providers
 * @property {string} earliestISO
 * @property {string} latestISO
 * @property {string} lastmod
 */

/**
 * All upcoming artist-city groups for one artist, most shows first. Data-derived
 * only; the caller decides whether the artist is editorially indexable.
 *
 * @param {any[]} events
 * @param {string} artistSlug
 * @param {{ now?: number }} [options]
 * @returns {ArtistCity[]}
 */
export function deriveArtistCities(events, artistSlug, options = {}) {
  const now = Number.isFinite(options.now) ? options.now : Date.now();
  const target = slugify(artistSlug);
  if (!target) return [];

  const groups = new Map();
  for (const event of artistRecords(events, target)) {
    const rawCity = canonicalCity(event.city);
    const country = normalizeCountry(event.country);
    const city = metroCity(rawCity, country);
    const venue = String(event.venue || "").trim();
    const iso = String(event.dateTimeISO || event.datetime_iso || "").trim();
    const ts = showStartMs(event);
    if (!city || !country || !venue || !Number.isFinite(ts) || ts < now) continue;

    const slug = citySlug(city, country);
    if (!slug) continue;
    if (!groups.has(slug)) groups.set(slug, { slug, city, country, shows: [] });
    groups.get(slug).shows.push({
      id: String(event.id || "").trim(),
      venue,
      venue_slug: venueSlug(venue, rawCity),
      datetime_iso: iso,
      timezone: String(event.timezone || "").trim(),
      ts,
      tour_name: String(event.tour_name || "").trim(),
      event_name: String(event.event_name || event.name || "").trim(),
      last_verified_at: String(event.last_verified_at || "").trim(),
      artist_name: String(event.artist_name || "").trim(),
      publishable: eventPublishable(event, now),
      comparable: eventPriceComparable(event, now),
      priced: eventPriceListed(event, now),
      statusPublishable: eventStatusPublishable(event, now),
      providers: verifiedProvidersForEvent(event)
    });
  }

  // City-name disambiguation within this artist: if the same city name occurs
  // for more than one country (e.g. a same-named city abroad), the display
  // label carries the country so titles/descriptions stay unique.
  const nameCounts = new Map();
  for (const group of groups.values()) {
    nameCounts.set(group.city, (nameCounts.get(group.city) || 0) + 1);
  }

  const cities = [];
  for (const group of groups.values()) {
    const shows = group.shows.sort((a, b) => a.ts - b.ts || a.id.localeCompare(b.id));
    const venues = [...new Set(shows.map((show) => show.venue))];
    const venueSlugs = [...new Set(shows.map((show) => show.venue_slug))];
    const providers = [];
    for (const show of shows) {
      for (const name of show.providers) {
        if (!providers.includes(name)) providers.push(name);
      }
    }
    const lastmod = shows
      .map((show) => show.last_verified_at)
      .filter((value) => ISO_DATE.test(value))
      .sort()
      .at(-1) || "";
    const publishableCount = shows.filter((show) => show.publishable).length;
    const comparableCount = shows.filter((show) => show.comparable).length;
    const pricedCount = shows.filter((show) => show.priced).length;
    // The subset that also clears the row-status gate — i.e. exactly the shows
    // that receive a MusicEvent node. Kept distinct from publishableCount so
    // the indexability question and the schema question cannot be conflated
    // (see eventStatusPublishable in _route-indexability.js).
    const schemaEventCount = shows.filter((show) => show.statusPublishable).length;
    const ambiguous = (nameCounts.get(group.city) || 0) > 1;
    const record = {
      artistSlug: target,
      slug: group.slug,
      city: group.city,
      country: group.country,
      label: ambiguous ? `${group.city}, ${group.country}` : group.city,
      shows,
      venues,
      venueSlugs,
      showCount: shows.length,
      venueCount: venueSlugs.length,
      publishableCount,
      comparableCount,
      pricedCount,
      // Cities this artist has upcoming shows in. One means this page lists the
      // artist page's dates again (artistCityGate → duplicates_artist_page).
      artistCityCount: groups.size,
      schemaEventCount,
      hasPublishable: publishableCount >= 1,
      multiNightSameVenue: venueSlugs.length === 1 && shows.length > 1,
      providers,
      earliestISO: shows[0]?.datetime_iso || "",
      latestISO: shows[shows.length - 1]?.datetime_iso || "",
      lastmod
    };
    const gate = artistCityGate(record);
    cities.push({ ...record, indexable: gate.indexable, exclusionReasons: gate.reasons });
  }

  cities.sort((a, b) => b.showCount - a.showCount || a.city.localeCompare(b.city) || a.slug.localeCompare(b.slug));
  return cities;
}

/**
 * A single artist-city group by slug, or null when the artist has no upcoming
 * shows in that city.
 *
 * @param {any[]} events
 * @param {string} artistSlug
 * @param {string} slug
 * @param {{ now?: number }} [options]
 * @returns {ArtistCity | null}
 */
export function findArtistCity(events, artistSlug, slug, options = {}) {
  const target = slugify(slug);
  if (!target) return null;
  return deriveArtistCities(events, artistSlug, options).find((entry) => entry.slug === target) || null;
}

/**
 * Every city slug the artist has *any* event in (past or future). Used by the
 * router to tell a genuinely expired artist-city combination (redirect to the
 * artist hub) apart from a slug that was never real (404).
 *
 * @param {any[]} events
 * @param {string} artistSlug
 * @returns {Set<string>}
 */
export function artistCityFootprint(events, artistSlug) {
  const target = slugify(artistSlug);
  const slugs = new Set();
  if (!target) return slugs;
  for (const event of artistRecords(events, target)) {
    const city = String(event.city || "").trim();
    const country = normalizeCountry(event.country);
    if (!city || !country) continue;
    const slug = citySlug(city, country);
    if (slug) slugs.add(slug);
  }
  return slugs;
}

/**
 * Flat list of artist-city entries that currently *render* across every
 * editorially indexable artist — i.e. the combinations with at least one
 * upcoming publishable show. Each entry carries its own `indexable` flag, so
 * callers that need the sitemap set filter on it and callers that need the
 * full reachable set (the internal-link audit, the surface monitor) do not.
 *
 * @param {any[]} events
 * @param {Iterable<string>} indexableArtistSlugs
 * @param {{ now?: number }} [options]
 * @returns {Array<{ artistSlug: string, slug: string, city: string, country: string, label: string, path: string, lastmod: string, showCount: number, venueCount: number, publishableCount: number, comparableCount: number, pricedCount: number, artistCityCount: number, schemaEventCount: number, indexable: boolean, exclusionReasons: string[] }>}
 */
export function deriveRenderedArtistCities(events, indexableArtistSlugs, options = {}) {
  const indexable = new Set([...(indexableArtistSlugs || [])].map((slug) => slugify(slug)).filter(Boolean));
  const entries = [];
  for (const artistSlug of indexable) {
    for (const city of deriveArtistCities(events, artistSlug, options)) {
      if (!city.hasPublishable) continue;
      entries.push({
        artistSlug,
        slug: city.slug,
        city: city.city,
        country: city.country,
        label: city.label,
        path: `/artists/${artistSlug}/tickets/${city.slug}`,
        lastmod: city.lastmod,
        showCount: city.showCount,
        venueCount: city.venueCount,
        publishableCount: city.publishableCount,
        comparableCount: city.comparableCount,
        pricedCount: city.pricedCount,
        artistCityCount: city.artistCityCount,
        schemaEventCount: city.schemaEventCount,
        indexable: city.indexable,
        exclusionReasons: city.exclusionReasons
      });
    }
  }
  entries.sort((a, b) => a.path.localeCompare(b.path));
  return entries;
}

/**
 * The indexable subset of deriveRenderedArtistCities: combinations whose artist
 * is editorially indexable AND which clear ARTIST_CITY_MIN_SHOWS publishable
 * upcoming shows. Shared by the sitemap, llms.txt, and the internal-link audit
 * so the indexable URL set is identical everywhere.
 *
 * @param {any[]} events
 * @param {Iterable<string>} indexableArtistSlugs
 * @param {{ now?: number }} [options]
 */
export function deriveIndexableArtistCities(events, indexableArtistSlugs, options = {}) {
  return deriveRenderedArtistCities(events, indexableArtistSlugs, options).filter((entry) => entry.indexable);
}
