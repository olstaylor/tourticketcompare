// Monthly US Tour Price Index: how the typical lowest listed resale price of the
// biggest tracked US tours changed over about 30 days.
//
// It reuses the tour league's per-date rule (scripts/lib/tour-league.mjs): one
// figure per upcoming US date, the lowest plausible reading among the three
// price sites, USD as listed, never converted. The Index takes that figure at
// two readings about 30 days apart and keeps only the dates that qualify at
// both, so the same dates are compared with themselves and a tour's mix of
// dates cannot move the result.
//
// What it never does: compare sites, claim a fee-inclusive price, name a
// cheapest site, convert currency, or say where prices are heading.
// Pure: callers pass every input, including `now`.

import { percentile, tourLeagueDateFigures, tourLeagueSql } from "./tour-league.mjs";

// Each monthly edition has its own permanent URL, /blog/tour-price-index-<month>-<year>.
// A published edition is never rewritten, so a citation always points at the
// figures that were published.
export const PRICE_INDEX_SLUG_PREFIX = "tour-price-index";
const SLUG_MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
export function priceIndexSlug(asOf) {
  const [y, m] = String(asOf).split("-").map(Number);
  return `${PRICE_INDEX_SLUG_PREFIX}-${SLUG_MONTHS[m - 1]}-${y}`;
}

export const PRICE_INDEX_GATE = {
  // The earlier reading is this many days before the newer one.
  baseOffsetDays: 30,
  minDatesPerTour: 6,
  minTours: 12,
  minMatchedDates: 500,
  // No tour may be more than this share of the matched dates.
  maxTourShare: 0.1,
  // A reading's last capture may be at most this old; an unchanged price is
  // carried forward by the rollup, so older than this is not evidence it still stands.
  maxObservationAgeDays: 45,
  tableSize: 15,
  moverSize: 5
};

// A change inside this band reads as "about the same".
export const PRICE_INDEX_BAND = 0.02;

// The league query with an upper bound: the earlier reading must be the newest
// one on or before its own date, never a later one.
export function priceIndexSql(asOf) {
  const sql = tourLeagueSql(asOf).replace(
    "MIN(p.low_price_last) price",
    "MIN(p.low_price_last) price, MAX(p.observations) observations, MAX(p.last_observed_at) last_observed_at"
  );
  if (!sql.includes("MAX(p.last_observed_at)")) throw new Error("priceIndexSql: the league query changed; add the observation columns again");
  const lower = `observed_date >= date('${asOf}','-2 day')`;
  if (!sql.includes(lower)) throw new Error("priceIndexSql: the league query changed; add the as-of upper bound again");
  return sql.replace(lower, `${lower} AND observed_date <= date('${asOf}')`);
}

export function priceIndexBaseDate(asOf) {
  const ms = Date.parse(`${asOf}T00:00:00Z`) - PRICE_INDEX_GATE.baseOffsetDays * 86400000;
  return new Date(ms).toISOString().slice(0, 10);
}

const sortedNums = (values) => [...values].sort((a, b) => a - b);
const median = (values) => percentile(sortedNums(values), 0.5);
const round1 = (value) => Math.round(value * 10) / 10;
// Round away float noise so an exact +/-2% move (100 -> 102) reads as about the same.
const settled = (change) => Math.round(change * 1e6) / 1e6;
const isLower = (change) => settled(change) < -PRICE_INDEX_BAND;
const isHigher = (change) => settled(change) > PRICE_INDEX_BAND;

/**
 * @param {any[]} nowRows TOUR_LEAGUE_SQL rows at the as-of date.
 * @param {any[]} baseRows TOUR_LEAGUE_SQL rows 30 days earlier.
 * @param {any[]} events events.json records.
 * @param {any[]} artists artists.json records.
 * @param {{ now: number }} options
 */
export function buildPriceIndexFigures(nowRows, baseRows, events, artists, { now }) {
  const current = tourLeagueDateFigures(nowRows, events, artists, { now, maxObservationAgeDays: PRICE_INDEX_GATE.maxObservationAgeDays });
  const baseNow = now - PRICE_INDEX_GATE.baseOffsetDays * 86400000;
  const earlier = tourLeagueDateFigures(baseRows, events, artists, { now: baseNow, maxObservationAgeDays: PRICE_INDEX_GATE.maxObservationAgeDays });

  const matched = [];
  for (const [id, date] of current.dates) {
    const before = earlier.dates.get(id);
    if (!before || before.slug !== date.slug) continue;
    // Same sellers at both readings: only sites with a plausible price at both ends.
    const common = Object.keys(date.sites).filter((site) => site in before.sites);
    const constant = common.length
      ? Math.min(...common.map((site) => date.sites[site])) / Math.min(...common.map((site) => before.sites[site])) - 1
      : null;
    const sameSellers = common.length === Object.keys(date.sites).length && common.length === Object.keys(before.sites).length;
    matched.push({ ...date, then: before.figure, now: date.figure, change: date.figure / before.figure - 1, constant, sameSellers, carriedThen: before.carried, carriedNow: date.carried });
  }

  const tours = new Map();
  for (const date of matched) {
    if (!tours.has(date.slug)) tours.set(date.slug, { slug: date.slug, tourNames: new Map(), dates: [] });
    const tour = tours.get(date.slug);
    tour.dates.push(date);
    if (date.tourName) tour.tourNames.set(date.tourName, (tour.tourNames.get(date.tourName) || 0) + 1);
  }

  const listed = [...tours.values()]
    .filter((tour) => tour.dates.length >= PRICE_INDEX_GATE.minDatesPerTour)
    .map((tour) => {
      const tourName = [...tour.tourNames.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] || "";
      const medianThen = median(tour.dates.map((d) => d.then));
      const medianNow = median(tour.dates.map((d) => d.now));
      return {
        slug: tour.slug,
        label: current.names.get(tour.slug) || tour.slug,
        path: `/artists/${tour.slug}`,
        tourName,
        dates: tour.dates.length,
        medianThenUsd: Math.round(medianThen),
        medianNowUsd: Math.round(medianNow),
        medianOfMediansChangePct: round1((medianNow / medianThen - 1) * 100),
        typicalDateChangePct: round1(median(tour.dates.map((d) => d.change)) * 100),
        lower: tour.dates.filter((d) => isLower(d.change)).length,
        higher: tour.dates.filter((d) => isHigher(d.change)).length
      };
    })
    .sort((a, b) => b.dates - a.dates || a.label.localeCompare(b.label));

  const listedDates = listed.reduce((sum, tour) => sum + tour.dates, 0);
  const inListed = new Set(listed.map((tour) => tour.slug));
  const pool = matched.filter((date) => inListed.has(date.slug));
  const lower = pool.filter((d) => isLower(d.change)).length;
  const higher = pool.filter((d) => isHigher(d.change)).length;
  const fixed = pool.filter((d) => d.constant !== null);
  const sensitivity = {
    dates: fixed.length,
    datesWithChangedSellers: pool.filter((d) => !d.sameSellers).length,
    typicalDateChangePct: fixed.length ? round1(median(fixed.map((d) => d.constant)) * 100) : 0,
    lower: fixed.filter((d) => isLower(d.constant)).length,
    higher: fixed.filter((d) => isHigher(d.constant)).length,
    same: fixed.filter((d) => !isLower(d.constant) && !isHigher(d.constant)).length
  };

  return {
    storyType: "tour-price-index",
    asOf: current.asOf,
    newestReading: current.newest,
    baseAsOf: earlier.asOf,
    baseNewestReading: earlier.newest,
    basis: "lowest listed resale price per date (lowest plausible reading among Vivid Seats, TicketNetwork and StubHub International), US dates, USD as listed, not converted, not a checkout total",
    band: PRICE_INDEX_BAND,
    tourCount: listed.length,
    matchedDates: listedDates,
    largestTourShare: listedDates ? Math.max(...listed.map((tour) => tour.dates)) / listedDates : 0,
    medianThenUsd: pool.length ? Math.round(median(pool.map((d) => d.then))) : 0,
    medianNowUsd: pool.length ? Math.round(median(pool.map((d) => d.now))) : 0,
    typicalDateChangePct: pool.length ? round1(median(pool.map((d) => d.change)) * 100) : 0,
    lower,
    higher,
    same: pool.length - lower - higher,
    sensitivity,
    carried: { earlier: pool.filter((d) => d.carriedThen).length, latest: pool.filter((d) => d.carriedNow).length },
    tours: listed
  };
}

export function priceIndexGate(figures) {
  const reasons = [];
  if (!figures.newestReading || !figures.baseNewestReading) reasons.push("a reading is missing at one end of the comparison");
  if (figures.tourCount < PRICE_INDEX_GATE.minTours) {
    reasons.push(`only ${figures.tourCount} tours have ${PRICE_INDEX_GATE.minDatesPerTour}+ dates priced at both readings; the Index needs ${PRICE_INDEX_GATE.minTours}`);
  }
  if (figures.matchedDates < PRICE_INDEX_GATE.minMatchedDates) {
    reasons.push(`only ${figures.matchedDates} dates are priced at both readings; the Index needs ${PRICE_INDEX_GATE.minMatchedDates}`);
  }
  if (figures.largestTourShare > PRICE_INDEX_GATE.maxTourShare) {
    reasons.push(`one tour is ${Math.round(figures.largestTourShare * 100)}% of the dates; the limit is ${Math.round(PRICE_INDEX_GATE.maxTourShare * 100)}%`);
  }
  return reasons;
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const longDate = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
};
const monthYear = (iso) => {
  const [y, m] = iso.split("-").map(Number);
  return `${MONTHS[m - 1]} ${y}`;
};
const money = (value) => `$${Math.round(value).toLocaleString("en-US")}`;
const signed = (pct) => (pct > 0 ? `+${pct.toFixed(1)}%` : pct < 0 ? `-${Math.abs(pct).toFixed(1)}%` : "0.0%");
const num = (n) => Number(n).toLocaleString("en-US");
const share = (n, total) => `${Math.round((n / total) * 100)}%`;

/**
 * @param {any} figures
 * @param {{date?: string, status?: string} | null} existing
 * @param {{slug: string, issue: string}[]} earlier published earlier editions, newest first
 */
export function renderPriceIndexPost(figures, existing = null, earlier = []) {
  const date = existing?.date || figures.asOf;
  const status = existing?.status === "published" ? "published" : "draft";
  const updated = date !== figures.asOf ? figures.asOf : "";
  const issue = monthYear(figures.asOf);
  const total = figures.matchedDates;
  const band = Math.round(figures.band * 100);
  const row = (tour) =>
    `| [${tour.label}](${tour.path}) | ${tour.tourName || "-"} | ${tour.dates} | ${money(tour.medianThenUsd)} | ${money(tour.medianNowUsd)} | ${signed(tour.typicalDateChangePct)} |`;
  const head = "| Tour | Tour name | Dates compared | Typical lowest price, earlier | Typical lowest price, latest | Typical change per date |\n|---|---|---|---|---|---|";
  const bySize = figures.tours.slice(0, PRICE_INDEX_GATE.tableSize);
  const byChange = [...figures.tours].sort((a, b) => a.typicalDateChangePct - b.typicalDateChangePct || a.label.localeCompare(b.label));
  const falls = byChange.filter((t) => t.typicalDateChangePct < 0).slice(0, PRICE_INDEX_GATE.moverSize);
  const rises = byChange.filter((t) => t.typicalDateChangePct > 0).slice(-PRICE_INDEX_GATE.moverSize).reverse();
  const moverTable = (rows) => `${head}\n${rows.map(row).join("\n")}`;

  const front = [
    "---",
    `title: "US Tour Price Index, ${issue}"`,
    `seo_title: "US Tour Price Index: ${issue}"`,
    `description: "Typical lowest listed resale price across ${num(total)} US concert dates on ${figures.tourCount} tours, and how it moved between ${longDate(figures.baseNewestReading)} and ${longDate(figures.newestReading)}."`,
    `summary: "The ${issue} issue of the US Tour Price Index: typical lowest listed resale price on ${figures.tourCount} tours (${num(total)} dates) was ${money(figures.medianNowUsd)}, compared with ${money(figures.medianThenUsd)} on the same dates a month earlier. Readings to ${longDate(figures.newestReading)}."`,
    `date: ${date}`,
    ...(updated ? [`updated: ${updated}`] : []),
    `status: ${status}`,
    "review: automated",
    "tags:",
    "  - tour-data",
    "  - ticket-prices",
    "related_guides:",
    "  - primary-vs-resale-concert-tickets",
    "---"
  ].join("\n");

  const slug = priceIndexSlug(figures.asOf);
  const sens = figures.sensitivity;
  const sensText = sens.dates
    ? `Prices can move because a site's listings come and go, not only because prices change. As a check, the same comparison was repeated using only the sites that had a plausible price for a date at both readings: ${num(sens.dates)} dates. Their typical change was ${signed(sens.typicalDateChangePct)}, with ${num(sens.lower)} lower, ${num(sens.higher)} higher and ${num(sens.same)} about the same, against ${signed(figures.typicalDateChangePct)} in the headline. ${num(sens.datesWithChangedSellers)} of the ${num(total)} dates had a different set of sites at the two readings.`
    : "There were no dates with a plausible price from the same site at both readings, so the same-sites check could not be run this month.";
  const archive = earlier.length
    ? `\n## Earlier editions\n\nEach edition keeps its own page and is not rewritten after publication.\n\n${earlier.map((e) => `- [${e.issue}](/blog/${e.slug})`).join("\n")}\n`
    : "";
  const body = `The US Tour Price Index tracks the typical lowest listed resale price for the biggest US concert tours Tour Ticket Compare follows, and how it moved over the last month. This is the ${issue} issue, with readings from ${longDate(figures.baseNewestReading)} and ${longDate(figures.newestReading)}.

## Key figures, ${issue}

- **${money(figures.medianNowUsd)}** was the typical lowest listed resale price across ${num(total)} US dates on ${figures.tourCount} tours, in US dollars as listed. The same dates stood at ${money(figures.medianThenUsd)} a month earlier.
- **${signed(figures.typicalDateChangePct)}** was the typical change for a single date. Its lowest listed price was lower at ${num(figures.lower)} dates (${share(figures.lower, total)}), higher at ${num(figures.higher)} (${share(figures.higher, total)}) and about the same at ${num(figures.same)} (${share(figures.same, total)}). The two headline numbers differ because the dollar figures are the middle price across all dates in each month, while this is the middle of each date's own change.
- **${num(total)} dates and ${figures.tourCount} tours** are in the sample. No single tour is more than ${Math.round(figures.largestTourShare * 100)}% of the dates.

## The biggest tours

${moverTable(bySize)}

## Largest typical falls

${falls.length ? moverTable(falls) : "No tour in the sample had a typical fall this month."}

## Largest typical rises

${rises.length ? moverTable(rises) : "No tour in the sample had a typical rise this month."}

## How the Index is built

- **Basis.** For each upcoming US date, the lowest listed resale price among the sites Tour Ticket Compare checks (Vivid Seats, TicketNetwork and StubHub International). It is a listed price in US dollars as listed, not converted, and not a checkout total. The sources do not record whether a listed price already includes some fees, so confirm the full total with the ticket site before buying.
- **Same dates, twice.** A date is included only if it has a reading at both ends of the month, so each date is compared with itself. A tour needs ${PRICE_INDEX_GATE.minDatesPerTour} or more such dates, and the Index needs ${PRICE_INDEX_GATE.minTours} or more tours.
- **Typical.** The median, the middle value. "Typical change per date" is the middle value of each date's own percentage change; a change within ${band}% either way counts as about the same.
- **What is left out.** Dates outside the United States, dates less than a week away (final-week feeds can carry placeholder prices), cancelled or postponed shows, prices under $10, and any price far below the other sites for the same show.
- **Standing prices.** The daily record only writes a price when it changes, and carries the last recorded price forward on days with no new record. ${num(figures.carried.earlier)} of the ${num(total)} dates at the earlier reading and ${num(figures.carried.latest)} at the latest were carried last-recorded prices. They may not have been rechecked on the day, and a listing that has since gone would not show here. A carried price is used only if it was last recorded within ${PRICE_INDEX_GATE.maxObservationAgeDays} days of the reading.
- **Sample.** ${num(total)} dates on ${figures.tourCount} tours, from the daily price record. Readings are the newest daily figure in the three days to ${longDate(figures.newestReading)}, against the three days to ${longDate(figures.baseNewestReading)}.
- **Limits.** The Index says what listings cost when they were checked. It does not compare ticket sites with each other, and it is not a forecast. A bigger venue can look cheaper or dearer for reasons that have nothing to do with the artist.

## Same sites at both readings

${sensText}
${archive}
## Cite this

Tour Ticket Compare, "US Tour Price Index, ${issue}", readings ${longDate(figures.baseNewestReading)} and ${longDate(figures.newestReading)}, https://tourticketcompare.com/blog/${slug}. This page keeps these figures permanently; the next edition has its own page. Quote the sample size and the dates with any figure.

For the current price of one date, with the ticket site and the time it was captured, open the artist's page from the tables above.
`;
  return `${front}\n\n${body}`;
}
