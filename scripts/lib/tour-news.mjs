// Tour-announcement news intake: a ranking SIGNAL, never a source of facts.
// Reads headlines from free public RSS feeds (data/tour-news-feeds.json) and
// reports which known artist names have a fresh "announces tour" headline.
// It creates no page, date, price or link; dates and sellers still come only
// from the approved provider lanes. Pure functions here; fetching is in
// scripts/fetch-tour-news.mjs.
//
//   node scripts/lib/tour-news.mjs --self-test

export const MAX_AGE_DAYS = 5;
const ANNOUNCE = /\b(announce[sd]?|reveals?|confirms?|unveils?|adds?|extends?|details?|schedules?|books?|kicks? off|plans?|returns?)\b/i;
const TOUR = /\b(tour|tour dates|residency|world tour|stadium (?:shows?|dates?)|arena (?:shows?|dates?)|live dates|concert dates)\b/i;

export function normalize(value) {
  return String(value || "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&amp;|&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const unescape = (s) =>
  String(s)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'")
    .replace(/&#8217;|&#8216;/g, "'").replace(/&#8220;|&#8221;/g, '"').replace(/&#038;/g, "&");
const tag = (block, name) => {
  const m = new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, "i").exec(block);
  return m ? unescape(m[1]).trim() : "";
};

/** RSS 2.0 and Atom items -> {title, link, published}. Tolerates malformed input (returns what parses). */
export function parseFeed(xml) {
  const items = [];
  for (const m of String(xml || "").matchAll(/<(item|entry)\b[\s\S]*?<\/\1>/gi)) {
    const block = m[0];
    const title = tag(block, "title");
    const linkTag = tag(block, "link");
    const link = linkTag || (/<link[^>]*href="([^"]+)"/i.exec(block)?.[1] ?? "");
    const published = Date.parse(tag(block, "pubDate") || tag(block, "published") || tag(block, "updated"));
    if (title) items.push({ title, link, published: Number.isFinite(published) ? published : NaN });
  }
  return items;
}

export function isAnnouncement(title) {
  return ANNOUNCE.test(title) && TOUR.test(title);
}

/** Name appears as whole words. Short single-word names must open the headline (Pink, Rush, Yes, Haim). */
export function headlineNamesArtist(title, name) {
  const t = ` ${normalize(title)} `;
  const n = normalize(name);
  if (!n) return false;
  const words = n.split(" ");
  // A short single word ("Pink") must open the headline AND be followed by a verb, so
  // "Pink announces tour" matches and "Pink Floyd tribute announces tour" does not.
  if (words.length === 1 && n.length <= 5) {
    return t.startsWith(` ${n} `) && /^\s*(is|are|will|just|has|have|sets?|drops?|reveals?|announce[sd]?|confirms?|unveils?|adds?|extends?|returns?|plans?|schedules?|books?|details?)\b/.test(t.slice(n.length + 1));
  }
  return t.includes(` ${n} `);
}

/**
 * @param {{feed: string, items: {title: string, link: string, published: number}[]}[]} fetched
 * @param {{name: string, slug?: string}[]} artists names to look for
 * @returns {{name: string, slug?: string, sources: number, latest: string, headlines: {title: string, link: string, feed: string, published: string}[]}[]}
 */
export function matchTourNews(fetched, artists, now = Date.now()) {
  const cutoff = now - MAX_AGE_DAYS * 86400000;
  const hits = new Map();
  for (const { feed, items } of fetched) {
    for (const item of items) {
      if (!Number.isFinite(item.published) || item.published < cutoff || item.published > now + 3600000) continue;
      if (!isAnnouncement(item.title)) continue;
      for (const artist of artists) {
        if (!headlineNamesArtist(item.title, artist.name)) continue;
        const key = normalize(artist.name);
        if (!hits.has(key)) hits.set(key, { name: artist.name, ...(artist.slug ? { slug: artist.slug } : {}), feeds: new Set(), headlines: [] });
        const hit = hits.get(key);
        hit.feeds.add(feed);
        hit.headlines.push({ title: item.title, link: item.link, feed, published: new Date(item.published).toISOString() });
      }
    }
  }
  return [...hits.values()]
    .map((h) => ({
      name: h.name,
      ...(h.slug ? { slug: h.slug } : {}),
      sources: h.feeds.size,
      latest: h.headlines.map((x) => x.published).sort().pop(),
      headlines: h.headlines.sort((a, b) => b.published.localeCompare(a.published)).slice(0, 3)
    }))
    .sort((a, b) => b.sources - a.sources || b.latest.localeCompare(a.latest) || a.name.localeCompare(b.name));
}

if (process.argv.includes("--self-test")) {
  const check = (ok, msg) => { if (!ok) throw new Error(`tour-news self-test: ${msg}`); };
  const now = Date.parse("2026-12-16T12:00:00Z");
  const xml = `<rss><channel><item><title><![CDATA[Soul Asylum Announces 2027 Tour Dates]]></title><link>https://a.example/1</link><pubDate>Wed, 16 Dec 2026 09:00:00 GMT</pubDate></item>
    <item><title>Pink Floyd tribute announces tour</title><link>https://a.example/2</link><pubDate>Wed, 16 Dec 2026 09:00:00 GMT</pubDate></item>
    <item><title>Pink announces stadium tour</title><link>https://a.example/3</link><pubDate>Tue, 15 Dec 2026 09:00:00 GMT</pubDate></item>
    <item><title>Soul Asylum announces tour (old)</title><link>https://a.example/4</link><pubDate>Mon, 01 Dec 2026 09:00:00 GMT</pubDate></item>
    <item><title>Soul Asylum album review</title><link>https://a.example/5</link><pubDate>Wed, 16 Dec 2026 09:00:00 GMT</pubDate></item></channel></rss>`;
  const items = parseFeed(xml);
  check(items.length === 5 && items[0].title === "Soul Asylum Announces 2027 Tour Dates", "parses CDATA RSS items");
  check(parseFeed("<feed><entry><title>X announces tour</title><link href=\"https://b.example\"/><updated>2026-12-16T00:00:00Z</updated></entry></feed>")[0].link === "https://b.example", "parses Atom");
  check(parseFeed("not xml").length === 0 && parseFeed(null).length === 0, "tolerates junk");
  const artists = [{ name: "Soul Asylum", slug: "soul-asylum" }, { name: "Pink", slug: "pink" }, { name: "Rush" }];
  const out = matchTourNews([{ feed: "a", items }, { feed: "b", items: [items[0]] }], artists, now);
  const soul = out.find((x) => x.name === "Soul Asylum");
  check(soul && soul.sources === 2 && soul.slug === "soul-asylum" && soul.headlines.length === 2, "two feeds corroborate; stale and non-announcement headlines ignored");
  check(out.find((x) => x.name === "Pink")?.sources === 1, "short name matches when it opens the headline");
  check(!out.some((x) => x.name === "Rush"), "no match, no signal");
  check(!headlineNamesArtist("Pink Floyd tribute announces tour", "Pink"), "Pink does not match Pink Floyd");
  check(out[0].name === "Soul Asylum", "most corroborated first");
  console.log("tour-news self-test passed");
}
