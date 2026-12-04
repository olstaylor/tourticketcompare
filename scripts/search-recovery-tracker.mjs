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
//              Filters.csv, export.json {"exportedAt": "YYYY-MM-DD"}).
//              Single-range and two-range comparison exports both work. An
//              export whose Filters.csv does not state a Web search type, or
//              that carries any filter beyond search type and date, is excluded.
//   ga4Files:  GA4 Traffic acquisition CSV exports (one or more date blocks).
//   sellerClicksFile (optional): CSV date,attribution,verified_seller_clicks.
//              Only rows whose attribution equals sellerClickAttribution
//              (default "google / organic") count; a period needs every day
//              present in the file, or it is unavailable.
//   ordersFile (optional): CSV start,end,orders,join_method. Used only for a
//              row whose start AND end equal the period's, with a join method.
//   baselines: [{id, label, start, end, note?}]  exact ranges to compare against.
//   cohorts:   [{id, label, urls: [...], noindex?: true}]  frozen URL lists.
//   queryGroups: [{id, label, pattern}]  case-insensitive regular expressions.
//   changes:   [{pr, commit?, deployedAt?, summary}]  external change log;
//              deployedAt is an ISO time (UTC if no offset). Without it the
//              entry is "not deployed".
//   ga4Timezone: the GA4 property's reporting time zone, as set in GA4 admin.
//
// Rules (owner brief and review, 4 Dec 2026):
//   - weeks are complete Sunday-Saturday weeks in Search Console's reporting
//     time zone (Pacific Time); a deployment counts from the first whole week
//     that starts after its Pacific-Time deploy date;
//   - missing or partial data is "unavailable", never zero; a figure is final
//     only when the export it came from was taken FINAL_LAG_DAYS or more after
//     the period, judged per observation, not by the newest export overall;
//   - % change is N/A when the baseline is zero; position is supporting only;
//   - the improvement checkpoint needs 2+ genuinely consecutive complete, final
//     weeks after an actual deployment, each above the pre-change week, with
//     gains on 2+ distinct tracked URLs. It is an initial review checkpoint,
//     not proof of cause and not a publishing-release gate.

import fs from "node:fs";
import path from "node:path";

const DAY = 86400000;
export const FINAL_LAG_DAYS = 3; // Search Console figures for the latest ~2-3 days are preliminary.
export const GSC_TIMEZONE = "America/Los_Angeles";
export const GSC_ROW_CAP = 1000; // Search Console UI exports stop at 1,000 rows per table.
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
const isDay = (value) => /^\d{4}-\d{2}-\d{2}$/.test(String(value || ""));
const num = (value) => {
  const text = String(value ?? "").replace(/[%,\s]/g, "");
  if (text === "") return null;
  const n = Number(text);
  return Number.isFinite(n) ? n : null;
};

// The Search Console reporting date of an instant (Pacific Time).
export function gscDate(instant) {
  const text = String(instant || "").trim();
  if (!text) return null;
  const t = Date.parse(/[zZ]|[+-]\d{2}:?\d{2}$/.test(text) || isDay(text) ? text : `${text}Z`);
  if (!Number.isFinite(t)) return null;
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: GSC_TIMEZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(t));
  return parts; // en-CA formats as YYYY-MM-DD
}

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

export const finalityFor = (end, exportedAt) =>
  !isDay(exportedAt) ? "unknown" : daysBetween(end, exportedAt) >= FINAL_LAG_DAYS ? "final" : "preliminary";

// ---------------------------------------------------------------- readers

function readCsvFile(file) {
  return fs.existsSync(file) ? parseCsv(fs.readFileSync(file, "utf8")) : null;
}

// One extracted Search Console export folder.
export function readGscExport(dir, { dateOrder = "dmy" } = {}) {
  const problems = [];
  const fatal = [];
  const filterRows = readCsvFile(path.join(dir, "Filters.csv"));
  const filters = new Map((filterRows || []).slice(1).map((r) => [r[0].trim(), (r[1] || "").trim()]));
  const searchType = filters.get("Search type") || null;
  const filterRange = parseRangeLabel(filters.get("Date"), dateOrder);
  const extraFilters = [...filters.keys()].filter((key) => key !== "Search type" && key !== "Date");
  if (!filterRows) fatal.push("no Filters.csv, so search type and filters cannot be verified");
  else if (!searchType) fatal.push("search type not stated in Filters.csv, so it cannot be verified as Web");
  else if (!/^web\b/i.test(searchType)) fatal.push(`search type is "${searchType}", not Web`);
  if (extraFilters.length) fatal.push(`extra filters applied: ${extraFilters.join(", ")}`);
  let exportedAt = null;
  const metaFile = path.join(dir, "export.json");
  if (fs.existsSync(metaFile)) {
    try {
      const value = JSON.parse(fs.readFileSync(metaFile, "utf8")).exportedAt;
      if (isDay(value)) exportedAt = value;
      else problems.push("export.json has no YYYY-MM-DD exportedAt; its figures cannot be marked final");
    } catch {
      problems.push("export.json unreadable; its figures cannot be marked final");
    }
  } else problems.push("no export.json; its figures cannot be marked final");

  // Dimension tables: header "<range> Clicks" (comparison) or "Clicks" (single range).
  const tables = {};
  let undatedTables = false;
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
      if (!range) undatedTables = true;
      cols.push({ i, metric: m[2].toLowerCase(), key: range ? rangeKey(range.start, range.end) : null });
    });
    const byRange = {};
    const dataRows = rows.slice(1).filter((row) => String(row[0] || "").trim());
    for (const col of cols) {
      if (!col.key) continue;
      byRange[col.key] ||= { rows: new Map(), capped: dataRows.length >= GSC_ROW_CAP, incomplete: 0 };
    }
    for (const row of dataRows) {
      const dim = String(row[0]).trim();
      for (const col of cols) {
        if (!col.key) continue;
        const table = byRange[col.key];
        const rec = table.rows.get(dim) || {};
        rec[col.metric] = num(row[col.i]); // null stays null: missing, not zero
        table.rows.set(dim, rec);
      }
    }
    for (const table of Object.values(byRange)) {
      table.incomplete = [...table.rows.values()].filter((rec) => rec.clicks === null || rec.clicks === undefined || rec.impressions === null || rec.impressions === undefined).length;
    }
    tables[name] = byRange;
  }
  if (undatedTables) problems.push("page, query, device and country tables ignored: Filters.csv states no exact date range (daily chart still used)");

  // Daily property totals, each carrying its own source and export date.
  const daily = new Map();
  const chart = readCsvFile(path.join(dir, "Chart.csv"));
  if (chart) {
    for (const row of chart.slice(1)) {
      const day = String(row[0] || "").trim();
      if (!isDay(day)) continue;
      daily.set(day, { clicks: num(row[1]), impressions: num(row[2]), position: num(row[4]), exportedAt, source: path.basename(dir) });
    }
  }
  return { dir, searchType, filterRange, extraFilters, exportedAt, problems, fatal, tables, daily };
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
    const row = src >= 0 ? rows.slice(1).find((r) => String(r[src] || "").trim() === "google / organic") : null;
    out.set(rangeKey(block.start, block.end), {
      sessions: row && sessions >= 0 ? num(row[sessions]) : null,
      engagedSessions: row && engaged >= 0 ? num(row[engaged]) : null
    });
  }
  return out;
}

// ---------------------------------------------------------------- aggregation

export function normaliseUrl(url) {
  const text = String(url || "").trim();
  try {
    const u = new URL(text, "https://tourticketcompare.com");
    return u.pathname.replace(/\/+$/, "") || "/";
  } catch {
    return text;
  }
}

// Sum a dimension table; any row with a missing metric makes the sum unavailable.
function sumRows(table, filter = () => true) {
  let clicks = 0, impressions = 0, posWeight = 0, rows = 0, missing = 0;
  for (const [dim, rec] of table?.rows || []) {
    if (!filter(dim)) continue;
    rows += 1;
    if (rec.clicks === null || rec.clicks === undefined || rec.impressions === null || rec.impressions === undefined) { missing += 1; continue; }
    clicks += rec.clicks;
    impressions += rec.impressions;
    if (rec.position && rec.impressions) posWeight += rec.position * rec.impressions;
  }
  if (missing) return { rows, missing, clicks: null, impressions: null, position: null };
  return { rows, missing, clicks, impressions, position: impressions ? posWeight / impressions : null };
}

// Merge daily rows across exports: for each day keep the observation from the
// export taken latest (a dated export beats an undated one).
export function mergeDaily(exports) {
  const daily = new Map();
  for (const e of exports) {
    for (const [day, rec] of e.daily) {
      const have = daily.get(day);
      if (!have || (rec.exportedAt && (!have.exportedAt || rec.exportedAt > have.exportedAt))) daily.set(day, rec);
    }
  }
  return daily;
}

// Property totals for [start, end]; missing days and metrics are named, not zeroed.
// Finality is judged per day against that day's own source export.
export function propertyTotals(daily, start, end) {
  const missing = [];
  let clicks = 0, impressions = 0, posWeight = 0;
  let finality = "final";
  const rank = { final: 2, preliminary: 1, unknown: 0 };
  for (let day = start; day <= end; day = addDays(day, 1)) {
    const rec = daily.get(day);
    if (!rec || rec.clicks === null || rec.impressions === null) { missing.push(day); continue; }
    clicks += rec.clicks;
    impressions += rec.impressions;
    if (rec.position && rec.impressions) posWeight += rec.position * rec.impressions;
    const f = finalityFor(day, rec.exportedAt);
    if (rank[f] < rank[finality]) finality = f;
  }
  const complete = missing.length === 0;
  return {
    start, end, complete, missing, finality: complete ? finality : "incomplete",
    clicks: complete ? clicks : null,
    impressions: complete ? impressions : null,
    ctr: complete && impressions ? (clicks / impressions) * 100 : null,
    position: complete && impressions ? posWeight / impressions : null
  };
}

export function buildReport(config, data) {
  const { exports: gscExports, ga4, sellerClicks, orders } = data;
  const notes = [];
  const usable = gscExports.filter((e) => {
    if (e.fatal.length) notes.push(`Excluded ${path.basename(e.dir)}: ${e.fatal.join("; ")}.`);
    else if (e.problems.length) notes.push(`${path.basename(e.dir)}: ${e.problems.join("; ")}.`);
    return !e.fatal.length;
  });

  const daily = mergeDaily(usable);
  const days = [...daily.keys()].sort();
  const firstDay = days[0] || null;
  const lastDay = days.at(-1) || null;
  const exportDates = [...new Set(usable.map((e) => e.exportedAt).filter(Boolean))].sort();

  // Dimension table for an exact range: the matching export taken latest.
  const tableFor = (name, start, end) => {
    const key = rangeKey(start, end);
    let best = null;
    for (const e of usable) {
      const t = e.tables[name]?.[key];
      if (!t) continue;
      if (!best || (e.exportedAt && (!best.exportedAt || e.exportedAt > best.exportedAt))) best = { ...t, exportedAt: e.exportedAt, source: path.basename(e.dir) };
    }
    return best;
  };

  // Change log; deploy dates in Search Console's reporting time zone.
  const changes = (config.changes || []).map((c) => ({ ...c, status: c.deployedAt ? "deployed" : "not deployed", deployDate: c.deployedAt ? gscDate(c.deployedAt) : null }));
  for (const c of changes) if (c.deployedAt && !c.deployDate) notes.push(`Change #${c.pr}: deployedAt "${c.deployedAt}" is not a readable time; treated as not deployed.`);
  const firstDeploy = changes.filter((c) => c.deployDate).map((c) => c.deployDate).sort()[0] || null;
  const weeks = completeWeeks(firstDay, lastDay);
  // Pre-change: the latest complete week that ends before the deploy date.
  const preWeeks = weeks.filter((w) => !firstDeploy || w.end < firstDeploy);
  const preChange = preWeeks.at(-1) || null;

  const baselines = (config.baselines || []).map((b) => ({ ...b, kind: "fixed" }));
  if (preChange) {
    baselines.push({
      id: "pre-change",
      label: "Pre-change week",
      start: preChange.start,
      end: preChange.end,
      kind: "pre-change",
      note: firstDeploy
        ? `Latest complete Sun-Sat week ending before the first deployment's Search Console date (${firstDeploy}, Pacific Time).`
        : "PROVISIONAL, deployment pending: latest complete Sun-Sat week in the data. Recomputed once a change is deployed."
    });
  }

  const sellerAttribution = config.sellerClickAttribution || "google / organic";

  const describePeriod = (start, end) => {
    const property = propertyTotals(daily, start, end);
    const pages = tableFor("pages", start, end);
    const queries = tableFor("queries", start, end);
    const devices = tableFor("devices", start, end);
    const countries = tableFor("countries", start, end);
    const tableFinality = (t) => (t ? finalityFor(end, t.exportedAt) : null);
    const cohorts = (config.cohorts || []).map((cohort) => {
      const urls = [...new Set(cohort.urls.map(normaliseUrl))];
      const perUrl = urls.map((key) => {
        if (!pages) return { url: key, available: false, reason: "no page export for this range" };
        // The page's own row only. Rows for the same page with a #fragment are
        // jump links inside the same result: listed, never added, so one
        // search result is not counted twice.
        const matches = [...pages.rows].filter(([dim]) => normaliseUrl(dim) === key);
        const rec = matches.find(([dim]) => !dim.includes("#"))?.[1];
        const jumpLinks = matches.filter(([dim]) => dim.includes("#")).map(([dim, r]) => ({ fragment: dim.slice(dim.indexOf("#")), impressions: r.impressions }));
        if (rec) {
          const ok = rec.clicks !== null && rec.clicks !== undefined && rec.impressions !== null && rec.impressions !== undefined;
          return ok
            ? { url: key, available: true, clicks: rec.clicks, impressions: rec.impressions, position: rec.position ?? null, jumpLinks }
            : { url: key, available: false, reason: "metric missing in export", jumpLinks };
        }
        // Search Console omits zero rows, so an absent URL had no impressions,
        // unless the table hit the export row cap.
        return pages.capped
          ? { url: key, available: false, reason: "not in a row-capped export" }
          : { url: key, available: true, clicks: 0, impressions: 0, position: null };
      });
      const availableUrls = perUrl.filter((u) => u.available);
      const complete = pages && availableUrls.length === perUrl.length;
      const knownClicks = availableUrls.reduce((s, u) => s + u.clicks, 0);
      const knownImpressions = availableUrls.reduce((s, u) => s + u.impressions, 0);
      return {
        id: cohort.id, label: cohort.label, noindex: Boolean(cohort.noindex), perUrl,
        state: !pages ? "unavailable" : complete ? "complete" : availableUrls.length ? "partial" : "unavailable",
        clicks: complete ? knownClicks : null,
        impressions: complete ? knownImpressions : null,
        partialClicks: pages && !complete && availableUrls.length ? knownClicks : null,
        partialImpressions: pages && !complete && availableUrls.length ? knownImpressions : null,
        urlsWithImpressions: complete ? perUrl.filter((u) => u.impressions > 0).length : null,
        urlCount: perUrl.length,
        finality: tableFinality(pages)
      };
    });
    const groups = queries ? (config.queryGroups || []).map((g) => {
      const re = new RegExp(g.pattern, "i");
      const t = sumRows(queries, (q) => re.test(q));
      return { id: g.id, label: g.label, clicks: t.clicks, impressions: t.impressions, queries: t.rows };
    }) : null;
    const allQueries = queries ? sumRows(queries) : null;
    const omitted = allQueries && allQueries.clicks !== null && property.complete
      ? { clicks: property.clicks - allQueries.clicks, impressions: property.impressions - allQueries.impressions }
      : null;
    const listTable = (t, limit = Infinity) => (t
      ? [...t.rows].sort((a, b) => (b[1].impressions || 0) - (a[1].impressions || 0)).slice(0, limit).map(([k, v]) => ({ key: k, ...v }))
      : null);
    const ga = ga4.get(rangeKey(start, end)) || null;
    let seller = null;
    if (sellerClicks) {
      const covered = new Set(sellerClicks.map((r) => r.date));
      let allDays = true;
      for (let d = start; d <= end; d = addDays(d, 1)) if (!covered.has(d)) allDays = false;
      const rows = sellerClicks.filter((r) => r.date >= start && r.date <= end && r.attribution === sellerAttribution);
      seller = allDays && rows.every((r) => r.clicks !== null) ? rows.reduce((s, r) => s + r.clicks, 0) : null;
    }
    const order = orders?.find((o) => o.start === start && o.end === end && o.joinMethod && o.orders !== null) || null;
    return {
      start, end, property, cohorts, groups, omitted,
      queriesCapped: queries ? queries.capped : null,
      tableFinality: tableFinality(pages || queries),
      devices: listTable(devices),
      countries: listTable(countries, 8),
      ga4: ga,
      sellerClicks: seller,
      sellerAttribution,
      orders: order ? { orders: order.orders, joinMethod: order.joinMethod } : null
    };
  };

  const baselinePeriods = baselines.map((b) => ({ ...b, period: describePeriod(b.start, b.end) }));
  const weekPeriods = weeks.map((w) => describePeriod(w.start, w.end));
  // The checkpoint needs final page-level data for the pre-change week; say so
  // up front rather than only once a deployment is recorded.
  for (const b of baselinePeriods) {
    if (b.id !== "pre-change") continue;
    const f = b.period.tableFinality;
    const hasPages = b.period.cohorts.some((c) => c.state !== "unavailable");
    if (!hasPages) b.note += ` No page export for exactly ${b.start} to ${b.end}: the checkpoint cannot qualify any week until one is added (Web, no other filters).`;
    else if (f !== "final") b.note += ` Its page export is ${f}: the checkpoint cannot qualify any week until a final export (3+ days after ${b.end}) replaces it.`;
  }

  // Comparisons: week on week (only between consecutive weeks) and against
  // every fixed or pre-change baseline of the same length (7 days).
  const sevenDay = baselinePeriods.filter((b) => daysBetween(b.start, b.end) === 6);
  for (let i = 0; i < weekPeriods.length; i += 1) {
    const w = weekPeriods[i];
    const prev = weekPeriods[i - 1];
    const consecutive = prev && addDays(prev.start, 7) === w.start;
    w.weekOnWeek = consecutive
      ? { clicks: fmtChange(prev.property.clicks, w.property.clicks), impressions: fmtChange(prev.property.impressions, w.property.impressions) }
      : { clicks: "unavailable", impressions: "unavailable" };
    w.vsBaselines = sevenDay
      .filter((b) => !(b.start === w.start && b.end === w.end))
      .map((b) => ({ id: b.id, label: b.label, clicks: fmtChange(b.period.property.clicks, w.property.clicks), impressions: fmtChange(b.period.property.impressions, w.property.impressions) }));
  }

  // Interpretation: only whole weeks after an actual deployment.
  const pre = baselinePeriods.find((b) => b.id === "pre-change");
  let status;
  let checkpoint = null;
  if (!firstDeploy) status = "No recovery change deployed yet. Weekly figures are monitoring only.";
  else {
    const after = weekPeriods.filter((w) => w.start > firstDeploy); // whole weeks entirely after the deploy date
    // Page-level evidence must be as settled as the property totals: a final,
    // available baseline observation and a final, available observation in
    // the week, for every URL counted. Preliminary or undated (unknown) page
    // exports on either side stop the week from qualifying.
    const pageFinality = (period) => {
      const tracked = (period?.cohorts || []).filter((c) => !c.noindex);
      if (!tracked.length || tracked.every((c) => c.state === "unavailable")) return null;
      return tracked[0].finality || "unknown";
    };
    const baselinePageFinality = pageFinality(pre?.period);
    const preUrls = new Map();
    if (baselinePageFinality === "final") {
      for (const c of pre.period.cohorts) if (!c.noindex) for (const u of c.perUrl) if (u.available) preUrls.set(u.url, u.impressions);
    }
    const qualifies = (w) => {
      const p = w.property, b = pre?.period.property;
      if (!p.complete) return { ok: false, why: "incomplete" };
      if (p.finality !== "final") return { ok: false, why: `property totals ${p.finality}` };
      if (!b || !b.complete) return { ok: false, why: "no complete pre-change week" };
      if (b.finality !== "final") return { ok: false, why: `pre-change property totals ${b.finality}` };
      if (!baselinePageFinality) return { ok: false, why: "no pre-change page export" };
      if (baselinePageFinality !== "final") return { ok: false, why: `pre-change page export ${baselinePageFinality}` };
      const weekPageFinality = pageFinality(w);
      if (!weekPageFinality) return { ok: false, why: "no page export for the week" };
      if (weekPageFinality !== "final") return { ok: false, why: `page export ${weekPageFinality}` };
      if (!(p.clicks > b.clicks && p.impressions > b.impressions)) return { ok: false, why: "not above the pre-change week" };
      const improved = new Set();
      for (const c of w.cohorts) {
        if (c.noindex || c.finality !== "final") continue;
        for (const u of c.perUrl) {
          if (u.available && preUrls.has(u.url) && u.impressions > preUrls.get(u.url)) improved.add(u.url);
        }
      }
      return improved.size >= 2 ? { ok: true, urls: improved.size } : { ok: false, why: `${improved.size} distinct tracked URL(s) improved` };
    };
    // Trailing streak of calendar-consecutive qualifying weeks ending at the
    // latest week; any gap or non-qualifying week resets it.
    let streak = 0;
    let prevStart = null;
    const evaluated = after.map((w) => ({ week: w, ...qualifies(w) }));
    for (const e of evaluated) {
      const consecutive = prevStart === null || addDays(prevStart, 7) === e.week.start;
      streak = e.ok ? (consecutive ? streak + 1 : 1) : 0;
      prevStart = e.week.start;
    }
    checkpoint = evaluated.map((e) => ({ start: e.week.start, end: e.week.end, qualifies: e.ok, detail: e.ok ? `${e.urls} distinct URLs improved` : e.why }));
    const reassessFrom = addDays(firstDeploy, 28), reassessTo = addDays(firstDeploy, 42);
    const finalAfter = evaluated.filter((e) => e.week.property.finality === "final" && pageFinality(e.week) === "final").length;
    status = after.length < 2 || finalAfter < 2
      ? `Too early: ${finalAfter} complete week(s) with final property and page data entirely after the first deployment (${firstDeploy}, Pacific Time). Reassess between ${reassessFrom} and ${reassessTo}.`
      : streak >= 2
      ? `Initial review checkpoint reached: ${streak} consecutive complete weeks with final property and page data, above the final pre-change week on property clicks and impressions, with gains on 2+ distinct tracked URLs (final page data on both sides). This is a prompt to review, not proof of cause and not a publishing-release gate. Reassess between ${reassessFrom} and ${reassessTo}.`
      : `No sustained improvement yet across ${after.length} whole week(s) since ${firstDeploy}. Reassess between ${reassessFrom} and ${reassessTo}.`;
  }

  return {
    generatedFrom: { firstDay, lastDay, exportDates, gscExports: usable.map((e) => path.basename(e.dir)) },
    gscTimezone: `Search Console reporting days (${GSC_TIMEZONE})`,
    ga4Timezone: config.ga4Timezone || "unknown: confirm in GA4 admin",
    notes, changes, baselines: baselinePeriods, weeks: weekPeriods, status, checkpoint
  };
}

// ---------------------------------------------------------------- output

const fmt = (v, d = 0) => (v === null || v === undefined ? "unavailable" : Number(v).toFixed(d));
const dataState = (p) => (p.complete ? p.finality : `missing ${p.missing.length} day(s)`);

export function renderMarkdown(report) {
  const out = [];
  const L = (s = "") => out.push(s);
  L("# Search recovery tracker");
  L();
  L(`Data: ${report.generatedFrom.firstDay || "none"} to ${report.generatedFrom.lastDay || "none"}; exports dated ${report.generatedFrom.exportDates.join(", ") || "unknown"}. ${report.gscTimezone}. GA4 time zone: ${report.ga4Timezone}.`);
  L();
  L(`**Status:** ${report.status}`);
  if (report.notes.length) { L(); for (const n of report.notes) L(`- ${n}`); }
  L();
  L("## Change log");
  L();
  L("| PR | Commit | Deployed | Search Console date | Change |");
  L("|---|---|---|---|---|");
  for (const c of report.changes) L(`| #${c.pr} | ${c.commit || "-"} | ${c.deployedAt || "not deployed"} | ${c.deployDate || "-"} | ${c.summary || ""} |`);
  if (!report.changes.length) L("| - | - | - | - | none recorded |");
  if (report.checkpoint) {
    L();
    L("## Weeks after deployment (checkpoint test)");
    L();
    L("| Week | Counts toward checkpoint | Detail |");
    L("|---|---|---|");
    for (const c of report.checkpoint) L(`| ${c.start} to ${c.end} | ${c.qualifies ? "yes" : "no"} | ${c.detail} |`);
  }

  const periodLine = (label, p) => `| ${label} | ${p.start} to ${p.end} | ${fmt(p.property.clicks)} | ${fmt(p.property.impressions)} | ${p.property.ctr === null ? "unavailable" : `${p.property.ctr.toFixed(2)}%`} | ${fmt(p.property.position, 1)} | ${dataState(p.property)} |`;
  L();
  L("## Baselines (property, Web search)");
  L();
  L("| Baseline | Dates | Clicks | Impressions | CTR | Position* | Data |");
  L("|---|---|---:|---:|---:|---:|---|");
  for (const b of report.baselines) L(periodLine(b.label, b.period));
  for (const b of report.baselines) if (b.note) L(`\n${b.label}: ${b.note}`);
  const before = report.baselines.find((b) => b.id === "matched-before");
  const after = report.baselines.find((b) => b.id === "matched-after");
  if (before && after) {
    L();
    L(`Matched comparison: clicks ${fmtChange(before.period.property.clicks, after.period.property.clicks)}; impressions ${fmtChange(before.period.property.impressions, after.period.property.impressions)}.`);
  }
  L();
  L("## Weekly (complete Sunday-Saturday weeks)");
  L();
  const allLabels = [...new Set(report.weeks.flatMap((w) => w.vsBaselines.map((b) => b.label)))];
  L(`| Dates | Clicks | Impressions | CTR | Position* | Data | Clicks vs previous week | Impressions vs previous week |${allLabels.map((l) => ` Clicks vs ${l} | Impressions vs ${l} |`).join("")}`);
  L(`|---|---:|---:|---:|---:|---|---:|---:|${allLabels.map(() => "---:|---:|").join("")}`);
  for (const w of report.weeks) {
    const vs = allLabels.map((l) => {
      const b = w.vsBaselines.find((x) => x.label === l);
      return b ? ` ${b.clicks} | ${b.impressions} |` : " (same week) | (same week) |";
    }).join("");
    L(`| ${w.start} to ${w.end} | ${fmt(w.property.clicks)} | ${fmt(w.property.impressions)} | ${w.property.ctr === null ? "unavailable" : `${w.property.ctr.toFixed(2)}%`} | ${fmt(w.property.position, 1)} | ${dataState(w.property)} | ${w.weekOnWeek.clicks} | ${w.weekOnWeek.impressions} |${vs}`);
  }
  L();
  L("*Position is a supporting measure only.");

  const cohortSection = (title, period, reference) => {
    L();
    L(`## ${title}: URL cohorts (${period.start} to ${period.end})${period.tableFinality ? `, ${period.tableFinality}` : ""}`);
    L();
    L(`| Cohort | URLs with impressions | Clicks | Impressions |${reference ? ` Impressions vs ${reference.label} |` : ""}`);
    L(`|---|---:|---:|---:|${reference ? "---:|" : ""}`);
    for (const c of period.cohorts) {
      const ref = reference?.period.cohorts.find((x) => x.id === c.id);
      const clicks = c.state === "partial" ? `partial: at least ${c.partialClicks}` : fmt(c.clicks);
      const impressions = c.state === "partial" ? `partial: at least ${c.partialImpressions}` : fmt(c.impressions);
      L(`| ${c.label}${c.noindex ? " (noindex, tracked separately)" : ""} | ${c.urlsWithImpressions === null ? "unavailable" : `${c.urlsWithImpressions} of ${c.urlCount}`} | ${clicks} | ${impressions} |${reference ? ` ${fmtChange(ref?.impressions ?? null, c.impressions)} |` : ""}`);
    }
    L();
    L("| URL | Clicks | Impressions |");
    L("|---|---:|---:|");
    const seen = new Set();
    for (const c of period.cohorts) for (const u of c.perUrl) {
      if (seen.has(u.url)) continue;
      seen.add(u.url);
      L(`| ${u.url} | ${u.available ? fmt(u.clicks) : `unavailable (${u.reason})`} | ${u.available ? fmt(u.impressions) : "unavailable"} |`);
    }
    const jumps = [...seen].map((url) => period.cohorts.flatMap((c) => c.perUrl).find((u) => u.url === url)).filter((u) => u?.jumpLinks?.length);
    if (jumps.length) {
      L();
      L("Jump-link rows (same result, not added to totals): " + jumps.map((u) => `${u.url}: ${u.jumpLinks.slice().sort((a, b) => (b.impressions || 0) - (a.impressions || 0)).slice(0, 4).map((j) => `${j.fragment} ${fmt(j.impressions)}`).join(", ")}${u.jumpLinks.length > 4 ? ` (+${u.jumpLinks.length - 4} more)` : ""}`).join("; ") + ".");
    }
  };
  const splits = (title, period) => {
    L();
    L(`## ${title}: queries, devices, countries, GA4`);
    L();
    if (period.groups) {
      L("| Query group | Queries | Clicks | Impressions |");
      L("|---|---:|---:|---:|");
      for (const g of period.groups) L(`| ${g.label} | ${g.queries} | ${fmt(g.clicks)} | ${fmt(g.impressions)} |`);
      L(`\nNot attributable to any query row (Google omits rare queries${period.queriesCapped ? "; export also row-capped" : ""}): ${period.omitted ? `${period.omitted.clicks} clicks, ${period.omitted.impressions} impressions` : "unavailable"}.`);
    } else L("Query export for this exact range: unavailable.");
    L();
    L(`Devices: ${period.devices ? period.devices.map((d) => `${d.key} ${fmt(d.clicks)} clicks / ${fmt(d.impressions)} impr.`).join("; ") : "unavailable"}.`);
    L(`Top countries by impressions: ${period.countries ? period.countries.map((d) => `${d.key} ${fmt(d.clicks)}/${fmt(d.impressions)}`).join("; ") : "unavailable"}.`);
    L(`GA4 google / organic: sessions ${fmt(period.ga4?.sessions)}, engaged sessions ${fmt(period.ga4?.engagedSessions)}. Verified seller clicks attributed to "${period.sellerAttribution}": ${fmt(period.sellerClicks)}. Orders: ${period.orders ? `${period.orders.orders} (joined by ${period.orders.joinMethod})` : "unavailable (no valid join for this exact range)"}.`);
  };
  const ref = report.baselines.find((b) => b.id === "pre-change");
  for (const b of report.baselines) {
    if (b.period.cohorts.some((c) => c.state !== "unavailable")) cohortSection(b.label, b.period, null);
    splits(b.label, b.period);
  }
  const latest = report.weeks.at(-1);
  if (latest && !(ref && latest.start === ref.start && latest.end === ref.end)) {
    cohortSection("Latest week", latest, ref);
    splits("Latest week", latest);
  } else if (latest) {
    L();
    L("The latest complete week is the pre-change week itself: there is no later complete week to compare yet.");
  }
  L();
  L("GA4 google / organic sessions and Search Console clicks measure different things. On the matched dates GA4 recorded far more sessions than Search Console recorded clicks; the reason is unresolved, so GA4 is shown for direction only.");
  return `${out.join("\n")}\n`;
}

// ---------------------------------------------------------------- CLI

export function loadInputs(configPath) {
  const base = path.dirname(path.resolve(configPath));
  const config = JSON.parse(fs.readFileSync(configPath, "utf8"));
  const rel = (p) => path.resolve(base, p);
  const exports = (config.gscDirs || []).map((d) => readGscExport(rel(d), { dateOrder: config.dateOrder || "dmy" }));
  const ga4 = new Map();
  for (const f of config.ga4Files || []) for (const [k, v] of readGa4(rel(f))) ga4.set(k, v);
  const sellerClicks = config.sellerClicksFile && fs.existsSync(rel(config.sellerClicksFile))
    ? parseCsv(fs.readFileSync(rel(config.sellerClicksFile), "utf8")).slice(1).map((r) => ({ date: (r[0] || "").trim(), attribution: (r[1] || "").trim(), clicks: num(r[2]) }))
    : null;
  const orders = config.ordersFile && fs.existsSync(rel(config.ordersFile))
    ? parseCsv(fs.readFileSync(rel(config.ordersFile), "utf8")).slice(1).map((r) => ({ start: (r[0] || "").trim(), end: (r[1] || "").trim(), orders: num(r[2]), joinMethod: (r[3] || "").trim() }))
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
