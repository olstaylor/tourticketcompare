#!/usr/bin/env node
// In a rush D1 refuses reads and pages lose their prices. The last good read is
// reused briefly, with its own checked times untouched.
import assert from "node:assert/strict";
import { reuseRead } from "../functions/_read-reuse.js";
import { attachApprovedMarketplacePrices } from "../functions/api/shows.js";

let now = 1_000_000;
const clock = () => now;

{
  const db = {};
  let reads = 0;
  let down = false;
  const read = async () => { reads += 1; if (down) throw new Error("D1 is overloaded"); return `v${reads}`; };
  const get = (key = "a") => reuseRead(db, key, read, { now: clock });

  assert.equal(await get(), "v1");
  now += 59_000;
  assert.equal(await get(), "v1", "reused for a minute without asking the database");
  assert.equal(reads, 1);
  now += 2_000;
  assert.equal(await get(), "v2", "then read again");
  down = true;
  now += 10 * 60_000;
  assert.equal(await get(), "v2", "a refused read falls back to the last good one");
  now += 30 * 60_000;
  await assert.rejects(get(), /overloaded/, "but not one over half an hour old");
  await assert.rejects(get("other"), /overloaded/, "nothing to fall back on");
  await assert.rejects(reuseRead({}, "a", read, { now: clock }), /overloaded/, "another database shares nothing");
}

// Memory is bounded by rows held, not just by how many reads.
{
  const db = {};
  let reads = 0;
  const bigRead = async () => { reads += 1; return new Map([["series", new Array(15_000).fill(1)]]); };
  await reuseRead(db, "first", bigRead, { now: clock });
  await reuseRead(db, "second", bigRead, { now: clock });
  await reuseRead(db, "second", bigRead, { now: clock });
  assert.equal(reads, 2, "the newest read is kept");
  await reuseRead(db, "first", bigRead, { now: clock });
  assert.equal(reads, 3, "the oldest was dropped to stay within the row limit");
}

// Through the page's price attach: same figure, same checked time.
{
  const realNow = Date.now;
  const start = realNow();
  Date.now = () => now;
  now = start;
  const row = {
    event_id: "e1", provider: "vivid-seats", low_price: 120, avg_price: null, high_price: null, currency: "USD",
    inventory_count: null, source: "vividseats_impact_marketplace_api",
    verified_at: new Date(start - 3_600_000).toISOString(), expires_at: new Date(start + 7_200_000).toISOString()
  };
  let down = false;
  const db = {
    prepare: (sql) => ({
      bind: () => ({
        all: async () => {
          if (down) throw new Error("D1 is overloaded");
          return { results: sql.includes("provider_pricing_cache") ? [row] : [] };
        }
      })
    })
  };
  const env = { DEMAND_DB: db, VIVIDSEATS_PRICE_DISPLAY_ENABLED: "true", VIVIDSEATS_PUBLIC_ENABLED: "true" };
  const show = { id: "e1", country: "United States", vividseats_url: "https://www.vividseats.com/x-tickets/production/1", provider_links: { "vivid-seats": { verified: true } } };
  const vivid = async () => (await attachApprovedMarketplacePrices([show], env))[0];
  const first = (await vivid()).prices.find((entry) => entry.provider === "Vivid Seats");
  assert.equal(first?.status, "ok", "the fixture shows a price");
  down = true;
  now += 5 * 60_000;
  const later = await vivid();
  assert.equal(later.priceQueryFailed, undefined);
  assert.deepEqual(later.prices.find((entry) => entry.provider === "Vivid Seats"), first, "same price and checked time while the database is refusing");
  Date.now = realNow;
}

console.log("price-read-reuse tests passed");
