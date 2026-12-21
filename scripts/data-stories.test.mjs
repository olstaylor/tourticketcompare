// Date-controlled tests for the automated data stories (scripts/lib/data-stories.mjs).
// Run standalone (node scripts/data-stories.test.mjs) and as part of
// `npm run test:mvp`.
//
// These lock what a story may count (the /tours/<year> hub rules), the publish
// gate, that a new post is always a draft and a published one is never
// unpublished or re-dated, and that neither the post nor the press release
// carries a price, a banned claim or first-person copy.

import {
  buildTourMapFigures,
  storyGate,
  renderTourMapPost,
  renderTourMapPressRelease,
  tourMapSlug,
  STORY_GATE,
  buildPriceMoveFigures,
  priceMovesGate,
  priceMovesSql,
  renderPriceMovesPost,
  PRICE_MOVE_GATE,
  buildCityPriceFigures,
  cityPricesGate,
  renderCityPricesPost,
  CITY_PRICE_GATE
} from "./lib/data-stories.mjs";
import { buildTourLeagueFigures, tourLeagueGate, renderTourLeaguePost, tourLeagueSql, percentile, TOUR_LEAGUE_GATE } from "./lib/tour-league.mjs";
import { buildPriceIndexFigures, priceIndexGate, priceIndexSql, priceIndexBaseDate, renderPriceIndexPost, priceIndexSlug, PRICE_INDEX_GATE } from "./lib/price-index.mjs";
import { findFirstPersonPlural } from "./check-site-voice.mjs";

let passed = 0;
function assert(condition, message) {
  if (!condition) throw new Error(`data-stories: ${message}`);
  passed += 1;
}

const NOW_MS = Date.parse("2026-10-16T12:00:00Z");

const artists = [
  { slug: "artist-a", name: "Artist A", indexing_status: "indexable_with_substantial_content" },
  { slug: "artist-b", name: "Artist B", indexing_status: "indexable_with_substantial_content" },
  { slug: "artist-held", name: "Held", indexing_status: "review_required" }
];

let seq = 0;
function event(artist, datetime, extra = {}) {
  seq += 1;
  return {
    id: `e-${seq}`,
    artist_slug: artist,
    artist_name: artist === "artist-a" ? "Artist A" : "Artist B",
    city: "Springfield",
    country: "United States Of America",
    venue: "Springfield Arena",
    datetime_iso: datetime,
    timezone: "America/Los_Angeles",
    tour_name: "The Big Tour",
    last_verified_at: "2026-10-15",
    ticketmaster_url: `https://www.ticketmaster.com/event/${seq}`,
    ...extra
  };
}

const events = [
  ...Array.from({ length: 6 }, (_, i) => event("artist-a", `2027-03-0${i + 1}T22:00:00Z`)),
  ...Array.from({ length: 5 }, (_, i) =>
    event("artist-b", `2027-05-0${i + 1}T19:00:00Z`, { city: "London", country: "Great Britain", venue: "The O2", timezone: "Europe/London" })
  ),
  // 05:00Z on 1 Jan 2027 is still 31 Dec 2026 in Los Angeles: not a 2027 date.
  event("artist-a", "2027-01-01T05:00:00Z"),
  event("artist-a", "2026-11-01T03:00:00Z"),
  event("artist-a", "2028-02-01T03:00:00Z"),
  event("artist-a", "2027-04-01T03:00:00Z", { ticketmaster_status_code: "cancelled" }),
  event("artist-held", "2027-04-02T03:00:00Z"),
  event("not-in-artists", "2027-04-03T03:00:00Z")
];

const figures = buildTourMapFigures(events, artists, { year: 2027, now: NOW_MS });
assert(figures.showCount === 11, `counts only upcoming, live, in-year shows by indexable artists (got ${figures.showCount})`);
assert(figures.artistCount === 2, "non-indexable and unknown artists are left out");
assert(figures.countryCount === 2, "United States spellings merge, Great Britain reads as United Kingdom");
assert(figures.topCountries[0].label === "United States", "country labels are normalised");
assert(figures.months[2].showCount === 6 && figures.months[4].showCount === 5, "months use the venue's local date");
assert(figures.months[0].showCount === 0, "a show on 31 Dec local time is not counted in January");
assert(figures.topCities[0].label === "Springfield" && figures.topCities[0].showCount === 6, "cities rank by dates");
assert(figures.topVenues.every((row) => row.showCount >= STORY_GATE.minRankedShows), "rows below the ranking floor are not named");
assert(figures.asOf === "2026-10-16" && figures.latestVerified === "2026-10-15", "as-of and freshness dates are carried");

// The gate: this fixture is far too thin to publish.
const reasons = storyGate(figures, NOW_MS);
assert(reasons.some((reason) => reason.includes("shows")), "thin corpus fails the show floor");
assert(reasons.some((reason) => reason.includes("artists")), "thin corpus fails the artist floor");
const stale = storyGate({ ...figures, latestVerified: "2026-09-01" }, NOW_MS);
assert(stale.some((reason) => reason.includes("newest recheck")), "a stale corpus fails");
const healthy = {
  ...figures,
  showCount: 1000,
  artistCount: 50,
  countryCount: 10,
  topCities: [figures.topCities[0], figures.topCities[1], figures.topCities[0]],
  topVenues: [figures.topVenues[0], figures.topVenues[1], figures.topVenues[0]]
};
assert(storyGate(healthy, NOW_MS).length === 0, "a broad, fresh corpus passes");

// Rendering.
const story = { ...healthy, topCities: [...healthy.topCities], topCountries: figures.topCountries, topArtists: figures.topArtists };
const post = renderTourMapPost(story);
assert(/^status: draft$/m.test(post), "a new post is a draft");
assert(/^date: 2026-10-16$/m.test(post) && !/^updated:/m.test(post), "a new post is dated today with no updated date");
const refreshed = renderTourMapPost({ ...story, asOf: "2026-11-16" }, { date: "2026-10-16", status: "published" });
assert(/^status: published$/m.test(refreshed), "a refresh keeps a person's publish decision");
assert(/^date: 2026-10-16$/m.test(refreshed) && /^updated: 2026-11-16$/m.test(refreshed), "a refresh keeps the first date and sets updated");
const stillDraft = renderTourMapPost(story, { date: "2026-10-01", status: "anything-else" });
assert(/^status: draft$/m.test(stillDraft), "only an explicit published status survives");
assert(post.includes("not of every concert in 2027"), "the post says the counts cover tracked tours only");
assert(post.includes("(/tours/2027)"), "the live hub year links the tours hub");
const otherYear = renderTourMapPost({ ...story, year: 2028 });
assert(!otherYear.includes("/tours/"), "another year does not link a hub route that does not exist");

const release = renderTourMapPressRelease(story);
assert(release.startsWith("# DRAFT PRESS RELEASE — not sent."), "the release is marked as an unsent draft");
assert(!/[“"][^”"]{20,}[”"]\s*(?:said|says)/i.test(release) && !/\bsaid\b/i.test(release), "the release has no quotes");
assert(release.includes(`/blog/${tourMapSlug(2027)}`), "the release links the story");

for (const [name, text] of [["post", post], ["release", release]]) {
  assert(!/[$£€]\s?\d/.test(text), `${name} carries no price`);
  assert(!/\b(cheapest|lowest price|sold out|selling fast|last chance|prices? (?:drop|fall|rise))\b/i.test(text), `${name} carries no banned claim`);
  assert(findFirstPersonPlural(text).length === 0, `${name} does not speak as "we"`);
}

// Price moves: counts per site, same event and site only, no price figures.
const pmEvents = Array.from({ length: 60 }, (_, i) =>
  event(i % 2 ? "artist-a" : "artist-b", `2027-02-${String((i % 27) + 1).padStart(2, "0")}T22:00:00Z`)
);
const pmRow = (ev, base, latest, extra = {}) => ({
  artist_slug: ev.artist_slug,
  provider: "vivid-seats",
  event_id: ev.id,
  currency: "USD",
  base_date: "2026-09-17",
  base_price: base,
  latest_date: "2026-10-16",
  latest_price: latest,
  ...extra
});
const pmRows = [
  ...pmEvents.map((ev, i) => pmRow(ev, 100, i < 30 ? 80 : i < 50 ? 120 : 101)),
  pmRow(pmEvents[0], 100, 50, { provider: "seatgeek" }),
  pmRow(pmEvents[1], 100, 50, { latest_date: "2026-10-01" }),
  pmRow(pmEvents[2], 100, 50, { base_date: "2026-10-10", provider: "ticketnetwork" }),
  pmRow(pmEvents[3], 0, 50, { provider: "stubhub-international" }),
  pmRow({ id: "gone", artist_slug: "artist-a" }, 100, 50, { provider: "ticketnetwork" })
];
const pmArtists = [...artists, ...Array.from({ length: 9 }, (_, i) => ({ slug: `x${i}`, name: `X${i}`, indexing_status: "indexable_with_substantial_content" }))];
const pm = buildPriceMoveFigures(pmRows, pmEvents, pmArtists, { now: NOW_MS });
assert(pm.sites.length === 1 && pm.sites[0].site === "vivid-seats", "only price-lane sites with valid, in-window rows count");
assert(pm.sites[0].lower === 30 && pm.sites[0].higher === 20 && pm.sites[0].same === 10, "moves inside 2% count as about the same");
assert(pm.sites[0].dates === 60 && pm.sites[0].artistCount === 2, "dates and artists are counted per site");
assert(priceMovesGate(pm).sites.length === 0, `a site needs ${PRICE_MOVE_GATE.minArtistsPerSite}+ artists to clear the gate`);
const wide = { ...pm, sites: [{ ...pm.sites[0], artistCount: 12 }] };
assert(priceMovesGate(wide).sites.length === 1, "a broad site clears the gate");
const pmPost = renderPriceMovesPost(wide);
assert(/^status: draft$/m.test(pmPost), "a new price-moves post is a draft");
assert(!/[$£€]\s?\d/.test(pmPost) && !/\bUSD\b/.test(pmPost), "the price-moves post prints no price");
assert(!/\b(cheapest|lowest price|will (?:fall|drop|rise)|best time)\b/i.test(pmPost), "the price-moves post makes no ranking or forecast claim");
assert(findFirstPersonPlural(pmPost).length === 0, "the price-moves post does not speak as \"we\"");
assert(priceMovesSql("2026-10-17").includes("date('2026-10-17','-31 day')"), "the query is anchored on the as-of date");
let rejected = false;
try { priceMovesSql("2026-10-17'; DROP"); } catch { rejected = true; }
assert(rejected, "the query refuses anything but a plain date");

// Same tour, different city: one site per tour, each city's next date, one
// country and currency, gated snapshots only.
const CITIES = ["Austin", "Boston", "Chicago", "Denver", "El Paso", "Fresno", "Gary", "Houston", "Irvine", "Jackson"];
const cityEvents = [];
for (const [i, city] of CITIES.entries()) {
  // Two dates per city; only the earlier one may be used.
  cityEvents.push(event("artist-a", `2027-03-${String(i + 1).padStart(2, "0")}T22:00:00Z`, { city, venue: `${city} Hall` }));
  cityEvents.push(event("artist-a", `2027-04-${String(i + 1).padStart(2, "0")}T22:00:00Z`, { city, venue: `${city} Hall` }));
}
cityEvents.push(event("artist-a", "2027-05-01T19:00:00Z", { city: "London", country: "Great Britain", venue: "The O2", timezone: "Europe/London" }));
cityEvents.push(event("artist-a", "2027-05-02T22:00:00Z", { city: "Tucson", venue: "Tucson Hall", tour_name: "" }));
const fresh = "2026-10-16T10:00:00.000Z";
const lane = (provider, price, extra = {}) => ({ provider, price, currency: "USD", fetchedAt: fresh, status: "ok", ...extra });
const priced = cityEvents.map((ev, i) => {
  const cityIndex = Math.floor(i / 2);
  const prices = [];
  if (ev.city === "London") prices.push(lane("Vivid Seats", 900));
  else if (ev.city === "Tucson") prices.push(lane("Vivid Seats", 5));
  else if (i % 2) prices.push(lane("Vivid Seats", 1)); // a later date's lower figure must not be used
  else {
    prices.push(lane("Vivid Seats", 40 + cityIndex * 10));
    if (cityIndex < 3) prices.push(lane("TicketNetwork", 20));
    if (cityIndex === 9) prices.push(lane("StubHub International", 10, { fetchedAt: "2026-10-01T00:00:00.000Z" }));
    if (cityIndex === 8) prices.push(lane("SeatGeek", 10));
  }
  return { ...ev, prices };
});
const LIVE = new Set(["vivid-seats", "ticketnetwork", "stubhub-international"]);
const cityFigures = buildCityPriceFigures(priced, cityEvents, artists, { now: NOW_MS, priceGuideArtists: new Set(["artist-a"]), availableSites: LIVE });
const tour = cityFigures.tours[0];
assert(cityFigures.tours.length === 1 && tour.site === "vivid-seats", "the site pricing the most cities is chosen; other sites are not shown");
assert(tour.cityCount === 10 && tour.country === "United States", "the tour is compared inside its main country");
assert(tour.low.price === 40 && tour.low.city === "Austin" && tour.high.price === 130, "each city uses its next date, never a lower later date");
assert(tour.cities.every((row) => row.capturedAt === fresh), "every figure carries its capture time");
assert(tour.path === "/artists/artist-a/ticket-prices", "a registered price guide is linked");
assert(cityFigures.doubledCount === 1 && tour.ratio === 3.2, "the gap is high over low, rounded down (3.25 reads 3.2)");
const nearDouble = buildCityPriceFigures(
  priced.map((show) => ({ ...show, prices: show.prices.map((lane) => (lane.provider === "Vivid Seats" && lane.price >= 40 && lane.price <= 130 ? { ...lane, price: 40 + ((lane.price - 40) / 10) * 4.3 } : lane)) })),
  cityEvents, artists, { now: NOW_MS, availableSites: LIVE }
).tours[0];
assert(nearDouble.ratio === 1.9 && nearDouble.high.price < nearDouble.low.price * 2, "a 1.97x gap reads 1.9x, never 2x");
const offline = buildCityPriceFigures(priced, cityEvents, artists, { now: NOW_MS, availableSites: new Set(["ticketnetwork"]) });
assert(offline.tours.length === 0, "a site whose buttons production is not rendering contributes no figure");
assert(buildCityPriceFigures(priced, cityEvents, artists, { now: NOW_MS }).tours.length === 0, "no availability answer means no figures");
// The largest (country, currency) market wins, not two successive modes:
// 5 US/USD + 4 CA/USD + 8 CA/CAD picks the 8 Canadian dollar cities.
const marketEvents = [];
const marketPriced = [];
for (const [i, [country, currency]] of [...Array(5).fill(["United States", "USD"]), ...Array(4).fill(["Canada", "USD"]), ...Array(8).fill(["Canada", "CAD"])].entries()) {
  const ev = event("artist-b", `2027-06-${String(i + 1).padStart(2, "0")}T22:00:00Z`, { city: `Town ${i}`, country, venue: `Hall ${i}` });
  marketEvents.push(ev);
  marketPriced.push({ ...ev, prices: [lane("Vivid Seats", 50 + i, { currency })] });
}
const market = buildCityPriceFigures(marketPriced, marketEvents, artists, { now: NOW_MS, availableSites: LIVE }).tours[0];
assert(market && market.country === "Canada" && market.currency === "CAD" && market.cityCount === 8, "the largest country-currency group is the market");
assert(cityPricesGate(cityFigures).length === 1, `${CITY_PRICE_GATE.minTours} tours are needed to publish`);
const thin = buildCityPriceFigures(priced.slice(0, 14), cityEvents, artists, { now: NOW_MS, availableSites: LIVE });
assert(thin.tours.length === 0, `a tour needs ${CITY_PRICE_GATE.minCitiesPerTour}+ priced cities`);
const stalePrices = buildCityPriceFigures(priced, cityEvents, artists, { now: NOW_MS + 4 * 86400000, availableSites: LIVE });
assert(stalePrices.tours.length === 0, "snapshots older than the freshness window are left out");
const cityPost = renderCityPricesPost(cityFigures);
assert(/^status: draft$/m.test(cityPost), "a new city-prices post is a draft");
assert(cityPost.includes("$40") && cityPost.includes("16 October, 10:00 UTC") && cityPost.includes("| Vivid Seats |"), "each printed price names its site and capture time");
assert(cityPost.includes("included fees may differ") && !/before fees/i.test(cityPost), "the fee caveat is the site's own disclosure");
assert(cityPost.includes("one tour per artist"), "the method states the one-tour-per-artist rule");
assert(!cityPost.includes("TicketNetwork") && !cityPost.includes("StubHub"), "sites are never set against each other");
assert(!/\b(cheapest|lowest price|will (?:fall|drop|rise)|best time|sold out)\b/i.test(cityPost), "the city-prices post makes no banned claim");
assert(findFirstPersonPlural(cityPost).length === 0, "the city-prices post does not speak as \"we\"");

// Tour league table: median of each date's lowest listed price, US only.
const leagueArtists = [];
const leagueEvents = [];
const leagueRows = [];
for (let a = 0; a < 13; a += 1) {
  const slug = `league-${a}`;
  leagueArtists.push({ slug, name: `League ${a}`, indexing_status: "indexable_with_substantial_content" });
  for (let d = 0; d < 7; d += 1) {
    const ev = event(slug, `2027-0${(d % 6) + 2}-1${d}T22:00:00Z`, { artist_name: `League ${a}`, city: `City ${d}`, venue: `Hall ${d}`, tour_name: `League ${a} Tour` });
    leagueEvents.push(ev);
    const base = 100 + a * 20 + d;
    leagueRows.push({ artist_slug: slug, event_id: ev.id, provider: "vivid-seats", currency: "USD", observed_date: "2026-10-15", price: base + 10 });
    leagueRows.push({ artist_slug: slug, event_id: ev.id, provider: "ticketnetwork", currency: "USD", observed_date: "2026-10-16", price: base });
  }
}
// A glitch price far below the other sites, a non-US show and a final-week show must not count.
const glitchEvent = leagueEvents[0];
leagueRows.push({ artist_slug: "league-0", event_id: glitchEvent.id, provider: "stubhub-international", currency: "USD", observed_date: "2026-10-16", price: 12 });
leagueRows.push({ artist_slug: "league-0", event_id: glitchEvent.id, provider: "vivid-seats", currency: "GBP", observed_date: "2026-10-16", price: 1 });
const nonUs = event("league-0", "2027-02-01T22:00:00Z", { country: "Canada" });
leagueEvents.push(nonUs);
leagueRows.push({ artist_slug: "league-0", event_id: nonUs.id, provider: "ticketnetwork", currency: "USD", observed_date: "2026-10-16", price: 5000 });
const lg = buildTourLeagueFigures(leagueRows, leagueEvents, leagueArtists, { now: NOW_MS });
assert(lg.tourCount === 13 && lg.totalDates === 91, "every artist with 6+ US dates is counted, other countries are not");
assert(lg.tours[0].slug === "league-12" && lg.tours.at(-1).slug === "league-0", "tours are ranked by median, highest first");
assert(lg.tours.at(-1).median === 103, "the glitch price is dropped and the median uses each date's lowest site");
assert(percentile([1, 2, 3, 4], 0.5) === 2.5 && percentile([5], 0.25) === 5, "percentiles interpolate");
assert(tourLeagueGate(lg).length === 0, "13 tours clear the gate");
assert(tourLeagueGate(buildTourLeagueFigures(leagueRows.slice(0, 20), leagueEvents, leagueArtists, { now: NOW_MS })).length > 0, "too few tours is refused");
assert(buildTourLeagueFigures(leagueRows, leagueEvents, leagueArtists, { now: NOW_MS + 5 * 86400000 }).tourCount === 0, "readings older than 3 days are left out");
assert(/where observed_date >= date\('2026-11-02'/i.test(tourLeagueSql("2026-11-02")) && TOUR_LEAGUE_GATE.minDatesPerTour === 6, "the query is dated and the gate is set");
const leaguePost = renderTourLeaguePost(lg);
assert(/^status: draft$/m.test(leaguePost), "a new league post is a draft");
assert(leaguePost.includes("[League 12](/artists/league-12)") && leaguePost.includes("not a checkout total") && leaguePost.includes("not a forecast"), "the post links tours and carries the caveats");
assert(findFirstPersonPlural(leaguePost).length === 0, "the league post does not speak as \"we\"");

// Price Index: same dates at two readings 30 days apart.
const PI_NOW = Date.parse("2026-11-16T12:00:00Z");
const piEvents = [];
const piArtists = [];
const piNow = [];
const piBase = [];
for (let a = 0; a < 13; a += 1) {
  const slug = `idx-${a}`;
  piArtists.push({ slug, name: `Idx ${a}`, indexing_status: "indexable_with_substantial_content" });
  for (let d = 0; d < 7; d += 1) {
    const ev = event(slug, `2027-0${(d % 6) + 2}-1${d}T22:00:00Z`, { artist_name: `Idx ${a}`, city: `City ${d}`, venue: `Hall ${d}`, tour_name: `Idx ${a} Tour` });
    piEvents.push(ev);
    const base = 100 + a * 10 + d;
    // even tours fall 10%, odd tours rise 10%, tour 0 date 0 is flat
    const next = a === 0 && d === 0 ? base : a % 2 === 0 ? base * 0.9 : base * 1.1;
    piBase.push({ artist_slug: slug, event_id: ev.id, provider: "vivid-seats", currency: "USD", observed_date: "2026-10-16", price: base });
    piNow.push({ artist_slug: slug, event_id: ev.id, provider: "vivid-seats", currency: "USD", observed_date: "2026-11-15", price: next });
  }
}
// A date priced only now (new listing) must not be compared with anything.
const piNew = event("idx-1", "2027-05-05T22:00:00Z", { artist_name: "Idx 1", tour_name: "Idx 1 Tour" });
piEvents.push(piNew);
piNow.push({ artist_slug: "idx-1", event_id: piNew.id, provider: "vivid-seats", currency: "USD", observed_date: "2026-11-15", price: 999 });
const stamp = (rows) => rows.map((r) => ({ last_observed_at: `${r.observed_date}T08:00:00`, ...r }));
const px = buildPriceIndexFigures(stamp(piNow), stamp(piBase), piEvents, piArtists, { now: PI_NOW });
assert(px.tourCount === 13 && px.matchedDates === 91, "only dates priced at both readings are compared");
assert(px.lower === 48 && px.higher === 42 && px.same === 1, "lower, higher and about-the-same are counted per date");
assert(px.tours.find((t) => t.slug === "idx-2").typicalDateChangePct === -10 && px.tours.find((t) => t.slug === "idx-1").typicalDateChangePct === 10, "typical change per date is the median of each date's own change");
assert(px.baseAsOf === priceIndexBaseDate(px.asOf) && px.baseAsOf === "2026-10-17", "the earlier reading is 30 days before");
assert(/where observed_date >= date\('2026-11-16'/i.test(priceIndexSql("2026-11-16")), "the query is dated");
assert(priceIndexGate(px).includes(`only ${px.matchedDates} dates are priced at both readings; the Index needs ${PRICE_INDEX_GATE.minMatchedDates}`), "too few matched dates is refused");
const pxBig = { ...px, matchedDates: 900, largestTourShare: 0.2 };
assert(priceIndexGate(pxBig).some((r) => r.includes("one tour is 20%")), "a dominant tour is refused");
assert(priceIndexGate({ ...pxBig, largestTourShare: 0.05 }).length === 0, "a broad sample clears the gate");
assert(buildPriceIndexFigures(piNow, [], piEvents, piArtists, { now: PI_NOW }).matchedDates === 0, "no earlier reading means nothing is compared");
const pxPost = renderPriceIndexPost({ ...px, matchedDates: 900 });
assert(/^status: draft$/m.test(pxPost) && pxPost.includes("not a checkout total") && pxPost.includes("not a forecast") && pxPost.includes("Cite this"), "the Index is a draft with caveats and a citation line");
assert(pxPost.includes("US dollars as listed, not converted") && !/\b(cheapest|fee-inclusive|all-in|save|will (?:fall|drop|rise))\b/i.test(pxPost), "no fee-inclusive, savings or forecast claim");
assert(!/StubHub International (?:is|was) (?:cheaper|lower)|than Vivid/i.test(pxPost), "sites are never set against each other");
assert(findFirstPersonPlural(pxPost).length === 0, "the Index does not speak as \"we\"");
assert(renderPriceIndexPost(px, { date: "2026-11-01", status: "published" }).includes("status: published"), "a published Index stays published");

// Exact +/-2% moves are "about the same", not float-noise lower/higher.
const edgeEvents = [];
const edgeArtists = [{ slug: "edge", name: "Edge", indexing_status: "indexable_with_substantial_content" }];
const edgeNow = [];
const edgeBase = [];
for (let d = 0; d < 6; d += 1) {
  const ev = event("edge", `2027-0${d + 2}-10T22:00:00Z`, { artist_name: "Edge", tour_name: "Edge Tour" });
  edgeEvents.push(ev);
  edgeBase.push({ artist_slug: "edge", event_id: ev.id, provider: "vivid-seats", currency: "USD", observed_date: "2026-10-17", price: 100 });
  edgeNow.push({ artist_slug: "edge", event_id: ev.id, provider: "vivid-seats", currency: "USD", observed_date: "2026-11-15", price: d % 2 ? 102 : 98 });
}
const edge = buildPriceIndexFigures(stamp(edgeNow), stamp(edgeBase), edgeEvents, edgeArtists, { now: PI_NOW });
assert(edge.same === 6 && edge.lower === 0 && edge.higher === 0 && edge.tours[0].lower === 0 && edge.tours[0].higher === 0, "exactly +/-2% counts as about the same, pooled and per tour");

// The earlier reading must come from on or before its own date, tested against one history with both endpoints.
const { DatabaseSync } = await import("node:sqlite");
const db = new DatabaseSync(":memory:");
db.exec("CREATE TABLE provider_pricing_daily (artist_slug TEXT, event_id TEXT, provider TEXT, currency TEXT, observed_date TEXT, low_price_last REAL, observations INTEGER, last_observed_at TEXT)");
const insert = db.prepare("INSERT INTO provider_pricing_daily VALUES (?, ?, ?, ?, ?, ?, ?, ?)");
for (const ev of edgeEvents) {
  insert.run("edge", ev.id, "vivid-seats", "USD", "2026-10-17", 100, 3, "2026-10-17T08:00:00");
  insert.run("edge", ev.id, "vivid-seats", "USD", "2026-11-15", 150, 2, "2026-11-15T08:00:00");
}
const histNow = db.prepare(priceIndexSql("2026-11-16")).all().map((r) => ({ ...r, price: r.price }));
const histBase = db.prepare(priceIndexSql(priceIndexBaseDate("2026-11-16"))).all();
assert(histNow.length === 6 && histNow.every((r) => r.observed_date === "2026-11-15" && r.price === 150), "the latest query reads the latest rows");
assert(histBase.length === 6 && histBase.every((r) => r.observed_date === "2026-10-17" && r.price === 100), "the earlier query never reads a later row");
const hist = buildPriceIndexFigures(histNow, histBase, edgeEvents, edgeArtists, { now: PI_NOW });
assert(hist.tours[0].typicalDateChangePct === 50, "one history with both endpoints gives the real change, not zero");
assert(buildPriceIndexFigures(histNow, histNow.map((r) => ({ ...r })), edgeEvents, edgeArtists, { now: PI_NOW }).baseNewestReading === "", "a reading dated after its own as-of date is ignored");

// Same-sites sensitivity: a seller that appears or vanishes must not read as a price move.
const sEvents = [];
const sArtists = [{ slug: "sens", name: "Sens", indexing_status: "indexable_with_substantial_content" }];
const sNow = [];
const sBase = [];
for (let d = 0; d < 6; d += 1) {
  const ev = event("sens", `2027-0${d + 2}-12T22:00:00Z`, { artist_name: "Sens", tour_name: "Sens Tour" });
  sEvents.push(ev);
  const row = (provider, observed, price) => ({ artist_slug: "sens", event_id: ev.id, provider, currency: "USD", observed_date: observed, price });
  sBase.push(row("vivid-seats", "2026-10-17", 100), row("ticketnetwork", "2026-10-17", 90));
  sNow.push(row("vivid-seats", "2026-11-15", 120));
}
const sens = buildPriceIndexFigures(stamp(sNow), stamp(sBase), sEvents, sArtists, { now: PI_NOW });
assert(sens.typicalDateChangePct === 33.3 && sens.sensitivity.typicalDateChangePct === 20 && sens.sensitivity.dates === 6 && sens.sensitivity.datesWithChangedSellers === 6, "a vanished seller moves the headline but not the same-sites check");
const sPost = renderPriceIndexPost({ ...px, matchedDates: 900 }, null, [{ slug: "tour-price-index-november-2026", issue: "November 2026" }]);
assert(sPost.includes("## Same sites at both readings") && sPost.includes("[November 2026](/blog/tour-price-index-november-2026)"), "the post carries the same-sites check and the archive list");
assert(priceIndexSlug("2026-12-18") === "tour-price-index-december-2026" && sPost.includes(`/blog/${priceIndexSlug(px.asOf)}`), "each edition has its own dated URL");

// Carried prices: the rollup repeats an unchanged price on later days.
const cEvents = [];
const cArtists = [{ slug: "carry", name: "Carry", indexing_status: "indexable_with_substantial_content" }];
const cNow = [];
const cBase = [];
for (let d = 0; d < 8; d += 1) {
  const ev = event("carry", `2027-${String(d + 2).padStart(2, "0")}-14T22:00:00Z`, { artist_name: "Carry", tour_name: "Carry Tour" });
  cEvents.push(ev);
  const row = (observed, price, observations, seen) => ({ artist_slug: "carry", event_id: ev.id, provider: "vivid-seats", currency: "USD", observed_date: observed, price, observations, last_observed_at: seen });
  // Dates 0-5 are carried but were last captured recently; dates 6-7 were last captured months ago.
  cBase.push(row("2026-10-17", 100, 0, d < 6 ? "2026-10-10T08:00:00" : "2026-06-01T08:00:00"));
  cNow.push(row("2026-11-15", 100, 0, d < 6 ? "2026-10-10T08:00:00" : "2026-06-01T08:00:00"));
}
const carried = buildPriceIndexFigures(cNow, cBase, cEvents, cArtists, { now: PI_NOW });
assert(carried.matchedDates === 6 && carried.carried.earlier === 6 && carried.carried.latest === 6, "a recently captured carried price counts and is disclosed; one captured months ago is left out");
const pxPostCheck = renderPriceIndexPost({ ...px, matchedDates: 900 });
assert(pxPostCheck.includes("carried last-recorded prices") && pxPostCheck.includes("confirm the full total with the ticket site"), "the post discloses carried standing prices");

// Carried status follows the reading that supplies the lowest figure.
const mEvents = [];
const mArtists = [{ slug: "mixed", name: "Mixed", indexing_status: "indexable_with_substantial_content" }];
const mNow = [];
const mBase = [];
for (let d = 0; d < 6; d += 1) {
  const ev = event("mixed", `2027-0${d + 2}-16T22:00:00Z`, { artist_name: "Mixed", tour_name: "Mixed Tour" });
  mEvents.push(ev);
  const row = (provider, observed, price, observations) => ({ artist_slug: "mixed", event_id: ev.id, provider, currency: "USD", observed_date: observed, price, observations, last_observed_at: `${observed}T08:00:00` });
  for (const [list, day] of [[mBase, "2026-10-17"], [mNow, "2026-11-15"]]) {
    list.push(row("vivid-seats", day, 100, 0), row("ticketnetwork", day, 150, 4));
  }
}
const mixed = buildPriceIndexFigures(mNow, mBase, mEvents, mArtists, { now: PI_NOW });
assert(mixed.medianNowUsd === 100 && mixed.carried.earlier === 6 && mixed.carried.latest === 6, "a date whose lowest price is carried counts as carried even if a dearer site was freshly observed");

console.log(`data-stories: ${passed} assertions passed`);
