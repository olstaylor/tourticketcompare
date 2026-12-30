// @ts-check
// The homepage's tour chart, popular tours and price-drop tickets (owner-
// approved design, 2026-12-27; site-wide roll-out asked for 2026-12-29).
//
// Pure data and selection. Every figure comes from the rows
// deriveCityDatePrices built or from derivePriceMovers, so it is one a page
// behind the link prints too. No outbound ticket link and no tracking here.

import { barScale } from "./_tour-nights.js";
import { cheapestAcrossDates } from "./_artist-city-prices.js";
import { PRICE_MOVERS_RULES } from "./_price-movers.js";

/** @typedef {import("./_artist-city-prices.js").CityPriceRow} CityPriceRow */

// Photos may appear on the homepage's popular tours only (owner, 2026-12-27);
// comparison pages stay without. Each needs a reusable licence and its credit
// on the page. Files: public/photos/<slug>.jpg and <slug>-sm.jpg, cropped.
const COMMONS = "https://commons.wikimedia.org/wiki/File:";
const CC = "https://creativecommons.org/";
export const HOME_TOUR_PHOTOS = Object.freeze([
  { slug: "harry-styles", by: "Wilnel José Verdú Guerrero", licence: "CC BY-SA 4.0", licenceUrl: `${CC}licenses/by-sa/4.0/`, page: `${COMMONS}Harry_Styles_(2026).jpg` },
  { slug: "bts", by: "Monbmon", licence: "CC BY-SA 4.0", licenceUrl: `${CC}licenses/by-sa/4.0/`, page: `${COMMONS}BTS_-_Permission_to_Dance_On_Stage_Las_Vegas_April_9_2022.jpg` },
  { slug: "olivia-rodrigo", by: "Raph_PH", licence: "CC BY 2.0", licenceUrl: `${CC}licenses/by/2.0/`, page: `${COMMONS}OlivaRO2150524_(63)_(53727618945).jpg` },
  { slug: "zach-bryan", by: "MAx Kermit", licence: "CC0", licenceUrl: `${CC}publicdomain/zero/1.0/`, page: `${COMMONS}Zach_Bryan_Melbourne.jpg` },
  { slug: "bruno-mars", by: "slgckgc", licence: "CC BY 2.0", licenceUrl: `${CC}licenses/by/2.0/`, page: `${COMMONS}Bruno_Mars_-_24K_Magic_Tour_(37320927992).jpg` },
  { slug: "morgan-wallen", by: "Spc. Robert Vicens", licence: "Public domain", licenceUrl: "", page: `${COMMONS}Morgan_Wallen_performing_at_Freedom_Fest_2019.jpg` }
]);

// A chart of fewer priced nights than this compares nothing worth a chart.
export const HOME_CHART_MIN_PRICED = 4;
// Price-drop tickets shown, one per artist.
export const HOME_DROPS = 4;
// The homepage reads price history for the highest-priority shows only: the
// price-drops page's whole-table read is far too heavy for this page. The days
// cover the oldest baseline the rules accept: the newest reading may be 30
// hours old, so up to two dates back, and its baseline 8 days before that.
export const HOME_DROP_READ = Object.freeze({
  topRank: 250,
  days: Math.ceil(PRICE_MOVERS_RULES.maxLatestAgeHours / 24) + Math.max(...PRICE_MOVERS_RULES.baseGapDays)
});

/**
 * What one tour's chart and card may state, or null when it has no dates.
 * `lead` is the artist page's own pick: the lowest of the nights' own lowest
 * prices, in the currency most nights are priced in.
 * @param {any[]} shows upcoming shows, soonest first
 * @param {CityPriceRow[]} rows
 */
export function homeTour(shows, rows) {
  if (!shows.length) return null;
  const pick = cheapestAcrossDates(rows)[0] || null;
  const rowById = new Map(rows.map((row) => [row.showId, row]));
  const scale = barScale(rows);
  const nights = shows.map((show) => {
    const row = rowById.get(String(show.id || ""));
    return { show, row, lane: row?.claim || null, height: scale.height(row), best: Boolean(pick && row && pick.row.showId === row.showId) };
  });
  const priced = nights.filter((night) => night.lane).length;
  const cuts = [...scale.caps].filter(([, value]) => value.cut).map(([currency, value]) => ({ currency, cap: value.cap }));
  return { nights, pick, priced, cuts, chart: Boolean(pick) && priced >= HOME_CHART_MIN_PRICED };
}

/**
 * The price drops to show: one per artist, biggest priority first.
 * @param {any[]} movers derivePriceMovers(...).movers
 */
export function homeDrops(movers) {
  const seen = new Set();
  const out = [];
  for (const item of Array.isArray(movers) ? movers : []) {
    if (seen.has(item.artistSlug)) continue;
    seen.add(item.artistSlug);
    out.push(item);
    if (out.length === HOME_DROPS) break;
  }
  return out;
}
