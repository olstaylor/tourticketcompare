import { isUpcomingShow, showStartMs } from "./_upcoming.js";
import { venueGate, eventLifecycleHeld, eventPublishable, eventPriceComparable, eventStatusPublishable } from "./_route-indexability.js";

// Shared venue derivation used by the HTML router ([[path]].js) and the sitemap
// (sitemap.xml.js) so the two cannot drift. Venue pages are an aggregation layer
// over already-verified event records in public/data/events.json — they invent no
// data. Each venue page lists the upcoming shows we already track at that venue and
// links out to the artist pages, where the full event context remains available.
// The HTML router may also render the existing event CTA component on venue pages;
// provider/publishability logic stays there and is not duplicated in this module.

// City, venue and artist names repeat thousands of times per render, so each is
// slugged once per isolate. Capped, because request paths reach this too.
const SLUGS = new Map();
export function slugify(value) {
  let slug = SLUGS.get(value);
  if (slug === undefined) {
    slug = computeSlug(value);
    if (SLUGS.size < 20000) SLUGS.set(value, slug);
  }
  return slug;
}

function computeSlug(value) {
  return String(value || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

// Ticketmaster spells some cities more than one way for the same place: Jannus
// Live's dates arrive as both "St Petersburg" and "Saint Petersburg", which
// split one venue (and one city) across two pages. The nightly field-sync
// copies Ticketmaster's spelling back onto each record, so the records cannot
// be made consistent at rest; the derivations read the city through this map
// instead. Only exact, known aliases are listed: a general "Saint" -> "St" rule
// would move established URLs such as /cities/saint-paul-united-states. The
// target is the spelling the existing indexed URLs already use.
const CITY_ALIASES = new Map([["saint petersburg", "St Petersburg"]]);

export function canonicalCity(city) {
  const raw = String(city || "").trim();
  return CITY_ALIASES.get(raw.toLowerCase()) || raw;
}

// The same aliases as URL slug fragments ("saint-petersburg" -> "st-petersburg").
const CITY_SLUG_ALIASES = [...CITY_ALIASES].map(([alias, canonical]) => [slugify(alias), slugify(canonical)]);

/**
 * The canonical path for a city, venue or artist-city URL written with an
 * aliased city spelling, or "" when there is nothing to rewrite. A candidate
 * only: the router tries it for a path that would otherwise 404, and redirects
 * only when the candidate itself resolves (routeForPath in [[path]].js), so a
 * slug that merely contains the alias text is never sent anywhere.
 *
 * @param {string} path
 * @returns {string}
 */
export function canonicalLocationPath(path) {
  const match = String(path || "").match(/^(\/cities\/|\/venues\/|\/artists\/[a-z0-9-]+\/tickets\/)([a-z0-9-]+)$/);
  if (!match) return "";
  let slug = match[2];
  for (const [alias, canonical] of CITY_SLUG_ALIASES) {
    slug = slug.replace(new RegExp(`(^|-)${alias}(?=-|$)`), `$1${canonical}`);
  }
  return slug === match[2] ? "" : `${match[1]}${slug}`;
}

// A venue is keyed by venue name + city so two cities with a similarly named venue
// stay distinct, while inconsistent country labels for the same physical venue
// (e.g. "United States" vs "United States Of America") merge into one page.
export function venueSlug(venue, city) {
  return slugify(`${String(venue || "").trim()} ${canonicalCity(city)}`);
}

function mostFrequent(values) {
  const counts = new Map();
  let best = "";
  let bestCount = 0;
  for (const raw of values) {
    const value = String(raw || "").trim();
    if (!value) continue;
    const next = (counts.get(value) || 0) + 1;
    counts.set(value, next);
    if (next > bestCount) {
      best = value;
      bestCount = next;
    }
  }
  return best;
}

// Build the full set of venues that have at least one upcoming tracked show.
// Indexing requires enough breadth to answer venue-level intent rather than
// duplicating a single artist page, plus at least one upcoming show that can
// lead somewhere. Thresholds and reasons live in _route-indexability.js.
// Memoised per events array and wall-clock minute (added 2026-09-24). A Pages
// isolate keeps one parsed events.json across requests, and a single render
// used to derive the same set several times over (router, links, schema), each
// a full pass over every event. Only the default clock is cached; an explicit
// `options.now` (audits, forecasts, tests) always computes fresh. The result is
// frozen, so a caller that tried to sort or splice the shared array would throw
// in tests rather than corrupt another request's view.
const DERIVEVENUES_MEMO = new WeakMap();
export function deriveVenues(events, options = {}) {
  if (Number.isFinite(options.now) || !Array.isArray(events)) return deriveVenuesUncached(events, options);
  const minute = Math.floor(Date.now() / 60000);
  const hit = DERIVEVENUES_MEMO.get(events);
  if (hit && hit.minute === minute) return hit.result;
  const result = Object.freeze(deriveVenuesUncached(events, options));
  DERIVEVENUES_MEMO.set(events, { minute, result });
  return result;
}

function deriveVenuesUncached(events, options = {}) {
  const now = Number.isFinite(options.now) ? options.now : Date.now();
  const groups = new Map();

  for (const event of Array.isArray(events) ? events : []) {
    if (!event || typeof event !== "object") continue;
    const venue = String(event.venue || "").trim();
    const city = canonicalCity(event.city);
    const iso = String(event.dateTimeISO || event.datetime_iso || "").trim();
    const artistSlug = slugify(event.artist_slug);
    const ts = showStartMs(event);
    if (!venue || !city || !artistSlug || !isUpcomingShow(event, now)) continue;

    const slug = venueSlug(venue, city);
    if (!slug) continue;
    if (!groups.has(slug)) {
      groups.set(slug, { slug, venueLabels: [], cityLabels: [], countryLabels: [], shows: [] });
    }
    const group = groups.get(slug);
    group.venueLabels.push(venue);
    group.cityLabels.push(city);
    group.countryLabels.push(String(event.country || "").trim());
    group.shows.push({
      id: String(event.id || "").trim(),
      artist_slug: artistSlug,
      artist_name: String(event.artist_name || "").trim(),
      event_name: String(event.event_name || "").trim(),
      tour_name: String(event.tour_name || "").trim(),
      datetime_iso: iso,
      // See the matching note in _cities.js: without the event's timezone the
      // page's date labels fall back to UTC and disagree with the show cards
      // rendered directly below them.
      timezone: String(event.timezone || "").trim(),
      last_verified_at: String(event.last_verified_at || "").trim(),
      publishable: eventPublishable(event, now),
      comparable: eventPriceComparable(event, now),
      statusPublishable: eventStatusPublishable(event, now),
      held: eventLifecycleHeld(event),
      ts
    });
  }

  const venues = [];
  for (const group of groups.values()) {
    const shows = group.shows.sort((a, b) => a.ts - b.ts);
    // Held dates stay listed but are not upcoming inventory (see _cities.js).
    const liveShows = shows.filter((show) => !show.held);
    const artistSlugs = [...new Set(liveShows.map((s) => s.artist_slug))];
    const publishableCount = shows.filter((show) => show.publishable).length;
    // Shows whose own page can show a same-event price comparison (two
    // listed-price lanes) — the comparison-data gate (cityGate/venueGate).
    const comparableCount = shows.filter((show) => show.comparable).length;
    // Shows that also clear the row-status gate, i.e. the ones that get a
    // MusicEvent node. Distinct from publishableCount by design.
    const schemaEventCount = shows.filter((show) => show.statusPublishable).length;
    const record = {
      slug: group.slug,
      venue: mostFrequent(group.venueLabels),
      city: mostFrequent(group.cityLabels),
      country: mostFrequent(group.countryLabels),
      shows,
      artistSlugs,
      showCount: liveShows.length,
      artistCount: artistSlugs.length,
      publishableCount,
      comparableCount,
      schemaEventCount,
      hasPublishable: publishableCount >= 1,
      lastmod: shows
        .map((show) => show.last_verified_at)
        .filter((value) => /^\d{4}-\d{2}-\d{2}$/.test(value))
        .sort()
        .at(-1) || ""
    };
    const gate = venueGate(record);
    venues.push({ ...record, indexable: gate.indexable, exclusionReasons: gate.reasons });
  }

  // Two cities can each have a venue with the same name (Paramount Theatre in
  // Seattle and Denver). Flag them so the page H1 can name the city, otherwise
  // the pages share a heading and test:mvp's duplicate-H1 audit fails the
  // ingestion lane that added the second one.
  const nameCounts = new Map();
  for (const venue of venues) {
    const key = venue.venue.toLowerCase();
    nameCounts.set(key, (nameCounts.get(key) || 0) + 1);
  }
  for (const venue of venues) venue.sharedName = nameCounts.get(venue.venue.toLowerCase()) > 1;

  venues.sort(
    (a, b) => b.showCount - a.showCount || a.venue.localeCompare(b.venue) || a.slug.localeCompare(b.slug)
  );
  return venues;
}

export function findVenue(events, slug, options = {}) {
  const target = slugify(slug);
  if (!target) return null;
  return deriveVenues(events, options).find((venue) => venue.slug === target) || null;
}
