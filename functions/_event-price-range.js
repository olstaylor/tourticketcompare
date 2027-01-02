// @ts-check
// Richer event pages (pilot owner go 2026-10-23; widened to every live show 2026-11-22): the span of one show's listed
// prices per ticket site since tracking began, read from provider_pricing_daily.
//
// provider_pricing_daily keeps one row per event x site x source x currency x
// UTC day and is never pruned, so unlike provider_pricing_history it can answer
// "how has this date's listed price ranged since we started watching". Each
// day's figure used here is `low_price_last`: the site's lowest listed price at
// its last capture of that day, a figure someone could actually have seen.
//
// Same rules as the other recorded-price surfaces:
//   - only lanes already passing the live display gate contribute (the caller
//     hands in `deriveCityDatePrices` lanes), in that lane's own currency;
//   - the plausibility floor and the isolated-spike rule apply on read
//     (functions/_price-outliers.js), so a one-day feed glitch can't set an end
//     of the range;
//   - nothing is converted or compared across currencies;
//   - the result carries site, currency and the days it spans. It says nothing
//     about when to buy.

import { MIN_PLAUSIBLE_LISTED_PRICE } from "./api/shows.js";
import { keepNonSpikeSql } from "./_price-outliers.js";
import { pickLowestListed } from "./_price-wording.js";

// A range over fewer tracked days is a couple of readings, not a span.
export const PRICE_RANGE_MIN_DAYS = 7;

/**
 * @typedef {Object} PriceRangeSeries
 * @property {number} low
 * @property {number} high
 * @property {number} days
 * @property {string} firstDay YYYY-MM-DD
 * @property {string} lastDay  YYYY-MM-DD
 * @property {Array<{day: string, price: number}>} [points] one recorded point per tracked day, oldest first
 */

/**
 * One event's per-site daily-close range.
 *
 * @param {any} db D1 binding.
 * @param {string} eventId
 * @param {Array<{dbKey: string, approvedSource: string}>} lanes Approved numeric lanes.
 * @returns {Promise<Map<string, Map<string, PriceRangeSeries>>>} provider slug -> currency -> series.
 */
export async function fetchEventPriceRange(db, eventId, lanes) {
  const index = new Map();
  const id = String(eventId || "").trim();
  const laneList = (lanes || []).filter((lane) => lane?.dbKey && lane?.approvedSource);
  if (!db || typeof db.prepare !== "function" || !id || !laneList.length) return index;

  const pairs = laneList.map((_, i) => `(provider = ?${i * 2 + 2} AND source = ?${i * 2 + 3})`).join(" OR ");
  const bindings = [id, ...laneList.flatMap((lane) => [lane.dbKey, lane.approvedSource])];
  const sql = `SELECT provider, currency, MIN(low_price_last) AS low, MAX(low_price_last) AS high,
                      COUNT(*) AS days, MIN(observed_date) AS first_day, MAX(observed_date) AS last_day
               FROM (
                 SELECT provider, source, currency, observed_date, low_price_last,
                        LAG(low_price_last) OVER s AS prev_price, LEAD(low_price_last) OVER s AS next_price
                 FROM provider_pricing_daily
                 WHERE event_id = ?1 AND low_price_last >= ${MIN_PLAUSIBLE_LISTED_PRICE} AND (${pairs})
                 WINDOW s AS (PARTITION BY provider, source, currency ORDER BY observed_date)
               )
               WHERE ${keepNonSpikeSql("low_price_last", "prev_price", "next_price")}
               GROUP BY provider, currency`;
  const result = await db.prepare(sql).bind(...bindings).all();
  for (const row of Array.isArray(result?.results) ? result.results : []) {
    const provider = String(row?.provider || "").trim();
    const currency = String(row?.currency || "").trim().toUpperCase();
    const low = Number(row?.low);
    const high = Number(row?.high);
    const days = Number(row?.days);
    if (!provider || !/^[A-Z]{3}$/.test(currency) || !Number.isFinite(low) || !Number.isFinite(high) || !(days > 0)) continue;
    const byCurrency = index.get(provider) || new Map();
    byCurrency.set(currency, { low, high, days, firstDay: String(row.first_day || ""), lastDay: String(row.last_day || ""), points: [] });
    index.set(provider, byCurrency);
  }
  if (!index.size) return index;

  // The same recorded days, for the chart. Same lanes, same plausibility floor
  // and isolated-spike rule as the range above, so the chart can never show a
  // point the range excluded. One row per recorded day; nothing is filled in.
  const pointsSql = `SELECT provider, currency, observed_date, low_price_last
               FROM (
                 SELECT provider, source, currency, observed_date, low_price_last,
                        LAG(low_price_last) OVER s AS prev_price, LEAD(low_price_last) OVER s AS next_price
                 FROM provider_pricing_daily
                 WHERE event_id = ?1 AND low_price_last >= ${MIN_PLAUSIBLE_LISTED_PRICE} AND (${pairs})
                 WINDOW s AS (PARTITION BY provider, source, currency ORDER BY observed_date)
               )
               WHERE ${keepNonSpikeSql("low_price_last", "prev_price", "next_price")}
               ORDER BY provider, currency, observed_date`;
  try {
    const pointResult = await db.prepare(pointsSql).bind(...bindings).all();
    for (const row of Array.isArray(pointResult?.results) ? pointResult.results : []) {
      const series = index.get(String(row?.provider || "").trim())?.get(String(row?.currency || "").trim().toUpperCase());
      const price = Number(row?.low_price_last);
      const day = String(row?.observed_date || "").trim();
      if (!series?.points || !Number.isFinite(price) || !/^\d{4}-\d{2}-\d{2}$/.test(day) || series.points.length >= 400) continue;
      series.points.push({ day, price: Number(price.toFixed(2)) });
    }
  } catch {
    // The range text stands on its own; a failed points read just means no chart.
  }
  return index;
}

// A gap longer than this between two recorded days is drawn as a break, never a
// joined line: a missing day is a collection gap, not a price.
const CHART_GAP_DAYS = 3;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * An inline SVG line chart of one site's recorded daily lowest listed price.
 * No text inside the SVG (the caption states the figures). X is real time, so
 * uneven spacing shows as uneven spacing; runs separated by more than
 * CHART_GAP_DAYS recorded-day gaps are separate segments. Returns "" when
 * there are fewer than PRICE_RANGE_MIN_DAYS recorded days.
 *
 * @param {Array<{day: string, price: number}>} points oldest first
 * @param {string} label accessible description
 * @returns {string}
 */
export function renderPriceChartSvg(points, label, minPoints = PRICE_RANGE_MIN_DAYS) {
  const series = (Array.isArray(points) ? points : []).filter((p) => p && Number.isFinite(p.price) && Number.isFinite(Date.parse(`${p.day}T00:00:00Z`)));
  if (series.length < minPoints) return "";
  const times = series.map((p) => Date.parse(`${p.day}T00:00:00Z`));
  const t0 = times[0];
  const span = times[times.length - 1] - t0;
  if (!(span > 0)) return "";
  const prices = series.map((p) => p.price);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const width = 320;
  const height = 112;
  const padX = 8;
  const padY = 10;
  const x = (t) => padX + ((width - 2 * padX) * (t - t0)) / span;
  const y = (price) => (max > min ? padY + (height - 2 * padY) * (1 - (price - min) / (max - min)) : height / 2);
  const runs = [];
  let run = [];
  series.forEach((p, i) => {
    if (run.length && times[i] - times[i - 1] > CHART_GAP_DAYS * DAY_MS) {
      runs.push(run);
      run = [];
    }
    run.push([x(times[i]), y(p.price)]);
  });
  runs.push(run);
  // Faint guides at the highest and lowest recorded price (labelled in HTML
  // beside the chart), then each run as a line, then a dot on every recorded
  // day so a day with no check shows as a gap, never as an invented point.
  const guides = [padY, height - padY]
    .filter((gy, i) => max > min || i === 0)
    .map((gy) => `<line class="price-chart-grid" x1="${padX}" x2="${width - padX}" y1="${gy}" y2="${gy}"/>`)
    .join("");
  const lines = runs
    .map((r) => (r.length > 1 ? `<polyline class="price-history-spark-line" fill="none" stroke-linejoin="round" points="${r.map(([px, py]) => `${px.toFixed(1)},${py.toFixed(1)}`).join(" ")}"/>` : ""))
    .join("");
  const lastRun = runs[runs.length - 1];
  const [lx, ly] = lastRun[lastRun.length - 1];
  const dots = runs
    .flat()
    .slice(0, -1)
    .filter((_, i, all) => all.length <= 60 || i % Math.ceil(all.length / 60) === 0)
    .map(([px, py]) => `<circle class="price-chart-point" cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="2"/>`)
    .join("");
  const safeLabel = String(label || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  return `<svg class="price-history-spark price-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="${safeLabel}">${guides}${lines}${dots}<circle class="price-history-spark-dot" cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="4"/></svg>`;
}

// The marker on a show page covers this many days of one seller's own prices.
export const PRICE_GAUGE_DAYS = 30;

/**
 * Where a seller's current price sits between its own lowest and highest listed
 * price over the last 30 days. Null when fewer than PRICE_RANGE_MIN_DAYS days
 * were recorded in that window or the price has not moved.
 *
 * @param {{provider: string, price: number, currency: string}|null} lane
 * @param {{sites: PriceRangeSite[]}|null} range from deriveEventPriceRange
 * @param {number} [now]
 */
export function derivePriceGauge(lane, range, now = Date.now()) {
  const site = lane && range?.sites.find((entry) => entry.provider === lane.provider && entry.currency === lane.currency);
  if (!site || !lane) return null;
  const from = new Date(now - PRICE_GAUGE_DAYS * DAY_MS).toISOString().slice(0, 10);
  const points = (site.points || []).filter((point) => point.day >= from);
  if (points.length < PRICE_RANGE_MIN_DAYS) return null;
  const prices = [...points.map((point) => point.price), lane.price];
  const low = Math.min(...prices);
  const high = Math.max(...prices);
  if (!(high > low)) return null;
  const firstDay = points[0].day;
  const days = Math.min(PRICE_GAUGE_DAYS, Math.max(1, Math.round((now - Date.parse(`${firstDay}T00:00:00Z`)) / DAY_MS)));
  return { low, high, position: (lane.price - low) / (high - low), firstDay, days };
}

/**
 * @typedef {Object} PriceRangeSite
 * @property {string} provider
 * @property {string} name
 * @property {string} currency
 * @property {number} low
 * @property {number} high
 * @property {number} days
 * @property {string} firstDay
 * @property {string} lastDay
 * @property {Array<{day: string, price: number}>} [points]
 */

/**
 * The per-site ranges to state, and the spread across sites right now.
 *
 * `lanes` are the show's currently displayable lanes ({provider, name, price,
 * currency}) as deriveCityDatePrices produces them. A lane with fewer than
 * PRICE_RANGE_MIN_DAYS tracked days is left out. The live price is folded into
 * its own site's range so the range can never exclude the figure on the button
 * beside it.
 *
 * The spread needs two or more of those sites in one currency, and states the
 * lowest and highest of their current listed prices.
 *
 * @param {Array<{provider: string, name: string, price: number, currency: string}>} lanes
 * @param {Map<string, Map<string, PriceRangeSeries>>} series
 * @returns {{sites: PriceRangeSite[], overall: null|{low: PriceRangeSite, high: PriceRangeSite, currency: string}, spread: null|{currency: string, lowest: {name: string, price: number}, highest: {name: string, price: number}, gap: number}}|null}
 */
export function deriveEventPriceRange(lanes, series) {
  const eligible = Array.isArray(lanes) ? lanes.filter(Boolean) : [];
  if (!eligible.length || !(series instanceof Map)) return null;

  /** @type {PriceRangeSite[]} */
  const sites = [];
  for (const lane of eligible) {
    const currency = String(lane.currency || "").trim().toUpperCase();
    const recorded = series.get(String(lane.provider || "").trim())?.get(currency);
    const price = Number(lane.price);
    if (!recorded || recorded.days < PRICE_RANGE_MIN_DAYS || !Number.isFinite(price)) continue;
    sites.push({
      provider: String(lane.provider),
      name: String(lane.name || "").trim(),
      currency,
      low: Math.min(recorded.low, price),
      high: Math.max(recorded.high, price),
      days: recorded.days,
      firstDay: recorded.firstDay,
      lastDay: recorded.lastDay,
      points: recorded.points || []
    });
  }
  if (!sites.length) return null;

  // One currency only for the cross-site statements.
  const currencies = [...new Set(sites.map((site) => site.currency))];
  const overall = currencies.length === 1 && sites.length > 1
    ? {
        currency: currencies[0],
        low: sites.reduce((best, site) => (site.low < best.low ? site : best)),
        high: sites.reduce((best, site) => (site.high > best.high ? site : best))
      }
    : null;

  const priced = eligible
    .filter((lane) => Number.isFinite(Number(lane.price)))
    .map((lane) => ({ name: String(lane.name || "").trim(), price: Number(lane.price), currency: String(lane.currency || "").trim().toUpperCase() }));
  const priceCurrencies = [...new Set(priced.map((lane) => lane.currency))];
  let spread = null;
  if (priced.length > 1 && priceCurrencies.length === 1) {
    const sorted = [...priced].sort((a, b) => a.price - b.price);
    const lowest = sorted[0];
    const highest = sorted[sorted.length - 1];
    if (highest.price > lowest.price) {
      spread = {
        currency: priceCurrencies[0],
        lowest: { name: lowest.name, price: lowest.price },
        highest: { name: highest.name, price: highest.price },
        gap: Math.round((highest.price - lowest.price) * 100) / 100
      };
    }
  }
  return { sites, overall, spread };
}

/**
 * One "lowest listed across sites" series for a single event: per recorded day,
 * the lowest of the sites' lowest listed prices, in one currency. A day counts
 * only when EVERY site in that currency has a recorded point for it, so the
 * line never moves just because a site appeared or dropped out. Needs two or
 * more sites in the currency and at least PRICE_RANGE_MIN_DAYS such days.
 * Nothing is converted; each point names the site that set it.
 *
 * Which site is lowest on a day is decided by pickLowestListed, the same rule
 * as the price at the top of the page, so StubHub's before-fee price is not
 * named under a seller whose price includes fees. A day with no seller that can
 * be named safely has no point.
 *
 * `live` is the lane the page itself names as lowest right now. It is the last
 * point of the line, so the chart's "Now" is always the page's own figure. With
 * no such lane, or one that is not among the charted sites, there is no line.
 * @param {PriceRangeSite[]} sites
 * @param {{provider: string, price: number, currency: string, fetchedAt: string}|null} [live]
 *   omit for the recorded days alone
 * @returns {null|{name: string, currency: string, points: Array<{day: string, price: number, by: string, provider: string}>, sites: string[], days: number, low: number, high: number, firstDay: string, lastDay: string}}
 */
export function deriveLowestAcrossSites(sites, live) {
  const list = Array.isArray(sites) ? sites.filter((site) => site && Array.isArray(site.points) && site.points.length) : [];
  const byCurrency = new Map();
  for (const site of list) {
    if (!byCurrency.has(site.currency)) byCurrency.set(site.currency, []);
    byCurrency.get(site.currency).push(site);
  }
  // Only a single-currency group is charted as one line.
  if (byCurrency.size !== 1) return null;
  const [currency, group] = [...byCurrency.entries()][0];
  if (group.length < 2) return null;
  const perDay = new Map();
  for (const site of group) {
    for (const point of site.points) {
      if (!perDay.has(point.day)) perDay.set(point.day, []);
      perDay.get(point.day).push({ by: site.name, provider: site.provider, price: point.price });
    }
  }
  const points = [];
  for (const day of [...perDay.keys()].sort()) {
    const entries = perDay.get(day);
    if (entries.length !== group.length) continue;
    const best = pickLowestListed(entries);
    if (best) points.push({ day, price: best.price, by: best.by, provider: best.provider });
  }
  if (live !== undefined) {
    const site = group.find((candidate) => candidate.provider === live?.provider);
    const price = Number(live?.price);
    const day = String(live?.fetchedAt || "").slice(0, 10);
    if (!site || !Number.isFinite(price) || String(live?.currency || "").toUpperCase() !== currency || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
    while (points.length && points[points.length - 1].day >= day) points.pop();
    points.push({ day, price, by: site.name, provider: site.provider });
  }
  if (points.length < PRICE_RANGE_MIN_DAYS) return null;
  const prices = points.map((point) => point.price);
  return {
    name: "Lowest across sites",
    currency,
    points,
    sites: group.map((site) => site.name),
    days: points.length,
    low: Math.min(...prices),
    high: Math.max(...prices),
    firstDay: points[0].day,
    lastDay: points[points.length - 1].day
  };
}
