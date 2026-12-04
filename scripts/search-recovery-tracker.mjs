#!/usr/bin/env node
// Search recovery tracker (read-only). Turns the owner's manual Search Console
// and GA4 exports into one weekly report, so the Google recovery is judged on
// complete, like-for-like weeks rather than impressions from a single day.
//
// It reads local files only: no API calls, no D1, no network, no writes outside
// --out. Inputs and outputs are private and stay OUTSIDE the repository (the
// owner's project folder, e.g. seo/recovery-tracker/). Nothing here is scheduled.
//
//   node scripts/search-recovery-tracker.mjs --config <private>/config.json --out <private>/reports
//   node scripts/search-recovery-tracker.mjs --self-test
//
// config.json (all paths relative to the config file):
//   gscDirs:   folders, each one extracted Search Console Performance export
//              (Chart.csv, Pages.csv, Queries.csv, Devices.csv, Countries.csv,
//              Filters.csv, optional export.json {"exportedAt": "YYYY-MM-DD"}).
//              Single-range and two-range comparison exports both work.
//   ga4Files:  GA4 Traffic acquisition CSV exports (one or more date blocks).
//   sellerClicksFile (optional): CSV date,acquisition_source,verified_seller_clicks.
//   ordersFile (optional): CSV week_start,orders,join_method. Rows without a
//              join_method are ignored; orders are otherwise "unavailable".
//   baselines: [{id, label, start, end, note?}]  exact ranges to compare against.
//   cohorts:   [{id, label, urls: [...], noindex?: true}]  frozen URL lists.
//   queryGroups: [{id, label, pattern}]  case-insensitive regular expressions.
//   changes:   [{pr, commit?, deployedAt?, summary}]  external change log; an
//              entry without deployedAt is reported as "not deployed".
//   ga4Timezone: the GA4 property's reporting time zone, as set in GA4 admin.
//
// Rules the report follows (owner brief, 4 Dec 2026): weeks are complete
// Sunday-Saturday weeks; missing or partial data is flagged and never counted
// as zero; percentage change is N/A when the baseline is zero; position is a
// supporting measure only; "early improvement" needs 2+ complete weeks after an
// actual deployment across several pages, and is an operational checkpoint,
// not proof of cause.

import fs from "node:fs";
import path from "node:path";

const DAY = 86400000;
const FINAL_LAG_DAYS = 3; // Search Console figures for the latest ~2-3 days are preliminary.
const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };

// ---------------------------------------------------------------- utilities

export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  const src = String(text || "").replace(/^﻿/, "");
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') { field += '"'; i += 1; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(field); field = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i += 1;
      row.push(field); rows.push(row); row = []; field = "";
    } else field += ch;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((cell) => cell.trim() !== ""));
}

const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
const ms = (day) => Date.parse(`${day}T00:00:00Z`);
export const addDays = (day, n) => iso(ms(day) + n * DAY);
const daysBetween = (a, b) => Math.round((ms(b) - ms(a)) / DAY);
const rangeKey = (start, end) => `${start}..${end}`;
const num = (value) => {
  const n = Number(String(value ?? "").replace(/[%,\s]/g, ""));
  return Number.isFinite(n) ? n : null;
};

export function pctChange(before, after) {
  if (before === null || after === null || before === undefined || after === undefined) return null;
  if (before === 0) return null; // N/A, never infinity
  return ((after - before) / before) * 100;
}

export function fmtChange(before, after, digits = 0) {
  if (before === null || after === null || before === undefined || after === undefined) return "unavailable";
  const diff = after - before;
  const pct = pctChange(before, after);
  const abs = `${diff >= 0 ? "+" : ""}${diff.toFixed(digits)}`;
  return `${abs} (${pct === null ? "N/A" : `${pct >= 0 ? "+" : ""}${pct.toFixed(1)}%`})`;
}

// "29/11/2026 - 02/12/2026" (day first, the owner's UK locale) or the
// Filters.csv form "29 Nov 2026-2 Dec 2026". Returns {start, end} or null.
export function parseRangeLabel(label, dateOrder = "dmy") {
  const text = String(label || "").trim();
  let m = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})\s*-\s*(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) {
    const pick = (a, b, y) => {
      const [d, mo] = dateOrder === "mdy" ? [b, a] : [a, b];
      return `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    };
    const out = { start: pick(m[1], m[2], m[3]), end: pick(m[4], m[5], m[6]) };
    return Number.isFinite(ms(out.start)) && Number.isFinite(ms(out.end)) && out.start <= out.end ? out : null;
  }
  m = text.match(/^(\d{1,2}) ([A-Za-z]{3})[a-z]* (\d{4})\s*-\s*(\d{1,2}) ([A-Za-z]{3})[a-z]* (\d{4})$/);
  if (m) {
    const mk = (d, mon, y) => {
      const mo = MONTHS[mon.toLowerCase()];
      return mo ? `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}` : null;
    };
    const out = { start: mk(m[1], m[2], m[3]), end: mk(m[4], m[5], m[6]) };
    return out.start && out.end && out.start <= out.end ? out : null;
  }
  return null;
}

// Complete Sunday-Saturday weeks that lie fully inside [first, last].
export function completeWeeks(first, last) {
  const weeks = [];
  if (!first || !last) return weeks;
  let start = first;
  while (new Date(ms(start)).getUTCDay() !== 0) start = addDays(start, 1);
  for (; addDays(start, 6) <= last; start = addDays(start, 7)) weeks.push({ start, end: addDays(start, 6) });
  return weeks;
}

// ---------------------------------------------------------------- readers

function readCsvFile(file) {
  return fs.existsSync(file) ? parseCsv(fs.readFileSync(file, "utf8")) : null;
}

// One extracted Search Console export folder.
export function readGscExport(dir, { dateOrder = "dmy" } = {}) {
  const problems = [];
  const filters = new Map((readCsvFile(path.join(dir, "Filters.csv")) || []).slice(1).map((r) => [r[0].trim(), (r[1] || "").trim()]));
  const searchType = filters.get("Search type") || null;
  const filterRange = parseRangeLabel(filters.get("Date"), dateOrder);
  const extraFilters = [...filters.keys()].filter((key) => key !== "Search type" && key !== "Date");
  if (!searchType) problems.push("search type not stated in Filters.csv");
  else if (!/^web\b/i.test(searchType)) problems.push(`search type is "${searchType}", not Web`);
  if (extraFilters.length) problems.push(`extra filters applied: ${extraFilters.join(", ")}`);
  let exportedAt = null;
  const metaFile = path.join(dir, "export.json");
  if (fs.existsSync(metaFile)) {
    try { exportedAt = JSON.parse(fs.readFileSync(metaFile, "utf8")).exportedAt || null; } catch { problems.push("export.json unreadable"); }
  }

  // Dimension tables: header "<range> Clicks" (comparison) or "Clicks" (single range).
  const tables = {};
  for (const [name, file] of [["pages", "Pages.csv"], ["queries", "Queries.csv"], ["devices", "Devices.csv"], ["countries", "Countries.csv"]]) {
    const rows = readCsvFile(path.join(dir, file));
    if (!rows || !rows.length) continue;
    const header = rows[0];
    const cols = [];
    header.forEach((cell, i) => {
      if (i === 0) return;
      const m = cell.trim().match(/^(?:(.+?)\s+)?(Clicks|Impressions|CTR|Position)$/);
      if (!m) return;
      const range = m[1] ? parseRangeLabel(m[1], dateOrder) : filterRange;
      if (m[1] && !range) problems.push(`${file}: unreadable date range "${m[1]}"`);
      cols.push({ i, metric: m[2].toLowerCase(), key: range ? rangeKey(range.start, range.end) : null });
    });
    const byRange = {};
    for (const row of rows.slice(1)) {
      const dim = String(row[0] || "").trim();
      if (!dim) continue;
      for (const col of cols) {
        if (!col.key) continue;
        const value = num(row[col.i]);
        if (value === null) continue;
        byRange[col.key] ||= new Map();
        const rec = byRange[col.key].get(dim) || {};
        rec[col.metric] = value;
        byRange[col.key].set(dim, rec);
      }
    }
    tables[name] = byRange;
  }
  if (!filterRange && Object.values(tables).some((t) => Object.keys(t).length === 0)) problems.push("page, query, device and country tables ignored: Filters.csv states no exact date range (daily chart still used)");

  // Daily property totals.
  const daily = new Map();
  const chart = readCsvFile(path.join(dir, "Chart.csv"));
  if (chart) {
    for (const row of chart.slice(1)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(row[0] || "").trim())) continue;
      daily.set(row[0].trim(), { clicks: num(row[1]), impressions: num(row[2]), position: num(row[4]) });
    }
  }
  return { dir, searchType, filterRange, extraFilters, exportedAt, problems, tables, daily };
}

// GA4 Traffic acquisition CSV: blocks introduced by "# Start date: YYYYMMDD".
export function readGa4(file) {
  const text = fs.readFileSync(file, "utf8");
  const blocks = [];
  let current = null;
  for (const line of text.split(/\r?\n/)) {
    const start = line.match(/^#\s*Start date:\s*(\d{8})/);
    const end = line.match(/^#\s*End date:\s*(\d{8})/);
    const d = (s) => `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
    if (start) { current = { start: d(start[1]), end: null, lines: [] }; blocks.push(current); continue; }
    if (end && current) { current.end = d(end[1]); continue; }
    if (current && line.trim() && !line.startsWith("#")) current.lines.push(line);
  }
  const out = new Map();
  for (const block of blocks) {
    if (!block.end) continue;
    const rows = parseCsv(block.lines.join("\n"));
    const header = rows[0] || [];
    const col = (name) => header.findIndex((h) => h.trim().toLowerCase() === name);
    const src = col("session source/medium");
    const sessions = col("sessions");
    const engaged = col("engaged sessions");
    const row = rows.slice(1).find((r) => String(r[src] || "").trim() === "google / organic");
    out.set(rangeKey(block.start, block.end), {
      sessions: row ? num(row[sessions]) : null,
      engagedSessions: row ? num(row[engaged]) : null
    });
  }
  return out;
}

// ---------------------------------------------------------------- aggregation

export function normaliseUrl(url) {
  const text = String(url || "").trim();
  try {
    const u = new URL(text, "https://tourticketcompare.com");
    const p = u.pathname.replace(/\/+$/, "") || "/";
    return p;
  } catch {
    return text;
  }
}

function sumRows(map, filter = () => true) {
  let clicks = 0, impressions = 0, posWeight = 0, rows = 0;
  for (const [dim, rec] of map || []) {
    if (!filter(dim)) continue;
    rows += 1;
    clicks += rec.clicks || 0;
    impressions += rec.impressions || 0;
    if (rec.position && rec.impressions) posWeight += rec.position * rec.impressions;
  }
  return { rows, clicks, impressions, position: impressions ? posWeight / impressions : null };
}

// Property totals for [start, end] from daily rows; missing days are named, not zeroed.
export function propertyTotals(daily, start, end, exportedAt = null) {
  const missing = [];
  let clicks = 0, impressions = 0, posWeight = 0;
  for (let day = start; day <= end; day = addDays(day, 1)) {
    const rec = daily.get(day);
    if (!rec || rec.clicks === null || rec.impressions === null) { missing.push(day); continue; }
    clicks += rec.clicks;
    impressions += rec.impressions;
    if (rec.position && rec.impressions) posWeight += rec.position * rec.impressions;
  }
  const complete = missing.length === 0;
  const finality = !exportedAt ? "unknown" : daysBetween(end, exportedAt) >= FINAL_LAG_DAYS ? "final" : "preliminary";
  return {
    start, end, complete, missing, finality,
    clicks: complete ? clicks : null,
    impressions: complete ? impressions : null,
    ctr: complete && impressions ? (clicks / impressions) * 100 : complete ? null : null,
    position: complete && impressions ? posWeight / impressions : null
  };
}

export function buildReport(config, data) {
  const { exports: gscExports, ga4, sellerClicks, orders } = data;
  const notes = [];
  const usable = gscExports.filter((e) => {
    const fatal = e.problems.filter((p) => /not Web|extra filters/.test(p));
    if (fatal.length) notes.push(`Excluded ${path.basename(e.dir)}: ${fatal.join("; ")}.`);
    else if (e.problems.length) notes.push(`${path.basename(e.dir)}: ${e.problems.join("; ")}.`);
    return !fatal.length;
  });

  // Merge daily rows; a later export (by folder order) overrides an earlier one.
  const daily = new Map();
  let exportedAt = null;
  for (const e of usable) {
    for (const [day, rec] of e.daily) daily.set(day, rec);
    if (e.exportedAt && (!exportedAt || e.exportedAt > exportedAt)) exportedAt = e.exportedAt;
  }
  const days = [...daily.keys()].sort();
  const firstDay = days[0] || null;
  const lastDay = days.at(-1) || null;
  if (!exportedAt) notes.push("No export.json with exportedAt: finality of recent weeks is unknown.");

  // Dimension tables for an exact range, from any usable export.
  const tableFor = (name, start, end) => {
    const key = rangeKey(start, end);
    for (const e of usable) if (e.tables[name]?.[key]) return e.tables[name][key];
    return null;
  };

  // Change log and the pre-change baseline.
  const changes = (config.changes || []).map((c) => ({ ...c, status: c.deployedAt ? "deployed" : "not deployed" }));
  const deployed = changes.filter((c) => c.deployedAt).sort((a, b) => a.deployedAt.localeCompare(b.deployedAt));
  const firstDeploy = deployed[0]?.deployedAt?.slice(0, 10) || null;
  const weeks = completeWeeks(firstDay, lastDay);
  const preWeeks = weeks.filter((w) => !firstDeploy || w.end < firstDeploy);
  const preChange = preWeeks.at(-1) || null;

  const baselines = [...(config.baselines || []).map((b) => ({ ...b, kind: "fixed" }))];
  if (preChange) {
    baselines.push({
      id: "pre-change",
      label: "Pre-change week",
      start: preChange.start,
      end: preChange.end,
      kind: "pre-change",
      note: firstDeploy
        ? `Latest complete Sun-Sat week before the first recovery deployment (${firstDeploy}).`
        : "PROVISIONAL, deployment pending: latest complete Sun-Sat week in the data. Recomputed once a change is deployed."
    });
  }

  const describePeriod = (start, end) => {
    const property = propertyTotals(daily, start, end, exportedAt);
    const pages = tableFor("pages", start, end);
    const queries = tableFor("queries", start, end);
    const devices = tableFor("devices", start, end);
    const countries = tableFor("countries", start, end);
    const cohorts = (config.cohorts || []).map((cohort) => {
      const wanted = new Set(cohort.urls.map(normaliseUrl));
      const perUrl = cohort.urls.map((url) => {
        const key = normaliseUrl(url);
        if (!pages) return { url: key, available: false };
        const rec = [...pages].find(([dim]) => normaliseUrl(dim) === key)?.[1];
        // A URL absent from a page export had no impressions in that range (GSC
        // omits zero rows), except when the export hit its row cap.
        const capped = pages.size >= 1000;
        return rec
          ? { url: key, available: true, clicks: rec.clicks || 0, impressions: rec.impressions || 0, position: rec.position ?? null }
          : { url: key, available: !capped, clicks: capped ? null : 0, impressions: capped ? null : 0, position: null };
      });
      const total = pages ? sumRows(pages, (dim) => wanted.has(normaliseUrl(dim))) : null;
      return {
        id: cohort.id, label: cohort.label, noindex: Boolean(cohort.noindex), perUrl,
        clicks: total ? total.clicks : null,
        impressions: total ? total.impressions : null,
        position: total ? total.position : null,
        urlsWithImpressions: pages ? perUrl.filter((u) => (u.impressions || 0) > 0).length : null,
        urlCount: cohort.urls.length
      };
    });
    const groups = queries ? (config.queryGroups || []).map((g) => {
      const re = new RegExp(g.pattern, "i");
      const t = sumRows(queries, (q) => re.test(q));
      return { id: g.id, label: g.label, clicks: t.clicks, impressions: t.impressions, queries: t.rows };
    }) : null;
    const allQueries = queries ? sumRows(queries) : null;
    const omitted = allQueries && property.complete
      ? { clicks: property.clicks - allQueries.clicks, impressions: property.impressions - allQueries.impressions }
      : null;
    const ga = ga4.get(rangeKey(start, end)) || null;
    let seller = null;
    if (sellerClicks) {
      const rows = sellerClicks.filter((r) => r.date >= start && r.date <= end && /google/i.test(r.source));
      const covered = new Set(sellerClicks.map((r) => r.date));
      let allDays = true;
      for (let d = start; d <= end; d = addDays(d, 1)) if (!covered.has(d)) allDays = false;
      seller = allDays ? rows.reduce((s, r) => s + r.clicks, 0) : null;
    }
    const order = orders?.find((o) => o.weekStart === start && o.joinMethod) || null;
    return {
      start, end, property, cohorts, groups, omitted,
      devices: devices ? [...devices].map(([k, v]) => ({ key: k, ...v })) : null,
      countries: countries ? [...countries].sort((a, b) => (b[1].impressions || 0) - (a[1].impressions || 0)).slice(0, 8).map(([k, v]) => ({ key: k, ...v })) : null,
      ga4: ga,
      sellerClicks: seller,
      orders: order ? { orders: order.orders, joinMethod: order.joinMethod } : null
    };
  };

  const baselinePeriods = baselines.map((b) => ({ ...b, period: describePeriod(b.start, b.end) }));
  const weekPeriods = weeks.map((w) => describePeriod(w.start, w.end));

  // Interpretation: only after an actual deployment, only complete final weeks.
  const pre = baselinePeriods.find((b) => b.id === "pre-change");
  let status;
  if (!firstDeploy) status = "No recovery change deployed yet. Weekly figures are monitoring only.";
  else {
    const after = weekPeriods.filter((w) => w.start >= firstDeploy && w.property.complete && w.property.finality === "final");
    const improved = after.map((w) => {
      const p = w.property, b = pre?.period.property;
      const propertyUp = b && b.complete && p.clicks > b.clicks && p.impressions > b.impressions;
      const pagesUp = (w.cohorts || []).filter((c) => !c.noindex).flatMap((c) => c.perUrl)
        .filter((u) => {
          const base = pre?.period.cohorts.flatMap((c) => c.perUrl).find((x) => x.url === u.url);
          return u.available && base?.available && u.impressions > base.impressions;
        }).length;
      return propertyUp && pagesUp >= 2;
    });
    let streak = 0;
    for (const ok of improved) streak = ok ? streak + 1 : 0;
    const reassessFrom = addDays(firstDeploy, 28), reassessTo = addDays(firstDeploy, 42);
    status = after.length < 2
      ? `Too early: ${after.length} complete final week(s) since the first deployment on ${firstDeploy}. Reassess between ${reassessFrom} and ${reassessTo}.`
      : streak >= 2
      ? `Early improvement (operational checkpoint, not proof of cause): ${streak} consecutive complete weeks above the pre-change week on property clicks and impressions, with gains on 2+ tracked pages. Reassess between ${reassessFrom} and ${reassessTo}.`
      : `No sustained improvement yet across ${after.length} complete weeks since ${firstDeploy}. Reassess between ${reassessFrom} and ${reassessTo}.`;
  }

  return {
    generatedFrom: { firstDay, lastDay, exportedAt, gscExports: usable.map((e) => path.basename(e.dir)) },
    gscTimezone: "Search Console reporting days (Pacific Time)",
    ga4Timezone: config.ga4Timezone || "unknown: confirm in GA4 admin",
    notes, changes, baselines: baselinePeriods, weeks: weekPeriods, status
  };
}

// ---------------------------------------------------------------- output

const fmt = (v, d = 0) => (v === null || v === undefined ? "unavailable" : Number(v).toFixed(d));

export function renderMarkdown(report) {
  const out = [];
  const L = (s = "") => out.push(s);
  L("# Search recovery tracker");
  L();
  L(`Data: ${report.generatedFrom.firstDay || "none"} to ${report.generatedFrom.lastDay || "none"}; exported ${report.generatedFrom.exportedAt || "date unknown"}. ${report.gscTimezone}. GA4 time zone: ${report.ga4Timezone}.`);
  L();
  L(`**Status:** ${report.status}`);
  if (report.notes.length) { L(); for (const n of report.notes) L(`- ${n}`); }
  L();
  L("## Change log");
  L();
  L("| PR | Commit | Deployed | Change |");
  L("|---|---|---|---|");
  for (const c of report.changes) L(`| #${c.pr} | ${c.commit || "-"} | ${c.deployedAt || "not deployed"} | ${c.summary || ""} |`);
  if (!report.changes.length) L("| - | - | - | none recorded |");

  const periodLine = (label, p) => `| ${label} | ${p.start} to ${p.end} | ${fmt(p.property.clicks)} | ${fmt(p.property.impressions)} | ${p.property.ctr === null ? "unavailable" : `${p.property.ctr.toFixed(2)}%`} | ${fmt(p.property.position, 1)} | ${p.property.complete ? p.property.finality : `missing ${p.property.missing.length} day(s)`} |`;
  L();
  L("## Baselines (property, Web search)");
  L();
  L("| Baseline | Dates | Clicks | Impressions | CTR | Position* | Data |");
  L("|---|---|---:|---:|---:|---:|---|");
  for (const b of report.baselines) L(periodLine(b.label, b.period));
  for (const b of report.baselines) if (b.note) L(`\n${b.label}: ${b.note}`);
  L();
  L("## Weekly (complete Sunday-Saturday weeks)");
  L();
  L("| Week | Dates | Clicks | Impressions | CTR | Position* | Data |");
  L("|---|---|---:|---:|---:|---:|---|");
  for (const w of report.weeks) L(periodLine("Week", w));
  L();
  L("*Position is a supporting measure only.");

  const ref = report.baselines.find((b) => b.id === "pre-change") || report.baselines[0];
  const latest = report.weeks.at(-1);
  if (ref && latest && latest.start === ref.start && latest.end === ref.end) {
    L();
    L("The latest complete week is the pre-change week itself: there is no later complete week to compare yet.");
  } else if (ref && latest) {
    L();
    L(`## Latest week (${latest.start} to ${latest.end}) against ${ref.label} (${ref.start} to ${ref.end})`);
    L();
    L(`Property clicks ${fmtChange(ref.period.property.clicks, latest.property.clicks)}; impressions ${fmtChange(ref.period.property.impressions, latest.property.impressions)}.`);
  }

  const cohortSection = (title, period) => {
    L();
    L(`## ${title}: URL cohorts (${period.start} to ${period.end})`);
    L();
    L("| Cohort | URLs with impressions | Clicks | Impressions |");
    L("|---|---:|---:|---:|");
    for (const c of period.cohorts) L(`| ${c.label}${c.noindex ? " (noindex, tracked separately)" : ""} | ${c.urlsWithImpressions === null ? "unavailable" : `${c.urlsWithImpressions} of ${c.urlCount}`} | ${fmt(c.clicks)} | ${fmt(c.impressions)} |`);
    L();
    L("| URL | Clicks | Impressions |");
    L("|---|---:|---:|");
    for (const c of period.cohorts) for (const u of c.perUrl) L(`| ${u.url} | ${u.available ? fmt(u.clicks) : "unavailable"} | ${u.available ? fmt(u.impressions) : "unavailable"} |`);
  };
  const splits = (title, period) => {
    L();
    L(`## ${title}: queries, devices, countries, GA4`);
    L();
    if (period.groups) {
      L("| Query group | Queries | Clicks | Impressions |");
      L("|---|---:|---:|---:|");
      for (const g of period.groups) L(`| ${g.label} | ${g.queries} | ${g.clicks} | ${g.impressions} |`);
      L(`\nNot attributable to any query row (Google omits rare queries): ${period.omitted ? `${period.omitted.clicks} clicks, ${period.omitted.impressions} impressions` : "unavailable"}.`);
    } else L("Query export for this exact range: unavailable.");
    L();
    L(`Devices: ${period.devices ? period.devices.map((d) => `${d.key} ${fmt(d.clicks)} clicks / ${fmt(d.impressions)} impr.`).join("; ") : "unavailable"}.`);
    L(`Top countries by impressions: ${period.countries ? period.countries.map((d) => `${d.key} ${fmt(d.clicks)}/${fmt(d.impressions)}`).join("; ") : "unavailable"}.`);
    L(`GA4 google / organic: sessions ${fmt(period.ga4?.sessions)}, engaged sessions ${fmt(period.ga4?.engagedSessions)}. Verified seller clicks from Google visits: ${fmt(period.sellerClicks)}. Orders: ${period.orders ? `${period.orders.orders} (joined by ${period.orders.joinMethod})` : "unavailable (no valid join)"}.`);
  };
  for (const b of report.baselines) {
    if (b.period.cohorts.some((c) => c.clicks !== null)) cohortSection(b.label, b.period);
    splits(b.label, b.period);
  }
  if (latest && !(ref && latest.start === ref.start && latest.end === ref.end)) { cohortSection("Latest week", latest); splits("Latest week", latest); }
  L();
  L("GA4 sessions are not Search Console clicks: GA4 google / organic has run at about ten times Search Console web clicks with very short engagement, so it is shown for direction only.");
  return `${out.join("\n")}\n`;
}

// ---------------------------------------------------------------- CLI

function loadInputs(configPath) {
  const base = path.dirname(path.resolve(configPath));
  const config = JSON.parse(fs.readFileSync(configPath, "utf8"));
  const rel = (p) => path.resolve(base, p);
  const exports = (config.gscDirs || []).map((d) => readGscExport(rel(d), { dateOrder: config.dateOrder || "dmy" }));
  const ga4 = new Map();
  for (const f of config.ga4Files || []) for (const [k, v] of readGa4(rel(f))) ga4.set(k, v);
  const sellerClicks = config.sellerClicksFile && fs.existsSync(rel(config.sellerClicksFile))
    ? parseCsv(fs.readFileSync(rel(config.sellerClicksFile), "utf8")).slice(1).map((r) => ({ date: r[0], source: r[1] || "", clicks: num(r[2]) || 0 }))
    : null;
  const orders = config.ordersFile && fs.existsSync(rel(config.ordersFile))
    ? parseCsv(fs.readFileSync(rel(config.ordersFile), "utf8")).slice(1).map((r) => ({ weekStart: r[0], orders: num(r[1]), joinMethod: (r[2] || "").trim() }))
    : null;
  return { config, data: { exports, ga4, sellerClicks, orders } };
}

function main(argv) {
  if (argv.includes("--self-test")) {
    return import("./search-recovery-tracker.test.mjs");
  }
  const arg = (name) => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : null; };
  const configPath = arg("--config");
  const outDir = arg("--out");
  if (!configPath || !outDir) {
    console.error("Usage: node scripts/search-recovery-tracker.mjs --config <private>/config.json --out <private>/reports");
    process.exit(2);
  }
  const repoRoot = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
  if (path.resolve(outDir).startsWith(repoRoot + path.sep)) {
    console.error("Refusing to write reports inside the repository: private outputs stay in the project folder.");
    process.exit(2);
  }
  const { config, data } = loadInputs(configPath);
  const report = buildReport(config, data);
  fs.mkdirSync(outDir, { recursive: true });
  const stamp = report.generatedFrom.lastDay || "no-data";
  fs.writeFileSync(path.join(outDir, `recovery-report-${stamp}.md`), renderMarkdown(report));
  fs.writeFileSync(path.join(outDir, `recovery-report-${stamp}.json`), `${JSON.stringify(report, null, 2)}\n`);
  console.log(`Wrote ${path.join(outDir, `recovery-report-${stamp}.md`)}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  main(process.argv.slice(2));
}
