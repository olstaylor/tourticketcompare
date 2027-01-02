import { fetchAllEvents } from "./_events-assets.js";
import { TRUST_ROUTES, GUIDE_ROUTES, canonicalOrigin, isIndexableOrigin } from "./_route-metadata.js";
import { deriveVenues } from "./_venues.js";
import { deriveCities, slugify } from "./_cities.js";
import { deriveIndexableArtistCities } from "./_artist-cities.js";
import { deriveIndexableBlogEntries } from "./_blog.js";
import { artistPageIndexable } from "./_artist-indexability.js";
import { deriveOnsaleCalendar } from "./_onsale-calendar.js";
import { deriveIndexablePriceGuides } from "./_price-guides.js";
import { deriveIndexablePresalePages } from "./_presales.js";
import { canonicalTwinTarget } from "./_route-indexability.js";
import { isUpcomingShow } from "./_upcoming.js";
import { deriveToursHub, TOURS_HUB_PATH } from "./_tours-hub.js";
import { deriveRumouredTours, RUMOURED_TOURS_PATH } from "./_rumoured-tours.js";
import { WORTH_WAITING_PATH, WORTH_WAITING_INDEXABLE } from "./_worth-waiting.js";
import { TICKETS_THIS_WEEK_PATH, TICKETS_THIS_WEEK_INDEXABLE, deriveThisWeekPicks } from "./_tickets-this-week.js";
import { eventIndexingPilotFor } from "./[[path]].js";
import { withEdgeCache } from "./_edge-cache.js";

// Derived from _route-metadata.js (single source of truth) so the sitemap
// cannot silently drift from the routes the site actually renders.
const STATIC_INDEXABLE_PATHS = [
  ...Object.keys(TRUST_ROUTES).filter((path) => TRUST_ROUTES[path].indexable),
  ...Object.keys(GUIDE_ROUTES)
];

function escapeXml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

async function loadJsonAsset(env, pathname) {
  // events.json is read from its shards: it is not guaranteed to be deployed.
  if (pathname === "/data/events.json") return fetchAllEvents(env?.ASSETS);
  const response = await env?.ASSETS?.fetch(new Request(`https://assets.local${pathname}`));
  if (!response?.ok) return null;
  return response.json();
}

// events.json is ~4 MB and every derivation below needs it. Parse it once per
// request (env is a fresh object per invocation) instead of once per section,
// which was four full parses of the same file on every sitemap fetch.
const eventsByEnv = new WeakMap();
function loadEvents(env) {
  if (!env || typeof env !== "object") return loadJsonAsset(env, "/data/events.json");
  if (!eventsByEnv.has(env)) {
    // A failed load is not memoised, so a transient ASSETS error is retried.
    const load = loadJsonAsset(env, "/data/events.json").catch(() => null).then((value) => {
      if (value == null) eventsByEnv.delete(env);
      return value;
    });
    eventsByEnv.set(env, load);
  }
  return eventsByEnv.get(env);
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

// Static and guide routes carry their own `lastmod`, maintained by
// scripts/sync-content-provenance.mjs: it fingerprints each page's copy and
// advances the date only when the copy actually changes. This replaces a
// hardcoded constant that nobody remembered to bump — it had been frozen at
// 2026-07-13 while eleven guides were separately declaring dates from June.
//
// `lastmod` is optional per the sitemap protocol, so a route with no verifiable
// modification date now omits the element entirely rather than inheriting a
// shared date that was true for none of them. A wrong lastmod is worse than an
// absent one: crawlers learn to distrust the whole file.
const lastmodOf = (value) => (ISO_DATE.test(String(value || "")) ? String(value) : null);

/** Newest of a set of ISO dates, or null when none are usable. */
const newestDate = (...values) => values.map(lastmodOf).filter(Boolean).sort().at(-1) || null;

async function loadIndexableVenues(env) {
  try {
    const events = await loadEvents(env);
    if (!Array.isArray(events)) return [];
    // A canonical twin names another page as canonical, so it stays out of the sitemap.
    return deriveVenues(events).filter((venue) => venue.indexable && !canonicalTwinTarget(`/venues/${venue.slug}`));
  } catch (error) {
    return [];
  }
}

async function loadIndexableCities(env) {
  try {
    const events = await loadEvents(env);
    if (!Array.isArray(events)) return [];
    return deriveCities(events).filter((city) => city.indexable && !canonicalTwinTarget(`/cities/${city.slug}`));
  } catch (error) {
    return [];
  }
}

async function loadIndexableArtistCities(env, indexableArtistSlugs) {
  try {
    const events = await loadEvents(env);
    if (!Array.isArray(events)) return [];
    return deriveIndexableArtistCities(events, indexableArtistSlugs);
  } catch (error) {
    return [];
  }
}

// Blog index, posts, and tag pages. deriveIndexableBlogEntries applies the same
// gates the router applies, so a noindex post or a one-post tag page can never
// enter the sitemap.
async function loadIndexableBlogEntries(env) {
  try {
    return deriveIndexableBlogEntries(await loadJsonAsset(env, "/data/blog-content.json"));
  } catch (error) {
    return [];
  }
}

/**
 * slug -> last_verified_at for every artist that has one, unfiltered.
 *
 * Location pages take their lastmod from the newest `last_verified_at` among
 * the event rows they aggregate, but 269 of 607 event records carry no such
 * field, which left 54 city/venue/artist-city routes with no date at all. They
 * used to inherit the shared static constant, which asserted a verification
 * date those pages had never had.
 *
 * The honest fallback is the artist-level verification date for the artists
 * whose shows the page is built from: a real date, produced by the same daily
 * audit, describing the same underlying records. It is the date the artist page
 * itself publishes for that content.
 */
async function loadArtistVerificationDates(env) {
  try {
    const artistsMeta = await loadJsonAsset(env, "/data/artists.json");
    if (!Array.isArray(artistsMeta)) return new Map();
    return new Map(
      artistsMeta
        .map((artist) => [String(artist?.slug || "").trim(), lastmodOf(artist?.last_verified_at)])
        .filter(([slug, date]) => slug && date)
    );
  } catch (error) {
    return new Map();
  }
}

/** Newest artist verification date across a page's contributing artists. */
const artistFallbackLastmod = (dates, slugs) => newestDate(...(slugs || []).map((slug) => dates.get(slug)));

async function loadIndexableArtists(env) {
  try {
    const [catalog, artistsMeta] = await Promise.all([
      loadJsonAsset(env, "/data/catalog.json"),
      loadJsonAsset(env, "/data/artists.json")
    ]);

    if (!Array.isArray(catalog?.artists) || !Array.isArray(artistsMeta)) return [];

    // Map slug -> last_verified_at so each indexable artist URL gets a real
    // freshness date. Empty boards remain valid artist pages for owner-promoted
    // artists; only an auto-promoted artist is gated on upcoming dates, so the
    // event file is read only when one exists.
    // Every artist gate now reads events: an owner-promoted artist needs one
    // tracked date, an auto-promoted one three upcoming (artistPageIndexable).
    const events = await loadEvents(env);
    const verifiedBySlug = new Map(
      artistsMeta
        .filter((artist) => artist && artistPageIndexable(artist, Array.isArray(events) ? events : []))
        .map((artist) => [String(artist?.slug || "").trim(), String(artist?.last_verified_at || "").trim()])
        .filter(([slug]) => slug)
    );

    // An artist page lists the artist's upcoming event rows, so its lastmod
    // also takes the newest `last_verified_at` among those rows. The
    // artist-level date alone lagged the page by months once dates were added
    // or re-verified (Harry Styles read 2026-04-30 while its rows were verified
    // 2026-10-07), which told crawlers and IndexNow nothing had changed. Past
    // rows are left out: the page hides them while upcoming ones exist, so a
    // re-verified past row must not move the date. An artist with no upcoming
    // rows keeps its artist-level date.
    const now = Date.now();
    const newestEventBySlug = new Map();
    for (const event of Array.isArray(events) ? events : []) {
      if (!isUpcomingShow(event, now)) continue;
      const slug = String(event?.artist_slug || "").trim();
      const date = lastmodOf(String(event?.last_verified_at || "").slice(0, 10));
      if (slug && date) newestEventBySlug.set(slug, newestDate(newestEventBySlug.get(slug), date));
    }

    return catalog.artists
      .map((artist) => String(artist?.slug || "").trim())
      .filter((slug) => slug && verifiedBySlug.has(slug))
      .map((slug) => ({ slug, lastmod: newestDate(verifiedBySlug.get(slug), newestEventBySlug.get(slug)) }));
  } catch (error) {
    return [];
  }
}

// Individual event pages in the active indexing pilot, and nothing else: the
// same eventIndexingPilotFor answer the router's robots meta reads, so a URL is
// listed exactly while its page renders index,follow. Never the eligible
// population, and empty when the flag is off or the request is not on the
// canonical host. lastmod is the event record's own last_verified_at, else the
// artist's verification date (the fallback every location page uses), never
// the date a shared renderer changed.
async function loadIndexedEventPages(env, origin) {
  try {
    const [events, artists] = await Promise.all([loadEvents(env), loadJsonAsset(env, "/data/artists.json")]);
    const pilot = await eventIndexingPilotFor(env, origin, null, { events, artists });
    return pilot.indexed.map((member) => ({
      path: member.path,
      lastmod: lastmodOf(member.event?.last_verified_at),
      artistSlug: String(member.event?.artist_slug || "").trim()
    }));
  } catch (error) {
    return [];
  }
}

// Sitemap segments, in /sitemap.xml order. Each is also served on its own at
// /sitemaps/<segment>.xml and listed by /sitemap-index.xml, so Search Console
// and Bing report coverage per page type (added 2026-09-24). "events" holds
// the event-indexing pilot only (2026-09-27).
export const SITEMAP_SEGMENTS = Object.freeze(["pages", "artists", "artist-cities", "cities", "venues", "blog", "events"]);

// `only` limits the work to the segments a request serves: /sitemaps/blog.xml
// reads no event data at all, and /sitemaps/artists.xml derives no city or
// venue. Segments not asked for come back empty.
async function buildSegments(env, only = SITEMAP_SEGMENTS, origin = "") {
  const need = new Set(only);
  const needArtists = need.has("pages") || need.has("artists") || need.has("artist-cities");
  const [indexableArtists, artistVerificationDates] = await Promise.all([
    needArtists ? loadIndexableArtists(env) : [],
    need.has("artist-cities") || need.has("cities") || need.has("venues") || need.has("events") ? loadArtistVerificationDates(env) : new Map()
  ]);
  // Index pages are as fresh as the newest thing they list, which is a real
  // date rather than an assertion about their own copy. Their own content
  // fingerprint still counts — whichever is newer wins.
  const newestArtistLastmod = newestDate(...indexableArtists.map((artist) => artist.lastmod));
  const newestGuideLastmod = newestDate(...Object.values(GUIDE_ROUTES).map((route) => route.lastmod));
  const DATA_DERIVED_INDEX_LASTMOD = {
    "/": newestArtistLastmod,
    "/artists": newestArtistLastmod,
    "/compare-concert-ticket-prices": newestArtistLastmod,
    "/guides": newestGuideLastmod
  };
  const staticEntries = STATIC_INDEXABLE_PATHS.map((path) => ({
    path,
    lastmod: newestDate(
      GUIDE_ROUTES[path]?.lastmod ?? TRUST_ROUTES[path]?.lastmod,
      DATA_DERIVED_INDEX_LASTMOD[path]
    )
  }));
  // The on-sale calendar joins the pages segment only while its own gate
  // passes, read from the same derivation the router uses. Its lastmod is the
  // newer of the latest on-sale that has already opened (the page moves with
  // the clock) and the newest artist verification, like the other
  // data-derived index pages.
  if (need.has("pages")) {
    const events = await loadEvents(env).catch(() => null);
    // The page itself leaves demoted artists' dates off the calendar (the
    // router's withoutDemotedEvents), so the gate reads the same list. On
    // 2026-10-17 a demoted artist was the second artist that kept this gate
    // open while the page rendered noindex, failing the nightly sync.
    const artistsMeta = Array.isArray(events) ? await loadJsonAsset(env, "/data/artists.json").catch(() => null) : null;
    const demoted = new Set((Array.isArray(artistsMeta) ? artistsMeta : []).filter((artist) => artist?.demoted).map((artist) => slugify(artist.slug)));
    const onsaleEvents = Array.isArray(events) ? events.filter((event) => !demoted.has(slugify(event?.artist_slug))) : null;
    const calendar = onsaleEvents ? deriveOnsaleCalendar(onsaleEvents) : null;
    if (calendar?.indexable) {
      staticEntries.push({
        path: "/on-sale",
        lastmod: newestDate(calendar.lastOpenedDate, newestArtistLastmod)
      });
    }
    // The yearly tours hub lists only indexable artist pages, so it is as
    // fresh as the newest of them.
    const catalog = Array.isArray(events) ? await loadJsonAsset(env, "/data/catalog.json").catch(() => null) : null;
    const hub = catalog ? deriveToursHub(events, catalog, undefined, undefined, indexableArtists.map((artist) => artist.slug)) : null;
    if (hub?.indexable) {
      staticEntries.push({ path: TOURS_HUB_PATH, lastmod: newestArtistLastmod });
    }
    if (catalog && deriveRumouredTours(catalog).indexable) {
      staticEntries.push({ path: RUMOURED_TOURS_PATH, lastmod: newestArtistLastmod });
    }
    if (WORTH_WAITING_INDEXABLE) {
      staticEntries.push({ path: WORTH_WAITING_PATH, lastmod: newestArtistLastmod });
    }
    // Concert tickets this week (14-day test from 2026-12-22): listed only while
    // an indexable artist has a US show in the next 7 days, the same picks the
    // router derives. It cannot see D1 prices here, so on a day when no date has
    // two priced sellers the page serves noindex but is still listed; accepted
    // for the test. The page changes daily, so lastmod is today (UTC).
    if (TICKETS_THIS_WEEK_INDEXABLE && Array.isArray(events)
      && deriveThisWeekPicks(events, indexableArtists.map((artist) => artist.slug)).length) {
      staticEntries.push({ path: TICKETS_THIS_WEEK_PATH, lastmod: new Date().toISOString().slice(0, 10) });
    }
  }
  const artistEntries = indexableArtists.map(({ slug, lastmod }) => ({
    path: `/artists/${slug}`,
    lastmod
  }));
  // Artist price guides live under /artists/, so they join the artists
  // segment, gated on the same derivation the router uses. They inherit every
  // artist-level noindex because only indexable artist pages are passed in.
  if (need.has("artists") && indexableArtists.length) {
    const events = await loadEvents(env).catch(() => null);
    const guides = Array.isArray(events)
      ? deriveIndexablePriceGuides(events, indexableArtists.map((artist) => artist.slug))
      : [];
    const artistLastmod = new Map(indexableArtists.map((artist) => [artist.slug, artist.lastmod]));
    for (const guide of guides) {
      artistEntries.push({
        path: guide.path,
        lastmod: newestDate(lastmodOf(guide.lastmod), artistLastmod.get(guide.artistSlug))
      });
    }
    // Presale pages, the same way: only while a presale is near
    // (functions/_presales.js), and only under an indexable artist page.
    const presalePages = Array.isArray(events)
      ? deriveIndexablePresalePages(events, indexableArtists.map((artist) => artist.slug))
      : [];
    for (const page of presalePages) {
      artistEntries.push({ path: page.path, lastmod: artistLastmod.get(page.slug) });
    }
  }
  // Artist-city landing pages, gated on the same derivation the router uses so
  // only combinations with qualifying upcoming inventory ever enter the sitemap.
  const artistCityEntries = (need.has("artist-cities") ? await loadIndexableArtistCities(env, indexableArtists.map((artist) => artist.slug)) : []).map(
    ({ path, lastmod }) => ({
      path,
      lastmod: newestDate(lastmod, artistFallbackLastmod(artistVerificationDates, [path.split("/")[2]]))
    })
  );
  const [indexableCities, indexableVenues] = await Promise.all([
    need.has("cities") ? loadIndexableCities(env) : [],
    need.has("venues") ? loadIndexableVenues(env) : []
  ]);
  const cityLastmod = newestDate(
    ...indexableCities.map((city) => newestDate(city.lastmod, artistFallbackLastmod(artistVerificationDates, city.artistSlugs)))
  );
  const cityEntries = indexableCities.length
    ? [{ path: "/cities", lastmod: cityLastmod }].concat(
        indexableCities.map((city) => ({
          path: `/cities/${city.slug}`,
          lastmod: newestDate(city.lastmod, artistFallbackLastmod(artistVerificationDates, city.artistSlugs))
        }))
      )
    : [];
  const venueLastmod = newestDate(
    ...indexableVenues.map((venue) => newestDate(venue.lastmod, artistFallbackLastmod(artistVerificationDates, venue.artistSlugs)))
  );
  const venueEntries = indexableVenues.length
    ? [{ path: "/venues", lastmod: venueLastmod }].concat(
        indexableVenues.map((venue) => ({
          path: `/venues/${venue.slug}`,
          lastmod: newestDate(venue.lastmod, artistFallbackLastmod(artistVerificationDates, venue.artistSlugs))
        }))
      )
    : [];
  // A blog lastmod is the post's own authored date, so it needs no fallback:
  // lastmodOf returns null for anything malformed and the entry simply omits
  // <lastmod>, per the shared rule above.
  const blogEntries = (need.has("blog") ? await loadIndexableBlogEntries(env) : []).map((entry) => ({
    path: entry.path,
    lastmod: lastmodOf(entry.lastmod)
  }));
  const eventEntries = (need.has("events") ? await loadIndexedEventPages(env, origin) : []).map((entry) => ({
    path: entry.path,
    lastmod: newestDate(entry.lastmod) || artistFallbackLastmod(artistVerificationDates, [entry.artistSlug])
  }));
  return {
    pages: need.has("pages") ? staticEntries : [],
    artists: need.has("artists") ? artistEntries : [],
    "artist-cities": artistCityEntries,
    cities: cityEntries,
    venues: venueEntries,
    blog: blogEntries,
    events: [...new Map(eventEntries.map((entry) => [entry.path, entry])).values()]
  };
}

// The index and its children are usually fetched back to back, so a full
// build is kept for the rest of the minute per assets binding (stable within a
// Pages isolate, like the router's JSON asset cache). A child request reuses
// it when present and otherwise builds only its own segment. The events
// segment depends on the request host (the pilot never activates off the
// canonical host) and on the flag, so both are part of the memo key.
const FULL_BUILD_MEMO = new WeakMap();
export async function buildSitemapSegments(env, only = SITEMAP_SEGMENTS, origin = "") {
  const binding = env?.ASSETS;
  const minute = Math.floor(Date.now() / 60000);
  const stamp = `${minute}|${isIndexableOrigin(origin)}|${String(env?.EVENT_PAGES_INDEXING ?? "")}`;
  const hit = binding && typeof binding === "object" ? FULL_BUILD_MEMO.get(binding) : null;
  if (hit && hit.stamp === stamp) return hit.build;
  const full = SITEMAP_SEGMENTS.every((segment) => only.includes(segment));
  const build = buildSegments(env, only, origin);
  if (full && binding && typeof binding === "object") {
    FULL_BUILD_MEMO.set(binding, { stamp, build });
    build.catch(() => FULL_BUILD_MEMO.delete(binding));
  }
  return build;
}

/** The request's own origin, before canonicalisation (for the host rule). */
export function rawRequestOrigin(request) {
  const requestUrl = new URL(request.url);
  return `${requestUrl.protocol}//${requestUrl.host}`;
}

export function requestOrigin(request) {
  const requestUrl = new URL(request.url);
  return canonicalOrigin(`${requestUrl.protocol}//${requestUrl.host}`);
}

export function xmlResponse(xml) {
  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=UTF-8",
      "Cache-Control": "public, max-age=3600"
    }
  });
}

export function renderUrlset(entries, origin) {
  const urlsXml = entries
    .map((entry) => {
      // <lastmod> is optional in the protocol. Emit it only when a real date
      // backs it, rather than falling back to a shared constant that would be
      // wrong for every route that inherited it.
      return [
        "  <url>",
        `    <loc>${escapeXml(`${origin}${entry.path}`)}</loc>`,
        entry.lastmod ? `    <lastmod>${escapeXml(entry.lastmod)}</lastmod>` : null,
        "  </url>"
      ]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlsXml}
</urlset>`;
}

/** Newest lastmod in a segment, for its <sitemap> entry in the index. */
export function segmentLastmod(entries) {
  return newestDate(...entries.map((entry) => entry.lastmod));
}

// /sitemap.xml keeps serving every indexable URL in one urlset: IndexNow, the
// site audits and any engine that already has it submitted read it as before.
export const onRequestGet = withEdgeCache(async function sitemapHandler({ request, env }) {
  const segments = await buildSitemapSegments(env, SITEMAP_SEGMENTS, rawRequestOrigin(request));
  const entries = SITEMAP_SEGMENTS.flatMap((segment) => segments[segment]);
  return xmlResponse(renderUrlset(entries, requestOrigin(request)));
});

/** Handler for one /sitemaps/<segment>.xml file. */
export function segmentHandler(segment) {
  return withEdgeCache(async function onRequestGet({ request, env }) {
    const segments = await buildSitemapSegments(env, [segment], rawRequestOrigin(request));
    return xmlResponse(renderUrlset(segments[segment] || [], requestOrigin(request)));
  });
}

/** Handler for /sitemap-index.xml: one <sitemap> per non-empty segment. */
export const sitemapIndexHandler = withEdgeCache(async function sitemapIndex({ request, env }) {
  const origin = requestOrigin(request);
  const segments = await buildSitemapSegments(env, SITEMAP_SEGMENTS, rawRequestOrigin(request));
  const items = SITEMAP_SEGMENTS.filter((segment) => segments[segment].length)
    .map((segment) => {
      const lastmod = segmentLastmod(segments[segment]);
      return [
        "  <sitemap>",
        `    <loc>${escapeXml(`${origin}/sitemaps/${segment}.xml`)}</loc>`,
        lastmod ? `    <lastmod>${escapeXml(lastmod)}</lastmod>` : null,
        "  </sitemap>"
      ]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n");
  return xmlResponse(`<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${items}
</sitemapindex>`);
});
