#!/usr/bin/env node
// Refuses to start a Ticketmaster-heavy job that would starve the others.
//
//   node scripts/check-tm-quota.mjs --need 2200
//   node scripts/check-tm-quota.mjs --self-test
//
// Every lane shares one Discovery allowance of 5,000 calls a day. An
// auto-promote run costs about 1,000 (632 markets, ~120 announcement pages, the
// watchlist and the screen). On 2026-12-29 five of them ran in one day, the
// allowance ran out at 19:24 UTC, and the new-shows lane, which finds the new
// dates, could not check 181 artists that evening or any artist that night.
//
// Costs one call. Ticketmaster reports what is left in Rate-Limit-Available;
// without that header nothing is known, so the job is allowed to start.

import assert from "node:assert/strict";

export function quotaVerdict(headers, need) {
  const read = (name) => (headers.get(name) === null ? NaN : Number(headers.get(name)));
  const available = read("rate-limit-available");
  if (!Number.isFinite(available)) return { ok: true, detail: "Ticketmaster did not say how many lookups are left; starting anyway." };
  const reset = read("rate-limit-reset");
  const when = Number.isFinite(reset) && reset > 0 ? ` The allowance resets at ${new Date(reset).toISOString().slice(0, 16).replace("T", " ")} UTC.` : "";
  const left = `${available} Ticketmaster lookups left today`;
  if (available >= need) return { ok: true, detail: `${left}; ${need} needed.` };
  return { ok: false, detail: `${left}, and this job starts only with ${need} so the new-shows, audit and sync lanes keep theirs.${when}` };
}

function selfTest() {
  const at = (values) => quotaVerdict(new Headers(values), 2200);
  assert.equal(at({ "rate-limit-available": "4100" }).ok, true);
  assert.equal(at({ "rate-limit-available": "2200" }).ok, true, "exactly enough starts");
  const spent = at({ "rate-limit-available": "0", "rate-limit-reset": "1798632271006" });
  assert.equal(spent.ok, false, "a spent allowance never starts");
  assert.match(spent.detail, /resets at 2026-12-30 12:04 UTC/);
  assert.equal(at({ "rate-limit-available": "2199" }).ok, false);
  assert.equal(at({}).ok, true, "a missing header is not evidence of a spent allowance");
  console.log("check-tm-quota self-test: ok");
}

async function main() {
  const need = Number(process.argv[process.argv.indexOf("--need") + 1]);
  if (!process.argv.includes("--need") || !Number.isInteger(need) || need < 1) throw new Error("--need <calls> is required");
  const key = process.env.TICKETMASTER_API_KEY;
  if (!key) return console.log("TICKETMASTER_API_KEY is not set; nothing to check.");
  let headers;
  try {
    const params = new URLSearchParams({ size: "1", countryCode: "US", apikey: key });
    ({ headers } = await fetch(`https://app.ticketmaster.com/discovery/v2/events.json?${params}`, { signal: AbortSignal.timeout(20_000) }));
  } catch (err) {
    return console.warn(`Could not read the Ticketmaster allowance (${err.name}); starting anyway.`);
  }
  const verdict = quotaVerdict(headers, need);
  if (verdict.ok) return console.log(verdict.detail);
  console.error(`::error::${verdict.detail}`);
  process.exitCode = 1;
}

if (process.argv.includes("--self-test")) selfTest();
else await main();
