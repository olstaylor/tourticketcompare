#!/usr/bin/env node
//
// sync-vividseats-events.mjs
//
// Nightly Vivid Seats event-link sync (owner-approved 2026-07-09 — the
// fourth sanctioned automation path in SAFE_PUBLISHING_RULES.md, the Vivid
// Seats twin of scripts/verify-seatgeek-events.mjs). Unlike the SeatGeek
// loop, Vivid Seats has no per-event API — the single per-artist Impact
// Marketplace Products catalog fetch IS both the discovery set (events
// missing a URL) and the verification oracle (stored production id
// present-and-matching = verified; absent from a fully-paginated 2xx
// catalog = positive confirmed-gone evidence).
//
// What it does, per selected future event of a registry-verified artist
// (data/provider-identities.json review_status "verified"):
//
//   1. Fetch the artist's full Vivid Seats Marketplace Products catalog
//      (GET .../Marketplace/Products?Program=12730&Query=Name='<artist>'),
//      paginated up to 5 pages of 100. Program 12730 is the "Ticket Feed"
//      catalog (~159.7k items, refreshed daily by Impact).
//   2. If the event stores a vividseats_url, look up its production id
//      (Offers[0].Sku) in the catalog. Present + local-date/city/venue
//      match = verified. Present + mismatch, or absent from a
//      fully-paginated catalog = confirmed-gone evidence.
//   3. Otherwise (or on failure), treat every catalog item whose parsed
//      slug local date, city, and venue match the event as a discovery
//      candidate. Exactly one qualifying candidate may be applied; zero or
//      ambiguous candidates are reported, never guessed.
//   4. Self-heal in the safe direction, on POSITIVE evidence only. A
//      catalog fetch that hits the pagination cap is treated as incomplete
//      — no clears or un-verifies are issued for that artist's events on
//      an incomplete catalog (only adds/corrects/verifies, which need only
//      a positive match, not exhaustive absence).
//
// Safety properties (identical contract to verify-seatgeek-events.mjs):
//   - Without IMPACT_VIVIDSEATS_ACCOUNT_SID / IMPACT_VIVIDSEATS_AUTH_TOKEN
//     the script exits safely with no writes.
//   - 401/403 aborts the whole run, discards in-memory changes, exit 1.
//   - 5xx/network/parse failures leave events untouched (retried next run).
//   - Dry-run by default; --apply writes events.json + partition files and
//     refreshes the committed audit log. Never touches verification_status,
//     ticketmaster_*, seatgeek_*, or any other provider.
//   - Artist names containing an apostrophe are queried with each documented
//     quote-escape style in turn (backslash, then doubled quote). Because the
//     escape syntax is not confirmed, their catalog is always treated as
//     incomplete: they can add or verify an exact match through the normal
//     gates, but can never clear or un-verify a link.
//   - Events whose datetime_iso/timezone cannot resolve to an unambiguous
//     local date are skipped — never guessed.
//
// Usage:
//   node scripts/sync-vividseats-events.mjs                  (dry-run report)
//   node scripts/sync-vividseats-events.mjs --apply          (write mode)
//   node scripts/sync-vividseats-events.mjs --artist <slug>  (filter)
//   node scripts/sync-vividseats-events.mjs --self-test      (offline tests)
// Options: --limit N, --max-api-calls N, --delay-ms N, --recheck-days N,
//          --json, --log-path <path>

import { writeEventShards } from "./lib/event-shards.mjs";
import { listingHolders, refuseHeldListing } from "./lib/held-listing.mjs";
import { cityMatches as sharedCityMatches } from "./sync-impact-marketplace-events.mjs";
import fs from "node:fs/promises";
import { execFile } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  eventInstantMs,
  eventLocalDateParts as eventLocalDate,
  localDatePartsEqual as localDatesEqual,
  localDateSkipReason,
  resolveEventLocalDate
} from "./lib/event-local-date.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const EVENTS_PATH = path.join(REPO_ROOT, "public", "data", "events.json");
const EVENTS_PARTITIONS_DIR = path.join(REPO_ROOT, "public", "data", "events");
const ARTISTS_PATH = path.join(REPO_ROOT, "public", "data", "artists.json");
const REGISTRY_PATH = path.join(REPO_ROOT, "data", "provider-identities.json");
const LOG_PATH = path.join(REPO_ROOT, "reports", "provider-sync", "vividseats-cta-sync.md");
const MARKETPLACE_PRODUCTS_PROGRAM = "12730";
const MARKETPLACE_PAGE_SIZE = 100;
const MARKETPLACE_MAX_PAGES = 5;
// Only future events are maintained: past shows render nowhere on the site.
const PAST_EVENT_GRACE_MS = 24 * 60 * 60 * 1000;
const DEFAULT_RECHECK_DAYS = 3;
const DEFAULT_REQUEST_DELAY_MS = 1000;
const REQUEST_TIMEOUT_MS = 30000;
const RATE_LIMIT_RETRY_MS = 65000;
const RATE_LIMIT_MAX_RETRIES = 2;
// Transport-level failures (curl timeout / connection reset — no HTTP status)
// are retried with linear backoff. If they still fail they degrade to a soft
// api_error the caller skips, never a crash that fails the whole scheduled run.
const NETWORK_RETRY_MS = 3000;
const NETWORK_MAX_RETRIES = 2;
// Wall-clock budget for the run's network activity. The scheduled
// vividseats-cta-sync job sets timeout-minutes: 20; under a broad Impact
// outage each artist's catalog fetch costs ~90s (curl timeouts + backoff), so
// with enough timing-out artists the job budget would be exhausted and the
// process killed before the graceful soft-exit writes the audit log. Past this
// budget we stop issuing requests and fall through to a clean exit. Overridable
// with --max-runtime-ms (0 disables).
const DEFAULT_MAX_RUNTIME_MS = 12 * 60 * 1000;

// ─── Pure helpers (covered by --self-test) ──────────────────────────────────

function clean(value, max = 500) {
  return String(value ?? "").trim().slice(0, max);
}

function normalizeText(value) {
  return clean(value, 500)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Mirrors validateVividSeatsEventUrl in functions/api/out.js (fail-safe copy
// — out.js stays the runtime source of truth).
function isValidVividSeatsEventUrl(value) {
  const raw = clean(value, 2048);
  if (!raw) return false;
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    return false;
  }
  if (parsed.protocol !== "https:") return false;
  const host = parsed.hostname.toLowerCase();
  if (host !== "vividseats.com" && host !== "www.vividseats.com") return false;
  const p = decodeURIComponent(parsed.pathname || "/").replace(/\/+$/, "");
  if (!p || p === "/") return false;
  if (/^\/(search|venues?|performers?|artists?|category|concerts?|sports?|theater|theatre)(?:\/|$)/i.test(p)) return false;
  return /\/production\/\d+$/i.test(p);
}

// Id is in the path, not the query string; tracking is applied at click time
// by /api/out, so storing origin+pathname avoids exact-equality churn as
// Impact rotates utm_term and other query params on the feed.
function normalizeVividSeatsUrl(value) {
  const raw = clean(value, 2048);
  if (!raw) return "";
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    return "";
  }
  return `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, "");
}

function productionIdFromUrl(value) {
  const raw = clean(value, 2048);
  const match = raw.match(/\/production\/(\d+)\/?$/i);
  return match ? Number.parseInt(match[1], 10) : null;
}

// Splits the first path segment of a Vivid Seats production URL on the first
// "-tickets-" marker: "<artist>-tickets-<locationBlob>". The location blob is
// "<city>-<venue>-<M-D-YYYY>--<category>". Unparseable shapes fail the
// candidate rather than being guessed at.
function parseProductionSlug(url) {
  let parsed;
  try {
    parsed = new URL(clean(url, 2048));
  } catch {
    return null;
  }
  const path = decodeURIComponent(parsed.pathname || "/").replace(/^\/+/, "");
  const firstSegment = (path.split("/")[0] || "").toLowerCase();
  const marker = "-tickets-";
  const idx = firstSegment.indexOf(marker);
  if (idx === -1) return null;
  const locationBlob = firstSegment.slice(idx + marker.length);
  if (!locationBlob) return null;
  const dateMatch = locationBlob.match(/-(\d{1,2})-(\d{1,2})-(\d{4})(?:--|$)/);
  if (!dateMatch) return null;
  const month = Number.parseInt(dateMatch[1], 10);
  const day = Number.parseInt(dateMatch[2], 10);
  const year = Number.parseInt(dateMatch[3], 10);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { locationBlob, localDate: { year, month, day } };
}

// The Vivid Seats slug carries a local calendar date, not an instant. The
// resolution rules (IANA timezone first, an explicit numeric offset's own date
// prefix as a safe fallback, UTC-without-a-timezone left unresolved) now live
// in scripts/lib/event-local-date.mjs, shared with the SeatGeek and Impact
// marketplace matchers so all four agree on which night an event is.
// `eventInstantMs`, `eventLocalDate` and `localDatesEqual` are imported above.

function textTokens(value) {
  return normalizeText(value).split(" ").filter((token) => token.length > 1);
}

function diceSimilarity(a, b) {
  const aTokens = new Set(textTokens(a));
  const bTokens = new Set(textTokens(b));
  if (!aTokens.size || !bTokens.size) return 0;
  let overlap = 0;
  for (const token of aTokens) {
    if (bTokens.has(token)) overlap += 1;
  }
  return (2 * overlap) / (aTokens.size + bTokens.size);
}

function containsNormalized(haystack, needle) {
  const h = ` ${normalizeText(haystack)} `;
  const n = ` ${normalizeText(needle)} `;
  return Boolean(n.trim()) && h.includes(n);
}

// Town names come from the table the resale-catalog sync uses, so one venue has one set of towns everywhere.
function cityMatchesSlug(eventCity, locationBlob) {
  return Boolean(normalizeText(eventCity)) && sharedCityMatches(locationBlob, eventCity);
}

// The slug is "<city>-<venue>-<date>--<category>"; strip a leading city
// match so the venue comparison is not diluted by the city tokens.
function stripCityFromBlob(locationBlob, eventCity) {
  const blobNorm = normalizeText(locationBlob);
  const cityNorm = normalizeText(eventCity);
  if (cityNorm && blobNorm.startsWith(cityNorm)) {
    return blobNorm.slice(cityNorm.length).trim();
  }
  return blobNorm;
}

const oneSpelling = (text) => text.replace(/theater\b/g, "theatre").replace(/\bcenter\b/g, "centre").replace(/\bsaint\b/g, "st");

// Same containment/dice-similarity ≥ 0.5 threshold as
// verify-seatgeek-events.mjs's venueMatches, applied to the location blob
// with the city prefix removed (the remainder still carries date/category
// noise, which containment tolerates and dice's denominator absorbs).
function venueMatchesSlug(eventVenue, locationBlob, eventCity) {
  const local = clean(eventVenue, 180);
  if (!local) return false;
  const remainder = stripCityFromBlob(locationBlob, eventCity);
  if (!remainder) return false;
  if (containsNormalized(remainder, local)) return true;
  if (diceSimilarity(remainder, local) >= 0.5) return true;
  // The same name spelled the other way: "Amphitheater" / "Amphitheatre", "Saint" / "St.".
  return containsNormalized(oneSpelling(normalizeText(locationBlob)), oneSpelling(normalizeText(local)));
}

// Evaluate one Marketplace Products catalog item (already parsed into a
// candidate shape) against one local event. Returns { ok, reasons }.
function evaluateCandidate(event, candidate, eventLocalDateVal) {
  const reasons = [];
  if (!isValidVividSeatsEventUrl(candidate?.normalizedUrl)) {
    reasons.push("candidate URL fails the event-URL shape validator");
  }
  if (!candidate?.parsedSlug) {
    reasons.push("candidate production slug did not parse (unrecognised shape)");
  } else if (!eventLocalDateVal) {
    reasons.push("event local date is ambiguous");
  } else if (!localDatesEqual(candidate.parsedSlug.localDate, eventLocalDateVal)) {
    reasons.push("local date mismatch — likely a different night");
  }
  const locationBlob = candidate?.parsedSlug?.locationBlob || "";
  if (!cityMatchesSlug(event.city, locationBlob)) {
    reasons.push(`city mismatch: '${clean(event.city)}' not found in the production slug`);
  }
  if (!venueMatchesSlug(event.venue, locationBlob, event.city)) {
    reasons.push(`venue mismatch: '${clean(event.venue)}' not found in the production slug`);
  }
  return { ok: reasons.length === 0, reasons, url: candidate?.normalizedUrl || "", sku: candidate?.sku ?? null, name: candidate?.name || "", catalogShape: candidate?.catalogShape || "" };
}

// Vivid Seats lists a multi-night package ("Metallica - 2 Day Pass") as its own
// production on the first night's date, next to that night's single listing
// (Metallica's Sphere Thursdays, 2026-10-31 sync log). When a single-night
// event ties with such passes and exactly one listing is not a pass, that
// listing is the night. An event that is itself a pass keeps every candidate.
const MULTI_DAY_PASS = /\b\d+[- ]?day pass\b/i;
function withoutMultiDayPasses(event, candidates) {
  if (candidates.length < 2 || MULTI_DAY_PASS.test(`${event?.event_name || ""} ${event?.name || ""}`)) return candidates;
  const nights = candidates.filter((candidate) => !MULTI_DAY_PASS.test(candidate.name || ""));
  return nights.length === 1 ? nights : candidates;
}

// Decide what to do for one event given the verification/discovery outcome.
// Identical contract to verify-seatgeek-events.mjs's decideOutcome — pure so
// the branch matrix is testable offline, and reused unmodified because the
// action semantics (verify/add/correct/clear/unverify/none/conflict) are
// provider-agnostic.
//   idCheck   — evaluateCandidate result for the stored production id (or
//               null); null covers "not run", "no stored id", AND "id absent
//               from an incomplete (paginated-cap-hit) catalog" — the caller
//               only passes a confirmed-gone idCheck when the catalog was
//               fully paginated.
//   discovery — { candidates: [...] } from a fully-evaluated catalog, or
//               null when the catalog fetch failed/was incomplete and
//               produced zero candidates (so clear/unverify never fires on
//               inconclusive absence).
function decideOutcome({ storedUrl, storedVerified, idCheck, discovery }) {
  if (idCheck?.ok) {
    return { action: "verify", url: idCheck.url || storedUrl, sku: idCheck.sku, notes: [] };
  }
  const notes = idCheck ? idCheck.reasons.map((reason) => `stored URL failed: ${reason}`) : [];
  if (!discovery) {
    return { action: "none", url: "", sku: null, notes: [...notes, "discovery not run or catalog incomplete"] };
  }
  const passing = discovery.candidates;
  if (passing.length === 1) {
    const winner = passing[0];
    if (!storedUrl) return { action: "add", url: winner.url, sku: winner.sku, notes };
    return { action: "correct", url: winner.url, sku: winner.sku, notes };
  }
  if (passing.length > 1) {
    const conflictNotes = [...notes, `ambiguous: ${passing.length} qualifying Vivid Seats listings match this event`];
    if (storedUrl) return { action: "clear", url: "", sku: null, notes: conflictNotes };
    return { action: "conflict", url: "", sku: null, notes: conflictNotes };
  }
  // Zero qualifying candidates — only reachable with a fully-paginated 2xx catalog.
  if (storedVerified) return { action: "unverify", url: "", sku: null, notes: [...notes, "previously verified record no longer matches"] };
  if (storedUrl) return { action: "clear", url: "", sku: null, notes: [...notes, "no qualifying replacement found"] };
  return { action: "none", url: "", sku: null, notes: [...notes, "no qualifying Vivid Seats listing (may not be listed)"] };
}

// Mutate one event in place per the decided outcome (apply mode). Only
// vividseats_url and provider_links["vivid-seats"] are ever touched.
function applyOutcomeToEvent(event, outcome, today) {
  if (!event.provider_links || typeof event.provider_links !== "object") event.provider_links = {};
  const existing = (typeof event.provider_links["vivid-seats"] === "object" && event.provider_links["vivid-seats"]) || {};
  if (outcome.action === "verify" || outcome.action === "add" || outcome.action === "correct") {
    event.vividseats_url = outcome.url;
    event.provider_links["vivid-seats"] = {
      ...existing,
      event_id: outcome.sku,
      url: outcome.url,
      verified: true,
      last_verified_at: today,
      availability_status: "listed"
    };
    return true;
  }
  if (outcome.action === "clear" || outcome.action === "unverify") {
    event.vividseats_url = "";
    event.provider_links["vivid-seats"] = {
      ...existing,
      event_id: null,
      url: null,
      verified: false,
      last_verified_at: null,
      availability_status: "needs_recheck"
    };
    return true;
  }
  return false;
}

function isoDate(now = new Date()) {
  return now.toISOString().slice(0, 10);
}

function daysSince(dateString, now = new Date()) {
  const then = new Date(`${clean(dateString, 10)}T00:00:00Z`);
  if (Number.isNaN(then.getTime())) return Infinity;
  return (now.getTime() - then.getTime()) / 86400000;
}

// Selection policy: FUTURE events only (see PAST_EVENT_GRACE_MS) of
// registry-verified artists whose Vivid Seats provenance is unverified
// (whether or not a URL is stored — covers both discovery and backfill) or
// verified-but-stale.
function selectEvents(events, registryBySlug, artistNameBySlug, options, now = new Date()) {
  const selected = [];
  const skipped = [];
  for (const event of events) {
    const slug = clean(event?.artist_slug, 120);
    if (options.artist && slug !== options.artist) continue;
    const storedUrl = clean(event?.vividseats_url, 2048);
    const vsLink = event?.provider_links?.["vivid-seats"];
    const verified = vsLink?.verified === true;
    const stale = verified && daysSince(vsLink?.last_verified_at, now) >= options.recheckDays;
    const wanted = !verified || stale;
    if (!wanted) continue;
    const registry = registryBySlug.get(slug);
    if (!registry || clean(registry.review_status) !== "verified") {
      skipped.push({ event, reason: "artist has no verified provider-identity registry entry" });
      continue;
    }
    const artistName = artistNameBySlug.get(slug);
    if (!artistName) {
      skipped.push({ event, reason: "artist has no name on record in public/data/artists.json" });
      continue;
    }
    // Past events are excluded before the local-date gate so a row that is both
    // finished and time-ambiguous is reported as finished — the accurate reason,
    // and not something a timezone backfill would fix.
    const instant = eventInstantMs(event);
    if (instant !== null && instant < now.getTime() - PAST_EVENT_GRACE_MS) {
      skipped.push({ event, reason: "event is in the past — nothing to maintain" });
      continue;
    }
    const resolvedDate = resolveEventLocalDate(event);
    if (resolvedDate.parts === null) {
      skipped.push({ event, reason: `local date unresolved: ${localDateSkipReason(resolvedDate.reason)}` });
      continue;
    }
    selected.push(event);
  }
  return { selected: options.limit === null ? selected : selected.slice(0, options.limit), skipped };
}

// ─── API access (curl, same pattern as verify-seatgeek-events.mjs) ─────────

function httpsJson(url, headers = {}) {
  return new Promise((resolve, reject) => {
    const headerArgs = Object.entries(headers).flatMap(([key, value]) => ["-H", `${key}: ${value}`]);
    execFile(
      "curl",
      ["--silent", "--show-error", "--location", "--max-time", String(Math.ceil(REQUEST_TIMEOUT_MS / 1000)), ...headerArgs, "--write-out", "\n%{http_code}", url],
      { maxBuffer: 20 * 1024 * 1024 },
      (error, stdout, stderr) => {
        if (error) {
          reject(new Error(clean(stderr || error.message, 300)));
          return;
        }
        const markerIndex = stdout.lastIndexOf("\n");
        const body = markerIndex >= 0 ? stdout.slice(0, markerIndex) : stdout;
        const status = Number.parseInt(markerIndex >= 0 ? stdout.slice(markerIndex + 1).trim() : "0", 10) || 0;
        let payload = null;
        try {
          payload = body ? JSON.parse(body) : null;
        } catch {
          if (status >= 200 && status < 300) {
            reject(new Error(`Impact Marketplace API JSON parse failed after HTTP ${status}`));
            return;
          }
        }
        resolve({ status, ok: status >= 200 && status < 300, payload });
      }
    );
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Run one request, retrying transport-level failures (curl timeout / reset,
// which reject rather than returning an HTTP status) with linear backoff.
// After the retries are exhausted, resolve to a status-0 response so the
// caller's existing api_error path handles it — no unhandled rejection, no
// crashed run. Never invents a catalog: status 0 is not ok, so nothing is
// cleared or un-verified on it. Every real curl attempt (including retries) is
// counted against runState.apiCalls, and retries stop once --max-api-calls is
// reached, so a transport outage cannot burst past the configured cap.
async function requestWithNetworkRetry(url, headers, options, runState) {
  let lastError = null;
  for (let attempt = 0; attempt <= NETWORK_MAX_RETRIES; attempt += 1) {
    if (attempt > 0) {
      if (options.maxApiCalls !== null && runState.apiCalls >= options.maxApiCalls) break;
      runState.networkRetries += 1;
      await sleep(NETWORK_RETRY_MS * attempt);
    }
    runState.apiCalls += 1;
    try {
      return await httpsJson(url, headers);
    } catch (error) {
      lastError = error;
    }
  }
  runState.lastNetworkError = clean(lastError?.message || String(lastError), 300);
  return { status: 0, ok: false, payload: null };
}

async function pacedRequest(url, headers, options, runState) {
  if (options.maxApiCalls !== null && runState.apiCalls >= options.maxApiCalls) {
    return { stopped: true, stopReason: "api_call_limit_reached" };
  }
  if (options.maxRuntimeMs !== null && Date.now() - runState.startedAt >= options.maxRuntimeMs) {
    return { stopped: true, stopReason: "deadline_exceeded" };
  }
  if (options.delayMs > 0) await sleep(options.delayMs);
  let response = await requestWithNetworkRetry(url, headers, options, runState);
  let retries = 0;
  while (response.status === 429 && retries < RATE_LIMIT_MAX_RETRIES) {
    retries += 1;
    runState.rateLimitResponses += 1;
    await sleep(RATE_LIMIT_RETRY_MS * retries);
    response = await requestWithNetworkRetry(url, headers, options, runState);
  }
  if (response.status === 429) {
    runState.rateLimitResponses += 1;
    return { stopped: true, stopReason: "rate_limited" };
  }
  return response;
}

// Quote-escape styles tried, in order, for artist names containing an
// apostrophe. Names without one use the plain literal only.
export const QUOTE_ESCAPE_STYLES = Object.freeze(["backslash", "double"]);

export function impactNameLiteral(artistName, style = "backslash") {
  if (!artistName.includes("'")) return artistName;
  return artistName.replace(/'/g, style === "double" ? "''" : "\\'");
}

function marketplaceProductsUrl(accountSid, artistName, page, style = "backslash") {
  const params = new URLSearchParams({
    Program: MARKETPLACE_PRODUCTS_PROGRAM,
    Query: `Name='${impactNameLiteral(artistName, style)}'`,
    PageSize: String(MARKETPLACE_PAGE_SIZE),
    Page: String(page)
  });
  return `https://api.impact.com/Mediapartners/${encodeURIComponent(accountSid)}/Marketplace/Products?${params.toString()}`;
}

function basicAuthHeader(accountSid, authToken) {
  return {
    Accept: "application/json",
    Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString("base64")}`
  };
}

// Turn one Marketplace Products result row into a candidate. Rows without a
// usable Offers[0] (Sku + OriginalUrl) are dropped — never guessed.
function toCandidate(item) {
  const offer = Array.isArray(item?.Offers) ? item.Offers[0] : null;
  const sku = Number.parseInt(offer?.Sku, 10);
  const originalUrl = clean(offer?.OriginalUrl, 2048);
  if (!Number.isInteger(sku) || !originalUrl) return null;
  const normalizedUrl = normalizeVividSeatsUrl(originalUrl);
  if (!normalizedUrl) return null;
  return { sku, normalizedUrl, parsedSlug: parseProductionSlug(normalizedUrl), name: clean(item?.Name, 200), catalogShape: describeCatalogShape(item, offer) };
}

// Read-only diagnostic (16 Dec 2026): which fields does a Vivid catalog row
// carry, and does any of them hold a show time? Names plus time-looking
// strings only; it never influences matching. Used to decide whether
// two-show days can be told apart from the catalog alone.
function describeCatalogShape(item, offer) {
  const strings = [];
  const walk = (value, depth) => {
    if (typeof value === "string") strings.push(value);
    else if (Array.isArray(value) && depth < 2) value.forEach((entry) => walk(entry, depth + 1));
  };
  for (const source of [item, offer]) for (const value of Object.values(source || {})) walk(value, 0);
  const timeLike = [...new Set(strings.filter((value) => /\d{1,2}:\d{2}/.test(value)).map((value) => clean(value, 40)))].slice(0, 3);
  return `item[${Object.keys(item || {}).sort().join(",")}] offer[${Object.keys(offer || {}).sort().join(",")}] time-like[${timeLike.join("|")}]`;
}

// Fetch one artist's full Marketplace Products catalog. Returns
// { candidates, complete, stopReason, authFailure }. `complete` is false when
// the pagination cap was hit before the API reported all results fetched —
// callers must never treat an incomplete catalog's zero-match as
// confirmed-gone evidence.
async function fetchArtistCatalog(artistName, accountSid, authToken, options, runState) {
  // Every spelling is read and the listings pooled. Complete only if every read was.
  const pooled = { candidates: [], complete: true, stopReason: "", authFailure: false };
  const seen = new Set();
  for (const name of catalogNames(artistName)) {
    const result = await fetchCatalogForName(name, accountSid, authToken, options, runState);
    if (result.authFailure || result.stopReason) return result;
    for (const candidate of result.candidates) {
      if (seen.has(candidate.sku)) continue;
      seen.add(candidate.sku);
      pooled.candidates.push(candidate);
    }
    pooled.complete = pooled.complete && result.complete;
  }
  return pooled;
}

// The Name query is an exact match, and Vivid Seats files acts under "and" where our name has
// "&" or "+" ("For King and Country"), so both spellings are asked for.
export function catalogNames(artistName) {
  const spelled = artistName.replace(/\s*[&+]\s*/g, " and ").trim();
  return /\S\s*[&+]\s*\S/.test(artistName) ? [artistName, spelled] : [artistName];
}

async function fetchCatalogForName(artistName, accountSid, authToken, options, runState) {
  if (!artistName.includes("'")) return fetchArtistCatalogWithStyle(artistName, accountSid, authToken, options, runState, "backslash");
  let last = null;
  for (const style of QUOTE_ESCAPE_STYLES) {
    const result = await fetchArtistCatalogWithStyle(artistName, accountSid, authToken, options, runState, style);
    if (result.authFailure || result.stopReason === "rate_limited") return result;
    // Unconfirmed escape syntax: never report a complete catalog, so an empty or
    // partial result cannot clear or un-verify anything.
    last = { ...result, complete: false };
    if (result.candidates.length > 0) return last;
  }
  return last;
}

async function fetchArtistCatalogWithStyle(artistName, accountSid, authToken, options, runState, style) {
  const headers = basicAuthHeader(accountSid, authToken);
  const candidates = [];
  let total = null;
  for (let page = 1; page <= MARKETPLACE_MAX_PAGES; page += 1) {
    const response = await pacedRequest(marketplaceProductsUrl(accountSid, artistName, page, style), headers, options, runState);
    if (response.stopped) return { candidates, complete: false, stopReason: response.stopReason, authFailure: false };
    if (response.status === 401 || response.status === 403) {
      return { candidates, complete: false, stopReason: "auth_or_config_error", authFailure: true };
    }
    if (!response.ok || !response.payload || !Array.isArray(response.payload.Results)) {
      return { candidates, complete: false, stopReason: "api_error", authFailure: false, apiErrorStatus: response.status };
    }
    for (const item of response.payload.Results) {
      const candidate = toCandidate(item);
      if (candidate) candidates.push(candidate);
    }
    total = Number.isInteger(response.payload["@total"]) ? response.payload["@total"] : total;
    const fetchedSoFar = page * MARKETPLACE_PAGE_SIZE;
    if (response.payload.Results.length < MARKETPLACE_PAGE_SIZE || (total !== null && fetchedSoFar >= total)) {
      return { candidates, complete: true, stopReason: "", authFailure: false };
    }
  }
  // Exhausted MARKETPLACE_MAX_PAGES without confirming the catalog was fully
  // fetched — treat as incomplete so clears/un-verifies never fire on it.
  return { candidates, complete: false, stopReason: "", authFailure: false };
}

// ─── Partition sync (identical to verify-seatgeek-events.mjs) ──────────────

async function syncPartitions(events, changedIds) {
  const changedFiles = new Set();
  const bySlug = new Map();
  for (const event of events) {
    if (!changedIds.has(event.id)) continue;
    const slug = clean(event.artist_slug, 120);
    if (!slug) continue;
    if (!bySlug.has(slug)) bySlug.set(slug, new Map());
    bySlug.get(slug).set(event.id, event);
  }
  for (const [slug, updates] of bySlug) {
    const partitionPath = path.join(EVENTS_PARTITIONS_DIR, `${slug}.json`);
    let raw;
    try {
      raw = await fs.readFile(partitionPath, "utf8");
    } catch {
      continue;
    }
    const rows = JSON.parse(raw);
    if (!Array.isArray(rows)) continue;
    let changed = false;
    for (let i = 0; i < rows.length; i += 1) {
      const update = updates.get(rows[i]?.id);
      if (update) {
        rows[i] = update;
        changed = true;
      }
    }
    if (changed) {
      await fs.writeFile(partitionPath, `${JSON.stringify(rows, null, 2)}\n`);
      changedFiles.add(path.relative(REPO_ROOT, partitionPath));
    }
  }
  return [...changedFiles];
}

// ─── Reporting ──────────────────────────────────────────────────────────────

function markdownCell(value) {
  return String(Array.isArray(value) ? value.join("; ") : value ?? "").replace(/\s+/g, " ").replace(/\|/g, "\\|").trim() || "-";
}

function renderLog(results, skipped, summary) {
  const lines = [
    "# Vivid Seats CTA sync log",
    "",
    `Generated: ${new Date().toISOString()}`,
    "",
    "Written by `scripts/sync-vividseats-events.mjs`. Identity anchor: an",
    "exact-name Impact Marketplace Products query for a registry-verified",
    "artist; date anchor: the event's own local calendar date (via IANA",
    "timezone) against the Vivid Seats production slug date.",
    "",
    "## Run summary",
    "",
    `- Mode: ${summary.mode}`,
    `- Events selected: ${summary.selected}`,
    `- Events skipped before API checks: ${summary.preskipped}`,
    `- API calls made: ${summary.api_calls}`,
    `- Verified provenance written: ${summary.verified}`,
    `- URLs added: ${summary.added}`,
    `- URLs corrected: ${summary.corrected}`,
    `- URLs cleared: ${summary.cleared}`,
    `- Provenance un-verified: ${summary.unverified}`,
    `- Conflicts (ambiguous, untouched): ${summary.conflicts}`,
    `- No qualifying listing: ${summary.no_candidates}`,
    `- Transient API errors (untouched, retried next run): ${summary.api_errors}`,
    `- Stopped early: ${summary.stop_reason || "no"}`,
    "",
    "## Outcomes",
    "",
    "| showId | artist | action | Vivid Seats id | url | notes |",
    "| --- | --- | --- | --- | --- | --- |",
    ...results.map((row) => `| ${markdownCell(row.showId)} | ${markdownCell(row.artist)} | ${markdownCell(row.action + (row.applied ? " (applied)" : ""))} | ${markdownCell(row.sku)} | ${markdownCell(row.url)} | ${markdownCell(row.notes)} |`),
    "",
    "## Skipped before API checks",
    "",
    ...(skipped.length
      ? ["| showId | artist | reason |", "| --- | --- | --- |", ...skipped.map((row) => `| ${markdownCell(row.event.id)} | ${markdownCell(row.event.artist_slug)} | ${markdownCell(row.reason)} |`)]
      : ["- None"]),
    ""
  ];
  return `${lines.join("\n").trimEnd()}\n`;
}

// ─── Self-test ──────────────────────────────────────────────────────────────

function selfTest() {
  const checks = [];
  const assert = (label, pass) => checks.push({ label, pass: !!pass });

  // URL shape + id extraction + normalization
  assert("valid production URL accepted", isValidVividSeatsEventUrl("https://vividseats.com/x-tickets-city-venue-7-9-2026--floor/production/12345"));
  assert("performer URL rejected", !isValidVividSeatsEventUrl("https://vividseats.com/performers/123"));
  assert("http rejected", !isValidVividSeatsEventUrl("http://vividseats.com/x/production/1"));
  assert("an ampersand or plus name is also asked for as 'and'", catalogNames("For King & Country").join("|") === "For King & Country|For King and Country" && catalogNames("Dan + Shay")[1] === "Dan and Shay" && catalogNames("Earth, Wind & Fire")[1] === "Earth, Wind and Fire");
  assert("other names are asked for once", catalogNames("Judas Priest").length === 1 && catalogNames("Blink+").length === 1);
  assert(
    "normalize strips query/hash and trailing slash",
    normalizeVividSeatsUrl("https://www.vividseats.com/x-tickets-y/production/999/?utm_term=abc#frag") === "https://www.vividseats.com/x-tickets-y/production/999"
  );
  assert("production id extracted", productionIdFromUrl("https://vividseats.com/x/production/12345") === 12345);
  assert("production id missing returns null", productionIdFromUrl("https://vividseats.com/x/production/") === null);

  // Slug parsing
  const parsed = parseProductionSlug("https://vividseats.com/morgan-wallen-tickets-nashville-bridgestone-arena-7-9-2026--floor/production/1");
  assert("slug parses location blob", parsed?.locationBlob === "nashville-bridgestone-arena-7-9-2026--floor");
  assert("slug parses local date", parsed && parsed.localDate.year === 2026 && parsed.localDate.month === 7 && parsed.localDate.day === 9);
  assert("slug without -tickets- marker fails to parse", parseProductionSlug("https://vividseats.com/some-random-path/production/1") === null);
  assert("slug without a date fails to parse", parseProductionSlug("https://vividseats.com/x-tickets-nodatehere/production/1") === null);
  assert("localDatesEqual true for identical dates", localDatesEqual({ year: 2026, month: 7, day: 9 }, { year: 2026, month: 7, day: 9 }));
  assert("localDatesEqual false for different days", !localDatesEqual({ year: 2026, month: 7, day: 9 }, { year: 2026, month: 7, day: 10 }));

  // Local date resolution
  assert("naive datetime without timezone is ambiguous", eventLocalDate({ datetime_iso: "2026-07-06T20:00:00" }) === null);
  assert("date-only datetime is ambiguous even with a timezone", eventLocalDate({ datetime_iso: "2026-07-06", timezone: "America/New_York" }) === null);
  const localDate = eventLocalDate({ datetime_iso: "2026-07-06T20:00:00", timezone: "America/New_York" });
  assert("naive datetime with IANA timezone resolves local date", localDate && localDate.year === 2026 && localDate.month === 7 && localDate.day === 6);
  const lateNight = eventLocalDate({ datetime_iso: "2026-07-07T02:30:00Z", timezone: "America/Los_Angeles" });
  assert("zoned datetime resolves the venue-local calendar date, not the UTC date", lateNight && lateNight.month === 7 && lateNight.day === 6);
  // Shared resolver: an explicit numeric offset states the local wall time, so
  // its date prefix is usable without an IANA timezone. A UTC instant with no
  // timezone stays unresolved.
  const offsetOnly = eventLocalDate({ datetime_iso: "2026-07-02T00:30:00+02:00" });
  assert("numeric-offset datetime without a timezone resolves its stated local date", offsetOnly && offsetOnly.month === 7 && offsetOnly.day === 2);
  assert("UTC datetime without a timezone stays ambiguous", eventLocalDate({ datetime_iso: "2026-07-07T02:30:00Z" }) === null);

  // City / venue slug matching
  assert("exact city contained in blob matches", cityMatchesSlug("Nashville", "nashville-bridgestone-arena-7-9-2026--floor"));
  assert("missing city fails safe", !cityMatchesSlug("", "nashville-bridgestone-arena-7-9-2026--floor"));
  assert("a venue filed under its own town matches", cityMatchesSlug("Queens", "flushing-citi-field-7-16-2027--concerts"));
  assert("Saint and St. are one city", cityMatchesSlug("Saint Louis", "st-louis-chaifetz-arena-7-29-2027"));
  assert("amphitheater spelling variance matches", venueMatchesSlug("Hollywood Casino Amphitheater", "maryland-heights-hollywood-casino-amphitheatre-mo-6-8-2027--concerts-rock", "Maryland Heights"));
  assert("saint / st. in the venue name matches", venueMatchesSlug("St Augustine Amphitheatre", "saint-augustine-saint-augustine-amphitheatre-6-26-2027--concerts-rock", "Saint Augustine"));
  assert("stadium and arena of one name stay two venues", !venueMatchesSlug("Wembley Stadium", "london-wembley-arena-7-16-2027--concerts", "London"));
  assert("the reverse Elmont pair is kept", cityMatchesSlug("Elmont", "belmont-park-ubs-arena-7-16-2027--concerts"));
  assert("a different venue in the same town is still rejected", !venueMatchesSlug("Hollywood Casino Amphitheater", "maryland-heights-saint-louis-music-park-6-8-2027--concerts-rock", "Maryland Heights"));
  assert("wrong city rejected", !cityMatchesSlug("Reno", "nashville-bridgestone-arena-7-9-2026--floor"));
  assert(
    "metro city accepted",
    cityMatchesSlug("Inglewood", "los-angeles-kia-forum-7-9-2026--floor")
  );
  assert("venue containment in remainder matches", venueMatchesSlug("Bridgestone Arena", "nashville-bridgestone-arena-7-9-2026--floor", "Nashville"));
  assert("wrong venue rejected", !venueMatchesSlug("Allegiant Stadium", "nashville-bridgestone-arena-7-9-2026--floor", "Nashville"));
  assert("missing local venue fails safe", !venueMatchesSlug("", "nashville-bridgestone-arena-7-9-2026--floor", "Nashville"));

  // Candidate evaluation
  const dec20 = {
    normalizedUrl: "https://vividseats.com/olivia-rodrigo-tickets-las-vegas-t-mobile-arena-12-20-2026--floor/production/18211723",
    parsedSlug: { locationBlob: "las-vegas-t-mobile-arena-12-20-2026--floor", localDate: { year: 2026, month: 12, day: 20 } },
    sku: 18211723
  };
  const row = { city: "Las Vegas", venue: "T-Mobile Arena" };
  const rightDate = { year: 2026, month: 12, day: 20 };
  const wrongDate = { year: 2026, month: 12, day: 19 };
  assert("right-date listing verifies", evaluateCandidate(row, dec20, rightDate).ok);
  const wrongNight = evaluateCandidate(row, dec20, wrongDate);
  assert("wrong-night stored URL rejected", !wrongNight.ok && wrongNight.reasons.some((reason) => reason.includes("different night")));
  assert("ambiguous event local date rejected", !evaluateCandidate(row, dec20, null).ok);
  assert("city mismatch rejected", !evaluateCandidate({ ...row, city: "Reno" }, dec20, rightDate).ok);
  assert("venue mismatch rejected", !evaluateCandidate({ ...row, venue: "Allegiant Stadium" }, dec20, rightDate).ok);
  assert("unparsed slug rejected", !evaluateCandidate(row, { ...dec20, parsedSlug: null }, rightDate).ok);
  assert("invalid candidate URL rejected", !evaluateCandidate(row, { ...dec20, normalizedUrl: "https://vividseats.com/performers/1" }, rightDate).ok);

  // Decision matrix (structurally identical to verify-seatgeek-events.mjs)
  const good = { ok: true, reasons: [], url: dec20.normalizedUrl, sku: 18211723 };
  const bad = { ok: false, reasons: ["local date mismatch — likely a different night"], url: dec20.normalizedUrl, sku: 18211723 };
  assert("stored URL verifies", decideOutcome({ storedUrl: good.url, storedVerified: false, idCheck: good, discovery: null }).action === "verify");
  assert("failed stored URL + one candidate corrects", decideOutcome({ storedUrl: good.url, storedVerified: false, idCheck: bad, discovery: { candidates: [{ ...good, sku: 999, url: "https://vividseats.com/x/production/999" }] } }).action === "correct");
  assert("failed stored URL + no candidates (complete catalog) clears", decideOutcome({ storedUrl: good.url, storedVerified: false, idCheck: bad, discovery: { candidates: [] } }).action === "clear");
  assert("no stored URL + one candidate adds", decideOutcome({ storedUrl: "", storedVerified: false, idCheck: null, discovery: { candidates: [good] } }).action === "add");
  assert("no stored URL + no candidates is none", decideOutcome({ storedUrl: "", storedVerified: false, idCheck: null, discovery: { candidates: [] } }).action === "none");
  const nightOnly = { ...good, sku: 6742745, name: "Metallica" };
  const pass = { ...good, sku: 6742741, name: "Metallica - 2 Day Pass" };
  assert("a two-night pass gives way to the single night", withoutMultiDayPasses({ event_name: "Metallica: Life Burns Faster" }, [pass, nightOnly]).map((c) => c.sku).join() === "6742745");
  assert("'2-Day Pass' spelling is a pass too", withoutMultiDayPasses({}, [{ ...pass, name: "Metallica - 2-Day Pass" }, nightOnly]).length === 1);
  assert("an event that is itself a pass keeps both", withoutMultiDayPasses({ event_name: "2-DAY PASS: Blue October" }, [pass, nightOnly]).length === 2);
  assert("two non-pass listings stay ambiguous", withoutMultiDayPasses({}, [nightOnly, { ...nightOnly, sku: 2 }]).length === 2);
  assert("two passes and no night stay ambiguous", withoutMultiDayPasses({}, [pass, { ...pass, sku: 3 }]).length === 2);
  const taken = () => listingHolders([{ id: "other-row", vividseats_url: "https://www.vividseats.com/other-slug/production/18211723?x=1" }], "vivid-seats", "vividseats_url");
  const adds = { action: "add", url: good.url, sku: good.sku, notes: [] };
  const fixes = { ...adds, action: "correct" };
  assert("a listing another row holds under a different URL is reported, not written", refuseHeldListing(adds, "this-row", taken()).action === "conflict" && refuseHeldListing(adds, "this-row", taken()).sku === null);
  assert("a stored link that failed its check is withdrawn when its replacement is taken", refuseHeldListing(fixes, "this-row", taken(), { storedFailed: true }).action === "clear");
  assert("a stored link nobody disproved stays when its replacement is taken", refuseHeldListing(fixes, "this-row", taken()).action === "conflict");
  const afterClear = (options) => { const map = taken(); refuseHeldListing({ action: "clear", url: "", notes: [] }, "other-row", map, options); return refuseHeldListing(adds, "this-row", map).action; };
  assert("a cleared row frees its listing for the right show, unless nothing is withdrawn", afterClear({}) === "add" && afterClear({ addOnly: true }) === "conflict");
  assert("a free listing, or the row's own, is still written", refuseHeldListing(adds, "other-row", taken()).action === "add" && refuseHeldListing(adds, "this-row", new Map()).action === "add");
  assert("ambiguous candidates conflict", decideOutcome({ storedUrl: "", storedVerified: false, idCheck: null, discovery: { candidates: [good, { ...good, sku: 2 }] } }).action === "conflict");
  assert("previously verified + gone unverifies", decideOutcome({ storedUrl: good.url, storedVerified: true, idCheck: bad, discovery: { candidates: [] } }).action === "unverify");
  assert("incomplete catalog (discovery null) never clears", decideOutcome({ storedUrl: good.url, storedVerified: false, idCheck: bad, discovery: null }).action === "none");

  // Write shape (must satisfy scripts/validate-events.py provider-links rules)
  const today = "2026-07-09";
  const eventToVerify = { id: "e1", vividseats_url: good.url, provider_links: { "vivid-seats": { event_id: null, url: null, verified: false, last_verified_at: null, availability_status: "not_checked" } } };
  applyOutcomeToEvent(eventToVerify, { action: "verify", url: good.url, sku: 18211723, notes: [] }, today);
  const written = eventToVerify.provider_links["vivid-seats"];
  assert("verify writes provenance", written.verified === true && written.url === eventToVerify.vividseats_url && written.event_id === 18211723 && written.last_verified_at === today && written.availability_status === "listed");
  const eventToClear = { id: "e2", vividseats_url: good.url, provider_links: { "vivid-seats": { verified: true, url: good.url, event_id: 18211723, last_verified_at: "2026-07-01", availability_status: "listed" } } };
  applyOutcomeToEvent(eventToClear, { action: "unverify", url: "", sku: null, notes: [] }, today);
  assert("unverify clears url and provenance", eventToClear.vividseats_url === "" && eventToClear.provider_links["vivid-seats"].verified === false && eventToClear.provider_links["vivid-seats"].last_verified_at === null);
  assert("none action writes nothing", applyOutcomeToEvent({ id: "e3" }, { action: "none", url: "", sku: null, notes: [] }, today) === false);

  // toCandidate
  assert("toCandidate builds a normalized candidate from a Marketplace row", (() => {
    const candidate = toCandidate({ Name: "Morgan Wallen", Offers: [{ Sku: "18211723", OriginalUrl: "https://vividseats.com/morgan-wallen-tickets-nashville-bridgestone-arena-7-9-2026--floor/production/18211723?utm_term=x" }] });
    return candidate?.sku === 18211723 && candidate.normalizedUrl === "https://vividseats.com/morgan-wallen-tickets-nashville-bridgestone-arena-7-9-2026--floor/production/18211723" && candidate.parsedSlug?.localDate.month === 7;
  })());
  assert("toCandidate records field names and time-like strings, never values of other fields", (() => {
    const candidate = toCandidate({ Name: "TSO", Bullets: ["2026-12-18T15:00", "Hershey"], Offers: [{ Sku: "7536595", OriginalUrl: "https://vividseats.com/tso-tickets-hershey-giant-center-12-18-2026/production/7536595", Price: 99 }] });
    return candidate.catalogShape.includes("item[Bullets,Name,Offers]") && candidate.catalogShape.includes("time-like[2026-12-18T15:00]") && !candidate.catalogShape.includes("Hershey");
  })());
  assert("toCandidate rejects a row with no offers", toCandidate({ Name: "X", Offers: [] }) === null);
  assert("toCandidate rejects a non-numeric Sku", toCandidate({ Offers: [{ Sku: "abc", OriginalUrl: "https://vividseats.com/x/production/1" }] }) === null);
  assert("Impact Marketplace requests ask for JSON", basicAuthHeader("sid", "token").Accept === "application/json");

  // Selection policy
  const registryBySlug = new Map([
    ["ok-artist", { slug: "ok-artist", review_status: "verified" }],
    ["apostrophe-artist", { slug: "apostrophe-artist", review_status: "verified" }]
  ]);
  const artistNameBySlug = new Map([["ok-artist", "OK Artist"], ["apostrophe-artist", "O'Artist"]]);
  const selOptions = { artist: "", limit: null, recheckDays: DEFAULT_RECHECK_DAYS };
  const now = new Date("2026-07-09T12:00:00Z");
  const base = { artist_slug: "ok-artist", datetime_iso: "2026-09-01T00:00:00Z", timezone: "America/New_York", city: "X", venue: "Y" };
  const selection = selectEvents([
    { ...base, id: "s0", datetime_iso: "2026-05-15T22:30:00Z" },
    { ...base, id: "s1" },
    { ...base, id: "s2", vividseats_url: "https://vividseats.com/x/production/1" },
    { ...base, id: "s3", vividseats_url: "https://vividseats.com/x/production/2", provider_links: { "vivid-seats": { verified: true, url: "https://vividseats.com/x/production/2", last_verified_at: "2026-07-08" } } },
    { ...base, id: "s4", vividseats_url: "https://vividseats.com/x/production/3", provider_links: { "vivid-seats": { verified: true, url: "https://vividseats.com/x/production/3", last_verified_at: "2026-06-01" } } },
    { ...base, id: "s5", datetime_iso: "2026-09-01T20:00:00", timezone: "" },
    { id: "s6", artist_slug: "unknown-artist", datetime_iso: "2026-09-01T00:00:00Z" },
    { ...base, artist_slug: "apostrophe-artist", id: "s7" },
    { ...base, id: "s8", datetime_iso: "2026-09-01T20:00:00+02:00", timezone: "" },
    { ...base, id: "s9", datetime_iso: "2026-09-01T20:00:00Z", timezone: "" }
  ], registryBySlug, artistNameBySlug, selOptions, now);
  const selectedIds = selection.selected.map((event) => event.id);
  assert("event with no url selected for discovery", selectedIds.includes("s1"));
  assert("unverified stored URL selected for backfill", selectedIds.includes("s2"));
  assert("fresh provenance not re-checked", !selectedIds.includes("s3"));
  assert("stale provenance re-checked", selectedIds.includes("s4"));
  assert("ambiguous datetime skipped with reason", selection.skipped.some((row) => row.event.id === "s5" && row.reason.includes("local date unresolved")));
  assert("numeric-offset event with no timezone is now selectable", selectedIds.includes("s8"));
  assert("UTC event with no timezone stays skipped", !selectedIds.includes("s9") && selection.skipped.some((row) => row.event.id === "s9" && row.reason.includes("local date unresolved")));
  assert("unregistered artist skipped with reason", selection.skipped.some((row) => row.event.id === "s6"));
  assert("apostrophe artist is selected (queried with guarded escapes)", selectedIds.includes("s7"));
  assert("backslash escape for an apostrophe name", impactNameLiteral("Guns N' Roses", "backslash") === "Guns N\\' Roses");
  assert("doubled-quote escape for an apostrophe name", impactNameLiteral("Guns N' Roses", "double") === "Guns N'' Roses");
  assert("names without an apostrophe are unchanged", impactNameLiteral("Metallica", "double") === "Metallica");
  assert("past event skipped, never touched", !selectedIds.includes("s0") && selection.skipped.some((row) => row.event.id === "s0" && row.reason.includes("past")));

  let failed = 0;
  for (const check of checks) {
    if (!check.pass) failed += 1;
    console.log(`${check.pass ? "PASS" : "FAIL"}  ${check.label}`);
  }
  console.log(`\n${checks.length - failed}/${checks.length} checks passed.`);
  return failed === 0 ? 0 : 1;
}

// ─── Main ───────────────────────────────────────────────────────────────────

function parseArgs(argv) {
  const options = {
    apply: false,
    artist: "",
    limit: null,
    delayMs: DEFAULT_REQUEST_DELAY_MS,
    maxApiCalls: null,
    maxRuntimeMs: DEFAULT_MAX_RUNTIME_MS,
    recheckDays: DEFAULT_RECHECK_DAYS,
    json: false,
    logPath: LOG_PATH,
    selfTest: false,
    help: false
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const next = () => {
      const value = argv[i + 1];
      if (value === undefined || value.startsWith("--")) throw new Error(`${arg} requires a value`);
      i += 1;
      return value;
    };
    if (arg === "--apply") options.apply = true;
    else if (arg === "--artist") options.artist = clean(next(), 120);
    else if (arg === "--limit") options.limit = Math.max(1, Number.parseInt(next(), 10) || 1);
    else if (arg === "--delay-ms") options.delayMs = Math.max(0, Number.parseInt(next(), 10) || 0);
    else if (arg === "--max-api-calls") options.maxApiCalls = Math.max(1, Number.parseInt(next(), 10) || 1);
    else if (arg === "--max-runtime-ms") { const v = Math.max(0, Number.parseInt(next(), 10) || 0); options.maxRuntimeMs = v === 0 ? null : v; }
    else if (arg === "--recheck-days") options.recheckDays = Math.max(0, Number.parseInt(next(), 10) || 0);
    else if (arg === "--json") options.json = true;
    else if (arg === "--log-path") options.logPath = path.resolve(REPO_ROOT, next());
    else if (arg === "--self-test") options.selfTest = true;
    else if (arg === "--help" || arg === "-h") options.help = true;
    else throw new Error(`Unknown option: ${arg}`);
  }
  return options;
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    console.log("See the header comment in scripts/sync-vividseats-events.mjs for usage.");
    return 0;
  }
  if (options.selfTest) return selfTest();

  const accountSid = clean(process.env.IMPACT_VIVIDSEATS_ACCOUNT_SID, 255);
  const authToken = clean(process.env.IMPACT_VIVIDSEATS_AUTH_TOKEN, 255);
  if (!accountSid || !authToken) {
    console.error("IMPACT_VIVIDSEATS_ACCOUNT_SID/IMPACT_VIVIDSEATS_AUTH_TOKEN are not set — nothing checked, nothing written (safe no-op).");
    return 0;
  }

  const events = JSON.parse(await fs.readFile(EVENTS_PATH, "utf8"));
  if (!Array.isArray(events)) throw new Error("public/data/events.json must contain an array");
  const registry = JSON.parse(await fs.readFile(REGISTRY_PATH, "utf8"));
  const registryBySlug = new Map((Array.isArray(registry?.artists) ? registry.artists : []).map((artist) => [clean(artist.slug), artist]));
  const artists = JSON.parse(await fs.readFile(ARTISTS_PATH, "utf8"));
  const artistNameBySlug = new Map((Array.isArray(artists) ? artists : []).map((artist) => [clean(artist.slug), clean(artist.name, 200)]));

  const now = new Date();
  const today = isoDate(now);
  const { selected, skipped } = selectEvents(events, registryBySlug, artistNameBySlug, options, now);
  const runState = { apiCalls: 0, rateLimitResponses: 0, networkRetries: 0, startedAt: Date.now(), stopReason: "" };
  const results = [];
  const changedIds = new Set();
  const holders = listingHolders(events, "vivid-seats", "vividseats_url");

  const eventsByArtist = new Map();
  for (const event of selected) {
    const slug = clean(event.artist_slug, 120);
    if (!eventsByArtist.has(slug)) eventsByArtist.set(slug, []);
    eventsByArtist.get(slug).push(event);
  }

  artistLoop:
  for (const [slug, artistEvents] of eventsByArtist) {
    if (runState.stopReason) break;
    const artistName = artistNameBySlug.get(slug);
    const catalog = await fetchArtistCatalog(artistName, accountSid, authToken, options, runState);
    if (catalog.authFailure) {
      runState.stopReason = "auth_or_config_error";
      break;
    }
    if (catalog.stopReason === "api_call_limit_reached" || catalog.stopReason === "rate_limited" || catalog.stopReason === "deadline_exceeded") {
      runState.stopReason = catalog.stopReason;
      break;
    }
    if (catalog.stopReason === "api_error") {
      for (const event of artistEvents) {
        results.push({
          showId: event.id,
          artist: slug,
          action: "api_error",
          sku: null,
          url: "",
          notes: [`Vivid Seats Marketplace Products query for '${artistName}' failed (${catalog.apiErrorStatus ? `HTTP ${catalog.apiErrorStatus}` : `network/timeout after ${NETWORK_MAX_RETRIES + 1} attempts`}) — transient; nothing written, retried next run`],
          applied: false
        });
      }
      continue artistLoop;
    }

    const bySku = new Map(catalog.candidates.map((candidate) => [candidate.sku, candidate]));

    for (const event of artistEvents) {
      const localDate = eventLocalDate(event);
      const storedUrl = clean(event.vividseats_url, 2048);
      const storedId = isValidVividSeatsEventUrl(storedUrl) ? productionIdFromUrl(storedUrl) : null;
      const storedVerified = event?.provider_links?.["vivid-seats"]?.verified === true;

      let idCheck = null;
      if (storedId !== null) {
        const found = bySku.get(storedId);
        if (found) {
          idCheck = evaluateCandidate(event, found, localDate);
        } else if (catalog.complete) {
          idCheck = { ok: false, reasons: [`stored production id ${storedId} not found in the fully-paginated Vivid Seats catalog for '${artistName}' (confirmed gone)`], url: storedUrl, sku: storedId };
        }
        // else: catalog incomplete — inconclusive, idCheck stays null, falls through to discovery.
      }

      let discovery = null;
      if (!idCheck?.ok) {
        const seen = new Set();
        const passing = [];
        for (const candidate of catalog.candidates) {
          const evaluated = evaluateCandidate(event, candidate, localDate);
          if (evaluated.ok && !seen.has(evaluated.sku)) {
            seen.add(evaluated.sku);
            passing.push(evaluated);
          }
        }
        if (passing.length > 0 || catalog.complete) {
          discovery = { candidates: withoutMultiDayPasses(event, passing) };
        }
        // else: catalog incomplete and zero matches — leave discovery null so
        // decideOutcome never clears/un-verifies on inconclusive absence.
      }

      const outcome = refuseHeldListing(decideOutcome({ storedUrl, storedVerified, idCheck, discovery }), event.id, holders, { storedFailed: idCheck?.ok === false });
      const applied = options.apply ? applyOutcomeToEvent(event, outcome, today) : false;
      if (applied) changedIds.add(event.id);
      if (outcome.action === "correct" && storedUrl) outcome.notes.push(`replaced ${storedUrl}`);
      // Name the listings an ambiguity is between, so the log shows what a
      // tie-break would have to tell apart. Nothing is written from this.
      if (discovery && discovery.candidates.length > 1 && (outcome.action === "conflict" || outcome.action === "clear")) {
        if (discovery.candidates[0]?.catalogShape) outcome.notes.push(`catalog fields (diagnostic): ${discovery.candidates[0].catalogShape}`);
        outcome.notes.push(`candidates: ${discovery.candidates.map((candidate) => `${candidate.url || candidate.sku}${candidate.name ? ` ("${candidate.name}")` : ""}`).join(", ")}`);
      }
      results.push({
        showId: event.id,
        artist: slug,
        action: outcome.action,
        sku: outcome.sku,
        url: outcome.url,
        notes: outcome.notes,
        applied
      });
    }
  }

  const authFailure = runState.stopReason === "auth_or_config_error";
  if (options.apply && changedIds.size > 0 && !authFailure) {
    await fs.writeFile(EVENTS_PATH, `${JSON.stringify(events, null, 2)}\n`);
    const partitionFiles = await syncPartitions(events, changedIds);
    // events.json's third generated view: the shards the router reads
    // (scripts/lib/event-shards.mjs). Rewritten in full, as events:partition would.
    await writeEventShards(REPO_ROOT, events);
    console.error(`Wrote ${changedIds.size} event update(s) to events.json and ${partitionFiles.length} partition file(s).`);
  } else if (authFailure && changedIds.size > 0) {
    console.error(`Auth/config failure mid-run — discarding ${changedIds.size} in-memory update(s); nothing written.`);
  }

  const count = (action) => results.filter((row) => row.action === action).length;
  const summary = {
    mode: options.apply ? "apply" : "dry-run",
    selected: selected.length,
    preskipped: skipped.length,
    api_calls: runState.apiCalls,
    rate_limit_responses: runState.rateLimitResponses,
    network_retries: runState.networkRetries,
    verified: count("verify"),
    added: count("add"),
    corrected: count("correct"),
    cleared: count("clear"),
    unverified: count("unverify"),
    conflicts: count("conflict"),
    no_candidates: results.filter((row) => row.action === "none").length,
    api_errors: count("api_error"),
    stop_reason: runState.stopReason,
    wrote_events_json: options.apply && changedIds.size > 0 && !authFailure
  };

  await fs.writeFile(options.logPath, renderLog(results, skipped, summary));

  if (options.json) {
    console.log(JSON.stringify({ summary, results, skipped: skipped.map((row) => ({ showId: row.event.id, reason: row.reason })) }, null, 2));
  } else {
    console.log(`Vivid Seats ${summary.mode} sync: ${summary.selected} selected, ${summary.verified} verified, ${summary.added} added, ${summary.corrected} corrected, ${summary.cleared} cleared, ${summary.unverified} un-verified, ${summary.conflicts} conflict(s), ${summary.no_candidates} without a qualifying listing, ${summary.preskipped} skipped pre-API.`);
    console.log(`API calls: ${summary.api_calls}${summary.stop_reason ? ` (stopped early: ${summary.stop_reason})` : ""}`);
    console.log(`Audit log: ${path.relative(REPO_ROOT, options.logPath)}`);
    for (const row of results) {
      if (row.action !== "none" || row.notes.length) {
        console.log(`  ${row.showId} [${row.artist}] → ${row.action}${row.applied ? " (applied)" : ""}${row.url ? ` ${row.url}` : ""}${row.notes.length ? ` — ${row.notes.join("; ")}` : ""}`);
      }
    }
  }
  if (authFailure) {
    console.error("Impact API rejected the credentials (HTTP 401/403) — run aborted with no writes. Check IMPACT_VIVIDSEATS_ACCOUNT_SID/IMPACT_VIVIDSEATS_AUTH_TOKEN.");
    return 1;
  }
  return 0;
}

if (import.meta.url === `file://${process.argv[1]}`) main().then((code) => {
  process.exitCode = code;
}).catch((error) => {
  console.error(`Error: ${clean(error?.message || error, 500)}`);
  process.exitCode = 1;
});

export { applyOutcomeToEvent, decideOutcome, evaluateCandidate, eventLocalDate, renderLog, toCandidate };
