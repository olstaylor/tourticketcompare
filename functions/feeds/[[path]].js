// /feeds/*: Atom feeds for price drops and new on-sales, site-wide and per artist.
//   /feeds/price-drops.xml                    /feeds/on-sale.xml
//   /feeds/artists/<slug>/price-drops.xml     /feeds/artists/<slug>/on-sale.xml
//   /feeds/last-minute-drops.xml              (site-wide only)
// Derivations and rules live in functions/_feeds.js. Read-only, no outbound links.
import { fetchAllEvents } from "../_events-assets.js";
import { canonicalOrigin } from "../_route-metadata.js";
import { artistPageIndexable } from "../_artist-indexability.js";
import { fetchPriceMoverRows } from "../_price-movers.js";
import { eventPageLinker } from "../_event-pages.js";
import { withEdgeCache } from "../_edge-cache.js";
import { FEED_PATHS, artistFeedPath, priceDropEntries, onSaleEntries, renderAtom, slugOf } from "../_feeds.js";

async function loadJson(env, pathname) {
  const response = await env?.ASSETS?.fetch(new Request(`https://assets.local${pathname}`));
  if (!response?.ok) return null;
  return response.json();
}

function notFound() {
  return new Response("Not found.\n", { status: 404, headers: { "Content-Type": "text/plain; charset=UTF-8", "Cache-Control": "public, max-age=300", "X-Robots-Tag": "noindex" } });
}

const ROUTE = /^\/feeds\/(?:artists\/([a-z0-9-]+)\/)?(price-drops|on-sale|last-minute-drops)\.xml$/;

async function feedHandler({ request, env }) {
  const url = new URL(request.url);
  const match = ROUTE.exec(url.pathname);
  if (!match) return notFound();
  const [, artistSlug, kind] = match;
  if (kind === "last-minute-drops" && artistSlug) return notFound();
  const origin = canonicalOrigin(`${url.protocol}//${url.host}`);
  const [events, catalog, artistsMeta] = await Promise.all([
    fetchAllEvents(env?.ASSETS).catch(() => null),
    loadJson(env, "/data/catalog.json").catch(() => null),
    loadJson(env, "/data/artists.json").catch(() => null)
  ]);
  if (!Array.isArray(events)) return new Response("Feed unavailable.\n", { status: 503, headers: { "Content-Type": "text/plain; charset=UTF-8", "Cache-Control": "no-store" } });
  const metas = Array.isArray(artistsMeta) ? artistsMeta : [];
  const demoted = new Set(metas.filter((a) => a?.demoted).map((a) => slugOf(a.slug)));
  const artistName = artistSlug ? (catalog?.artists || []).find((a) => slugOf(a?.slug) === artistSlug)?.name : "";
  if (artistSlug && (!artistName || demoted.has(artistSlug))) return notFound();

  let entries;
  if (kind === "price-drops" || kind === "last-minute-drops") {
    const indexable = metas
      .filter((a) => a && (!artistSlug || slugOf(a.slug) === artistSlug) && !demoted.has(slugOf(a.slug)) && artistPageIndexable(a, events, slugOf(a.slug)))
      .map((a) => slugOf(a.slug));
    const rows = await fetchPriceMoverRows(env?.DEMAND_DB || env?.DB).catch(() => []);
    entries = priceDropEntries(rows, events, catalog, indexable, Date.now(), kind === "last-minute-drops", eventPageLinker(events, metas));
  } else {
    entries = onSaleEntries(events.filter((e) => !demoted.has(slugOf(e?.artist_slug))));
    if (artistSlug) entries = entries.filter((e) => e.slug === artistSlug);
  }

  const selfPath = artistSlug ? artistFeedPath(kind, artistSlug) : kind === "price-drops" ? FEED_PATHS.priceDrops : kind === "last-minute-drops" ? FEED_PATHS.lastMinute : FEED_PATHS.onSale;
  const who = artistName ? `${artistName}: ` : "";
  const xml = renderAtom({
    origin,
    selfPath,
    title: kind === "last-minute-drops" ? "Last-minute price drops | TourTicketCompare" : kind === "price-drops" ? `${who}Ticket price drops | TourTicketCompare` : `${who}Concert on-sales | TourTicketCompare`,
    subtitle:
      kind === "last-minute-drops"
        ? "Shows in the next two days where one ticket site's lowest listed price fell over the last few days, with both dated prices. Not a forecast or a checkout total."
        : kind === "price-drops"
        ? "Shows where one ticket site's lowest listed price fell over the last week, with both dated prices. Not a forecast or a checkout total."
        : "Public on-sale dates and times Ticketmaster lists for tracked tours, in the venue's local time.",
    entries
  });
  return new Response(xml, {
    headers: { "Content-Type": "application/atom+xml; charset=UTF-8", "Cache-Control": "public, max-age=1800", "X-Robots-Tag": "noindex" }
  });
}

export const onRequestGet = withEdgeCache(feedHandler);
