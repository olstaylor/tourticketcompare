// Runtime functions must not depend on /data/events.json being deployed: it
// grows towards Cloudflare Pages' 25 MiB per-file limit. These checks serve the
// real repository files through a fake ASSETS binding that 404s events.json.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { fetchAllEvents } from "../functions/_events-assets.js";
import { loadEventsFromAssets } from "../functions/api/shows.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC = path.join(ROOT, "public");
const master = JSON.parse(fs.readFileSync(path.join(PUBLIC, "data", "events.json"), "utf8"));

function assets({ withEventsJson = false, hide = () => false } = {}) {
  const requested = [];
  return {
    requested,
    async fetch(request) {
      const pathname = new URL(request.url).pathname;
      requested.push(pathname);
      if (pathname === "/data/events.json" && !withEventsJson) return new Response("", { status: 404 });
      if (hide(pathname)) return new Response("", { status: 404 });
      const file = path.join(PUBLIC, pathname);
      return fs.existsSync(file) ? new Response(fs.readFileSync(file)) : new Response("", { status: 404 });
    }
  };
}

// Shards alone reproduce events.json exactly, in order.
const sharded = assets();
assert.deepEqual(await fetchAllEvents(sharded), master);
assert.ok(!sharded.requested.includes("/data/events.json"), "the shards must not need events.json");

// shows.js (the loader the other API routes mirror) works without events.json.
assert.deepEqual(await loadEventsFromAssets({ ASSETS: assets() }), master);

// Fallback: no manifest means events.json is used when it is still deployed...
assert.deepEqual(await fetchAllEvents(assets({ withEventsJson: true, hide: (p) => p.includes("/_shards/") })), master);
// ...and nothing at all is null, never a partial list.
assert.equal(await fetchAllEvents(assets({ hide: (p) => p.includes("/_shards/") })), null);
// One missing shard is not a partial list either.
assert.equal(await fetchAllEvents(assets({ hide: (p) => p.endsWith("/_shards/001.json") })), null);
assert.equal(await fetchAllEvents(undefined), null);

// No other runtime module may read events.json straight from ASSETS.
const allowed = new Set(["functions/_events-assets.js", "functions/[[path]].js"]);
const offenders = [];
(function scan(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) scan(full);
    else if (entry.name.endsWith(".js")) {
      const rel = path.relative(ROOT, full).split(path.sep).join("/");
      if (!allowed.has(rel) && /["'`]\/data\/events\.json["'`]/.test(fs.readFileSync(full, "utf8"))) offenders.push(rel);
    }
  }
})(path.join(ROOT, "functions"));
// llms.txt.js and sitemap.xml.js name the path only to route it to the shard loader.
const routed = new Set(["functions/llms.txt.js", "functions/sitemap.xml.js"]);
for (const rel of routed) {
  const src = fs.readFileSync(path.join(ROOT, rel), "utf8");
  assert.match(src, /pathname === "\/data\/events\.json"\) return fetchAllEvents/, `${rel} must route events.json to fetchAllEvents`);
}
assert.deepEqual(offenders.filter((rel) => !routed.has(rel)), [], "runtime modules reading /data/events.json directly");
console.log("OK: events-assets");
