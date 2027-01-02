// Screen D6 (owner decision 2026-12-18): does an artist have real listed prices
// on the seller feeds the site already prices from? SeatGeek's API returns no
// price stats for this account, so D6 reads the Impact catalogs instead, through
// the same read-only /api/impact/products proxy the provider-sync job uses.
// A listing counts only when its catalog name contains the artist's full name,
// it carries an allowed provider URL, its price is above zero, and (since
// 2026-12-19, owner audit) it matches one of the artist's upcoming Ticketmaster
// events exactly: venue-local date, city and venue, by the same matcher the
// provider sync uses (evaluateCandidate). Read only: nothing here writes a link or a price.
//
//   node scripts/lib/artist-price-check.mjs --self-test

import {
  PROVIDERS,
  catalogArtistKeyword,
  catalogItems,
  catalogItemsUrl,
  catalogProxyHeaders,
  impactCredentials,
  productCandidates,
} from "./impact-marketplace-providers.mjs";
import { COLLISION_PATTERN } from "./artist-screen.mjs";
import { evaluateCandidate } from "../sync-impact-marketplace-events.mjs";

export const PRICE_CHECK_PROVIDERS = ["ticketnetwork", "stubhub-international"];
const PAGE_SIZE = 100;
const TIMEOUT_MS = 45000;

// "&" and "+" read as "and": sellers print "For King and Country" for "For King & Country".
const norm = (value) => String(value || "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[&+]/g, " and ").replace(/[^a-z0-9]+/g, " ").trim();

/**
 * Ticketmaster Discovery events as the site-shaped records evaluateCandidate reads.
 * Events without a timed start, a time zone, a city or a venue are dropped (fail closed).
 */
export function upcomingEventsFromTicketmaster(tmEvents = [], now = Date.now()) {
  return (Array.isArray(tmEvents) ? tmEvents : []).map((e) => {
    const venue = e?._embedded?.venues?.[0] || {};
    return { datetime_iso: e?.dates?.start?.dateTime || "", timezone: e?.dates?.timezone || venue?.timezone || "", city: venue?.city?.name || "", venue: venue?.name || "" };
  }).filter((e) => e.datetime_iso && e.timezone && e.city && e.venue && Date.parse(e.datetime_iso) > now);
}

/** Priced listings that name the artist and match one of its upcoming events exactly. */
export function pricedListings(candidates, artistName, events = []) {
  const name = norm(artistName);
  if (!name || !events.length) return [];
  // Tribute, parking and other same-name collision listings never count.
  return candidates.filter((c) => c.price > 0 && !COLLISION_PATTERN.test(`${c.name || ""} ${c.searchableText || ""}`) && ` ${norm(c.name || c.searchableText)} `.includes(` ${name} `)
    && events.some((event) => evaluateCandidate(event, artistName, c).ok));
}

/**
 * @returns {Promise<{ count: number, median: number|null, providers: string[] } | null>}
 *   median is over USD listings only (null when none).
 *   null when no provider could be read (D6 then holds the artist).
 */
export async function checkArtistPrices(artistName, { events = [], env = process.env, fetchImpl = globalThis.fetch, providers = PRICE_CHECK_PROVIDERS, timeoutMs = TIMEOUT_MS } = {}) {
  const prices = [];
  const found = [];
  let count = 0;
  let read = 0;
  for (const slug of providers) {
    const config = PROVIDERS[slug];
    try {
      const { programId } = impactCredentials(config, env);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      let payload = null;
      try {
        // The body is read under the same timeout, so a stalled stream aborts.
        const response = await fetchImpl(catalogItemsUrl(config, catalogArtistKeyword(artistName), 1, env, PAGE_SIZE), {
          headers: { Accept: "application/json", ...catalogProxyHeaders(env) },
          signal: controller.signal,
        });
        if (response?.ok) payload = await response.json();
      } finally { clearTimeout(timer); }
      if (!payload) continue;
      const items = catalogItems(payload);
      if (!items) continue;
      read += 1;
      const listed = pricedListings(items.flatMap((item) => productCandidates(config, item, programId)), artistName, events);
      if (listed.length) found.push(slug);
      count += listed.length;
      // The median feeds a dollar-capped score, so only USD listings enter it.
      prices.push(...listed.filter((c) => !c.currency || c.currency === "USD").map((c) => c.price));
    } catch {
      // One provider failing is not "no price"; the others may still answer.
    }
  }
  if (!read) return null;
  prices.sort((a, b) => a - b);
  return { count, median: prices.length ? prices[Math.floor((prices.length - 1) / 2)] : null, providers: found };
}

async function selfTest() {
  const failures = [];
  const check = (cond, msg) => { if (!cond) failures.push(msg); };
  const item = (name, price, url = "https://www.ticketnetwork.com/tix/matchbox-twenty-tickets-1.aspx") => ({ Name: name, CurrentPrice: price, Url: url, CatalogItemId: name + price, CampaignId: "2322" });
  const env = { IMPACT_CATALOG_PROXY_URL: "https://example.test/api/impact/products", IMPACT_CATALOG_PROXY_TOKEN: "t" };
  const fetchOf = (byProvider) => async (url) => {
    const catalogId = new URL(url).searchParams.get("catalogId");
    const body = byProvider[catalogId];
    if (body === undefined) return { ok: false, status: 500 };
    return { ok: true, status: 200, json: async () => ({ Items: body }) };
  };
  const tn = PROVIDERS.ticketnetwork.defaultCatalogId;
  const shi = PROVIDERS["stubhub-international"].defaultCatalogId;
  const mb = [
    { datetime_iso: "2027-05-05T23:30:00Z", timezone: "America/New_York", city: "Boston", venue: "TD Garden" },
    { datetime_iso: "2027-05-12T00:30:00Z", timezone: "America/Chicago", city: "Austin", venue: "Moody Center" },
  ];
  const r1 = await checkArtistPrices("Matchbox Twenty", { events: mb, env, fetchImpl: fetchOf({ [tn]: [item("Matchbox Twenty - TD Garden - Boston - May 5 2027", 89), item("Matchbox Twenty - Moody Center - Austin - May 11 2027", 120), item("Twenty One Pilots - TD Garden - Boston - May 5 2027", 50), item("Matchbox Twenty - Fenway Park - Boston - June 1 2027", 70), item("Matchbox Twenty - TD Garden - Boston - May 5 2027", 0)], [shi]: [] }) });
  check(r1 && r1.count === 2 && r1.median === 89 && r1.providers.join() === "ticketnetwork", "counts priced listings for the artist's own upcoming events; other acts, other nights and zero prices do not count");
  const r1b = await checkArtistPrices("Matchbox Twenty", { env, fetchImpl: fetchOf({ [tn]: [item("Matchbox Twenty - TD Garden - Boston - May 5 2027", 89)], [shi]: [] }) });
  check(r1b && r1b.count === 0, "with no verified upcoming event, a name match alone never counts");
  const tmShape = [{ dates: { start: { dateTime: "2027-05-05T23:30:00Z" }, timezone: "America/New_York" }, _embedded: { venues: [{ name: "TD Garden", city: { name: "Boston" } }] } },
    { dates: { start: { localDate: "2027-06-01" } }, _embedded: { venues: [{ name: "Fenway Park", city: { name: "Boston" } }] } },
    { dates: { start: { dateTime: "2020-01-01T00:00:00Z" }, timezone: "America/New_York" }, _embedded: { venues: [{ name: "TD Garden", city: { name: "Boston" } }] } }];
  check(upcomingEventsFromTicketmaster(tmShape).length === 1, "Ticketmaster events need a timed start, time zone, city and venue, and must be upcoming");
  const r2 = await checkArtistPrices("Matchbox Twenty", { env, fetchImpl: fetchOf({ [tn]: [], [shi]: [] }) });
  check(r2 && r2.count === 0 && r2.median === null, "an empty catalog is 'no price', not a failure");
  const r3 = await checkArtistPrices("Matchbox Twenty", { env, fetchImpl: fetchOf({}) });
  check(r3 === null, "no provider readable returns null (held as 'could not be checked')");
  const r4 = await checkArtistPrices("Matchbox Twenty", { env, fetchImpl: fetchOf({ [shi]: [] , [tn]: undefined}) });
  check(r4 && r4.count === 0, "one provider failing still reads the other");
  const r5 = await checkArtistPrices("Matchbox Twenty", { env: {}, fetchImpl: fetchOf({ [tn]: [item("Matchbox Twenty", 9)] }) });
  check(r5 === null, "missing proxy credentials fail closed");
  const r6 = await checkArtistPrices("Oasis", { env, fetchImpl: fetchOf({ [tn]: [item("Supersonic - Oasis Tribute", 30), item("Oasis Parking Pass", 40)], [shi]: [] }) });
  check(r6 && r6.count === 0, "tribute and parking listings never count (Supersonic - Oasis Tribute)");
  const gbp = (name, price) => ({ ...item(name, price, "https://www.stubhub.co.uk/oasis-tickets/1"), CampaignId: "24092", Currency: "GBP" });
  const oa = [
    { datetime_iso: "2027-08-02T00:00:00Z", timezone: "America/Chicago", city: "Chicago", venue: "Soldier Field" },
    { datetime_iso: "2027-07-10T18:00:00Z", timezone: "Europe/London", city: "London", venue: "Wembley Stadium" },
    { datetime_iso: "2027-07-15T17:30:00Z", timezone: "Europe/London", city: "Leeds", venue: "Elland Road" },
  ];
  const r7 = await checkArtistPrices("Oasis", { events: oa, env, fetchImpl: fetchOf({ [tn]: [item("Oasis - Soldier Field - Chicago - August 1 2027", 150)], [shi]: [gbp("Oasis - Wembley Stadium - London - 10 July 2027", 900), gbp("Oasis - Elland Road - Leeds - 15 July 2027", 950)] }) });
  check(r7 && r7.count === 3 && r7.median === 150, "every matched priced listing counts, but only USD enters the median");
  const stallFirst = async (url, { signal }) => {
    if (new URL(url).searchParams.get("catalogId") === tn) {
      return { ok: true, status: 200, json: () => new Promise((_, reject) => signal.addEventListener("abort", () => reject(new Error("aborted")))) };
    }
    return { ok: true, status: 200, json: async () => ({ Items: [] }) };
  };
  const r8 = await checkArtistPrices("Oasis", { env, fetchImpl: stallFirst, timeoutMs: 50 });
  check(r8 && r8.count === 0, "a stalled body times out and the next provider is still read");
  const albany = [{ datetime_iso: "2027-04-29T23:00:00Z", timezone: "America/New_York", city: "Albany", venue: "MVP Arena" }];
  const r9 = await checkArtistPrices("For King & Country", { events: albany, env, fetchImpl: fetchOf({ [tn]: [item("For King and Country - MVP Arena - Albany - April 29 2027", 60), item("King - MVP Arena - Albany - April 29 2027", 50)], [shi]: [] }) });
  check(r9 && r9.count === 1, "an ampersand in the name matches a seller's 'and'");
  for (const f of failures) console.error(`  FAIL ${f}`);
  console.log(`[artist-price-check] self-test: ${failures.length ? `${failures.length} failure(s)` : "all assertions passed"}`);
  return failures.length ? 1 : 0;
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href && process.argv.includes("--self-test")) {
  process.exit(await selfTest());
}
