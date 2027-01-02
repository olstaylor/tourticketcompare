// @ts-check
// The artist page's "Every night, by city" list: grouping, the figure each
// closed row may state, and the height of its price bars. Pure functions, no
// env or D1, so scripts/tour-nights.test.mjs can check them on fixtures.
//
// Prices come in as the rows deriveCityDatePrices already built, so a figure
// here is always one a button on the same night prints. A night or a city only
// states a price that pickLowestListed allows (StubHub compared with its fees
// allowed for, never against a seller whose fees are unknown); otherwise the
// row says to compare and gives no figure.

import { pickLowestListed } from "./_price-wording.js";

/** @typedef {import("./_artist-city-prices.js").CityPriceRow} CityPriceRow */

const fold = (value) => String(value || "").trim().toLowerCase();

/**
 * Consecutive or not, every night at one venue in one city is one group, in
 * the order the shows arrive (soonest first).
 * @param {any[]} shows
 * @returns {{ city: string, venue: string, country: string, shows: any[] }[]}
 */
export function groupNights(shows) {
  const groups = new Map();
  for (const show of Array.isArray(shows) ? shows : []) {
    const key = [show.city, show.venue, show.country].map(fold).join("|");
    // A show with no city or venue on record stands alone rather than being
    // merged with another unknown place.
    const id = fold(show.city) || fold(show.venue) ? key : `show:${show.id}`;
    if (!groups.has(id)) groups.set(id, { city: String(show.city || "").trim(), venue: String(show.venue || "").trim(), country: String(show.country || "").trim(), shows: [] });
    groups.get(id).shows.push(show);
  }
  return [...groups.values()];
}

/** The figure one night's row may state, or null.
 * @param {CityPriceRow|undefined|null} row */
export function nightPrice(row) {
  return row?.claim || null;
}

/**
 * The lowest night of a set, or null when nothing can be named: no priced
 * night, more than one currency, or a priced night whose own lowest cannot be
 * named (the city's lowest could be that one).
 * @param {(CityPriceRow|undefined|null)[]} rows
 */
export function lowestNight(rows) {
  const priced = rows.filter((row) => row && row.lanes.length);
  if (!priced.length || priced.some((row) => !row?.claim)) return null;
  if (new Set(priced.map((row) => row?.currency)).size !== 1) return null;
  // Vivid Seats outside the US and Canada is not ranked against other sellers.
  const vividOnly = priced.filter((row) => row?.vividOnly).length;
  if (vividOnly && vividOnly < priced.length) return null;
  return pickLowestListed(priced.map((row) => {
    const lane = /** @type {any} */ (row).claim;
    return { provider: lane.provider, price: lane.price, lane, row };
  }));
}

// One very dear night would flatten every other bar, so bars stop at this many
// times the middle price and the page says so.
const BAR_CAP = 2.5;

/**
 * Bar heights (0 to 1) per currency: prices are never drawn on one scale
 * across currencies.
 * @param {(CityPriceRow|undefined|null)[]} rows
 */
export function barScale(rows) {
  /** @type {Map<string, number[]>} */
  const byCurrency = new Map();
  for (const row of rows) {
    const lane = nightPrice(row);
    if (!lane) continue;
    if (!byCurrency.has(lane.currency)) byCurrency.set(lane.currency, []);
    byCurrency.get(lane.currency)?.push(lane.price);
  }
  const caps = new Map();
  for (const [currency, prices] of byCurrency) {
    prices.sort((a, b) => a - b);
    const top = prices[prices.length - 1];
    const cap = Math.min(top, prices[prices.length >> 1] * BAR_CAP);
    caps.set(currency, { cap, cut: top > cap });
  }
  return {
    caps,
    /** @param {CityPriceRow|undefined|null} row */
    height(row) {
      const lane = nightPrice(row);
      if (!lane) return 0;
      return Math.max(0.06, Math.min(1, lane.price / caps.get(lane.currency).cap));
    }
  };
}
