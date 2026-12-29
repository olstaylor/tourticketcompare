// POST /api/mcp[?app=chatgpt|claude|gemini]
//   Model Context Protocol server (Streamable HTTP, stateless, JSON replies)
//   with one read-only tool: listed prices for the tour of any artist with a
//   live artist page.
//
// Off unless AI_APP_ENABLED = "true" (wrangler.toml): it answers 404, so merging
// this does not put prices inside any assistant. Before switching it on, the
// sellers' permission must cover AI apps.
//
// No sign-in, cookies or logging: it returns only what the public artist pages
// show.
//
// Rate limit: counted in memory by each running copy of the function, so it
// caps what one copy does, not the whole site (Pages Functions have no rate
// limit binding; a site-wide limit would be a Cloudflare WAF rule). It is not
// per visitor: an assistant's calls arrive from its own few addresses.
// Database-backed lookups are capped lower than requests. Prices come through loadEmbedPrices, i.e. the artist page's own gate:
// one cached-price read and one price-check read per uncached lookup, limited
// to the dates returned. A good answer is kept for up to 15 minutes per tour and city,
// never past the moment its first price expires.

import { loadEmbedArtistChoices, loadEmbedPrices } from "../[[path]].js";
import { AI_APP_MAX_DATES, findListedArtist, handleMessage, showInCity } from "../_ai-app.js";

const MAX_BODY_CHARS = 8192;
const CACHE_SECONDS = 900;
export const REQUESTS_PER_MINUTE = 120;
export const LOOKUPS_PER_MINUTE = 30;
const HEADERS = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow", "X-Content-Type-Options": "nosniff" };

const reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: HEADERS });
/** A fixed one-minute window. */
function limiter(max) {
  let start = 0;
  let used = 0;
  return () => {
    const now = Date.now();
    if (now - start >= 60000) { start = now; used = 0; }
    used += 1;
    return used <= max;
  };
}
const allowRequest = limiter(REQUESTS_PER_MINUTE);
const allowLookup = limiter(LOOKUPS_PER_MINUTE);

const off = (env) => String(env?.AI_APP_ENABLED || "").trim().toLowerCase() !== "true";

async function loadTour(context, asked, city) {
  // An unlisted name stops here: no cache entry, lookup allowance or price read.
  const artist = findListedArtist(await loadEmbedArtistChoices(context.env), asked)?.slug;
  if (!artist) return null;
  const cache = globalThis.caches?.default;
  const key = new Request(`${new URL(context.request.url).origin}/api/mcp/cache/${artist}/${encodeURIComponent(city.toLowerCase())}`);
  const hit = cache ? await cache.match(key) : null;
  if (hit) {
    const kept = await hit.json();
    if (!(kept.pricesExpireAt <= Date.now())) return kept;
  }
  // Only answers that are not already cached reach the database.
  if (!allowLookup()) throw new Error("lookup rate limit");

  let matchedDates = 0;
  let totalDates = 0;
  let cities = [];
  const data = await loadEmbedPrices(context.env, artist, {
    pick: (all) => {
      // Shows known only from SeatGeek ("sg-" ids) never reach an assistant: its
      // API terms bar giving its materials to AI applications.
      const shows = all.filter((show) => !String(show.id || "").startsWith("sg-"));
      totalDates = shows.length;
      const matched = city ? shows.filter((show) => showInCity(show, city)) : shows;
      matchedDates = matched.length;
      cities = [...new Set(shows.map((show) => String(show.city || "").trim()).filter(Boolean))];
      return matched.slice(0, AI_APP_MAX_DATES);
    }
  });
  if (!data) return null;
  const tour = { ...data, totalDates, matchedDates, cities };
  // Never keep a failed price read, and do not let made-up city names fill the cache.
  const seconds = Math.min(CACHE_SECONDS, Math.floor(((tour.pricesExpireAt ?? Infinity) - Date.now()) / 1000));
  if (cache && matchedDates && seconds > 0 && tour.rows.every((row) => row.checked)) {
    const stored = new Response(JSON.stringify(tour), { headers: { "Content-Type": "application/json", "Cache-Control": `public, max-age=${seconds}` } });
    context.waitUntil?.(cache.put(key, stored));
  }
  return tour;
}

export async function onRequest(context) {
  const { request, env } = context;
  if (off(env)) return reply({ error: "Not found." }, 404);
  // No server-initiated stream or session, so only POST is offered.
  if (request.method !== "POST") return new Response(null, { status: 405, headers: { ...HEADERS, Allow: "POST" } });
  if (!allowRequest()) return new Response(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32000, message: "Too many requests. Try again in a minute." } }), { status: 429, headers: { ...HEADERS, "Retry-After": "60" } });
  const body = await request.text();
  if (body.length > MAX_BODY_CHARS) return reply({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Request too large." } }, 413);
  let message;
  try {
    message = JSON.parse(body);
  } catch {
    return reply({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error." } }, 400);
  }
  const app = String(new URL(request.url).searchParams.get("app") || "").toLowerCase();
  const answer = await handleMessage(message, { app, load: (artist, city) => loadTour(context, artist, city) });
  return answer ? reply(answer) : new Response(null, { status: 202, headers: HEADERS });
}
