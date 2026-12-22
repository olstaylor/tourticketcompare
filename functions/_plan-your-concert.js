// "Plan your concert": a small module framework for the event page, rendered
// under the ticket comparison. Only the hotels module is registered; the other
// planned modules (getting there, things to do nearby, concert essentials,
// venue rules) are added by registering one more entry in MODULES, with their
// own flag, and nothing else on the page has to change.
//
// Hotels is a measured experiment (owner approval 2026-12-09). It links to
// Stay22 "Allez" deep links built from the event's own venue, city and
// venue-local date. No hotel prices or availability are shown or claimed.
// Hotel links do NOT go through /api/out: that redirect is for ticket sellers
// and is not touched. Impressions and clicks are beacons to /api/analytics
// (plan_module_view / plan_module_click); commission is attributed in the
// Stay22 Hub by the `campaign` label on each link.
//
// Off switch: PLAN_HOTELS_ENABLED = "false" in wrangler.toml, or no
// STAY22_AID. Either way nothing renders and no script loads.

import { eventLocalDateIso, shiftLocalDateIso } from "./_event-local-date.js";

// Existing artists with real human event-page visits and upcoming dates
// (D1, 11 Nov-9 Dec 2026). Metallica is the largest. The artists in the live
// seller-button trial (#2761) and the board-limit test (#2750) are excluded
// so the tests do not overlap.
export const HOTEL_COHORT_ARTISTS = Object.freeze([
  "metallica",
  "pentatonix",
  "andrea-bocelli",
  "hans-zimmer",
  "remi-wolf",
  "polyphia",
  "saint-levant"
]);
export const HOTEL_EXCLUDED_ARTISTS = Object.freeze([
  "phil-wickham",
  "jhene-aiko",
  "the-neighbourhood",
  "john-summit",
  "olivia-rodrigo",
  "nickelback",
  "lizzy-mcalpine",
  "gracie-abrams"
]);

const DAY_MS = 24 * 60 * 60 * 1000;
// A stay is only offered for a show that is still ahead and not so far off
// that nobody plans a trip yet.
export const HOTEL_MIN_DAYS_AHEAD = 2;
export const HOTEL_MAX_DAYS_AHEAD = 300;
const STAY22_BASE = "https://www.stay22.com/allez/roam";

function clean(value) {
  return String(value ?? "").trim();
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
}

export function stay22AffiliateId(env) {
  const aid = clean(env?.STAY22_AID);
  return /^[A-Za-z0-9_-]{3,64}$/.test(aid) ? aid : "";
}

export function hotelsEnabled(env) {
  return clean(env?.PLAN_HOTELS_ENABLED).toLowerCase() === "true" && Boolean(stay22AffiliateId(env));
}

// Stay22 splits the campaign label on "-", so ids use "_" only.
// The event key is passed in by the router, which owns the event identity.
function campaignLabel(artistSlug, key) {
  const slug = clean(artistSlug).toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  return ["ttc", "hotels", slug, clean(key).toLowerCase().replace(/[^a-z0-9]+/g, "_")].filter(Boolean).join("_");
}

/**
 * The deep link for one event, or "" when the event cannot honestly be given
 * one (no venue, no city, no resolvable local date, held, past, too far off,
 * or an artist outside the cohort).
 */
export function hotelSearchLink({ show, artistSlug, eventKey = "", env, held = false, now = Date.now() }) {
  const aid = stay22AffiliateId(env);
  if (!aid || held) return null;
  const slug = clean(artistSlug);
  if (!HOTEL_COHORT_ARTISTS.includes(slug) || HOTEL_EXCLUDED_ARTISTS.includes(slug)) return null;
  const venue = clean(show?.venue);
  const city = clean(show?.city);
  if (!venue || !city) return null;
  const checkin = eventLocalDateIso(show);
  const checkout = shiftLocalDateIso(checkin, 1);
  if (!checkin || !checkout) return null;
  const daysAhead = (Date.parse(`${checkin}T00:00:00Z`) - now) / DAY_MS;
  if (daysAhead < HOTEL_MIN_DAYS_AHEAD || daysAhead > HOTEL_MAX_DAYS_AHEAD) return null;
  const country = clean(show?.country).replace(/\s+Of\s+America$/i, "");
  const params = new URLSearchParams();
  params.set("aid", aid);
  params.set("campaign", campaignLabel(slug, eventKey));
  params.set("address", [venue, city, country].filter(Boolean).join(", "));
  params.set("checkin", checkin);
  params.set("checkout", checkout);
  params.set("adults", "2");
  return { url: `${STAY22_BASE}?${params.toString()}`, checkin, checkout, venue, city };
}

function renderHotels(ctx) {
  const link = hotelSearchLink(ctx);
  if (!link) return "";
  const { artistName, artistSlug, show, dateLabel } = ctx;
  return `<div class="plan-module" data-plan-module="hotels"><h3>Hotels near ${escapeHtml(link.venue)}</h3><p>Search stays in ${escapeHtml(link.city)} for the night of ${escapeHtml(dateLabel)}. We pre-fill check-in on the show date and check-out the next day; you can change the dates and guests on the booking site.</p><p><a class="button button-secondary" href="${escapeHtml(link.url)}" target="_blank" rel="sponsored nofollow noopener" data-plan-link="hotels" data-plan-artist="${escapeHtml(artistSlug)}" data-plan-event="${escapeHtml(clean(show.id))}">Search hotels near the venue</a></p><p class="disclosure-note">Affiliate link: if you book through it, Tour Ticket Compare may earn a commission at no extra cost to you. Hotel prices and availability are set by the booking site, not shown or checked here. ${ctx.disclosureLink || ""}</p></div>`;
}

// One entry per module. Adding one means adding a flag check and a renderer.
const MODULES = Object.freeze([{ id: "hotels", enabled: hotelsEnabled, render: renderHotels }]);

/** The whole section, or "" when no module has anything to show. */
export function renderPlanYourConcertHtml(ctx) {
  const parts = MODULES.filter((module) => module.enabled(ctx.env)).map((module) => module.render(ctx)).filter(Boolean);
  if (!parts.length) return "";
  return `<section class="nested-panel plan-your-concert" aria-labelledby="planYourConcertTitle" data-plan-section><h2 id="planYourConcertTitle">Plan your concert</h2>${parts.join("")}</section>`;
}

export const PLAN_YOUR_CONCERT_SCRIPT = '<script src="/plan-your-concert.js?v=20261209a" defer></script>';
