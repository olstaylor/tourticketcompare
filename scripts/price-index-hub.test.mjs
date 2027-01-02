// The lasting US Tour Price Index page and its downloads: summary figures only, every number from a published edition.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { build, loadEditions } from "./build-price-index-hub.mjs";
import { renderByMonthCsv, renderByTourCsv, renderDirectionChart, renderMoversChart, renderHubPost } from "./lib/price-index-hub.mjs";

const editions = loadEditions();
assert(editions.length >= 1, "at least one published edition feeds the hub");
const latest = editions[0];
const f = latest.figures;

const hub = renderHubPost(editions);
assert(hub.includes(`**$${f.medianNowUsd}**`) && hub.includes(`${f.matchedDates.toLocaleString("en-US")} US dates`), "the hub leads with the latest edition's own headline figures");
for (const e of editions) assert(hub.includes(`(/blog/${e.slug})`), `the hub links ${e.slug}`);
assert(!/cheapest site|best site|save \$/i.test(hub.replace(/does not rank ticket sites or name a cheapest site/, "")), "no site ranking or saving claim");
assert(/not checkout totals/i.test(hub) && /not a forecast/i.test(hub) && /nearer/.test(hub), "limits are stated");
assert(renderHubPost(editions, { date: "2026-12-20", status: "published" }).includes("date: 2026-12-20"), "the page keeps its own publication date");

const byMonth = renderByMonthCsv(editions).trim().split("\n");
assert.equal(byMonth.length, editions.length + 1, "one row per edition");
const byTour = renderByTourCsv(editions).trim().split("\n");
assert.equal(byTour.length, editions.reduce((n, e) => n + e.figures.tours.length, 0) + 1, "one row per tour per edition");
assert(byTour[0].split(",").length === 10 && !/listing|venue|city|event_id|url_out|seller|provider|site/i.test(byTour[0].replace("edition_url", "")), "tour rows hold aggregates only: no venue, city, listing or per-site columns");
for (const line of byTour.slice(1)) assert(Number(line.split(",").at(-8)) >= 6 || /"/.test(line), "every tour row rests on 6 or more dates");

for (const svg of [renderDirectionChart(latest), renderMoversChart(latest)]) {
  assert(svg.startsWith("<svg") && svg.includes("<title") && svg.includes("<desc"), "charts carry a title and description");
  assert(svg.includes("Source: Tour Ticket Compare") && svg.includes(f.newestReading.split("-")[0]) && svg.includes("Not checkout totals"), "charts carry their source, dates and basis");
}

for (const [name, text] of Object.entries(build())) {
  const disk = readFileSync(new URL(`../${name}`, import.meta.url), "utf8");
  assert.equal(disk, text, `${name} is up to date`);
}
console.log("price-index-hub: all checks passed");
