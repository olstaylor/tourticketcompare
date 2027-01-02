// The site's one vocabulary for prices and how fresh they are.
//
// Every price on the site is the same kind of thing: one ticket site's listed
// price for one date, captured when the site last checked it. Pages used to
// call that a "snapshot", a "current" price, a "recent" price and a "listed
// price" interchangeably, and restated the same caveats on every card
// (owner report, 2026-10-06). The rules now:
//
//   - The data is a "listed-price snapshot"; the figure on a button is a
//     "listed price". "Current" and "recent" are not used for prices: the
//     ticket site can move a price seconds after it was checked (owner
//     review, 2026-10-06).
//   - Freshness is "Checked <age>" on boards and buttons, with the absolute
//     capture time in the <time> element's datetime/title. Text that search
//     engines may quote (leads, FAQ answers) uses the absolute time instead,
//     because a relative age goes stale in a cached copy.
//   - The full caveat is said once per page, in PRICE_DISCLOSURE at the top of
//     the board; each card carries only "Checked <age>".
//
// public/app.js is a classic script and cannot import this module, so it
// mirrors these strings; scripts/price-wording.test.mjs fails if they drift.

/** The one per-page caveat, rendered in the money disclosure line. */
export const PRICE_DISCLOSURE =
  "Starting prices are recorded separately from each ticket site, in its source currency. Seats, ticket quantities and included fees may differ, so these are not like-for-like totals. Check the full order total, delivery and terms on the ticket site.";

/** Compact context above options; the full explanation remains expandable.
 *  "Set at checkout" added 2026-10-30 (owner-approved trust test from the
 *  SeatPick audit: fee surprises are the top complaint about rival sites). */
export const PRICE_SUMMARY = "Starting prices only. Seats and fees vary, and your final total is set at checkout on the ticket site.";

/** How this site makes money, stated the same way wherever ticket buttons show. */
export const MONEY_DISCLOSURE =
  "Some links earn Tour Ticket Compare a commission at no extra cost to you. The primary ticket site appears first, then marketplaces in alphabetical or reverse-alphabetical order, which varies by date. Commission does not determine the order.";

/** Under a card's "Lowest listed" line, after "Checked <age>". The per-card
 *  "fees not confirmed" was removed on 2026-12-19 (owner); the page-level
 *  caveat (PRICE_SUMMARY or the board's fee sentence) says it once instead. */
export const LOWEST_FEE_NOTE = "";

/** StubHub International's own event pages state their price with fees
 *  included (JSON-LD priceWithFees:true). The starting price we record is the
 *  seller's list price BEFORE fees: on 2026-12-21 the page default was 1.264 to
 *  1.287 times its own before-fee minimum on 17 of 17 US events checked
 *  (analysis/seller-landing-2026-12-21/report.md). 14-day test approved by the
 *  owner on 2026-12-21: say "before fees" beside every StubHub price, and only
 *  name StubHub the lowest when it still is with that uplift allowed for. The
 *  uplift is used for that comparison only; it is never displayed as a price.
 *  No ordering or link changes. Easy way back: set STUBHUB_FEE_TEST to false. */
export const STUBHUB_FEE_TEST = true;
export const STUBHUB_SLUG = "stubhub-international";
export const STUBHUB_FEE_FACTOR = 1.27;
export const STUBHUB_BEFORE_FEES = "price before fees";
export const LOWEST_FEE_NOTE_STUBHUB_INTERNATIONAL = "price before fees";
export const STUBHUB_FEE_NOTE =
  "StubHub prices are before fees, about 27% more on its site (21 Dec check).";

/** The note under a card's "Lowest listed" line for the seller named there. */
export function lowestFeeNote(providerSlug) {
  return providerSlug === STUBHUB_SLUG && STUBHUB_FEE_TEST ? LOWEST_FEE_NOTE_STUBHUB_INTERNATIONAL : LOWEST_FEE_NOTE;
}

/** The price used only to compare StubHub with sellers that show fees included. */
export function comparablePrice(providerSlug, price) {
  return providerSlug === STUBHUB_SLUG && STUBHUB_FEE_TEST ? price * STUBHUB_FEE_FACTOR : price;
}

/** Sellers whose displayed price is treated as including fees. Vivid Seats states
 *  "All prices are in USD and include fees" on its event pages (2026-12-21).
 *  TicketNetwork: owner checked one page by eye on 2026-12-21 (Pentatonix Inglewood
 *  $67.85, "includes all fees"; sample of one), plus 99% of stored prices being a
 *  whole-dollar figure x1.15 and averaging 1.01x Vivid. Not Ticket Liquidator or
 *  SeatGeek. No "includes fees" wording is shown for TicketNetwork. */
const FEES_INCLUDED_SLUGS = new Set(["vivid-seats", "ticketnetwork"]);

/**
 * The lane that may be called the lowest listed, or null when no seller can be
 * named safely. With no StubHub lane in the set this is the plain minimum. With
 * one, StubHub is compared with its before-fee price scaled up, and a seller
 * whose fee treatment is unknown (TicketNetwork and others) is never named
 * against it, because the claim would depend on fees we cannot see. A StubHub
 * win is safe either way: unknown fees can only raise the others.
 * @template {{ provider: string, price: number }} L
 * @param {L[]} lanes one currency only
 * @returns {L | null}
 */
export function pickLowestListed(lanes) {
  const list = Array.isArray(lanes) ? lanes.filter((lane) => Number.isFinite(lane?.price) && lane.price > 0) : [];
  if (!list.length) return null;
  const plain = list.reduce((low, lane) => (lane.price < low.price ? lane : low));
  if (!STUBHUB_FEE_TEST || !list.some((lane) => lane.provider === STUBHUB_SLUG) || list.length < 2) return plain;
  const winner = list.reduce((low, lane) => {
    const a = comparablePrice(lane.provider, lane.price);
    const b = comparablePrice(low.provider, low.price);
    return a < b || (a === b && low.provider === STUBHUB_SLUG) ? lane : low;
  });
  return winner.provider === STUBHUB_SLUG || FEES_INCLUDED_SLUGS.has(winner.provider) ? winner : null;
}

/** " (before fees)" after a quoted StubHub price, "" for every other seller.
 *  For prices printed outside the price cards, where space is tight: meta
 *  descriptions, titles, the widget. Shorter than STUBHUB_BEFORE_FEES to fit the
 *  160-character description budget. */
export function beforeFeesSuffix(providerSlug) {
  return providerSlug === STUBHUB_SLUG && STUBHUB_FEE_TEST ? " (before fees)" : "";
}

/** Vivid Seats' feed returns USD for every event, including UK and EU dates
 *  (audit 2026-11-30: 17 of 70 priority events, all USD), and gives no fee,
 *  quantity or checkout-currency field. Outside the US and Canada the card says
 *  so, and the Vivid price is not named "Lowest listed" against other sellers
 *  (owner-approved 2026-12-01). No ordering or link changes. */
export const VIVID_NON_US_NOTE =
  "Vivid Seats prices for this event are in USD. Fees, ticket quantity and the checkout currency are not confirmed, so do not compare them with other sellers' prices.";

const VIVID_US_BASIS_COUNTRIES = new Set(["us", "usa", "united states", "united states of america", "ca", "canada"]);

/** True when the show has a known country outside the US and Canada. */
export function vividNonUsBasis(country) {
  const value = String(country || "").trim().toLowerCase();
  return Boolean(value) && !VIVID_US_BASIS_COUNTRIES.has(value);
}

/** A card or row whose price lanes were checked and none had a price. */
export const NO_PRICE_NOTE = "No listed price yet.";

/** The toggle that opens a card's recorded price history. */
export const PRICE_HISTORY_LABEL = "Show price history";

// "Cheapest" (owner decision, 2026-10-17: the old blanket ban is lifted;
// 2026-10-30: "lowest price", "best price" and "best deal" are allowed on the
// same terms, and the cheapest across an artist's dates may be named).
// The word is allowed wherever it describes what the page actually shows: the
// lowest of the listed prices the site captured for one show, with each
// site's name and capture time beside it. Two rules keep it true:
//
//   - A cross-site "cheapest" needs at least two ticket sites with a fresh
//     listed price for the same show; one site's figure is only that site's
//     lowest listing, never "the cheapest".
//   - No blanket promise. The site never sees the whole market, so copy may
//     not claim the cheapest tickets anywhere, guaranteed, or that the site
//     always finds them, and no price guarantee. UNSUPPORTED_CHEAPEST_CLAIM is
//     the build check for that, shared by the smoke suite, the blog and guide
//     builders and the AI blog drafter.

/** The label for the lowest of two or more sites' listed prices for one show. */
export function cheapestListedPriceLabel(pricedSiteCount) {
  if (!(pricedSiteCount >= 2)) return "";
  return `Cheapest listed price of the ${pricedSiteCount} ticket sites checked`;
}

/** Blanket cheapest / lowest / best-price promises the site's data can never support. */
const CHEAP_WORD = String.raw`(?:cheapest|lowest(?:\s+prices?)?|best\s+(?:prices?|deals?))`;
export const UNSUPPORTED_CHEAPEST_CLAIM = new RegExp(
  [
    // "guaranteed cheapest", "always the cheapest", "guaranteed lowest price"
    String.raw`\b(?:guaranteed|guarantee|always|absolute(?:ly)?|truly)\s+(?:the\s+)?${CHEAP_WORD}\b`,
    // "cheapest tickets anywhere / online / on the market", "lowest price guaranteed"
    String.raw`\b${CHEAP_WORD}\b(?:\s+[\w'-]+){0,3}?\s+(?:anywhere|online|guaranteed|on\s+the\s+(?:web|internet|market)|in\s+the\s+(?:market|world))\b`,
    // "best price guarantee", "lowest price promise", "price match"
    String.raw`\b(?:best|lowest)\s+price\s+(?:guarantee|promise)|\bprice[\s-]+match(?:ing|ed)?\b`,
    // "we find the cheapest", "Tour Ticket Compare finds you the best price"
    String.raw`\b(?:we|tour\s*ticket\s*compare|this\s+site|the\s+site)\s+(?:always\s+|will\s+)?(?:finds?|gets?|shows?|has|have|offers?|sells?)\s+(?:you\s+)?(?:the\s+)?${CHEAP_WORD}\b`
  ].join("|"),
  "i"
);

/** "under an hour ago", "5 hours ago", "3 days ago". */
export function relativeCheckAge(fetchedAt, now = Date.now()) {
  const captured = Date.parse(String(fetchedAt || ""));
  if (!Number.isFinite(captured)) return "recently";
  const minutes = Math.max(0, Math.round((now - captured) / 60000));
  if (minutes < 60) return "under an hour ago";
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

/** One shared check age for a card's priced lanes: "1 hour ago", or "1 to 3 hours ago" when
 *  they differ. Keep in sync with checkAgeRange in public/app.js. */
export function checkAgeRange(fetchedAts, now = Date.now()) {
  const times = fetchedAts.map((value) => Date.parse(String(value || ""))).filter(Number.isFinite);
  if (!times.length) return "recently";
  const newest = relativeCheckAge(new Date(Math.max(...times)).toISOString(), now);
  const oldest = relativeCheckAge(new Date(Math.min(...times)).toISOString(), now);
  if (newest === oldest) return oldest;
  const a = /^(\d+) (hours?|days?) ago$/.exec(newest);
  const b = /^(\d+) (hours?|days?) ago$/.exec(oldest);
  if (a && b && a[2].replace(/s$/, "") === b[2].replace(/s$/, "")) return `${a[1]} to ${oldest}`;
  return `${newest.replace(/ ago$/, "")} to ${oldest}`;
}

/** How old a lane's expired snapshot may be and still show as "last seen".
 *  Keep in sync with LAST_SEEN_MAX_DAYS in functions/api/shows.js. */
export const LAST_SEEN_MAX_DAYS = 7;

/** The tail on a "last seen" note: an expired figure is history, not a price. */
export const LAST_SEEN_TAIL = "Not checked since, so it may have changed. Check the ticket site for today's price.";

/** "Last seen USD 62 at Vivid Seats on 24 Oct. <tail>" for a card with no
 *  fresh price but one or more expired snapshots under LAST_SEEN_MAX_DAYS old.
 *  Each figure keeps its own site and date; they are never compared. */
export function lastSeenNote(entries) {
  const parts = entries.map((entry) => `${entry.amount} at ${entry.name} on ${entry.date}`);
  if (!parts.length) return "";
  const joined = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}` : parts[0];
  return `Last seen ${joined}. ${LAST_SEEN_TAIL}`;
}

/** "24 Oct" in UTC, the date a last-seen figure was captured. */
export function lastSeenDate(observedAt) {
  const at = Date.parse(String(observedAt || ""));
  if (!Number.isFinite(at)) return "";
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(at));
}

/** A checked card with no price, naming the lanes checked and when. */
export function noPriceAtLastCheck(laneNames, when) {
  return `No listed price from ${laneNames} at the last check (${when}).`;
}
