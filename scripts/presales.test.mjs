// Date-controlled tests for Ticketmaster presale windows: the shared
// derivation (functions/_presales.js), the /artists/<artist>/presale page, the
// presale section of /on-sale and the presale line on artist pages.
// Run standalone (node scripts/presales.test.mjs) and as part of the quick lane.
//
// These lock what the feature may and may not show: only a window's name and
// times (never a code, description or link), only windows still open or ahead,
// only on upcoming scheduled dates, grouped across dates only when identical,
// and a page that is indexable only while a presale is near.

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ORIGIN = "https://tourticketcompare.com";

let passed = 0;
function assert(condition, message) {
  if (!condition) throw new Error(`presales: ${message}`);
  passed += 1;
}

const NOW_ISO = "2026-10-05T12:00:00Z";
const NOW_MS = Date.parse(NOW_ISO);
Date.now = () => NOW_MS;
const DAY = 86400000;
const iso = (ms) => new Date(ms).toISOString().replace(".000Z", "Z");

const read = (relativePath) => fs.readFile(path.join(root, relativePath), "utf8");
const load = (relativePath) => import(pathToFileURL(path.join(root, relativePath)));
const presalesModule = await load("functions/_presales.js");
const policy = await load("functions/_route-indexability.js");
const middlewareModule = await load("functions/_middleware.js");
const sitemapModule = await load("functions/sitemap.xml.js");
const { normalizePresaleWindows, deriveArtistPresales, deriveUpcomingPresales, deriveIndexablePresalePages, presalePath } = presalesModule;

// ─── part 1: normalisation ─────────────────────────────────────────────────

{
  const windows = normalizePresaleWindows(
    [
      { name: "  Artist   Presale ", startDateTime: iso(NOW_MS + 2 * DAY), endDateTime: iso(NOW_MS + 3 * DAY), description: "code LOVE", url: "https://example.com" },
      { name: "Card Presale", startDateTime: iso(NOW_MS + DAY), endDateTime: iso(NOW_MS + 2 * DAY) },
      { name: "Ended Presale", startDateTime: iso(NOW_MS - 3 * DAY), endDateTime: iso(NOW_MS - DAY) },
      { name: "Fan Presale code: LOVE24", startDateTime: iso(NOW_MS + DAY), endDateTime: iso(NOW_MS + 2 * DAY) },
      { name: "Sign up at https://example.com", startDateTime: iso(NOW_MS + DAY), endDateTime: iso(NOW_MS + 2 * DAY) },
      { name: "Backwards", startDateTime: iso(NOW_MS + 3 * DAY), endDateTime: iso(NOW_MS + 2 * DAY) },
      { name: "Placeholder", startDateTime: "9999-12-31T00:00:00Z", endDateTime: "9999-12-31T01:00:00Z" },
      { name: "No end", startDateTime: iso(NOW_MS + DAY) },
      { name: "", startDateTime: iso(NOW_MS + DAY), endDateTime: iso(NOW_MS + 2 * DAY) },
      { name: "Card Presale", startDateTime: iso(NOW_MS + DAY), endDateTime: iso(NOW_MS + 2 * DAY) }
    ],
    NOW_MS
  );
  assert(windows.length === 2, "only valid, live, safe windows survive, once each");
  assert(windows[0].name === "Card Presale" && windows[1].name === "Artist Presale", "windows sort by start and names are tidied");
  assert(windows.every((window) => Object.keys(window).join() === "name,start,end"), "only name, start and end are kept");
  assert(!JSON.stringify(windows).match(/LOVE|example\.com/), "no code, description or link survives");
  for (const name of ["Fan Presale code LOVE24", "use code LOVE24", "Password LOVE24", "Presale PIN 1234", "tickets.example.com/presale", "Sign up at Example.co"]) {
    assert(!presalesModule.presaleNameSafe(name), `an unpunctuated code or bare link is refused: ${name}`);
  }
  for (const name of ["Citi Cardmember Presale", "Verified Fan Presale", "Live Nation Presale", "Spotify Fans First"]) {
    assert(presalesModule.presaleNameSafe(name), `an ordinary presale name is kept: ${name}`);
  }
  for (const name of ["Marketing Comps", "Artist Comp", "Complimentary Tickets"]) {
    assert(!presalesModule.presaleNamePublic(name), `an allocation no fan can buy into is not listed: ${name}`);
  }
  assert(presalesModule.presaleNamePublic("Amex Reserved Tickets") && presalesModule.presaleNamePublic("Compass Card Presale"), "ordinary names, and words that only start with comp, are kept");
  assert(
    normalizePresaleWindows([{ name: "Marketing Comps", startDateTime: iso(NOW_MS + DAY), endDateTime: iso(NOW_MS + 2 * DAY) }], NOW_MS).length === 0,
    "a comps allocation never reaches a presale list"
  );
  assert(normalizePresaleWindows(null).length === 0 && normalizePresaleWindows("x").length === 0, "non-lists give no windows");
  assert(presalePath("oasis") === "/artists/oasis/presale", "one URL per artist");
}

// ─── part 2: derivation and gate ───────────────────────────────────────────

const ARTIST = { slug: "oasis", name: "Oasis" };

function fixtureEvent({ id, city, venue, iso: when, presales, onsale = "", timezone = "Europe/London", artist = ARTIST, status }) {
  const tm = `https://www.ticketmaster.com/event/${id.toUpperCase()}`;
  return {
    id,
    artist_slug: artist.slug,
    artist_name: artist.name,
    event_name: `${artist.name}: Fixture Tour`,
    city,
    country: "United Kingdom",
    venue,
    datetime_iso: when,
    timezone,
    tour_name: "",
    status: onsale ? "announced" : "on-sale",
    public_onsale_at: onsale,
    ...(presales ? { presales } : {}),
    ...(status ? { ticketmaster_status_code: status } : {}),
    ticketmaster_event_id: id.toUpperCase(),
    ticketmaster_url: tm,
    source_type: "ticketmaster",
    source_url: tm,
    last_verified_at: "2026-10-01",
    provider_links: { ticketmaster: { event_id: id.toUpperCase(), url: tm, verified: true, last_verified_at: "2026-10-01" } },
    verification_status: "human_verified"
  };
}

const SHARED = { name: "Oasis Fan Presale", start: iso(NOW_MS + 2 * DAY), end: iso(NOW_MS + 3 * DAY) };
const OPEN = { name: "Card Presale", start: iso(NOW_MS - DAY), end: iso(NOW_MS + DAY) };
const FAR = { name: "Venue Presale", start: iso(NOW_MS + 45 * DAY), end: iso(NOW_MS + 46 * DAY) };
const EVENTS = [
  fixtureEvent({ id: "ps-man-1", city: "Manchester", venue: "Heaton Park", iso: iso(NOW_MS + 200 * DAY), presales: [OPEN, SHARED], onsale: iso(NOW_MS + 4 * DAY) }),
  fixtureEvent({ id: "ps-man-2", city: "Manchester", venue: "Heaton Park", iso: iso(NOW_MS + 201 * DAY), presales: [SHARED], onsale: iso(NOW_MS + 4 * DAY) }),
  fixtureEvent({ id: "ps-lon-1", city: "London", venue: "Wembley Stadium", iso: iso(NOW_MS + 210 * DAY), presales: [FAR], onsale: iso(NOW_MS + 50 * DAY) }),
  fixtureEvent({ id: "ps-lon-2", city: "London", venue: "Wembley Stadium", iso: iso(NOW_MS + 211 * DAY) }),
  fixtureEvent({ id: "ps-cdf-1", city: "Cardiff", venue: "Principality Stadium", iso: iso(NOW_MS + 220 * DAY) }),
  fixtureEvent({ id: "ps-cdf-2", city: "Cardiff", venue: "Principality Stadium", iso: iso(NOW_MS + 221 * DAY) }),
  // Never listed: a past show and a postponed one.
  fixtureEvent({ id: "ps-past", city: "Dublin", venue: "Croke Park", iso: iso(NOW_MS - DAY), presales: [SHARED] }),
  fixtureEvent({ id: "ps-held", city: "Glasgow", venue: "Hampden Park", iso: iso(NOW_MS + 230 * DAY), presales: [SHARED], status: "postponed" }),
  // Another artist's window.
  fixtureEvent({ id: "other-1", city: "Leeds", venue: "Roundhay Park", iso: iso(NOW_MS + 100 * DAY), presales: [SHARED], artist: { slug: "metallica", name: "Metallica" } })
];

{
  const view = deriveArtistPresales(EVENTS, ARTIST.slug, NOW_MS);
  assert(view.windowCount === 3, "identical windows group across dates; others stay separate");
  const shared = view.windows.find((window) => window.name === SHARED.name);
  assert(shared.shows.map((show) => show.id).join() === "ps-man-1,ps-man-2", "a window lists only this artist's upcoming scheduled dates that carry it");
  assert(view.windows[0].name === OPEN.name && view.windows[0].open, "an open window comes first and is marked open");
  assert(view.openCount === 1 && view.nextWindow?.name === SHARED.name, "the next window is the first not yet open");
  assert(view.coveredShowCount === 3 && view.showCount === 6, "counts cover the dates with windows and every upcoming date");
  assert(view.indexWindowCount === 2, "only windows open or opening within the index window count toward the gate");
  assert(view.publicOnsales.length === 3, "upcoming public on-sales are listed for the same dates");
  assert(view.indexable, "a near presale makes the page indexable");

  const farOnly = deriveArtistPresales([EVENTS[2], EVENTS[3]], ARTIST.slug, NOW_MS);
  assert(farOnly.windowCount === 1 && !farOnly.indexable, "a presale more than 30 days out lists but does not index");
  const STALE = { name: "VIP Packages Onsale", start: iso(NOW_MS - 120 * DAY), end: iso(NOW_MS + 60 * DAY) };
  const staleOnly = deriveArtistPresales([fixtureEvent({ id: "ps-stale", city: "Leeds", venue: "Roundhay Park", iso: iso(NOW_MS + 90 * DAY), presales: [STALE] })], ARTIST.slug, NOW_MS);
  assert(staleOnly.openCount === 1 && staleOnly.indexWindowCount === 0 && !staleOnly.indexable, "a window open for months lists as open but does not index");
  const none = deriveArtistPresales([EVENTS[3]], ARTIST.slug, NOW_MS);
  assert(!none.indexable && none.windowCount === 0, "no presale, no index");
  assert(policy.presalePageGate({ showCount: 0, indexWindowCount: 0 }).reasons.join() === "no_upcoming_shows,no_presale_window", "the gate reports its reasons");
  assert(policy.PRESALE_SEARCH_HOLDOUT_SLUGS.size === 18, "the owner-approved presale holdout is the 18 pages approved on 2026-12-19");
  assert(policy.presalePageGate({ artistSlug: "rush", showCount: 3, indexWindowCount: 2 }).reasons.includes("owner_search_holdout"), "a holdout presale page stays noindex even with an open window");
  assert(policy.presalePageGate({ artistSlug: "morgan-wallen", showCount: 3, indexWindowCount: 2 }).indexable, "a presale page outside the holdout keeps the window gate only");

  const calendar = deriveUpcomingPresales(EVENTS, NOW_MS);
  assert(calendar.artistCount === 2 && calendar.windowCount === 4, "/on-sale lists every artist's live windows within the lookahead");
  assert(calendar.artists[0].artistSlug === "oasis", "artists order by their earliest window");
  const staleCalendar = deriveUpcomingPresales([fixtureEvent({ id: "ps-stale-cal", city: "Leeds", venue: "Roundhay Park", iso: iso(NOW_MS + 90 * DAY), presales: [STALE] })], NOW_MS);
  assert(staleCalendar.windowCount === 0, "/on-sale leaves out a window that has been open for months");

  assert(deriveIndexablePresalePages(EVENTS, ["oasis"], NOW_MS).map((page) => page.path).join() === "/artists/oasis/presale", "only indexable artists' near presales are listed for the sitemap");
  assert(deriveIndexablePresalePages(EVENTS, [], NOW_MS).length === 0, "a non-indexable artist has no listed presale page");
}

// ─── part 3: rendered routes ───────────────────────────────────────────────

const baseAssets = new Map();
for (const file of ["index.html", "data/catalog.json", "data/artists.json", "data/guides-content.json", "data/blog-content.json"]) {
  baseAssets.set(`/${file}`, await read(`public/${file}`));
}
baseAssets.set("/", baseAssets.get("/index.html"));

function env(events) {
  const assets = new Map(baseAssets);
  assets.set("/data/events.json", JSON.stringify(events));
  return {
    MOCK_MODE: "false",
    ALLOW_MOCK_PRICES: "false",
    TICKETMASTER_DISCOVERY_ENABLED: "false",
    ASSETS: {
      async fetch(request) {
        const body = assets.get(new URL(request.url).pathname);
        return body == null ? new Response("not found", { status: 404 }) : new Response(body, { status: 200 });
      }
    }
  };
}

async function render(pathname, events = EVENTS) {
  const response = await middlewareModule.onRequest({
    request: new Request(`${ORIGIN}${pathname}`),
    env: env(events),
    next: () => new Response("static-asset", { status: 200 })
  });
  const html = await response.text();
  return {
    status: response.status,
    location: response.headers.get("location") || "",
    html,
    main: (html.match(/<main id="mainContent">([\s\S]*?)<\/main>/) || [])[1] || "",
    robots: (html.match(/<meta name="robots" content="([^"]*)"/) || [])[1] || "",
    title: (html.match(/<title>([^<]*)<\/title>/) || [])[1] || ""
  };
}

const text = (html) =>
  String(html)
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();

{
  const page = await render("/artists/oasis/presale");
  assert(page.status === 200, "the presale page renders");
  assert(page.title.startsWith("Oasis Presale 2026"), "the title names the presale and its year");
  assert(page.title.length <= 60, "the title fits the 60-character budget");
  assert(page.robots.startsWith("index,follow"), "a near presale under an indexable artist page is indexable");
  const body = text(page.main);
  assert(body.includes("Presales open now") && body.includes("Card Presale"), "open windows are listed");
  assert(/The first public on-sale starts [^.]+, for Manchester\./.test(body), "the opening answer names the first public on-sale and its city");
  assert(body.includes("Presales coming up") && body.includes("Oasis Fan Presale") && body.includes("Venue Presale"), "upcoming windows are listed");
  assert(body.includes("Public on-sale"), "public on-sales are listed");
  assert(!body.includes("Dublin") && !body.includes("Glasgow") && !body.includes("Leeds"), "past, held and other artists' dates are not listed");
  assert(!/ticketmaster\.com|\/api\/out/.test(page.main), "with no price on record the page links to no ticket site (priced tables: artist-city-prices.test.mjs)");
  assert(body.includes("no presale code is shown"), "the page says codes are never shown");
  const cityLinks = [...page.main.matchAll(/href="(\/artists\/oasis\/tickets\/[a-z0-9-]+)"/g)].map((match) => match[1]);
  assert(
    /Compare Oasis ticket prices (by city|in )/.test(body) === cityLinks.length > 0,
    "the by-city price links appear only when an indexable multi-date artist-city page exists"
  );
  assert(!/Compare Oasis ticket prices (?:by city|in )[\s\S]{0,400}(US\$|\$\d)/.test(body), "the by-city links carry no price of their own");
  assert(page.html.includes('"@type":"WebPage"') || page.html.includes('"@type": "WebPage"'), "the page carries a WebPage node");
  assert(!page.html.includes('"MusicEvent"'), "the page carries no MusicEvent");
}

{
  // Nothing listed and no public on-sale left (owner decision 2026-12-14): the
  // page has expired and 301s to the artist's ticket prices, or the artist
  // page while no price guide is live.
  const expiredEvents = EVENTS.filter((event) => !event.presales).map((event) => ({ ...event, public_onsale_at: undefined }));
  const page = await render("/artists/oasis/presale", expiredEvents);
  assert(page.status === 301 && /^https:\/\/[^/]+\/artists\/oasis(\/ticket-prices)?$/.test(page.location), `an expired presale page redirects to the artist's prices: ${page.status} ${page.location}`);
}

{
  const page = await render("/artists/not-a-real-artist-xyz/presale");
  assert(page.status === 404, "an unknown artist is a 404");
}

{
  const page = await render("/on-sale");
  const body = text(page.main);
  assert(body.includes("Presales open now or opening soon"), "/on-sale has a presale section");
  assert(page.main.includes('href="/artists/oasis/presale"'), "/on-sale links each artist's presale page");
  assert(!body.includes("Presales aren't listed"), "/on-sale no longer says presales are untracked");
}

{
  const page = await render("/artists/oasis");
  assert(page.main.includes('href="/artists/oasis/presale"'), "the artist page links its presale page while a window is live");
  const quiet = await render("/artists/oasis", EVENTS.filter((event) => !event.presales));
  assert(!quiet.main.includes("/artists/oasis/presale"), "with nothing listed the artist page does not link it");
  const staleWindow = { name: "VIP Packages Onsale", start: iso(NOW_MS - 120 * DAY), end: iso(NOW_MS + 60 * DAY) };
  const stale = await render(
    "/artists/oasis",
    EVENTS.map((event) => (event.presales ? { ...event, presales: [staleWindow] } : event))
  );
  assert(!stale.main.includes("/artists/oasis/presale"), "a window open for months does not earn the artist page's presale-open line");
}

{
  const segments = await sitemapModule.buildSitemapSegments(env(EVENTS), ["artists"], ORIGIN);
  const xml = JSON.stringify(segments);
  assert(xml.includes("/artists/oasis/presale"), "the sitemap lists an indexable presale page");
  const quiet = JSON.stringify(await sitemapModule.buildSitemapSegments(env(EVENTS.filter((event) => !event.presales)), ["artists"], ORIGIN));
  assert(!quiet.includes("/presale"), "the sitemap drops it when nothing is near");
  const newer = EVENTS.map((event) => ({ ...event, last_verified_at: "2099-01-02" }));
  const fresh = (await sitemapModule.buildSitemapSegments(env(newer), ["artists"], ORIGIN)).artists;
  assert(
    fresh.find((entry) => entry.path === "/artists/oasis")?.lastmod === "2099-01-02",
    "an artist page's lastmod follows its newest verified upcoming row"
  );
  const pastOnly = EVENTS.concat([{ ...EVENTS[0], id: "past-row", datetime_iso: "2020-01-01T20:00:00Z", last_verified_at: "2099-01-03" }]);
  const unmoved = (await sitemapModule.buildSitemapSegments(env(pastOnly), ["artists"], ORIGIN)).artists;
  assert(
    unmoved.find((entry) => entry.path === "/artists/oasis")?.lastmod !== "2099-01-03",
    "a re-verified past row the artist page hides does not move its lastmod"
  );
}

{
  const { classifyPageType, PAGE_TYPES } = await load("functions/_funnel.js");
  assert(classifyPageType("/artists/oasis/presale") === "artist_presale" && PAGE_TYPES.includes("artist_presale"), "analytics records the presale page as its own page type");
  const snapshot = await load("scripts/lib/tm-event-snapshot.mjs");
  const projected = snapshot.snapshotFields({ id: "X", sales: { presales: [
    { name: "Fan Presale code: SECRET", startDateTime: "2027-01-01T00:00:00Z", endDateTime: "2027-01-02T00:00:00Z", description: "x" },
    { name: "Card Presale", startDateTime: "2027-01-01T00:00:00Z", endDateTime: "2027-01-02T00:00:00Z", url: "https://example.com" }
  ] } });
  assert(JSON.stringify(projected.sales.presales) === JSON.stringify([{ name: "Card Presale", startDateTime: "2027-01-01T00:00:00Z", endDateTime: "2027-01-02T00:00:00Z" }]), "the shared snapshot never holds a code, description or link");
}


{
  // Pages that already rank (artist-city, blog, city) link the presale page
  // only for windows covering their own dates, with the same gate.
  const { artistPresaleLead, presalesForShows } = await load("functions/[[path]].js");
  const view = deriveArtistPresales(EVENTS, ARTIST.slug, NOW_MS);
  const manchester = presalesForShows(view, new Set(["ps-man-2"]));
  assert(manchester.windowCount === 1 && manchester.nextWindow?.name === SHARED.name && manchester.indexable, "a city sees only windows that cover its dates");
  assert(artistPresaleLead("Oasis", manchester, NOW_MS).startsWith(`Oasis presale: ${SHARED.name} opens`), "the city line names the next window for its dates");
  assert(artistPresaleLead("Oasis", presalesForShows(view, new Set(["ps-cdf-1"])), NOW_MS) === "", "a city with no window gets no presale line");
  assert(artistPresaleLead("Oasis", { ...view, indexable: false }, NOW_MS) === "", "no line while the presale page is not indexable");
}


// Source-checked UK/IE sale guidance must not extend a closed registration or leak to other artists.
{
  const { renderPresalePageBody } = await load("functions/[[path]].js");
  const artist = { slug: "ella-langley", name: "Ella Langley" };
  const route = { path: "/artists/ella-langley/presale", artist, presales: deriveArtistPresales([], artist.slug) };
  const at = (isoDate, routeOverride = route) => {
    Date.now = () => Date.parse(isoDate);
    return renderPresalePageBody(routeOverride);
  };
  const before = at("2026-12-07T23:58:59Z");
  assert(before.includes('https://signup.ticketmaster.co.uk/ellalangley'), "official signup is visible before deadline");
  for (const city of ["3Arena, Dublin", "OVO Hydro, Glasgow", "AO Arena, Manchester", "The O2, London"]) {
    assert(before.includes(city), `UK/IE venue appears: ${city}`);
  }
  assert(before.includes("9am GMT on Thursday 10 December") && before.includes("AXS as its official ticketing partner") && before.includes("not show time"), "clear sale time, London ticket route and doors");
  assert(!before.includes("There's no upcoming presale for"), "generic empty message does not contradict UK/IE guidance");
  const closed = at("2026-12-07T23:59:00Z");
  assert(!closed.includes("signup.ticketmaster") && closed.includes("Registration has closed"), "signup removed at the cutoff");
  assert(at("2026-12-10T09:00:00Z").includes("The registered sale opened at"), "sale wording switches at 9am GMT");
  assert(!at("2026-12-11T00:00:00Z").includes("ellaUkSaleTitle"), "time-sensitive callout expires after sale day");
  assert(!at("2026-12-07T12:00:00Z", { ...route, artist: ARTIST }).includes("ellaUkSaleTitle"), "no other artist is touched");
  Date.now = () => NOW_MS;
}

// VIP package sales are not presales (Eagles at Sphere, Dec 2026): Ticketmaster lists
// "On The List VIP Package Onsale" next to presales, and it stays open for months
// after the general sale starts. They get their own section and never read as an open presale.
{
  const { renderPresalePageBody } = await load("functions/[[path]].js");
  const artist = { slug: "package-band", name: "Package Band" };
  const mk = (id, extra = {}) => ({
    id, artist_slug: "package-band", artist_name: "Package Band", city: "Las Vegas", country: "United States Of America", venue: "Sphere",
    datetime_iso: iso(NOW_MS + 30 * DAY), timezone: "America/Los_Angeles", status: "on-sale", ...extra
  });
  const pkg = { name: "On The List VIP Package Onsale", start: iso(NOW_MS - 20 * DAY), end: iso(NOW_MS + 20 * DAY) };
  const render = (events) => renderPresalePageBody({ path: "/artists/package-band/presale", artist, presales: deriveArtistPresales(events, artist.slug) }, events);
  assert(presalesModule.presaleWindowIsPackage("On The List VIP Package Onsale") && presalesModule.presaleWindowIsPackage("Platinum Packages"), "package windows are recognised");
  assert(!presalesModule.presaleWindowIsPackage("Citi Cardmember Presale") && !presalesModule.presaleWindowIsPackage("VIP Presale"), "ordinary and fan-club presales are not packages");
  assert(!presalesModule.presaleWindowIsPackage("VIP Package Presale") && !presalesModule.presaleWindowIsPackage("On The List VIP Package Presale"), "a package presale is still a presale");

  const packagesOnly = render([mk("p1", { presales: [pkg] }), mk("p2", { presales: [pkg] })]);
  assert(packagesOnly.includes("Ticketmaster lists the general sale as open for all 2 upcoming dates."), "lead gives the verified sale status first");
  assert(packagesOnly.includes("not a sign that seats are available"), "sale status is not an availability claim");
  assert(packagesOnly.includes("1 VIP package sale is listed separately below, not as presales."), "package is labelled separately in the lead");
  assert(packagesOnly.includes('id="presalePackageTitle">VIP package sales') && packagesOnly.includes("On The List VIP Package Onsale"), "package window has its own section");
  assert(!packagesOnly.includes("Presales open now") && !/\d+ (is|are) open now/.test(packagesOnly) && !packagesOnly.includes("has 1 presale listed"), "a package is never an open presale");

  const pendingPublic = render([mk("p3", { presales: [pkg], public_onsale_at: iso(NOW_MS + 5 * DAY) })]);
  assert(!pendingPublic.includes("general sale as open"), "no general-sale claim while a public on-sale is still ahead");

  const future = { name: "Artist Presale", start: iso(NOW_MS + 3 * DAY), end: iso(NOW_MS + 4 * DAY) };
  const mixed = render([mk("p4", { presales: [future, pkg] })]);
  assert(mixed.includes("Presales coming up") && mixed.includes("VIP package sales") && mixed.includes("The next presale opens"), "a genuine presale beside a package still displays");
  assert(!mixed.includes("Presales open now"), "the open package does not create an open presales section");

  const vipPresale = { name: "VIP Package Presale", start: iso(NOW_MS - DAY), end: iso(NOW_MS + DAY) };
  const pkgPresale = render([mk("p6", { presales: [vipPresale] })]);
  assert(pkgPresale.includes("Presales open now") && !pkgPresale.includes("VIP package sales") && pkgPresale.includes("has 1 presale listed"), "a VIP package presale stays in the presale list");

  const { presalePageDescription, presalePageTitle } = await load("functions/[[path]].js");
  const cardOpen = { name: "Cardmember Onsale", start: iso(NOW_MS - 60 * DAY), end: iso(NOW_MS + 320 * DAY) };
  const farOff = { name: "Fan Club Presale", start: iso(NOW_MS + 300 * DAY), end: iso(NOW_MS + 302 * DAY) };
  const farYear = new Date(NOW_MS + 300 * DAY).getUTCFullYear();
  const titled = deriveArtistPresales([mk("t1", { datetime_iso: iso(NOW_MS + 330 * DAY), presales: [pkg, cardOpen, farOff] })], artist.slug);
  assert(titled.windowCount === 3 && presalePageTitle(artist, titled).includes(`Presale ${farYear}`), "the title takes its year from the next presale, not a sale open since the tour went on sale");
  const descOf = (events) => presalePageDescription(artist, deriveArtistPresales(events, artist.slug));
  const vipPresaleOpen = () => ({ name: "Artist Presale", start: iso(NOW_MS - DAY), end: iso(NOW_MS + DAY) });
  const pkgOnlyDesc = descOf([mk("d1", { presales: [pkg] }), mk("d2", { presales: [pkg] })]);
  assert(!/A presale is open now|\d+ presales? listed/.test(pkgOnlyDesc) && pkgOnlyDesc.includes("No presale is listed"), "meta description does not call a package-only artist's windows presales");
  const mixedDesc = descOf([mk("d3", { presales: [future, pkg] })]);
  assert(!mixedDesc.includes("2 presales") && !mixedDesc.includes("A presale is open now"), "meta description does not count the package or call it open");
  const longName = { ...artist, slug: "long", name: "A Rather Long Band Name" };
  const longDesc = presalePageDescription(longName, deriveArtistPresales([mk("d5", { artist_slug: "long", presales: [future] })], "long"));
  assert(longDesc.length <= 160 && longDesc.includes("opens"), "a long description still says when the next presale opens");
  assert(descOf([mk("d4", { presales: [vipPresaleOpen()] })]).includes("A presale is open now"), "a genuine open presale still reads as open");

  const plain = render([mk("p5", { presales: [future] })]);
  assert(plain.includes("Package Band has 1 presale listed on Ticketmaster, covering 1 upcoming date.") && plain.includes("The next opens"), "a genuine future presale lead is unchanged");
  assert(plain.includes("Presales coming up") && !plain.includes("VIP package sales") && !plain.includes("general sale as open"), "no package section or sale-status line without a package");
}

console.log(`presales: ${passed} assertions passed.`);
