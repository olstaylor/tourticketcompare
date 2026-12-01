// @ts-check
// "Playing in the next 3 days": a short jump list at the top of city and
// artist pages for shows that start within 72 hours. Of the first 12 matched
// sales, 5 were on a show within two days and 7 were on a phone, and on a city
// page the soonest show can sit far down a venue-grouped list.
//
// Facts only: the date and start time at the venue, who and where, and a link
// to that date's own card, which carries the buttons and the checked price.
// No price, ticket link or "cheapest" claim is printed here, so the block can
// never say more than the card it points to. Held (cancelled or postponed)
// dates are left out. Pure: no I/O; the caller passes "now".

import { isUpcomingShow, showStartMs } from "./_upcoming.js";
import { relativeShowDay } from "./_relative-day.js";
import { eventLifecycleHeld } from "./_route-indexability.js";

export const LAST_MINUTE_HOURS = 72;
export const LAST_MINUTE_MAX_ITEMS = 4;
// Artist pages already open with their own price panel and date table, so the
// jump list there is held to two rows.
export const LAST_MINUTE_COMPACT_ITEMS = 2;
export const LAST_MINUTE_MORE_PATH = "/concert-tickets-this-week";

const HOUR_MS = 3600000;
const trimmed = (value) => String(value ?? "").trim();

function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/'/g, "&#39;");
}

function validZone(timeZone) {
  if (!timeZone) return "";
  try {
    new Intl.DateTimeFormat("en-GB", { timeZone });
    return timeZone;
  } catch {
    return "";
  }
}

/** Venue-local start, e.g. "7:30 pm". "" when the start has no time or the venue's clock is unknown. */
function timeLabel(iso, timezone, ms) {
  const raw = trimmed(iso);
  if (!/T\d{2}:\d{2}/.test(raw)) return "";
  const tz = validZone(trimmed(timezone));
  if (!tz) {
    // A wall-clock start with no zone already states the venue's time.
    const wall = raw.match(/T(\d{2}):(\d{2})/);
    if (!wall || /Z$/i.test(raw)) return "";
    const hour = Number(wall[1]);
    return `${hour % 12 || 12}:${wall[2]} ${hour < 12 ? "am" : "pm"}`;
  }
  return new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", minute: "2-digit", hour12: true })
    .format(new Date(ms))
    .replace(/\s?([AP])M$/i, (_, letter) => ` ${letter.toLowerCase()}m`);
}

function dayLabel(iso, timezone, ms, now) {
  const word = relativeShowDay(iso, timezone, now);
  if (word) return word;
  const tz = validZone(trimmed(timezone)) || "UTC";
  return new Intl.DateTimeFormat("en-GB", { timeZone: tz, weekday: "short", day: "numeric", month: "short" }).format(new Date(ms));
}

/**
 * @param {any[]} shows Shows with `id`, `datetime_iso` or `dateTimeISO`, and `timezone`.
 * @param {number} [now]
 * @returns {Array<{ id: string, ms: number, day: string, time: string, artist: string, venue: string, city: string }>}
 */
export function deriveLastMinute(shows, now = Date.now()) {
  const limit = now + LAST_MINUTE_HOURS * HOUR_MS;
  const items = [];
  for (const show of Array.isArray(shows) ? shows : []) {
    if (!show || typeof show !== "object") continue;
    const id = trimmed(show.id);
    const lifecycle = trimmed(show.lifecycle).toLowerCase();
    if (!id || eventLifecycleHeld(show) || show.held === true) continue;
    if (lifecycle && lifecycle !== "scheduled" && lifecycle !== "rescheduled") continue;
    if (!isUpcomingShow(show, now)) continue;
    const ms = showStartMs(show);
    if (!Number.isFinite(ms) || ms > limit) continue;
    const iso = trimmed(show.dateTimeISO || show.datetime_iso);
    const timezone = trimmed(show.timezone);
    items.push({
      id,
      ms,
      iso,
      timezone,
      artist: trimmed(show.artist_name || show.artist_slug),
      venue: trimmed(show.venue),
      city: trimmed(show.city)
    });
  }
  items.sort((a, b) => a.ms - b.ms || a.id.localeCompare(b.id));
  return items.map((item) => ({
    id: item.id,
    ms: item.ms,
    day: dayLabel(item.iso, item.timezone, item.ms, now),
    time: timeLabel(item.iso, item.timezone, item.ms),
    artist: item.artist,
    venue: item.venue,
    city: item.city
  }));
}

/**
 * @param {ReturnType<typeof deriveLastMinute>} items
 * @param {{ compact?: boolean, id?: string, cardHrefFor?: (id: string) => string, showArtist?: boolean, showCity?: boolean }} [options]
 * @param {(id: string) => string} [anchorFor] card anchor for a show id
 */
export function renderLastMinuteHtml(items, options = {}, anchorFor = (id) => `show-${id}`) {
  if (!items.length) return "";
  const titleId = esc(options.id || "lastMinuteTitle");
  const shown = items.slice(0, options.compact ? LAST_MINUTE_COMPACT_ITEMS : LAST_MINUTE_MAX_ITEMS);
  const hidden = items.length - shown.length;
  const rows = shown
    .map((item) => {
      const href = options.cardHrefFor ? options.cardHrefFor(anchorFor(item.id)) : `#${anchorFor(item.id)}`;
      const when = [item.day, item.time].filter(Boolean).join(" · ");
      const who = options.showArtist === false ? "" : item.artist;
      const where = options.showCity ? [item.city, item.venue].filter(Boolean).join(", ") : item.venue;
      const what = [who, where].filter(Boolean).join(" · ");
      return `<li><a href="${esc(href)}"><strong>${esc(when)}</strong><span>${esc(what)}</span><em>See tickets</em></a></li>`;
    })
    .join("");
  const more = hidden > 0 ? ` ${hidden} more ${hidden === 1 ? "show starts" : "shows start"} in this window, listed below.` : "";
  return `<section class="last-minute" aria-labelledby="${titleId}"><h2 id="${titleId}">Playing in the next 3 days</h2><ul>${rows}</ul><p class="last-minute-note">${esc(`Start times are local to each venue.${more}`)} <a href="${LAST_MINUTE_MORE_PATH}">Concerts this week with a listed price</a></p></section>`;
}
