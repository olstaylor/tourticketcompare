// Date-controlled tests for the /tours/2027 hub derivation and page body.
// Run standalone (node scripts/tours-hub.test.mjs) and as part of
// `npm run test:mvp`.
//
// The hub counts reviewed events per artist and links each artist page. These
// tests lock what it may count (upcoming, not cancelled, in the year at the
// venue, artist in the catalog), that it never links a ticket site or an event
// page, and that it is indexable only while an indexable artist qualifies.

import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

let passed = 0;
function assert(condition, message) {
  if (!condition) throw new Error(`tours-hub: ${message}`);
  passed += 1;
}

const NOW_MS = Date.parse("2026-10-09T12:00:00Z");
Date.now = () => NOW_MS;

const load = (relativePath) => import(pathToFileURL(path.join(root, relativePath)));
const { deriveToursHub, deriveToursHubCityRuns, deriveHomeCityRuns, TOURS_HUB_INDEXABLE, TOURS_HUB_PATH } = await load("functions/_tours-hub.js");
const { renderToursHubBody } = await load("functions/[[path]].js");

const catalog = {
  artists: [
    { slug: "artist-a", name: "Artist A" },
    { slug: "artist-b", name: "Artist B" }
  ]
};

function event(id, artist, datetime, extra = {}) {
  return {
    id,
    artist_slug: artist,
    artist_name: artist,
    city: "Springfield",
    country: "United States",
    venue: "Springfield Arena",
    datetime_iso: datetime,
    timezone: "America/Los_Angeles",
    tour_name: "The Big Tour",
    ticketmaster_url: `https://www.ticketmaster.com/event/${id}`,
    ...extra
  };
}

const events = [
  event("a-1", "artist-a", "2027-03-01T03:00:00Z"),
  event("a-2", "artist-a", "2027-08-10T03:00:00Z", { city: "London", country: "United Kingdom" }),
  // 05:00Z on 1 Jan 2027 is still 31 Dec 2026 in Los Angeles.
  event("a-nye", "artist-a", "2027-01-01T05:00:00Z"),
  event("a-2026", "artist-a", "2026-11-01T03:00:00Z"),
  event("a-2028", "artist-a", "2028-02-01T03:00:00Z"),
  event("a-cancelled", "artist-a", "2027-05-01T03:00:00Z", { ticketmaster_status_code: "cancelled" }),
  event("b-1", "artist-b", "2027-06-01T03:00:00Z", { tour_name: "" }),
  event("unknown", "not-in-catalog", "2027-06-01T03:00:00Z")
];

const hub = deriveToursHub(events, catalog, 2027, NOW_MS);
assert(TOURS_HUB_PATH === "/tours/2027", "the hub lives at /tours/2027");
assert(hub.artistCount === 2, "only catalog artists with 2027 dates are listed");
assert(hub.showCount === 3, "past-year, next-year, cancelled and venue-local 2026 dates are not counted");
const [first, second] = hub.artists;
assert(first.artistSlug === "artist-a" && first.showCount === 2, "the artist with the most dates is first");
assert(first.cityCount === 2 && first.countries.length === 2, "cities and countries are counted per artist");
assert(first.firstMonth === 2 && first.lastMonth === 8, "months are read in the venue's local calendar");
assert(first.tourName === "The Big Tour", "a shared tour name is carried");
assert(second.tourName === "", "no tour name is invented when the dates carry none");
assert(first.path === "/artists/artist-a", "each row links the artist page");
assert(TOURS_HUB_INDEXABLE === true && hub.indexable === true, "the hub is indexable once an artist qualifies");
const linkableOnly = deriveToursHub(events, catalog, 2027, NOW_MS, ["artist-a"]);
assert(linkableOnly.artistCount === 1 && linkableOnly.artists[0].artistSlug === "artist-a", "artists whose own page is noindex are left out");
assert(deriveToursHub(events, catalog, 2027, NOW_MS, []).indexable === false, "with no indexable artist the hub is noindex");

const body = renderToursHubBody({ path: TOURS_HUB_PATH, hub, breadcrumb: [{ name: "2027 tours", path: TOURS_HUB_PATH }] });
assert(body.includes('href="/artists/artist-a"') && body.includes('href="/artists/artist-b"'), "the page links each artist page");
assert(!/ticketmaster\.com|\/events\/|\/api\/out/.test(body), "the page links no ticket site, event page or redirect");
assert(body.includes("Feb–Aug") && body.includes("2 dates"), "each row says how many dates and which months");
assert(!/(?:[$£€]|\b(?:USD|CAD|AUD|GBP|EUR)\s+)\d/.test(body), "the page carries no price figures");

// City runs: only 2+ dates in one city, in the year, for indexable artists, and
// each links the existing artist-city page.
const runEvents = [
  event("r-1", "artist-a", "2027-03-01T03:00:00Z"),
  event("r-2", "artist-a", "2027-03-02T03:00:00Z"),
  event("r-3", "artist-b", "2027-03-01T03:00:00Z")
];
const runs = deriveToursHubCityRuns(runEvents, ["artist-a", "artist-b"], 2027, NOW_MS);
assert(runs.every((run) => run.showCount >= 2 && run.path.includes("/tickets/")), "city runs are 2+ dates and link the artist-city page");
assert(!runs.some((run) => run.artistSlug === "artist-b"), "a single date in a city is not a run");
assert(deriveToursHubCityRuns(runEvents, [], 2027, NOW_MS).length === 0, "artists whose page is noindex have no runs");
assert(deriveToursHubCityRuns(runEvents, ["artist-a"], 2028, NOW_MS).length === 0, "runs outside the year are not counted");
const runBody = renderToursHubBody({ path: TOURS_HUB_PATH, hub: { ...hub, cityRuns: [{ artistSlug: "artist-a", path: "/artists/artist-a/tickets/springfield-united-states", city: "Springfield", country: "United States", showCount: 2, venueCount: 1 }] }, breadcrumb: [] });
assert(runBody.includes("Longest 2027 city runs") && runBody.includes('href="/artists/artist-a/tickets/springfield-united-states"'), "the page links each city run");

// Price-page links: shown only with three or more guides, name no price, and sit above the artist list.
const guideEntries = [["artist-a", "Artist A"], ["artist-b", "Artist B"], ["artist-c", "Artist C"]].map(([slug, name]) => ({ slug, name, path: `/artists/${slug}/ticket-prices`, showCount: 5 }));
const guideBody = renderToursHubBody({ path: TOURS_HUB_PATH, hub: { ...hub, priceGuides: guideEntries }, breadcrumb: [] });
assert(guideBody.includes("Compare checked ticket prices:") && guideBody.includes('href="/artists/artist-b/ticket-prices"'), "the hub links the biggest tours' price pages");
assert(guideBody.indexOf("Compare checked ticket prices:") < guideBody.indexOf("toursHubArtistsTitle"), "the price-page links sit above the artist list");
assert(!renderToursHubBody({ path: TOURS_HUB_PATH, hub: { ...hub, priceGuides: guideEntries.slice(0, 2) }, breadcrumb: [] }).includes("Compare checked ticket prices:"), "fewer than three guides show no link line");

// Only the first six runs sit above the artist list; the rest stay as links in a closed <details>.
const manyRuns = Array.from({ length: 10 }, (_, i) => ({ artistSlug: "artist-a", path: `/artists/artist-a/tickets/city-${i}-united-states`, city: `City ${i}`, country: "United States", showCount: 10 - i, venueCount: 1 }));
const manyBody = renderToursHubBody({ path: TOURS_HUB_PATH, hub: { ...hub, cityRuns: manyRuns }, breadcrumb: [] });
const [beforeMore, afterMore] = manyBody.split("<details");
assert((beforeMore.match(/city-\d-united-states/g) || []).length === 6, "six city runs show before the disclosure");
assert(afterMore.includes("Show 4 more city runs") && afterMore.includes("city-9-united-states"), "remaining runs stay linked inside the disclosure");
assert(runBody.indexOf("<details") === -1 || !runBody.includes("more city runs"), "a short list has no disclosure");

// Homepage city strip: only runs with two listed-price lanes on a date, so
// fixtures without price snapshots yield none, and noindex artists never appear.
assert(deriveHomeCityRuns(runEvents, ["artist-a", "artist-b"], NOW_MS).length === 0, "the homepage strip needs a priced run");
assert(deriveHomeCityRuns(runEvents, [], NOW_MS).length === 0, "the homepage strip skips noindex artists");

// The lead names the biggest tours by date count and jumps to the full list.
{
  const many = Array.from({ length: 10 }, (_, i) => ({ ...hub.artists[0], artistSlug: `artist-${i}`, artistName: `Artist ${i}`, path: `/artists/artist-${i}`, showCount: 20 - i }));
  const bigHub = { ...hub, artists: many, artistCount: many.length };
  const body = renderToursHubBody({ path: TOURS_HUB_PATH, hub: bigHub, breadcrumb: [] });
  const top = body.match(/<p class="tours-hub-top">[^]*?<\/p>/)?.[0] || "";
  assert(top.includes("Artist 0</a> (20 dates)") && top.includes('href="/artists/artist-0"'), "the lead names and links the artist with most dates");
  assert(body.indexOf("tours-hub-top") < body.indexOf('id="toursHubArtistsTitle"') && top.includes('href="#toursHubArtistsTitle"'), "the names sit above the list and jump to it");
  assert((top.match(/<a /g) || []).length === 9 && !top.includes("Artist 8") && top.includes("See all 10 artists"), "at most eight names plus the jump link");
  assert(!renderToursHubBody({ path: TOURS_HUB_PATH, hub, breadcrumb: [] }).includes("tours-hub-top"), "fewer than three artists: no name line");
}
const empty = renderToursHubBody({ path: TOURS_HUB_PATH, hub: deriveToursHub([], catalog, 2027, NOW_MS), breadcrumb: [] });
assert(empty.includes("No tracked artist has upcoming dates in 2027 yet"), "an empty hub says so");

const perCountry = first.byCountry;
assert(Object.keys(perCountry).length === first.countries.length, "per-country counts cover each country the artist plays");
assert(Object.values(perCountry).reduce((n, c) => n + c.showCount, 0) === first.showCount, "per-country dates add up to the artist's dates");
const withChips = renderToursHubBody({ path: TOURS_HUB_PATH, hub: { ...hub, countryChoices: [{ country: "United Kingdom", artistCount: 5 }] }, breadcrumb: [] });
assert(withChips.includes("data-country-chooser") && withChips.includes('data-country="United Kingdom"'), "country chips render");
assert(withChips.includes("data-by-country="), "each artist tile carries its per-country counts");
assert(!empty.includes("data-country-chooser"), "no chips when there is nothing to choose");

import { venueTypeFromName } from "../functions/_tours-hub.js";
assert(venueTypeFromName("Lucas Oil Stadium") === "stadium" && venueTypeFromName("Stade de France") === "stadium", "stadium is read from the venue name");
assert(venueTypeFromName("O2 Arena") === "arena", "arena is read from the venue name");
assert(venueTypeFromName("Madison Square Garden") === "" && venueTypeFromName("") === "" && venueTypeFromName(null) === "", "a venue whose name says neither is left unclassified");
assert(withChips.includes('data-size="stadium"') && withChips.includes("matched on the venue's name only"), "venue type chips and the name-only note render");

const withReport = renderToursHubBody({
  path: TOURS_HUB_PATH,
  hub: { ...hub, priceReport: { path: "/blog/have-2027-concert-ticket-prices-gone-down-since-first-listed", summary: "Prices were lower at 54% of comparisons.", dateModified: "2026-12-01" } },
  breadcrumb: []
});
assert(withReport.includes("Prices were lower at 54% of comparisons.") && withReport.includes("not a forecast") && withReport.includes("Dec 1, 2026"), "the price box quotes the published report with its date and caveat");
assert(withReport.indexOf('id="toursHubPriceTitle"') < withReport.indexOf("Filter artists by name"), "the research appears before the long artist list");
assert(withReport.includes('href="/blog/have-2027-concert-ticket-prices-gone-down-since-first-listed"'), "the original report stays directly linked");
assert(!withReport.includes('href="#toursHubCityRuns"'), "no city comparison link when there are no runs");
const withReportAndRuns = renderToursHubBody({
  path: TOURS_HUB_PATH,
  hub: {
    ...hub,
    countryChoices: [{ country: "United Kingdom", artistCount: 5 }],
    priceReport: { path: "/blog/report", summary: "A published comparison.", dateModified: "2026-12-01" },
    cityRuns: [{ artistSlug: first.artistSlug, city: "London", country: "United Kingdom", path: first.path + "/london", showCount: 3, venueCount: 1 }]
  },
  breadcrumb: []
});
assert(withReportAndRuns.indexOf("data-country-chooser") < withReportAndRuns.indexOf('id="toursHubPriceTitle"'), "country controls remain ahead of the research");
assert(withReportAndRuns.includes('href="#toursHubCityRuns"') && withReportAndRuns.includes('id="toursHubCityRuns"') && withReportAndRuns.includes('href="' + first.path + '/london"'), "research jumps to real city comparison links when available");
assert(!withChips.includes("toursHubPriceTitle") && !empty.includes("toursHubPriceTitle"), "no price box without a published report");

// "Next on sale" strip (/tours/2027): same gating as the artist-page cards.
const { renderToursHubNextOnSale } = await load("functions/[[path]].js");
const sgEnv = { IMPACT_SEATGEEK_BASE_TRACKING_URL: "https://seatgeek.example-impact.test/c/1" };
const sgEvent = (id, artist, datetime, extra = {}) =>
  event(id, artist, datetime, {
    seatgeek_url: `https://seatgeek.com/${artist}-tickets/concert/${id.replace(/\D/g, "") || "1"}`,
    provider_links: { seatgeek: { verified: true } },
    ...extra
  });
const stripSlugs = ["s-a", "s-b", "s-c", "s-d"];
const stripEvents = [
  sgEvent("s1", "s-a", "2027-03-01T03:00:00Z"),
  sgEvent("s2", "s-a", "2027-02-01T03:00:00Z"),
  sgEvent("s3", "s-b", "2027-04-01T03:00:00Z"),
  sgEvent("s4", "s-c", "2027-05-01T03:00:00Z"),
  sgEvent("s5", "s-d", "2027-06-01T03:00:00Z", { ticketmaster_status_code: "cancelled" }),
  sgEvent("s6", "s-x", "2027-02-15T03:00:00Z")
];
const stripNow = Date.parse("2026-12-02T09:00:00Z");
const strip = renderToursHubNextOnSale(stripEvents, sgEnv, stripSlugs, 2027, stripNow);
assert(strip.includes('id="next-on-sale"') && strip.includes("data-nosnippet") && strip.includes("as of"), "the strip renders, dated and out of snippets");
assert(strip.includes('data-cta-location="event_card"'), "strip seller buttons carry the event_card location");
assert((strip.match(/View artist page/g) || []).length === 3, "one show per artist (3 qualify), no duplicates");
assert(strip.indexOf("/artists/s-a") < strip.indexOf("/artists/s-b") && strip.indexOf("/artists/s-b") < strip.indexOf("/artists/s-c"), "soonest first, one per artist");
assert(!strip.includes("/artists/s-d") && !strip.includes("s-x"), "cancelled shows and artists outside the hub list are left out");
assert(renderToursHubNextOnSale(stripEvents.slice(0, 3), sgEnv, stripSlugs, 2027, stripNow) === "", "fewer than three artists omits the block");
assert(renderToursHubNextOnSale(stripEvents, {}, stripSlugs, 2027, stripNow) === "", "no live seller lane omits the block");
assert(renderToursHubNextOnSale(stripEvents, sgEnv, [], 2027, stripNow) === "", "an empty hub list omits the block");
const withStrip = renderToursHubBody({ path: TOURS_HUB_PATH, hub: { ...hub, nextOnSaleHtml: strip }, breadcrumb: [] });
assert(withStrip.includes('id="next-on-sale"') && withStrip.includes("<h2>Upcoming shows"), "retains the old anchor and labels this as show dates");
assert(withStrip.indexOf('id="toursHubArtistsTitle"') < withStrip.indexOf('id="next-on-sale"'), "the artists and filters come before the show strip");
assert(withStrip.indexOf("Filter artists by name") < withStrip.indexOf('id="next-on-sale"'), "the name filter is available before the show strip");
assert(!body.includes("next-on-sale"), "no strip without data");

console.log(`tours-hub: ${passed} assertions passed`);
