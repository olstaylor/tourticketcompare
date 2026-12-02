// @ts-check
// Tour price history (owner go 2026-12-02, Google recovery review backlog item 2):
// for an artist's upcoming dates, each ticket site's lowest listed price across
// those dates, one point per recorded day, read from provider_pricing_daily.
//
// Same rules as the per-event range (functions/_event-price-range.js):
//   - only approved numeric lanes, each in its own currency; nothing converted,
//     and sites are never merged into one line or compared with each other;
//   - the plausibility floor and the isolated-spike rule apply per date and site;
//   - a day's figure is `low_price_last`, the site's lowest listed price at its
//     last capture that day.
// One extra rule because a minimum across many dates magnifies any single bad
// reading: a date's price is dropped for that day when it sits below half the
// lowest OTHER site's price for the same date, day and currency (the stricter of
// the two live cross-site rules in functions/_price-outliers.js, applied
// everywhere). It only ever removes a point. It says nothing about when to buy.

import { MIN_PLAUSIBLE_LISTED_PRICE } from "./api/shows.js";
import { STRICT_LOW_RATIO, keepNonSpikeSql } from "./_price-outliers.js";
import { PRICE_RANGE_MIN_DAYS } from "./_event-price-range.js";

// How far back the chart reaches. Bounds the read; tracking began July 2026.
export const TOUR_HISTORY_DAYS = 180;
const MAX_POINTS = 400;

/**
 * @typedef {Object} TourPriceSeries
 * @property {number} low
 * @property {number} high
 * @property {number} days
 * @property {string} firstDay
 * @property {string} lastDay
 * @property {Array<{day: string, price: number, shows: number}>} points oldest first
 */

/**
 * @param {any} db D1 binding.
 * @param {string[]} eventIds the artist's upcoming dates.
 * @param {Array<{dbKey: string, approvedSource: string}>} lanes approved numeric lanes.
 * @param {{now?: number}} [options]
 * @returns {Promise<Map<string, Map<string, TourPriceSeries>>>} provider slug -> currency -> series.
 */
export async function fetchTourPriceHistory(db, eventIds, lanes, { now = Date.now() } = {}) {
  const index = new Map();
  const ids = [...new Set((eventIds || []).map((id) => String(id || "").trim()).filter(Boolean))];
  const laneList = (lanes || []).filter((lane) => lane?.dbKey && lane?.approvedSource);
  if (!db || typeof db.prepare !== "function" || !ids.length || !laneList.length) return index;

  const since = new Date(now - TOUR_HISTORY_DAYS * 86400000).toISOString().slice(0, 10);
  const pairs = laneList.map((_, i) => `(provider = ?${i * 2 + 3} AND source = ?${i * 2 + 4})`).join(" OR ");
  const bindings = [JSON.stringify(ids), since, ...laneList.flatMap((lane) => [lane.dbKey, lane.approvedSource])];
  const sql = `WITH base AS (
                 SELECT event_id, provider, source, currency, observed_date, low_price_last,
                        LAG(low_price_last) OVER s AS prev_price, LEAD(low_price_last) OVER s AS next_price
                 FROM provider_pricing_daily
                 WHERE event_id IN (SELECT value FROM json_each(?1)) AND observed_date >= ?2
                   AND low_price_last >= ${MIN_PLAUSIBLE_LISTED_PRICE} AND (${pairs})
                 WINDOW s AS (PARTITION BY event_id, provider, source, currency ORDER BY observed_date)
               ),
               clean AS (
                 SELECT * FROM base WHERE ${keepNonSpikeSql("low_price_last", "prev_price", "next_price")}
               ),
               ranked AS (
                 SELECT provider, currency, observed_date, low_price_last AS price,
                        COUNT(*) OVER d AS sites,
                        MIN(low_price_last) OVER d AS first_low,
                        NTH_VALUE(low_price_last, 2) OVER d2 AS second_low
                 FROM clean
                 WINDOW d AS (PARTITION BY event_id, currency, observed_date),
                        d2 AS (PARTITION BY event_id, currency, observed_date ORDER BY low_price_last
                               ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING)
               )
               SELECT provider, currency, observed_date, MIN(price) AS low, COUNT(*) AS shows
               FROM ranked
               WHERE NOT (sites > 1 AND price < ${STRICT_LOW_RATIO} * (CASE WHEN price = first_low THEN second_low ELSE first_low END))
               GROUP BY provider, currency, observed_date
               ORDER BY provider, currency, observed_date`;
  const result = await db.prepare(sql).bind(...bindings).all();
  for (const row of Array.isArray(result?.results) ? result.results : []) {
    const provider = String(row?.provider || "").trim();
    const currency = String(row?.currency || "").trim().toUpperCase();
    const day = String(row?.observed_date || "").trim();
    const price = Number(row?.low);
    if (!provider || !/^[A-Z]{3}$/.test(currency) || !/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(price) || price <= 0) continue;
    const byCurrency = index.get(provider) || new Map();
    const series = byCurrency.get(currency) || { low: price, high: price, days: 0, firstDay: day, lastDay: day, points: [] };
    if (series.points.length >= MAX_POINTS) continue;
    series.points.push({ day, price: Number(price.toFixed(2)), shows: Number(row?.shows) || 0 });
    series.low = Math.min(series.low, price);
    series.high = Math.max(series.high, price);
    series.days = series.points.length;
    series.lastDay = day;
    byCurrency.set(currency, series);
    index.set(provider, byCurrency);
  }
  return index;
}

/**
 * The sites to chart, in a fixed order that has nothing to do with commission:
 * site name A-Z, then currency. Series with fewer than PRICE_RANGE_MIN_DAYS
 * recorded days are left out.
 *
 * @param {Map<string, Map<string, TourPriceSeries>>} series
 * @param {Array<{provider: string, dbKey: string}>} lanes for display names
 * @returns {Array<TourPriceSeries & {provider: string, name: string, currency: string}>}
 */
export function deriveTourPriceHistory(series, lanes) {
  if (!(series instanceof Map) || !series.size) return [];
  const names = new Map((lanes || []).map((lane) => [String(lane?.dbKey || ""), String(lane?.provider || "")]));
  const out = [];
  for (const [provider, byCurrency] of series) {
    const name = names.get(provider);
    if (!name) continue;
    for (const [currency, s] of byCurrency) {
      if (!s || s.days < PRICE_RANGE_MIN_DAYS) continue;
      out.push({ ...s, provider, name, currency });
    }
  }
  return out.sort((a, b) => a.name.localeCompare(b.name) || a.currency.localeCompare(b.currency));
}
