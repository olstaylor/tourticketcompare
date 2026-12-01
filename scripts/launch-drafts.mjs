#!/usr/bin/env node
// Launch draft filler (read-only). When a big tour's dates land, this reads the
// committed event data for one artist and prints the "dates announced" X drafts
// from the fan-account plan with every bracket filled from that data, plus the
// facts they rest on and the reasons NOT to post yet. It writes no file, posts
// nothing and calls no network. The owner approves the exact text of every post
// (fan-account rulebook); the drafts re-check the live page at post time.
//
//   node scripts/launch-drafts.mjs beyonce
//   node scripts/launch-drafts.mjs beyonce --json
//   node scripts/launch-drafts.mjs --self-test
//
// Facts used: upcoming dates (functions/_upcoming.js), venue-local dates, cities
// and the public on-sale time Ticketmaster lists. No price, presale code, saving,
// "selling fast" or availability wording is ever produced.

import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isUpcomingShow } from "../functions/_upcoming.js";
import { eventLocalDateIso } from "../functions/_event-local-date.js";
import { artistPageIndexable } from "../functions/_artist-indexability.js";
import { eventLifecycleHeld, eventPublishable, publicOnsalePending } from "../functions/_route-indexability.js";

const SITE = "https://tourticketcompare.com";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
// Fan accounts the rulebook allows, with their campaign ids (plans/social-test-2026-12).
export const ACCOUNTS = Object.freeze({
  official: { handle: "@tourticketcomp", campaign: "tourticketcomp" },
  yoncecapital: { handle: "@YonceCapital", campaign: "yoncecapital-announce" },
  renaissancewt: { handle: "@RenaissanceWT", campaign: "renaissancewt-announce" },
  cowboycarterwt: { handle: "@CowboyCarterWT", campaign: "cowboycarterwt-announce" }
});

const dayLabel = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
};
const link = (slug, campaign) => `${SITE}/artists/${slug}?utm_source=x&utm_medium=social&utm_campaign=${campaign}`;

/** Facts for one artist from raw event records. Pure. */
export function launchFacts({ artist, events, now = Date.now() }) {
  const slug = artist.slug;
  const upcoming = events
    .filter((e) => e?.artist_slug === slug && !eventLifecycleHeld(e) && isUpcomingShow(e, now))
    .map((e) => ({ e, date: eventLocalDateIso(e) }))
    .filter((x) => x.date)
    .sort((a, b) => a.date.localeCompare(b.date) || String(a.e.id).localeCompare(String(b.e.id)));
  const cities = [];
  for (const { e } of upcoming) if (e.city && !cities.includes(e.city)) cities.push(e.city);
  const pending = upcoming.filter(({ e }) => publicOnsalePending(e, now));
  const onsale = pending.map(({ e }) => Date.parse(e.public_onsale_at)).sort((a, b) => a - b)[0];
  const withLink = upcoming.filter(({ e }) => eventPublishable(e, now)).length; // same gate the page uses for buttons
  const blockers = [];
  if (!upcoming.length) blockers.push("No upcoming dates in the data. Nothing to announce; do not post.");
  if (upcoming.length && !artistPageIndexable(artist, events, slug, now)) blockers.push("Artist page is not indexable yet. Wait until it is.");
  if (upcoming.length && !withLink) blockers.push("No date has a publishable seller button yet (all before public on-sale, or no verified link). Wait.");
  return {
    slug,
    name: artist.name,
    dateCount: upcoming.length,
    cityCount: cities.length,
    cities,
    firstDate: upcoming[0]?.date || "",
    lastDate: upcoming[upcoming.length - 1]?.date || "",
    firstCity: upcoming[0]?.e.city || "",
    lastCity: upcoming[upcoming.length - 1]?.e.city || "",
    onsalePendingCount: pending.length,
    nextPublicOnsaleUtc: onsale ? new Date(onsale).toISOString().replace(".000Z", "Z") : "",
    blockers
  };
}

/** Filled drafts (angle A, dates announced). Empty when a blocker applies. Pure. */
export function announceDrafts(f) {
  if (f.blockers.length) return [];
  const cityList = f.cities.length > 4 ? `${f.cities.slice(0, 4).join(", ")} and more` : f.cities.join(", ");
  const n = `${f.dateCount} date${f.dateCount === 1 ? "" : "s"}`;
  const m = `${f.cityCount} cit${f.cityCount === 1 ? "y" : "ies"}`;
  const A = ACCOUNTS;
  const fan = f.slug === "beyonce"; // the three fan accounts are Beyoncé-only (fan-account rulebook)
  return [
    { account: A.official.handle, text: `#ad ${f.name} has announced ${n}: ${f.firstCity} to ${f.lastCity}, starting ${dayLabel(f.firstDate)}. Every date, with the ticket sellers we list and the on-sale time, is on one page: ${link(f.slug, A.official.campaign)}` },
    ...(!fan ? [] : [
    { account: A.yoncecapital.handle, text: `#ad ${f.name}'s dates are up on our page: ${f.firstCity} to ${f.lastCity}, starting ${dayLabel(f.firstDate)}, ${n} in ${m}. Every date and the ticket sellers we list: ${link(f.slug, A.yoncecapital.campaign)}` },
    { account: A.renaissancewt.handle, text: `#ad The ${f.name} dates are in: ${cityList}. We keep the full list and sellers in one place so you can compare the total before you buy: ${link(f.slug, A.renaissancewt.campaign)}` },
    { account: A.cowboycarterwt.handle, text: `#ad ${f.name} dates: ${f.firstCity} to ${f.lastCity}, from ${dayLabel(f.firstDate)}. Full list and sellers here, check the final total before you pay: ${link(f.slug, A.cowboycarterwt.campaign)}` }
    ])
  ];
}

export function render(f) {
  const drafts = announceDrafts(f);
  return [
    `# ${f.name}: launch drafts (generated, nothing posted)`,
    "",
    `- Upcoming dates: ${f.dateCount} in ${f.cityCount} ${f.cityCount === 1 ? "city" : "cities"}${f.dateCount ? `, ${dayLabel(f.firstDate)} (${f.firstCity}) to ${dayLabel(f.lastDate)} (${f.lastCity})` : ""}`,
    `- Dates still before their public on-sale: ${f.onsalePendingCount}${f.nextPublicOnsaleUtc ? ` (first at ${f.nextPublicOnsaleUtc}, as Ticketmaster lists it)` : ""}`,
    ...(f.blockers.length ? ["", "## Do not post yet", ...f.blockers.map((b) => `- ${b}`)] : []),
    ...(drafts.length
      ? [
          "",
          "## Before posting",
          `1. Open ${SITE}/artists/${f.slug} and confirm the dates, cities and on-sale time above are shown. Post @tourticketcomp first and pin it; fan accounts a couple of hours later.`,
          "2. Owner approves the exact text. One link post per account per day. #ad first. No prices, presale codes or \"cheapest\" wording.",
          "",
          ...drafts.flatMap((d) => [`### ${d.account}`, "```text", d.text, "```", ""])
        ]
      : [])
  ].join("\n");
}

function selfTest() {
  const now = Date.parse("2026-12-02T12:00:00Z");
  const ev = (i, city, extra = {}) => ({ id: `t${i}`, artist_slug: "bey", artist_name: "Bey", city, venue: "V", country: "United States Of America", datetime_iso: `2027-05-${10 + i}T01:00:00Z`, timezone: "America/Los_Angeles", ticketmaster_url: "https://www.ticketmaster.com/x/event/0E00AB12CD34EF50", ...extra });
  const artist = { slug: "bey", name: "Bey", indexing_status: "indexable_with_substantial_content" };
  const none = launchFacts({ artist, events: [], now });
  const events = [ev(1, "Los Angeles", { public_onsale_at: "2027-01-15T15:00:00Z" }), ev(2, "London"), ev(3, "Paris"), ev(4, "Berlin"), ev(5, "Rome"), { ...ev(6, "Cancelled"), ticketmaster_status_code: "cancelled" }];
  const f = launchFacts({ artist, events, now });
  const noLink = launchFacts({ artist, events: [ev(1, "Los Angeles", { ticketmaster_url: "" })], now });
  const bey = launchFacts({ artist: { ...artist, slug: "beyonce", name: "Beyoncé" }, events: events.map((e) => ({ ...e, artist_slug: "beyonce" })), now });
  const preOnsale = launchFacts({ artist, events: [ev(1, "Los Angeles", { public_onsale_at: "2027-01-15T15:00:00Z" })], now });
  const resched = launchFacts({ artist, events: [ev(1, "Los Angeles", { ticketmaster_status_code: "rescheduled" })], now });
  const drafts = announceDrafts(f);
  const beyDrafts = announceDrafts(bey);
  const all = [...drafts, ...beyDrafts].map((d) => d.text).join("\n");
  const checks = [
    [none.blockers.length === 1 && announceDrafts(none).length === 0, "no dates means a blocker and no drafts"],
    [f.dateCount === 5 && f.cityCount === 5 && !f.cities.includes("Cancelled"), "counts upcoming dates and cities, skips cancelled"],
    [f.firstCity === "Los Angeles" && f.lastCity === "Rome" && f.firstDate === "2027-05-10", "first and last come from sorted venue-local dates"],
    [f.onsalePendingCount === 1 && f.nextPublicOnsaleUtc === "2027-01-15T15:00:00Z", "reports the pending public on-sale"],
    [preOnsale.blockers.some((b) => /seller button/.test(b)), "dates all before public on-sale (Ticketmaster link only) block the drafts"],
    [resched.dateCount === 1 && !resched.blockers.length, "a rescheduled date still counts"],
    [noLink.blockers.some((b) => /seller button/.test(b)), "no seller link blocks the drafts"],
    [drafts.length === 1 && drafts[0].account === "@tourticketcomp", "a non-Beyoncé artist gets the official draft only"],
    [beyDrafts.length === 4 && beyDrafts.every((d) => d.text.startsWith("#ad ")), "Beyoncé gets four drafts, each opening with #ad"],
    [/Los Angeles, London, Paris, Berlin and more/.test(beyDrafts[2].text), "city list is capped at four then 'and more'"],
    [!/\$|£|€|cheapest|save|presale code|selling fast|\{|\}|\[|\]/i.test(all), "no price, saving, scarcity wording or unfilled brackets"],
    [[...drafts, ...beyDrafts].every((d) => d.text.includes("utm_source=x&utm_medium=social&utm_campaign=")), "every link carries the campaign id"]
  ];
  let failed = 0;
  for (const [ok, label] of checks) {
    console.log(`${ok ? "ok  " : "FAIL"} ${label}`);
    if (!ok) failed++;
  }
  if (failed) process.exit(1);
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes("--self-test")) return selfTest();
  const slug = args.find((a) => !a.startsWith("--"));
  if (!slug) throw new Error("usage: node scripts/launch-drafts.mjs <artist-slug> [--json]");
  const artists = JSON.parse(readFileSync(path.join(root, "public/data/artists.json"), "utf8"));
  const artist = artists.find((a) => a.slug === slug);
  if (!artist) throw new Error(`unknown artist slug: ${slug}`);
  let events;
  try {
    events = JSON.parse(readFileSync(path.join(root, `public/data/events/${slug}.json`), "utf8"));
  } catch {
    events = [];
  }
  const facts = launchFacts({ artist, events });
  console.log(args.includes("--json") ? JSON.stringify({ ...facts, drafts: announceDrafts(facts) }, null, 2) : render(facts));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
