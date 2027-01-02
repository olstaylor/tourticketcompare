import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isStale, checkLane, run, watchBeyonce, BEYONCE_ATTRACTION_ID, startMajorTourWatch, inMajorTourHours, LANES, STALE_AFTER_MINUTES } from "../workers/price-snapshot-cron/index.js";

const now = Date.parse("2026-11-16T20:00:00Z");
const ago = (m) => new Date(now - m * 60000).toISOString();

assert.equal(isStale(null, now), true);
assert.equal(isStale("garbage", now), true);
assert.equal(isStale(ago(STALE_AFTER_MINUTES - 1), now), false);
assert.equal(isStale(ago(STALE_AFTER_MINUTES + 1), now), true);

function fakeFetch(lastCreated, listStatus = 200, dispatchStatus = 204) {
  const calls = [];
  const f = async (url, init = {}) => {
    calls.push({ url, init });
    if (url.includes("/runs?")) {
      return { ok: listStatus === 200, status: listStatus, json: async () => ({ workflow_runs: lastCreated ? [{ created_at: lastCreated }] : [] }) };
    }
    return { ok: dispatchStatus === 204, status: dispatchStatus };
  };
  return { f, calls };
}

// Fresh run: no dispatch.
let { f, calls } = fakeFetch(ago(20));
let r = await checkLane(LANES[0], { token: "t", fetchImpl: f, now });
assert.equal(r.action, "skip");
assert.equal(calls.length, 1);

// Stale Vivid: one dispatch with apply=true on main.
({ f, calls } = fakeFetch(ago(200)));
r = await checkLane(LANES[0], { token: "t", fetchImpl: f, now });
assert.equal(r.action, "dispatched");
const body = JSON.parse(calls[1].init.body);
assert.deepEqual(body, { ref: "main", inputs: { apply: "true" } });
assert.match(calls[1].url, /vividseats-price-snapshots\.yml\/dispatches$/);

// Stale marketplace: both providers dispatched, apply=true.
({ f, calls } = fakeFetch(ago(200)));
r = await checkLane(LANES[1], { token: "t", fetchImpl: f, now });
assert.equal(calls.length, 3);
assert.deepEqual(calls.slice(1).map((c) => JSON.parse(c.init.body).inputs.provider), ["ticketnetwork", "stubhub-international"]);
assert.ok(calls.slice(1).every((c) => JSON.parse(c.init.body).inputs.apply === "true"));

// API failure is reported, not swallowed.
({ f } = fakeFetch(ago(200), 403));
r = await checkLane(LANES[0], { token: "t", fetchImpl: f, now });
assert.equal(r.action, "error");
({ f } = fakeFetch(ago(200), 200, 422));
r = await checkLane(LANES[0], { token: "t", fetchImpl: f, now });
assert.equal(r.action, "error");

// Missing secret fails loudly.
await assert.rejects(() => run({}), /GITHUB_TOKEN/);

// Beyoncé watch.
const registry = JSON.parse(readFileSync(new URL("../data/provider-identities.json", import.meta.url)));
assert.equal(BEYONCE_ATTRACTION_ID, registry.artists.find((a) => a.slug === "beyonce").ticketmaster_attraction_id);

function watchFetch({ events = [], listed = 0, lastDispatch = null }) {
  const posts = [];
  const f = async (url, init = {}) => {
    if (url.startsWith("https://tourticketcompare.com/")) return { ok: true, json: async () => events };
    if (url.startsWith("https://app.ticketmaster.com/")) return { ok: true, json: async () => ({ page: { totalElements: listed } }) };
    if (url.includes("/runs?")) return { ok: true, json: async () => ({ workflow_runs: lastDispatch ? [{ created_at: lastDispatch }] : [] }) };
    posts.push({ workflow: url.split("/workflows/")[1].split("/")[0], inputs: JSON.parse(init.body).inputs });
    return { ok: true, status: 204 };
  };
  return { f, posts };
}
const watch = (options) => {
  const { f, posts } = watchFetch(options);
  return watchBeyonce({ token: "t", tmKey: "k", fetchImpl: f, now }).then(() => posts);
};
const future = { datetime_iso: "2027-06-01T19:00:00Z" };

assert.deepEqual(await watch({}), [], "nothing listed, nothing dispatched");
assert.deepEqual(await watch({ listed: 12 }), [{ workflow: "tm-new-shows-pr.yml", inputs: { artist: "beyonce", mode: "write-pr", auto_merge: "true" } }]);
assert.deepEqual(await watch({ listed: 12, lastDispatch: ago(60) }), [], "stands down after a recent dispatch");
assert.deepEqual((await watch({ events: [future] })).map((p) => p.workflow), ["seatgeek-cta-sync.yml", "vividseats-cta-sync.yml"]);
assert.deepEqual((await watch({ events: [{ ...future, seatgeek_url: "https://seatgeek.com/x" }] })).map((p) => p.workflow), ["vividseats-cta-sync.yml"]);
assert.deepEqual(await watch({ events: [future], lastDispatch: ago(60) }), []);

// Major-tour watch: every 30 minutes (two 15-minute ticks) from 12:00 to 02:00 UTC.
const major = async (lastDispatch, at = now) => {
  const { f, posts } = watchFetch({ lastDispatch });
  const result = await startMajorTourWatch({ token: "t", fetchImpl: f, now: at });
  return [result.action, posts];
};
assert.deepEqual(await major(ago(30)), ["dispatched", [{ workflow: "major-tour-watch.yml", inputs: {} }]]);
assert.deepEqual(await major(ago(15)), ["stand-down", []]);
assert.deepEqual(await major(null, Date.parse("2026-11-16T05:00:00Z")), ["skip", []]);
assert.deepEqual([1, 2, 11, 12, 23].map((h) => inMajorTourHours(Date.UTC(2026, 11, 1, h))), [true, false, false, true, true]);

console.log("price-snapshot-cron self-test passed");
