#!/usr/bin/env node
// Synthetic fixtures only: no owner exports are checked in.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  GSC_ROW_CAP, addDays, buildReport, completeWeeks, fmtChange, gscDate, mergeDaily, parseCsv, parseRangeLabel,
  pctChange, propertyTotals, readGa4, readGscExport, renderMarkdown
} from "./search-recovery-tracker.mjs";

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "recovery-tracker-"));
const write = (rel, text) => {
  const file = path.join(tmp, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
  return file;
};
const WEB = "Filter,Value\nSearch type,Web (text-based)\n";
const fmtRange = (start, end) => {
  const f = (d) => { const [y, m, day] = d.split("-"); return `${Number(day)} ${["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][Number(m) - 1]} ${y}`; };
  return `${f(start)}-${f(end)}`;
};
// One export folder: daily chart rows [day, clicks, impressions], optional page rows.
function gscExport(name, { exportedAt, chart = [], range = null, pages = null, filters = WEB }) {
  write(`gsc/${name}/Filters.csv`, `${filters}${range ? `Date,${fmtRange(range[0], range[1])}\n` : ""}`);
  if (chart.length) write(`gsc/${name}/Chart.csv`, `Date,Clicks,Impressions,CTR,Position\n${chart.map(([d, c, i]) => `${d},${c},${i},1%,12`).join("\n")}\n`);
  if (pages) write(`gsc/${name}/Pages.csv`, `Top pages,Clicks,Impressions,CTR,Position\n${pages.map(([u, c, i]) => `https://tourticketcompare.com${u},${c},${i},1%,10`).join("\n")}\n`);
  if (exportedAt) write(`gsc/${name}/export.json`, JSON.stringify({ exportedAt }));
  return readGscExport(path.join(tmp, "gsc", name));
}
const days = (start, end, clicks, impressions) => {
  const out = [];
  for (let d = start; d <= end; d = addDays(d, 1)) out.push([d, clicks, impressions]);
  return out;
};

// --- parsing
assert.deepEqual(parseCsv('a,"b,c",d\n"x ""y""",2,3\n'), [["a", "b,c", "d"], ['x "y"', "2", "3"]]);
assert.deepEqual(parseRangeLabel("29/11/2026 - 02/12/2026"), { start: "2026-11-29", end: "2026-12-02" });
assert.deepEqual(parseRangeLabel("11/29/2026 - 12/02/2026", "mdy"), { start: "2026-11-29", end: "2026-12-02" });
assert.deepEqual(parseRangeLabel("29 Nov 2026-2 Dec 2026"), { start: "2026-11-29", end: "2026-12-02" });
assert.equal(parseRangeLabel("02/12/2026 - 29/11/2026"), null, "end before start is rejected");
assert.equal(parseRangeLabel("Last 3 months"), null);

// --- weeks and the Search Console (Pacific) date of a deployment
assert.deepEqual(completeWeeks("2026-11-18", "2026-12-02"), [{ start: "2026-11-22", end: "2026-11-28" }]);
assert.deepEqual(completeWeeks("2026-11-22", "2026-11-27"), [], "a partial week is not a week");
assert.equal(gscDate("2026-12-06T05:00:00Z"), "2026-12-05", "05:00 UTC Sunday is still Saturday in Pacific Time");
assert.equal(gscDate("2026-12-06T10:00:00Z"), "2026-12-06");
assert.equal(gscDate("not a time"), null);

// --- zero denominators and missing values
assert.equal(pctChange(0, 5), null);
assert.equal(fmtChange(0, 5), "+5 (N/A)");
assert.equal(fmtChange(124, 5), "-119 (-96.0%)");
assert.equal(fmtChange(null, 5), "unavailable");
{
  const daily = new Map([
    ["2026-11-22", { clicks: 3, impressions: 100, position: 10, exportedAt: "2026-12-04" }],
    ["2026-11-23", { clicks: null, impressions: 90, position: 10, exportedAt: "2026-12-04" }]
  ]);
  const t = propertyTotals(daily, "2026-11-22", "2026-11-24");
  assert.equal(t.complete, false);
  assert.equal(t.clicks, null, "partial periods are unavailable, not a smaller number");
  assert.deepEqual(t.missing, ["2026-11-23", "2026-11-24"], "a blank metric counts as missing, not zero");
  assert.equal(t.finality, "incomplete");
}

// --- exports that cannot be verified are excluded
const noFilters = gscExport("nofilters", { exportedAt: "2026-12-04", chart: days("2026-11-22", "2026-11-28", 99, 999), filters: "" });
fs.rmSync(path.join(tmp, "gsc/nofilters/Filters.csv"));
const noFiltersRead = readGscExport(path.join(tmp, "gsc/nofilters"));
assert(noFiltersRead.fatal.some((p) => /cannot be verified/.test(p)), "no Filters.csv: excluded");
void noFilters;
const noType = gscExport("notype", { exportedAt: "2026-12-04", chart: days("2026-11-22", "2026-11-28", 99, 999), filters: "Filter,Value\n" });
assert(noType.fatal.some((p) => /not stated/.test(p)), "unstated search type: excluded");
const image = gscExport("image", { exportedAt: "2026-12-04", chart: days("2026-11-22", "2026-11-28", 99, 999), filters: "Filter,Value\nSearch type,Image\n" });
assert(image.fatal.some((p) => /not Web/.test(p)));
const device = gscExport("device", { exportedAt: "2026-12-04", chart: days("2026-11-22", "2026-11-28", 99, 999), filters: `${WEB}Device,Mobile\n` });
assert(device.fatal.some((p) => /extra filters/.test(p)));

// --- freshness follows each observation's own export
{
  const older = gscExport("older", { exportedAt: "2026-11-29", chart: days("2026-11-15", "2026-11-28", 20, 4000) });
  const newerUnrelated = gscExport("newer", { exportedAt: "2026-12-20", chart: days("2026-12-01", "2026-12-12", 2, 300) });
  const merged = mergeDaily([older, newerUnrelated]);
  assert.equal(propertyTotals(merged, "2026-11-15", "2026-11-21").finality, "final");
  assert.equal(propertyTotals(merged, "2026-11-22", "2026-11-28").finality, "preliminary", "a newer, unrelated export does not finalise older days");
  const refreshed = gscExport("refresh", { exportedAt: "2026-12-04", chart: days("2026-11-22", "2026-11-28", 21, 4100) });
  const remerged = mergeDaily([refreshed, older]);
  assert.equal(propertyTotals(remerged, "2026-11-22", "2026-11-28").finality, "final", "the later export of the same days wins, whatever the folder order");
  assert.equal(propertyTotals(remerged, "2026-11-22", "2026-11-28").clicks, 147);
}

// --- main fixture: three exports and page tables per week
const chart = gscExport("chart", {
  exportedAt: "2027-01-10",
  chart: [
    ...days("2026-11-15", "2026-11-28", 20, 4000),
    ...days("2026-11-29", "2026-12-05", 1, 200),
    ...days("2026-12-06", "2026-12-12", 30, 5000),
    ...days("2026-12-13", "2026-12-19", 30, 5000),
    ...days("2026-12-20", "2026-12-26", 30, 5000),
    ...days("2026-12-27", "2027-01-02", 30, 5000)
  ]
});
const weekPages = (start, end, rows) => gscExport(`pages-${start}`, { exportedAt: "2027-01-10", range: [start, end], pages: rows });
const PRE = [["/tours/2027", 1, 39], ["/", 0, 100], ["/guides/a", 0, 10]];
const UP = [["/tours/2027", 4, 120], ["/", 2, 300], ["/guides/a", 1, 40]];
const exportsMain = [
  chart,
  weekPages("2026-11-22", "2026-11-28", PRE),
  weekPages("2026-11-29", "2026-12-05", PRE),
  weekPages("2026-12-06", "2026-12-12", UP),
  weekPages("2026-12-13", "2026-12-19", UP),
  weekPages("2026-12-20", "2026-12-26", UP),
  weekPages("2026-12-27", "2027-01-02", UP),
  noFiltersRead, noType, image, device
];
const config = {
  baselines: [{ id: "full-week", label: "Full week 22-28 Nov", start: "2026-11-22", end: "2026-11-28" }],
  cohorts: [
    { id: "tours", label: "/tours/2027", urls: ["/tours/2027", "https://tourticketcompare.com/tours/2027/"] },
    { id: "tours-again", label: "Tours page again", urls: ["/tours/2027"] },
    { id: "home", label: "Homepage", urls: ["https://tourticketcompare.com/"] },
    { id: "guides", label: "Guides", urls: ["/guides/a"] }
  ],
  changes: [{ pr: 9999, summary: "fixture" }]
};
const sellerClicks = [
  ...days("2026-11-22", "2026-11-28", 0, 0).map(([d]) => ({ date: d, attribution: "google / organic", clicks: 2 })),
  ...days("2026-11-22", "2026-11-28", 0, 0).map(([d]) => ({ date: d, attribution: "google", clicks: 50 }))
];
const orders = [
  { start: "2026-11-22", end: "2026-11-25", orders: 9, joinMethod: "sub_id" },
  { start: "2026-11-22", end: "2026-11-28", orders: 1, joinMethod: "" },
  { start: "2026-11-29", end: "2026-12-05", orders: 2, joinMethod: "sub_id" }
];
const data = { exports: exportsMain, ga4: new Map(), sellerClicks, orders };

{
  const report = buildReport(config, data);
  for (const name of ["nofilters", "notype", "image", "device"]) assert(report.notes.some((n) => n.startsWith(`Excluded ${name}`)), `${name} is excluded`);
  const full = report.baselines.find((b) => b.id === "full-week").period;
  assert.equal(full.property.clicks, 140, "excluded exports never leak into totals");
  assert.equal(full.sellerClicks, 14, "only explicit google / organic attribution counts");
  assert.equal(full.orders, null, "an order row without a join method is unavailable");
  assert.equal(report.weeks.find((w) => w.start === "2026-11-22").orders, null, "an order row for a different range never applies");
  assert.deepEqual(report.weeks.find((w) => w.start === "2026-11-29").orders, { orders: 2, joinMethod: "sub_id" }, "exact range and join: used");
  assert.equal(report.weeks.find((w) => w.start === "2026-11-29").sellerClicks, null, "uncovered seller-click days: unavailable");
  assert.match(report.status, /No recovery change deployed yet/);
  assert.match(report.baselines.find((b) => b.id === "pre-change").note, /PROVISIONAL, deployment pending/);
  // Week on week and fixed-baseline comparisons.
  const w1206 = report.weeks.find((w) => w.start === "2026-12-06");
  assert.equal(w1206.weekOnWeek.clicks, "+203 (+2900.0%)");
  assert.equal(w1206.vsBaselines.find((b) => b.id === "full-week").clicks, "+70 (+50.0%)");
  assert.equal(report.weeks[0].weekOnWeek.clicks, "unavailable", "the first week has no previous week");
  // Distinct URLs inside a cohort.
  const tours = w1206.cohorts.find((c) => c.id === "tours");
  assert.equal(tours.urlCount, 1, "URLs are normalised and de-duplicated");
  assert.equal(tours.clicks, 4);
  const md = renderMarkdown(report);
  assert.match(md, /Clicks vs previous week/);
  assert.match(md, /Clicks vs Full week 22-28 Nov/);
  assert.match(md, /reason is unresolved/);
  assert(!/NaN|Infinity|undefined/.test(md), "no broken numbers in the report");
}

// --- deployment, Pacific Time, consecutive weeks and distinct URLs
{
  // 05:00 UTC Sunday 6 Dec is Saturday 5 Dec in Pacific Time: the week of 6 Dec
  // is the first whole week after it, and the week holding the deploy day
  // (29 Nov-5 Dec) is excluded, so the pre-change week is 22-28 Nov.
  const early = buildReport({ ...config, changes: [{ pr: 1, deployedAt: "2026-12-06T05:00:00Z", summary: "x" }] }, data);
  assert.equal(early.changes[0].deployDate, "2026-12-05");
  assert.equal(early.baselines.find((b) => b.id === "pre-change").start, "2026-11-22");
  assert.equal(early.checkpoint[0].start, "2026-12-06");
  assert.match(early.status, /Initial review checkpoint reached: 4 consecutive/);
  assert.match(early.status, /not a publishing-release gate/);

  // 10:00 UTC is 6 Dec in Pacific Time: the week of 6 Dec contains the deploy,
  // so the first whole week after it starts on 13 Dec.
  const late = buildReport({ ...config, changes: [{ pr: 1, deployedAt: "2026-12-06T10:00:00Z", summary: "x" }] }, data);
  assert.equal(late.checkpoint[0].start, "2026-12-13", "a week containing the deployment never counts");
  assert.equal(late.baselines.find((b) => b.id === "pre-change").start, "2026-11-29");

  // Gains on one URL listed in two cohorts are one URL, not two.
  const oneUrl = buildReport({
    ...config,
    cohorts: [{ id: "a", label: "A", urls: ["/tours/2027"] }, { id: "b", label: "B", urls: ["/tours/2027/"] }],
    changes: [{ pr: 1, deployedAt: "2026-12-06T05:00:00Z", summary: "x" }]
  }, data);
  assert.match(oneUrl.checkpoint[0].detail, /1 distinct tracked URL/);
  assert.match(oneUrl.status, /No sustained improvement/);

  // A missing day in the middle week breaks the streak: no two consecutive weeks.
  const gapChart = gscExport("gap", { exportedAt: "2027-01-10", chart: [
    ...days("2026-11-15", "2026-11-28", 20, 4000), ...days("2026-11-29", "2026-12-05", 1, 200),
    ...days("2026-12-06", "2026-12-12", 30, 5000),
    ...days("2026-12-13", "2026-12-15", 30, 5000), ...days("2026-12-17", "2026-12-19", 30, 5000),
    ...days("2026-12-20", "2026-12-26", 30, 5000)
  ] });
  const gapData = { ...data, exports: [gapChart, ...exportsMain.slice(1, 6)] };
  const gap = buildReport({ ...config, changes: [{ pr: 1, deployedAt: "2026-12-06T05:00:00Z", summary: "x" }] }, gapData);
  assert.deepEqual(gap.checkpoint.map((c) => c.qualifies), [true, false, true]);
  assert.match(gap.status, /No sustained improvement/, "a gap breaks the streak");

  // A preliminary week breaks it too.
  const prelim = gscExport("prelim", { exportedAt: "2026-12-21", chart: [
    ...days("2026-11-15", "2026-11-28", 20, 4000), ...days("2026-11-29", "2026-12-05", 1, 200),
    ...days("2026-12-06", "2026-12-19", 30, 5000)
  ] });
  const prelimReport = buildReport({ ...config, changes: [{ pr: 1, deployedAt: "2026-12-06T05:00:00Z", summary: "x" }] }, { ...data, exports: [prelim, ...exportsMain.slice(1, 5)] });
  assert.equal(prelimReport.weeks.find((w) => w.start === "2026-12-13").property.finality, "preliminary");
  assert.match(prelimReport.status, /Too early: 1 complete week\(s\) with final property and page data/);
}

// --- page-level evidence must be final on both sides, whatever the property totals say
{
  const deployed = { ...config, changes: [{ pr: 1, deployedAt: "2026-12-06T05:00:00Z", summary: "x" }] };
  const swap = (start, replacement) => exportsMain.map((e, i) => (i > 0 && i < 7 && e.dir.endsWith(`pages-${start}`) ? replacement : e));

  // Final property totals, preliminary page export for the week of 13 Dec.
  const prelimPages = gscExport("pages-prelim-1213", { exportedAt: "2026-12-21", range: ["2026-12-13", "2026-12-19"], pages: UP });
  const r1 = buildReport(deployed, { ...data, exports: swap("2026-12-13", prelimPages) });
  const w1213 = r1.checkpoint.find((c) => c.start === "2026-12-13");
  assert.equal(r1.weeks.find((w) => w.start === "2026-12-13").property.finality, "final", "property totals are final");
  assert.equal(w1213.qualifies, false, "a preliminary page export stops the week qualifying");
  assert.equal(w1213.detail, "page export preliminary");
  assert.deepEqual(r1.checkpoint.map((c) => c.qualifies), [true, false, true, true]);
  assert.match(r1.status, /Initial review checkpoint reached: 2 consecutive/, "the streak restarts after the preliminary week");

  // Final property totals, undated page export (no export.json) for the week of 6 Dec and 13 Dec.
  const undated6 = gscExport("pages-undated-1206", { range: ["2026-12-06", "2026-12-12"], pages: UP });
  const undated13 = gscExport("pages-undated-1213", { range: ["2026-12-13", "2026-12-19"], pages: UP });
  const r2exports = swap("2026-12-06", undated6).map((e) => (e.dir.endsWith("pages-2026-12-13") ? undated13 : e));
  const r2 = buildReport(deployed, { ...data, exports: r2exports });
  assert.deepEqual(r2.checkpoint.slice(0, 2).map((c) => c.detail), ["page export unknown", "page export unknown"]);
  assert.deepEqual(r2.checkpoint.map((c) => c.qualifies), [false, false, true, true]);

  // Final property totals everywhere, preliminary baseline page export: nothing qualifies.
  const prelimBase = gscExport("pages-prelim-1122", { exportedAt: "2026-11-30", range: ["2026-11-22", "2026-11-28"], pages: PRE });
  const r3 = buildReport(deployed, { ...data, exports: swap("2026-11-22", prelimBase) });
  assert.equal(r3.baselines.find((b) => b.id === "pre-change").period.property.finality, "final");
  assert(r3.checkpoint.every((c) => !c.qualifies && c.detail === "pre-change page export preliminary"), "a preliminary baseline page export blocks every week");
  assert.match(r3.status, /No sustained improvement/);

  // Undated baseline page export: nothing qualifies either.
  const undatedBase = gscExport("pages-undated-1122", { range: ["2026-11-22", "2026-11-28"], pages: PRE });
  const r4 = buildReport(deployed, { ...data, exports: swap("2026-11-22", undatedBase) });
  assert(r4.checkpoint.every((c) => !c.qualifies && c.detail === "pre-change page export unknown"));

  // No baseline page export at all.
  const r5 = buildReport(deployed, { ...data, exports: exportsMain.filter((e) => !e.dir.endsWith("pages-2026-11-22")) });
  assert(r5.checkpoint.every((c) => !c.qualifies && c.detail === "no pre-change page export"));
  assert.match(r5.baselines.find((b) => b.id === "pre-change").note, /No page export for exactly 2026-11-22 to 2026-11-28/);
  assert.match(r3.baselines.find((b) => b.id === "pre-change").note, /page export is preliminary/);
}

// --- #fragment rows are jump links in the same result: listed, never added
{
  const frag = gscExport("frag", { exportedAt: "2027-01-10", range: ["2026-12-27", "2027-01-02"], pages: [["/guides/a", 1, 100], ["/guides/a#reading-section-2", 0, 90], ["/guides/a#guideBuy2", 0, 70]] });
  const r = buildReport({ ...config, cohorts: [{ id: "g", label: "G", urls: ["/guides/a"] }] }, { ...data, exports: [chart, frag] });
  const c = r.weeks.at(-1).cohorts[0];
  assert.equal(c.impressions, 100, "fragment rows are not double counted");
  assert.equal(c.perUrl[0].jumpLinks.length, 2);
  assert.match(renderMarkdown(r), /Jump-link rows \(same result, not added to totals\): \/guides\/a: #reading-section-2 90, #guideBuy2 70/);
}

// --- capped and incomplete page exports stay unavailable or explicitly partial
{
  const many = [["/tours/2027", 4, 120]];
  for (let i = 0; i < GSC_ROW_CAP - 1; i += 1) many.push([`/x/${i}`, 0, 1]);
  const capped = gscExport("capped", { exportedAt: "2027-01-10", range: ["2026-12-27", "2027-01-02"], pages: many });
  const r = buildReport({ ...config, cohorts: [{ id: "mix", label: "Mix", urls: ["/tours/2027", "/not-listed"] }] }, { ...data, exports: [chart, capped] });
  const c = r.weeks.find((w) => w.start === "2026-12-27").cohorts[0];
  assert.equal(c.state, "partial");
  assert.equal(c.impressions, null, "a capped cohort total is never presented as complete");
  assert.equal(c.partialImpressions, 120);
  assert.equal(c.perUrl.find((u) => u.url === "/not-listed").available, false);
  assert.match(renderMarkdown(r), /partial: at least 120/);

  write("gsc/blank/Filters.csv", `${WEB}Date,${fmtRange("2026-12-06", "2026-12-12")}\n`);
  write("gsc/blank/Pages.csv", "Top pages,Clicks,Impressions,CTR,Position\nhttps://tourticketcompare.com/tours/2027,,120,,\n");
  write("gsc/blank/export.json", JSON.stringify({ exportedAt: "2027-01-10" }));
  const blank = readGscExport(path.join(tmp, "gsc/blank"));
  const rb = buildReport({ ...config, cohorts: [{ id: "t", label: "T", urls: ["/tours/2027"] }] }, { ...data, exports: [chart, blank] });
  const cb = rb.weeks.find((w) => w.start === "2026-12-06").cohorts[0];
  assert.equal(cb.clicks, null, "a blank metric is unavailable, not zero");
  assert.equal(cb.perUrl[0].reason, "metric missing in export");
}

// --- GA4 blocks
{
  const ga4File = write("ga4.csv", [
    "# Start date: 20261129", "# End date: 20261202",
    "Session primary channel group (Default channel group),Session source/medium,Sessions,Engaged sessions",
    "Organic Search,google / organic,590,105", "",
    "# Start date: 20261122", "# End date: 20261125",
    "Session primary channel group (Default channel group),Session source/medium,Sessions,Engaged sessions",
    "Organic Search,bing / organic,4,4", ""
  ].join("\n"));
  const ga = readGa4(ga4File);
  assert.deepEqual(ga.get("2026-11-29..2026-12-02"), { sessions: 590, engagedSessions: 105 });
  assert.deepEqual(ga.get("2026-11-22..2026-11-25"), { sessions: null, engagedSessions: null }, "no google / organic row: unavailable");
}

fs.rmSync(tmp, { recursive: true, force: true });
console.log("search-recovery-tracker: verified exports, per-source freshness, Pacific deploy dates, consecutive weeks, distinct URLs, capped/missing data, joins and comparisons passed");
