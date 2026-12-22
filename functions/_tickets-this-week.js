// /concert-tickets-this-week: concerts in the next 7 days that have a listed
// price right now, with the same price panel (and the same gated ticket
// buttons) the artist, home and on-sale pages render. Owner-approved
// 2026-11-25; launched noindex.
//
// This module only chooses which dates to look up. Prices, buttons and every
// CTA gate come from the shared renderer in [[path]].js, so the page cannot
// print a price or a link the artist page would not. A date appears only if
// the price lookup then returns a dated, approved snapshot. Pure: no I/O.
//
// 2026-12-21: indexable for a 14-day test (owner OK 21 Dec), US shows only, and
// only dates where at least two sellers have a dated price. Read the result
// from AI referrals and seller clicks on this_week_answer before keeping it.

import { isUpcomingShow } from "./_upcoming.js";
import { eventLifecycleHeld } from "./_route-indexability.js";
import { normalizeCountry } from "./_cities.js";

export const TICKETS_THIS_WEEK_PATH = "/concert-tickets-this-week";
// Indexable from 2026-12-21 for the 14-day test (it launched noindex on 2026-11-25).
// The router still serves noindex on a day with no priced date. Flip only in a reviewed PR.
export const TICKETS_THIS_WEEK_INDEXABLE = true;
// US shows only (owner direction 2026-12-21), and a date needs this many sellers with a dated price.
export const TICKETS_THIS_WEEK_COUNTRY = "United States";
export const TICKETS_THIS_WEEK_MIN_PRICED_SELLERS = 2;
export const TICKETS_THIS_WEEK_DAYS = 7;
// Dates looked up in D1 per request (ceil(n/50) cache reads) and dates one artist may fill.
export const TICKETS_THIS_WEEK_MAX_LOOKUPS = 60;
// Dates looked up per artist: twelve, not three, because dates with no price yet also use the budget.
// Trans-Siberian Orchestra plays eight US cities in the week and must not lose real dates.
export const TICKETS_THIS_WEEK_PER_ARTIST = 12;
// Panels per artist: one tour cannot take more than eight of the 30 panels.
export const TICKETS_THIS_WEEK_PANELS_PER_ARTIST = 8;
export const TICKETS_THIS_WEEK_MAX_PANELS = 30;
// Spread across the week: without a per-day cap the soonest two or three days
// fill every lookup and panel, and a page called "this week" stops at Thursday.
// 12 and 8: a quiet holiday week has ~15 US shows, and no priced show should be cut by a per-day cap there.
export const TICKETS_THIS_WEEK_LOOKUPS_PER_DAY = 12;
export const TICKETS_THIS_WEEK_PANELS_PER_DAY = 8;

const DAY_MS = 86400000;
const trimmed = (v) => String(v ?? "").trim();

/**
 * @param {any[]} events events.json records.
 * @param {Iterable<string>} indexableSlugs artists whose own page is indexable.
 * @param {number} [now]
 * @returns {Array<{ slug: string, eventId: string, ts: number }>} dates to price, soonest first.
 */
export function deriveThisWeekPicks(events, indexableSlugs, now = Date.now()) {
  const linkable = new Set([...(indexableSlugs || [])].map(trimmed));
  const limit = now + TICKETS_THIS_WEEK_DAYS * DAY_MS;
  const picks = [];
  for (const event of Array.isArray(events) ? events : []) {
    if (!event || typeof event !== "object") continue;
    const slug = trimmed(event.artist_slug);
    const id = trimmed(event.id);
    if (!slug || !id || !linkable.has(slug)) continue;
    // events.json files most US shows as "United States Of America"; normalizeCountry folds both spellings.
    if (normalizeCountry(event.country) !== TICKETS_THIS_WEEK_COUNTRY) continue;
    if (eventLifecycleHeld(event) || !isUpcomingShow(event, now)) continue;
    const ts = Date.parse(trimmed(event.datetime_iso));
    if (!Number.isFinite(ts) || ts > limit) continue;
    // Two or more verified seller links, so the page is a comparison, not a single link.
    const verified = Object.values(event.provider_links || {}).filter((p) => p && p.verified && trimmed(p.url)).length;
    if (verified < 2) continue;
    picks.push({ slug, eventId: id, ts });
  }
  picks.sort((a, b) => a.ts - b.ts || a.eventId.localeCompare(b.eventId));
  const perArtist = new Map();
  const perDay = new Map();
  const out = [];
  for (const pick of picks) {
    const n = perArtist.get(pick.slug) || 0;
    if (n >= TICKETS_THIS_WEEK_PER_ARTIST) continue;
    const day = new Date(pick.ts).toISOString().slice(0, 10);
    const d = perDay.get(day) || 0;
    if (d >= TICKETS_THIS_WEEK_LOOKUPS_PER_DAY) continue;
    perDay.set(day, d + 1);
    perArtist.set(pick.slug, n + 1);
    out.push(pick);
    if (out.length >= TICKETS_THIS_WEEK_MAX_LOOKUPS) break;
  }
  return out;
}
