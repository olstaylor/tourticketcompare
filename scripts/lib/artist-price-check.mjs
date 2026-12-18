// Screen D6 (owner decision 2026-12-18): does an artist have real listed prices
// on the seller feeds the site already prices from? SeatGeek's API returns no
// price stats for this account, so D6 reads the Impact catalogs instead, through
// the same read-only /api/impact/products proxy the provider-sync job uses.
// A listing counts only when its catalog name contains the artist's full name,
// it carries an allowed provider URL, and its price is above zero. Read only:
// nothing here writes a link or a price.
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

export const PRICE_CHECK_PROVIDERS = ["ticketnetwork", "stubhub-international"];
const PAGE_SIZE = 100;
const TIMEOUT_MS = 45000;

const norm = (value) => String(value || "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Priced listings among catalog candidates whose name contains the artist's full name. */
export function pricedListings(candidates, artistName) {
  const name = norm(artistName);
  if (!name) return [];
  return candidates.filter((c) => c.price > 0 && ` ${norm(c.name || c.searchableText)} `.includes(` ${name} `));
}

/**
 * @returns {Promise<{ count: number, median: number|null, providers: string[] } | null>}
 *   null when no provider could be read (D6 then holds the artist).
 */
export async function checkArtistPrices(artistName, { env = process.env, fetchImpl = globalThis.fetch, providers = PRICE_CHECK_PROVIDERS } = {}) {
  const prices = [];
  const found = [];
  let read = 0;
  for (const slug of providers) {
    const config = PROVIDERS[slug];
    try {
      const { programId } = impactCredentials(config, env);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
      let response;
      try {
        response = await fetchImpl(catalogItemsUrl(config, catalogArtistKeyword(artistName), 1, env, PAGE_SIZE), {
          headers: { Accept: "application/json", ...catalogProxyHeaders(env) },
          signal: controller.signal,
        });
      } finally { clearTimeout(timer); }
      if (!response?.ok) continue;
      const items = catalogItems(await response.json());
      if (!items) continue;
      read += 1;
      const listed = pricedListings(items.flatMap((item) => productCandidates(config, item, programId)), artistName);
      if (listed.length) found.push(slug);
      prices.push(...listed.map((c) => c.price));
    } catch {
      // One provider failing is not "no price"; the others may still answer.
    }
  }
  if (!read) return null;
  prices.sort((a, b) => a - b);
  return { count: prices.length, median: prices.length ? prices[Math.floor((prices.length - 1) / 2)] : null, providers: found };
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
  const r1 = await checkArtistPrices("Matchbox Twenty", { env, fetchImpl: fetchOf({ [tn]: [item("Matchbox Twenty - Boston", 89), item("Matchbox Twenty - Austin", 120), item("Twenty One Pilots", 50), item("Matchbox Twenty - Reno", 0)], [shi]: [] }) });
  check(r1 && r1.count === 2 && r1.median === 89 && r1.providers.join() === "ticketnetwork", "counts priced listings that name the artist, ignores others and zero prices");
  const r2 = await checkArtistPrices("Matchbox Twenty", { env, fetchImpl: fetchOf({ [tn]: [], [shi]: [] }) });
  check(r2 && r2.count === 0 && r2.median === null, "an empty catalog is 'no price', not a failure");
  const r3 = await checkArtistPrices("Matchbox Twenty", { env, fetchImpl: fetchOf({}) });
  check(r3 === null, "no provider readable returns null (held as 'could not be checked')");
  const r4 = await checkArtistPrices("Matchbox Twenty", { env, fetchImpl: fetchOf({ [shi]: [] , [tn]: undefined}) });
  check(r4 && r4.count === 0, "one provider failing still reads the other");
  const r5 = await checkArtistPrices("Matchbox Twenty", { env: {}, fetchImpl: fetchOf({ [tn]: [item("Matchbox Twenty", 9)] }) });
  check(r5 === null, "missing proxy credentials fail closed");
  for (const f of failures) console.error(`  FAIL ${f}`);
  console.log(`[artist-price-check] self-test: ${failures.length ? `${failures.length} failure(s)` : "all assertions passed"}`);
  return failures.length ? 1 : 0;
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href && process.argv.includes("--self-test")) {
  process.exit(await selfTest());
}
