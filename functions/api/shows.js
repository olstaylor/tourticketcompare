import { reuseRead } from "../_read-reuse.js";
import { fetchAllEvents } from "../_events-assets.js";
import { ticomboEnabled } from "../_ticombo-config.js";
import { organizerNames, eventEndDate } from "../_event-metadata.js";
import { implausiblyLowAmongSites } from "../_price-outliers.js";
import { isUpcomingShow, showStartMs } from "../_upcoming.js";
import { eventPreviousStartDate } from "../_event-reschedule.js";
import { VERIFIED_TICKET_LINKS } from "./out.js";
import { eventLifecycleHeld, TICKETMASTER_LIFECYCLE_CODES, TICKETMASTER_STATUS_FIELD } from "../_route-indexability.js";
import {
  impactMarketplacePriceDisplayEnabled,
  impactMarketplaceRuntimeConfig
} from "../_impact-marketplace-config.js";

const ARTISTS_JSON_PATH = "/data/artists.json";
const IN_FLIGHT_PROVIDER_REQUESTS = new Map();
const IN_FLIGHT_ARTIST_DISCOVERY_REQUESTS = new Map();
const DEFAULT_LIST_LIMIT = 200;
const MAX_LIST_LIMIT = 500;
const DEFAULT_TICKETMASTER_DISCOVERY_BASE = "https://app.ticketmaster.com/discovery/v2";
const DEFAULT_TICKETMASTER_ARTIST_EVENTS_LIMIT = 100;
const IMPACT_MARKETPLACE_PROVIDERS = [
  {
    slug: "ticketnetwork", name: "TicketNetwork", envPrefix: "IMPACT_TICKETNETWORK",
    urlField: "ticketnetwork_url", allowedHosts: ["ticketnetwork.com"],
    priceSource: "ticketnetwork_impact_marketplace_api", displayFlagKey: "TICKETNETWORK_PRICE_DISPLAY_ENABLED",
    publicFlagKey: "TICKETNETWORK_PUBLIC_ENABLED"
  },
  {
    slug: "ticket-liquidator", name: "Ticket Liquidator", envPrefix: "IMPACT_TICKETLIQUIDATOR",
    urlField: "ticketliquidator_url", allowedHosts: ["ticketliquidator.com"],
    priceSource: "ticketliquidator_impact_marketplace_api", displayFlagKey: "TICKETLIQUIDATOR_PRICE_DISPLAY_ENABLED",
    publicFlagKey: "TICKETLIQUIDATOR_PUBLIC_ENABLED"
  },
  {
    slug: "stubhub-international", name: "StubHub International", envPrefix: "IMPACT_STUBHUB_INTERNATIONAL",
    urlField: "stubhub_international_url",
    allowedHosts: ["stubhub.co.uk", "stubhub.ie", "stubhub.de", "stubhub.fr", "stubhub.es", "stubhub.it", "stubhub.pt", "stubhub.pl", "stubhub.se", "stubhub.dk", "stubhub.fi", "stubhub.gr", "stubhub.nl", "stubhub.lu", "stubhub.cz", "stubhub.be", "stubhub.co.at"],
    priceSource: "stubhub_international_impact_marketplace_api", displayFlagKey: "STUBHUB_INTERNATIONAL_PRICE_DISPLAY_ENABLED",
    publicFlagKey: "STUBHUB_INTERNATIONAL_PUBLIC_ENABLED"
  }
];
const IMPACT_MARKETPLACE_BY_SLUG = Object.fromEntries(IMPACT_MARKETPLACE_PROVIDERS.map((provider) => [provider.slug, provider]));
const PLACEHOLDER_URL_MARKERS = [
  "example.com",
  "your-affiliate-link",
  "your-link-here",
  "replace-me",
  "placeholder",
  "tbd"
];
const PLACEHOLDER_HOST_REGEX = /(^|\.)example\.com$|(^|\.)example$|(^|\.)localhost$|^127\.0\.0\.1$/i;
// Derived from the verified link registry in out.js — do not hand-edit.
// Keyed provider → { artistSlug → redirectUrl }. Promoting an artist
// (VERIFIED_TICKET_LINKS entry) makes them appear here.
const ARTIST_LINKS_BY_PROVIDER = {};
for (const link of Object.values(VERIFIED_TICKET_LINKS)) {
  if (link?.verified !== true || !link?.redirectUrl || !link?.provider || !link?.artistSlug) continue;
  if (!ARTIST_LINKS_BY_PROVIDER[link.provider]) ARTIST_LINKS_BY_PROVIDER[link.provider] = {};
  ARTIST_LINKS_BY_PROVIDER[link.provider][link.artistSlug] = link.redirectUrl;
}

export { ARTIST_LINKS_BY_PROVIDER };

function isValidDateISO(value) {
  if (typeof value !== "string") return false;
  const ms = Date.parse(value);
  return Number.isFinite(ms);
}

export async function loadEventsFromAssets(env) {
  return (await fetchAllEvents(env?.ASSETS)) || [];
}

async function loadArtistsFromAssets(env) {
  const assets = env?.ASSETS;
  if (!assets || typeof assets.fetch !== "function") return [];

  try {
    const req = new Request(`https://assets.local${ARTISTS_JSON_PATH}`, { method: "GET" });
    const res = await assets.fetch(req);
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch (err) {
    return [];
  }
}

export function mapEventsToShows(events) {
  if (!Array.isArray(events)) return [];

  const now = Date.now();
  return events
    .filter((event) => event && typeof event === "object")
    .filter((event) => typeof event.id === "string" && event.id.trim().length)
    .map((event) => {
      const dateTimeISO = event.dateTimeISO || event.datetime_iso;
      const city = typeof event.city === "string" ? event.city : "";
      const country = typeof event.country === "string" ? event.country : "";
      return {
        id: event.id,
        event_name: event.event_name || event.name || "",
        artist: event.artist_name || event.artist || "",
        artist_slug: event.artist_slug,
        artist_name: event.artist_name,
        dateTimeISO,
        organizer_names: organizerNames(event.organizer_names, [event.artist_name, event.venue]),
        end_datetime_iso: eventEndDate(event),
        previous_start_date: eventPreviousStartDate(event),
        previous_start_timezone: event.previous_start_timezone || "",
        city,
        country,
        city_display: city && country ? `${city}, ${country}` : (city || country || ""),
        venue: event.venue || "",
        image_url: event.image_url || event.image || "",
        timezone: event.timezone,
        tour_name: event.tour_name,
        status: event.status,
        // Hydrated cards must keep the not-yet-on-sale suppression and label.
        public_onsale_at: event.public_onsale_at || "",
        // Lifecycle hold (cancelled/postponed): every gate below and in
        // public/app.js withholds the date's ticket links while it is set.
        [TICKETMASTER_STATUS_FIELD]: event[TICKETMASTER_STATUS_FIELD] || "",
        seatgeek_event_id: event.seatgeek_event_id,
        vividseats_event_id: event.vividseats_event_id,
        ticketmaster_event_id: event.ticketmaster_event_id,
        // Merge identity for the opt-in live-discovery path — see showIdentity.
        ticketmaster_discovery_event_id: event.ticketmaster_discovery_event_id,
        seatgeek_url: event.seatgeek_url,
        vividseats_url: event.vividseats_url,
        ticketnetwork_url: event.ticketnetwork_url,
        ticketliquidator_url: event.ticketliquidator_url,
        stubhub_international_url: event.stubhub_international_url,
        ticombo_url: event.ticombo_url,
        ticketmaster_url: event.ticketmaster_url,
        // Publishability state consumed by eventLinkPublishable /
        // providerEventPublishable in public/app.js — without it, hydrated
        // show cards could not distinguish machine-approved links from
        // needs-recheck links. The slim provider_links carries the legacy
        // fallback flag (ticketmaster.verified) plus the per-provider
        // provenance flags that let a SeatGeek / Vivid Seats CTA stand alone
        // on a needs_recheck event.
        verification_status: event.verification_status,
        // Keep the complete provider payload available to the client. Older
        // versions reduced this to verified booleans, which silently dropped
        // event-level URLs returned by provider sync jobs.
        provider_links: normalizeProviderLinks(event.provider_links),
        links: normalizeProviderUrls(event),
        impact_program_id: event.impact_program_id,
        impact_deep_link: event.impact_deep_link,
        ticketmaster_impact_program_id: event.ticketmaster_impact_program_id,
        seatgeek_impact_program_id: event.seatgeek_impact_program_id,
        vividseats_impact_program_id: event.vividseats_impact_program_id,
        ticketmaster_deep_link: event.ticketmaster_deep_link,
        seatgeek_deep_link: event.seatgeek_deep_link,
        vividseats_deep_link: event.vividseats_deep_link
      };
    })
    .filter((show) => isValidDateISO(show.dateTimeISO))
    .filter((show) => isUpcomingShow(show, now))
    .sort((a, b) => showStartMs(a) - showStartMs(b));
}

function resolveArtistName(artistSlug, artists, allShows) {
  const normalizedSlug = slugify(artistSlug);
  if (!normalizedSlug) return "";

  if (Array.isArray(artists)) {
    for (const artist of artists) {
      if (!artist || typeof artist !== "object") continue;
      const slug = slugify(artist.slug || artist.artist_slug || "");
      if (slug !== normalizedSlug) continue;
      const name = String(artist.name || artist.artist_name || "").trim();
      if (name) return name;
    }
  }

  if (Array.isArray(allShows)) {
    const match = allShows.find((show) => slugify(show.artist_slug) === normalizedSlug && show.artist_name);
    if (match && typeof match.artist_name === "string" && match.artist_name.trim()) {
      return match.artist_name.trim();
    }
  }

  return titleCaseFromSlug(normalizedSlug);
}

// Only a hold travels from live Discovery. `rescheduled` lifts nothing but it
// does tell the reader "this is the date Ticketmaster now lists", and live
// Discovery skips the date and identity checks the nightly field-sync makes
// before recording it (a localDate-only response gets a guessed 19:00Z start).
// So a live `rescheduled` is dropped here, and only the validated field-sync
// records it.
function lifecycleFieldFromDiscovery(code) {
  const normalized = String(code || "").trim().toLowerCase();
  if (!TICKETMASTER_LIFECYCLE_CODES.includes(normalized)) return {};
  const field = { [TICKETMASTER_STATUS_FIELD]: normalized };
  return eventLifecycleHeld(field) ? field : {};
}

function mapTicketmasterStatus(code) {
  const normalized = String(code || "").toLowerCase();
  if (!normalized) return "announced";
  if (normalized === "onsale") return "on-sale";
  if (normalized === "offsale") return "past";
  return "announced";
}

function extractTicketmasterDateTime(event) {
  const dateTime = event?.dates?.start?.dateTime;
  if (typeof dateTime === "string" && Number.isFinite(Date.parse(dateTime))) {
    return dateTime;
  }
  const localDate = event?.dates?.start?.localDate;
  if (typeof localDate !== "string" || !localDate.trim()) return null;
  const localTime = typeof event?.dates?.start?.localTime === "string" && event.dates.start.localTime.trim()
    ? event.dates.start.localTime.trim()
    : "19:00:00";
  const fallbackIso = `${localDate}T${localTime}Z`;
  return Number.isFinite(Date.parse(fallbackIso)) ? fallbackIso : null;
}

export function mapTicketmasterEventToShow(event, artistSlug, artistName) {
  if (!event || typeof event !== "object") return null;
  const tmEventId = String(event.id || "").trim();
  if (!tmEventId) return null;

  const dateTimeISO = extractTicketmasterDateTime(event);
  if (!dateTimeISO || !Number.isFinite(Date.parse(dateTimeISO))) return null;

  const venue = event?._embedded?.venues?.[0] || {};
  const city = typeof venue?.city?.name === "string" && venue.city.name.trim()
    ? venue.city.name.trim()
    : "";
  const country = typeof venue?.country?.name === "string" && venue.country.name.trim()
    ? venue.country.name.trim()
    : "";
  const venueName = typeof venue?.name === "string" && venue.name.trim()
    ? venue.name.trim()
    : "";
  const eventUrl = isUsableAffiliateUrl(event.url) ? event.url.trim() : null;
  const images = Array.isArray(event.images) ? event.images : [];
  const bestImage = images.find((image) => image && typeof image.url === "string" && image.url.trim()) || null;

  return {
    id: `tm-${tmEventId}`,
    event_name: String(event.name || "").trim() || artistName,
    artist: artistName,
    artist_slug: artistSlug,
    artist_name: artistName,
    dateTimeISO,
    city,
    country,
    city_display: city && country ? `${city}, ${country}` : (city || country || ""),
    venue: venueName,
    image_url: bestImage ? bestImage.url.trim() : null,
    timezone: typeof event?.dates?.timezone === "string" ? event.dates.timezone : null,
    tour_name: "",
    status: mapTicketmasterStatus(event?.dates?.status?.code),
    // The same lifecycle field the field-sync stores on persisted rows, so a
    // cancelled or postponed show found by live Discovery is held by every
    // gate too. Set only for a hold code: merged over a persisted row, an
    // absent key never clears that row's recorded hold.
    ...lifecycleFieldFromDiscovery(event?.dates?.status?.code),
    seatgeek_event_id: null,
    vividseats_event_id: null,
    // Discovery returns its OWN id here, not the storefront id. Persisted rows
    // key on the storefront id, so carry the Discovery id explicitly and let
    // showIdentity match on it.
    ticketmaster_event_id: tmEventId,
    ticketmaster_discovery_event_id: tmEventId,
    seatgeek_url: null,
    vividseats_url: null,
    ticketmaster_url: eventUrl,
    verification_status: eventUrl ? "machine_high_confidence" : "needs_recheck",
    provider_links: {
      ticketmaster: {
        event_id: tmEventId,
        url: eventUrl,
        verified: Boolean(eventUrl),
        availability_status: mapTicketmasterStatus(event?.dates?.status?.code)
      }
    },
    links: eventUrl ? { ticketmaster: eventUrl } : {}
  };
}

const PROVIDER_URL_FIELDS = {
  ticketmaster: "ticketmaster_url",
  seatgeek: "seatgeek_url",
  "vivid-seats": "vividseats_url",
  ticketnetwork: "ticketnetwork_url",
  "ticket-liquidator": "ticketliquidator_url",
  "stubhub-international": "stubhub_international_url",
  ticombo: "ticombo_url"
};

function normalizeProviderLinks(rawLinks) {
  const result = {};
  if (!rawLinks || typeof rawLinks !== "object") return result;
  for (const [rawProvider, rawMeta] of Object.entries(rawLinks)) {
    const provider = providerKey(rawProvider);
    if (!provider) continue;
    const meta = rawMeta && typeof rawMeta === "object" ? { ...rawMeta } : {};
    const url = typeof meta.url === "string" && meta.url.trim() ? meta.url.trim() : null;
    result[provider] = {
      ...meta,
      ...(url ? { url } : {}),
      verified: meta.verified === true
    };
  }
  return result;
}

function normalizeProviderUrls(event) {
  const links = {};
  for (const [provider, field] of Object.entries(PROVIDER_URL_FIELDS)) {
    const direct = typeof event?.[field] === "string" ? event[field].trim() : "";
    const nested = typeof event?.provider_links?.[provider]?.url === "string"
      ? event.provider_links[provider].url.trim()
      : "";
    const url = direct || nested;
    if (url) links[provider] = url;
  }
  // Provider sync data has historically used `stubhub`; expose it under the
  // public provider slug without discarding the original metadata.
  const legacyStubhub = typeof event?.provider_links?.stubhub?.url === "string"
    ? event.provider_links.stubhub.url.trim()
    : "";
  if (!links["stubhub-international"] && legacyStubhub) links["stubhub-international"] = legacyStubhub;
  return links;
}

// Stable key for de-duplicating a persisted show against the same show
// returned by the live Discovery lookup (opt-in, default off).
//
// These two sources name events in different ID namespaces: a persisted row
// carries the public STOREFRONT id (1D006473D78CFDB8, or the trailing number of
// an international /event/<slug>/<id> URL), while mapTicketmasterEventToShow
// carries Discovery's own id (Z698xZ2qZ16eZdbSGK). Keying on
// ticketmaster_event_id alone therefore failed to merge 506 of the 560
// persisted rows that carry both ids, returning the same concert twice.
// Prefer the Discovery id, which both models now populate, and keep the
// storefront id as the fallback for rows that predate it.
function showIdentity(show) {
  const discoveryId = String(show?.ticketmaster_discovery_event_id || "").trim().toLowerCase();
  if (discoveryId) return `ticketmaster-discovery:${discoveryId}`;
  const tmId = String(show?.ticketmaster_event_id || "").trim().toLowerCase();
  if (tmId) return `ticketmaster:${tmId}`;
  const date = String(show?.dateTimeISO || "").trim().toLowerCase();
  const venue = normalizeQueryValue(show?.venue);
  const city = normalizeQueryValue(show?.city);
  return `${slugify(show?.artist_slug)}:${date}:${venue}:${city}`;
}

export function mergeShows(localShows, discoveredShows) {
  const merged = new Map();
  for (const show of [...localShows, ...discoveredShows]) {
    const key = showIdentity(show);
    const previous = merged.get(key);
    if (!previous) {
      merged.set(key, show);
      continue;
    }
    const providerLinks = { ...(previous.provider_links || {}), ...(show.provider_links || {}) };
    const links = { ...(previous.links || {}), ...(show.links || {}) };
    for (const [provider, meta] of Object.entries(show.provider_links || {})) {
      providerLinks[provider] = { ...(previous.provider_links?.[provider] || {}), ...meta };
    }
    merged.set(key, {
      ...previous,
      ...show,
      provider_links: providerLinks,
      links,
      // Local event records carry the stronger editorial verification state;
      // discovery must not downgrade it while adding a new provider URL.
      verification_status: previous.verification_status || show.verification_status,
      image_url: previous.image_url || show.image_url,
      venue: previous.venue || show.venue,
      city: previous.city || show.city,
      country: previous.country || show.country,
      // A hold stored by the field-sync (which clears or replaces it only from
      // a blocker-free record) is never lifted by live Discovery: a live
      // `rescheduled` or on-sale response must not restore the links.
      ...(eventLifecycleHeld(previous) ? { [TICKETMASTER_STATUS_FIELD]: previous[TICKETMASTER_STATUS_FIELD] } : {})
    });
  }
  return [...merged.values()].sort((a, b) => showStartMs(a) - showStartMs(b));
}

function buildTicketmasterArtistEventsCacheKey(artistSlug, artistName, countryCode, limit) {
  return `https://cache.local/tm-discovery/events?artistSlug=${encodeURIComponent(
    artistSlug
  )}&artist=${encodeURIComponent(artistName)}&country=${encodeURIComponent(
    countryCode || ""
  )}&limit=${encodeURIComponent(String(limit))}`;
}

function buildTicketmasterArtistEventsStaleCacheKey(artistSlug, artistName, countryCode, limit) {
  return `https://cache.local/tm-discovery/stale-events?artistSlug=${encodeURIComponent(
    artistSlug
  )}&artist=${encodeURIComponent(artistName)}&country=${encodeURIComponent(
    countryCode || ""
  )}&limit=${encodeURIComponent(String(limit))}`;
}

async function readTicketmasterArtistEventsCache(cache, cacheKey, cacheState, error = null) {
  try {
    const cached = await cache?.match?.(cacheKey);
    if (!cached) return null;
    const data = await cached.json();
    if (!Array.isArray(data?.shows)) return null;
    return {
      shows: data.shows,
      cacheState,
      fetchedAt: data?.fetchedAt || null,
      error
    };
  } catch (err) {
    return null;
  }
}

async function fetchTicketmasterArtistEvents(options) {
  const {
    env,
    cache,
    artistSlug,
    artistName,
    countryCode,
    limit,
    ttlSeconds,
    staleTtlSeconds
  } = options || {};

  // Ticketmaster credentials are supplied as a Cloudflare Pages secret at runtime.
  const apiKey = String(env?.TICKETMASTER_API_KEY || "").trim();
  if (!apiKey) {
    return { shows: [], cacheState: "disabled", error: "missing_ticketmaster_api_key" };
  }

  const normalizedSlug = slugify(artistSlug);
  const normalizedName = String(artistName || "").trim();
  if (!normalizedSlug || !normalizedName) {
    return { shows: [], cacheState: "disabled", error: "missing_artist_filter" };
  }

  const cacheKey = buildTicketmasterArtistEventsCacheKey(normalizedSlug, normalizedName, countryCode, limit);
  const staleCacheKey = buildTicketmasterArtistEventsStaleCacheKey(normalizedSlug, normalizedName, countryCode, limit);
  // A fresh cache avoids repeat API calls. A separate longer-lived key retains
  // the last verified response for graceful degradation during 429s/outages.
  const cachedResult = await readTicketmasterArtistEventsCache(cache, cacheKey, "cached");
  if (cachedResult) return cachedResult;

  const inflightKey = `tm-events:${normalizedSlug}:${countryCode || "all"}:${limit}`;
  const existingInFlight = IN_FLIGHT_ARTIST_DISCOVERY_REQUESTS.get(inflightKey);
  if (existingInFlight) {
    return existingInFlight;
  }

  const requestTask = (async () => {
    const withStaleFallback = async (cacheState, error) => {
      const staleResult = await readTicketmasterArtistEventsCache(cache, staleCacheKey, "stale", error);
      return staleResult || { shows: [], cacheState, error };
    };

    const baseUrl = String(env?.TICKETMASTER_DISCOVERY_BASE_URL || DEFAULT_TICKETMASTER_DISCOVERY_BASE).replace(/\/+$/, "");
    const params = new URLSearchParams();
    params.set("apikey", apiKey);
    params.set("keyword", normalizedName);
    params.set("classificationName", "music");
    params.set("sort", "date,asc");
    params.set("includeTBA", "no");
    params.set("includeTBD", "no");
    params.set("size", String(Math.max(1, Math.min(200, limit || DEFAULT_TICKETMASTER_ARTIST_EVENTS_LIMIT))));

    const trimmedCountry = String(countryCode || "").trim().toUpperCase();
    if (/^[A-Z]{2}$/.test(trimmedCountry)) {
      params.set("countryCode", trimmedCountry);
    }

    const endpoint = `${baseUrl}/events.json?${params.toString()}`;

    try {
      const res = await fetch(endpoint, {
        headers: { Accept: "application/json" }
      });
      if (!res.ok) {
        if (res.status === 429) {
          return withStaleFallback("rate_limited", "ticketmaster_discovery_rate_limited");
        }
        throw new Error(`ticketmaster_discovery_http_${res.status}`);
      }

      const payload = await res.json();
      const events = Array.isArray(payload?._embedded?.events) ? payload._embedded.events : [];
      const shows = events
        .map((event) => mapTicketmasterEventToShow(event, normalizedSlug, normalizedName))
        .filter(Boolean)
        .filter((show) => Number.isFinite(Date.parse(show.dateTimeISO)))
        .filter((show) => isUpcomingShow(show))
        .sort((a, b) => showStartMs(a) - showStartMs(b));

      const responsePayload = {
        artistSlug: normalizedSlug,
        artistName: normalizedName,
        fetchedAt: new Date().toISOString(),
        shows
      };
      const response = new Response(JSON.stringify(responsePayload), {
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": `public, max-age=${Math.max(60, ttlSeconds || 1800)}`
        }
      });
      try {
        await cache?.put?.(cacheKey, response.clone());
        const staleResponse = new Response(JSON.stringify(responsePayload), {
          headers: {
            "Content-Type": "application/json",
            "Cache-Control": `public, max-age=${Math.max(3600, staleTtlSeconds || 36 * 60 * 60)}`
          }
        });
        await cache?.put?.(staleCacheKey, staleResponse);
      } catch (err) {
        // Caching is an optimization; return the freshly fetched discovery data.
      }

      return {
        shows,
        cacheState: "live",
        fetchedAt: responsePayload.fetchedAt,
        error: null
      };
    } catch (err) {
      return withStaleFallback(
        "error",
        err && err.message ? err.message : "ticketmaster_discovery_error"
      );
    }
  })();

  IN_FLIGHT_ARTIST_DISCOVERY_REQUESTS.set(inflightKey, requestTask);
  try {
    return await requestTask;
  } finally {
    IN_FLIGHT_ARTIST_DISCOVERY_REQUESTS.delete(inflightKey);
  }
}

function normalizeQueryValue(value) {
  return String(value || "").trim().toLowerCase();
}

function filterShows(shows, params) {
  const artistSlug = normalizeQueryValue(params.get("artistSlug"));
  const city = normalizeQueryValue(params.get("city"));
  const country = normalizeQueryValue(params.get("country"));
  const venue = normalizeQueryValue(params.get("venue"));
  const from = params.get("from");
  const to = params.get("to");
  const showId = params.get("showId");

  const fromTs = from ? Date.parse(from) : Number.NaN;
  const toTs = to ? Date.parse(to) : Number.NaN;

  return shows.filter((show) => {
    if (showId && show.id !== showId) return false;
    if (artistSlug && normalizeQueryValue(show.artist_slug) !== artistSlug) return false;
    if (city && !normalizeQueryValue(show.city).includes(city)) return false;
    if (country && !normalizeQueryValue(show.country).includes(country)) return false;
    if (venue && !normalizeQueryValue(show.venue).includes(venue)) return false;

    const dt = Date.parse(show.dateTimeISO);
    if (Number.isFinite(fromTs) && dt < fromTs) return false;
    if (Number.isFinite(toTs) && dt > toTs) return false;
    return true;
  });
}

function getEnvBoolean(value, fallback) {
  if (value == null) return fallback;
  return String(value).toLowerCase() === "true";
}

function getEnvNumber(value, fallback) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function parsePositiveInt(value, fallback) {
  const parsed = Number.parseInt(String(value || ""), 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

function slugify(value) {
  return String(value || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function titleCaseFromSlug(slug) {
  return String(slug || "")
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function isLikelyPlaceholderUrl(rawUrl) {
  const source = String(rawUrl || "").toLowerCase();
  if (!source) return true;
  if (PLACEHOLDER_URL_MARKERS.some((token) => source.includes(token))) return true;
  try {
    const parsed = new URL(source);
    return PLACEHOLDER_HOST_REGEX.test(parsed.hostname);
  } catch (err) {
    return true;
  }
}

function isUsableAffiliateUrl(rawUrl) {
  if (typeof rawUrl !== "string") return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return false;
    return !isLikelyPlaceholderUrl(trimmed);
  } catch (err) {
    return false;
  }
}

function providerKey(provider) {
  const compact = String(provider || "").toLowerCase().replace(/[^a-z0-9]+/g, "");
  if (compact === "vividseats") return "vivid-seats";
  if (compact === "ticketliquidator") return "ticket-liquidator";
  if (compact === "stubhubinternational") return "stubhub-international";
  return compact;
}

function hasImpactMarketplaceProviderConfig(env = {}, provider) {
  const config = typeof provider === "string" ? IMPACT_MARKETPLACE_BY_SLUG[providerKey(provider)] : provider;
  return Boolean(config && impactMarketplaceRuntimeConfig(env, config.slug)?.configured);
}

// Same shape /api/out accepts: https ticombo.com/<locale>/discover/event/<slug>.
function validTicomboEventUrl(value) {
  if (typeof value !== "string") return null;
  try {
    const parsed = new URL(value.trim());
    const host = parsed.hostname.toLowerCase();
    if (parsed.protocol !== "https:" || (host !== "ticombo.com" && host !== "www.ticombo.com")) return null;
    if (parsed.search || parsed.hash) return null;
    return /^\/[a-z]{2}(?:-[a-z]{2})?\/discover\/event\/[a-z0-9][a-z0-9-]*$/i.test(parsed.pathname) ? parsed.toString() : null;
  } catch { return null; }
}

function validImpactMarketplaceEventUrl(value, provider) {
  const config = typeof provider === "string" ? IMPACT_MARKETPLACE_BY_SLUG[providerKey(provider)] : provider;
  if (!config || typeof value !== "string" || isLikelyPlaceholderUrl(value)) return null;
  try {
    const parsed = new URL(value.trim());
    if (parsed.protocol !== "https:") return null;
    const host = parsed.hostname.toLowerCase();
    if (!config.allowedHosts.some((allowed) => host === allowed || host.endsWith(`.${allowed}`))) return null;
    const path = decodeURIComponent(parsed.pathname || "/").replace(/\/+$/, "");
    if (!path || path === "/" || /^\/(search|home|about|help|support|faq|contact|terms|privacy)(?:\/|$)/i.test(path)) return null;
    return parsed.toString();
  } catch { return null; }
}

// Public SeatGeek CTA availability is tied to Impact affiliate-link creation,
// not to SeatGeek API discovery credentials. SeatGeek API credentials are only
// for debug/future proposal tooling and should not gate approved event URLs.
function hasSeatGeekProviderConfig(env = {}) {
  const hasBaseTrackingUrl = Boolean(String(env?.IMPACT_SEATGEEK_BASE_TRACKING_URL || "").trim());
  const hasImpactApiConfig = Boolean(
    String(env?.IMPACT_SEATGEEK_ACCOUNT_SID || env?.IMPACT_ACCOUNT_SID || "").trim() &&
    String(env?.IMPACT_SEATGEEK_AUTH_TOKEN || env?.IMPACT_AUTH_TOKEN || "").trim() &&
    String(env?.IMPACT_SEATGEEK_CAMPAIGN_ID || env?.IMPACT_SEATGEEK_PROGRAM_ID || "").trim()
  );
  return hasBaseTrackingUrl || hasImpactApiConfig;
}

function validSeatGeekEventUrl(value) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || isLikelyPlaceholderUrl(trimmed)) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return null;
    const host = parsed.hostname.toLowerCase();
    const path = decodeURIComponent(parsed.pathname || "/").replace(/\/+$/, "");
    if (host !== "seatgeek.com" && host !== "www.seatgeek.com") return null;
    if (!path || path === "/") return null;
    if (/^\/(search|venues?|performers?|artists?|concert-tickets|tickets)(?:\/|$)/i.test(path)) return null;
    return /\/(concert|sports|theater|theatre)\/\d+$/i.test(path) ? parsed.toString() : null;
  } catch (err) {
    return null;
  }
}

function hasVividSeatsProviderConfig(env = {}) {
  const hasBaseTrackingUrl = Boolean(String(env?.IMPACT_VIVIDSEATS_BASE_TRACKING_URL || "").trim());
  const hasImpactApiConfig = Boolean(
    String(env?.IMPACT_VIVIDSEATS_ACCOUNT_SID || env?.IMPACT_ACCOUNT_SID || "").trim() &&
    String(env?.IMPACT_VIVIDSEATS_AUTH_TOKEN || env?.IMPACT_AUTH_TOKEN || "").trim() &&
    String(env?.IMPACT_VIVIDSEATS_CAMPAIGN_ID || env?.IMPACT_VIVIDSEATS_PROGRAM_ID || "").trim()
  );
  return hasBaseTrackingUrl || hasImpactApiConfig;
}

function validVividSeatsEventUrl(value) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || isLikelyPlaceholderUrl(trimmed)) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return null;
    const host = parsed.hostname.toLowerCase();
    const path = decodeURIComponent(parsed.pathname || "/").replace(/\/+$/, "");
    if (host !== "vividseats.com" && host !== "www.vividseats.com") return null;
    if (!path || path === "/") return null;
    if (/^\/(search|venues?|performers?|artists?|category|concerts?|sports?|theater|theatre)(?:\/|$)/i.test(path)) return null;
    return /\/production\/\d+$/i.test(path) ? parsed.toString() : null;
  } catch (err) {
    return null;
  }
}

function eventLinkPublishable(event) {
  if (eventLifecycleHeld(event)) return false;
  const destination = String(event?.ticketmaster_url || event?.source_url || "").trim();
  if (destination) return true;
  return event?.provider_links?.ticketmaster?.verified === true;
}

// Per-provider event publishability. Keep in sync with providerEventPublishable
// in functions/api/out.js, functions/[[path]].js and public/app.js.

function providerEventPublishable(event, provider) {
  if (eventLifecycleHeld(event)) return false;
  if (IMPACT_MARKETPLACE_BY_SLUG[provider] || provider === "ticombo") {
    return event?.provider_links?.[provider]?.verified === true;
  }
  if (provider !== "ticketmaster" && event?.provider_links?.[provider]?.verified === true) return true;
  return eventLinkPublishable(event);
}

// Price snapshots are stricter than general event-link publishability. A
// cached marketplace price belongs to one exact provider event, so it may be
// shown only while that provider link still carries explicit verified
// provenance. An event-level verification status must never revive a cached
// row after the provider match itself is revoked.
function providerPriceEventVerified(event, provider) {
  // A held (cancelled/postponed) date shows no price: a listed price implies
  // something can be bought.
  if (eventLifecycleHeld(event)) return false;
  return provider !== "ticketmaster" && event?.provider_links?.[provider]?.verified === true;
}

function withResolvableProviderCtas(shows, env = {}) {
  const seatGeekConfigured = hasSeatGeekProviderConfig(env);
  const vividSeatsConfigured = hasVividSeatsProviderConfig(env);
  return shows.map((show) => ({
    ...show,
    provider_ctas: {
      ...(show.provider_ctas && typeof show.provider_ctas === "object" ? show.provider_ctas : {}),
      seatgeek: Boolean(
        seatGeekConfigured &&
        providerEventPublishable(show, "seatgeek") &&
        validSeatGeekEventUrl(show.seatgeek_url)
      ),
      vividseats: Boolean(
        vividSeatsConfigured &&
        providerEventPublishable(show, "vivid-seats") &&
        validVividSeatsEventUrl(show.vividseats_url)
      ),
      ...Object.fromEntries(IMPACT_MARKETPLACE_PROVIDERS.map((provider) => [provider.slug, Boolean(
        hasImpactMarketplaceProviderConfig(env, provider) &&
        providerEventPublishable(show, provider.slug) &&
        validImpactMarketplaceEventUrl(show?.[provider.urlField], provider)
      )])),
      ticombo: Boolean(
        ticomboEnabled(env) &&
        providerEventPublishable(show, "ticombo") &&
        validTicomboEventUrl(show?.ticombo_url)
      )
    }
  }));
}

function getProviderDeepLink(show, provider, fallbackUrl) {
  const key = providerKey(provider);
  const candidate = String(show?.[`${key}_deep_link`] || show?.impact_deep_link || fallbackUrl || "").trim();
  return isUsableAffiliateUrl(candidate) ? candidate : null;
}

function getAffiliateUrl(show, provider) {
  if (!show) return null;
  const key = providerKey(provider);
  const fromLinks = show.links && typeof show.links === "object" ? show.links[key] : null;
  const fromFields = show[IMPACT_MARKETPLACE_BY_SLUG[key]?.urlField || `${key}_url`];
  const value = typeof fromLinks === "string" && fromLinks.trim().length
    ? fromLinks
    : fromFields;
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed.length) return null;
  return isUsableAffiliateUrl(trimmed) ? trimmed : null;
}

const SEATGEEK_APPROVED_PRICE_SOURCE = "seatgeek_partner_api";
const VIVIDSEATS_APPROVED_PRICE_SOURCE = "vividseats_impact_marketplace_api";
// Fail-closed sanity floor on a displayed listed price. The gate previously
// accepted any finite low_price >= 0, so a provider catalog artefact — a
// booking-fee row, a parking or merch SKU, a placeholder — published as if it
// were a ticket price. It surfaced live as a $3.80 StubHub International badge
// on JAY-Z at Tottenham Hotspur Stadium, sat next to a $211.82 Vivid Seats
// badge on the same card, and held at exactly 3.80 for 32 consecutive
// snapshots over 8 days while Vivid Seats moved 200.49 -> 211.82.
//
// This suppresses; it never substitutes a value. No listed price for a seat at
// a major-tour concert is plausibly under this floor, so a row below it is
// evidence the lane matched something that is not a ticket. Deliberately
// conservative: of the 29 StubHub International badges live when this was
// added, it withholds exactly one (3.80) and leaves a median of 100.75 and a
// maximum of 558.00 untouched.
//
// Applied to the numeric low_price without conversion. Every approved numeric
// lane reports USD today; a lane reporting a minor unit or a much weaker
// currency would need a per-currency floor before it could be trusted here.
export const MIN_PLAUSIBLE_LISTED_PRICE = 10;
// Approved provider price-snapshot sources keyed by public provider name.
// decorateProviderResult only marks a lane "ok" when the cached row's source
// matches the provider's approved source here.
const APPROVED_PRICE_SOURCES = {
  "SeatGeek": SEATGEEK_APPROVED_PRICE_SOURCE,
  "Vivid Seats": VIVIDSEATS_APPROVED_PRICE_SOURCE,
  ...Object.fromEntries(IMPACT_MARKETPLACE_PROVIDERS.map((provider) => [provider.name, provider.priceSource]))
};
// How far back fetchProviderPriceTrend looks for the previous observation when
// computing an internal (non-displayed) price trend from provider_pricing_history.
const PRICE_TREND_LOOKBACK_DAYS = 30;

function getPricingDb(env) {
  const candidate = env?.DEMAND_DB || env?.DB;
  return candidate && typeof candidate.prepare === "function" ? candidate : null;
}

function unavailableProviderPrice(provider, show, error = null) {
  return {
    provider,
    price: null,
    currency: "USD",
    url: buildProviderUrl(show, provider),
    fetchedAt: new Date().toISOString(),
    status: "unavailable",
    ...(error ? { error } : {})
  };
}

function buildUnknownPriceTrend() {
  return {
    direction: "unknown",
    delta: null,
    comparedToFetchedAt: null
  };
}

function buildPriceTrend(latestRow, previousRow) {
  const latestPrice = Number(latestRow?.low_price);
  const previousPrice = Number(previousRow?.low_price);
  const previousObservedAt = String(previousRow?.observed_at || "").trim();
  if (!Number.isFinite(latestPrice) || !Number.isFinite(previousPrice) || !previousObservedAt) {
    return buildUnknownPriceTrend();
  }

  const delta = Number((latestPrice - previousPrice).toFixed(2));
  const direction = Math.abs(delta) < 0.01 ? "flat" : delta > 0 ? "up" : "down";
  return {
    direction,
    delta,
    comparedToFetchedAt: previousObservedAt
  };
}

async function fetchProviderPriceTrend(db, showId, provider, source) {
  try {
    const since = new Date(Date.now() - PRICE_TREND_LOOKBACK_DAYS * 24 * 60 * 60 * 1000).toISOString();
    const result = await db
      .prepare(
        `SELECT low_price, observed_at
         FROM provider_pricing_history
         WHERE event_id = ?1
           AND provider = ?2
           AND source = ?3
           AND observed_at >= ?4
         ORDER BY observed_at DESC
         LIMIT 2`
      )
      .bind(showId, provider, source, since)
      .all();

    const rows = Array.isArray(result?.results) ? result.results : [];
    if (rows.length < 2) return null;
    return buildPriceTrend(rows[0], rows[1]);
  } catch (err) {
    return null;
  }
}

// Shared row → price-result validation for the approved cached marketplace
// lanes. Returns null unless the D1 row carries the approved source, a finite
// low price at or above MIN_PLAUSIBLE_LISTED_PRICE, a currency, a valid
// verified_at timestamp, and an unexpired expires_at — the same freshness gate
// in single-show and bulk mode.
function approvedCachedPriceFromRow(provider, approvedSource, show, row) {
  const normalizedProvider = providerKey(provider);
  if (!providerPriceEventVerified(show, normalizedProvider)) return null;
  if (!row || typeof row !== "object" || row.source !== approvedSource) return null;

  const lowPrice = Number(row.low_price);
  if (!Number.isFinite(lowPrice) || lowPrice < MIN_PLAUSIBLE_LISTED_PRICE) return null;

  const currency = String(row.currency || "").trim();
  if (!currency) return null;

  const verifiedAt = String(row.verified_at || "").trim();
  if (!Number.isFinite(Date.parse(verifiedAt))) return null;

  const expiresAt = String(row.expires_at || "").trim();
  const expiresAtMs = Date.parse(expiresAt);
  if (!Number.isFinite(expiresAtMs) || expiresAtMs <= Date.now()) return null;

  const inventoryCount = Number(row.inventory_count);
  return {
    provider,
    price: lowPrice,
    currency,
    url: buildProviderUrl(show, provider),
    fetchedAt: verifiedAt,
    status: "ok",
    source: approvedSource,
    expiresAt,
    inventoryCount: Number.isFinite(inventoryCount) && inventoryCount >= 0 ? inventoryCount : null
  };
}

// "Last seen" fallback (owner-approved 2026-11-03). When the scheduled writers
// miss runs, a lane's snapshot passes its expires_at and the price used to
// vanish from the card. A row that fails ONLY the expiry gate, and whose
// verified_at is no more than LAST_SEEN_MAX_DAYS old, may instead be shown as
// a dated "last seen" figure. It is never a fresh price: it stays out of the
// lane's price/status (so it can never reach a button amount, a cheapest or
// side-by-side comparison, JSON-LD offers, price moves or data stories, all of
// which read status "ok" lanes only) and travels on a separate lastSeen field
// that only the card's no-price note reads. Older rows stay hidden.
// Keep LAST_SEEN_MAX_DAYS in sync with functions/_price-wording.js.
export const LAST_SEEN_MAX_DAYS = 7;

export function lastSeenPriceFromRow(provider, approvedSource, show, row, now = Date.now()) {
  if (!providerPriceEventVerified(show, providerKey(provider))) return null;
  if (!row || typeof row !== "object" || row.source !== approvedSource) return null;
  const lowPrice = Number(row.low_price);
  if (!Number.isFinite(lowPrice) || lowPrice < MIN_PLAUSIBLE_LISTED_PRICE) return null;
  const currency = String(row.currency || "").trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) return null;
  const verifiedAt = String(row.verified_at || "").trim();
  const verifiedAtMs = Date.parse(verifiedAt);
  if (!Number.isFinite(verifiedAtMs) || verifiedAtMs > now + 300000) return null;
  if (now - verifiedAtMs > LAST_SEEN_MAX_DAYS * 86400000) return null;
  const expiresAtMs = Date.parse(String(row.expires_at || "").trim());
  // Only an expired row falls back; an unexpired one is a fresh price (or was
  // rejected for another reason, which the fallback must not bypass).
  if (!Number.isFinite(expiresAtMs) || expiresAtMs > now) return null;
  return { price: lowPrice, currency, observedAt: verifiedAt };
}

async function fetchSeatGeekCachedPrice(show, env) {
  const provider = "SeatGeek";
  const providerDbKey = "seatgeek";
  const approvedSource = SEATGEEK_APPROVED_PRICE_SOURCE;

  if (!getEnvBoolean(env?.SEATGEEK_PRICE_DISPLAY_ENABLED, false)) {
    return unavailableProviderPrice(provider, show);
  }

  if (!validSeatGeekEventUrl(show?.seatgeek_url)) {
    return unavailableProviderPrice(provider, show);
  }

  if (!providerPriceEventVerified(show, "seatgeek")) {
    return unavailableProviderPrice(provider, show);
  }

  const showId = String(show?.id || "").trim();
  if (!showId) return unavailableProviderPrice(provider, show);

  const db = getPricingDb(env);
  if (!db) return unavailableProviderPrice(provider, show);

  try {
    const row = await db
      .prepare(
        `SELECT low_price, avg_price, high_price, currency, inventory_count, verified_at, expires_at, source
         FROM provider_pricing_cache
         WHERE event_id = ?1
           AND provider = ?2
           AND source = ?3
         LIMIT 1`
      )
      .bind(showId, providerDbKey, approvedSource)
      .first();

    const result = approvedCachedPriceFromRow(provider, approvedSource, show, row);
    if (!result) return unavailableProviderPrice(provider, show);

    const trend = await fetchProviderPriceTrend(db, showId, providerDbKey, approvedSource);
    return trend ? { ...result, trend } : result;
  } catch (err) {
    return unavailableProviderPrice(provider, show);
  }
}

async function fetchVividSeatsCachedPrice(show, env) {
  const provider = "Vivid Seats";
  const providerDbKey = "vivid-seats";
  const approvedSource = VIVIDSEATS_APPROVED_PRICE_SOURCE;

  if (!getEnvBoolean(env?.VIVIDSEATS_PRICE_DISPLAY_ENABLED, false)) {
    return unavailableProviderPrice(provider, show);
  }

  if (!validVividSeatsEventUrl(show?.vividseats_url)) {
    return unavailableProviderPrice(provider, show);
  }

  if (!providerPriceEventVerified(show, "vivid-seats")) {
    return unavailableProviderPrice(provider, show);
  }

  const showId = String(show?.id || "").trim();
  if (!showId) return unavailableProviderPrice(provider, show);

  const db = getPricingDb(env);
  if (!db) return unavailableProviderPrice(provider, show);

  try {
    const row = await db
      .prepare(
        `SELECT low_price, avg_price, high_price, currency, inventory_count, verified_at, expires_at, source
         FROM provider_pricing_cache
         WHERE event_id = ?1
           AND provider = ?2
           AND source = ?3
         LIMIT 1`
      )
      .bind(showId, providerDbKey, approvedSource)
      .first();

    const result = approvedCachedPriceFromRow(provider, approvedSource, show, row);
    if (!result) return unavailableProviderPrice(provider, show);

    const trend = await fetchProviderPriceTrend(db, showId, providerDbKey, approvedSource);
    return trend ? { ...result, trend } : result;
  } catch (err) {
    return unavailableProviderPrice(provider, show);
  }
}

// Approved cached marketplace lanes served in bulk. These read ONLY the D1
// provider_pricing_cache written by the scheduled snapshot workflows — no
// external provider request is ever made from this path, which is why bulk
// (list-mode) pricing is permitted here while generic bulk price fan-out
// remains rejected (see docs/PROVIDER_DATA_POLICY.md).
export const APPROVED_MARKETPLACE_PRICE_LANES = [
  {
    provider: "SeatGeek",
    dbKey: "seatgeek",
    approvedSource: SEATGEEK_APPROVED_PRICE_SOURCE,
    displayFlagKey: "SEATGEEK_PRICE_DISPLAY_ENABLED",
    hasDisplayableUrl: (show) => Boolean(
      providerPriceEventVerified(show, "seatgeek") && validSeatGeekEventUrl(show?.seatgeek_url)
    )
  },
  {
    provider: "Vivid Seats",
    dbKey: "vivid-seats",
    approvedSource: VIVIDSEATS_APPROVED_PRICE_SOURCE,
    displayFlagKey: "VIVIDSEATS_PRICE_DISPLAY_ENABLED",
    hasDisplayableUrl: (show) => Boolean(
      providerPriceEventVerified(show, "vivid-seats") && validVividSeatsEventUrl(show?.vividseats_url)
    )
  },
  ...IMPACT_MARKETPLACE_PROVIDERS.map((config) => ({
    provider: config.name,
    dbKey: config.slug,
    runtimeProvider: config.slug,
    approvedSource: config.priceSource,
    displayFlagKey: config.displayFlagKey,
    publicFlagKey: config.publicFlagKey,
    hasDisplayableUrl: (show) => Boolean(
      providerPriceEventVerified(show, config.slug) && validImpactMarketplaceEventUrl(show?.[config.urlField], config)
    )
  }))
];
// D1 bound-parameter budget per statement; chunking keeps a full artist board
// to a handful of queries instead of two point reads per show.
const PRICING_CACHE_BULK_CHUNK_SIZE = 50;

// The ids split into fixed-size chunks, in order. Each chunk's statement is
// independent of the others, so callers issue them together rather than one
// round trip after another: every D1 read from an HTML route sits directly on
// the page's time to first byte.
function pricingCacheChunks(showIds) {
  const chunks = [];
  for (let i = 0; i < showIds.length; i += PRICING_CACHE_BULK_CHUNK_SIZE) {
    chunks.push(showIds.slice(i, i + PRICING_CACHE_BULK_CHUNK_SIZE));
  }
  return chunks;
}

async function fetchApprovedMarketplaceCachedRows(db, showIds) {
  const rowsByKey = new Map();
  const results = await Promise.all(pricingCacheChunks(showIds).map((chunk) => {
    const placeholders = chunk.map((_, index) => `?${index + 1}`).join(", ");
    return db
      .prepare(
        `SELECT event_id, provider, low_price, avg_price, high_price, currency, inventory_count, verified_at, expires_at, source
         FROM provider_pricing_cache
         WHERE provider IN ('seatgeek', 'vivid-seats', 'ticketnetwork', 'ticket-liquidator', 'stubhub-international')
           AND event_id IN (${placeholders})`
      )
      .bind(...chunk)
      .all();
  }));
  for (const result of results) {
    for (const row of Array.isArray(result?.results) ? result.results : []) {
      if (!row || typeof row !== "object") continue;
      rowsByKey.set(`${String(row.event_id)}:${String(row.provider)}`, row);
    }
  }
  return rowsByKey;
}

// D1 can refuse a read for a moment while it is busy or restarting. The read
// changes nothing, so it is tried once more before the page goes without prices.
// Both failures are logged: until 2026-12-26 they were swallowed, which hid why
// /concert-tickets-this-week was answering 503.
const PRICE_READ_RETRY_DELAY_MS = 300;

async function fetchApprovedMarketplaceCachedRowsWithRetry(db, showIds) {
  try {
    return await fetchApprovedMarketplaceCachedRows(db, showIds);
  } catch (err) {
    console.warn("price cache read failed, retrying once", String(err?.message || err));
  }
  await new Promise((resolve) => setTimeout(resolve, PRICE_READ_RETRY_DELAY_MS));
  try {
    return await fetchApprovedMarketplaceCachedRows(db, showIds);
  } catch (err) {
    console.error("price cache read failed twice", String(err?.message || err));
    throw err;
  }
}

// When each approved price lane last looked for a listed price on an event and
// found none (outcome 'no_price'), from the rows the snapshot writers record
// for every event they query (scripts/lib/price-checks.mjs). A 'priced' check
// is not returned: if its snapshot is not on the card, a display gate withheld
// it, and "no listed price at our last check" would be untrue. It is what lets a card
// with no price say when it was last checked instead of only that nothing is
// there. Optional by construction: before the first writer run creates the
// table, or on any read error, this returns an empty map and cards fall back to
// the undated note.
async function fetchProviderPriceChecks(db, showIds) {
  if (!db || !showIds.length) return new Map();
  try {
    return await reuseRead(db, `checks:${showIds.join(",")}`, () => readProviderPriceChecks(db, showIds));
  } catch (err) {
    return new Map();
  }
}

async function readProviderPriceChecks(db, showIds) {
  const checks = new Map();
  const results = await Promise.all(pricingCacheChunks(showIds).map((chunk) => {
    const placeholders = chunk.map((_, index) => `?${index + 1}`).join(", ");
    return db
      .prepare(`SELECT event_id, provider, checked_at FROM provider_price_checks WHERE outcome = 'no_price' AND event_id IN (${placeholders})`)
      .bind(...chunk)
      .all();
  }));
  for (const result of results) {
    for (const row of Array.isArray(result?.results) ? result.results : []) {
      const eventId = String(row?.event_id || "");
      const checkedAt = String(row?.checked_at || "");
      if (!eventId || !Number.isFinite(Date.parse(checkedAt))) continue;
      if (!checks.has(eventId)) checks.set(eventId, {});
      checks.get(eventId)[String(row.provider)] = checkedAt;
    }
  }
  return checks;
}

// Attach the two approved cached marketplace price lanes to every show in the
// list. Per-lane gates are identical to the single-show fetchers: display
// flag, valid verified provider event URL, approved source, and unexpired
// timestamped cache row. Trend lookups are intentionally skipped in bulk mode
// (trend is internal-only and never rendered).
// The approved numeric lanes whose prices may be displayed under this env:
// the same per-lane display (and public) flags the bulk attach applies.
export function displayableMarketplacePriceLanes(env) {
  return APPROVED_MARKETPLACE_PRICE_LANES.filter((lane) => (lane.runtimeProvider
    ? impactMarketplacePriceDisplayEnabled(env, lane.runtimeProvider)
    : getEnvBoolean(env?.[lane.displayFlagKey], false) &&
      (!lane.publicFlagKey || getEnvBoolean(env?.[lane.publicFlagKey], false))));
}

export async function attachApprovedMarketplacePrices(shows, env) {
  const laneStates = APPROVED_MARKETPLACE_PRICE_LANES.map((lane) => ({
    lane,
    enabled: lane.runtimeProvider
      ? impactMarketplacePriceDisplayEnabled(env, lane.runtimeProvider)
      : getEnvBoolean(env?.[lane.displayFlagKey], false) &&
        (!lane.publicFlagKey || getEnvBoolean(env?.[lane.publicFlagKey], false))
  }));
  const db = getPricingDb(env);
  let rowsByKey = new Map();
  let checksByEvent = new Map();
  if (db && laneStates.some((state) => state.enabled)) {
    const showIds = [...new Set(shows.map((show) => String(show?.id || "").trim()).filter(Boolean))];
    if (showIds.length) {
      // Both reads go out together. fetchProviderPriceChecks never rejects (it
      // degrades to an empty map), so only the cache read can fail the board.
      const checksPromise = fetchProviderPriceChecks(db, showIds);
      try {
        rowsByKey = await reuseRead(db, `prices:${showIds.join(",")}`, () => fetchApprovedMarketplaceCachedRowsWithRetry(db, showIds));
      } catch (err) {
        // A failed read establishes nothing about any card. Returning the
        // shows with no lanes keeps them in the "never queried" state, so no
        // page claims a snapshot is unavailable when the cache simply could
        // not be read (pricesWereChecked in [[path]].js and app.js).
        return shows.map((show) => ({ ...show, prices: [], priceQueryFailed: true }));
      }
      checksByEvent = await checksPromise;
    }
  }

  return shows.map((show) => {
    const showId = String(show?.id || "").trim();
    const prices = laneStates.map(({ lane, enabled }) => {
      let result = null;
      let lastSeen = null;
      if (enabled && db && showId && lane.hasDisplayableUrl(show)) {
        const row = rowsByKey.get(`${showId}:${lane.dbKey}`);
        result = approvedCachedPriceFromRow(lane.provider, lane.approvedSource, show, row);
        if (!result) {
          lastSeen = lastSeenPriceFromRow(lane.provider, lane.approvedSource, show, row);
          // A later check that found no listed price outranks an older figure:
          // the seller has told us the price is gone, not just that we missed a run.
          const noPriceAt = Date.parse(String(checksByEvent.get(showId)?.[lane.dbKey] || ""));
          if (lastSeen && Number.isFinite(noPriceAt) && noPriceAt >= Date.parse(lastSeen.observedAt)) lastSeen = null;
        }
      }
      const decorated = decorateProviderResult(result || unavailableProviderPrice(lane.provider, show), show, lane.provider, env);
      return lastSeen && decorated.status !== "ok" ? { ...decorated, lastSeen } : decorated;
    });
    const strictLane = northAmericanShow(show);
    const isStrict = (entry) => strictLane && entry.provider === STRICT_GUARD_PROVIDER;
    const hide = implausiblyLowAmongSites(prices.map((entry) => ({ price: entry.status === "ok" ? entry.price : null, currency: entry.currency, strict: isStrict(entry) })));
    prices.forEach((entry, index) => {
      if (hide[index]) prices[index] = decorateProviderResult(unavailableProviderPrice(entry.provider, show), show, entry.provider, env);
    });
    // Expiry must not revive a figure the cross-site guard rejects: a
    // last-seen amount is checked against every other figure for this show
    // (fresh or last seen) the same way, and dropped if implausibly low.
    const hideSeen = implausiblyLowAmongSites(prices.map((entry) => (
      entry.status === "ok" ? { price: entry.price, currency: entry.currency, strict: isStrict(entry) }
        : entry.lastSeen ? { price: entry.lastSeen.price, currency: entry.lastSeen.currency, strict: isStrict(entry) }
          : { price: null, currency: entry.currency }
    )));
    prices.forEach((entry, index) => {
      if (hideSeen[index] && entry.lastSeen) {
        const { lastSeen, ...rest } = entry;
        prices[index] = rest;
      }
    });
    const priceChecks = checksByEvent.get(showId);
    return priceChecks ? { ...show, prices, priceChecks } : { ...show, prices };
  });
}

// Provider and region the narrower cross-site price guard applies to; see
// STRICT_LOW_RATIO in _price-outliers.js for the evidence behind both.
const STRICT_GUARD_PROVIDER = "StubHub International";
const NORTH_AMERICA_COUNTRIES = new Set(["united states", "united states of america", "usa", "us", "canada"]);
function northAmericanShow(show) {
  return NORTH_AMERICA_COUNTRIES.has(String(show?.country || "").trim().toLowerCase());
}

function buildProviderUrl(show, provider) {
  const affiliate = getAffiliateUrl(show, provider);
  if (affiliate) return affiliate;
  return null;
}

function buildAffiliateActionUrl(show, provider, deepLink) {
  const params = new URLSearchParams({
    showId: String(show?.id || ""),
    provider: String(provider || "")
  });
  if (deepLink && String(providerKey(provider)) !== "ticketmaster") {
    params.set("deepLink", deepLink);
  }
  return `/api/out?${params.toString()}`;
}

function decorateProviderResult(result, show, provider, env) {
  const key = providerKey(provider);
  const directUrl = getProviderDeepLink(show, provider, result?.url);
  const hasVerifiedTicketmasterEventUrl = key === "ticketmaster" && Boolean(getAffiliateUrl(show, provider));
  const marketplaceConfig = IMPACT_MARKETPLACE_BY_SLUG[key];
  const hasVerifiedMarketplaceEventUrl = Boolean(
    marketplaceConfig &&
    hasImpactMarketplaceProviderConfig(env, marketplaceConfig) &&
    providerEventPublishable(show, key) &&
    validImpactMarketplaceEventUrl(show?.[marketplaceConfig.urlField], marketplaceConfig)
  );
  const canUseSafeEventRedirect = !eventLifecycleHeld(show) && (hasVerifiedTicketmasterEventUrl || hasVerifiedMarketplaceEventUrl);
  const actionUrl = canUseSafeEventRedirect ? buildAffiliateActionUrl(show, provider, directUrl) : null;
  const baseStatus = result?.status || "unavailable";
  const isApprovedProviderPriceSnapshot =
    baseStatus === "ok" &&
    result?.source === APPROVED_PRICE_SOURCES[provider];
  const status = isApprovedProviderPriceSnapshot ? "ok" : canUseSafeEventRedirect ? "affiliate_ready" : "unavailable";
  const note = isApprovedProviderPriceSnapshot
    ? `${provider} price snapshot is sourced from the approved ${provider} partner API and requires freshness checks before display.`
    : canUseSafeEventRedirect
      ? key === "ticketmaster"
        ? "Ticketmaster event link is verified and routed through a safe event-specific redirect."
        : "Affiliate redirect is ready for this provider."
      : directUrl
        ? "A real provider destination exists, but this provider still needs a confirmed safe affiliate route before it can be enabled."
        : "No verified provider destination is available for this lane.";

  return {
    provider,
    price: baseStatus === "ok" && Number.isFinite(Number(result?.price)) ? Number(result.price) : null,
    currency: result?.currency || "USD",
    fetchedAt: result?.fetchedAt || new Date().toISOString(),
    status,
    providerStatus: baseStatus,
    cacheState: result?.cacheState || "live",
    rateLimited: Boolean(result?.rateLimited),
    error: result?.error || null,
    source: result?.source || null,
    expiresAt: result?.expiresAt || null,
    inventoryCount: Number.isFinite(Number(result?.inventoryCount)) ? Number(result.inventoryCount) : null,
    ...(result?.trend ? { trend: result.trend } : {}),
    url: actionUrl,
    actionUrl,
    note
  };
}

function createMockAdapter(provider, options = {}) {
  const allowMockPrices = Boolean(options.allowMockPrices);
  return {
    provider,
    async fetchLowestPrice(show) {
      if (!allowMockPrices) {
        return {
          provider,
          price: null,
          currency: "USD",
          url: buildProviderUrl(show, provider),
          fetchedAt: new Date().toISOString(),
          status: "unavailable"
        };
      }

      const dayKey = new Date().toISOString().slice(0, 10);
      const seed = `${show.id}:${provider}:${dayKey}`;
      const hash = hashString(seed);
      const latency = 80 + (hash % 170);
      await new Promise((resolve) => setTimeout(resolve, latency));

      const roll = hash % 100;
      if (roll < 6) {
        const err = new Error("Timeout");
        err.code = "ETIMEDOUT";
        throw err;
      }

      if (roll < 18) {
        return {
          provider,
          price: null,
          currency: "USD",
          url: buildProviderUrl(show, provider),
          fetchedAt: new Date().toISOString(),
          status: "unavailable"
        };
      }

      const providerOffset = provider === "SeatGeek"
        ? -12
        : provider === "Vivid Seats"
          ? -3
          : 8;
      const base = 130 + (hash % 190) + providerOffset;
      const price = Math.max(35, base);

      return {
        provider,
        price,
        currency: "USD",
        url: buildProviderUrl(show, provider),
        fetchedAt: new Date().toISOString(),
        status: "ok"
      };
    }
  };
}

function createLiveAdapter(provider, env) {
  return {
    provider,
    async fetchLowestPrice(show) {
      if (provider === "SeatGeek") {
        return fetchSeatGeekCachedPrice(show, env);
      }

      if (provider === "Vivid Seats") {
        return fetchVividSeatsCachedPrice(show, env);
      }

      const marketplaceConfig = IMPACT_MARKETPLACE_BY_SLUG[providerKey(provider)];
      if (marketplaceConfig) {
        if (!impactMarketplacePriceDisplayEnabled(env, marketplaceConfig.slug)) {
          return unavailableProviderPrice(provider, show);
        }
        const db = getPricingDb(env);
        const showId = String(show?.id || "").trim();
        if (!db || !showId || !providerPriceEventVerified(show, marketplaceConfig.slug) ||
            !validImpactMarketplaceEventUrl(show?.[marketplaceConfig.urlField], marketplaceConfig)) {
          return unavailableProviderPrice(provider, show);
        }
        try {
          const row = await db.prepare(
            `SELECT low_price, avg_price, high_price, currency, inventory_count, verified_at, expires_at, source
             FROM provider_pricing_cache
             WHERE event_id = ?1 AND provider = ?2 AND source = ?3 LIMIT 1`
          ).bind(showId, marketplaceConfig.slug, marketplaceConfig.priceSource).first();
          return approvedCachedPriceFromRow(provider, marketplaceConfig.priceSource, show, row) || unavailableProviderPrice(provider, show);
        } catch (error) {
          return unavailableProviderPrice(provider, show);
        }
      }

      if (provider !== "Ticketmaster") {
        return unavailableProviderPrice(provider, show);
      }

      const apiKey = String(env?.TICKETMASTER_API_KEY || "").trim();
      if (!apiKey) {
        return {
          provider,
          price: null,
          currency: "USD",
          url: buildProviderUrl(show, provider),
          fetchedAt: new Date().toISOString(),
          status: "unavailable"
        };
      }

      const rawEventId = String(show?.ticketmaster_event_id || show?.id || "").trim();
      const eventId = rawEventId.startsWith("tm-") ? rawEventId.slice(3) : rawEventId;
      if (!eventId) {
        return {
          provider,
          price: null,
          currency: "USD",
          url: buildProviderUrl(show, provider),
          fetchedAt: new Date().toISOString(),
          status: "unavailable"
        };
      }

      const baseUrl = String(env?.TICKETMASTER_DISCOVERY_BASE_URL || DEFAULT_TICKETMASTER_DISCOVERY_BASE).replace(/\/+$/, "");
      // Off unless explicitly enabled, matching how /api/health reports it.
      const discoveryPriceChecksEnabled = getEnvBoolean(env?.TICKETMASTER_DISCOVERY_PRICE_CHECKS_ENABLED, false);
      if (!discoveryPriceChecksEnabled) {
        return {
          provider,
          price: null,
          currency: "USD",
          url: buildProviderUrl(show, provider),
          fetchedAt: new Date().toISOString(),
          status: "unavailable"
        };
      }
      const endpoint = `${baseUrl}/events/${encodeURIComponent(eventId)}.json?apikey=${encodeURIComponent(apiKey)}`;
      const res = await fetch(endpoint, {
        headers: { Accept: "application/json" }
      });
      if (!res.ok) {
        throw new Error(`ticketmaster_event_http_${res.status}`);
      }

      const payload = await res.json();
      const ranges = Array.isArray(payload?.priceRanges) ? payload.priceRanges : [];
      let minPrice = null;
      let currency = "USD";
      for (const range of ranges) {
        if (!range || typeof range !== "object") continue;
        if (typeof range.currency === "string" && range.currency.trim()) {
          currency = range.currency.trim();
        }
        const candidate = Number(range.min);
        if (!Number.isFinite(candidate)) continue;
        if (minPrice == null || candidate < minPrice) {
          minPrice = candidate;
        }
      }

      const ticketmasterUrl = isUsableAffiliateUrl(payload?.url) ? payload.url : buildProviderUrl(show, provider);
      return {
        provider,
        price: minPrice,
        currency,
        url: ticketmasterUrl,
        fetchedAt: new Date().toISOString(),
        status: minPrice != null ? "ok" : "unavailable"
      };
    }
  };
}

function createProviders(mockMode, allowMockPrices, env) {
  return ["Ticketmaster", "SeatGeek", "Vivid Seats", ...IMPACT_MARKETPLACE_PROVIDERS.map((provider) => provider.name)].map((name) =>
    mockMode ? createMockAdapter(name, { allowMockPrices }) : createLiveAdapter(name, env)
  );
}

function hashString(value) {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function buildCacheKey(showId, provider) {
  return `https://cache.local/prices-v2-real-affiliate?showId=${encodeURIComponent(
    showId
  )}&provider=${encodeURIComponent(provider)}`;
}

function buildStaleCacheKey(showId, provider) {
  return `https://cache.local/prices-stale-v2-real-affiliate?showId=${encodeURIComponent(
    showId
  )}&provider=${encodeURIComponent(provider)}`;
}

function buildRateLimitKey(provider, dateKey) {
  return `https://cache.local/ratelimit?provider=${encodeURIComponent(
    provider
  )}&date=${encodeURIComponent(dateKey)}`;
}

function secondsUntilUtcMidnight(now = new Date()) {
  const nextDay = new Date(Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + 1
  ));
  return Math.max(60, Math.floor((nextDay - now) / 1000));
}

function getRateLimitDb(env) {
  const candidate = env?.RATE_LIMIT_DB || env?.DB;
  if (candidate && typeof candidate.prepare === "function") return candidate;
  return null;
}

async function ensureRateLimitSchema(db) {
  // Best-effort. In production, create this table once via a migration.
  // D1 will just no-op if it already exists.
  try {
    await db.prepare(
      `CREATE TABLE IF NOT EXISTS daily_provider_calls (
        provider TEXT NOT NULL,
        day TEXT NOT NULL,
        count INTEGER NOT NULL,
        updated_at TEXT NOT NULL,
        PRIMARY KEY (provider, day)
      )`
    ).run();
  } catch (err) {
    // Ignore schema errors; we can still fall back to cache-based limits.
  }
}

async function checkAndIncrementDailyCapD1(db, provider, day, dailyCap) {
  // Atomically increments only if count < dailyCap.
  // Returns { allowed: boolean, count: number } where count is the current count.
  const now = new Date().toISOString();

  // Attempt insert-or-increment with a cap condition.
  try {
    const stmt = db.prepare(
      `INSERT INTO daily_provider_calls (provider, day, count, updated_at)
       VALUES (?1, ?2, 1, ?3)
       ON CONFLICT(provider, day) DO UPDATE SET
         count = count + 1,
         updated_at = excluded.updated_at
       WHERE daily_provider_calls.count < ?4
       RETURNING count`
    ).bind(provider, day, now, dailyCap);

    const row = await stmt.first();
    if (row && typeof row.count === "number") {
      return { allowed: true, count: row.count };
    }
  } catch (err) {
    // If RETURNING isn't supported or schema missing, we'll try a safer fallback below.
  }

  // Fallback: read current count; do not increment (not strictly enforcing in a race).
  try {
    const row = await db.prepare(
      `SELECT count FROM daily_provider_calls WHERE provider = ?1 AND day = ?2`
    ).bind(provider, day).first();

    const count = row && typeof row.count === "number" ? row.count : 0;
    return { allowed: count < dailyCap, count };
  } catch (err) {
    return { allowed: true, count: 0 };
  }
}

async function getDailyCount(cache, provider) {
  const dateKey = new Date().toISOString().slice(0, 10);
  const key = buildRateLimitKey(provider, dateKey);
  const ttlSeconds = secondsUntilUtcMidnight();
  const cached = await cache.match(key);
  if (!cached) {
    return { count: 0, key, ttlSeconds };
  }
  try {
    const data = await cached.json();
    return { count: Number(data.count) || 0, key, ttlSeconds };
  } catch (err) {
    return { count: 0, key, ttlSeconds };
  }
}

async function setDailyCount(cache, key, count, ttlSeconds) {
  const response = new Response(JSON.stringify({
    count,
    updatedAt: new Date().toISOString()
  }), {
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": `public, max-age=${ttlSeconds}`
    }
  });
  await cache.put(key, response);
}

async function getProviderPrice(show, adapter, cache, ttlSeconds, rateLimitConfig) {
  const env = rateLimitConfig?.env || {};
  const bypassProviderCache = (adapter.provider === "SeatGeek" && getEnvBoolean(env?.SEATGEEK_PRICE_DISPLAY_ENABLED, false))
    || (adapter.provider === "Vivid Seats" && getEnvBoolean(env?.VIVIDSEATS_PRICE_DISPLAY_ENABLED, false));
  const cacheKey = buildCacheKey(show.id, adapter.provider);
  const cached = bypassProviderCache ? null : await cache.match(cacheKey);
  if (cached) {
    const data = await cached.json();
    const sanitizedUrl = isUsableAffiliateUrl(data && data.url)
      ? data.url
      : buildProviderUrl(show, adapter.provider);
    if (data && typeof data === "object" && !Array.isArray(data) && !data.url) {
      return decorateProviderResult({
        ...data,
        cacheState: data.cacheState || "cached",
        url: sanitizedUrl
      }, show, adapter.provider, env);
    }
    if (data && typeof data === "object" && !Array.isArray(data)) {
      return decorateProviderResult({
        ...data,
        cacheState: data.cacheState || "cached",
        url: sanitizedUrl
      }, show, adapter.provider, env);
    }
    return data;
  }

  const inflightKey = `${show.id}:${adapter.provider}`;
  const existingInFlight = IN_FLIGHT_PROVIDER_REQUESTS.get(inflightKey);
  if (existingInFlight) {
    return existingInFlight;
  }

  const task = (async () => {
    const isRateLimitedProvider = Boolean(rateLimitConfig) &&
      adapter.provider === rateLimitConfig.provider &&
      rateLimitConfig.dailyCap > 0;

    if (isRateLimitedProvider) {
      const dayKey = new Date().toISOString().slice(0, 10);
      const db = getRateLimitDb(rateLimitConfig.env);
      if (db) {
        await ensureRateLimitSchema(db);
        const { allowed, count } = await checkAndIncrementDailyCapD1(
          db,
          adapter.provider,
          dayKey,
          rateLimitConfig.dailyCap
        );
        if (!allowed) {
          const staleCached = await cache.match(buildStaleCacheKey(show.id, adapter.provider));
          if (staleCached) {
            const staleData = await staleCached.json();
            const staleUrl = isUsableAffiliateUrl(staleData && staleData.url)
              ? staleData.url
              : buildProviderUrl(show, adapter.provider);
            return decorateProviderResult({
              ...(staleData && typeof staleData === "object" ? staleData : {}),
              url: staleUrl,
              status: "stale",
              rateLimited: true,
              cacheState: "stale"
            }, show, adapter.provider, env);
          }

          return decorateProviderResult({
            provider: adapter.provider,
            price: null,
            currency: "USD",
            url: buildProviderUrl(show, adapter.provider),
            fetchedAt: new Date().toISOString(),
            status: "rate_limited",
            dailyCount: count,
            cacheState: "rate_limited"
          }, show, adapter.provider, env);
        }
      } else {
        // Fallback (not strictly durable): use caches.default as a best-effort limiter.
        const { count, key, ttlSeconds: dailyTtl } = await getDailyCount(cache, adapter.provider);
        if (count >= rateLimitConfig.dailyCap) {
          const staleCached = await cache.match(buildStaleCacheKey(show.id, adapter.provider));
          if (staleCached) {
            const staleData = await staleCached.json();
            const staleUrl = isUsableAffiliateUrl(staleData && staleData.url)
              ? staleData.url
              : buildProviderUrl(show, adapter.provider);
            return decorateProviderResult({
              ...(staleData && typeof staleData === "object" ? staleData : {}),
              url: staleUrl,
              status: "stale",
              rateLimited: true,
              cacheState: "stale"
            }, show, adapter.provider, env);
          }

          return decorateProviderResult({
            provider: adapter.provider,
            price: null,
            currency: "USD",
            url: buildProviderUrl(show, adapter.provider),
            fetchedAt: new Date().toISOString(),
            status: "rate_limited",
            dailyCount: count,
            cacheState: "rate_limited"
          }, show, adapter.provider, env);
        }

        await setDailyCount(cache, key, count + 1, dailyTtl);
      }
    }

    try {
      const data = await adapter.fetchLowestPrice(show);
      const normalizedUrl = isUsableAffiliateUrl(data && data.url)
        ? data.url
        : buildProviderUrl(show, adapter.provider);
      const normalized = {
        provider: adapter.provider,
        price: data.price ?? null,
        currency: data.currency || "USD",
        url: normalizedUrl,
        fetchedAt: data.fetchedAt || new Date().toISOString(),
        status: data.status || (data.price ? "ok" : "unavailable"),
        source: data.source || null,
        expiresAt: data.expiresAt || null,
        inventoryCount: Number.isFinite(Number(data.inventoryCount)) ? Number(data.inventoryCount) : null,
        ...(data.trend ? { trend: data.trend } : {}),
        cacheState: "live"
      };

      const response = new Response(JSON.stringify(normalized), {
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": `public, max-age=${ttlSeconds}`
        }
      });

      if (!bypassProviderCache) {
        await cache.put(cacheKey, response.clone());
      }

      if (isRateLimitedProvider && rateLimitConfig.staleTtlSeconds > 0) {
        const staleResponse = new Response(JSON.stringify(normalized), {
          headers: {
            "Content-Type": "application/json",
            "Cache-Control": `public, max-age=${rateLimitConfig.staleTtlSeconds}`
          }
        });
        await cache.put(buildStaleCacheKey(show.id, adapter.provider), staleResponse);
      }

      return decorateProviderResult(normalized, show, adapter.provider, env);
    } catch (err) {
      const fallback = {
        provider: adapter.provider,
        price: null,
        currency: "USD",
        url: buildProviderUrl(show, adapter.provider),
        fetchedAt: new Date().toISOString(),
        status: "unavailable",
        error: err.code || "error",
        cacheState: "live"
      };

      const response = new Response(JSON.stringify(fallback), {
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": `public, max-age=${ttlSeconds}`
        }
      });

      if (!bypassProviderCache) {
        await cache.put(cacheKey, response.clone());
      }
      return decorateProviderResult(fallback, show, adapter.provider, env);
    }
  })();

  IN_FLIGHT_PROVIDER_REQUESTS.set(inflightKey, task);
  try {
    return await task;
  } finally {
    IN_FLIGHT_PROVIDER_REQUESTS.delete(inflightKey);
  }
}

export async function onRequestGet({ request, env }) {
  const mockMode = false;
  const allowMockPrices = false;
  const ticketmasterDiscoveryEnabled = getEnvBoolean(env.TICKETMASTER_DISCOVERY_ENABLED, true);
  const ttlMinutes = Math.max(1, getEnvNumber(env.CACHE_TTL_MINUTES, 60));
  const ttlSeconds = ttlMinutes * 60;
  const ticketmasterEventsTtlMinutes = Math.max(5, getEnvNumber(env.TICKETMASTER_EVENTS_TTL_MINUTES, 30));
  const ticketmasterEventsTtlSeconds = ticketmasterEventsTtlMinutes * 60;
  const ticketmasterArtistStaleTtlHours = Math.max(1, getEnvNumber(env.TICKETMASTER_ARTIST_STALE_TTL_HOURS, 36));
  const ticketmasterArtistStaleTtlSeconds = ticketmasterArtistStaleTtlHours * 60 * 60;
  // Normal site traffic reads the scheduled, persisted catalogue. Live artist
  // discovery is an opt-in operations path and remains off unless explicitly
  // enabled in the runtime environment.
  const liveArtistDiscoveryEnabled = getEnvBoolean(env.TICKETMASTER_LIVE_ARTIST_DISCOVERY_ENABLED, false);
  const ticketmasterArtistEventsLimit = Math.max(
    1,
    Math.min(200, parsePositiveInt(env.TICKETMASTER_ARTIST_EVENTS_LIMIT, DEFAULT_TICKETMASTER_ARTIST_EVENTS_LIMIT))
  );
  const ticketmasterDailyCap = Math.max(0, getEnvNumber(env.TICKETMASTER_DAILY_CAP, 1000));
  const ticketmasterStaleTtlHours = Math.max(0, getEnvNumber(env.TICKETMASTER_STALE_TTL_HOURS, 168));
  const ticketmasterStaleTtlSeconds = ticketmasterStaleTtlHours * 60 * 60;

  const cache = caches.default;
  const providers = createProviders(mockMode, allowMockPrices, env);
  const rateLimitConfig = {
    env,
    provider: "Ticketmaster",
    dailyCap: ticketmasterDailyCap,
    staleTtlSeconds: ticketmasterStaleTtlSeconds
  };

  const events = await loadEventsFromAssets(env);
  const allShows = mapEventsToShows(events);
  const url = request ? new URL(request.url) : null;
  const artistSlugParam = url ? slugify(url.searchParams.get("artistSlug")) : "";
  const sourceParam = url ? normalizeQueryValue(url.searchParams.get("source")) : "";
  const liveArtistParam = url ? normalizeQueryValue(url.searchParams.get("liveArtist")) : "";
  const forceTicketmasterArtist = sourceParam === "ticketmaster" || liveArtistParam === "true";
  const discoveryCountry = String(env.TICKETMASTER_DISCOVERY_COUNTRY || "").trim();
  let sourceShows = allShows;
  let artistFeed = {
    enabled: ticketmasterDiscoveryEnabled && liveArtistDiscoveryEnabled,
    used: false,
    cacheState: "catalog",
    source: "scheduled-catalog",
    count: 0,
    error: null
  };

  if (ticketmasterDiscoveryEnabled && liveArtistDiscoveryEnabled && forceTicketmasterArtist && artistSlugParam) {
    // Discovery enriches local data; existing shows must not prevent newly
    // announced API dates from reaching the artist page.
    try {
      const artists = await loadArtistsFromAssets(env);
      const artistName = resolveArtistName(artistSlugParam, artists, allShows);
      const discoveryResult = await fetchTicketmasterArtistEvents({
        env,
        cache,
        artistSlug: artistSlugParam,
        artistName,
        countryCode: discoveryCountry,
        limit: ticketmasterArtistEventsLimit,
        ttlSeconds: ticketmasterEventsTtlSeconds,
        staleTtlSeconds: ticketmasterArtistStaleTtlSeconds
      });

      const fetchedShows = Array.isArray(discoveryResult.shows) ? discoveryResult.shows : [];
      artistFeed = {
        enabled: true,
        used: true,
        cacheState: discoveryResult.cacheState || "error",
        source: "ticketmaster-discovery",
        count: fetchedShows.length,
        error: discoveryResult.error || null
      };

      sourceShows = mergeShows(allShows, fetchedShows);
    } catch (err) {
      artistFeed = {
        enabled: true,
        used: true,
        cacheState: "error",
        source: "ticketmaster-discovery",
        count: 0,
        error: "ticketmaster_discovery_runtime_" + String(err?.message || "error").slice(0, 120)
      };
    }
  }

  const filteredShows = url ? filterShows(sourceShows, url.searchParams) : sourceShows;
  const includePricesParam = url ? String(url.searchParams.get("includePrices") || "").toLowerCase() : "";
  const showId = url ? String(url.searchParams.get("showId") || "").trim() : "";
  const includesShowId = Boolean(showId);
  const includePrices = includePricesParam === "true" || includesShowId;
  const priceProvidersParam = url ? String(url.searchParams.get("priceProviders") || "").toLowerCase() : "";
  // The comparison experience requests only approved cached marketplace lanes.
  // This avoids unnecessary Ticketmaster price fan-out while preserving the
  // existing single-show guard and all source/freshness checks.
  const approvedMarketplacePricesOnly = priceProvidersParam === "approved-marketplaces";
  const offset = url ? parsePositiveInt(url.searchParams.get("offset"), 0) : 0;
  const requestedLimit = url ? parsePositiveInt(url.searchParams.get("limit"), DEFAULT_LIST_LIMIT) : DEFAULT_LIST_LIMIT;
  const limit = Math.min(MAX_LIST_LIMIT, Math.max(1, requestedLimit));

  // Bulk pricing is allowed only for the approved cached marketplace lanes:
  // they are served purely from the D1 snapshot cache, so a list request
  // never fans out to any external provider API. Every other price request
  // still requires a single showId.
  if (includePrices && !includesShowId && !approvedMarketplacePricesOnly) {
    return new Response(
      JSON.stringify({
        error: "includePrices requires showId",
        message: "Request provider prices with /api/shows?showId=<id>&includePrices=true, or add priceProviders=approved-marketplaces for cache-only bulk lanes."
      }),
      {
        status: 400,
        headers: {
          "Content-Type": "application/json"
        }
      }
    );
  }

  const requestedShows = withResolvableProviderCtas(
    includesShowId ? filteredShows : filteredShows.slice(offset, offset + limit),
    env
  );

  if (!includePrices) {
    return new Response(
      JSON.stringify({
        generatedAt: new Date().toISOString(),
        cacheTtlMinutes: ttlMinutes,
        mockMode,
        allowMockPrices,
        artistFeed,
        includePrices: false,
        providerAvailability: {
          seatgeek: hasSeatGeekProviderConfig(env),
          vividseats: hasVividSeatsProviderConfig(env),
          ...Object.fromEntries(IMPACT_MARKETPLACE_PROVIDERS.map((provider) => [provider.slug, hasImpactMarketplaceProviderConfig(env, provider)])),
          ticombo: ticomboEnabled(env)
        },
        pagination: {
          offset,
          limit,
          total: filteredShows.length,
          returned: requestedShows.length
        },
        shows: requestedShows
      }),
      {
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": "public, max-age=120"
        }
      }
    );
  }

  // Approved cached marketplace lanes resolve through the batched D1 read —
  // never through provider adapters — whether the request targets a single
  // show or a full board. Anything else keeps the per-show adapter path.
  const shows = approvedMarketplacePricesOnly
    ? await attachApprovedMarketplacePrices(requestedShows, env)
    : await Promise.all(
        requestedShows.map(async (show) => {
          const prices = await Promise.all(
            providers.map((adapter) => getProviderPrice(show, adapter, cache, ttlSeconds, rateLimitConfig))
          );
          return { ...show, prices };
        })
      );

  // Cached-lane responses stay short-lived so refreshed snapshots and expiry
  // reach boards quickly; snapshots themselves expire after their writer's
  // configured freshness window (see DEFAULT_FRESHNESS_HOURS in the snapshot
  // scripts), which is kept wider than the snapshot cron interval.
  const pricedResponseTtlSeconds = approvedMarketplacePricesOnly ? Math.min(ttlSeconds, 600) : ttlSeconds;

  return new Response(
    JSON.stringify({
      generatedAt: new Date().toISOString(),
      cacheTtlMinutes: ttlMinutes,
      mockMode,
      allowMockPrices,
      artistFeed,
      includePrices: true,
      providerAvailability: {
        seatgeek: hasSeatGeekProviderConfig(env),
        vividseats: hasVividSeatsProviderConfig(env),
        ...Object.fromEntries(IMPACT_MARKETPLACE_PROVIDERS.map((provider) => [provider.slug, hasImpactMarketplaceProviderConfig(env, provider)])),
        ticombo: ticomboEnabled(env)
      },
      pagination: {
        offset,
        limit,
        total: filteredShows.length,
        returned: shows.length
      },
      shows
    }),
    {
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": `public, max-age=${pricedResponseTtlSeconds}`
      }
    }
  );
}
