#!/usr/bin/env node
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { historySupportsEventDate } from "./lib/pricing-schema.mjs";

import { buildPriceChecksSql } from "./lib/price-checks.mjs";
import { buildPriceTimingSql, timingObservation } from "./lib/price-timing-capture.mjs";
import { priorityCandidates, readPriorityRows } from "./lib/show-priority-store.mjs";
import { failuresAreUnhealthy } from "./lib/snapshot-failure-gate.mjs";

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const EVENTS_PATH = path.join(REPO_ROOT, "public", "data", "events.json");
const ARTISTS_PATH = path.join(REPO_ROOT, "public", "data", "artists.json");
const PROVIDER = "vivid-seats";
const APPROVED_SOURCE = "vividseats_impact_marketplace_api";
const IMPACT_PROGRAM = "12730";
const IMPACT_API_BASE = "https://api.impact.com";
// Snapshot expiry window. Must stay strictly larger than the *actual* interval
// between scheduled runs or prices blink out between them: the display gate
// hides any row past expires_at. It is also the cap on how stale a displayed
// price can get, so it should not be widened beyond the resilience it buys.
//
// Sized for graceful degradation, not just for the cron (owner-directed
// 2026-09-08). The earlier windows were set just wide enough to bridge the gap
// between runs, which meant any scheduling failure long enough to outlive them
// blanked every price on the site — as happened this day, when GitHub stopped
// firing both snapshot lanes and the board fell back to "Check prices"
// everywhere. 24h inverts that: a whole day of missed runs leaves the last
// known price on the card instead of an empty board, so a scheduling problem
// degrades into slightly older prices rather than into no prices at all.
//
// This is only honest because the age is always shown. Every displayed price
// already prints its capture time beside it, and past PRICE_STALE_AFTER_HOURS
// the card adds an explicit "last checked N hours ago" (see the price notes in
// functions/[[path]].js and public/app.js). A snapshot is never presented as a
// live quote, so an older one is labelled rather than disguised. Widening this
// further would start to matter: listed prices drift ~2.3%/hour, so 24h is
// already the point where the label is doing real work.
const DEFAULT_FRESHNESS_HOURS = 24;
// This writer stays append-only against provider_pricing_history (asserted in
// selfTest). Bounded retention is a separate, dry-run-by-default step:
// scripts/prune-provider-pricing-history.mjs.
const DEFAULT_D1_DATABASE = "tourticketcompare-demand";
const DEFAULT_LIMIT = null;
const REQUEST_TIMEOUT_MS = 30000;
const PAGE_SIZE = 100;
const MAX_PAGES = 5;

function clean(value, max = 2000) { return String(value ?? "").trim().slice(0, max); }
function numberOrNull(value) {
  if (value === null || value === undefined || (typeof value === "string" && !value.trim())) return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : null;
}
function integerOrNull(value) { const n = numberOrNull(value); return n == null ? null : Math.trunc(n); }
function redact(value) {
  let text = String(value ?? "");
  for (const secret of [process.env.IMPACT_VIVIDSEATS_AUTH_TOKEN, process.env.IMPACT_AUTH_TOKEN, process.env.CLOUDFLARE_API_TOKEN]) {
    if (secret) text = text.split(secret).join("[REDACTED]");
  }
  return text;
}
function usage() {
  return `Usage: node scripts/snapshot-vividseats-prices.mjs [options]

Reads the owner-approved Vivid Seats catalog exposed through the existing
Impact Marketplace Products API and upserts timestamped Vivid Seats price
snapshots. Default mode is dry-run; it never scrapes Vivid Seats.

Only future events whose Vivid Seats link carries verified provenance
(provider_links["vivid-seats"].verified === true) are fetched — those are the
only rows the runtime display gate can ever show.

Options:
  --apply                 Write snapshots to remote D1
  --self-test             Run offline tests only
  --limit <number>        Max eligible events (default: all event URLs)
  --event-id <id>         Process one local Tour Ticket Compare event ID
  --within-hours <n>      Only upcoming events within n hours (targeted extra ticks)
  --priority              Visit the daily show-priority list first (added to
                          the --within-hours tick); fail-open
  --freshness-hours <n>   Snapshot expiry, 0 < n <= 24 (default: ${DEFAULT_FRESHNESS_HOURS})
  --database <name>       D1 database in apply mode
  --local                 Use local D1 in apply mode
  --json                  Emit JSON
Environment:
  IMPACT_VIVIDSEATS_ACCOUNT_SID / IMPACT_VIVIDSEATS_AUTH_TOKEN
    (or legacy IMPACT_ACCOUNT_SID / IMPACT_AUTH_TOKEN)
  IMPACT_VIVIDSEATS_PROGRAM_ID (optional; defaults to ${IMPACT_PROGRAM})
  IMPACT_API_BASE_URL (optional; defaults to ${IMPACT_API_BASE})
  CLOUDFLARE_API_TOKEN / CLOUDFLARE_ACCOUNT_ID (remote --apply only)
`;
}
function parseArgs(argv) {
  const options = { apply: false, selfTest: false, limit: DEFAULT_LIMIT, eventId: "", freshnessHours: DEFAULT_FRESHNESS_HOURS, database: DEFAULT_D1_DATABASE, remote: true, json: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--apply") options.apply = true;
    else if (arg === "--self-test") options.selfTest = true;
    else if (arg === "--local") options.remote = false;
    else if (arg === "--json") options.json = true;
    else if (arg === "--priority") options.priority = true;
    else if (["--limit", "--event-id", "--freshness-hours", "--database", "--within-hours"].includes(arg)) {
      const value = argv[++i];
      if (!value || value.startsWith("--")) throw new Error(`${arg} requires a value`);
      if (arg === "--limit") { const n = Number.parseInt(value, 10); if (!Number.isInteger(n) || n < 1) throw new Error("--limit must be a positive integer"); options.limit = n; }
      if (arg === "--event-id") options.eventId = clean(value, 255);
      if (arg === "--freshness-hours") { const n = Number(value); if (!Number.isFinite(n) || n <= 0 || n > 24) throw new Error("--freshness-hours must be > 0 and <= 24"); options.freshnessHours = n; }
      if (arg === "--database") options.database = clean(value, 255);
      if (arg === "--within-hours") { const n = Number(value); if (!Number.isFinite(n) || n <= 0 || n > 48) throw new Error("--within-hours must be > 0 and <= 48"); options.withinHours = n; }
    } else if (arg === "-h" || arg === "--help") return { ...options, help: true };
    else throw new Error(`Unknown option: ${arg}`);
  }
  return options;
}
function vividProductionId(value) {
  const match = clean(value, 2048).match(/^https:\/\/(?:www\.)?vividseats\.com\/[^?#]+\/production\/(\d+)\/?(?:[?#].*)?$/i);
  return match ? match[1] : "";
}
async function readJson(file) { return JSON.parse(await fs.readFile(file, "utf8")); }
async function readCatalog() {
  const [events, artists] = await Promise.all([readJson(EVENTS_PATH), readJson(ARTISTS_PATH)]);
  if (!Array.isArray(events) || !Array.isArray(artists)) throw new Error("events.json and artists.json must both be arrays");
  const artistsBySlug = new Map(artists.map((artist) => [clean(artist?.slug, 255), clean(artist?.name || artist?.artist_name, 255)]));
  return { events, artistsBySlug };
}
// A past event's production is delisted and can never display a price, and an
// unverified Vivid Seats link can never pass the runtime display gate — both
// would only burn Impact API quota. Date-only prefix compare with a one-day
// grace so venue-local "tonight" shows are never dropped early.
function isPastEvent(event, now) {
  const prefix = clean(event?.datetime_iso, 64).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(prefix)) return false;
  const graceCutoff = new Date(now.getTime() - 24 * 3600000).toISOString().slice(0, 10);
  return prefix < graceCutoff;
}
function selectEligibleEvents(events, artistsBySlug, options, now = new Date()) {
  const selected = [], skipped = [];
  for (const event of priorityCandidates(events, options, now)) {
    const localId = clean(event?.id, 255);
    if (options.eventId && localId !== options.eventId) continue;
    const productionId = vividProductionId(event?.vividseats_url);
    const artistName = clean(event?.artist_name || artistsBySlug.get(clean(event?.artist_slug, 255)), 255);
    if (!localId) { skipped.push({ event_id: null, reason: "missing_local_event_id" }); continue; }
    if (!productionId) { skipped.push({ event_id: localId, reason: "invalid_or_missing_vividseats_url" }); continue; }
    if (event?.provider_links?.["vivid-seats"]?.verified !== true) { skipped.push({ event_id: localId, reason: "vividseats_link_not_verified" }); continue; }
    if (isPastEvent(event, now)) { skipped.push({ event_id: localId, reason: "past_event" }); continue; }
    if (!artistName || artistName.includes("'")) { skipped.push({ event_id: localId, reason: "unusable_exact_artist_name" }); continue; }
    selected.push({ event, localId, artistName, productionId });
    if (options.limit != null && selected.length >= options.limit) break;
  }
  return { selected, skipped };
}
function impactCredentials(env = process.env) {
  const accountSid = clean(env.IMPACT_VIVIDSEATS_ACCOUNT_SID || env.IMPACT_ACCOUNT_SID, 255);
  const authToken = clean(env.IMPACT_VIVIDSEATS_AUTH_TOKEN || env.IMPACT_AUTH_TOKEN, 2000);
  if (!accountSid || !authToken) throw new Error("Impact Vivid Seats credentials are required (IMPACT_VIVIDSEATS_* or IMPACT_*)");
  return { accountSid, authToken };
}
function marketplaceProductsUrl({ accountSid, artistName, productionId = "", page, env = process.env }) {
  if (productionId && !/^\d+$/.test(productionId)) throw new Error("Invalid Vivid Seats production ID");
  const base = clean(env.IMPACT_API_BASE_URL || IMPACT_API_BASE, 2048).replace(/\/+$/, "");
  const program = clean(env.IMPACT_VIVIDSEATS_PROGRAM_ID, 50) || IMPACT_PROGRAM;
  const params = new URLSearchParams({ Program: program, Query: productionId ? `Sku='${productionId}'` : `Name='${artistName}'`, PageSize: String(PAGE_SIZE), Page: String(page) });
  return `${base}/Mediapartners/${encodeURIComponent(accountSid)}/Marketplace/Products?${params.toString()}`;
}
function basicAuthHeader({ accountSid, authToken }) {
  return { Accept: "application/json", Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString("base64")}` };
}
async function requestJson(url, headers, fetchImpl = globalThis.fetch) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetchImpl(url, { headers, signal: controller.signal });
    if (!response.ok) return { ok: false, status: response.status, reason: `Impact Marketplace Products returned HTTP ${response.status}` };
    const data = await response.json();
    return { ok: true, status: response.status, data };
  } catch (error) {
    return { ok: false, status: 0, reason: `Impact Marketplace Products request failed: ${error?.message || error}` };
  } finally { clearTimeout(timeout); }
}
function offerRows(item) {
  const offers = Array.isArray(item?.Offers) ? item.Offers : [];
  return offers.length ? offers : [item];
}
function candidateFromOffer(item, offer) {
  const sku = clean(offer?.Sku ?? item?.Sku, 255);
  const lowPrice = numberOrNull(offer?.CurrentPrice ?? item?.CurrentPrice ?? offer?.Price ?? item?.Price);
  const currency = clean(offer?.Currency ?? item?.Currency, 12).toUpperCase();
  if (!sku || lowPrice == null || !/^[A-Z]{3}$/.test(currency)) return null;
  return { sku, lowPrice, currency, inventoryCount: integerOrNull(offer?.InventoryCount ?? item?.InventoryCount) };
}
function pricesForProduction(items, productionId) {
  const matches = [];
  for (const item of Array.isArray(items) ? items : []) {
    for (const offer of offerRows(item)) {
      const candidate = candidateFromOffer(item, offer);
      if (candidate?.sku === productionId) matches.push(candidate);
    }
  }
  if (!matches.length) return { ok: false, reason: "no_current_price_for_exact_vivid_production" };
  const distinct = new Map(matches.map((match) => [`${match.currency}:${match.lowPrice}`, match]));
  if (distinct.size !== 1) return { ok: false, reason: "ambiguous_current_price_for_exact_vivid_production" };
  return { ok: true, price: [...distinct.values()][0] };
}
async function fetchArtistCatalog(artistName, env, fetchImpl, productionId = "") {
  const credentials = impactCredentials(env);
  const headers = basicAuthHeader(credentials);
  const rows = [];
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const response = await requestJson(marketplaceProductsUrl({ accountSid: credentials.accountSid, artistName, productionId, page, env }), headers, fetchImpl);
    if (!response.ok) return response;
    const results = Array.isArray(response.data?.Results) ? response.data.Results : null;
    if (!results) return { ok: false, status: response.status, reason: "Impact Marketplace Products response had no Results array" };
    rows.push(...results);
    const total = Number(response.data?.["@total"]);
    if (results.length < PAGE_SIZE || (Number.isFinite(total) && page * PAGE_SIZE >= total)) return { ok: true, data: rows };
  }
  // A generic artist name (e.g. "Valley") matches more products than the cap
  // allows. That is a property of the name, not a broken request, so it is
  // reported as incomplete rather than failed. An incomplete catalog cannot
  // prove a price is unique or absent, so the caller prices nothing from it.
  return { ok: false, incomplete: true, status: 0, reason: "catalog_incomplete_pagination_cap" };
}
function buildSnapshotRow(item, price, now, freshnessHours) {
  const eventId = clean(item?.localId, 255);
  const artistSlug = clean(item?.event?.artist_slug, 255);
  if (!eventId || !artistSlug) return { ok: false, reason: "missing_local_event_identity" };
  const verifiedAt = now.toISOString();
  return { ok: true, row: {
    id: `${PROVIDER}:${eventId}`, artist_slug: artistSlug, event_id: eventId, provider: PROVIDER,
    low_price: price.lowPrice, avg_price: null, high_price: null, currency: price.currency,
    inventory_count: price.inventoryCount, verified_at: verifiedAt,
    expires_at: new Date(now.getTime() + freshnessHours * 3600000).toISOString(), source: APPROVED_SOURCE,
    // Venue-local event datetime, denormalised onto the history row (migration
    // 0012). Write time is the only moment it is reliably known: history rows
    // outlive the events.json records they point at, and once that record is
    // gone the observation cannot be placed against its own concert date.
    // Null when the event carries no date — never guessed.
    event_date: clean(item?.event?.datetime_iso, 64) || null
  }};
}
function sqlLiteral(value) { if (value == null) return "NULL"; if (typeof value === "number") return Number.isFinite(value) ? String(value) : "NULL"; return `'${String(value).replaceAll("'", "''")}'`; }
// includeEventDate reflects what the database actually has, probed once per run
// (scripts/lib/pricing-schema.mjs). Defaults to the post-0012 shape; the caller
// passes false when the column is absent so the write degrades to the previous
// column set instead of failing.
function buildHistoryInsertSql(row, includeEventDate = true) {
  const values = [
    `${row.provider}:${row.event_id}:${row.verified_at}`,
    row.event_id,
    row.artist_slug,
    row.provider,
    row.low_price,
    row.currency,
    row.inventory_count,
    row.source,
    row.verified_at,
    row.event_date
  ].map(sqlLiteral);
  const [id, eventId, artistSlug, provider, lowPrice, currency, inventoryCount, source, observedAt, eventDate] = values;
  // History is for changes, not polling cadence. Keep the latest price cache
  // fresh on every verified run, but append only when the latest history row
  // for this exact event/provider/source has a different stored tuple.
  //
  // event_date is deliberately outside that tuple: it describes the concert,
  // not the observation, so a corrected or rescheduled date must not manufacture
  // a price-change row.
  const columns = ["id", "event_id", "artist_slug", "provider", "low_price", "currency", "inventory_count", "source", "observed_at"];
  const literals = [id, eventId, artistSlug, provider, lowPrice, currency, inventoryCount, source, observedAt];
  if (includeEventDate) { columns.push("event_date"); literals.push(eventDate); }
  return `INSERT INTO provider_pricing_history (${columns.join(", ")})
SELECT ${literals.join(", ")}
WHERE COALESCE((
  SELECT low_price IS ${lowPrice} AND currency IS ${currency} AND inventory_count IS ${inventoryCount}
  FROM provider_pricing_history
  WHERE event_id = ${eventId} AND provider = ${provider} AND source = ${source}
  ORDER BY observed_at DESC
  LIMIT 1
), 0) = 0;`;
}
function buildUpsertSql(rows, includeEventDate = true) {
  return ["-- Generated by scripts/snapshot-vividseats-prices.mjs", "-- Cache upserts + append-only history inserts; no destructive deletes.",
    ...rows.map((row) => `INSERT INTO provider_pricing_cache (id, artist_slug, event_id, provider, low_price, avg_price, high_price, currency, inventory_count, verified_at, expires_at, source, updated_at)
VALUES (${[row.id,row.artist_slug,row.event_id,row.provider,row.low_price,row.avg_price,row.high_price,row.currency,row.inventory_count,row.verified_at,row.expires_at,row.source].map(sqlLiteral).join(", ")}, CURRENT_TIMESTAMP)
ON CONFLICT(event_id, provider) DO UPDATE SET artist_slug=excluded.artist_slug, low_price=excluded.low_price, avg_price=excluded.avg_price, high_price=excluded.high_price, currency=excluded.currency, inventory_count=excluded.inventory_count, verified_at=excluded.verified_at, expires_at=excluded.expires_at, source=excluded.source, updated_at=CURRENT_TIMESTAMP;`),
    ...rows.map((row) => buildHistoryInsertSql(row, includeEventDate)),
    ""].join("\n");
}
async function writeRowsToD1(rows, options) {
  if (!rows.length) return { written: 0 };
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "vividseats-impact-snapshot-"));
  const sqlPath = path.join(dir, "upsert-provider-pricing-cache.sql");
  try {
    // Emit the column set this database actually has. Migration 0012 is
    // applied by hand, so code and schema disagree for some window in
    // whichever direction the operator picks; a price write must survive both.
    const includeEventDate = await historySupportsEventDate(options);
    await fs.writeFile(sqlPath, buildUpsertSql(rows, includeEventDate));
    const args = ["wrangler", "d1", "execute", options.database, options.remote ? "--remote" : "--local", "--file", sqlPath];
    const output = await execFileAsync("npx", args, { cwd: REPO_ROOT, maxBuffer: 10 * 1024 * 1024 });
    return { written: rows.length, command: `npx ${args.join(" ")}`, stdout: redact(output.stdout), stderr: redact(output.stderr) };
  } finally { await fs.rm(dir, { recursive: true, force: true }); }
}
// Record every completed lookup in provider_price_checks (scripts/lib/price-checks.mjs).
// Its own execute, after the price rows: check/timing failures cannot prevent
// prices publishing, but the CLI reports them as a failed collection run.
async function writePriceChecksToD1(checks, checkedAt, options, timingContext) {
  const sql = [buildPriceChecksSql(checks, checkedAt), timingContext ? buildPriceTimingSql(timingContext) : ""].join("\n").trim();
  if (!sql) return { recorded: 0 };
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "vividseats-price-checks-"));
  const sqlPath = path.join(dir, "price-checks.sql");
  try {
    await fs.writeFile(sqlPath, sql);
    // Retry D1's one-import-at-a-time contention: the Impact marketplace
    // lanes can be importing into the same database.
    for (let attempt = 1; ; attempt += 1) {
      try {
        await execFileAsync("npx", ["wrangler", "d1", "execute", options.database, options.remote ? "--remote" : "--local", "--file", sqlPath], { cwd: REPO_ROOT, maxBuffer: 10 * 1024 * 1024 });
        return { recorded: checks.length };
      } catch (error) {
        const text = `${error?.stderr || ""}\n${error?.message || ""}`;
        if (attempt >= 5 || !/processing a long-running import/i.test(text)) throw error;
        await new Promise((resolve) => setTimeout(resolve, 5000 * attempt));
      }
    }
  } catch (error) {
    return { recorded: 0, error: redact(String(error?.stderr || error?.message || error)).slice(0, 300) };
  } finally { await fs.rm(dir, { recursive: true, force: true }); }
}
function publicRow(row) { const { id, ...publicData } = row; return publicData; }
async function runIngestion(options, deps = {}) {
  const env = deps.env || process.env;
  const catalog = deps.catalog || await readCatalog();
  const metadataAt = (deps.now || new Date()).toISOString();
  if (options.priority && !options.priorityIds) {
    const rows = await (deps.readPriority ? deps.readPriority(options) : readPriorityRows({ database: options.database, remote: options.remote }));
    options = { ...options, priorityIds: rows.map((row) => clean(row.event_id, 255)) };
  }
  const selection = selectEligibleEvents(catalog.events, catalog.artistsBySlug, options, new Date(metadataAt));
  const summary = {
    mode: options.apply ? "apply" : "dry-run",
    scanned: catalog.events.length,
    eligible: selection.selected.length,
    fetched: 0,
    usable: 0,
    written: 0,
    skipped: selection.skipped.length,
    stale: 0,
    failed: 0,
    errors: 0,
    proposed_rows: [],
    skip_reasons: {},
    error_details: [],
    incomplete_artists: []
  };
  for (const skipped of selection.skipped) summary.skip_reasons[skipped.reason] = (summary.skip_reasons[skipped.reason] || 0) + 1;
  const byArtist = new Map();
  for (const item of selection.selected) { const entries = byArtist.get(item.artistName) || []; entries.push(item); byArtist.set(item.artistName, entries); }
  const rows = [];
  const checks = [];
  const timingObservations = [];
  for (const [artistName, items] of byArtist) {
    const artistCatalog = deps.fetchArtistCatalog ? await deps.fetchArtistCatalog(artistName, env) : await fetchArtistCatalog(artistName, env, deps.fetchImpl);
    const batches = async function* () {
      if (!artistCatalog.ok && artistCatalog.incomplete) {
        // A common artist name can exceed the broad query's page cap. These
        // production IDs already come from verified event URLs; query each exact
        // SKU under the same program and complete-pagination/price gates.
        for (const item of items) {
          const fetched = deps.fetchProductionCatalog
            ? await deps.fetchProductionCatalog(item.productionId, env)
            : await fetchArtistCatalog(artistName, env, deps.fetchImpl, item.productionId);
          yield { items: [item], fetched };
        }
      } else yield { items, fetched: artistCatalog };
    };
    for await (const { items, fetched } of batches()) {
      if (!fetched.ok && fetched.incomplete) {
        // Same contract as sync-vividseats-events.mjs: an incomplete catalog is
        // neither a failure nor evidence. No price row, no no_price check.
        if (!summary.incomplete_artists.includes(artistName)) summary.incomplete_artists.push(artistName);
        for (const item of items) {
          timingObservations.push(timingObservation(item.event, PROVIDER, item.productionId, "incomplete", deps.now || new Date()));
          summary.skipped++;
          summary.skip_reasons.catalog_incomplete = (summary.skip_reasons.catalog_incomplete || 0) + 1;
        }
        continue;
      }
      if (!fetched.ok) {
        for (const item of items) {
          timingObservations.push(timingObservation(item.event, PROVIDER, item.productionId, "failed", deps.now || new Date()));
          summary.skipped++;
          summary.failed++;
          summary.errors++;
          summary.skip_reasons.api_unavailable_or_error = (summary.skip_reasons.api_unavailable_or_error || 0) + 1;
          summary.error_details.push({ event_id: item.localId, reason: redact(fetched.reason) });
        }
        continue;
      }
      summary.fetched += items.length;
      for (const item of items) {
        const priced = pricesForProduction(fetched.data, item.productionId);
        const capturedAt = deps.now || new Date();
        timingObservations.push(timingObservation(item.event, PROVIDER, item.productionId,
          priced.ok ? "priced" : priced.reason === "no_current_price_for_exact_vivid_production" ? "no_price" : "unusable", capturedAt, priced.ok ? priced.price : null));
        // Only "no price for this exact production" is no_price; conflicting
        // prices are unusable, never quoted as "no listed price".
        if (item.localId) checks.push({ event_id: item.localId, provider: PROVIDER, outcome: priced.ok ? "priced" : priced.reason === "no_current_price_for_exact_vivid_production" ? "no_price" : "unusable" });
        if (!priced.ok) { summary.skipped++; summary.skip_reasons[priced.reason] = (summary.skip_reasons[priced.reason] || 0) + 1; continue; }
        const built = buildSnapshotRow(item, priced.price, capturedAt, options.freshnessHours);
        if (!built.ok) {
          summary.skipped++;
          summary.failed++;
          summary.errors++;
          summary.skip_reasons[built.reason] = (summary.skip_reasons[built.reason] || 0) + 1;
          summary.error_details.push({ event_id: item.localId, reason: built.reason });
          continue;
        }
        rows.push(built.row); summary.proposed_rows.push(publicRow(built.row));
      }
    }
  }
  summary.usable = rows.length;
  if (options.apply) summary.written = (await (deps.writer ? deps.writer(rows, options) : writeRowsToD1(rows, options))).written || 0;
  summary.checks = checks.length;
  if (options.apply) {
    const checkedAt = (deps.now || new Date()).toISOString();
    const timingContext = { events: catalog.events, observations: timingObservations, metadataAt };
    const checkResult = await (deps.checksWriter ? deps.checksWriter(checks, checkedAt, options, timingContext) : writePriceChecksToD1(checks, checkedAt, options, timingContext));
    summary.checks_recorded = checkResult.recorded || 0;
    if (checkResult.error) summary.checks_error = checkResult.error;
    summary.timing_capture_status = checkResult.error ? "failed" : "imported";
  }
  summary.timing_attempts = timingObservations.length;
  const priceable = summary.eligible - (summary.skip_reasons.catalog_incomplete || 0);
  summary.priceable = priceable;
  if (summary.eligible === 0) summary.zero_row_reason = "no_eligible_verified_events";
  else if (summary.usable === 0 && summary.fetched === 0 && summary.failed > 0) summary.zero_row_reason = "provider_fetch_failed";
  else if (summary.usable === 0) summary.zero_row_reason = "no_usable_current_prices";
  else if (options.apply && summary.written === 0) summary.zero_row_reason = "d1_write_returned_zero";
  return summary;
}
async function selfTest() {
  assert.equal(vividProductionId("https://www.vividseats.com/a-tickets/production/123"), "123");
  assert.equal(vividProductionId("https://www.vividseats.com/search?q=x"), "");
  const url = marketplaceProductsUrl({ accountSid: "sid", artistName: "RAYE", page: 1, env: {} });
  assert.match(url, /Program=12730/); assert.match(url, /Name%3D%27RAYE%27/);
  const priced = pricesForProduction([{ CurrentPrice: "52.50", Currency: "usd", Offers: [{ Sku: "123" }] }], "123");
  assert.equal(priced.ok, true); assert.equal(priced.price.lowPrice, 52.5); assert.equal(priced.price.currency, "USD");
  assert.equal(pricesForProduction([{ CurrentPrice: "", Currency: "USD", Offers: [{ Sku: "123" }] }], "123").ok, false);
  assert.equal(pricesForProduction([{ CurrentPrice: 1, Currency: "USD", Offers: [{ Sku: "123" }] }, { CurrentPrice: 2, Currency: "USD", Offers: [{ Sku: "123" }] }], "123").ok, false);
  const now = new Date("2026-07-10T00:00:00Z");
  const item = { localId: "event-1", productionId: "123", artistName: "RAYE", event: { artist_slug: "raye", datetime_iso: "2026-08-01T20:00:00" } };
  const built = buildSnapshotRow(item, priced.price, now, 6);
  assert.equal(built.ok, true); assert.equal(built.row.source, APPROVED_SOURCE);
  assert.equal(built.row.event_date, "2026-08-01T20:00:00");
  // A dateless event stores NULL rather than a guess, and the cache upsert
  // never carries the column — provider_pricing_cache has no event_date.
  const dateless = buildSnapshotRow({ ...item, event: { artist_slug: "raye" } }, priced.price, now, 6);
  assert.equal(dateless.row.event_date, null);
  assert.match(buildUpsertSql([dateless.row]), /source, observed_at, event_date\)\nSELECT .*, NULL\n/);
  const sql = buildUpsertSql([built.row]);
  assert.match(sql, /INSERT INTO provider_pricing_history \(id, event_id, artist_slug, provider, low_price, currency, inventory_count, source, observed_at, event_date\)/);
  assert.match(sql, /'2026-08-01T20:00:00'/);
  // event_date must stay out of the change-detection tuple, or a corrected
  // event date would manufacture a price-change row.
  assert.doesNotMatch(sql, /SELECT low_price IS[^\n]*event_date/);
  assert.doesNotMatch(sql, /INSERT INTO provider_pricing_cache[^;]*event_date/);
  // Pre-0012 database: the write must degrade to the previous column set rather
  // than fail. A failed history insert takes the cache upsert down with it, and
  // with a 24h freshness window that blanks every price on the site.
  const legacy = buildUpsertSql([built.row], false);
  assert.match(legacy, /INSERT INTO provider_pricing_history \(id, event_id, artist_slug, provider, low_price, currency, inventory_count, source, observed_at\)/);
  assert.doesNotMatch(legacy, /event_date/);
  assert.doesNotMatch(legacy, /'2026-08-01T20:00:00'/);
  // The cache upsert is byte-identical either way — the fallback must never
  // change what the visitor-facing table receives.
  assert.equal(
    legacy.split("INSERT INTO provider_pricing_history")[0],
    sql.split("INSERT INTO provider_pricing_history")[0]
  );
  assert.doesNotMatch(sql, /BEGIN TRANSACTION|COMMIT/);
  assert.match(sql, /INSERT INTO provider_pricing_history/);
  assert.match(sql, /WHERE COALESCE\(/);
  assert.match(sql, /ORDER BY observed_at DESC/);
  assert.match(sql, /'vivid-seats:event-1:2026-07-10T00:00:00\.000Z'/);
  assert.doesNotMatch(sql, /(DELETE|UPDATE)[^;]*provider_pricing_history/i);
  const verifiedFutureEvent = { id: "event-1", artist_slug: "raye", vividseats_url: "https://www.vividseats.com/a-tickets/production/123", datetime_iso: "2026-08-01T20:00:00", provider_links: { "vivid-seats": { verified: true } } };
  const unverifiedEvent = { ...verifiedFutureEvent, id: "event-2", provider_links: {} };
  const pastEvent = { ...verifiedFutureEvent, id: "event-3", datetime_iso: "2026-07-01T20:00:00" };
  const gate = selectEligibleEvents([verifiedFutureEvent, unverifiedEvent, pastEvent], new Map([["raye", "RAYE"]]), {}, now);
  assert.equal(gate.selected.length, 1); assert.equal(gate.selected[0].localId, "event-1");
  assert.deepEqual(gate.skipped.map((entry) => entry.reason).sort(), ["past_event", "vividseats_link_not_verified"]);
  const dry = await runIngestion({ apply: false, limit: 1, eventId: "", freshnessHours: 6, database: DEFAULT_D1_DATABASE, remote: true }, {
    catalog: { events: [verifiedFutureEvent], artistsBySlug: new Map([["raye", "RAYE"]]) },
    now, async fetchArtistCatalog() { return { ok: true, data: [{ CurrentPrice: 52, Currency: "USD", Offers: [{ Sku: "123" }] }] }; }
  });
  assert.equal(dry.proposed_rows.length, 1); assert.equal(dry.written, 0);
  assert.equal(dry.usable, 1); assert.equal(dry.failed, 0); assert.equal(dry.stale, 0); assert.equal(dry.zero_row_reason, undefined);
  const failed = await runIngestion({ apply: false, limit: 1, eventId: "", freshnessHours: 6, database: DEFAULT_D1_DATABASE, remote: true }, {
    catalog: { events: [verifiedFutureEvent], artistsBySlug: new Map([["raye", "RAYE"]]) },
    now, async fetchArtistCatalog() { return { ok: false, reason: "temporary API failure" }; }
  });
  assert.equal(failed.failed, 1); assert.equal(failed.errors, 1); assert.equal(failed.zero_row_reason, "provider_fetch_failed");
  assert.equal(dry.checks, 1, "a completed lookup is counted as a price check");
  assert.equal(failed.checks, 0, "a failed catalog fetch records no check");
  let recorded = null;
  const applied = await runIngestion({ apply: true, limit: null, eventId: "", freshnessHours: 6, database: DEFAULT_D1_DATABASE, remote: true }, {
    catalog: { events: [verifiedFutureEvent, { ...verifiedFutureEvent, id: "event-2", vividseats_url: "https://www.vividseats.com/a-tickets/production/456" }], artistsBySlug: new Map([["raye", "RAYE"]]) },
    now, async fetchArtistCatalog() { return { ok: true, data: [{ CurrentPrice: 52, Currency: "USD", Offers: [{ Sku: "123" }] }] }; },
    async writer(rows) { return { written: rows.length }; },
    async checksWriter(checks, checkedAt) { recorded = { checks, checkedAt }; return { recorded: 0, error: "boom" }; }
  });
  assert.equal(applied.written, 1, "price rows still publish when the check write fails");
  assert.deepEqual(recorded.checks.map((c) => `${c.event_id}:${c.outcome}`), ["event-1:priced", "event-2:no_price"]);
  let conflicted = null;
  await runIngestion({ apply: true, limit: null, eventId: "", freshnessHours: 6, database: DEFAULT_D1_DATABASE, remote: true }, {
    catalog: { events: [verifiedFutureEvent], artistsBySlug: new Map([["raye", "RAYE"]]) },
    now, async fetchArtistCatalog() { return { ok: true, data: [{ CurrentPrice: 1, Currency: "USD", Offers: [{ Sku: "123" }] }, { CurrentPrice: 2, Currency: "USD", Offers: [{ Sku: "123" }] }] }; },
    async writer(rows) { return { written: rows.length }; },
    async checksWriter(checks) { conflicted = checks; return { recorded: checks.length }; }
  });
  assert.equal(conflicted[0].outcome, "unusable", "conflicting prices are unusable, never no_price");
  assert.equal(applied.checks_error, "boom");
  let incompleteChecks = null;
  const incomplete = await runIngestion({ apply: true, limit: null, eventId: "", freshnessHours: 6, database: DEFAULT_D1_DATABASE, remote: true }, {
    catalog: { events: [verifiedFutureEvent, { ...verifiedFutureEvent, id: "event-v", artist_slug: "valley", vividseats_url: "https://www.vividseats.com/v-tickets/production/789" }], artistsBySlug: new Map([["raye", "RAYE"], ["valley", "Valley"]]) },
    now, async fetchArtistCatalog(name) { return name === "Valley" ? { ok: false, incomplete: true, reason: "catalog_incomplete_pagination_cap" } : { ok: true, data: [{ CurrentPrice: 52, Currency: "USD", Offers: [{ Sku: "123" }] }] }; },
    async fetchProductionCatalog() { return { ok: false, incomplete: true, reason: "catalog_incomplete_pagination_cap" }; },
    async writer(rows) { return { written: rows.length }; },
    async checksWriter(checks) { incompleteChecks = checks; return { recorded: checks.length }; }
  });
  assert.equal(incomplete.failed, 0, "a capped catalog is not a failure");
  assert.equal(incomplete.skip_reasons.catalog_incomplete, 1);
  assert.deepEqual(incomplete.incomplete_artists, ["Valley"]);
  assert.equal(incomplete.written, 1, "other artists still price");
  assert.deepEqual(incompleteChecks.map((c) => c.event_id), ["event-1"], "a capped catalog records no no_price check");
  const capped = await fetchArtistCatalog("Valley", { IMPACT_ACCOUNT_SID: "sid", IMPACT_AUTH_TOKEN: "tok" }, async () => ({ ok: true, status: 200, json: async () => ({ Results: Array.from({ length: PAGE_SIZE }, () => ({})), "@total": PAGE_SIZE * (MAX_PAGES + 1) }) }));
  assert.equal(capped.ok, false); assert.equal(capped.incomplete, true);
  // The workflow tees stdout into a JSON file before parsing its summary.
  // Both warning paths must leave that file parseable, even on a partial run.
  const output = [], warnings = [];
  const warned = { ...incomplete, checks_error: "D1 check write\nfailed" };
  writeSummary(warned, true, { log: (line) => output.push(line), error: (line) => warnings.push(line) });
  assert.deepEqual(JSON.parse(output.join("\n")), warned);
  assert.equal(warnings.length, 2);
  assert.match(warnings[0], /::warning::.*D1 check write failed/);
  assert.match(warnings[1], /::warning::.*Valley/);
  const cleanWarnings = [];
  writeSummary(dry, true, { log() {}, error: (line) => cleanWarnings.push(line) });
  assert.deepEqual(cleanWarnings, []);
  assert.equal(new URL(marketplaceProductsUrl({ accountSid: "sid", productionId: "123", page: 1, env: {} })).searchParams.get("Query"), "Sku='123'");
  assert.throws(() => marketplaceProductsUrl({ accountSid: "sid", productionId: "123' OR 1=1", page: 1, env: {} }), /Invalid Vivid Seats production ID/);
  const queries = [];
  let fallbackChecks;
  const rescued = await runIngestion({ apply: true, freshnessHours: 24 }, {
    catalog: { events: ["123", "456", "789", "999"].map((id) => ({ ...verifiedFutureEvent, id: `e-${id}`, vividseats_url: `https://www.vividseats.com/v-tickets/production/${id}` })), artistsBySlug: new Map([["raye", "Valley"]]) },
    now, env: { IMPACT_ACCOUNT_SID: "sid", IMPACT_AUTH_TOKEN: "tok" },
    async fetchImpl(url) {
      const query = new URL(url).searchParams.get("Query"); queries.push(query);
      const offer = (id, price) => ({ CurrentPrice: price, Currency: "USD", Offers: [{ Sku: id }] });
      if (query === "Sku='999'") return { ok: false, status: 403 };
      const Results = query.startsWith("Name=") ? Array.from({ length: PAGE_SIZE }, () => ({}))
        : query === "Sku='123'" ? [offer("123", 52)]
        : query === "Sku='456'" ? [offer("456", 54), offer("456", 55)]
        : [offer("000", 60)];
      return { ok: true, status: 200, json: async () => ({ Results }) };
    },
    async writer(rows) { return { written: rows.length }; },
    async checksWriter(checks) { fallbackChecks = checks; return { recorded: checks.length }; }
  });
  assert.equal(queries.filter((query) => query.startsWith("Name=")).length, MAX_PAGES);
  assert.deepEqual(queries.filter((query) => query.startsWith("Sku=")), ["Sku='123'", "Sku='456'", "Sku='789'", "Sku='999'"]);
  assert.deepEqual(rescued.proposed_rows.map((row) => row.event_id), ["e-123"]);
  assert.equal(rescued.written, 1);
  assert.deepEqual(fallbackChecks.map((row) => `${row.event_id}:${row.outcome}`), ["e-123:priced", "e-456:unusable", "e-789:no_price"]);
  assert.equal(rescued.failed, 1, "an exact-query refusal is not absence evidence");
  assert.deepEqual(rescued.incomplete_artists, [], "completed exact queries supersede the broad-query cap");
  return { ok: true, tests: 57 };
}
function printSummary(summary) {
  console.log(`Vivid Seats Impact price snapshot ${summary.mode} summary:`);
  for (const key of ["scanned", "eligible", "fetched", "usable", "written", "skipped", "stale", "failed", "errors"]) console.log(`- ${key}: ${summary[key]}`);
  if (summary.zero_row_reason) console.log(`- zero-row reason: ${summary.zero_row_reason}`);
  if (Object.keys(summary.skip_reasons).length) console.log(`- skip reasons: ${JSON.stringify(summary.skip_reasons)}`);
  for (const row of summary.proposed_rows) console.log(JSON.stringify(row));
  for (const error of summary.error_details.slice(0, 20)) console.log(JSON.stringify(error));
}
function writeSummary(summary, json, logger = console) {
  if (json) logger.log(JSON.stringify(summary, null, 2)); else printSummary(summary);
  // Actions annotations go to stderr so --json stdout stays one JSON document.
  if (summary.checks_error) logger.error(`::warning::vivid-seats price-check record not written: ${summary.checks_error.replace(/\s+/g, " ")}`);
  if (summary.incomplete_artists.length) logger.error(`::warning::Vivid Seats catalog exceeded the pagination cap (not priced): ${summary.incomplete_artists.join(", ")}`);
}
async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) return console.log(usage());
  if (options.selfTest) { const result = await selfTest(); return console.log(`Vivid Seats Impact price snapshot self-test passed (${result.tests} checks).`); }
  const summary = await runIngestion(options);
  writeSummary(summary, options.json);
  if (failuresAreUnhealthy(summary) || summary.timing_capture_status === "failed" || (options.apply && !options.withinHours && summary.priceable > 0 && summary.usable === 0)) process.exitCode = 1;
}
if (import.meta.url === `file://${process.argv[1]}`) main().catch((error) => { console.error(redact(error.stack || error.message || error)); process.exitCode = 1; });
export { APPROVED_SOURCE, buildHistoryInsertSql, buildSnapshotRow, buildUpsertSql, impactCredentials, marketplaceProductsUrl, pricesForProduction, runIngestion, selectEligibleEvents, vividProductionId };
