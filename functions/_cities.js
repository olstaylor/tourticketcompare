import { isUpcomingShow, showStartMs } from "./_upcoming.js";
import { canonicalCity, venueSlug } from "./_venues.js";
import { cityGate, eventLifecycleHeld, eventPublishable, eventPriceComparable, eventStatusPublishable } from "./_route-indexability.js";

// Shared city derivation used by the HTML router, sitemap, llms.txt, and
// internal-link audit. City pages aggregate only upcoming records already
// present in public/data/events.json; no location or event facts are inferred.
//
// The indexability decision itself lives in functions/_route-indexability.js
// (shared with the venue and artist-city derivations); this module supplies the
// counted evidence it needs.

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

const COUNTRY_ALIASES = new Map([
  ["us", "United States"],
  ["usa", "United States"],
  ["united states of america", "United States"],
  ["uk", "United Kingdom"],
  ["great britain", "United Kingdom"]
]);

export function normalizeCountry(value) {
  const raw = String(value || "").trim();
  return COUNTRY_ALIASES.get(raw.toLowerCase()) || raw;
}

// Ticketmaster files some stadiums and theatres under their suburb rather than
// the city people search for (Marvel Stadium is "Docklands", Optus Stadium is
// "Burswood"). Left alone, each suburb became its own thin city page and
// artist-city page, split away from the metro it belongs to. These suburbs are
// folded into their metro for city grouping, slugs and labels only; event
// records keep the city Ticketmaster gave, so venue pages and event cards are
// unchanged. Keyed by lower-cased "city|normalised country". Add a suburb here
// only when it sits inside that metro's own urban area, or a spelling only when
// it is certainly the same city.
const METRO_CITY_ALIASES = new Map([
  ["docklands|australia", "Melbourne"],
  ["west melbourne|australia", "Melbourne"],
  ["st kilda|australia", "Melbourne"],
  ["sydney olympic park|australia", "Sydney"],
  ["burswood|australia", "Perth"],
  ["mt claremont|australia", "Perth"],
  ["milton|australia", "Brisbane"],
  ["torrensville|australia", "Adelaide"],
  ["bowen hills|australia", "Brisbane"],
  ["caversham|australia", "Perth"],
  ["east perth|australia", "Perth"],
  ["flemington|australia", "Melbourne"],
  ["linlithgow ave|australia", "Melbourne"],
  ["south yarra|australia", "Melbourne"],
  ["southbank|australia", "Melbourne"],
  ["west footscray|australia", "Melbourne"],
  ["new town|australia", "Hobart"],
  ["westcourt|australia", "Cairns"],
  // The same city written another way (district numbers, local labels, a
  // typo, "St." for "Saint").
  ["co. dublin|ireland", "Dublin"],
  ["tramore rd cork|ireland", "Cork"],
  ["limerick city|ireland", "Limerick"],
  ["wellington central|new zealand", "Wellington"],
  ["praha 1|czech republic", "Prague"],
  ["praha 5|czech republic", "Prague"],
  ["praha 7|czech republic", "Prague"],
  ["praha 8|czech republic", "Prague"],
  ["praha 9|czech republic", "Prague"],
  ["københavn sv|denmark", "Copenhagen"],
  ["københavn v|denmark", "Copenhagen"],
  ["méxico|mexico", "Ciudad de México"],
  ["ft lauderdale|united states", "Fort Lauderdale"],
  ["st. paul|united states", "Saint Paul"],
  ["rapid ciy|united states", "Rapid City"]
]);

export function metroCity(city, country) {
  const raw = canonicalCity(city);
  return METRO_CITY_ALIASES.get(`${raw.toLowerCase()}|${normalizeCountry(country).toLowerCase()}`) || raw;
}

// The slug a city had before suburb folding. Only for questions about the
// place Ticketmaster named (did this artist play Docklands? which city do we
// query?), never for routes.
export function rawCitySlug(city, country) {
  // Raw spelling too (no CITY_ALIASES): the roster forecast queries
  // Ticketmaster once per spelling it actually uses.
  return slugify(`${String(city || "").trim()} ${normalizeCountry(country)}`);
}

export function citySlug(city, country) {
  return slugify(`${metroCity(city, country)} ${normalizeCountry(country)}`);
}

// Slugs the suburb names used to have (/cities/docklands-australia), mapped to
// the metro slug that now carries their shows. The router 301s the old city and
// artist-city URLs here so links and search results keep landing.
const METRO_SLUG_REDIRECTS = new Map(
  [...METRO_CITY_ALIASES].map(([key, metro]) => {
    const [suburb, country] = key.split("|");
    return [slugify(`${suburb} ${country}`), slugify(`${metro} ${country}`)];
  })
);

export function metroSlugRedirect(slug) {
  return METRO_SLUG_REDIRECTS.get(slugify(slug)) || "";
}

function latestVerifiedDate(shows) {
  return shows
    .map((show) => String(show.last_verified_at || "").trim())
    .filter((value) => /^\d{4}-\d{2}-\d{2}$/.test(value))
    .sort()
    .at(-1) || "";
}

// A city is indexable only when it has enough distinct, useful coverage to be
// more than a duplicate of one artist or venue page, and when at least one of
// its upcoming shows can actually lead somewhere (see cityGate).
// Memoised per events array and wall-clock minute (added 2026-09-24). A Pages
// isolate keeps one parsed events.json across requests, and a single render
// used to derive the same set several times over (router, links, schema), each
// a full pass over every event. Only the default clock is cached; an explicit
// `options.now` (audits, forecasts, tests) always computes fresh. The result is
// frozen, so a caller that tried to sort or splice the shared array would throw
// in tests rather than corrupt another request's view.
const DERIVECITIES_MEMO = new WeakMap();
export function deriveCities(events, options = {}) {
  if (Number.isFinite(options.now) || !Array.isArray(events)) return deriveCitiesUncached(events, options);
  const minute = Math.floor(Date.now() / 60000);
  const hit = DERIVECITIES_MEMO.get(events);
  if (hit && hit.minute === minute) return hit.result;
  const result = Object.freeze(deriveCitiesUncached(events, options));
  DERIVECITIES_MEMO.set(events, { minute, result });
  return result;
}

function deriveCitiesUncached(events, options = {}) {
  const now = Number.isFinite(options.now) ? options.now : Date.now();
  const groups = new Map();

  for (const event of Array.isArray(events) ? events : []) {
    if (!event || typeof event !== "object") continue;
    const rawCity = canonicalCity(event.city);
    const country = normalizeCountry(event.country);
    const city = metroCity(rawCity, country);
    const venue = String(event.venue || "").trim();
    const artistSlug = slugify(event.artist_slug);
    const iso = String(event.dateTimeISO || event.datetime_iso || "").trim();
    const ts = showStartMs(event);
    if (!city || !country || !venue || !artistSlug || !isUpcomingShow(event, now)) continue;

    const slug = citySlug(city, country);
    if (!slug) continue;
    if (!groups.has(slug)) groups.set(slug, { slug, city, country, shows: [] });
    groups.get(slug).shows.push({
      id: String(event.id || "").trim(),
      artist_slug: artistSlug,
      artist_name: String(event.artist_name || "").trim(),
      event_name: String(event.event_name || "").trim(),
      tour_name: String(event.tour_name || "").trim(),
      venue,
      venue_slug: venueSlug(venue, rawCity),
      datetime_iso: iso,
      // Carried so the page can label a show with the date it happens locally.
      // Without it the renderer falls back to UTC, which prints the wrong
      // calendar day for the majority of records — a US evening show is already
      // "tomorrow" in UTC — and disagreed with the same show's card on the
      // artist page.
      timezone: String(event.timezone || "").trim(),
      last_verified_at: String(event.last_verified_at || "").trim(),
      publishable: eventPublishable(event, now),
      comparable: eventPriceComparable(event, now),
      statusPublishable: eventStatusPublishable(event, now),
      held: eventLifecycleHeld(event),
      ts
    });
  }

  const cities = [];
  for (const group of groups.values()) {
    const shows = group.shows.sort((a, b) => a.ts - b.ts || a.id.localeCompare(b.id));
    // A cancelled or postponed date stays listed (its card states the status)
    // but is not upcoming inventory: the counts, and so the gate, leave it out.
    const liveShows = shows.filter((show) => !show.held);
    const artistSlugs = [...new Set(liveShows.map((show) => show.artist_slug))];
    const venueSlugs = [...new Set(liveShows.map((show) => show.venue_slug))];
    const publishableCount = shows.filter((show) => show.publishable).length;
    // Shows whose own page can show a same-event price comparison (two
    // listed-price lanes) — the comparison-data gate (cityGate/venueGate).
    const comparableCount = shows.filter((show) => show.comparable).length;
    // Shows that also clear the row-status gate, i.e. the ones that get a
    // MusicEvent node. Distinct from publishableCount by design.
    const schemaEventCount = shows.filter((show) => show.statusPublishable).length;
    const record = {
      ...group,
      shows,
      artistSlugs,
      venueSlugs,
      showCount: liveShows.length,
      artistCount: artistSlugs.length,
      venueCount: venueSlugs.length,
      publishableCount,
      comparableCount,
      schemaEventCount,
      hasPublishable: publishableCount >= 1,
      lastmod: latestVerifiedDate(shows)
    };
    const gate = cityGate(record);
    cities.push({ ...record, indexable: gate.indexable, exclusionReasons: gate.reasons });
  }

  cities.sort((a, b) => b.showCount - a.showCount || a.city.localeCompare(b.city) || a.slug.localeCompare(b.slug));
  return cities;
}

export function findCity(events, slug, options = {}) {
  const target = slugify(slug);
  if (!target) return null;
  return deriveCities(events, options).find((city) => city.slug === target) || null;
}
