// Tests for the AI assistant lookup (/api/mcp): off by default, read-only,
// approved sellers only, own-page links only, and no ranking of sellers.
// Run standalone (node scripts/ai-app.test.mjs) and in the quick lane.
import assert from "node:assert/strict";
import fs from "node:fs/promises";

const NOW_ISO = "2026-08-09T12:00:00Z";
const NOW_MS = Date.parse(NOW_ISO);
Date.now = () => NOW_MS;

const { onRequest } = await import("../functions/api/mcp.js");
const { AI_APP_MAX_DATES, findListedArtist, showInCity } = await import("../functions/_ai-app.js");
const { UNSUPPORTED_CHEAPEST_CLAIM } = await import("../functions/_price-wording.js");

const read = (file) => fs.readFile(new URL(`../public/${file}`, import.meta.url), "utf8");
const SLUG = "harry-styles";

function show(n, city) {
  const id = `fixture-ai-${n}`;
  const numeric = String(1000000 + n);
  const link = (url) => ({ event_id: numeric, url, verified: true, last_verified_at: "2026-08-01", availability_status: "listed" });
  const tm = `https://www.ticketmaster.com/event/FIXTUREAI${n}`;
  const sg = `https://seatgeek.com/fixture-tickets/x-${numeric}/concert/${numeric}`;
  const vs = `https://www.vividseats.com/fixture--concerts-pop/production/${numeric}`;
  const tn = `https://www.ticketnetwork.com/en/p/${numeric}`;
  const sh = `https://www.stubhub.ie/fixture-tickets/event/${numeric}`;
  return {
    id, artist_slug: SLUG, artist_name: "Harry Styles", event_name: "Fixture", city, country: "United States", venue: `Arena ${n}`,
    datetime_iso: `2026-09-${String(10 + n).padStart(2, "0")}T01:00:00Z`, timezone: "America/Chicago", tour_name: "Fixture Tour", status: "on-sale",
    ticketmaster_event_id: `FIXTUREAI${n}`, ticketmaster_url: tm, seatgeek_url: sg, vividseats_url: vs, ticketnetwork_url: tn,
    stubhub_international_url: sh, source_type: "ticketmaster", source_url: tm, last_verified_at: "2026-08-01", verification_status: "human_verified",
    provider_links: {
      ticketmaster: { ...link(tm), event_id: `FIXTUREAI${n}`, availability_status: "on_sale" },
      seatgeek: link(sg), "vivid-seats": link(vs), ticketnetwork: link(tn), "stubhub-international": link(sh)
    }
  };
}

// 12 dates in Chicago and one in Boston.
const EVENTS = [...Array.from({ length: 12 }, (_, i) => show(i + 1, "Chicago")), show(13, "Boston")];
// Known only from SeatGeek: it must never reach an assistant.
const SEATGEEK_ONLY = { ...show(14, "Norman"), id: "sg-harry-styles-2026-norman-1000014" };
const price = (event, provider, low_price, source) => ({ event_id: event.id, provider, low_price, currency: "USD", verified_at: "2026-08-09T09:00:00Z", expires_at: "2026-08-10T09:00:00Z", source });
const ROWS = [
  price(EVENTS[0], "vivid-seats", 182, "vividseats_impact_marketplace_api"),
  price(EVENTS[0], "ticketnetwork", 210, "ticketnetwork_impact_marketplace_api"),
  price(EVENTS[0], "stubhub-international", 150, "stubhub_international_impact_marketplace_api"),
  price(EVENTS[0], "seatgeek", 99, "seatgeek_partner_api"),
  price(EVENTS[12], "vivid-seats", 75, "vividseats_impact_marketplace_api")
];

const queries = [];
const db = {
  prepare(sql) {
    return { bind: (...bindings) => ({ async all() {
      queries.push({ sql, bindings });
      if (!/provider_pricing_cache/.test(sql)) return { results: [] };
      const wanted = new Set(bindings.map(String));
      return { results: ROWS.filter((row) => wanted.has(row.event_id)) };
    } }) };
  }
};

const assets = new Map();
for (const file of ["data/catalog.json", "data/artists.json"]) assets.set(`/${file}`, await read(file));
assets.set("/data/events.json", JSON.stringify([...EVENTS, SEATGEEK_ONLY]));

const env = (extra = {}) => ({
  AI_APP_ENABLED: "true", DEMAND_DB: db,
  IMPACT_SEATGEEK_ACCOUNT_SID: "fixture-sid", IMPACT_SEATGEEK_AUTH_TOKEN: "fixture-token", IMPACT_SEATGEEK_CAMPAIGN_ID: "1234",
  IMPACT_ACCOUNT_SID: "fixture-sid", IMPACT_AUTH_TOKEN: "fixture-token", IMPACT_VIVIDSEATS_CAMPAIGN_ID: "5678",
  SEATGEEK_PRICE_DISPLAY_ENABLED: "true", VIVIDSEATS_PRICE_DISPLAY_ENABLED: "true",
  TICKETNETWORK_PUBLIC_ENABLED: "true", TICKETNETWORK_PRICE_DISPLAY_ENABLED: "true",
  STUBHUB_INTERNATIONAL_PUBLIC_ENABLED: "true", STUBHUB_INTERNATIONAL_PRICE_DISPLAY_ENABLED: "true",
  ASSETS: { async fetch(request) {
    const body = assets.get(new URL(request.url).pathname);
    return body == null ? new Response("not found", { status: 404 }) : new Response(body);
  } },
  ...extra
});

async function send(message, { environment = env(), method = "POST", query = "?app=chatgpt" } = {}) {
  const request = new Request(`https://tourticketcompare.com/api/mcp${query}`, method === "POST" ? { method, body: typeof message === "string" ? message : JSON.stringify(message) } : { method });
  const response = await onRequest({ request, env: environment, waitUntil: () => {} });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null };
}
const call = (args, options) => send({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "get_tour_ticket_prices", arguments: args } }, options);

// Off unless switched on, and the shipped config leaves it off.
assert.equal((await send({ jsonrpc: "2.0", id: 1, method: "ping" }, { environment: env({ AI_APP_ENABLED: "false" }) })).status, 404);
assert.equal((await send({ jsonrpc: "2.0", id: 1, method: "ping" }, { environment: env({ AI_APP_ENABLED: undefined }) })).status, 404);
assert.match(await fs.readFile(new URL("../wrangler.toml", import.meta.url), "utf8"), /^AI_APP_ENABLED = "true"$/m);

// Protocol.
const init = await send({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18" } });
assert.equal(init.body.result.protocolVersion, "2025-06-18");
assert.equal((await send({ jsonrpc: "2.0", method: "notifications/initialized" })).status, 202);
const listed = (await send({ jsonrpc: "2.0", id: 2, method: "tools/list" })).body.result.tools;
assert.equal(listed.length, 1);
assert.equal(listed[0].annotations.readOnlyHint, true);
assert.equal((await send({ jsonrpc: "2.0", id: 3, method: "server/discover" })).body.error.code, -32601);
assert.equal((await send("not json")).status, 400);
assert.equal((await send("x".repeat(9000))).status, 413);
assert.equal((await send(null, { method: "GET" })).status, 405);

// An answer: two database reads, ten dates at most, approved sellers only.
queries.length = 0;
const answer = (await call({ artist: SLUG })).body.result.structuredContent;
// Shows known only from SeatGeek are neither listed nor counted.
assert.equal(answer.upcomingDates, EVENTS.length);
assert.equal(queries.length, 2, "one price read and one check read");
assert.equal(answer.dates.length, AI_APP_MAX_DATES);
assert.ok(queries.every((q) => !q.bindings.includes(EVENTS[11].id)), "dates not returned are not read");
assert.deepEqual(answer.dates[0].prices.map((p) => p.seller), ["StubHub International", "TicketNetwork", "Vivid Seats"], "alphabetical, never by price, never SeatGeek");
assert.equal(answer.dates[0].prices[0].note, "price before fees");
assert.equal(answer.dates[1].priceStatus, "No listed price yet.");
const text = JSON.stringify(answer);
assert.ok(!/seatgeek|ticketmaster|api\/out|vividseats\.com|ticketnetwork\.com|stubhub\.ie/i.test(text), "no excluded seller and no seller URL");
assert.ok(!UNSUPPORTED_CHEAPEST_CLAIM.test(text) && !/cheapest|lowest|best price/i.test(text), "no ranking wording");
assert.ok(answer.dates.every((d) => d.link.startsWith(`https://tourticketcompare.com/artists/${SLUG}?utm_source=chatgpt&utm_medium=ai_app#show-fixture-ai-`)));
assert.match((await call({ artist: SLUG }, { query: "?app=evil\"" })).body.result.structuredContent.allDates, /utm_source=ai_app&/);

// With a city already given, a cut-off list does not ask for one again.
assert.match(answer.message, /Ask with a city to narrow\.$/);
const listedEvents = assets.get("/data/events.json");
assets.set("/data/events.json", JSON.stringify([SEATGEEK_ONLY]));
const seatGeekTour = (await call({ artist: SLUG })).body.result.structuredContent;
assert.equal(seatGeekTour.upcomingDates, 0);
assert.match(seatGeekTour.message, /^No upcoming /);
assets.set("/data/events.json", listedEvents);

const many = (await call({ artist: SLUG, city: "Chicago" })).body.result.structuredContent;
assert.match(many.message, /dates in Chicago\. The rest are on the artist page\.$/);

// A city narrows the read to that city's dates.
queries.length = 0;
const boston = (await call({ artist: SLUG, city: "boston" })).body.result.structuredContent;
assert.equal(boston.dates.length, 1);
assert.equal(boston.dates[0].prices[0].price, 75);
assert.ok(queries.length === 2 && queries.every((q) => q.bindings.filter((b) => String(b).startsWith("fixture-ai-")).join() === EVENTS[12].id));

// A city with no date reads no prices at all.
queries.length = 0;
const nowhere = (await call({ artist: SLUG, city: "Nowhere" })).body.result.structuredContent;
assert.equal(queries.length, 0);
assert.deepEqual(nowhere.dates, []);
assert.deepEqual(nowhere.citiesWithDates, ["Chicago", "Boston"]);

// A database that fails: no invented price.
const broken = { prepare: () => ({ bind: () => ({ all: async () => { throw new Error("D1 overloaded"); } }) }) };
const failed = (await call({ artist: SLUG, city: "Boston" }, { environment: env({ DEMAND_DB: broken }) })).body.result.structuredContent;
assert.deepEqual(failed.dates[0].prices, []);
assert.equal(failed.dates[0].priceStatus, "Prices could not be read just now.");

assert.ok(showInCity({ city: "Docklands", country: "Australia" }, "melbourne"), "suburbs count as their metro");

// Any live artist page can be asked for, by name or slug; nothing else can.
const listedNames = [{ slug: "beyonce", name: "Beyonc\u00e9" }, { slug: "mumford-and-sons", name: "Mumford & Sons" }];
assert.equal(findListedArtist(listedNames, "Beyonc\u00e9").slug, "beyonce");
assert.equal(findListedArtist(listedNames, "mumford and sons").slug, "mumford-and-sons");
assert.equal(findListedArtist(listedNames, "Mumford"), null, "no partial matches");
assert.equal(findListedArtist(listedNames, ""), null);
const catalog = JSON.parse(assets.get("/data/catalog.json"));
const artists = JSON.parse(assets.get("/data/artists.json"));
const live = artists.filter((a) => !a.demoted && a.indexing_status === "indexable_with_substantial_content");
assert.ok(live.every((a) => catalog.artists.some((c) => c.slug === a.slug)), "every live artist can be loaded");
const byName = live.find((a) => a.slug === SLUG).name;
assert.equal((await call({ artist: byName })).body.result.structuredContent.artist, byName);
const hidden = artists.find((a) => a.demoted || a.indexing_status !== "indexable_with_substantial_content");
queries.length = 0;
for (const name of ["No Such Band", ...(hidden ? [hidden.slug] : [])]) assert.equal((await call({ artist: name })).body.result.isError, true);
assert.equal(queries.length, 0, "an unlisted artist reads nothing");
const empty = live.find((a) => a.slug !== SLUG);
assert.match((await call({ artist: empty.slug })).body.result.structuredContent.message, /No upcoming .* date is listed\./);

// Rate limit: database-backed lookups stop first, then all requests; both reopen a minute later.
const { LOOKUPS_PER_MINUTE, REQUESTS_PER_MINUTE } = await import("../functions/api/mcp.js");
Date.now = () => NOW_MS + 120000;
queries.length = 0;
for (let i = 0; i < LOOKUPS_PER_MINUTE; i += 1) assert.ok(!(await call({ artist: SLUG, city: "Boston" })).body.result.isError);
const reads = queries.length;
assert.equal((await call({ artist: SLUG, city: "Boston" })).body.result.isError, true);
assert.equal(queries.length, reads, "a refused lookup reads nothing");
for (let i = LOOKUPS_PER_MINUTE + 1; i < REQUESTS_PER_MINUTE; i += 1) await send({ jsonrpc: "2.0", id: 1, method: "ping" });
assert.equal((await send({ jsonrpc: "2.0", id: 1, method: "ping" })).status, 429);
Date.now = () => NOW_MS + 180000;
assert.equal((await send({ jsonrpc: "2.0", id: 1, method: "ping" })).status, 200);

// A cached answer never outlives its first price, even if the cache still holds it.
const store = new Map();
globalThis.caches = { default: {
  match: async (key) => store.get(key.url)?.clone(),
  put: async (key, response) => { store.set(key.url, response); }
} };
const expiry = Date.parse("2026-08-10T09:00:00Z");
Date.now = () => expiry - 60000;
const before = (await call({ artist: SLUG, city: "Boston" })).body.result.structuredContent;
assert.equal(before.dates[0].prices.length, 1);
assert.match([...store.values()][0].headers.get("Cache-Control"), /max-age=60$/);
Date.now = () => expiry + 60000;
assert.deepEqual((await call({ artist: SLUG, city: "Boston" })).body.result.structuredContent.dates[0].prices, []);
delete globalThis.caches;

// The privacy page mentions the lookup only when it is on.
const { onRequest: page } = await import("../functions/_middleware.js");
assets.set("/index.html", await read("index.html"));
assets.set("/", assets.get("/index.html"));
for (const file of ["data/guides-content.json", "data/blog-content.json"]) assets.set(`/${file}`, await read(file));
const privacy = async (flag) => (await page({ request: new Request("https://tourticketcompare.com/privacy"), env: env({ AI_APP_ENABLED: flag }), next: () => new Response("asset") })).text();
assert.match(await privacy("true"), /AI assistant lookup/);
const offPage = await privacy("false");
const fetchPage = async (path) => (await page({ request: new Request(`https://tourticketcompare.com${path}`), env: env(), next: () => new Response("asset") })).text();
assert.match(offPage, /Privacy policy/);
assert.ok(!/AI assistant lookup/.test(offPage));

// The connector's help page is public, out of search, and names no person in its own copy.
const help = await fetchPage("/ai-assistants");
assert.match(help, /Tour Ticket Compare in AI assistants/);
assert.match(help, /api\/mcp\?app=claude/);
assert.match(help, /noindex/);
assert.ok(!/Ollie/.test(help.slice(help.indexOf('<main'), help.indexOf('</main>'))));

console.log("ai app tests passed");
