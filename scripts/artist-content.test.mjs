// Focused unit tests for the reusable artist-page content model in
// functions/_artist-content.js. Run standalone (node scripts/artist-content.test.mjs)
// and as part of `npm run test:mvp`.
//
// The cases mirror the artist pages that actually exist on the site: a large
// multi-country board, a single-date board, a multi-night venue run, a board
// with weak provider coverage, and an artist with no dates at all.

import {
  artistSearchIntro,
  artistTicketHelp,
  artistEmptyBoardCopy,
  artistFaqEntries,
  deriveArtistBoardStatus,
  deriveTourSummaries,
  buildArtistContentModel
} from "../functions/_artist-content.js";
import { PRICE_DISCLOSURE, UNSUPPORTED_CHEAPEST_CLAIM } from "../functions/_price-wording.js";
import { readFileSync } from "node:fs";
import { nextVenueMidnightMs, relativeShowDay } from "../functions/_relative-day.js";

let passed = 0;
function assert(condition, message) {
  if (!condition) throw new Error(`artist-content: ${message}`);
  passed += 1;
}

// Copy-safety guard mirroring the smoke public-copy rules: derived content must
// never make blanket cheapest, lowest/ranking or invented-price claims, and must never
// manufacture demand, scarcity, or a hint that an announcement is coming.
const BANNED = [
  UNSUPPORTED_CHEAPEST_CLAIM,
  /\bbest\s+price\b/i,
  /\blowest\s+price\b/i,
  /\bfrom\s*(?:[£$€]\s*|(?:USD|CAD|AUD|GBP|EUR)\s+)\d/i,
  /\bguaranteed\b/i,
  /\bsell(ing)?\s+out\b/i,
  /\bdemand\b/i,
  /\bhurry\b/i,
  /\bdon'?t\s+miss\b/i,
  /\bunforgettable\b/i,
  /\bsecure\s+your\s+seats\b/i,
  /\bcoming\s+soon\b/i,
  /\bstay\s+tuned\b/i
];
function assertCopySafe(text, label) {
  for (const rule of BANNED) {
    assert(!rule.test(text), `${label} must not contain banned copy (${rule}): "${text}"`);
  }
}

const formatDate = (iso) => (iso ? String(iso).slice(0, 10) : "");
const options = { formatDate, formatShortDate: formatDate };

function show(overrides = {}) {
  return {
    id: overrides.id || `show-${Math.random().toString(36).slice(2)}`,
    publishable: true,
    ctaProviderCount: 1,
    ...overrides
  };
}

// --- Large board: many dates, several countries, multi-night runs -----------
const bigBoard = [
  show({ id: "a1", city: "London", country: "United Kingdom", venue: "The O2", dateTimeISO: "2026-09-01T19:00:00Z", ctaProviderCount: 3 }),
  show({ id: "a2", city: "London", country: "United Kingdom", venue: "The O2", dateTimeISO: "2026-09-02T19:00:00Z", ctaProviderCount: 3 }),
  show({ id: "a3", city: "London", country: "United Kingdom", venue: "The O2", dateTimeISO: "2026-09-03T19:00:00Z", ctaProviderCount: 2 }),
  show({ id: "a4", city: "Paris", country: "France", venue: "Accor Arena", dateTimeISO: "2026-09-10T19:00:00Z", ctaProviderCount: 1 }),
  show({ id: "a5", city: "Berlin", country: "Germany", venue: "Uber Arena", dateTimeISO: "2026-09-15T19:00:00Z", ctaProviderCount: 1 })
];
const bigStatus = deriveArtistBoardStatus(bigBoard);
assert(bigStatus.showCount === 5, "board status should count every dated show");
assert(bigStatus.cityCount === 3, "board status should count distinct cities");
assert(bigStatus.countryCount === 3, "board status should count distinct countries");
assert(bigStatus.venueCount === 3, "board status should count distinct venues");
assert(bigStatus.first.iso === "2026-09-01T19:00:00Z", "first should be the earliest date");
assert(bigStatus.last.iso === "2026-09-15T19:00:00Z", "last should be the latest date");
assert(bigStatus.next.city === "London", "next should carry the soonest show's place");
assert(bigStatus.multiNightRuns.length === 1 && bigStatus.multiNightRuns[0].count === 3, "a three-night stand is one multi-night run");
assert(bigStatus.multiNightShowCount === 3, "multi-night show count should total the run");
assert(bigStatus.showsWithCta === 5 && bigStatus.showsWithoutCta === 0, "every annotated show has a CTA here");
assert(bigStatus.providerCoverageVaries === true, "1..3 providers per date is uneven coverage");
// Deliberately no board-wide snapshot count: the server prices only the first
// few shows of a board, so any count derived here would be a truncated sample
// stated as a fact while the client hydrates snapshots across the whole board.
assert(!("snapshotShowCount" in bigStatus), "board status must not expose a snapshot count derived from a partial price sample");

const bigIntro = artistSearchIntro({ name: "Harry Styles" }, bigStatus, options);
assert(bigIntro.includes("5 upcoming dates in 3 cities and 3 countries"), "intro should state the tracked count");
assert(bigIntro.includes("3 cities") && bigIntro.includes("3 countries"), "intro should state the geographic spread");
assert(bigIntro.includes("2026-09-01") && bigIntro.includes("2026-09-15"), "intro should state the run's range");
assert(!/night|run\b/i.test(bigIntro), "a multi-night run is shown by the cards' night chips, not restated in the intro");
assert(!bigIntro.includes("Next:"), "the intro does not restate the soonest date; the first card and table name it");
assert(!/cover a date varies/.test(bigIntro), "uneven provider coverage is shown per card, not hedged in the intro");
assertCopySafe(bigIntro, "large-board intro");

// --- Single-date board ------------------------------------------------------
const oneStatus = deriveArtistBoardStatus([
  show({ id: "b1", city: "Colorado Springs", country: "United States", venue: "Weidner Field", dateTimeISO: "2026-07-30T23:30:00Z" })
]);
const oneIntro = artistSearchIntro({ name: "Jelly Roll" }, oneStatus, options);
assert(oneIntro.startsWith("One upcoming Jelly Roll date is verified"), "a single date gets its own sentence shape");
assert(oneIntro.includes("Weidner Field"), "a single date names its venue");
assert(!/\d+ cities/.test(oneIntro), "a single date must not claim a city spread");
assertCopySafe(oneIntro, "single-date intro");

// --- Today / Tomorrow on the next date (2026-11-08) ---------------------------
// Read in the venue's own time zone: 20:00 in Phoenix on 8 Nov is 03:00 UTC on 9 Nov.
const clock = Date.parse("2026-11-08T12:00:00Z");
assert(relativeShowDay("2026-11-09T03:00:00Z", "America/Phoenix", clock) === "Today", "an evening show in the venue's zone is today");
assert(relativeShowDay("2026-11-10T03:00:00Z", "America/Phoenix", clock) === "Tomorrow", "the next venue-local day is tomorrow");
assert(relativeShowDay("2026-11-11T03:00:00Z", "America/Phoenix", clock) === "", "two days out gets no word");
assert(relativeShowDay("2026-11-09T01:00:00Z", "Europe/London", clock) === "Tomorrow", "an early-hours show is the next local day");
assert(relativeShowDay("2026-11-09T03:00:00Z", "", clock) === "", "no venue zone, no word");
assert(relativeShowDay("not a date", "UTC", clock) === "", "bad input gets no word");
// Wall-clock starts keep their own date; "today" is still the venue's today.
const lateUtc = Date.parse("2026-11-19T00:30:00Z"); // 19:30 on 18 Nov in Sunrise, FL
assert(relativeShowDay("2026-11-19T19:00:00-05:00", "America/New_York", lateUtc) === "Tomorrow", "an offset start reads today from the venue zone, not UTC");
assert(relativeShowDay("2026-11-19T19:00:00-05:00", "", lateUtc) === "Tomorrow", "with no zone, the start's own offset sets the venue's today");
assert(relativeShowDay("2026-11-19T19:00:00", "America/New_York", lateUtc) === "Tomorrow", "a bare wall-clock start uses the venue zone");
assert(relativeShowDay("2026-11-19T19:00:00", "", lateUtc) === "", "a bare wall-clock start with no zone gets no word");
assert(nextVenueMidnightMs("2026-11-09T03:00:00Z", "America/Phoenix", clock) === Date.parse("2026-11-09T07:00:00Z"), "next midnight is the venue's midnight");
assert(nextVenueMidnightMs("2026-11-19T19:00:00-05:00", "", lateUtc) === Date.parse("2026-11-19T05:00:00Z"), "next midnight from the start's own offset");
assert(Number.isNaN(nextVenueMidnightMs("2026-11-19T19:00:00", "", lateUtc)), "no venue clock, no midnight");
const dayOptions = { ...options, relativeDay: (iso, tz) => relativeShowDay(iso, tz, Date.parse("2026-09-01T09:00:00Z")) };
const zonedStatus = deriveArtistBoardStatus([
  show({ id: "z1", city: "London", country: "United Kingdom", venue: "The O2", dateTimeISO: "2026-09-01T19:00:00Z", timezone: "Europe/London" }),
  show({ id: "z2", city: "Paris", country: "France", venue: "Accor Arena", dateTimeISO: "2026-09-05T19:00:00Z", timezone: "Europe/Paris" })
]);
const todayIntro = artistSearchIntro({ name: "Harry Styles" }, zonedStatus, dayOptions);
assert(!todayIntro.includes("Next:"), "the intro does not restate the soonest date");
const oneZoned = deriveArtistBoardStatus([show({ id: "z3", city: "Colorado Springs", country: "United States", venue: "Weidner Field", dateTimeISO: "2026-07-30T23:30:00Z", timezone: "America/Denver" })]);
const oneTomorrow = artistSearchIntro({ name: "Jelly Roll" }, oneZoned, { ...options, relativeDay: (iso, tz) => relativeShowDay(iso, tz, Date.parse("2026-07-29T18:00:00Z")) });
assert(oneTomorrow.includes("verified: Tomorrow, "), "a single date says Tomorrow when it is tomorrow at the venue");
assert(!artistSearchIntro({ name: "Harry Styles" }, bigStatus, options).includes("Today"), "no clock, no word");

// --- Weak provider coverage -------------------------------------------------
const weakStatus = deriveArtistBoardStatus([
  show({ id: "c1", city: "Denver", country: "United States", venue: "Ball Arena", dateTimeISO: "2026-12-03T03:00:00Z", ctaProviderCount: 1 }),
  show({ id: "c2", city: "Oakland", country: "United States", venue: "Oakland Arena", dateTimeISO: "2026-12-07T03:00:00Z", ctaProviderCount: 0 }),
  show({ id: "c3", city: "Austin", country: "United States", venue: "Moody Center", dateTimeISO: "2026-12-09T03:00:00Z", ctaProviderCount: 0 })
]);
const weakIntro = artistSearchIntro({ name: "Gracie Abrams" }, weakStatus, options);
assert(weakIntro.includes("1 of the 3 have a checked ticket link"), "partial coverage must be stated, not hidden");
assertCopySafe(weakIntro, "weak-coverage intro");

const noCtaStatus = deriveArtistBoardStatus([
  show({ id: "d1", city: "Madrid", country: "Spain", venue: "Movistar Arena", dateTimeISO: "2026-11-01T19:00:00Z", ctaProviderCount: 0 }),
  show({ id: "d2", city: "Lisbon", country: "Portugal", venue: "Altice Arena", dateTimeISO: "2026-11-04T19:00:00Z", ctaProviderCount: 0 })
]);
const noCtaIntro = artistSearchIntro({ name: "Bad Bunny" }, noCtaStatus, options);
assert(noCtaIntro.includes("None of them have a checked ticket link yet"), "a board with no links must say so plainly");
assertCopySafe(noCtaIntro, "no-cta intro");

// --- Empty board ------------------------------------------------------------
const emptyStatus = deriveArtistBoardStatus([]);
assert(emptyStatus.showCount === 0 && emptyStatus.next === null, "an empty board has no counts and no next date");
const emptyIntro = artistSearchIntro({ name: "Latto" }, emptyStatus, options);
assert(emptyIntro === "TTC has not verified any upcoming Latto dates yet.", "the never-dated intro states the position once, plainly (P11)");
// Owner-approved wording (2026-09-23): dates and buttons are added automatically,
// so empty-board copy must never claim a person followed a link by hand.
assert(!/ourselves|we've followed/i.test(emptyIntro), "the empty intro must not claim a manual link check");
assertCopySafe(emptyIntro, "empty intro");
const emptyCopy = artistEmptyBoardCopy({ name: "Latto" }, { pastShowCount: 0 });
assert(emptyCopy.heading === "No upcoming dates verified on TTC", "empty heading should not imply dates are pending");
assert(emptyCopy.body.includes("does not mean no shows have been announced") && emptyCopy.compact === true, "never-dated copy names where dates come from, once (P11)");
assert(!/soon|expected|any day/i.test(emptyCopy.body), "empty copy must not imply an announcement is imminent");
assert(!/ourselves|we've followed/i.test(emptyCopy.next), "the next-step copy must not claim a manual link check");
assertCopySafe(emptyCopy.body, "empty body");
assertCopySafe(emptyCopy.next, "empty next-step");
const alertFirstCopy = artistEmptyBoardCopy({ name: "Beyoncé", slug: "beyonce" }, { pastShowCount: 0 });
assert(alertFirstCopy.heading === emptyCopy.heading && alertFirstCopy.body.includes("Beyoncé") && alertFirstCopy.next.includes("Leave your email"), "an alert-first artist leads with the date-alert signup");
assert(!/soon|expected|any day|coming|2027|announce(d)? (soon|shortly)/i.test(alertFirstCopy.next), "alert-first copy must not imply a tour is coming");
assertCopySafe(alertFirstCopy.next, "alert-first next-step");
assert(
  artistEmptyBoardCopy({ name: "Post Malone" }, { pastShowCount: 3 }).body.includes("dates tracked by TTC have passed"),
  "an empty board with past dates should acknowledge them"
);

// --- Tour summaries ---------------------------------------------------------
const shows = [
  { tour_name: "Tour A", city: "London", dateTimeISO: "2026-08-01T19:00:00Z", publishable: true },
  { tour_name: "Tour A", city: "Paris", dateTimeISO: "2026-08-05T19:00:00Z", publishable: true },
  { tour_name: "Tour A", city: "London", dateTimeISO: "2026-07-20T19:00:00Z", publishable: true },
  { tour_name: "Tour B", city: "Berlin", dateTimeISO: "2026-09-01T19:00:00Z", publishable: true },
  // Excluded: blank tour name.
  { tour_name: "", city: "Rome", dateTimeISO: "2026-08-10T19:00:00Z", publishable: true },
  // Counted: a date listed before its on-sale has no publishable link yet, but
  // it is still on the board, so the card must count it like the intro does.
  { tour_name: "Tour A", city: "Madrid", dateTimeISO: "2026-08-11T19:00:00Z", publishable: false },
  // Excluded: unparseable date.
  { tour_name: "Tour D", city: "Oslo", dateTimeISO: "not-a-date", publishable: true }
];
const tours = deriveTourSummaries(shows);
assert(tours.length === 2, "only tours with dated, named shows should appear");
assert(tours[0].name === "Tour A", "larger tour should sort first");
assert(tours[0].showCount === 4, "Tour A should count every dated show, including one not yet on sale");
assert(tours[0].cityCount === 3, "Tour A should count distinct cities (London, Paris, Madrid)");
assert(tours[0].startISO === "2026-07-20T19:00:00Z", "startISO should be the earliest show");
assert(tours[0].endISO === "2026-08-11T19:00:00Z", "endISO should be the latest show");
assert(
  tours[0].sampleCities[0] === "London" && tours[0].sampleCities.includes("Paris"),
  "sample cities should be date-ordered and distinct"
);
// The tour card and the intro describe the same board, so for a single-tour
// artist their counts must agree (Oasis 2026-09-25: the intro said 31 dates in
// 7 cities while the card, skipping two pre-on-sale Amsterdam dates, said 29 in 6).
const singleTour = shows.filter((show) => show.tour_name === "Tour A");
const singleTourStatus = deriveArtistBoardStatus(singleTour);
const [singleTourCard] = deriveTourSummaries(singleTour);
assert(
  singleTourCard.showCount === singleTourStatus.showCount && singleTourCard.cityCount === singleTourStatus.cityCount,
  "a single-tour card must report the same date and city counts as the intro"
);
assert(!tours.some((tour) => tour.name === "Tour D"), "tours with unparseable dates must be excluded");
assert(deriveTourSummaries(undefined).length === 0, "undefined input should yield no tours");
assert(deriveTourSummaries([]).length === 0, "empty input should yield no tours");

// --- Shared help component --------------------------------------------------
const help = artistTicketHelp();
assert(help.points.length >= 2, "the shared help component should list the safe points once");
// The price caveat is said once per page, in the money disclosure at the top
// of the board, and the "Where to buy" panel states that its buttons open the
// artist's page; the help no longer repeats either (2026-10-10 copy pass).
assert(!help.points.includes(PRICE_DISCLOSURE), "help must not restate the per-page price caveat");
assert(!help.points.some((point) => /Where to buy/i.test(point)), "help must not restate the Where to buy panel note");
assert(
  /<h2>Where to buy<\/h2><p class="muted">These go to the artist's page on each ticket site, not to a specific date\.<\/p>/.test(
    readFileSync(new URL("../functions/[[path]].js", import.meta.url), "utf8")
  ),
  "the Where to buy panel must distinguish its artist-level buttons from date-card buttons"
);
assert(
  !/Each button opens one ticket site's page for that exact date/.test(help.intro),
  "help must not claim every button lands on the exact date — the artist-level buttons do not"
);
assertCopySafe(help.intro, "help intro");
help.points.forEach((point) => assertCopySafe(point, "help point"));
// The component is universal by design: it takes no arguments and cannot be
// personalised per artist. Personalising this copy is exactly what made the
// three blocks it replaced read as interchangeable filler.
assert(artistTicketHelp.length === 0, "the shared help component must not accept page state to interpolate");
assert(
  JSON.stringify(artistTicketHelp()) === JSON.stringify(help),
  "the shared help component must render identically on every page"
);

// --- FAQ --------------------------------------------------------------------
const authoredFaq = [
  { question: "Where can I find Harry Styles tour dates?", answer: "Check the verified ticket platform links on this page." },
  { question: "How do I know if a ticket link is real?", answer: "Buttons only link directly to checked destinations." },
  { question: "What ticket prices can I see here?", answer: "A timestamped listed-price snapshot may appear." },
  { question: "Is Tour Ticket Compare official?", answer: "No. Tour Ticket Compare is independent and unofficial." }
];
const faq = artistFaqEntries({ name: "Harry Styles", faq: authoredFaq }, bigStatus, options);
assert(faq[0][0] === "How many Harry Styles dates are listed on this page?", "the FAQ should lead with the data-grounded question");
assert(faq[0][1].includes("5 upcoming dates"), "the lead FAQ answer should count this page's own dates");
assert(
  !faq.some(([question]) => /tour dates\?/i.test(question)),
  "the authored 'where do I find tour dates' question is superseded by the visible board"
);
assert(
  !faq.some(([question]) => /prices can i see/i.test(question)),
  "the authored pricing question is superseded by the shared help component"
);
assert(
  !faq.some(([question]) => /is tourticketcompare official|ticket link is real/i.test(question)),
  "the identical trust questions are dropped: the page states them once"
);
assert(
  faq.some(([question]) => question === "What should I check before buying Harry Styles tickets?") ||
    artistFaqEntries({ name: "Harry Styles", faq: [{ question: "What should I check before buying Harry Styles tickets?", answer: "The date, venue and total." }] }, bigStatus, options).some(
      ([question]) => question === "What should I check before buying Harry Styles tickets?"
    ),
  "authored questions the page does not answer are kept"
);
faq.forEach(([question, answer]) => assertCopySafe(`${question} ${answer}`, "faq entry"));

const pickEntry = faq.find(([question]) => question === "Which Harry Styles date should I pick?");
assert(pickEntry, "a multi-city board answers which-date-to-pick from its own cities");
assert(pickEntry[1].includes("London"), "the pick answer names a venue run from this board when one exists");
assert(
  !artistFaqEntries({ name: "Solo" }, oneStatus, options).some(([question]) => /which .* date should i pick/i.test(question)),
  "a single-date board has nothing to pick between"
);

const emptyFaq = artistFaqEntries({ name: "Latto", faq: authoredFaq }, emptyStatus, options);
assert(emptyFaq[0][0] === "Are there upcoming Latto dates?", "an empty board asks (and answers) the question a visitor actually has");
assert(emptyFaq[0][1].startsWith("Not right now."), "the empty-board answer should be direct");
assert(
  artistFaqEntries({ name: "Latto" }, emptyStatus, options).length >= 2,
  "an artist with no authored FAQ still gets a usable FAQ"
);

// Tour question: built only from verified tour names on the board's own dates.
const tourModel = buildArtistContentModel({ name: "Harry Styles" }, shows, options);
const tourEntry = tourModel.faq.find(([question]) => question === "What tour is Harry Styles on?");
assert(tourEntry, "a board with verified tour names answers which tour it is on");
assert(tourEntry[1].includes("Tour A (4 dates") && tourEntry[1].includes("Tour B"), "the tour answer names each verified tour with its date count");
assertCopySafe(`${tourEntry[0]} ${tourEntry[1]}`, "tour faq entry");
assert(
  !buildArtistContentModel({ name: "Solo" }, [{ city: "Rome", dateTimeISO: "2026-08-10T19:00:00Z", publishable: true }], options).faq.some(([question]) => /what tour is/i.test(question)),
  "a board with no verified tour name asks nothing about a tour"
);

// --- Full model -------------------------------------------------------------
const model = buildArtistContentModel({ name: "Harry Styles", faq: authoredFaq }, bigBoard, options);
assert(model.intro === bigIntro, "model intro should match artistSearchIntro");
assert(model.status.showCount === 5, "model should carry the board status");
assert(!("facts" in model), "model carries no fact strip: the lead states link coverage and the first card is the next date");
assert(model.help && model.faq.length >= 2, "model should carry the shared help and the FAQ");
assert(model.emptyBoard.heading === artistEmptyBoardCopy({ name: "Nobody" }).heading, "model should carry empty-board copy for the zero-date render");

console.log(`artist-content: ${passed} assertions passed`);
