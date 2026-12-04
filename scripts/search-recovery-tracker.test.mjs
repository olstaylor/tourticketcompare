#!/usr/bin/env node
// Synthetic fixtures only: no owner exports are checked in.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  buildReport, completeWeeks, fmtChange, parseCsv, parseRangeLabel, pctChange,
  propertyTotals, readGa4, readGscExport, renderMarkdown
} from "./search-recovery-tracker.mjs";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "recovery-tracker-"));
const write = (rel, text) => {
  const file = path.join(tmp, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
  return file;
};

// --- parsing
assert.deepEqual(parseCsv('a,"b,c",d\n"x ""y""",2,3\n'), [["a", "b,c", "d"], ['x "y"', "2", "3"]]);
assert.deepEqual(parseRangeLabel("29/11/2026 - 02/12/2026"), { start: "2026-11-29", end: "2026-12-02" });
assert.deepEqual(parseRangeLabel("11/29/2026 - 12/02/2026", "mdy"), { start: "2026-11-29", end: "2026-12-02" });
assert.deepEqual(parseRangeLabel("29 Nov 2026-2 Dec 2026"), { start: "2026-11-29", end: "2026-12-02" });
assert.equal(parseRangeLabel("02/12/2026 - 29/11/2026"), null, "end before start is rejected");
assert.equal(parseRangeLabel("Last 3 months"), null);

// --- weeks: Sunday to Saturday, complete only
assert.deepEqual(completeWeeks("2026-11-18", "2026-12-02"), [{ start: "2026-11-22", end: "2026-11-28" }]);
assert.deepEqual(completeWeeks("2026-11-22", "2026-11-27"), [], "a partial week is not a week");

// --- zero denominators and missing values
assert.equal(pctChange(0, 5), null);
assert.equal(fmtChange(0, 5), "+5 (N/A)");
assert.equal(fmtChange(124, 5), "-119 (-96.0%)");
assert.equal(fmtChange(null, 5), "unavailable");

// --- missing days are flagged, never zero
const daily = new Map([["2026-11-22", { clicks: 3, impressions: 100, position: 10 }]]);
const partial = propertyTotals(daily, "2026-11-22", "2026-11-24", "2026-12-04");
assert.equal(partial.complete, false);
assert.equal(partial.clicks, null, "partial periods report unavailable, not a smaller number");
assert.deepEqual(partial.missing, ["2026-11-23", "2026-11-24"]);
assert.equal(propertyTotals(daily, "2026-11-22", "2026-11-22", "2026-11-23").finality, "preliminary");
assert.equal(propertyTotals(daily, "2026-11-22", "2026-11-22", null).finality, "unknown");

// --- fixture exports
const chartRows = [];
for (let d = 15; d <= 30; d += 1) chartRows.push(`2026-11-${d},${d < 29 ? 20 : 1},${d < 29 ? 4000 : 200},0.5%,${d < 29 ? 11 : 25}`);
for (let d = 1; d <= 12; d += 1) chartRows.push(`2026-12-${String(d).padStart(2, "0")},2,300,0.67%,22`);
const cmpHeader = "Top pages,29/11/2026 - 02/12/2026 Clicks,22/11/2026 - 25/11/2026 Clicks,29/11/2026 - 02/12/2026 Impressions,22/11/2026 - 25/11/2026 Impressions,29/11/2026 - 02/12/2026 CTR,22/11/2026 - 25/11/2026 CTR,29/11/2026 - 02/12/2026 Position,22/11/2026 - 25/11/2026 Position";
write("gsc/cmp/Filters.csv", "Filter,Value\nSearch type,Web (text-based)\nDate,29 Nov 2026-2 Dec 2026\n");
write("gsc/cmp/Chart.csv", `Date,Clicks,Impressions,CTR,Position\n${chartRows.join("\n")}\n`);
write("gsc/cmp/export.json", JSON.stringify({ exportedAt: "2026-12-16" }));
write("gsc/cmp/Pages.csv", `${cmpHeader}\nhttps://tourticketcompare.com/tours/2027,1,36,39,1466,2.5%,2.4%,20,8\nhttps://tourticketcompare.com/,0,5,113,656,0%,0.7%,30,9\nhttps://tourticketcompare.com/artists/hardy/presale,0,10,0,172,0%,5%,0,6\n`);
write("gsc/cmp/Queries.csv", `${cmpHeader.replace("Top pages", "Top queries")}\n"2027 tours",1,20,30,900,3%,2%,15,7\n"olivia rodrigo tickets",0,4,5,300,0%,1%,40,12\n`);
write("gsc/cmp/Devices.csv", `${cmpHeader.replace("Top pages", "Device")}\nMobile,4,94,405,11555,1%,0.8%,24,12\nDesktop,1,30,354,5475,0.3%,0.5%,32,15\n`);
// A weekly single-range export for 6-12 Dec.
write("gsc/w1206/Filters.csv", "Filter,Value\nSearch type,Web (text-based)\nDate,6 Dec 2026-12 Dec 2026\n");
write("gsc/w1206/Pages.csv", "Top pages,Clicks,Impressions,CTR,Position\nhttps://tourticketcompare.com/tours/2027,4,120,3.3%,14\n");
write("gsc/w1206/export.json", JSON.stringify({ exportedAt: "2026-12-16" }));
// Mismatched exports that must be excluded.
write("gsc/images/Filters.csv", "Filter,Value\nSearch type,Image\nDate,6 Dec 2026-12 Dec 2026\n");
write("gsc/images/Pages.csv", "Top pages,Clicks,Impressions,CTR,Position\nhttps://tourticketcompare.com/tours/2027,99,9999,1%,1\n");
write("gsc/filtered/Filters.csv", "Filter,Value\nSearch type,Web (text-based)\nDate,6 Dec 2026-12 Dec 2026\nDevice,Mobile\n");
write("gsc/filtered/Pages.csv", "Top pages,Clicks,Impressions,CTR,Position\nhttps://tourticketcompare.com/tours/2027,77,7777,1%,1\n");
const ga4File = write("ga4.csv", [
  "# Start date: 20261129", "# End date: 20261202",
  "Session primary channel group (Default channel group),Session source/medium,Sessions,Engaged sessions",
  "Organic Search,google / organic,590,105", "",
  "# Start date: 20261122", "# End date: 20261125",
  "Session primary channel group (Default channel group),Session source/medium,Sessions,Engaged sessions",
  "Organic Search,google / organic,1238,191", ""
].join("\n"));
assert.deepEqual(readGa4(ga4File).get("2026-11-22..2026-11-25"), { sessions: 1238, engagedSessions: 191 });

const exportsRead = ["cmp", "w1206", "images", "filtered"].map((d) => readGscExport(path.join(tmp, "gsc", d)));
assert(exportsRead[2].problems.some((p) => /not Web/.test(p)), "non-Web search type is flagged");
assert(exportsRead[3].problems.some((p) => /extra filters/.test(p)), "extra filters are flagged");

const config = {
  ga4Timezone: "Europe/London (assumed for the fixture)",
  baselines: [
    { id: "matched-before", label: "Matched 4 days before", start: "2026-11-22", end: "2026-11-25" },
    { id: "matched-after", label: "Matched 4 days after", start: "2026-11-29", end: "2026-12-02" },
    { id: "full-week", label: "Full week 22-28 Nov", start: "2026-11-22", end: "2026-11-28" }
  ],
  cohorts: [
    { id: "tours", label: "/tours/2027", urls: ["/tours/2027"] },
    { id: "home", label: "Homepage", urls: ["https://tourticketcompare.com/"] },
    { id: "presale", label: "Hardy presale", urls: ["/artists/hardy/presale"], noindex: true }
  ],
  queryGroups: [{ id: "tours", label: "Tour year", pattern: "\\b20(26|27)\\b.*tour|tours? 20(26|27)" }],
  changes: [{ pr: 9999, summary: "Guide reading order (fixture)" }]
};
const sellerRows = [];
for (let d = 22; d <= 28; d += 1) sellerRows.push({ date: `2026-11-${d}`, source: "google", clicks: 2 });
const data = { exports: exportsRead, ga4: readGa4(ga4File), sellerClicks: sellerRows, orders: [{ weekStart: "2026-11-22", orders: 1, joinMethod: "" }] };
const report = buildReport(config, data);

assert(report.notes.some((n) => /Excluded images/.test(n)) && report.notes.some((n) => /Excluded filtered/.test(n)));
const byId = Object.fromEntries(report.baselines.map((b) => [b.id, b]));
assert.equal(byId["matched-before"].period.property.clicks, 80, "4 days x 20 clicks from daily rows");
assert.equal(byId["matched-before"].period.cohorts[0].clicks, 36, "page cohort from the matching comparison column");
assert.equal(byId["matched-after"].period.cohorts[0].clicks, 1);
assert.equal(byId["matched-before"].period.ga4.sessions, 1238);
assert.equal(byId["full-week"].period.cohorts[0].clicks, null, "no 22-28 page export: unavailable, not manufactured");
assert.equal(byId["full-week"].period.groups, null);
assert.equal(byId["full-week"].period.property.clicks, 140, "property week from daily rows is real data");
assert.equal(byId["full-week"].period.sellerClicks, 14);
assert.equal(byId["full-week"].period.orders, null, "orders without a join method stay unavailable");
assert.equal(byId["matched-before"].period.sellerClicks, 8);
assert.equal(byId["matched-after"].period.sellerClicks, null, "seller clicks with uncovered days are unavailable");
assert.equal(byId["matched-before"].period.groups[0].clicks, 20);
assert.equal(byId["matched-before"].period.omitted.clicks, 56, "clicks with no query row are reported");
assert.equal(byId["matched-before"].period.cohorts[2].noindex, true);
// Pre-change baseline: provisional while nothing is deployed.
assert.equal(byId["pre-change"].start, "2026-12-06");
assert.match(byId["pre-change"].note, /PROVISIONAL, deployment pending/);
assert.match(report.status, /No recovery change deployed yet/);
assert.equal(report.changes[0].status, "not deployed");
// Weeks: 15-21 Nov to 6-12 Dec; the mismatched exports never leak in.
assert.deepEqual(report.weeks.map((w) => w.start), ["2026-11-15", "2026-11-22", "2026-11-29", "2026-12-06"]);
const last = report.weeks.at(-1);
assert.equal(last.cohorts[0].clicks, 4, "Image and device-filtered exports are ignored");
assert.equal(last.property.finality, "final");

// After a deployment: too early with one week, and the baseline moves.
const deployed = buildReport({ ...config, changes: [{ pr: 9999, commit: "abc1234", deployedAt: "2026-12-06T10:00:00Z", summary: "fixture" }] }, data);
assert.equal(deployed.baselines.find((b) => b.id === "pre-change").start, "2026-11-29");
assert.match(deployed.status, /Too early: 1 complete final week/);
assert.match(deployed.status, /Reassess between 2027-01-03 and 2027-01-17/);

const md = renderMarkdown(report);
assert.match(md, /not deployed/);
assert.match(md, /Position is a supporting measure only/);
assert.match(md, /unavailable \(no valid join\)/);
assert(!/NaN|Infinity|undefined/.test(md), "no broken numbers in the report");
assert.match(md, /no later complete week to compare yet/, "a week is never compared with itself");
assert.match(renderMarkdown(deployed), /## Latest week \(2026-12-06 to 2026-12-12\) against Pre-change week \(2026-11-29 to 2026-12-05\)/);

fs.rmSync(tmp, { recursive: true, force: true });
console.log("search-recovery-tracker: parsing, weeks, missing data, zero baselines, mismatched filters and status rules passed");
