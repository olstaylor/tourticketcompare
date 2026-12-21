#!/usr/bin/env node
// Writes downloadable CSVs of figures already published in live data posts, straight from each post's
// reports/data-stories/<slug>/figures.json. No new numbers are computed. `--check` fails if a file differs.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (slug) => JSON.parse(readFileSync(path.join(ROOT, "reports/data-stories", slug, "figures.json"), "utf8"));
const csv = (rows) => rows.map((r) => r.map((c) => (/[",\n]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : c)).join(",")).join("\n") + "\n";

const IDX = "have-2027-concert-ticket-prices-gone-down-since-first-listed";
const MON = "which-tours-got-cheaper-on-resale-december-2026";
const JAN = "which-tours-got-cheaper-on-resale-january-2027";

export function build() {
  const a = read(IDX);
  const b = read(MON);
  const j = read(JAN);
  const out = {};
  out["2027-price-index-by-site.csv"] = csv([
    ["site", "comparisons", "lower", "higher", "within_2_percent", "as_of", "basis"],
    ...a.sites.map((s) => [s.site, s.comparisons, s.lower, s.higher, s.same, a.asOf, "lowest listed resale price, first 7 recorded days vs 18-24 Nov 2026, each site vs itself, USD as listed"]),
  ]);
  out["2027-price-index-by-tour.csv"] = csv([
    ["artist", "shows", "typical_change_percent", "earliest_first_recorded", "as_of"],
    ...a.tours.map((t) => [t.artist, t.shows, t.medianPct, t.earliestFirstRecorded, a.asOf]),
  ]);
  out["monthly-movers-by-site.csv"] = csv([
    ["site", "dates", "lower", "higher", "within_2_percent", "typical_change_percent", "as_of", "basis"],
    ...b.sites.map((s) => [s.site, s.dates, s.lower, s.higher, s.within2, s.medianChangePct, b.asOf, "US dates, lowest listed resale price, 18-20 Oct vs 17-19 Nov 2026, each site vs itself, USD"]),
  ]);
  out["monthly-movers-by-tour.csv"] = csv([
    ["artist", "dates", "comparisons", "lower", "higher", "typical_change_percent", "as_of"],
    ...b.named.map((t) => [t.artist, t.dates, t.comparisons, t.lower, t.higher, t.medianChangePct, b.asOf]),
  ]);
  out["monthly-movers-jan-2027-by-site.csv"] = csv([
    ["site", "dates", "lower", "higher", "within_2_percent", "typical_change_percent", "as_of", "basis"],
    ...j.sites.map((s) => [s.site, s.dates, s.lower, s.higher, s.within2, s.medianChangePct, j.asOf, "US dates, lowest listed resale price, 18-20 Nov vs 18-20 Dec 2026, each site vs itself, USD"]),
  ]);
  out["monthly-movers-jan-2027-by-tour.csv"] = csv([
    ["artist", "dates", "comparisons", "lower", "higher", "typical_change_percent", "as_of"],
    ...j.named.map((t) => [t.artist, t.dates, t.comparisons, t.lower, t.higher, t.medianChangePct, j.asOf]),
  ]);
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes("--check");
  let bad = 0;
  for (const [name, text] of Object.entries(build())) {
    const file = path.join(ROOT, "public/downloads", name);
    if (check) {
      if (!existsSync(file) || readFileSync(file, "utf8") !== text) { console.error(`[figures-csv] ${name} is out of date; run npm run figures:build`); bad += 1; }
    } else writeFileSync(file, text);
  }
  if (bad) process.exit(1);
  console.log(check ? "[figures-csv] OK" : "[figures-csv] written");
}
