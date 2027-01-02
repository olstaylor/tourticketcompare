// Shared route metadata used by functions/[[path]].js (Pages Functions).
// Edit here; do not duplicate in the consumer.

// Canonical production host. Canonicals, og:url, JSON-LD, and sitemap/llms.txt
// URLs must always reference the apex host — robots.txt already hardcodes it,
// and a request on www must not emit www canonicals.
//
// Cloudflare serves the *production* deployment on <project>.pages.dev
// permanently, so that host is not a throwaway preview: left alone it is a
// fully crawlable duplicate of the live site that self-canonicalises away from
// the apex. Every non-local host therefore emits apex canonicals (below) and
// noindex robots meta (see isIndexableOrigin). Only local dev keeps its own
// origin, so links stay clickable off-network.
export const CANONICAL_HOST = "tourticketcompare.com";
export const CANONICAL_ORIGIN = `https://${CANONICAL_HOST}`;

// The content editor runs on its own hostname, not on the apex.
//
// This is a security boundary, not cosmetics. Sveltia persists the signed-in
// user's GitHub token in localStorage, and localStorage is shared by every page
// on an origin. The apex serves the public site with Google Tag Manager and
// Analytics on it, so an editor on the apex would put a repository-write
// credential within reach of any third-party tag or any XSS anywhere on the
// site — and a push to main auto-deploys. A separate hostname gives the editor
// its own storage partition.
//
// Two rules keep the origins apart, both enforced in _middleware.js: the admin
// host serves nothing except the editor, and no other host serves the editor.
export const ADMIN_HOST = `admin.${CANONICAL_HOST}`;
export const ADMIN_ORIGIN = `https://${ADMIN_HOST}`;

const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1", "0.0.0.0", "[::1]", "::1"]);

function hostnameOf(origin) {
  try {
    return new URL(origin).hostname.toLowerCase();
  } catch (error) {
    return "";
  }
}

export function isLocalOrigin(origin) {
  const host = hostnameOf(origin);
  return Boolean(host) && (LOCAL_HOSTNAMES.has(host) || host.endsWith(".local"));
}

export function isCanonicalOrigin(origin) {
  const host = hostnameOf(origin);
  return host === CANONICAL_HOST || host.endsWith(`.${CANONICAL_HOST}`);
}

// Only the production host (and local dev) may serve indexable HTML. Any other
// host — *.pages.dev above all — is a duplicate and must be noindex so search
// engines drop it. Note this is deliberately *not* a robots.txt disallow:
// blocking the crawl would hide the noindex and strand already-indexed copies.
export function isIndexableOrigin(origin) {
  // The admin host is a subdomain of the canonical host, so it would otherwise
  // read as canonical here. It must never emit indexable HTML.
  if (isAdminHost(hostnameOf(origin))) return false;
  return isCanonicalOrigin(origin) || isLocalOrigin(origin);
}

/**
 * Whether this hostname is the dedicated editor origin.
 *
 * @param {string} hostname
 * @returns {boolean}
 */
export function isAdminHost(hostname) {
  return String(hostname || "").toLowerCase() === ADMIN_HOST;
}

/**
 * Whether this path belongs to the content editor: the editor shell, its static
 * assets, and its OAuth handshake.
 *
 * @param {string} pathname Already normalized (no trailing slash).
 * @returns {boolean}
 */
export function isAdminPath(pathname) {
  const path = String(pathname || "");
  return path === "/admin" || path.startsWith("/admin/") || path.startsWith("/api/admin/");
}

export function canonicalOrigin(origin) {
  if (isLocalOrigin(origin)) return origin;
  return CANONICAL_ORIGIN;
}

// Search-result display budgets. Google truncates a SERP title at roughly 60
// characters and a meta description at roughly 155-160, so every title below
// stays within TITLE_LENGTH_LIMIT and every description within
// META_DESCRIPTION_LENGTH_LIMIT.
// Generated metadata in functions/[[path]].js is fitted to the same budgets,
// and scripts/audit-internal-links.mjs --check fails the build on any route
// that exceeds them.
export const TITLE_LENGTH_LIMIT = 60;
export const META_DESCRIPTION_LENGTH_LIMIT = 160;

/**
 * Pick the first candidate title that fits the SERP budget.
 *
 * Generated city and artist-city titles interpolate place names and date
 * ranges from event data, so their length is not knowable in advance. The
 * internal-link audit fails the build on an over-budget title, which is the
 * right guard but has no way to shorten one: on 2026-07-30 three routes went
 * over at once (Philadelphia and Indianapolis at 61 chars once their year
 * label spanned two years, and "Casalecchio di Reno (Bologna)" at 69), which
 * failed `npm run test:mvp` inside tm-new-shows-pr.yml and discarded a PR
 * carrying ~183 newly discovered events. Because discovery re-runs nightly
 * against the same data, that deadlocks all event ingestion until a human
 * intervenes.
 *
 * Callers pass candidates from most to least complete. The first that fits
 * wins, so titles already within budget are returned byte-identical and no
 * existing page's title changes. The last candidate is hard-truncated as a
 * final guarantee, because no fallback list can anticipate every place name.
 *
 * @param {Array<string>} candidates  Most complete first.
 * @param {number} [limit]
 * @returns {string}
 */
export function fitTitleToBudget(candidates, limit = TITLE_LENGTH_LIMIT) {
  const options = (Array.isArray(candidates) ? candidates : [candidates])
    .map((value) => String(value ?? "").trim())
    .filter(Boolean);
  if (options.length === 0) return "";
  for (const option of options) {
    if (option.length <= limit) return option;
  }
  // Every candidate overflows: truncate the shortest on a word boundary where
  // one exists, so the result reads as a clipped phrase rather than a cut word.
  const shortest = options.reduce((a, b) => (b.length < a.length ? b : a));
  const clipped = shortest.slice(0, limit);
  const lastSpace = clipped.lastIndexOf(" ");
  return (lastSpace > limit * 0.6 ? clipped.slice(0, lastSpace) : clipped).trimEnd();
}

/**
 * Strip a trailing parenthetical qualifier from a place label
 * ("Casalecchio di Reno (Bologna)" → "Casalecchio di Reno"). Ticketmaster
 * supplies these province/metro hints inside the city name itself, so they are
 * the first thing to drop when a generated title overflows — the remaining
 * name is still the real city, never an invented one. Returns the input
 * unchanged when there is no parenthetical or nothing would be left.
 *
 * @param {string} label
 * @returns {string}
 */
export function withoutParentheticalQualifier(label) {
  const raw = String(label ?? "").trim();
  const stripped = raw.replace(/\s*\([^()]*\)\s*$/, "").trim();
  return stripped || raw;
}

/**
 * The calendar year a show falls in at the venue — the year its card prints.
 * Same resolution as the renderer's venueDateParts: a UTC instant is read in
 * the show's IANA timezone (UTC when that is missing or invalid), while an
 * offset or naive ISO string already carries the venue wall clock. So a
 * 23:00 New Year's Eve show in Los Angeles counts as that year, not the next.
 *
 * @param {string} iso
 * @param {string} [timezone]
 * @returns {number} NaN when the value is not a date.
 */
export function eventLocalYear(iso, timezone) {
  const raw = String(iso ?? "").trim();
  if (!/Z$/.test(raw)) {
    const wall = Date.parse(`${raw.replace(/[+-]\d{2}:?\d{2}$/, "")}Z`);
    return Number.isFinite(wall) ? new Date(wall).getUTCFullYear() : NaN;
  }
  const instant = Date.parse(raw);
  if (!Number.isFinite(instant)) return NaN;
  try {
    const year = new Intl.DateTimeFormat("en-US", { year: "numeric", timeZone: String(timezone || "").trim() || "UTC" })
      .format(new Date(instant));
    return Number(year);
  } catch (error) {
    return new Date(instant).getUTCFullYear();
  }
}

/**
 * "2026" for one year, "2026–2027" for a span — the same label city pages use.
 *
 * @param {Array<number>} years
 * @returns {string} Empty when there is no finite year.
 */
export function yearRangeLabel(years) {
  const sorted = [...new Set((years || []).filter(Number.isFinite))].sort((a, b) => a - b);
  if (!sorted.length) return "";
  return sorted.length === 1 ? String(sorted[0]) : `${sorted[0]}–${sorted.at(-1)}`;
}

/**
 * A source name fit to show, or "" when letters were lost on the way: some
 * Ticketmaster titles arrive as "Man??" or "Norte??a". The stored record keeps
 * the source's text and the right spelling is never guessed.
 *
 * @param {unknown} value
 * @returns {string}
 */
export function readableName(value) {
  const name = String(value ?? "").trim();
  return name.includes("??") ? "" : name;
}

/**
 * Tour names that differ only in capitals or spacing are one tour ("AFANDI
 * World Tour", "AFANDI WORLD TOUR"). Maps each to the spelling to show: one
 * that is not all capitals where a source has it, then the most used.
 *
 * @param {Array<unknown>} tourNames
 * @returns {Map<string, string>} tourNameKey -> spelling.
 */
export function tourNameSpellings(tourNames) {
  const counts = new Map();
  for (const value of tourNames) {
    const name = readableName(value);
    if (name) counts.set(name, (counts.get(name) || 0) + 1);
  }
  const shouted = (name) => name === name.toUpperCase();
  const ranked = [...counts].sort(([a, x], [b, y]) => Number(shouted(a)) - Number(shouted(b)) || y - x);
  const spellings = new Map();
  for (const [name] of ranked) {
    const key = tourNameKey(name);
    if (!spellings.has(key)) spellings.set(key, name);
  }
  return spellings;
}

/** @param {unknown} value */
export function tourNameKey(value) {
  return readableName(value).toLowerCase().replace(/\s+/g, " ");
}

/**
 * The one tour name an artist's upcoming dates share, or "" when there is no
 * single answer. A name counts only when it is the sole distinct non-empty
 * `tour_name` on the board (capitals and spacing aside) and covers at least half of the upcoming dates, so
 * a title never names a tour most of the listed dates are not part of, and a
 * board mixing two tours names neither. Never inferred: `tour_name` is blank
 * unless a verified source set it.
 *
 * @param {Array<string|null|undefined>} tourNames One entry per upcoming date.
 * @returns {string}
 */
export function artistTourLabel(tourNames) {
  const names = (Array.isArray(tourNames) ? tourNames : []).map(readableName);
  const named = names.filter(Boolean);
  const spellings = tourNameSpellings(named);
  if (spellings.size !== 1 || named.length * 2 < names.length) return "";
  return [...spellings.values()][0];
}

/**
 * The artist page <title>. Tour searches usually carry the year ("bts tour
 * 2027"), so an artist with upcoming dates gets the year(s) of those dates in
 * the title. The label comes only from dates on the board, so the title never
 * names a year the page does not show, and it rolls forward on its own as
 * dates pass.
 *
 * The title says what the page does — "<Artist> Tickets <year> | Compare
 * Prices & Tour Dates" — rather than carrying the site name: the query is
 * "<artist> tickets <year>", and comparing checked ticket sites per date is
 * the page's job. The tail is shed before the year or the name is.
 *
 * When the upcoming dates carry one verified tour name (see artistTourLabel)
 * and the board is not priced, the tail names that tour instead —
 * "<Artist> Tickets <year> | <Tour> Dates" — so the page also answers
 * "<artist> tour <year>" and "<tour> tickets". A priced board keeps
 * "Compare Prices" first: during the Lizzy McAlpine tour launch (Sep 2026)
 * that title ranked on page one for "<artist> ticket prices" and "how much
 * are <artist> tickets", while tour-name queries were under 1% of the
 * artist's impressions. The tour titles stay as the over-budget fallback.
 * The tour name is printed exactly as the event records carry it; "Tour" is
 * appended only when the name does not already contain the word.
 *
 * "Compare Prices" is promised only when `options.priced` is true: an upcoming
 * date carries two listed-price lanes, so the page can show a same-event
 * comparison (eventPriceComparable). Otherwise the tail says what the page
 * does have — tour dates and ticket links.
 *
 * Only the house templates in catalog.json are rewritten; a hand-written
 * `seo_title` is left exactly as authored. No upcoming dates, no year, and no
 * "Compare Prices" promise over an empty board: the authored title stands.
 *
 * @param {{ name?: string, seo_title?: string }} artist
 * @param {string} yearLabel From yearRangeLabel over the board's shows.
 * @param {string} [tourLabel] From artistTourLabel over the same shows.
 * @param {{ priced?: boolean }} [options]
 * @returns {string}
 */
export function artistPageTitle(artist, yearLabel, tourLabel = "", { priced = true } = {}) {
  const name = String(artist?.name ?? "").trim();
  const authored = String(artist?.seo_title ?? "").trim() || `${name} Tickets | Options & Availability`;
  const houseTemplates = [
    `${name} Tickets & Tour Dates | Tour Ticket Compare`,
    `${name} Tickets & Dates | Tour Ticket Compare`,
    `${name} Tickets | Tour Ticket Compare`,
    `${name} Tickets | Options & Availability`
  ];
  if (!name || !yearLabel || !houseTemplates.includes(authored)) return authored;
  const tour = String(tourLabel ?? "").trim();
  const tourPhrase = tour ? (/\btour\b/i.test(tour) ? tour : `${tour} Tour`) : "";
  const tourTitles = tourPhrase
    ? [
        `${name} Tickets ${yearLabel} | ${tourPhrase} Dates`,
        `${name} ${tourPhrase.replace(/^the\s+/i, "")} Tickets ${yearLabel}`
      ]
    : [];
  return fitTitleToBudget([
    ...(priced
      ? [
          `${name} Tickets ${yearLabel} | Compare Prices & Tour Dates`,
          `${name} Tickets ${yearLabel} | Compare Prices & Dates`,
          `${name} Tickets ${yearLabel} | Compare Prices`,
          ...tourTitles
        ]
      : [...tourTitles, `${name} Tickets ${yearLabel} | Tour Dates & Ticket Links`, `${name} Tickets ${yearLabel} | Tour Dates`]),
    `${name} Tickets ${yearLabel}`,
    authored
  ]);
}

// Trust and index routes.
//
// `lastmod` on these entries is NOT hand-maintained: scripts/sync-content-provenance.mjs
// fingerprints each route's rendered copy (its metadata here plus its render block in
// functions/[[path]].js) and advances the date only when that fingerprint changes. A
// reformat, a dependency bump, or the calendar moving will never touch it. The values
// were seeded from the frozen sitemap constant they replaced (2026-07-13), so no page's
// published date moved when the mechanism landed. Run `npm run content:provenance`
// after editing any copy below; `--check` runs in CI and fails a stale commit.
export const TRUST_ROUTES = {
  "/": {
    title: "Compare Concert Ticket Prices | Tour Ticket Compare",
    description:
      "Compare ticket prices for the show you want. Choose an artist and date, see each ticket site's listed price where available, then check the total.",
    indexable: true,
    lastmod: "2026-12-29"
  },
  "/compare-concert-ticket-prices": {
    title: "Compare Artist Ticket Prices by Show | Tour Ticket Compare",
    description:
      "Pick an artist and date to compare each site's listed price for the same show, with when it was checked. Then check seats, fees and the final total.",
    indexable: true,
    breadcrumb: [{ name: "Compare Concert Ticket Prices", path: "/compare-concert-ticket-prices" }],
    lastmod: "2026-12-22"
  },
  "/artists": {
    title: "Artists | Tour Ticket Compare",
    description:
      "Browse major artist pages with verified ticket links where available and practical buying guidance on what to check before checkout.",
    indexable: true,
    breadcrumb: [{ name: "Artists", path: "/artists" }],
    lastmod: "2026-12-29"
  },
  "/guides": {
    title: "Concert Ticket Buying Guides | Tour Ticket Compare",
    description:
      "Practical concert-ticket guides on matching listings, checking final totals, choosing primary or resale, timing a purchase, and confirming provider terms.",
    indexable: true,
    breadcrumb: [{ name: "Guides", path: "/guides" }],
    lastmod: "2026-10-26"
  },
  "/how-it-works": {
    title: "How Tour Ticket Compare Works",
    description:
      "How Tour Ticket Compare checks official sources, keeps ticket links specific, and gives you clear guidance on what to confirm before checkout.",
    indexable: true,
    faq: true,
    breadcrumb: [{ name: "How it works", path: "/how-it-works" }],
    lastmod: "2026-12-26"
  },
  "/currency-converter": {
    title: "Currency Converter for Concert Tickets | Tour Ticket Compare",
    description:
      "Convert a ticket budget between currencies using European Central Bank reference rates, then confirm the checkout currency and card fees with the provider.",
    indexable: true,
    breadcrumb: [{ name: "Currency converter", path: "/currency-converter" }],
    lastmod: "2026-10-06"
  },
  "/about": {
    title: "About Tour Ticket Compare",
    description:
      "Tour Ticket Compare is an independent, unofficial ticket research site for major live music tours and verified links where available.",
    indexable: true,
    breadcrumb: [{ name: "About", path: "/about" }],
    lastmod: "2026-10-23"
  },
  // The creator's standalone page, linked from /about only (owner direction
  // 2026-09-24). Bylines credit Tour Ticket Compare; this page alone carries the
  // Person node.
  "/about/ollie-taylor": {
    title: "About Ollie Taylor | Tour Ticket Compare",
    description:
      "Ollie Taylor created Tour Ticket Compare, an independent ticket research site for major live music tours. Based in Brighton, UK.",
    indexable: true,
    breadcrumb: [
      { name: "About", path: "/about" },
      { name: "Ollie Taylor", path: "/about/ollie-taylor" }
    ],
    lastmod: "2026-09-24"
  },
  "/contact": {
    title: "Contact Tour Ticket Compare",
    description: "Contact Tour Ticket Compare about broken ticket links, incorrect event details, provider-link issues, or general site feedback.",
    indexable: true,
    breadcrumb: [{ name: "Contact", path: "/contact" }],
    lastmod: "2026-10-23"
  },
  "/ai-assistants": {
    title: "Tour Ticket Compare in AI assistants",
    description: "How to set up the Tour Ticket Compare ticket price lookup in Claude or ChatGPT, what it returns and where to get help.",
    indexable: false,
    breadcrumb: [{ name: "AI assistants", path: "/ai-assistants" }],
    lastmod: "2026-12-27"
  },
  "/press": {
    title: "Press | Tour Ticket Compare",
    description:
      "Facts, a short description and logos for writing about Tour Ticket Compare, the independent ticket research site for major live music tours.",
    indexable: true,
    breadcrumb: [{ name: "Press", path: "/press" }],
    lastmod: "2026-12-19"
  },
  "/editorial-policy": {
    title: "Editorial Policy | Tour Ticket Compare",
    description:
      "The editorial rules Tour Ticket Compare follows before publishing artist facts, tour pages, provider links, prices, or availability.",
    indexable: true,
    breadcrumb: [{ name: "Editorial policy", path: "/editorial-policy" }],
    lastmod: "2026-12-26"
  },
  "/affiliate-disclosure": {
    title: "Affiliate Disclosure | Tour Ticket Compare",
    description:
      "How Tour Ticket Compare uses affiliate links while staying independent, unofficial, and focused on checked ticket destinations.",
    indexable: true,
    breadcrumb: [{ name: "Affiliate disclosure", path: "/affiliate-disclosure" }],
    lastmod: "2026-09-24"
  },
  "/privacy": {
    title: "Privacy Policy | Tour Ticket Compare",
    description:
      "How Tour Ticket Compare handles analytics, watchlist signups, and information when you browse or follow a ticket link.",
    indexable: true,
    breadcrumb: [{ name: "Privacy policy", path: "/privacy" }],
    lastmod: "2026-12-26"
  },
  "/terms": {
    title: "Terms of Use | Tour Ticket Compare",
    description:
      "The ground rules for using Tour Ticket Compare's independent ticket-research pages and external provider links.",
    indexable: true,
    breadcrumb: [{ name: "Terms of use", path: "/terms" }],
    lastmod: "2026-09-24"
  }
};

// Guide route metadata is GENERATED from content/guides/*.md — see
// functions/_guide-routes.generated.js and scripts/build-guide-content.mjs.
// It is re-exported here so every existing consumer (the router, the sitemap,
// llms.txt, the audits) keeps importing it from the same place it always has.
//
// Only PUBLISHED guides appear in it, which is the whole draft gate: a guide
// with `status: draft` has no entry, so it has no route, no sitemap entry and
// no llms.txt line. `lastmod` there is maintained by
// scripts/sync-content-provenance.mjs in data/content-provenance.json, on the
// same fingerprint rule as the trust routes above, and `datePublished` is fixed
// at first publication and mechanically immutable afterwards.
//
// OLD_GUIDE_REDIRECTS below stays hand-authored on purpose: withdrawing or
// renaming a published guide is a redirect decision, and the guide build
// refuses to drop a previously published path that has no entry here.
export { GUIDE_ROUTES } from "./_guide-routes.generated.js";

export const OLD_GUIDE_REDIRECTS = {
  "/guides/compare-ticket-prices-safely": "/guides/how-to-compare-concert-ticket-prices",
  // Retired as a near-duplicate of the maintained concert comparison method;
  // the redirect preserves the old URL without keeping a second generic page.
  "/guides/how-to-compare-event-ticket-prices": "/guides/how-to-compare-concert-ticket-prices",
  "/guides/why-ticket-prices-vary": "/guides/why-ticket-prices-change",
  "/guides/avoid-overpaying-concert-tickets": "/guides/how-to-avoid-overpaying-for-concert-tickets",
  "/guides/best-time-to-buy-concert-tickets": "/guides/when-is-the-best-time-to-buy-concert-tickets"
};

// Retired blog posts (owner decision 2026-12-11): each artist had a "tour
// guide" post and a "ticket prices by city" post with the same city-by-city
// listed prices two weeks apart. The guide posts are drafts now and redirect to
// the city report, which artist and price-guide pages already link
// (findArtistCityReport). Neither post had a seller click in 60 days.
export const OLD_BLOG_REDIRECTS = Object.fromEntries(
  ["gracie-abrams", "hans-zimmer", "niall-horan"].map((artist) => [
    `/blog/${artist}-tour-guide`,
    `/blog/${artist}-tour-ticket-prices-by-city`
  ]).concat(
    // Owner decision 2026-12-19 (Google quality checklist clean-up): these "tour guide"
    // posts had 0 or 1 Search Console impressions in the 3 months to 12 Dec and no
    // seller click since 1 Sep. They are drafts now and redirect to the artist's price
    // guide, which carries the same city-by-city listed prices, kept current.
    ["sting", "air-supply", "role-model", "kings-of-leon", "noah-kahan", "u2", "bon-jovi", "def-leppard",
      "shania-twain", "nickelback", "oasis", "queens-of-the-stone-age", "harry-styles", "metallica"].map((artist) => [
      `/blog/${artist}-tour-guide`,
      `/artists/${artist}/ticket-prices`
    ])
  ).concat(
    // Owner decision 2026-12-21, confirmed by the 2 Jan 2027 re-test (no Google
    // impression, click, seller click or sale on any of these; the Don Omar and
    // Hilary Duff posts each had a real Google visit, so they stay): the "ticket
    // prices by city" posts are drafts and redirect to the artist's price guide,
    // which carries the same city-by-city listed prices, kept current. The older
    // "tour guide" posts for riley-green, lizzy-mcalpine and olivia-rodrigo
    // point straight there too, so no URL takes two hops.
    ["carly-rae-jepsen", "greta-van-fleet", "lizzy-mcalpine", "olivia-rodrigo", "riley-green"].map((artist) => [
      `/blog/${artist}-tour-ticket-prices-by-city`,
      `/artists/${artist}/ticket-prices`
    ])
  ).concat(
    ["riley-green", "lizzy-mcalpine", "olivia-rodrigo"].map((artist) => [
      `/blog/${artist}-tour-guide`,
      `/artists/${artist}/ticket-prices`
    ])
  )
);
