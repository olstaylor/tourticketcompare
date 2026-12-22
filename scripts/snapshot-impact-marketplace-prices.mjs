#!/usr/bin/env node

import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import {
  CATALOG_PROXY_REJECTION_HINT,
  PROVIDERS,
  catalogItems,
  catalogItemsUrl,
  catalogProxyHeaders,
  clean,
  impactCredentials,
  isCatalogProxyRejection,
  productCandidates,
  providerConfig
} from "./lib/impact-marketplace-providers.mjs";
import { loadFeed } from "./lib/impact-feed.mjs";
import { historySupportsEventDate } from "./lib/pricing-schema.mjs";

import { buildPriceChecksSql } from "./lib/price-checks.mjs";
import { buildPriceTimingSql, timingObservation } from "./lib/price-timing-capture.mjs";
import { priorityCandidates, readPriorityRows, readPriceChecks } from "./lib/show-priority-store.mjs";
import { failuresAreUnhealthy } from "./lib/snapshot-failure-gate.mjs";

const execFileAsync = promisify(execFile);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const EVENTS_PATH = path.join(ROOT, "public", "data", "events.json");
const ARTISTS_PATH = path.join(ROOT, "public", "data", "artists.json");
const PAGE_SIZE = 100;
const MAX_PAGES = 5;
// Snapshot expiry window. Must stay strictly larger than the *actual* interval
// between scheduled runs or prices blink out between them: the display gate
// hides any row past expires_at. It is also the cap on how stale a displayed
// price can get, so it should not be widened beyond the resilience it buys.
//
// Sized for graceful degradation, not just for the cron (owner-directed
// 2026-09-08). The earlier windows were set just wide enough to bridge the gap
// between runs, which meant any scheduling failure long enough to outlive them
// blanked every price on the site — as happened this day, when this lane last
// ran at 04:38Z, its rows expired at 10:38Z, and every TicketNetwork and
// StubHub International price vanished while the workflow still showed green.
// 24h inverts that: a whole day of missed runs leaves the last known price on
// the card instead of an empty board, so a scheduling problem degrades into
// slightly older prices rather than into no prices at all.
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
// A stalled Impact request used to hang the whole job until the workflow
// timeout (up to an hour of billed Actions minutes). Bound every request and
// retry transient failures a couple of times so a slow catalog fails in
// seconds, not minutes.
const REQUEST_TIMEOUT_MS = 15000;
const MAX_ATTEMPTS = 3;
// Consecutive rate-limited lookups after which a lane stops and defers the rest.
const RATE_LIMIT_BREAKER = 10;
const RETRY_BACKOFF_MS = 500;

// Every lane in the scheduled matrix writes to the same D1 database, and D1
// admits one import at a time: the second lane to reach `d1 execute --file` is
// refused outright with "Currently processing a long-running import". On
// 2026-09-18 the 11:17Z tick lost that race and the ticketnetwork lane went red
// having priced its whole roster correctly.
//
// The refusal is pure contention, and D1 declines to *start* the import, so
// nothing was applied and re-running the identical file is not a partial
// double-write. The backoff is seconds rather than the sub-second one a flaky
// HTTP request wants, because what it waits out is a sibling lane's import.
const D1_MAX_ATTEMPTS = 5;
const D1_RETRY_BACKOFF_MS = 3000;

// The scheduled job has a 10-minute cap, and a run that hits it is *cancelled*
// with no output, so nothing says which step stalled. Five ticketnetwork runs
// were cancelled that way between 2026-09-27 and 2026-09-30 while a normal run
// takes ~5 minutes. Events are fetched one at a time, so a slow proxy (see the
// CPU-limit incident above) can stretch 200 lookups past the cap. Stop
// fetching at FETCH_DEADLINE_MS and write what was collected; the events not
// reached are reported as `deferred`, not `failed`, because nothing was wrong
// with them and the next hourly run picks them up. Each wrangler call is also
// bounded, so a stuck D1 import fails with a named error before the cap.
const FETCH_DEADLINE_MS = 6 * 60 * 1000;
const FETCH_CONCURRENCY = Math.max(1, Number(process.env.IMPACT_FETCH_CONCURRENCY) || 5);
const D1_EXEC_TIMEOUT_MS = 90 * 1000;

async function d1ExecuteFile(exec, options, file) {
  try {
    await exec("npx", ["wrangler", "d1", "execute", options.database, options.remote ? "--remote" : "--local", "--file", file], { cwd: ROOT, maxBuffer: 10 * 1024 * 1024, timeout: D1_EXEC_TIMEOUT_MS, killSignal: "SIGKILL" });
  } catch (error) {
    if (error?.killed) throw Object.assign(new Error(`wrangler d1 execute did not finish within ${D1_EXEC_TIMEOUT_MS / 1000}s and was killed`), { stderr: error.stderr, stdout: error.stdout });
    throw error;
  }
}

function isRetriableD1WriteError(error) {
  return /processing a long-running import/i.test(`${error?.message || ""}\n${error?.stderr || ""}\n${error?.stdout || ""}`);
}

// A 429 or a 5xx is the origin declining to answer right now. That is the same
// class of non-answer as a dropped connection or a timeout, so it belongs on
// the same retry path — but until 2026-09-16 only a *thrown* error reached it.
// A refusal arrives as a resolved response, so it returned on the first
// attempt and MAX_ATTEMPTS never applied to it.
//
// These requests go through the production Pages Function named by
// IMPACT_CATALOG_PROXY_URL, and production has an open intermittent CPU-limit
// incident (docs/OPERATIONS.md -> Known incidents) that answers 503. One such
// 503, on one event out of the roster, was counted as a failed fetch, and
// `failed > 0` fails the whole lane: the 2026-09-16 00:22Z run wrote 30 good
// stubhub-international rows, priced every other event it asked about, and
// still went red on a single refusal. The sibling probe in
// scripts/check-price-snapshot-freshness.mjs was hardened against the same
// incident on 2026-09-13; this is that contract, applied per event.
//
// Retrying a refusal does not weaken the gate. A deterministic status is still
// a verdict on the first attempt — including the token-gated 404 that
// isCatalogProxyRejection reports — and a refusal that survives every attempt
// is returned as it stands, so it still counts as a failure and still reds the
// run. What changes is only that a blip no longer speaks for the lane.
// 424 is the catalog proxy's "upstream failed" status (it replaced 502, which Cloudflare masks).
function isRetriableCatalogStatus(status) {
  // 429 is deliberately not retried here: Impact's quota does not clear in
  // 500ms, and retrying every refused lookup tripled the request volume while
  // the lane was rate-limited (2026-12-04). run() stops the lane instead.
  return status === 424 || (status >= 500 && status <= 599);
}

async function fetchWithTimeout(url, init = {}, fetchImpl = globalThis.fetch, sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))) {
  let lastError;
  let lastResponse;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const response = await fetchImpl(url, { ...init, signal: controller.signal });
      if (response.ok || !isRetriableCatalogStatus(response.status)) return response;
      lastResponse = response;
      lastError = null;
    } catch (error) {
      lastResponse = null;
      lastError = error?.name === "AbortError" ? new Error(`request timed out after ${REQUEST_TIMEOUT_MS}ms`) : error;
    } finally {
      clearTimeout(timer);
    }
    if (attempt < MAX_ATTEMPTS) await sleep(RETRY_BACKOFF_MS * attempt);
  }
  // A refusal that never cleared is reported as the refusal it was, so the
  // caller still names the real status rather than a synthetic transport error.
  if (lastResponse) return lastResponse;
  throw lastError;
}

// Lookups per lane per run. The :47 pass over shows inside 48h is the small
// one. Override with IMPACT_MAX_LOOKUPS_PER_RUN once Impact states its limit.
//
// Impact's Catalogs quota is 3,600 requests/hour shared by every catalog and
// cannot be raised (Impact support, 2026-12-21). Per hour one lane run costs its
// budget and the :47 pass costs its own: 2 lanes x (700 + 250) = 1,900, plus the
// ~250 event-link sync calls, leaves ~1,400 for manual and push-triggered runs.
// QUOTA_RESERVE is the floor a lane honours from Impact's RateLimit-Remaining
// header: at or below it the lane stops (deferred, not failed).
const DEFAULT_LOOKUP_BUDGET = 700;
const DEFAULT_WITHIN_HOURS_LOOKUP_BUDGET = 250;
const QUOTA_RESERVE = 400;
const FEED_MAX_AGE_HOURS = 3;
function readRateLimit(response) {
  const num = (name) => {
    const value = String(response?.headers?.get?.(name) ?? "").trim();
    return /^\d{1,6}$/.test(value) ? Number(value) : null;
  };
  return { remaining: num("ratelimit-remaining"), retryAfter: num("retry-after") };
}
function lookupBudget(options, env = process.env) {
  if (options.maxLookups) return options.maxLookups;
  const configured = Number(env?.IMPACT_MAX_LOOKUPS_PER_RUN);
  if (Number.isInteger(configured) && configured >= 1) return configured;
  return options.withinHours ? DEFAULT_WITHIN_HOURS_LOOKUP_BUDGET : DEFAULT_LOOKUP_BUDGET;
}

function parseArgs(argv) {
  const options = { provider: "", apply: false, selfTest: false, limit: null, eventId: "", freshnessHours: DEFAULT_FRESHNESS_HOURS, database: "tourticketcompare-demand", remote: true, json: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--apply") options.apply = true;
    else if (arg === "--self-test") options.selfTest = true;
    else if (arg === "--local") options.remote = false;
    else if (arg === "--json") options.json = true;
    else if (arg === "--priority") options.priority = true;
    else if (arg === "-h" || arg === "--help") options.help = true;
    else if (["--provider", "--feed", "--limit", "--event-id", "--freshness-hours", "--database", "--within-hours"].includes(arg)) {
      const value = argv[++i];
      if (!value || value.startsWith("--")) throw new Error(`${arg} requires a value`);
      if (arg === "--provider") options.provider = clean(value, 80).toLowerCase();
      if (arg === "--feed") options.feed = clean(value, 500);
      if (arg === "--event-id") options.eventId = clean(value, 255);
      if (arg === "--database") options.database = clean(value, 255);
      if (arg === "--within-hours") { const n = Number(value); if (!Number.isFinite(n) || n <= 0 || n > 48) throw new Error("--within-hours must be > 0 and <= 48"); options.withinHours = n; }
      if (arg === "--limit") { const n = Number(value); if (!Number.isInteger(n) || n < 1) throw new Error("--limit must be positive"); options.limit = n; }
      if (arg === "--freshness-hours") { const n = Number(value); if (!Number.isFinite(n) || n <= 0 || n > 24) throw new Error("--freshness-hours must be > 0 and <= 24"); options.freshnessHours = n; }
    } else throw new Error(`Unknown option: ${arg}`);
  }
  return options;
}

function selectEligible(events, artists, config, options, now = new Date()) {
  const names = new Map(artists.map((artist) => [clean(artist.slug, 120), clean(artist.name, 200)]));
  const rows = [];
  for (const event of priorityCandidates(events, options, now)) {
    const id = clean(event?.id, 255);
    if (options.eventId && id !== options.eventId) continue;
    const link = event?.provider_links?.[config.linkKey];
    const externalId = clean(link?.event_id, 255);
    const artistName = clean(event?.artist_name || names.get(clean(event?.artist_slug, 120)), 200);
    const date = Date.parse(clean(event?.datetime_iso || event?.dateTimeISO, 100));
    if (!id || !externalId || link?.verified !== true || !artistName || artistName.includes("'") || !Number.isFinite(date) || date < now.getTime() - 86400000) continue;
    rows.push({ event, id, externalId, artistName });
    if (options.limit != null && rows.length >= options.limit) break;
  }
  return rows;
}

async function fetchArtistCatalog(config, artistName, env = process.env, fetchImpl = globalThis.fetch, sleep) {
  const { accountSid, authToken, programId } = impactCredentials(config, env);
  const authorization = accountSid && authToken
    ? `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString("base64")}`
    : "";
  const candidates = [];
  let rateLimit = { remaining: null, retryAfter: null };
  try {
    for (let page = 1; page <= MAX_PAGES; page += 1) {
      const response = await fetchWithTimeout(catalogItemsUrl(config, artistName, page, env, PAGE_SIZE), {
        headers: {
          Accept: "application/json",
          ...(authorization ? { Authorization: authorization } : {}),
          ...catalogProxyHeaders(env)
        }
      }, fetchImpl, sleep);
      rateLimit = readRateLimit(response);
      // Every failed fetch here already sets a non-zero exit via summary.failed,
      // so this only has to name the cause rather than change the outcome.
      if (!response.ok) {
        if (isCatalogProxyRejection(response.status, env)) {
          return { ok: false, reason: `Impact Catalogs returned HTTP 404 — ${CATALOG_PROXY_REJECTION_HINT}` };
        }
        // The Pages proxy maps upstream refusals and transport errors to 502.
        // Keep its bounded status fields so an outage can be distinguished
        // from quota or configuration failures. Never log its free-form body,
        // message, URLs or headers, which may contain credentials.
        let detail = "";
        if (env?.IMPACT_CATALOG_PROXY_URL) {
          try {
            const body = await response.json();
            const statuses = new Set(["invalid_credentials", "missing_scope_or_approval", "request_rejected", "request_failed", "unexpected_response", "missing_credentials"]);
            const status = statuses.has(body?.status) ? body.status : "";
            const upstream = Number.isInteger(body?.httpStatus) && body.httpStatus >= 100 && body.httpStatus <= 599
              ? `upstream HTTP ${body.httpStatus}` : "";
            const parts = [status, upstream].filter(Boolean);
            if (parts.length) detail = ` (${parts.join(", ")})`;
            else if (body && typeof body === "object") {
              // JSON the proxy would not have produced: name its shape with
              // only key names and short code-like values, never free text.
              const keys = Object.keys(body).filter((key) => /^[A-Za-z_]{1,30}$/.test(key)).slice(0, 8);
              // error_code/error_name/error_category/title are the fields of a
              // Cloudflare platform error (RFC 9457 JSON), seen on 2026-12-04.
              const codes = ["status", "code", "error", "error_code", "error_name", "error_category", "title"]
                .map((key) => (["string", "number"].includes(typeof body[key]) && /^[A-Za-z0-9_. -]{1,40}$/.test(String(body[key])) && !String(body[key]).includes(env.IMPACT_CATALOG_PROXY_TOKEN || "\u0000") ? `${key}=${body[key]}` : ""))
                .filter(Boolean);
              detail = ` (unrecognised JSON body: keys ${keys.join("/") || "none"}${codes.length ? `; ${codes.join(", ")}` : ""})`;
            }
          } catch {
            // The proxy always answers 502 with JSON, so a body that is not
            // JSON came from a gateway in front of it (Cloudflare edge or
            // runtime), not from impact.com. Say so, with only bounded,
            // non-secret header fields, so an outage can be attributed.
            const type = String(response.headers?.get?.("content-type") || "").split(";")[0].trim().slice(0, 40);
            const server = String(response.headers?.get?.("server") || "").slice(0, 40);
            const marks = [type && `content-type ${type}`, server && `server ${server}`].filter(Boolean);
            detail = ` (non-JSON gateway response${marks.length ? `: ${marks.join(", ")}` : ""})`;
          }
        }
        return { ok: false, reason: `Impact Catalogs returned HTTP ${response.status}${detail}`, rateLimit };
      }
      const payload = await response.json();
      const items = catalogItems(payload);
      if (!items) return { ok: false, reason: "Impact response had no Items array" };
      for (const item of items) candidates.push(...productCandidates(config, item, programId));
      const total = Number(payload?.["@total"] ?? payload?.Total ?? payload?.total);
      if (items.length < PAGE_SIZE || (Number.isFinite(total) && page * PAGE_SIZE >= total)) return { ok: true, candidates, rateLimit };
    }
    return { ok: false, reason: "Impact catalog exceeded pagination cap", rateLimit };
  } catch (error) {
    // Turn a network/timeout failure into a counted per-event error so the run
    // finishes fast and the health gate still fails on failed > 0.
    return { ok: false, reason: `Impact catalog request failed: ${error?.message || error}` };
  }
}

// Write-side twin of MIN_PLAUSIBLE_LISTED_PRICE in functions/api/shows.js. The
// display gate is the load-bearing one — it fails closed on rows already in
// D1 — but without this the writer keeps refreshing implausible rows every
// eight hours and the cache accumulates data no page can ever show. Keep the
// two values in step; the reasoning is documented at the shows.js definition.
const MIN_PLAUSIBLE_LISTED_PRICE = 10;

function exactPrice(candidates, externalId) {
  const matches = candidates.filter(
    (candidate) =>
      candidate.externalId === externalId &&
      candidate.price != null &&
      candidate.price >= MIN_PLAUSIBLE_LISTED_PRICE &&
      candidate.currency
  );
  const distinct = new Map(matches.map((candidate) => [`${candidate.currency}:${candidate.price}`, candidate]));
  if (distinct.size !== 1) return null;
  return [...distinct.values()][0];
}

// Why exactPrice() returned nothing, for the price-check record: only a lookup
// with no priced candidate for this exact event is "no_price". Conflicting
// prices or rows under the floor are "unusable" — the provider did list a
// price, so the router must not say it listed none.
function checkOutcome(candidates, externalId, price) {
  if (price) return "priced";
  const priced = candidates.some((candidate) => candidate.externalId === externalId && candidate.price != null);
  return priced ? "unusable" : "no_price";
}

function buildRow(config, item, price, now, freshnessHours) {
  return {
    id: `${config.slug}:${item.id}`,
    artist_slug: clean(item.event?.artist_slug, 120),
    event_id: item.id,
    provider: config.slug,
    low_price: price.price,
    avg_price: null,
    high_price: null,
    currency: price.currency,
    inventory_count: price.inventoryCount,
    verified_at: now.toISOString(),
    expires_at: new Date(now.getTime() + freshnessHours * 3600000).toISOString(),
    source: config.priceSource,
    // Venue-local event datetime, denormalised onto the history row (migration
    // 0012). Write time is the only moment it is reliably known: history rows
    // outlive the events.json records they point at, and once that record is
    // gone the observation cannot be placed against its own concert date.
    // Null when the event carries no date — never guessed.
    event_date: clean(item.event?.datetime_iso, 64) || null
  };
}

function sqlLiteral(value) {
  if (value == null) return "NULL";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "NULL";
  return `'${String(value).replaceAll("'", "''")}'`;
}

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
  // Preserve every observed price change, but do not turn unchanged polling
  // into a new history row. The cache upsert above still refreshes on every
  // verified run, so visitor-facing price freshness is unchanged.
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

function buildSql(rows, includeEventDate = true) {
  return ["-- Generated by snapshot-impact-marketplace-prices.mjs", "-- Cache upserts + append-only history inserts; no destructive deletes.", ...rows.map((row) => `INSERT INTO provider_pricing_cache (id, artist_slug, event_id, provider, low_price, avg_price, high_price, currency, inventory_count, verified_at, expires_at, source, updated_at)
VALUES (${[row.id, row.artist_slug, row.event_id, row.provider, row.low_price, row.avg_price, row.high_price, row.currency, row.inventory_count, row.verified_at, row.expires_at, row.source].map(sqlLiteral).join(", ")}, CURRENT_TIMESTAMP)
ON CONFLICT(event_id, provider) DO UPDATE SET artist_slug=excluded.artist_slug, low_price=excluded.low_price, avg_price=excluded.avg_price, high_price=excluded.high_price, currency=excluded.currency, inventory_count=excluded.inventory_count, verified_at=excluded.verified_at, expires_at=excluded.expires_at, source=excluded.source, updated_at=CURRENT_TIMESTAMP;`),
  ...rows.map((row) => buildHistoryInsertSql(row, includeEventDate)), ""].join("\n");
}

async function writeRows(rows, options, deps = {}) {
  if (!rows.length) return 0;
  const exec = deps.execFile || execFileAsync;
  const sleep = deps.sleep || ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  // Emit the column set this database actually has. Migration 0012 is applied
  // by hand, so code and schema disagree for some window in whichever direction
  // the operator picks; a price write must survive both.
  const includeEventDate = "includeEventDate" in deps ? deps.includeEventDate : await historySupportsEventDate(options);
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "ttc-impact-marketplace-"));
  const file = path.join(dir, "upsert.sql");
  try {
    await fs.writeFile(file, buildSql(rows, includeEventDate));
    for (let attempt = 1; ; attempt += 1) {
      try {
        await d1ExecuteFile(exec, options, file);
        return rows.length;
      } catch (error) {
        // Contention is the only retriable write failure. A rejected schema, a
        // bad credential or malformed SQL is a real verdict on the first
        // attempt and still reds the lane.
        if (attempt >= D1_MAX_ATTEMPTS || !isRetriableD1WriteError(error)) throw error;
        await sleep(D1_RETRY_BACKOFF_MS * attempt);
      }
    }
  } finally { await fs.rm(dir, { recursive: true, force: true }); }
}

// Record every completed lookup in provider_price_checks (scripts/lib/price-checks.mjs).
// Written in its own execute, after the price rows. Check/timing failures cannot
// stop prices publishing, but the CLI fails the collection run after reporting
// them so missing analytical evidence is visible to operators.
async function writePriceChecks(checks, checkedAt, options, deps = {}, timingContext) {
  const sql = [buildPriceChecksSql(checks, checkedAt), timingContext ? buildPriceTimingSql(timingContext) : ""].join("\n").trim();
  if (!sql) return { recorded: 0 };
  const exec = deps.execFile || execFileAsync;
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "ttc-impact-price-checks-"));
  const file = path.join(dir, "price-checks.sql");
  const sleep = deps.sleep || ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  try {
    await fs.writeFile(file, sql);
    // Same contention retry as writeRows(): the TicketNetwork and StubHub
    // International lanes import into one D1 concurrently.
    for (let attempt = 1; ; attempt += 1) {
      try {
        await d1ExecuteFile(exec, options, file);
        return { recorded: checks.length };
      } catch (error) {
        if (attempt >= D1_MAX_ATTEMPTS || !isRetriableD1WriteError(error)) throw error;
        await sleep(D1_RETRY_BACKOFF_MS * attempt);
      }
    }
  } catch (error) {
    return { recorded: 0, error: String(error?.stderr || error?.message || error).slice(0, 300) };
  } finally { await fs.rm(dir, { recursive: true, force: true }); }
}

async function run(options, deps = {}) {
  const config = providerConfig(options.provider);
  if (!config) throw new Error(`--provider must be one of: ${Object.keys(PROVIDERS).join(", ")}`);
  const [events, artists] = deps.data || await Promise.all([EVENTS_PATH, ARTISTS_PATH].map(async (file) => JSON.parse(await fs.readFile(file, "utf8"))));
  const now = deps.now || new Date();
  if (options.priority && !options.priorityIds) {
    const rows = await (deps.readPriority ? deps.readPriority(options) : readPriorityRows({ database: options.database, remote: options.remote }));
    options = { ...options, priorityIds: rows.map((row) => clean(row.event_id, 255)) };
  }
  if (options.priority && !options.withinHours && !options.priceChecks) {
    options = { ...options, priceChecks: await (deps.readPriceChecks || readPriceChecks)({
      provider: config.slug, database: options.database, remote: options.remote
    }) };
  }
  const eligible = selectEligible(events, artists, config, options, now);
  // Impact's Catalogs quota is shared by both lanes and runs out well below
  // the roster size (about 1,450 lookups per lane per window on 2026-12-04,
  // against 3,557 + 1,877 events). Look up a bounded slice per run instead of
  // running into HTTP 429. Selection order is already priority shows first,
  // then least recently checked, so the slice rotates through the roster and
  // an event not reached now goes first next time.
  const budget = options.eventId || options.feedMode ? Infinity : lookupBudget(options, deps.env || process.env);
  const selected = eligible.slice(0, budget);
  if (selected.length < eligible.length) console.error(`::notice::${config.slug}: lookup budget ${budget} per run; ${eligible.length - selected.length} of ${eligible.length} eligible events wait for a later run`);
  const rows = [];
  const checks = [];
  const timingObservations = [];
  const errors = [];
  let fetched = 0;
  let deferred = 0;
  let consecutiveRateLimited = 0;
  let rateLimited = false;
  let quotaRemaining = null;
  let hardLimited = false;
  let quotaDeferred = false;
  const clock = deps.clock || Date.now;
  const startedAt = clock();
  const deadlineMs = deps.fetchDeadlineMs ?? FETCH_DEADLINE_MS;
  // Lookups run FETCH_CONCURRENCY at a time. One at a time (~1.7s each) a
  // 6-minute run reached only ~200 of ~3,500 priced dates, so the rest aged past
  // the 12h label between runs (2026-11-27: 44% of prices stale with every job
  // green). Results are applied in roster order, so output stays deterministic.
  const concurrency = Math.max(1, Math.floor(deps.concurrency ?? FETCH_CONCURRENCY));
  for (let index = 0; index < selected.length; index += concurrency) {
    if (clock() - startedAt > deadlineMs) {
      deferred = selected.length - index;
      console.error(`::warning::${config.slug}: fetch deadline of ${Math.round(deadlineMs / 1000)}s reached after ${index} of ${selected.length} events; ${deferred} deferred to the next run`);
      break;
    }
    if (quotaRemaining !== null && quotaRemaining <= QUOTA_RESERVE && !hardLimited && consecutiveRateLimited < RATE_LIMIT_BREAKER) {
      deferred = selected.length - index;
      quotaDeferred = true;
      console.error(`::notice::${config.slug}: Impact reports ${quotaRemaining} Catalogs requests left this hour (reserve ${QUOTA_RESERVE}); stopping after ${index} of ${selected.length} events, ${deferred} deferred to the next run`);
      break;
    }
    if (consecutiveRateLimited >= RATE_LIMIT_BREAKER || hardLimited) {
      deferred = selected.length - index;
      rateLimited = true;
      console.error(`::warning::${config.slug}: Impact rate limit (HTTP 429) on ${consecutiveRateLimited} lookups in a row; stopping after ${index} of ${selected.length} events, ${deferred} deferred to the next run`);
      break;
    }
    const batch = selected.slice(index, index + concurrency);
    // Query by the already-verified provider event ID, not by artist name.
    // This keeps every cache row tied to one exact catalog record and avoids
    // broad artist-keyword pagination (for example, "Harry Styles").
    const catalogs = await Promise.all(batch.map((item) => deps.fetchArtistCatalog
      ? deps.fetchArtistCatalog(config, item.externalId)
      : fetchArtistCatalog(config, item.externalId, deps.env, deps.fetchImpl, deps.sleep)));
    for (const [offset, item] of batch.entries()) {
      const catalog = catalogs[offset];
      const capturedAt = deps.now || new Date();
      const limit = catalog.rateLimit;
      if (limit?.remaining !== null && limit?.remaining !== undefined) quotaRemaining = quotaRemaining === null ? limit.remaining : Math.min(quotaRemaining, limit.remaining);
      // A 429 that names Retry-After is Impact telling us to stop: the quota
      // window does not clear in-run, so end the lane now rather than after 10.
      if (!catalog.ok && /HTTP 429\b/.test(catalog.reason || "") && limit?.retryAfter) { hardLimited = true; rateLimited = true; }
      if (!catalog.ok) {
        consecutiveRateLimited = /HTTP 429\b/.test(catalog.reason || "") ? consecutiveRateLimited + 1 : 0;
        timingObservations.push(timingObservation(item.event, config.slug, item.externalId, "failed", capturedAt));
        errors.push({ event_id: item.id, reason: catalog.reason });
        continue;
      }
      fetched += 1;
      consecutiveRateLimited = 0;
      const price = exactPrice(catalog.candidates, item.externalId);
      timingObservations.push(timingObservation(item.event, config.slug, item.externalId, checkOutcome(catalog.candidates, item.externalId, price), capturedAt, price));
      if (price) rows.push(buildRow(config, item, price, capturedAt, options.freshnessHours));
      checks.push({ event_id: item.id, provider: config.slug, outcome: checkOutcome(catalog.candidates, item.externalId, price) });
    }
  }
  const written = options.apply ? await (deps.writer ? deps.writer(rows, options) : writeRows(rows, options, deps)) : 0;
  const timingContext = { events, observations: timingObservations, metadataAt: now.toISOString() };
  const checkResult = options.apply
    ? await (deps.checksWriter ? deps.checksWriter(checks, now.toISOString(), options, timingContext) : writePriceChecks(checks, now.toISOString(), options, deps, timingContext))
    : { recorded: 0 };
  return {
    provider: config.slug, mode: options.apply ? "apply" : "dry-run", eligible: selected.length,
    ...(rateLimited ? { rate_limited: true } : {}),
    ...(quotaDeferred ? { quota_deferred: true } : {}),
    fetched, usable: rows.length, written, skipped: selected.length - rows.length - deferred, deferred, failed: errors.length,
    checks: checks.length, checks_recorded: checkResult.recorded, ...(checkResult.error ? { checks_error: checkResult.error } : {}),
    timing_attempts: timingObservations.length, timing_capture_status: options.apply ? (checkResult.error ? "failed" : "imported") : "dry-run",
    zero_row_reason: selected.length === 0 ? "no_eligible_verified_events" : rows.length === 0 ? (errors.length ? "provider_fetch_failed" : "no_exact_current_prices") : undefined,
    proposed_rows: rows.map(({ id, ...row }) => row), errors
  };
}

async function selfTest() {
  const config = providerConfig("ticket-liquidator");
  const events = [{ id: "e1", artist_slug: "raye", artist_name: "RAYE", datetime_iso: "2027-07-09T19:00:00Z", ticketliquidator_url: "https://ticketliquidator.com/tickets/raye/e1", provider_links: { "ticket-liquidator": { verified: true, event_id: "tl-1" } } }];
  const candidate = { externalId: "tl-1", price: 60, currency: "GBP", inventoryCount: 4 };
  assert.equal(selectEligible(events, [], config, { eventId: "", limit: null }, new Date("2026-07-13T00:00:00Z")).length, 1);
  assert.equal(exactPrice([candidate], "tl-1")?.price, 60);
  assert.equal(exactPrice([{ ...candidate, price: 60 }, { ...candidate, price: 61 }], "tl-1"), null);
  // Sanity floor: a catalog row below MIN_PLAUSIBLE_LISTED_PRICE is a fee /
  // parking / placeholder artefact, not a ticket price. 3.80 is the real
  // StubHub International value that reached production on the JAY-Z
  // Tottenham Hotspur Stadium event.
  assert.equal(exactPrice([{ ...candidate, price: 3.8 }], "tl-1"), null);
  assert.equal(exactPrice([{ ...candidate, price: 0 }], "tl-1"), null);
  assert.equal(exactPrice([{ ...candidate, price: MIN_PLAUSIBLE_LISTED_PRICE }], "tl-1")?.price, MIN_PLAUSIBLE_LISTED_PRICE);
  // A rejected low row must not silently promote a different-priced sibling
  // into the "exactly one distinct price" slot.
  assert.equal(exactPrice([{ ...candidate, price: 3.8 }, { ...candidate, price: 60 }], "tl-1")?.price, 60);
  const summary = await run({ provider: "ticket-liquidator", apply: false, eventId: "", limit: null, freshnessHours: 6, database: "x", remote: true }, {
    data: [events, []], now: new Date("2026-07-13T00:00:00Z"),
    async fetchArtistCatalog() { return { ok: true, candidates: [candidate] }; }
  });
  assert.equal(summary.usable, 1);
  assert.equal(summary.checks, 1, "a completed lookup is counted as a price check");

  // Apply mode records every completed lookup, priced or not, and a failing
  // check write cannot block the price rows; its error is reported afterwards.
  let recordedChecks = null;
  const applied = await run({ provider: "ticket-liquidator", apply: true, eventId: "", limit: null, freshnessHours: 6, database: "x", remote: true }, {
    data: [[...events, { ...events[0], id: "e2", provider_links: { "ticket-liquidator": { verified: true, event_id: "tl-2" } } }], []],
    now: new Date("2026-07-13T00:00:00Z"),
    async fetchArtistCatalog() { return { ok: true, candidates: [candidate] }; },
    async writer(rows) { return rows.length; },
    async checksWriter(checks, checkedAt) { recordedChecks = { checks, checkedAt }; return { recorded: 0, error: "boom" }; }
  });
  assert.equal(applied.written, 1, "price rows still publish when the check write fails");
  assert.deepEqual(recordedChecks.checks.map((c) => `${c.event_id}:${c.outcome}`), ["e1:priced", "e2:no_price"]);
  assert.equal(recordedChecks.checkedAt, "2026-07-13T00:00:00.000Z");
  assert.equal(applied.checks_error, "boom");
  const failedLookup = await run({ provider: "ticket-liquidator", apply: true, eventId: "", limit: null, freshnessHours: 6, database: "x", remote: true }, {
    data: [events, []], now: new Date("2026-07-13T00:00:00Z"),
    async fetchArtistCatalog() { return { ok: false, reason: "down" }; },
    async writer(rows) { return rows.length; },
    async checksWriter(checks) { return { recorded: checks.length }; }
  });
  assert.equal(failedLookup.checks, 0, "a failed lookup establishes nothing and records no check");
  let floored = null;
  await run({ provider: "ticket-liquidator", apply: true, eventId: "", limit: null, freshnessHours: 6, database: "x", remote: true }, {
    data: [events, []], now: new Date("2026-07-13T00:00:00Z"),
    async fetchArtistCatalog() { return { ok: true, candidates: [{ ...candidate, price: 3.8 }] }; },
    async writer(rows) { return rows.length; },
    async checksWriter(checks) { floored = checks; return { recorded: checks.length }; }
  });
  assert.equal(floored[0].outcome, "unusable", "a price under the floor is unusable, never no_price");
  let checkAttempts = 0;
  const checkWrite = await writePriceChecks([{ event_id: "e1", provider: "ticketnetwork", outcome: "no_price" }], "2026-07-13T00:00:00.000Z", { database: "x", remote: false }, {
    sleep: async () => {},
    async execFile() { checkAttempts += 1; if (checkAttempts < 3) throw Object.assign(new Error("Command failed"), { stderr: "Currently processing a long-running import." }); }
  });
  assert.equal(checkWrite.recorded, 1, "a contended check import is retried until it lands");

  // The retry contract for an origin refusal. A 503 that clears must not be
  // allowed to speak for the lane; a deterministic status must still be a
  // verdict on the first attempt, so the token-gated 404 keeps its own
  // reporting path; and a refusal that never clears must still fail.
  assert.equal(isRetriableCatalogStatus(503), true);
  assert.equal(isRetriableCatalogStatus(424), true);
  assert.equal(isRetriableCatalogStatus(429), false, "a rate limit does not clear in the retry backoff");
  assert.equal(isRetriableCatalogStatus(404), false);
  assert.equal(isRetriableCatalogStatus(200), false);

  // Lookup budget: a run looks up at most the budget, in selection order.
  {
    const cEvents = Array.from({ length: 30 }, (_, i) => ({ id: `c${i}`, artist_slug: "raye", artist_name: "RAYE", datetime_iso: "2027-07-09T19:00:00Z", ticketliquidator_url: `https://ticketliquidator.com/tickets/raye/c${i}`, provider_links: { "ticket-liquidator": { verified: true, event_id: `tl-c${i}` } } }));
    const seen = [];
    const budgeted = await run({ provider: "ticket-liquidator", apply: false, eventId: "", limit: null, freshnessHours: 6, database: "x", remote: true, maxLookups: 7 }, {
      data: [cEvents, []], now: new Date("2026-07-13T00:00:00Z"),
      async fetchArtistCatalog(_c, id) { seen.push(id); return { ok: true, candidates: [] }; }
    });
    assert.equal(seen.length, 7, "the budget caps lookups per run");
    assert.equal(budgeted.eligible, 7);
    assert.equal(lookupBudget({}, {}), 700);
    assert.equal(lookupBudget({ withinHours: 48 }, {}), 250);
    assert.equal(lookupBudget({}, { IMPACT_MAX_LOOKUPS_PER_RUN: "120" }), 120);
  }

  // Circuit breaker: a rate-limited lane stops and defers the rest instead of
  // hammering Impact with every remaining lookup.
  {
    const bConfig = providerConfig("ticket-liquidator");
    const bEvents = Array.from({ length: 40 }, (_, i) => ({ id: `b${i}`, artist_slug: "raye", artist_name: "RAYE", datetime_iso: "2027-07-09T19:00:00Z", ticketliquidator_url: `https://ticketliquidator.com/tickets/raye/b${i}`, provider_links: { "ticket-liquidator": { verified: true, event_id: `tl-b${i}` } } }));
    let calls = 0;
    const limited = await run({ provider: "ticket-liquidator", apply: false, eventId: "", limit: null, freshnessHours: 6, database: "x", remote: true }, {
      data: [bEvents, []], now: new Date("2026-07-13T00:00:00Z"),
      async fetchArtistCatalog() { calls += 1; return { ok: false, reason: "Impact Catalogs returned HTTP 429 (request_rejected, upstream HTTP 429)" }; }
    });
    assert.ok(calls <= 10 + FETCH_CONCURRENCY, `breaker must stop early, made ${calls} calls`);
    assert.equal(limited.deferred, 40 - calls);
    assert.equal(limited.failed, calls);
    assert.equal(limited.rate_limited, true);
  }

  // Rate-limit headers: stop at the reserve (deferred, green); stop on the
  // first 429 that carries Retry-After (red, but without 10 more refusals).
  {
    const qEvents = Array.from({ length: 40 }, (_, i) => ({ id: `q${i}`, artist_slug: "raye", artist_name: "RAYE", datetime_iso: "2027-07-09T19:00:00Z", ticketliquidator_url: `https://ticketliquidator.com/tickets/raye/q${i}`, provider_links: { "ticket-liquidator": { verified: true, event_id: `tl-q${i}` } } }));
    const base = { provider: "ticket-liquidator", apply: false, eventId: "", limit: null, freshnessHours: 6, database: "x", remote: true };
    let calls = 0;
    const nearQuota = await run(base, { data: [qEvents, []], now: new Date("2026-07-13T00:00:00Z"),
      async fetchArtistCatalog() { calls += 1; return { ok: true, candidates: [], rateLimit: { remaining: QUOTA_RESERVE, retryAfter: null } }; } });
    assert.equal(calls, FETCH_CONCURRENCY, "stops after the batch that reports the reserve");
    assert.equal(nearQuota.deferred, 40 - calls);
    assert.equal(nearQuota.failed, 0);
    assert.ok(!nearQuota.rate_limited, "stopping at the reserve is not a failure");
    assert.equal(nearQuota.quota_deferred, true);
    calls = 0;
    const hard = await run(base, { data: [qEvents, []], now: new Date("2026-07-13T00:00:00Z"),
      async fetchArtistCatalog() { calls += 1; return { ok: false, reason: "Impact Catalogs returned HTTP 429 (request_rejected, upstream HTTP 429)", rateLimit: { remaining: 0, retryAfter: 1200 } }; } });
    assert.equal(calls, FETCH_CONCURRENCY, "a 429 with Retry-After ends the lane after the current batch");
    assert.equal(hard.rate_limited, true);
    // Retry-After 429 in the final batch must still mark the run rate-limited.
    const lastBatch = await run(base, { data: [qEvents.slice(0, FETCH_CONCURRENCY), []], now: new Date("2026-07-13T00:00:00Z"),
      async fetchArtistCatalog() { return { ok: false, reason: "Impact Catalogs returned HTTP 429 (request_rejected, upstream HTTP 429)", rateLimit: { remaining: 0, retryAfter: 1200 } }; } });
    assert.equal(lastBatch.rate_limited, true);
    assert.equal(readRateLimit({ headers: new Headers({ "ratelimit-remaining": "812", "retry-after": "30" }) }).remaining, 812);
    assert.equal(readRateLimit({ headers: new Headers() }).remaining, null);
  }

  // Bulk feed: Impact Format XML products map onto the API item shape, and the
  // SKU is the stored provider event ID.
  {
    const xml = `<?xml version='1.0'?><Products><Product><Unique_Merchant_SKU>6956454</Unique_Merchant_SKU><Product_Name>Little Shop &amp; Co</Product_Name><Product_URL>https://goto.ticketnetwork.com/c/1/2/3?prodsku=6956454&amp;u=https%3A%2F%2Fwww.ticketnetwork.com%2Fen%2Fp%2F6956454&amp;intsrc=X</Product_URL><Current_Price>197.80</Current_Price><Stock_Availability>Y</Stock_Availability><Product_Bullet_Point_1>2026-12-27T19:30</Product_Bullet_Point_1><Currency>USD</Currency></Product><Product><Unique_Merchant_SKU>7170894</Unique_Merchant_SKU><Product_URL>https://goto.ticketnetwork.com/c/1/2/3?prodsku=7170894&amp;u=https%3A%2F%2Fwww.ticketnetwork.com%2Fen%2Fp%2F7170894</Product_URL><Stock_Availability>N</Stock_Availability><Currency>USD</Currency></Product></Products>`;
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "ttc-feed-test-"));
    const file = path.join(dir, "feed.xml");
    await fs.writeFile(file, xml);
    const items = await loadFeed(file);
    assert.equal(items.size, 2);
    const tn = providerConfig("ticketnetwork");
    const good = productCandidates(tn, items.get("6956454"), "");
    assert.equal(exactPrice(good, "6956454").price, 197.8);
    assert.equal(exactPrice(good, "6956454").currency, "USD");
    assert.deepEqual(good[0].localStartTimes, ["2026-12-27T19:30"]);
    assert.equal(exactPrice(productCandidates(tn, items.get("7170894"), ""), "7170894"), null, "an unpriced feed row yields no price");
    await fs.rm(dir, { recursive: true, force: true });
  }

  const noSleep = async () => {};
  let refusals = 0;
  const cleared = await fetchWithTimeout("https://example.test", {}, async () => {
    refusals += 1;
    return refusals < 3 ? { ok: false, status: 503 } : { ok: true, status: 200 };
  }, noSleep);
  assert.equal(cleared.status, 200, "a 503 that clears must be retried, not reported as a failure");
  assert.equal(refusals, 3, "the request must retry until the origin answers");

  let deterministic = 0;
  const notFound = await fetchWithTimeout("https://example.test", {}, async () => {
    deterministic += 1;
    return { ok: false, status: 404 };
  }, noSleep);
  assert.equal(notFound.status, 404);
  assert.equal(deterministic, 1, "a deterministic 4xx is a verdict, not a refusal");

  let exhausted = 0;
  const stillDown = await fetchWithTimeout("https://example.test", {}, async () => {
    exhausted += 1;
    return { ok: false, status: 503 };
  }, noSleep);
  assert.equal(stillDown.status, 503, "an unrelenting refusal keeps its real status");
  assert.equal(exhausted, MAX_ATTEMPTS, "a refusal is retried to the cap");

  // End to end: the same blip must leave no mark on the summary the health
  // gate reads, because a retried refusal is not a failed event.
  let flaky = 0;
  const recoveredSummary = await run({ provider: "ticket-liquidator", apply: false, eventId: "", limit: null, freshnessHours: 6, database: "x", remote: true }, {
    data: [events, []], now: new Date("2026-07-13T00:00:00Z"), sleep: noSleep,
    env: { IMPACT_CATALOG_PROXY_URL: "https://example.test/api/impact/products", IMPACT_CATALOG_PROXY_TOKEN: "t" },
    async fetchImpl() {
      flaky += 1;
      return flaky === 1
        ? { ok: false, status: 503 }
        : { ok: true, status: 200, async json() { return { Items: [], "@total": 0 }; } };
    }
  });
  assert.equal(recoveredSummary.failed, 0, "a retried 503 must not count as a failed event");
  assert.equal(recoveredSummary.errors.length, 0);
  const proxyEnv = { IMPACT_CATALOG_PROXY_URL: "https://example.test/api/impact/products", IMPACT_CATALOG_PROXY_TOKEN: "secret-token" };
  for (const [body, expected] of [
    [{ status: "request_rejected", httpStatus: 429, error: "secret-token", message: "secret-token" }, " (request_rejected, upstream HTTP 429)"],
    [{ status: "request_failed", message: "secret-token" }, " (request_failed)"],
    [{ status: "secret-token", httpStatus: "secret-token", error: "secret-token" }, " (unrecognised JSON body: keys status/httpStatus/error)"]
  ]) {
    const failure = await fetchArtistCatalog(config, "tl-1", proxyEnv,
      async () => new Response(JSON.stringify(body), { status: 502 }), noSleep);
    assert.equal(failure.reason, `Impact Catalogs returned HTTP 502${expected}`);
    assert.doesNotMatch(failure.reason, /secret-token/);
  }
  const oddBody = await fetchArtistCatalog(config, "tl-1", proxyEnv,
    async () => new Response(JSON.stringify({ error: "rate limited", status: "secret-token", message: "secret-token free text" }), { status: 502 }), noSleep);
  assert.equal(oddBody.reason, "Impact Catalogs returned HTTP 502 (unrecognised JSON body: keys error/status/message; error=rate limited)");
  assert.doesNotMatch(oddBody.reason, /secret-token/);
  const cfBody = await fetchArtistCatalog(config, "tl-1", proxyEnv,
    async () => new Response(JSON.stringify({ title: "Bad gateway", status: 502, error_code: 1234, error_name: "example_error", error_category: "gateway", detail: "secret-token free text" }), { status: 502 }), noSleep);
  assert.match(cfBody.reason, /error_code=1234, error_name=example_error, error_category=gateway/);
  assert.doesNotMatch(cfBody.reason, /secret-token/);
  const gatewayFailure = await fetchArtistCatalog(config, "tl-1", proxyEnv,
    async () => new Response("<html>gateway failure</html>", { status: 502, headers: { "content-type": "text/html; charset=UTF-8", server: "cloudflare", "set-cookie": "secret-token" } }), noSleep);
  assert.equal(gatewayFailure.reason, "Impact Catalogs returned HTTP 502 (non-JSON gateway response: content-type text/html, server cloudflare)");
  assert.doesNotMatch(gatewayFailure.reason, /secret-token/);
  assert.equal(summary.proposed_rows[0].source, config.priceSource);
  assert.equal(summary.proposed_rows[0].event_date, "2027-07-09T19:00:00Z");
  const sql = buildSql([{ id: "x", artist_slug: "raye", event_id: "e1", provider: config.slug, low_price: 60, avg_price: null, high_price: null, currency: "GBP", inventory_count: 4, verified_at: "2026-07-13T00:00:00.000Z", expires_at: "2026-07-13T06:00:00.000Z", source: config.priceSource, event_date: "2027-07-09T19:00:00Z" }]);
  assert.match(sql, /ON CONFLICT\(event_id, provider\)/);
  assert.match(sql, /INSERT INTO provider_pricing_history/);
  assert.match(sql, /WHERE COALESCE\(/);
  assert.match(sql, /ORDER BY observed_at DESC/);
  assert.match(sql, new RegExp(`'${config.slug}:e1:2026-07-13T00:00:00\\.000Z'`));
  assert.doesNotMatch(sql, /(DELETE|UPDATE)[^;]*provider_pricing_history/i);

  // The D1 write contract. Two scheduled lanes share one database and D1 admits
  // one import at a time, so a contended write must be waited out rather than
  // redding a lane that priced its roster correctly — while a real write error
  // stays a verdict on the first attempt.
  const contention = { message: "Command failed: npx wrangler d1 execute", stderr: "✘ [ERROR] Currently processing a long-running import. Cannot start another import until that completes or times out." };
  assert.equal(isRetriableD1WriteError(contention), true);
  assert.equal(isRetriableD1WriteError({ message: "Command failed", stderr: "✘ [ERROR] no such table: provider_pricing_cache" }), false);

  const writeOptions = { database: "x", remote: true };
  const writeRow = [{ id: "x", artist_slug: "raye", event_id: "e1", provider: config.slug, low_price: 60, avg_price: null, high_price: null, currency: "GBP", inventory_count: 4, verified_at: "2026-07-13T00:00:00.000Z", expires_at: "2026-07-13T06:00:00.000Z", source: config.priceSource }];

  let contended = 0;
  const clearedWrite = await writeRows(writeRow, writeOptions, {
    sleep: noSleep, includeEventDate: false,
    async execFile() { contended += 1; if (contended < 3) throw Object.assign(new Error(contention.message), { stderr: contention.stderr }); }
  });
  assert.equal(clearedWrite, 1, "a contended D1 import must be retried, not counted as an unwritten lane");
  assert.equal(contended, 3, "the write must retry until the sibling import clears");

  let fatal = 0;
  await assert.rejects(writeRows(writeRow, writeOptions, {
    sleep: noSleep, includeEventDate: false,
    async execFile() { fatal += 1; throw Object.assign(new Error("Command failed"), { stderr: "no such table: provider_pricing_cache" }); }
  }), "a real write error must still fail the lane");
  assert.equal(fatal, 1, "a deterministic write error is a verdict, not contention");

  let unrelenting = 0;
  await assert.rejects(writeRows(writeRow, writeOptions, {
    sleep: noSleep, includeEventDate: false,
    async execFile() { unrelenting += 1; throw Object.assign(new Error(contention.message), { stderr: contention.stderr }); }
  }), "contention that never clears must still fail the lane");
  assert.equal(unrelenting, D1_MAX_ATTEMPTS, "a contended import is retried to the cap");

  // A stuck wrangler import is killed and named, not left to the job cap.
  let killedCalls = 0;
  await assert.rejects(writeRows(writeRow, writeOptions, {
    sleep: noSleep, includeEventDate: false,
    async execFile(_cmd, _args, opts) { killedCalls += 1; assert.equal(opts.timeout, D1_EXEC_TIMEOUT_MS); throw Object.assign(new Error("Command failed"), { killed: true }); }
  }), /did not finish within/, "a hung D1 import fails with a named error");
  assert.equal(killedCalls, 1, "a timed-out import is not retried as contention");

  // Past the fetch deadline the run stops fetching, writes what it has, and
  // reports the rest as deferred rather than failed.
  const manyEvents = ["a", "b", "c", "d"].map((n) => ({ ...events[0], id: `e-${n}`, provider_links: { "ticket-liquidator": { verified: true, event_id: `tl-${n}` } } }));
  let tick = 0;
  let asked = 0;
  const deadlined = await run({ provider: "ticket-liquidator", apply: false, eventId: "", limit: null, freshnessHours: 6, database: "x", remote: true }, {
    data: [manyEvents, []], now: new Date("2026-07-13T00:00:00Z"), fetchDeadlineMs: 1000, concurrency: 1,
    clock: () => (tick += 400),
    async fetchArtistCatalog(_config, id) { asked += 1; return { ok: true, candidates: [{ ...candidate, externalId: id }] }; }
  });
  assert.equal(deadlined.eligible, 4);
  assert.equal(deadlined.deferred, 4 - asked, "unreached events are deferred");
  assert.ok(deadlined.deferred > 0 && asked > 0, "some fetched, some deferred");
  assert.equal(deadlined.failed, 0, "a deadline is not a failure");
  assert.equal(deadlined.usable, asked, "everything fetched before the deadline is kept");

  // Parallel lookups price the same events and keep roster order.
  let inFlight = 0;
  let peak = 0;
  const parallel = await run({ provider: "ticket-liquidator", apply: false, eventId: "", limit: null, freshnessHours: 6, database: "x", remote: true }, {
    data: [manyEvents, []], now: new Date("2026-07-13T00:00:00Z"), concurrency: 3,
    async fetchArtistCatalog(_config, id) { inFlight += 1; peak = Math.max(peak, inFlight); await new Promise((r) => setTimeout(r, 5)); inFlight -= 1; return { ok: true, candidates: [{ ...candidate, externalId: id }] }; }
  });
  assert.equal(parallel.usable, 4);
  assert.equal(peak, 3, "lookups overlap, bounded by the concurrency");
  assert.deepEqual(parallel.proposed_rows.map((r) => r.event_id), ["e-a", "e-b", "e-c", "e-d"], "roster order is kept");

  // Two capped scheduled runs must reach the entire roster, including a
  // completed lookup that supplied no price. No remote D1 calls in this test.
  const completed = new Map();
  const visits = [];
  for (let pass = 0; pass < 2; pass += 1) {
    let cappedTick = 0;
    const visited = [];
    await run({ provider: "ticket-liquidator", priority: true, priorityIds: [], apply: true, eventId: "", limit: null, freshnessHours: 6, database: "x", remote: true }, {
      data: [manyEvents, []], now: new Date(`2026-07-13T0${pass}:00:00Z`), fetchDeadlineMs: 1000, concurrency: 1,
      clock: () => (cappedTick += 400),
      async readPriceChecks({ provider }) { assert.equal(provider, "ticket-liquidator"); return [...completed].map(([event_id, checked_at]) => ({ event_id, checked_at })); },
      async fetchArtistCatalog(_config, id) { visited.push(id); return { ok: true, candidates: [] }; },
      async writer(rows) { return rows.length; },
      async checksWriter(checks, checkedAt) {
        for (const check of checks) { assert.equal(check.outcome, "no_price"); completed.set(check.event_id, checkedAt); }
        return { recorded: checks.length };
      }
    });
    visits.push(visited);
  }
  assert.deepEqual(visits, [["tl-a", "tl-b"], ["tl-c", "tl-d"]], "the next run prices the deferred suffix");
  let readArgs;
  const storedChecks = [{ event_id: "e1", checked_at: "2026-07-13T00:00:00Z" }];
  assert.deepEqual(await readPriceChecks({ provider: "ticketnetwork", exec: async (_cmd, args) => {
    readArgs = args;
    return { stdout: JSON.stringify([{ success: true, results: storedChecks }]) };
  } }), storedChecks);
  assert.ok(readArgs.includes("--command") && !readArgs.includes("--file"), "recency uses the read-only query path");
  assert.match(readArgs[readArgs.indexOf("--command") + 1], /WHERE provider = 'ticketnetwork'/);
  assert.deepEqual(await readPriceChecks({ provider: "ticketnetwork", exec: async () => { throw new Error("D1 unavailable"); } }), [], "read failure preserves default ordering");

  assert.match(sql, /INSERT INTO provider_pricing_history \(id, event_id, artist_slug, provider, low_price, currency, inventory_count, source, observed_at, event_date\)/);
  assert.match(sql, /'2027-07-09T19:00:00Z'/);
  // event_date must stay out of the change-detection tuple, or a corrected
  // event date would manufacture a price-change row. The cache table has no
  // such column, so the upsert must not carry it either.
  assert.doesNotMatch(sql, /SELECT low_price IS[^\n]*event_date/);
  assert.doesNotMatch(sql, /INSERT INTO provider_pricing_cache[^;]*event_date/);
  // A dateless event stores NULL rather than a guess.
  const dateless = buildSql([{ id: "x", artist_slug: "raye", event_id: "e1", provider: config.slug, low_price: 60, avg_price: null, high_price: null, currency: "GBP", inventory_count: 4, verified_at: "2026-07-13T00:00:00.000Z", expires_at: "2026-07-13T06:00:00.000Z", source: config.priceSource, event_date: null }]);
  assert.match(dateless, /source, observed_at, event_date\)\nSELECT .*, NULL\n/);
  // Pre-0012 database: the write must degrade to the previous column set rather
  // than fail. A failed history insert takes the cache upsert down with it, and
  // with a 24h freshness window that blanks every price on the site.
  const legacy = buildSql([{ id: "x", artist_slug: "raye", event_id: "e1", provider: config.slug, low_price: 60, avg_price: null, high_price: null, currency: "GBP", inventory_count: 4, verified_at: "2026-07-13T00:00:00.000Z", expires_at: "2026-07-13T06:00:00.000Z", source: config.priceSource, event_date: "2027-07-09T19:00:00Z" }], false);
  assert.match(legacy, /INSERT INTO provider_pricing_history \(id, event_id, artist_slug, provider, low_price, currency, inventory_count, source, observed_at\)/);
  assert.doesNotMatch(legacy, /event_date/);
  assert.doesNotMatch(legacy, /'2027-07-09T19:00:00Z'/);
  // The cache upsert is byte-identical either way — the fallback must never
  // change what the visitor-facing table receives.
  assert.equal(
    legacy.split("INSERT INTO provider_pricing_history")[0],
    sql.split("INSERT INTO provider_pricing_history")[0]
  );
  // One timeout among dozens of lookups is noise; an outage is not.
  assert.equal(failuresAreUnhealthy({ eligible: 112, usable: 60, failed: 1 }), false, "one timeout keeps the lane green");
  assert.equal(failuresAreUnhealthy({ eligible: 2050, usable: 1900, failed: 9 }), false, "a few 503s in a large run keep the lane green");
  assert.equal(failuresAreUnhealthy({ eligible: 46, usable: 0, failed: 46 }), true, "a full outage fails the run");
  assert.equal(failuresAreUnhealthy({ eligible: 40, usable: 30, failed: 5 }), true, "more than 5% failing fails the run");
  assert.equal(failuresAreUnhealthy({ eligible: 10, usable: 0, failed: 1 }), true, "failure with nothing usable fails the run");
  assert.equal(failuresAreUnhealthy({ eligible: 10, usable: 10, failed: 0 }), false);
  assert.equal(failuresAreUnhealthy({ eligible: 400, usable: 1, failed: 14, rate_limited: true }), true, "a rate-limited lane is unhealthy even with deferred events diluting the share");
  return 88;
}

// Bulk feed mode: with IMPACT_FEED_<LANE>_URL set (or --feed), prices come from
// Impact's full catalog file instead of one Catalogs API call per event, so the
// 3,600/hour API quota is not spent. If the feed cannot be fetched or parsed the
// lane falls back to the API path rather than going stale.
function feedLane(slug) {
  return String(slug).toUpperCase().replace(/[^A-Z0-9]+/g, "_");
}

async function feedDeps(options, env = process.env) {
  const config = providerConfig(options.provider);
  const lane = feedLane(config.slug);
  // Short aliases: IMPACT_FEED_TN_FTP_HOST/USER/PASS (+ optional _PATH) and the
  // SH_ twin, for credentials saved as host, user and password separately.
  const short = config.slug === "ticketnetwork" ? "TN" : config.slug === "stubhub-international" ? "SH" : "";
  const laneEnv = short && env[`IMPACT_FEED_${short}_FTP_HOST`]
    ? { ...env, [`IMPACT_FEED_${lane}_USER`]: env[`IMPACT_FEED_${short}_FTP_USER`], [`IMPACT_FEED_${lane}_PASS`]: env[`IMPACT_FEED_${short}_FTP_PASS`] }
    : env;
  let source = options.feed || env[`IMPACT_FEED_${lane}_URL`] || "";
  if (!source && short && env[`IMPACT_FEED_${short}_FTP_HOST`]) {
    const host = env[`IMPACT_FEED_${short}_FTP_HOST`].replace(/^ftp:\/\//i, "").replace(/\/+$/, "");
    const dir = (env[`IMPACT_FEED_${short}_FTP_PATH`] || "").replace(/^\/+/, "");
    source = `ftp://${host}/${dir}`;
  }
  if (!source) return {};
  try {
    const hints = config.slug === "ticketnetwork" ? { brandDir: "TicketNetwork-Affiliate-Program", fileHint: "Product-Catalog_IR" } : { brandDir: "StubHub-International", fileHint: "Event-Catalog_IR" };
    const items = await loadFeed(source, { env: laneEnv, lane, hints });
    if (items.size === 0) throw new Error("feed held no products");
    // Rows are stamped with the time we observed them, so the feed must itself
    // be recent. An unverifiable, future-dated or older-than-cap file is not
    // used: the API gives fresher prices (and no backdated history rows).
    const modifiedAt = items.modifiedAt || null;
    if (!modifiedAt) throw new Error("feed age could not be verified");
    const ageHours = (Date.now() - modifiedAt.getTime()) / 3600000;
    if (ageHours < -0.1) throw new Error("feed timestamp is in the future");
    if (ageHours > FEED_MAX_AGE_HOURS) throw new Error(`feed is ${Math.round(ageHours)}h old (limit ${FEED_MAX_AGE_HOURS}h)`);
    console.error(`::notice::${config.slug}: using bulk feed (${items.size} products) instead of Catalogs API lookups`);
    options.feedMode = true;
    return {
      async fetchArtistCatalog(cfg, externalId) {
        const item = items.get(String(externalId));
        return { ok: true, candidates: item ? productCandidates(cfg, item, "") : [] };
      }
    };
  } catch (error) {
    console.error(`::warning::${config.slug}: bulk feed unavailable (${error.message}); falling back to Catalogs API lookups`);
    return {};
  }
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) return console.log(`Usage: node scripts/snapshot-impact-marketplace-prices.mjs --provider <${Object.keys(PROVIDERS).join("|")}> [--apply] [--json] [--within-hours <n>] [--priority]`);
  if (options.selfTest) return console.log(`Impact catalog price snapshot self-test passed (${await selfTest()} checks).`);
  if (!options.provider) throw new Error("--provider is required");
  const summary = await run(options, await feedDeps(options));
  console.log(options.json ? JSON.stringify(summary, null, 2) : `${summary.provider} ${summary.mode}: ${summary.eligible} eligible, ${summary.usable} usable, ${summary.written} written, ${summary.failed} failed.`);
  // Keep warning annotations on stderr so --json stays one JSON document.
  if (summary.checks_error) console.error(`::warning::${summary.provider} price-check record not written: ${summary.checks_error.replace(/\s+/g, " ")}`);
  if (summary.failed && !failuresAreUnhealthy(summary)) console.error(`::warning::${summary.provider}: ${summary.failed} isolated lookup failure(s); previous cached prices kept.`);
  if (failuresAreUnhealthy(summary) || summary.timing_capture_status === "failed") process.exitCode = 1;
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((error) => { console.error(error?.stack || error); process.exitCode = 1; });

export { buildHistoryInsertSql, buildRow, buildSql, exactPrice, fetchWithTimeout, isRetriableCatalogStatus, parseArgs, run, selectEligible };
