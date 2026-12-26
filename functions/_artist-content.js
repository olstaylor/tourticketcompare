// @ts-check
// Reusable, typed, data-driven content model for the main artist pages.
//
// This module is the single source of truth for the *derived* editorial
// content on an artist page — the data-grounded introduction, the tour-status
// summary, tour groupings, the consolidated ticket/price help, the FAQ, and
// the empty-board copy. It is pure and returns plain data only (no HTML, no
// DOM, no provider secrets), so the server renderer in functions/[[path]].js
// can turn it into escaped markup. Because artist pages are always
// server-rendered first and public/app.js transplants that markup unchanged
// during hydration, this content is derived exactly once per request.
//
// Hard rule: everything here is composed only from already-verified facts
// carried on publishable event records (tour name, city, country, venue, date)
// plus the per-show CTA/snapshot annotations the renderer computes from the
// same gates it uses to draw the buttons. Nothing invents tours, dates,
// venues, prices, availability, demand, popularity, or ranking claims, and no
// sentence here would read identically on every artist page.

import { tourNameKey, tourNameSpellings } from "./_route-metadata.js";

/**
 * @typedef {Object} ArtistContentShow
 * @property {string} [id]
 * @property {string} [tour_name]   Tour label carried on the event record (may be blank).
 * @property {string} [city]        City for the show.
 * @property {string} [country]     Country for the show.
 * @property {string} [venue]       Venue for the show.
 * @property {string} [dateTimeISO] ISO datetime for the show.
 * @property {string} [timezone]    IANA zone of the venue.
 * @property {boolean} [publishable] Whether the event passes the publishable gate.
 * @property {number} [ctaProviderCount] Providers whose CTA actually renders on this card.
 */

/**
 * @typedef {Object} TourSummary
 * @property {string} name          Verbatim tour name from the event data.
 * @property {number} showCount     Number of upcoming publishable shows on the tour.
 * @property {number} cityCount     Number of distinct cities on the tour.
 * @property {string} startISO      Earliest upcoming show datetime (ISO).
 * @property {string} endISO        Latest upcoming show datetime (ISO).
 * @property {string} startTimezone IANA zone of the earliest show, for rendering
 *                                  startISO at the venue rather than in UTC.
 * @property {string} endTimezone   IANA zone of the latest show.
 * @property {string[]} sampleCities Up to four distinct cities, in date order.
 */

/**
 * @typedef {Object} VenueRun
 * @property {string} venue
 * @property {string} city
 * @property {number} count
 */

/**
 * @typedef {Object} ArtistBoardStatus
 * @property {number} showCount
 * @property {number} cityCount
 * @property {number} countryCount
 * @property {number} venueCount
 * @property {string[]} countries    Distinct countries, in date order.
 * @property {{iso: string, timezone: string, city: string, venue: string, country: string}|null} next
 * @property {{iso: string, timezone: string}|null} first
 * @property {{iso: string, timezone: string}|null} last
 * @property {VenueRun[]} multiNightRuns Venues with more than one tracked date, largest first.
 * @property {number} multiNightShowCount Shows that sit inside a multi-night run.
 * @property {number} showsWithCta   Shows rendering at least one provider button.
 * @property {number} showsWithPrice Shows whose card prints an approved listed-price snapshot.
 * @property {number} showsWithoutCta
 * @property {boolean} providerCoverageVaries True when the per-date provider count is not uniform.
 * @property {number} maxProviderCount
 *
 * Deliberately absent: a count of dates carrying a listed-price snapshot. The
 * server attaches cached price rows to only the first few upcoming shows of a
 * board (see the price-candidate cap in functions/[[path]].js), so any
 * board-wide snapshot count derived here would be a truncated sample presented
 * as a fact — and the client then hydrates snapshots across the whole board, so
 * the page would visibly contradict its own summary. Snapshots are disclosed
 * per date, on the button that carries one, where the count is always right.
 */

const EMPTY_STATUS = /** @type {ArtistBoardStatus} */ ({
  showCount: 0,
  cityCount: 0,
  countryCount: 0,
  venueCount: 0,
  countries: [],
  next: null,
  first: null,
  last: null,
  multiNightRuns: [],
  multiNightShowCount: 0,
  showsWithCta: 0,
  showsWithPrice: 0,
  showsWithoutCta: 0,
  providerCoverageVaries: false,
  maxProviderCount: 0
});

function cleanString(value) {
  return String(value ?? "").trim();
}

function sortedByDate(shows) {
  return (Array.isArray(shows) ? shows : [])
    .filter((show) => show && cleanString(show.dateTimeISO) && Number.isFinite(Date.parse(show.dateTimeISO)))
    .slice()
    .sort((a, b) => Date.parse(a.dateTimeISO) - Date.parse(b.dateTimeISO));
}

/**
 * Reduce an artist's upcoming board to the countable facts the page is allowed
 * to talk about. Every field is a direct count or a verbatim value from the
 * rows being rendered — there is nothing here that a reader could not confirm
 * by scrolling the board.
 *
 * @param {ArtistContentShow[]} shows Upcoming shows, already enriched and annotated.
 * @returns {ArtistBoardStatus}
 */
export function deriveArtistBoardStatus(shows) {
  const ordered = sortedByDate(shows);
  if (!ordered.length) return { ...EMPTY_STATUS, countries: [], multiNightRuns: [] };

  const cities = [];
  const countries = [];
  const venues = [];
  const runCounts = new Map();
  let showsWithCta = 0;
  let showsWithPrice = 0;
  let maxProviderCount = 0;
  let minProviderCount = Infinity;

  for (const show of ordered) {
    const city = cleanString(show.city);
    const country = cleanString(show.country);
    const venue = cleanString(show.venue);
    if (city && !cities.includes(city)) cities.push(city);
    if (country && !countries.includes(country)) countries.push(country);
    if (venue && !venues.includes(`${venue}|${city}`)) venues.push(`${venue}|${city}`);
    if (venue && city) {
      const key = `${venue}|${city}`;
      runCounts.set(key, (runCounts.get(key) || 0) + 1);
    }
    const providerCount = Number.isFinite(show.ctaProviderCount) ? Number(show.ctaProviderCount) : 0;
    if (providerCount > 0) showsWithCta += 1;
    if (show.hasPriceSnapshot === true) showsWithPrice += 1;
    maxProviderCount = Math.max(maxProviderCount, providerCount);
    minProviderCount = Math.min(minProviderCount, providerCount);
  }

  const multiNightRuns = [...runCounts.entries()]
    .filter(([, count]) => count > 1)
    .map(([key, count]) => {
      const [venue, city] = key.split("|");
      return { venue, city, count };
    })
    .sort((a, b) => b.count - a.count || a.venue.localeCompare(b.venue));

  const firstShow = ordered[0];
  const lastShow = ordered[ordered.length - 1];

  return {
    showCount: ordered.length,
    cityCount: cities.length,
    countryCount: countries.length,
    venueCount: venues.length,
    countries,
    next: {
      iso: cleanString(firstShow.dateTimeISO),
      timezone: cleanString(firstShow.timezone),
      city: cleanString(firstShow.city),
      venue: cleanString(firstShow.venue),
      country: cleanString(firstShow.country)
    },
    first: { iso: cleanString(firstShow.dateTimeISO), timezone: cleanString(firstShow.timezone) },
    last: { iso: cleanString(lastShow.dateTimeISO), timezone: cleanString(lastShow.timezone) },
    multiNightRuns,
    multiNightShowCount: multiNightRuns.reduce((total, run) => total + run.count, 0),
    showsWithCta,
    showsWithPrice,
    showsWithoutCta: ordered.length - showsWithCta,
    providerCoverageVaries: minProviderCount !== maxProviderCount,
    maxProviderCount
  };
}

function plural(count, singular, pluralForm) {
  return `${count} ${count === 1 ? singular : pluralForm || `${singular}s`}`;
}

function joinList(values) {
  const list = values.filter(Boolean);
  if (list.length <= 1) return list[0] || "";
  if (list.length === 2) return `${list[0]} and ${list[1]}`;
  return `${list.slice(0, -1).join(", ")}, and ${list[list.length - 1]}`;
}

/**
 * The lead paragraph. Two or three short sentences, each one a statement of
 * something countable on this page: how many dates are tracked, where they
 * are, when the run starts and ends, and how link/price coverage varies across
 * the dates. The sentences a page gets depend on its own data, so no two
 * artist pages read the same, and nothing here is biography or atmosphere.
 *
 * @param {{ name?: string }} artist
 * @param {ArtistBoardStatus} status
 * @param {{ formatDate?: (iso: string, timezone: string) => string, formatShortDate?: (iso: string, timezone: string) => string, relativeDay?: (iso: string, timezone: string) => string }} [options]
 * @returns {string}
 */
export function artistSearchIntro(artist, status, options = {}) {
  const name = cleanString(artist?.name) || "this artist";
  const formatDate = typeof options.formatDate === "function" ? options.formatDate : () => "";
  const formatShortDate = typeof options.formatShortDate === "function" ? options.formatShortDate : formatDate;
  // "Today, " / "Tomorrow, " before the next date (2026-11-08: every traced
  // sale was a next-day show). Empty when the caller supplies no clock.
  const dayPrefix = (iso, timezone) => {
    const word = typeof options.relativeDay === "function" ? options.relativeDay(iso, timezone) : "";
    return word ? `${word}, ` : "";
  };
  if (!status || !status.showCount) {
    // P11 (owner-approved 2026-09-24): a page that has never had a date says
    // so once. An ended tour keeps the fuller sentence; its board lists the
    // recent dates below it.
    return Number(options.pastShowCount) > 0
      ? `No upcoming ${name} dates are listed right now.`
      : `TTC has not verified any upcoming ${name} dates yet.`;
  }

  const sentences = [];

  if (status.showCount === 1) {
    const only = status.next;
    const label = formatDate(only?.iso, only?.timezone);
    const place = [only?.venue, only?.city].filter(Boolean).join(", ");
    sentences.push(
      `One upcoming ${name} date is verified${label ? `: ${dayPrefix(only?.iso, only?.timezone)}${label}` : ""}${place ? ` at ${place}` : ""}.`
    );
  } else {
    const spread = [];
    if (status.cityCount > 1) spread.push(plural(status.cityCount, "city", "cities"));
    if (status.countryCount > 1) spread.push(plural(status.countryCount, "country", "countries"));
    const startLabel = formatShortDate(status.first?.iso, status.first?.timezone);
    const endLabel = formatShortDate(status.last?.iso, status.last?.timezone);
    const range = startLabel && endLabel && startLabel !== endLabel ? `, ${startLabel} – ${endLabel}` : "";
    // P9 (owner-approved 2026-09-24): the same facts in about half the words.
    sentences.push(
      `${plural(status.showCount, "upcoming date")}${spread.length ? ` in ${joinList(spread)}` : ""}${range}.`
    );
  }

  // Multi-night runs are not restated here (2026-09-25): every card in a run
  // carries its own "Night 1 of 2" chip, directly under this sentence.

  // No "Next:" sentence (2026-11-25): the first card and the table directly
  // below already name the soonest date.

  if (status.showsWithoutCta > 0 && status.showsWithCta > 0) {
    sentences.push(
      `${status.showsWithCta} of the ${status.showCount} have a checked ticket link.`
    );
  } else if (status.showsWithCta === 0) {
    sentences.push(
      status.showCount === 1
        ? `There's no checked ticket link for it yet, so the date is listed without a button.`
        : `None of them have a checked ticket link yet, so they are listed without buttons.`
    );
  }
  // Uneven per-date provider coverage is no longer narrated here: every card
  // shows its own buttons, and the sentence ("though how many ticket sites cover
  // a date varies") was a hedge the reader could not act on.

  return sentences.slice(0, 3).join(" ");
}

/**
 * Group the board's upcoming shows into per-tour summaries. Shows without a
 * verified tour name are excluded. The link gate (`publishable`) is not applied:
 * a date listed before its on-sale is still a date on the board, and counting
 * only linkable dates here made the card disagree with the intro above it.
 *
 * @param {ArtistContentShow[]} shows
 * @returns {TourSummary[]}
 */
export function deriveTourSummaries(shows) {
  const groups = new Map();
  const list = Array.isArray(shows) ? shows : [];
  const spellings = tourNameSpellings(list.map((show) => show?.tour_name));
  for (const show of list) {
    if (!show) continue;
    const name = spellings.get(tourNameKey(show.tour_name)) || "";
    const iso = cleanString(show.dateTimeISO);
    if (!name || !iso || !Number.isFinite(Date.parse(iso))) continue;
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push({ city: cleanString(show.city), iso, timezone: cleanString(show.timezone) });
  }

  const summaries = [];
  for (const [name, entries] of groups) {
    entries.sort((a, b) => Date.parse(a.iso) - Date.parse(b.iso));
    const cities = [];
    for (const entry of entries) {
      if (entry.city && !cities.includes(entry.city)) cities.push(entry.city);
    }
    summaries.push({
      name,
      showCount: entries.length,
      cityCount: cities.length,
      startISO: entries[0].iso,
      endISO: entries[entries.length - 1].iso,
      startTimezone: entries[0].timezone,
      endTimezone: entries[entries.length - 1].timezone,
      sampleCities: cities.slice(0, 4)
    });
  }

  // Largest tours first, then alphabetically for a stable order.
  summaries.sort((a, b) => b.showCount - a.showCount || a.name.localeCompare(b.name));
  return summaries;
}

/**
 * The one shared help component. This replaces what used to be three separate
 * blocks of near-identical prose on every artist page ("Before you buy", "How
 * to buy <artist> tickets", "How ticket prices are shown here"). It is
 * deliberately universal and deliberately short: universal information belongs
 * in one component, and page copy is reserved for what is specific to this
 * artist's dates.
 *
 * @returns {{ intro: string, points: string[] }}
 */
export function artistTicketHelp() {
  return {
    intro: "Tour Ticket Compare doesn't sell tickets. Each button opens a ticket site, and you buy there.",
    points: [
      "A button on a date card opens that exact date.",
      "Starting prices can cover different seats, quantities and fees. Match the ticket details and full order totals before choosing."
    ]
  };
}

// Artists whose empty page leads with the date-alert signup.
const ALERT_FIRST_ARTIST_SLUGS = new Set(["beyonce"]);

// "15 Dec 2026" in UTC, so a no-dates page states the day it was rendered and
// an AI answer can quote "as of" rather than an undated absence.
function emptyBoardDateLabel(now = Date.now()) {
  const date = new Date(now);
  if (Number.isNaN(date.getTime())) return "today";
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

/**
 * Empty-board copy for an artist with no verified upcoming dates. States the
 * position plainly, explains what has to happen for a date to appear, and
 * stops there — an empty page is not the place for a ticket-buying course, and
 * nothing here hints that an announcement is coming.
 *
 * @param {{ name?: string }} artist
 * @param {{ pastShowCount?: number }} [options]
 * @returns {{ heading: string, body: string, next: string }}
 */
export function artistEmptyBoardCopy(artist, options = {}) {
  const name = cleanString(artist?.name) || "this artist";
  const pastShowCount = Number(options.pastShowCount) || 0;
  // P11 (owner-approved 2026-09-24): an artist that has never had a date gets
  // one short statement instead of three. `compact` tells the renderer to drop
  // the board intro and use the short explainer.
  if (!pastShowCount) {
    // Artists fans arrive for before any tour exists (owner request 2026-11-02):
    // the next-step line says what the email alert does, and still promises
    // nothing about when, or whether, a tour is announced.
    const alertFirst = ALERT_FIRST_ARTIST_SLUGS.has(cleanString(artist?.slug).toLowerCase());
    return {
      heading: "No upcoming dates verified on TTC",
      body: `TTC has not verified any upcoming ${name} dates. This does not mean no shows have been announced.`,
      next: alertFirst
        ? `No ${name} tour is confirmed on TTC. Leave your email below for one email when confirmed dates are listed, then compare tickets here. For official announcements, check the artist’s website.`
        : "For the latest announcements, check the artist’s official website or the venue.",
      compact: true
    };
  }
  return {
    heading: "No upcoming dates listed",
    body: pastShowCount
      ? `The ${name} dates tracked by TTC have passed. As of ${emptyBoardDateLabel(options.now)}, TTC has not verified any new upcoming dates.`
      : `No ${name} dates are listed yet.`,
    next: `New dates appear here once they're listed, and ticket buttons once their links are checked.`
  };
}

/**
 * Visible FAQ entries, which are also the FAQPage JSON-LD source — the two can
 * never drift because there is only one list.
 *
 * The first entry is answered from this page's own data. The rest are taken
 * from the artist's authored FAQ in catalog.json, minus any entry the page now
 * answers in visible content (the "where do I find tour dates" and "what
 * prices can I see" questions are answered by the board and the shared help
 * component), which is what stops the FAQ from restating the page.
 *
 * @param {{ name?: string, faq?: {question: string, answer: string}[] }} artist
 * @param {ArtistBoardStatus} status
 * @param {{ formatDate?: (iso: string, timezone: string) => string }} [options]
 * @returns {[string, string][]}
 */
export function artistFaqEntries(artist, status, options = {}) {
  const name = cleanString(artist?.name) || "this artist";
  const formatDate = typeof options.formatDate === "function" ? options.formatDate : () => "";
  const entries = [];

  if (status && status.showCount) {
    const spread = [];
    if (status.cityCount > 1) spread.push(plural(status.cityCount, "city", "cities"));
    if (status.countryCount > 1) spread.push(plural(status.countryCount, "country", "countries"));
    const startLabel = formatDate(status.first?.iso, status.first?.timezone);
    const endLabel = formatDate(status.last?.iso, status.last?.timezone);
    const range =
      startLabel && endLabel && startLabel !== endLabel ? ` They run from ${startLabel} to ${endLabel}.` : "";
    const coverage =
      status.showsWithoutCta > 0
        ? status.showsWithCta > 0
          ? ` ${status.showsWithCta} of them currently have a checked ticket link.`
          : ` None of them have a checked ticket link yet.`
        : "";
    entries.push([
      `How many ${name} dates are listed on this page?`,
      `${plural(status.showCount, "upcoming date")}${spread.length ? `, across ${joinList(spread)}` : ""}.${range}${coverage} The list changes as dates pass and as new ones are verified.`
    ]);
  } else {
    entries.push([
      `Are there upcoming ${name} dates?`,
      `Not right now. New dates show up on this page as soon as they're listed.`
    ]);
  }

  // The question a fan with several dates to choose from is actually asking.
  // Built only from this board's own cities and runs, so it names nothing the
  // cards below don't show and says nothing about availability or price.
  // Only when it has something page-specific to say: without a multi-night run
  // the answer is the same generic advice on every artist page.
  if (status && status.cityCount > 1 && status.multiNightRuns.length) {
    const runs = status.multiNightRuns.slice(0, 3).map((run) => `${run.city} (${run.venue}, ${run.count} dates)`);
    const runsNote = ` ${joinList(runs)} ${runs.length === 1 ? "has" : "have"} more than one date, so if one night doesn't suit you there's another at the same venue.`;
    entries.push([
      `Which ${name} date should I pick?`,
      `Start with the city you can get to and the night that fits your plans, then compare ticket sites for that date.${runsNote} Each date is listed separately, so check the date on the ticket site matches the one you chose before you pay.`
    ]);
  }

  // "What tour is <artist> on?" is answered only from verified tour names on
  // this board's own dates: tour name, date count, cities and run. Nothing
  // here comes from outside the verified record, and nothing about price.
  const tours = Array.isArray(options.tours) ? options.tours : [];
  if (tours.length) {
    const described = tours.slice(0, 2).map((tour) => {
      const start = formatDate(tour.startISO, tour.startTimezone);
      const end = formatDate(tour.endISO, tour.endTimezone);
      const run = start && end && start !== end ? `, running ${start} to ${end}` : start ? `, on ${start}` : "";
      const where = tour.sampleCities.length
        ? ` in ${tour.cityCount > tour.sampleCities.length ? `${joinList(tour.sampleCities)} and more` : joinList(tour.sampleCities)}`
        : "";
      return `${tour.name} (${plural(tour.showCount, "date")}${where}${run})`;
    });
    entries.push([
      `What tour is ${name} on?`,
      `The ${name} dates listed here are part of ${joinList(described)}. Dates without a verified tour name aren't counted in this answer.`
    ]);
  }

  // Questions the visible page now answers directly are dropped rather than
  // repeated in the FAQ.
  // The two trust questions below are word-for-word identical on nearly every
  // artist page (286 and 63 pages on 2026-12-01) and the page already states
  // that it is independent and unofficial and what a checked link means.
  const SUPERSEDED = [
    /tour dates\?/i,
    /prices can i see/i,
    /prices shown here/i,
    /is tourticketcompare official/i,
    /how do i know (if )?a ticket link (on this page )?is real/i
  ];
  const authored = Array.isArray(artist?.faq) ? artist.faq : [];

  // "How much are <artist> tickets?" is the price question searchers actually
  // type (Search Console, 2026-10). It is answered from this page's own cards
  // whenever one prints a listed price, unless the artist's authored FAQ
  // already asks it. The answer carries counts only, never a figure: it is
  // also FAQPage JSON-LD, and a tour-wide price is approved nowhere.
  const authoredPriceQuestion = authored.some((entry) => /how much/i.test(cleanString(entry?.question)));
  if (status && status.showsWithPrice > 0 && !authoredPriceQuestion) {
    const priced =
      status.showsWithPrice === status.showCount
        ? `Every upcoming ${name} date on this page shows a listed price right now.`
        : `${status.showsWithPrice} of the ${plural(status.showCount, "upcoming date")} on this page show a listed price right now.`;
    entries.push([
      `How much are ${name} tickets?`,
      `It depends on the date, city and seat. ${priced} Each figure is one ticket site's listed price for that date, with the time it was checked. It isn't face value or a final total, and fees vary by site. Compare the same date and seat type across sites before you pay.`
    ]);
  }
  for (const entry of authored) {
    if (!entry || typeof entry !== "object") continue;
    const question = cleanString(entry.question);
    const answer = cleanString(entry.answer);
    if (!question || !answer) continue;
    if (SUPERSEDED.some((rule) => rule.test(question))) continue;
    entries.push([question, answer]);
  }

  if (entries.length === 1) {
    entries.push([
      "Does Tour Ticket Compare sell tickets?",
      "No. Tour Ticket Compare links out to checked ticket sites, and the sale, price, fees, delivery and refunds are all handled by them."
    ]);
  }
  return entries;
}

/**
 * Build the full derived content model for an artist page.
 *
 * @param {{ name?: string, faq?: {question: string, answer: string}[] }} artist
 * @param {ArtistContentShow[]} shows Upcoming shows for the artist (enriched + annotated).
 * @param {{ formatDate?: (iso: string, timezone: string) => string, pastShowCount?: number }} [options]
 */
export function buildArtistContentModel(artist, shows, options = {}) {
  const status = deriveArtistBoardStatus(shows);
  return {
    status,
    intro: artistSearchIntro(artist, status, options),
    tours: deriveTourSummaries(shows),
    help: artistTicketHelp(),
    emptyBoard: artistEmptyBoardCopy(artist, options),
    faq: artistFaqEntries(artist, status, { ...options, tours: deriveTourSummaries(shows) })
  };
}
