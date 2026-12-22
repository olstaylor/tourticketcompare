// Outbound Atom feeds: price drops and new on-sales, site-wide and per artist.
//
// Both feeds are projections of derivations the site already runs and trusts:
// price drops are derivePriceMovers (/price-movers) and on-sales are
// deriveOnsaleCalendar (/on-sale), so a feed can never carry an item its page
// would not. Entries state only dated facts those derivations already hold:
// the site, both prices with their dates, when it was checked, and Ticketmaster's
// own on-sale time. No forecast, no "cheapest" or savings claim.
//
// Every entry links to the site's own page (the artist board or the on-sale
// calendar), never to a seller. Seller buttons keep going through /api/out on
// those pages, so the feed adds no outbound links and touches no affiliate logic.

import { derivePriceMovers, deriveLastMinuteDrops, withEventPageLinks } from "./_price-movers.js";
import { deriveOnsaleCalendar } from "./_onsale-calendar.js";
import { slugify } from "./_cities.js";

export const FEED_PATHS = Object.freeze({
  priceDrops: "/feeds/price-drops.xml",
  onSale: "/feeds/on-sale.xml",
  lastMinute: "/feeds/last-minute-drops.xml"
});

export function artistFeedPath(kind, slug) {
  return `/feeds/artists/${slug}/${kind === "price-drops" ? "price-drops" : "on-sale"}.xml`;
}

const MAX_ENTRIES = 50;
const trimmed = (v) => String(v ?? "").trim();

export function escapeXml(value) {
  return String(value ?? "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function money(amount, currency) {
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
  } catch (error) {
    return `${Math.round(amount)} ${currency}`;
  }
}

function longDate(isoDay) {
  const d = new Date(`${isoDay}T12:00:00Z`);
  if (!Number.isFinite(d.getTime())) return isoDay;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

function onsaleWhen(entry) {
  const at = new Date(entry.onsaleAt);
  try {
    return at.toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: entry.timezone || "UTC", timeZoneName: "short" });
  } catch (error) {
    return `${at.toISOString().slice(0, 16).replace("T", " ")} UTC`;
  }
}

/** @returns {{ id: string, title: string, path: string, updated: string, summary: string }[]} */
export function priceDropEntries(rows, events, catalog, indexableSlugs, now = Date.now(), lastMinute = false, eventLinker = null) {
  const { movers } = withEventPageLinks((lastMinute ? deriveLastMinuteDrops : derivePriceMovers)(rows, events, catalog, indexableSlugs, now), eventLinker);
  return movers.map((m) => ({
    id: `${lastMinute ? "last-minute" : "price-drop"}:${m.eventId}:${m.site}:${m.currency}:${m.toDate}`,
    title: `${m.artist}, ${m.city}: ${m.site} lowest listed price down ${Math.round(m.dropShare * 100)}%`,
    path: m.path,
    updated: m.capturedAt,
    summary:
      `${m.site}'s lowest listed price for ${m.artist} at ${m.venue || m.city}, ${m.city} on ${longDate(m.localDate)} ` +
      `was ${money(m.from, m.currency)} on ${longDate(m.fromDate)} and ${money(m.to, m.currency)} on ${longDate(m.toDate)} ` +
      `(checked ${m.capturedAt.slice(0, 16).replace("T", " ")} UTC). ` +
      `A listed-price snapshot from one site, not a checkout total, a forecast or a guarantee it is still available.`
  }));
}

/** One entry per artist per on-sale day, so a 21-date run reads as one item. */
export function onSaleEntries(events, now = Date.now()) {
  const calendar = deriveOnsaleCalendar(events, now);
  const entries = [];
  for (const [bucket, days] of [["recent", calendar.recent], ["upcoming", calendar.upcoming]]) {
    for (const { day, artists } of days) {
      for (const artist of artists) {
        const first = artist.shows[0];
        const n = artist.shows.length;
        const cities = [...new Set(artist.shows.map((s) => s.city).filter(Boolean))];
        const verb = bucket === "recent" ? "went on sale" : "goes on sale";
        const lines = artist.shows
          .slice(0, 8)
          .map((s) => `${s.city || s.venue} (${s.venue}), show ${longDate(trimmed(s.datetimeIso).slice(0, 10))}: ${onsaleWhen(s)}`)
          .join("; ");
        entries.push({
          id: `on-sale:${artist.artistSlug}:${day}`,
          title: `${artist.artistName}: public on-sale ${bucket === "recent" ? "opened" : "opens"} ${longDate(day)}${n > 1 ? ` (${n} dates)` : ""}`,
          path: `/artists/${artist.artistSlug}`,
          slug: artist.artistSlug,
          updated: first.onsaleAt,
          summary:
            `Ticketmaster lists a public on-sale that ${verb} ${onsaleWhen(first)} for ${n} ${n === 1 ? "date" : "dates"}` +
            `${cities.length ? ` in ${cities.slice(0, 4).join(", ")}${cities.length > 4 ? " and more" : ""}` : ""}. ` +
            `${lines}${n > 8 ? "; more on the artist page" : ""}. Times are the venue's local time, as Ticketmaster lists them.`
        });
      }
    }
  }
  return entries;
}

export function renderAtom({ origin, selfPath, title, subtitle, entries, now = Date.now() }) {
  const shown = entries.slice(0, MAX_ENTRIES);
  const past = shown.map((e) => Date.parse(e.updated)).filter((t) => Number.isFinite(t) && t <= now);
  const feedUpdated = new Date(past.length ? Math.max(...past) : now).toISOString();
  const body = shown
    .map((e) =>
      [
        "  <entry>",
        `    <id>${escapeXml(`tag:tourticketcompare.com,2026:${e.id}`)}</id>`,
        `    <title>${escapeXml(e.title)}</title>`,
        `    <link rel="alternate" type="text/html" href="${escapeXml(`${origin}${e.path}`)}" />`,
        `    <updated>${escapeXml(new Date(e.updated).toISOString())}</updated>`,
        `    <summary>${escapeXml(e.summary)}</summary>`,
        "  </entry>"
      ].join("\n")
    )
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <id>${escapeXml(`${origin}${selfPath}`)}</id>
  <title>${escapeXml(title)}</title>
  <subtitle>${escapeXml(subtitle)}</subtitle>
  <link rel="self" type="application/atom+xml" href="${escapeXml(`${origin}${selfPath}`)}" />
  <link rel="alternate" type="text/html" href="${escapeXml(origin)}" />
  <updated>${feedUpdated}</updated>
  <author><name>Tour Ticket Compare</name></author>
${body}
</feed>
`;
}

export function slugOf(value) {
  return slugify(trimmed(value));
}
