#!/usr/bin/env node
// Auto-promote (sanctioned path D, SAFE_PUBLISHING_RULES.md): turns the
// screen-passing rows of a same-job propose-onboarding-batch manifest into
// promoted artists. Each is written as a Shell (template copy built only from
// provider-API facts, owner decision 2026-09-23) and promoted in the same pass
// through promote-artists-batch.mjs's own writer, marked `promotion_source:
// "auto"`. Criterion 5 (title, description, uniqueness, placeholder) is checked
// on the rendered shell fields here; test-mvp then runs on the whole result.
//
//   node scripts/auto-promote.mjs --manifest <manifest.json> [--write] [--json <out.json>]
//   node scripts/auto-promote.mjs --check-out-against <old out.js>   (amendment 4 gate)
//   node scripts/auto-promote.mjs --self-test

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { evaluateCandidate, applyPlans } from "./promote-artists-batch.mjs";
import { normalizeName } from "./lib/artist-screen.mjs";
import { matchTourNews } from "./lib/tour-news.mjs";
import { fetchFeeds } from "./fetch-tour-news.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const P = {
  artists: path.join(root, "public/data/artists.json"),
  catalog: path.join(root, "public/data/catalog.json"),
  out: path.join(root, "functions/api/out.js"),
  registry: path.join(root, "data/provider-identities.json"),
};
// Owner decision 2026-12-15 (restart at the 17 Dec review after the 2 Dec pause): capped at
// 2 a day and 10 a rolling week, and only for artists with a real seller-feed price (screen D6).
// Was 3/day, 21/week (2026-11-21); the 8/day, 56/week raise (2026-11-26) is withdrawn.
export const MAX_PER_DAY = 2;
export const MAX_PER_WEEK = 10;
// Owner decision 2026-12-02 paused new auto-promoted artists during the recovery from the
// 29 Nov 2026 Google ranking drop; lifted by owner decision 2026-12-15. Set to true to pause
// again: runs then still screen and list candidates, but promote none. Runs before
// RESUME_FROM (Thursday 17 Dec, the owner's chosen start) stay paused.
export const AUTO_PROMOTE_PAUSED = false;
export const RESUME_FROM = "2026-12-17";
export const isPaused = (today) => AUTO_PROMOTE_PAUSED || today < RESUME_FROM;
// Owner quality checklist 2026-12-19 ("don't auto publish at scale", "brand and links first,
// content output gradual"): from 20 Dec at most 1 a day and 3 a rolling week. Review 15 Jan.
export const SLOW_FROM = "2026-12-20";
export const SLOW_PER_DAY = 1;
export const SLOW_PER_WEEK = 3;
// A big new tour: just-announced headline dates (public on-sale recent or still to come) worth at
// least this much, counting an arena date as 1 and a stadium date as 2 (just_announced_demand in
// the roster forecast). So ten arenas, or five stadiums. Theatre and club dates count nothing.
export const BIG_TOUR_MIN_DEMAND = 10;
// Owner decision 2026-12-29: "we shouldn't be missing major tours like this, regardless of our
// three a week limit". Big tours (above, or a headline US stadium date, or arena/stadium dates worth
// the same score on SeatGeek's schedule: check-major-shows.mjs) neither wait for a slot nor use one.
// Every other check still applies. This bound only keeps one run inside its time budget; the rest go
// the next day.
export const MAJOR_PER_RUN = 10;
const caps = (today) => (today >= SLOW_FROM ? [SLOW_PER_DAY, SLOW_PER_WEEK] : [MAX_PER_DAY, MAX_PER_WEEK]);
const MAX_TITLE = 60;
const MAX_DESCRIPTION = 160;
const PLACEHOLDER = /\[OWNER COPY|placeholder|lorem|tbd|todo|example\.com/i;
const VTL_BLOCK = /const\s+VERIFIED_TICKET_LINKS\s*=\s*\{([\s\S]*?)\n\};/;
const GUIDES = [
  "how-to-compare-concert-ticket-prices",
  "when-is-the-best-time-to-buy-concert-tickets",
  "primary-vs-resale-concert-tickets",
  "how-to-avoid-overpaying-for-concert-tickets",
];
// Ticketmaster's catch-all genres say nothing about the act.
const usableGenre = (genre) => (genre && !/^(undefined|other|miscellaneous)$/i.test(genre) ? genre : "");

/** Shell records from API facts only: the name, the verbatim TM genre, and the site's standard copy. */
export function shellRecords(row, seoTitle) {
  const { name, slug } = row;
  const genre = usableGenre(row.ticketmaster?.genre);
  const descriptions = [
    `${name} tour dates and checked ticket links, updated as new shows are confirmed. Compare options, then confirm the final total with the provider.`,
    `${name} tour dates and checked ticket links. Confirm the final total with the provider.`,
  ];
  return {
    artist: { slug, name, short_description: genre ? `${genre} act listed on Ticketmaster.` : "Listed on Ticketmaster.", indexing_status: "review_required", verified_provider_count: 0, verified_providers: [], last_verified_at: null },
    catalogArtist: {
      slug,
      name,
      short_description: genre ? `${genre} act listed on Ticketmaster.` : "Listed on Ticketmaster.",
      image_alt: `${name} artist ticket information`,
      factual_summary: `${name} is listed by Ticketmaster${genre ? ` under ${genre}` : ""}. The dates on this page come from Ticketmaster and are checked nightly for changes.`,
      ticket_buying_notes: `These links go to the ${name} page on each ticket provider. Prices, fees and availability are set by the provider, so check the final total on their site before you pay.`,
      seo_title: seoTitle,
      meta_description: descriptions.find((d) => d.length <= MAX_DESCRIPTION) || "",
      faq: [
        { question: `Where can I find ${name} tour dates?`, answer: "Check the verified ticket platform links on this page for the latest tour announcements and availability. Ticket provider sites are the source for current dates and pricing." },
        { question: "Is Tour Ticket Compare official?", answer: "No. Tour Ticket Compare is independent and unofficial. It links to verified ticketing platforms so you can check current information directly with the provider." },
      ],
      related_guides: GUIDES,
    },
    tmLink: { link_id: `tm-artist-${slug}`, artist_slug: slug, tour_slug: null, provider: "ticketmaster", destination_type: "artist_page", affiliate_enabled: false, verified: false, public_enabled: false, market: "global", last_checked_at: null, disclosure_required: true },
  };
}

/** Criterion 5 on the shell fields. */
export function shellProblems(record, catalog) {
  const problems = [];
  const others = (catalog.artists || []).filter((a) => a.slug !== record.slug);
  if (!record.seo_title || record.seo_title.length > MAX_TITLE) problems.push("D5: title missing or over 60 characters");
  if (!record.meta_description) problems.push("D5: no description fits 160 characters");
  if (others.some((a) => a.seo_title === record.seo_title)) problems.push("D5: title already used");
  if (others.some((a) => a.meta_description === record.meta_description)) problems.push("D5: description already used");
  if (PLACEHOLDER.test(JSON.stringify(record))) problems.push("D5: placeholder text in shell copy");
  return problems;
}

/** How many more auto promotions today's run may make (1/day, 3/rolling week from 2026-12-20; 2/day, 10/rolling week, owner decision 2026-12-15; was 3/21 from 2026-11-21, 12/84 from 2026-11-06). */
export function remainingQuota(artists, today) {
  const since = (days) => new Date(Date.parse(`${today}T00:00:00Z`) - days * 86400000).toISOString().slice(0, 10);
  const auto = artists.filter((a) => a.promotion_source === "auto" && a.auto_promoted_at && !a.auto_promoted_major);
  const day = auto.filter((a) => a.auto_promoted_at >= today).length;
  const week = auto.filter((a) => a.auto_promoted_at > since(7)).length;
  const [perDay, perWeek] = caps(today);
  return Math.max(0, Math.min(perDay - day, perWeek - week));
}

/** Amendment 4: the only change allowed in out.js is new VERIFIED_TICKET_LINKS entries appended to the block. */
export function outChangeIsAdditionsOnly(oldSource, newSource) {
  const before = oldSource.match(VTL_BLOCK);
  const after = newSource.match(VTL_BLOCK);
  if (!before || !after) return false;
  const outside = (src, m) => src.slice(0, m.index) + src.slice(m.index + m[0].length);
  if (outside(oldSource, before) !== outside(newSource, after)) return false;
  const added = after[1].slice(before[1].length);
  // A block already ending in a comma takes the new entry with no comma of its own.
  const joiner = /,\s*$/.test(before[1]) ? /^\n/ : /^,\n/;
  return after[1].startsWith(before[1]) && (added === "" || joiner.test(added)) && !/[-]{2}|delete|\bverified:\s*false/.test(added);
}

/** The provider records this job re-fetched by id must equal what the screen captured (D1). */
export function recaptureProblems(row, recaptured = {}) {
  const problems = [];
  const sg = recaptured.seatgeek;
  const tm = recaptured.ticketmaster;
  if (!sg || String(sg.id) !== String(row.seatgeek?.performer_id) || sg.url !== row.seatgeek?.url || normalizeName(sg.name) !== normalizeName(row.name)) {
    problems.push("D1: SeatGeek performer did not recapture identically by id");
  }
  if (!tm || String(tm.id) !== String(row.ticketmaster?.attraction_id) || normalizeName(tm.name) !== normalizeName(row.name)) {
    problems.push("D1: Ticketmaster attraction did not recapture identically by id");
  }
  return problems;
}

const autoProvenance = (today) => (plan) =>
  `Auto-promoted ${today} (sanctioned path D): SeatGeek performer ${plan.sgId} and Ticketmaster attraction ${plan.tmId} captured by exact name and re-fetched by id in the same job; screen D1-D5 passed; no human spot-check.`;

/**
 * Commercial score (owner decision 2026-12-16, "commercial artist discovery"): which
 * screen-passing candidates use the capped slots first. Owner requests always come
 * first. Otherwise: priced seller-feed listings (affiliate inventory, capped at 20) x the
 * median listed price (order value, so likely commission; capped at $400) x the share
 * of on-sale Ticketmaster dates in the US or UK (our buyers; floor 0.25). New artists
 * have no sales history of their own, so price stands in for commission.
 */
// Fresh tour-announcement news (owner-approved 2026-12-16, scripts/lib/tour-news.mjs) is a small
// tiebreak: +25% per separate feed carrying the headline, at most +75%. It only reorders candidates
// that already passed the screen, within the non-requested pool, and never lifts one past the caps.
export function commercialScore(row) {
  const s = row?.screen?.stats || {};
  if (row?.screen?.requested || row?.requested) return Number.MAX_SAFE_INTEGER;
  const inventory = Math.min(Number(s.priced_listings) || 0, 20);
  const value = Math.min(Number(s.median_price) || 0, 400);
  const usUkShare = s.qualifying ? Math.min(1, (Number(s.us_uk) || 0) / s.qualifying) : 0;
  const newsBoost = 1 + 0.25 * Math.min(3, Number(row?.tour_news_sources) || 0);
  return Math.round(inventory * value * Math.max(0.25, usUkShare) * newsBoost);
}

/** Marks screen-passing rows with how many feeds carry a fresh tour announcement. A feed outage changes nothing. */
export async function attachTourNews(rows, fetchImpl) {
  try {
    const cfg = JSON.parse(await fs.readFile(path.join(root, "data/tour-news-feeds.json"), "utf8"));
    const names = rows.filter((r) => !r.exclusion && r.screen?.eligible).map((r) => ({ name: r.name, slug: r.slug }));
    const hits = matchTourNews(await fetchFeeds(cfg.feeds || [], fetchImpl), names);
    for (const hit of hits) {
      const row = rows.find((r) => r.slug === hit.slug);
      if (row) row.tour_news_sources = hit.sources;
    }
    return hits.length;
  } catch {
    return 0;
  }
}

const isRequested = (row) => Boolean(row?.screen?.requested || row?.requested);

/**
 * Marks rows the roster forecast lists as a big new tour, or SeatGeek's US schedule shows as a major
 * one. Matched on provider ids, so a namesake never counts.
 */
export function markBigTours(rows, forecast, majorTours = null) {
  const major = new Set((majorTours?.tours || []).map((t) => Number(t.seatgeek_performer_id)).filter(Boolean));
  for (const row of rows) if (major.has(Number(row.seatgeek?.performer_id))) row.big_tour = true;
  const big = new Set((forecast?.candidates?.rows || [])
    .filter((r) => r.ticketmaster_attraction_id && Number(r.just_announced_demand) >= BIG_TOUR_MIN_DEMAND)
    .map((r) => r.ticketmaster_attraction_id));
  for (const row of rows) if (big.has(row.ticketmaster?.attraction_id)) row.big_tour = true;
}

/**
 * Eligible rows in the order the cap is spent; every other row keeps its place after.
 * Since 2026-12-27 (review 14 Jan): big new tours first, then owner requests in queue order
 * (data/artist-requests.json), then everyone else. Big tours and the rest go by commercial
 * score, ties by slug. Every screen is the same for all three; the cap binds only the last two.
 */
function eligibleInOrder(rows) {
  const eligible = rows.filter((r) => !r.exclusion && r.screen?.eligible);
  const byScore = (a, b) => commercialScore(b) - commercialScore(a) || String(a.slug).localeCompare(String(b.slug));
  return [
    ...eligible.filter((r) => r.big_tour).sort(byScore),
    ...eligible.filter((r) => !r.big_tour && isRequested(r)),
    ...eligible.filter((r) => !r.big_tour && !isRequested(r)).sort(byScore),
  ];
}

export function rankRows(rows = []) {
  return [...eligibleInOrder(rows), ...rows.filter((r) => r.exclusion || !r.screen?.eligible)];
}

export function planRun(manifest, data, today, recaptured = new Map(), { paused = false } = {}) {
  const promoted = [];
  const held = [];
  let quota = paused ? 0 : remainingQuota(data.artists, today);
  const rows = manifest.artists || [];
  // Every row the job looked at is accounted for, so a same-job screen
  // failure is visible in the PR summary and the candidates issue.
  for (const row of rows) {
    if (row.exclusion) held.push({ slug: row.slug || row.name, reasons: [row.exclusion] });
    else if (!row.screen?.eligible) held.push({ slug: row.slug, reasons: row.screen?.reasons?.length ? row.screen.reasons : ["not screened"] });
  }
  const tryPromote = (row) => {
    const recapture = recaptureProblems(row, recaptured.get(row.slug));
    if (recapture.length) { held.push({ slug: row.slug, reasons: recapture }); return false; }
    // A major tour may finish a shell someone started and never promoted; its written copy is kept.
    const started = data.artists.find((a) => a.slug === row.slug);
    const reuse = Boolean(started && row.big_tour && started.indexing_status === "review_required" && !started.promotion_source && !started.demoted);
    const shell = shellRecords(row, row.screen.seo_title);
    const problems = shellProblems(shell.catalogArtist, data.catalog);
    if (started && !reuse) problems.push("slug already in artists.json");
    if (problems.length) { held.push({ slug: row.slug, reasons: problems }); return false; }
    if (!reuse) {
      data.artists.push(shell.artist);
      data.catalog.artists.push(shell.catalogArtist);
      if (row.ticketmaster) data.catalog.ticket_links.push(shell.tmLink);
    }
    const evaluation = evaluateCandidate(row, { ...data, today });
    if (!evaluation.ok) {
      if (!reuse) {
        data.artists.pop();
        data.catalog.artists.pop();
        if (row.ticketmaster) data.catalog.ticket_links.pop();
      }
      held.push({ slug: row.slug, reasons: evaluation.reasons });
      return false;
    }
    const applied = applyPlans([evaluation.plan], { ...data, provenanceNote: autoProvenance(today) });
    data.outSource = applied.outSource;
    Object.assign(evaluation.plan.artist, { promotion_source: "auto", auto_promoted_at: today, ...(row.big_tour ? { auto_promoted_major: true } : {}) });
    promoted.push({ slug: row.slug, name: row.name, score: commercialScore(row), seo_title: row.screen.seo_title, providers: evaluation.plan.providers });
    return true;
  };
  const queue = eligibleInOrder(rows);
  const major = queue.filter((row) => row.big_tour);
  queue.splice(0, major.length);
  let room = paused ? 0 : MAJOR_PER_RUN;
  while (room > 0 && major.length) if (tryPromote(major.shift())) room -= 1;
  for (const row of major) held.push({ slug: row.slug, score: commercialScore(row), reasons: [paused ? "auto-promote paused (AUTO_PROMOTE_PAUSED)" : "major tour, next run"] });
  while (quota > 0 && queue.length) if (tryPromote(queue.shift())) quota -= 1;
  for (const row of queue) {
    held.push({ slug: row.slug, score: commercialScore(row), reasons: [paused ? "auto-promote paused (AUTO_PROMOTE_PAUSED)" : "daily/weekly cap reached"] });
  }
  return { promoted, held };
}

// Re-fetch both provider records by the ids the screen captured. Any failure
// leaves the record missing, so recaptureProblems holds the candidate.
async function recaptureById(row) {
  const get = async (url) => {
    try {
      const res = await fetch(url, { headers: { Accept: "application/json" } });
      return res.ok ? await res.json() : null;
    } catch {
      return null;
    }
  };
  const sgParams = new URLSearchParams({ client_id: process.env.SEATGEEK_CLIENT_ID || "" });
  if (process.env.SEATGEEK_CLIENT_SECRET) sgParams.set("client_secret", process.env.SEATGEEK_CLIENT_SECRET);
  const tmParams = new URLSearchParams({ apikey: process.env.TICKETMASTER_API_KEY || "" });
  const sg = await get(`https://api.seatgeek.com/2/performers/${encodeURIComponent(row.seatgeek?.performer_id)}?${sgParams}`);
  const tm = await get(`https://app.ticketmaster.com/discovery/v2/attractions/${encodeURIComponent(row.ticketmaster?.attraction_id)}.json?${tmParams}`);
  return { seatgeek: sg && { id: sg.id, name: sg.name, url: sg.url }, ticketmaster: tm && { id: tm.id, name: tm.name } };
}

async function main(argv) {
  const arg = (name) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : "");
  if (argv.includes("--check-out-against")) {
    const ok = outChangeIsAdditionsOnly(await fs.readFile(arg("--check-out-against"), "utf8"), await fs.readFile(P.out, "utf8"));
    console.log(ok ? "out.js: additions to VERIFIED_TICKET_LINKS only" : "out.js: changed outside VERIFIED_TICKET_LINKS additions — merge withheld");
    return ok ? 0 : 1;
  }
  const manifest = JSON.parse(await fs.readFile(arg("--manifest"), "utf8"));
  const [artists, catalog, registry, outSource] = await Promise.all([P.artists, P.catalog, P.registry].map((p) => fs.readFile(p, "utf8").then(JSON.parse)).concat(fs.readFile(P.out, "utf8")));
  const outModule = await import(pathToFileURL(P.out));
  const allowedHosts = {
    seatgeek: outModule.PROVIDERS?.seatgeek?.allowedDestinationHosts || [],
    ticketmaster: outModule.PROVIDERS?.ticketmaster?.allowedDestinationHosts || [],
  };
  const today = new Date().toISOString().slice(0, 10);
  const data = { artists, catalog, registry, outSource, allowedHosts };
  if (arg("--forecast") || arg("--major-tours")) {
    // A failed forecast or SeatGeek read only loses its big-tour marks; requests are still screened.
    const optional = (file) => (file ? fs.readFile(file, "utf8").then(JSON.parse).catch(() => null) : null);
    markBigTours(manifest.artists || [], await optional(arg("--forecast")), await optional(arg("--major-tours")));
    console.log(`big new tours: ${(manifest.artists || []).filter((r) => r.big_tour).map((r) => r.slug).join(", ") || "none"}`);
  }
  const newsHits = await attachTourNews(manifest.artists || []);
  const newsRows = (manifest.artists || []).filter((r) => r.tour_news_sources);
  console.log(`tour news: ${newsHits} candidate(s) with a fresh tour announcement (ranking tiebreak only)${newsRows.length ? `: ${newsRows.map((r) => `${r.slug} (${r.tour_news_sources} feed${r.tour_news_sources > 1 ? "s" : ""})`).join(", ")}` : ""}`);
  const recaptured = new Map();
  for (const row of (manifest.artists || []).filter((r) => !r.exclusion && r.screen?.eligible)) {
    recaptured.set(row.slug, await recaptureById(row));
  }
  const result = planRun(manifest, data, today, recaptured, { paused: isPaused(today) });
  for (const p of result.promoted) console.log(`  + ${p.slug} (${p.providers.join(", ")}) · score ${p.score} · ${p.seo_title}`);
  for (const h of result.held) console.log(`  - ${h.slug}: held (${h.reasons.join("; ")})`);
  if (arg("--json")) await fs.writeFile(arg("--json"), `${JSON.stringify(result, null, 2)}\n`);
  if (argv.includes("--write") && result.promoted.length) {
    registry.updated_at = today;
    await fs.writeFile(P.artists, `${JSON.stringify(artists, null, 2)}\n`);
    await fs.writeFile(P.catalog, `${JSON.stringify(catalog, null, 2)}\n`);
    await fs.writeFile(P.registry, `${JSON.stringify(registry, null, 2)}\n`);
    await fs.writeFile(P.out, data.outSource);
  }
  console.log(`${result.promoted.length} promoted, ${result.held.length} held${argv.includes("--write") ? "" : " (dry run)"}.`);
  return 0;
}

async function selfTest() {
  const failures = [];
  const check = (cond, msg) => { if (!cond) failures.push(msg); };
  const out = 'const VERIFIED_TICKET_LINKS = {\n  "a:seatgeek": {\n    verified: true\n  }\n};\nexport const X = 1;\n';
  const row = (slug, extra = {}) => ({
    name: slug.toUpperCase(), slug,
    seatgeek: { performer_id: 7, url: `https://seatgeek.com/${slug}-tickets` },
    ticketmaster: { attraction_id: "K1", url: `https://www.ticketmaster.com/${slug}-tickets/artist/1`, genre: "Country" },
    screen: { eligible: true, seo_title: `${slug.toUpperCase()} Tickets & Tour Dates | Tour Ticket Compare` },
    ...extra,
  });
  const data = () => ({
    artists: [], catalog: { artists: [], ticket_links: [] }, registry: { artists: [] }, outSource: out,
    allowedHosts: { seatgeek: ["seatgeek.com"], ticketmaster: ["ticketmaster.com"] },
  });
  const same = (r) => ({ seatgeek: { id: r.seatgeek.performer_id, name: r.name, url: r.seatgeek.url }, ticketmaster: { id: r.ticketmaster.attraction_id, name: r.name } });
  const recap = (...rows) => new Map(rows.map((r) => [r.slug, same(r)]));
  const d = data();
  const heldRow = row("held", { screen: { eligible: false, reasons: ["D3: primary-attraction share 43% (< 80%)"] } });
  const run = planRun({ artists: [row("one"), heldRow, { name: "Nobody", exclusion: "no exact-name SeatGeek performer match" }, row("two")] }, d, "2026-10-01", recap(row("one"), row("two")));
  check(run.promoted.map((p) => p.slug).join() === "one,two", "screen-passing rows are promoted");
  check(run.held.some((h) => h.slug === "held" && /D3/.test(h.reasons[0])) && run.held.some((h) => h.slug === "Nobody"), "screen failures and exclusions are reported as held");
  check(/sanctioned path D/.test(d.registry.artists[0]?.notes) && !/human batch spot-check/.test(d.registry.artists[0]?.notes), "registry provenance records the automated checks, not a human spot-check");
  const moved = planRun({ artists: [row("four")] }, data(), "2026-10-01", new Map([["four", { ...same(row("four")), seatgeek: { id: 99, name: "FOUR", url: "https://seatgeek.com/four-tickets" } }]]));
  check(!moved.promoted.length && /SeatGeek performer did not recapture/.test(moved.held[0]?.reasons[0]), "a SeatGeek id that does not recapture holds the candidate");
  const paused = planRun({ artists: [row("six")] }, data(), "2026-10-01", recap(row("six")), { paused: true });
  check(paused.promoted.length === 0 && /paused/.test(paused.held[0]?.reasons?.[0] || ""), "a paused run promotes nobody");
  const unreached = planRun({ artists: [row("five")] }, data(), "2026-10-01");
  check(!unreached.promoted.length && unreached.held[0]?.reasons.length === 2, "no recapture at all holds the candidate");
  const one = d.artists.find((a) => a.slug === "one");
  check(one.promotion_source === "auto" && one.auto_promoted_at === "2026-10-01" && one.indexing_status === "indexable_with_substantial_content", "promoted record is marked auto");
  check(d.outSource.includes('"one:seatgeek"') && d.outSource.includes('"two:ticketmaster"'), "out.js gains VERIFIED_TICKET_LINKS entries");
  check(outChangeIsAdditionsOnly(out, d.outSource), "the promote writer's out.js change passes the additions-only gate");
  // Regression (2026-11-25): a block already ending in a comma (valid JS, left by
  // the hand edit in #2563) got a second one, `},,`, which is a SyntaxError; the
  // in-job checks failed and the run went red.
  const commaOut = out.replace('verified: true\n  }\n};', 'verified: true\n  },\n};');
  const dc = data();
  dc.outSource = commaOut;
  planRun({ artists: [row("one")] }, dc, "2026-10-01", recap(row("one")));
  check(!/,\s*,/.test(dc.outSource) && dc.outSource.includes('"one:seatgeek"'), "a block that already ends in a comma gains no second one");
  check(outChangeIsAdditionsOnly(commaOut, dc.outSource), "an addition to a block that already ends in a comma passes the additions-only gate");
  check(!outChangeIsAdditionsOnly(out, out.replace("X = 1", "X = 2")), "a change outside the block withholds the merge");
  check(!outChangeIsAdditionsOnly(out, out.replace("verified: true", "verified: false")), "an edited existing entry withholds the merge");
  const summary = d.catalog.artists[0].factual_summary;
  check(summary === "ONE is listed by Ticketmaster under Country. The dates on this page come from Ticketmaster and are checked nightly for changes.", "shell copy states only API facts");
  check(!/\d{4}|born|album|award/i.test(JSON.stringify(d.catalog.artists[0])), "shell copy carries no biographical claim");
  const dupeRow = row("three", { screen: { eligible: true, seo_title: d.catalog.artists[0].seo_title } });
  const dupe = planRun({ artists: [dupeRow] }, d, "2026-10-02", recap(dupeRow));
  check(dupe.held[0]?.reasons.includes("D5: title already used"), "a duplicate title holds the candidate");
  const full = { artists: Array.from({ length: MAX_PER_DAY }, (_, i) => ({ slug: `s${i}`, promotion_source: "auto", auto_promoted_at: "2026-10-01" })) };
  check(remainingQuota(full.artists, "2026-10-01") === 0 && remainingQuota(full.artists, "2026-10-02") === MAX_PER_DAY, `${MAX_PER_DAY} per day`);
  const week = Array.from({ length: MAX_PER_WEEK }, (_, i) => ({ slug: `w${i}`, promotion_source: "auto", auto_promoted_at: `2026-09-${25 + (i % 5)}` }));
  check(remainingQuota(week, "2026-10-01") === 0 && remainingQuota(week, "2026-10-06") === MAX_PER_DAY, `${MAX_PER_WEEK} per rolling week`);
  check(isPaused("2026-12-16") && !isPaused("2026-12-17") && !isPaused("2027-01-15"), "promotion resumes on 17 Dec, not before");
  const scored = (slug, stats, extra = {}) => row(slug, { screen: { eligible: true, seo_title: `${slug.toUpperCase()} Tickets & Tour Dates | Tour Ticket Compare`, stats }, ...extra });
  const big = scored("big", { priced_listings: 30, median_price: 150, qualifying: 10, us_uk: 10 });
  const euro = scored("euro", { priced_listings: 30, median_price: 150, qualifying: 10, us_uk: 0 });
  const small = scored("small", { priced_listings: 2, median_price: 60, qualifying: 4, us_uk: 4 });
  const asked = scored("asked", { priced_listings: 1, median_price: 40, qualifying: 1, us_uk: 0 }, { requested: true });
  check(commercialScore(big) === 3000 && commercialScore(euro) === 750 && commercialScore(small) === 120, "score = priced events (cap 20) x median price x US/UK share (floor 0.25)");
  check(rankRows([small, euro, heldRow, big, asked]).map((r) => r.slug).join() === "asked,big,euro,small,held", "requests go before other candidates by score; held rows keep their place after");
  const asked2 = scored("asked-two", { priced_listings: 20, median_price: 400, qualifying: 1, us_uk: 1 }, { requested: true });
  check(rankRows([asked2, asked, small]).map((r) => r.slug).join() === "asked-two,asked,small", "requests keep queue order, not score");
  check(rankRows([asked, asked2]).map((r) => r.slug).join() === "asked,asked-two", "requests go in queue order");
  const split = planRun({ artists: [asked, small, euro, big] }, data(), "2026-12-17", recap(asked, small, euro, big));
  check(split.promoted.map((p) => p.slug).join() === "asked,big" && split.held.map((h) => h.slug).join() === "euro,small", "requests take a slot before other candidates");
  const asked3 = scored("asked-three", { priced_listings: 1, median_price: 40, qualifying: 1, us_uk: 1 }, { requested: true });
  const retry = planRun({ artists: [asked, asked3, small, big] }, data(), "2026-12-17", recap(asked3, small, big));
  check(retry.promoted.map((p) => p.slug).join() === "asked-three,big" && retry.held.some((h) => h.slug === "asked" && !/cap reached/.test(h.reasons[0])) && retry.held.some((h) => h.slug === "small" && /cap reached/.test(h.reasons[0])), "a request that fails recapture passes its slot to the next request");
  const slow = planRun({ artists: [asked, small, big] }, data(), "2026-12-20", recap(asked, small, big));
  check(slow.promoted.map((p) => p.slug).join() === "asked" && remainingQuota([], "2026-12-20") === 1, "from 20 Dec: 1 a day");
  const slowWeek = [{ slug: "a", promotion_source: "auto", auto_promoted_at: "2026-12-20" }, { slug: "b", promotion_source: "auto", auto_promoted_at: "2026-12-21" }, { slug: "c", promotion_source: "auto", auto_promoted_at: "2026-12-22" }];
  check(remainingQuota(slowWeek, "2026-12-23") === 0 && remainingQuota(slowWeek, "2026-12-27") === 1, "from 20 Dec: 3 a rolling week");
  const arena = scored("arena", { priced_listings: 5, median_price: 90, qualifying: 12, us_uk: 12 }, { ticketmaster: { ...row("arena").ticketmaster, attraction_id: "K1" } });
  const namesake = scored("namesake", { priced_listings: 5, median_price: 90, qualifying: 12, us_uk: 12 }, { ticketmaster: { ...row("namesake").ticketmaster, attraction_id: "K2" } });
  const forecastOf = (id, demand) => ({ candidates: { rows: [{ name: "Arena", ticketmaster_attraction_id: id, just_announced_demand: demand }] } });
  markBigTours([arena, namesake], forecastOf("K1", BIG_TOUR_MIN_DEMAND - 1));
  check(!arena.big_tour, "a run under the bar is not a big tour");
  markBigTours([arena, namesake], null);
  markBigTours([arena, namesake], forecastOf("K1", BIG_TOUR_MIN_DEMAND));
  check(arena.big_tour === true && !namesake.big_tour, "a run at the bar is a big tour, matched on the Ticketmaster id");
  const bigFirst = planRun({ artists: [asked, big, arena] }, data(), "2026-12-28", recap(asked, big, arena));
  check(bigFirst.promoted.map((p) => p.slug).join() === "arena,asked" && bigFirst.held.map((h) => h.slug).join() === "big", "a big tour goes live and leaves the day's slot for a request");
  const fullWeek = data();
  fullWeek.artists.push(...slowWeek);
  const exempt = planRun({ artists: [asked, arena] }, fullWeek, "2026-12-23", recap(asked, arena));
  check(exempt.promoted.map((p) => p.slug).join() === "arena" && /cap reached/.test(exempt.held[0]?.reasons[0]), "a big tour goes live in a week whose three slots are used; everyone else waits");
  check(fullWeek.artists.at(-1).auto_promoted_major === true && remainingQuota(fullWeek.artists.slice(1), "2026-12-24") === 1, "a big tour is marked and never counts toward the three");
  check(planRun({ artists: [arena] }, data(), "2026-12-28", recap(arena), { paused: true }).promoted.length === 0, "a pause stops big tours too");
  const brokenBig = planRun({ artists: [{ ...arena, screen: { eligible: false, reasons: ["D6: no listed price on our seller feeds"] } }] }, data(), "2026-12-28", recap(arena));
  check(!brokenBig.promoted.length && /D6/.test(brokenBig.held[0].reasons[0]), "a big tour that fails a check is still held");
  const crowd = Array.from({ length: MAJOR_PER_RUN + 1 }, (_, i) => ({ ...scored(`major-${i}`, { priced_listings: 5, median_price: 90, qualifying: 12, us_uk: 12 }), big_tour: true }));
  const crowded = planRun({ artists: crowd }, data(), "2026-12-28", recap(...crowd));
  check(crowded.promoted.length === MAJOR_PER_RUN && /next run/.test(crowded.held[0]?.reasons[0]), "one run takes at most MAJOR_PER_RUN");
  const withShell = (row, over = {}) => {
    const d = data();
    const shell = shellRecords(row, "Kept Title");
    d.artists.push({ ...shell.artist, ...over });
    d.catalog.artists.push(shell.catalogArtist);
    d.catalog.ticket_links.push(shell.tmLink);
    return d;
  };
  const kept = withShell(arena);
  const finished = planRun({ artists: [arena] }, kept, "2026-12-28", recap(arena));
  check(finished.promoted.length === 1 && kept.catalog.artists.filter((a) => a.slug === "arena").map((a) => a.seo_title).join() === "Kept Title", "a big tour finishes an existing shell and keeps its copy");
  check(!planRun({ artists: [arena] }, withShell(arena, { demoted: { reason: "x" } }), "2026-12-28", recap(arena)).promoted.length, "a demoted artist never comes back by itself");
  const viaSeatGeek = row("via-seatgeek", { seatgeek: { performer_id: 510 } });
  markBigTours([viaSeatGeek], null, { tours: [{ seatgeek_performer_id: 510, name: "Creed" }] });
  check(viaSeatGeek.big_tour === true, "a tour SeatGeek's schedule shows as major is marked by performer id");
  const newsy = scored("newsy", { priced_listings: 30, median_price: 150, qualifying: 10, us_uk: 0 });
  newsy.tour_news_sources = 2;
  check(commercialScore(newsy) === 1125 && commercialScore(asked) === Number.MAX_SAFE_INTEGER, "news adds 25% per feed (cap 75%) and never outranks an owner request");
  check(rankRows([big, newsy, euro]).map((r) => r.slug).join() === "big,newsy,euro", "news lifts a candidate over a same-score peer but not past a stronger one");
  const fakeFeed = async () => new Response(`<rss><channel><item><title>Euro announces world tour</title><link>https://x.example</link><pubDate>${new Date().toUTCString()}</pubDate></item></channel></rss>`);
  const rowsForNews = [scored("euro", { priced_listings: 1, median_price: 10, qualifying: 1, us_uk: 1 })];
  rowsForNews[0].name = "Euro";
  check((await attachTourNews(rowsForNews, fakeFeed)) >= 1 && rowsForNews[0].tour_news_sources >= 1, "feed headline marks the candidate");
  check((await attachTourNews(rowsForNews, async () => { throw new Error("down"); })) === 0, "a feed outage changes nothing");
  const ranked = planRun({ artists: [small, euro, big] }, data(), "2026-12-17", recap(small, euro, big));
  check(ranked.promoted.map((p) => p.slug).join() === "big,euro" && ranked.held[0]?.slug === "small" && /cap/.test(ranked.held[0].reasons[0]), "the cap goes to the two best-scoring artists");
  check(remainingQuota([], "2026-12-17") === 2 && remainingQuota([], "2027-03-01") === 1, "2 per day until 20 Dec, then 1, with no scheduled raise");
  check(shellRecords(row("x", { ticketmaster: { genre: "Undefined" } }), "t").catalogArtist.factual_summary.startsWith("X is listed by Ticketmaster."), "a catch-all genre is not stated");
  for (const f of failures) console.error(`  FAIL ${f}`);
  console.log(`[auto-promote] self-test: ${failures.length ? `${failures.length} failure(s)` : "all assertions passed"}`);
  return failures.length ? 1 : 0;
}

if (process.argv.includes("--self-test")) process.exit(await selfTest());
process.exit(await main(process.argv.slice(2)));
