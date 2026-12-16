// Reads the free RSS feeds in data/tour-news-feeds.json and prints which known
// artists have a fresh tour-announcement headline. A ranking SIGNAL only: it
// writes nothing to the repository, creates no page and adds no data.
//
//   node scripts/fetch-tour-news.mjs [--names names.json] [--json out.json]
//   node scripts/fetch-tour-news.mjs --self-test
//
// --names: JSON array of {name, slug?} (e.g. the auto-promote manifest rows).
// Default: every artist in public/data/catalog.json and data/artist-watchlist.json.
// A feed that fails is skipped and reported; the run never fails on a feed.
import fs from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { parseFeed, matchTourNews } from "./lib/tour-news.mjs";

const UA = "TourTicketCompare-news-intake (+https://tourticketcompare.com)";

export async function fetchFeeds(feeds, fetchImpl = fetch) {
  const settled = await Promise.all(
    feeds.filter((f) => f.enabled).map(async (f) => {
      try {
        const res = await fetchImpl(f.url, { headers: { "User-Agent": UA, Accept: "application/rss+xml, application/atom+xml, text/xml" }, signal: AbortSignal.timeout(15000) });
        if (!res.ok) return { feed: f.id, error: `HTTP ${res.status}`, items: [] };
        return { feed: f.id, items: parseFeed(await res.text()) };
      } catch (error) {
        return { feed: f.id, error: String(error?.message || error), items: [] };
      }
    })
  );
  return settled;
}

async function readJson(path, fallback) {
  try { return JSON.parse(await fs.readFile(path, "utf8")); } catch { return fallback; }
}

async function main() {
  const arg = (name) => { const i = process.argv.indexOf(name); return i > -1 ? process.argv[i + 1] : null; };
  const config = await readJson("data/tour-news-feeds.json", { feeds: [] });
  let names;
  if (arg("--names")) {
    names = await readJson(arg("--names"), []);
  } else {
    const catalog = await readJson("public/data/catalog.json", { artists: [] });
    const watch = await readJson("data/artist-watchlist.json", {});
    const watchRows = Array.isArray(watch) ? watch : watch.artists || watch.entries || [];
    names = [...(catalog.artists || []), ...watchRows].filter((a) => a?.name).map((a) => ({ name: a.name, slug: a.slug }));
  }
  const fetched = await fetchFeeds(config.feeds || []);
  const signal = matchTourNews(fetched, names);
  const report = { generated_at: new Date().toISOString(), feeds: fetched.map((f) => ({ feed: f.feed, items: f.items.length, ...(f.error ? { error: f.error } : {}) })), artists: signal };
  if (arg("--json")) await fs.writeFile(arg("--json"), JSON.stringify(report, null, 2) + "\n");
  for (const f of report.feeds) console.log(`feed ${f.feed}: ${f.items} items${f.error ? ` (skipped: ${f.error})` : ""}`);
  for (const a of signal) console.log(`${a.name}: ${a.sources} source(s), latest ${a.latest} - ${a.headlines[0].title}`);
  if (!signal.length) console.log("No fresh tour-announcement headlines for the names given.");
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain && process.argv.includes("--self-test")) {
  const check = (ok, msg) => { if (!ok) throw new Error(`fetch-tour-news self-test: ${msg}`); };
  const now = new Date().toUTCString();
  const rss = `<rss><channel><item><title>Soul Asylum announces tour</title><link>https://x.example</link><pubDate>${now}</pubDate></item></channel></rss>`;
  const fake = async (url) => (url.includes("bad") ? new Response("", { status: 500 }) : url.includes("boom") ? Promise.reject(new Error("net")) : new Response(rss));
  const got = await fetchFeeds([{ id: "ok", url: "https://ok.example", enabled: true }, { id: "bad", url: "https://bad.example", enabled: true }, { id: "boom", url: "https://boom.example", enabled: true }, { id: "off", url: "https://off.example", enabled: false }], fake);
  check(got.length === 3 && got.find((f) => f.feed === "bad").error === "HTTP 500" && got.find((f) => f.feed === "boom").error === "net", "a failing feed is skipped and reported");
  check(matchTourNews(got, [{ name: "Soul Asylum" }])[0]?.sources === 1, "healthy feed still matches");
  console.log("fetch-tour-news self-test passed");
} else if (isMain) {
  await main();
}
