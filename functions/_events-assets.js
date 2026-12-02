// The full events list for the Pages Functions that are not the HTML router,
// read from the contiguous shards under /data/events/_shards/ (written by
// scripts/partition-events.py and scripts/lib/event-shards.mjs) and falling
// back to /data/events.json only while that file is still deployed.
//
// events.json is the repository's source of truth but it grows by about 1 MB a
// week against Cloudflare Pages' 25 MiB per-file limit, so nothing at runtime
// may depend on it being served. functions/[[path]].js does the same for the
// HTML routes (loadEvents). The shards concatenate back to events.json exactly
// (scripts/validate-partitions.mjs), so every caller sees the same records in
// the same order.

const MANIFEST_PATH = "/data/events/_shards/manifest.json";
const SHARD_PATH = /^\/data\/events\/_shards\/\d+\.json$/;

async function fetchJson(assets, path) {
  const response = await assets.fetch(new Request(`https://assets.local${path}`));
  if (!response.ok) throw new Error(`asset ${path} returned ${response.status}`);
  return response.json();
}

async function fetchShardedEvents(assets) {
  try {
    const manifest = await fetchJson(assets, MANIFEST_PATH);
    if (
      !manifest ||
      !Number.isInteger(manifest.count) ||
      !Array.isArray(manifest.shards) ||
      manifest.shards.length === 0 ||
      !manifest.shards.every((shard) => SHARD_PATH.test(String(shard?.path)) && Number.isInteger(shard?.count))
    ) {
      return null;
    }
    const shards = await Promise.all(manifest.shards.map((shard) => fetchJson(assets, shard.path)));
    if (shards.some((shard, index) => !Array.isArray(shard) || shard.length !== manifest.shards[index].count)) return null;
    const events = shards.flat();
    return events.length === manifest.count ? events : null;
  } catch (error) {
    return null;
  }
}

/**
 * Every event record, or null when neither the shards nor events.json can be
 * read. `assets` is env.ASSETS.
 */
export async function fetchAllEvents(assets) {
  if (!assets || typeof assets.fetch !== "function") return null;
  const sharded = await fetchShardedEvents(assets);
  if (sharded !== null) return sharded;
  try {
    const data = await fetchJson(assets, "/data/events.json");
    return Array.isArray(data) ? data : null;
  } catch (error) {
    return null;
  }
}
