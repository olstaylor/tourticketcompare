// "Which night is cheapest?" for a long run of dates in one city.
//
// A run of more than six dates (a residency such as a Sphere run) shows only a
// short quick table above its date cards. In date order that table shows the
// first five nights, which answers "what is on first" and not "which night is
// cheapest". This picks the five cheapest nights instead, lowest first, from the
// same rows and the same price rules the Cheapest box uses, so the table and the
// box can never disagree about which night is cheapest.
//
// Pure: no I/O. The page still lists every date below; nothing is removed, and
// no seller is named cheaper than another (each figure is that night's own
// lowest listed price and StubHub's before-fees price is only ever compared
// through comparablePrice, the same adjustment the rest of the site uses).

import { comparablePrice } from "./_price-wording.js";

export const CHEAPEST_NIGHTS_MIN_DATES = 7;
export const CHEAPEST_NIGHTS_LIMIT = 5;
export const CHEAPEST_NIGHTS_MIN_MULTI_SELLER_DATES = 3;

/**
 * @param {Array<{ checked?: boolean, currency?: string, lowest?: any, claim?: any, comparedCount?: number, datetimeISO?: string }>} rows
 * @param {{ limit?: number }} [options]
 * @returns {{ rows: any[], currency: string, pricedDates: number } | null}
 */
export function cheapestNightsFirst(rows, { limit = CHEAPEST_NIGHTS_LIMIT } = {}) {
  const list = Array.isArray(rows) ? rows : [];
  if (list.length < CHEAPEST_NIGHTS_MIN_DATES) return null;
  const priced = [];
  for (const row of list) {
    const lane = "claim" in row ? row.claim : row.lowest;
    if (!lane || !row.checked || !row.lowest) continue;
    priced.push({ row, lane });
  }
  // One currency only: prices in different currencies are never ranked together.
  if (new Set(priced.map(({ row }) => row.currency)).size !== 1) return null;
  if (priced.length < limit) return null;
  // Real comparison data: several nights where at least two sellers are priced.
  const multiSeller = priced.filter(({ row }) => (row.comparedCount || 0) >= 2).length;
  if (multiSeller < CHEAPEST_NIGHTS_MIN_MULTI_SELLER_DATES) return null;
  const ranked = priced
    .map((entry) => ({ ...entry, key: comparablePrice(entry.lane.provider, entry.lane.price) }))
    .sort((a, b) => a.key - b.key || String(a.row.datetimeISO).localeCompare(String(b.row.datetimeISO)))
    .slice(0, limit)
    .map(({ row }) => row);
  return { rows: ranked, currency: priced[0].row.currency, pricedDates: priced.length };
}
