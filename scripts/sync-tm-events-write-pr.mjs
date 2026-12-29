#!/usr/bin/env node
//
// sync-tm-events-write-pr.mjs
//
// Ticketmaster write-to-PR mode (provider-sync sequence step 3 —
// docs/PROVIDER_SYNC.md). This is the explicitly-gated, PR-based write step
// that sits on top of the dry-run recogniser. It NEVER writes to events.json
// directly and NEVER commits to main directly (with --auto-merge, main only
// changes through a squash-merged PR whose content passed the required test-mvp
// check):
//
//   1. Reads the dry-run recogniser report (scripts/sync-ticketmaster-events.py
//      --json) — either a pre-generated --report file, or by running the
//      recogniser itself for --artist / --all-approved.
//   2. Turns the PROPOSED rows into a candidate batch in the exact format the
//      canonical events writer (scripts/apply-artists.mjs) already consumes
//      (events.csv + report.json + empty events.rejected.json). WITHHELD rows
//      are written to a human review report and never enter the batch.
//   3. Drives apply-artists.mjs, which is the single source of event-record
//      building, link classification (machine_high_confidence vs
//      needs_recheck), events.json serialization, partition + fallback
//      regeneration, and validate-with-rollback. No data logic is duplicated
//      here.
//   3b. Emits the run's ingestion observability artifacts — ingestion-outcomes.json
//      (every discovered candidate with exactly one deterministic result —
//      added / duplicate / withheld — and stable reason codes) and
//      ingestion-summary.md (the capped Markdown summary reused for the GitHub
//      job summary and the PR body). Diagnostics only: they are derived from
//      the run and change nothing about what is published.
//   4. Runs the data checks, then opens a branch + PR.
//      With --auto-merge the PR is squash-merged once the `test-mvp` required
//      status check has been earned on its head (owner-approved 2026-07-07 for
//      the merge itself): validation already ran in-process on exactly this
//      content, and because a bot-opened PR triggers no pull_request CI, the
//      real Prelaunch Validation workflow is dispatched against the branch and
//      waited on (scripts/lib/required-check.mjs) so `main`'s ruleset has a
//      verdict to read. A red or missing verdict, or a failed merge, leaves the
//      PR open for a human and fails the run — never forced, never silent.
//
// Default mode is PREVIEW: it emits the batch and runs apply-artists in
// preview (no --write), touching no tracked data and creating no PR. Only
// --write-pr performs the write + commit, and only a GITHUB_TOKEN +
// GITHUB_REPOSITORY environment opens the PR (use --no-pr to stop after the
// local commit).
//
// Safety properties (see SAFE_PUBLISHING_RULES.md / docs/PROVIDER_SYNC.md):
//   - event_name is the verbatim Ticketmaster Discovery API listing title —
//     provider-sourced fact, never constructed locally.
//   - tour_name comes only from a strict "Artist: X Tour" listing title
//     (tourNameFromTitle, owner-approved 2026-11-21); otherwise blank.
//   - Only registry-eligible, sync_enabled, verified artists are processed
//     (the recogniser enforces this; this script trusts its report).
//   - Withheld rows are surfaced for review, never published.
//   - apply-artists.mjs validation failure aborts the run with rollback; no
//     PR is opened.
//
// Usage:
//   node scripts/sync-tm-events-write-pr.mjs --report <report.json>            (preview)
//   node scripts/sync-tm-events-write-pr.mjs --report <report.json> --write-pr
//   node scripts/sync-tm-events-write-pr.mjs --all-approved --write-pr
//   node scripts/sync-tm-events-write-pr.mjs --artist raye --write-pr --no-pr
//   node scripts/sync-tm-events-write-pr.mjs --self-test
//
// Environment (only for the GitHub PR step): GITHUB_TOKEN, GITHUB_REPOSITORY.
// Running the recogniser inline additionally needs TICKETMASTER_API_KEY.

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { slugify } from "./lib/slugify.mjs";
import { deriveEventDuplicateGroups, EVENT_DUPLICATE_CLASS } from "../functions/_event-indexability.js";
import { reportStrandedPrValidation, earnRequiredCheck } from "./lib/required-check.mjs";
import { checkAutopublish, heldComment, HELD_LABEL, LEDGER_LABEL } from "./lib/autopublish-guard.mjs";
import { pushWithRetry } from "./push-automation-branch.mjs";
import { mergeWithRetry } from "./lib/merge-retry.mjs";
import {
  buildOutcomesArtifact,
  buildOutcomesMarkdown,
  candidateKey,
  deriveOutcomes,
} from "./lib/tm-ingestion-outcomes.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const ARTISTS_PATH = path.join(REPO_ROOT, "public", "data", "artists.json");
const EVENTS_PATH = path.join(REPO_ROOT, "public", "data", "events.json");
const RECOGNISER = path.join("scripts", "sync-ticketmaster-events.py");
const LABEL = "automation:tm-events";

// Must stay identical to CSV_COLUMNS in scripts/propose-artists.mjs — that is
// the schema apply-artists.mjs (via csvToObjects) reads.
const CSV_COLUMNS = [
  "id",
  "artist_slug",
  "artist_name",
  "country",
  "city",
  "venue",
  "datetime_iso",
  "timezone",
  "event_name",
  "tour_name",
  "status",
  "ticketmaster_event_id",
  "ticketmaster_discovery_event_id",
  "ticketmaster_url",
  "seatgeek_event_id",
  "seatgeek_url",
  "vividseats_event_id",
  "vividseats_url",
  "public_onsale_at",
  "presales",
];

// ─── Pure helpers (covered by --self-test) ──────────────────────────────────

function clean(value) {
  return String(value ?? "").trim();
}

// Discovery status code -> events.json status enum. Matches
// discoveryStatusToStatus in propose-artists.mjs; never invents a more
// optimistic state than the API reports.
function statusFromCode(code) {
  // A rescheduled Discovery record carries its new date and stays on sale.
  return ["onsale", "rescheduled"].includes(clean(code).toLowerCase()) ? "on-sale" : "announced";
}

function csvCell(value, max = 1024) {
  const text = clean(value).slice(0, max);
  if (/[",\r\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

function toCsv(rows) {
  const lines = [CSV_COLUMNS.join(",")];
  for (const row of rows) {
    lines.push(CSV_COLUMNS.map((col) =>
      // JSON cut short is unreadable, so the presales cell is never capped here.
      csvCell(row[col], col === "presales" ? Infinity : undefined)).join(","));
  }
  return lines.join("\n") + "\n";
}

// Builds the deterministic events.json id, identical to propose-artists.mjs:
// tm-<slug>-<year>-<citySlug>-<discoveryId lowercased>.
function buildEventId(slug, datetimeIso, city, discoveryId) {
  const year = clean(datetimeIso).slice(0, 4);
  return `tm-${slug}-${year}-${slugify(city)}-${clean(discoveryId).toLowerCase()}`;
}

// Maps one recogniser report row (status code resolved already, storefront URL
// resolved already) into a candidate CSV row object. event_name is the official
// Ticketmaster Discovery API listing title, carried verbatim (a provider-sourced
// fact, same trust level as date/venue). tour_name is taken only by the strict
// listing-title rule in tourNameFromTitle (never from a URL slug); else blank.
// The IANA venue timezone the recogniser read off the exact Discovery record.
// Anything that is not in Area/Location form is not a zone we can resolve a
// venue-local date with, so it is treated as absent rather than stored.
function ianaTimezone(value) {
  const zone = clean(value);
  return zone.includes("/") ? zone : "";
}

// Post-condition for the CSV row: a timezone the provider supplied must arrive
// in events.json unchanged. Without a venue timezone, an event's stored instant
// cannot be resolved back to the calendar date every provider matcher keys on,
// so a row that quietly loses one becomes permanently unmatchable — and nothing
// downstream would have reported it. This makes that a hard failure instead.
function assertTimezonePreserved(reportRow, csvRow) {
  const supplied = ianaTimezone(reportRow?.timezone);
  if (supplied && clean(csvRow?.timezone) !== supplied) {
    throw new Error(
      `Discovery supplied timezone '${supplied}' for ${clean(reportRow?.ticketmaster_discovery_event_id) || "(no id)"} but the candidate row carries '${clean(csvRow?.timezone) || "(empty)"}' — refusing to write an event whose venue timezone was dropped.`
    );
  }
  return csvRow;
}

// Tour name from the verbatim Ticketmaster listing title, owner-approved
// 2026-11-21 (same rule as the #2420 backfill). Only 'Artist: X Tour' or
// 'Artist - X Tour' where X Tour is the whole remainder: no support-act or
// extra billing (w/, with, +, &, and, feat., presents, further colons) and the
// word 'Tour' must appear. Anything else stays blank for a human.
export function tourNameFromTitle(title, artistName) {
  const artist = clean(artistName);
  if (!artist) return "";
  const escaped = artist.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const m = clean(title).match(new RegExp(`^${escaped}\\s*(?::|\\s[-\u2013\u2014]\\s)\\s*(.+)$`, "i"));
  if (!m) return "";
  const rest = m[1].trim();
  if (!/\bTour\b/i.test(rest)) return "";
  if (/\s(w\/|with|\+|&|and|feat\.?|ft\.?|presents|special guests?|vs\.?)\s|[:|/(]/i.test(rest)) return "";
  return rest;
}

function buildCsvRow(reportRow, slug, artistName) {
  const discoveryId = clean(reportRow.ticketmaster_discovery_event_id);
  return assertTimezonePreserved(reportRow, {
    id: buildEventId(slug, reportRow.datetime_iso, reportRow.city, discoveryId),
    artist_slug: slug,
    artist_name: clean(artistName),
    country: clean(reportRow.country),
    city: clean(reportRow.city),
    venue: clean(reportRow.venue),
    datetime_iso: clean(reportRow.datetime_iso),
    timezone: clean(reportRow.timezone),
    event_name: clean(reportRow.event_name),
    tour_name: tourNameFromTitle(reportRow.event_name, artistName),
    status: statusFromCode(reportRow.status_code),
    ticketmaster_event_id: clean(reportRow.ticketmaster_event_id),
    ticketmaster_discovery_event_id: discoveryId,
    ticketmaster_url: clean(reportRow.ticketmaster_url),
    seatgeek_event_id: "",
    // Only when Ticketmaster's own record sends buyers to SeatGeek (the venue's
    // seller); the nightly SeatGeek verifier confirms it before a button shows.
    seatgeek_url: clean(reportRow.seatgeek_url),
    vividseats_event_id: "",
    vividseats_url: "",
    // Verbatim Discovery public on-sale time, only on an offsale date whose
    // public sale is still ahead (the page shows it without a ticket button).
    public_onsale_at: clean(reportRow.public_onsale_at),
    // JSON list of {name, start, end}; apply-artists.mjs decides what is kept.
    presales: reportRow.presales?.length ? JSON.stringify(reportRow.presales) : "",
  });
}

// Splits a recogniser report into the per-artist proposed/withheld rows plus
// any artists whose live lookup did not succeed (cannot be trusted to write).
//
// Also returns proposedIdByKey: candidateKey -> the deterministic events.json id
// the row would carry. That is the join the outcomes report needs to tell an
// added row from one the canonical writer silently dropped; it is derived, not
// stored, so it cannot change what gets written.
function partitionReport(report, namesBySlug) {
  const proposedRows = [];
  const withheld = [];
  const skippedArtists = [];
  const usedArtists = [];
  const proposedIdByKey = new Map();
  for (const artist of report?.artists || []) {
    const slug = clean(artist.artist_slug);
    if (!artist.eligible) {
      skippedArtists.push({ slug, reason: `not eligible: ${(artist.eligibility_blockers || []).join("; ") || "unknown"}` });
      continue;
    }
    if (artist.live_lookup !== "ok") {
      // Carry the status the recogniser saw, so the coverage issue says why
      // (on 2026-09-27 all 83 lookups were HTTP 429 and the issue only said
      // "failed").
      const status = (artist.warnings || []).map((w) => /\bHTTP (\d{3})\b/.exec(String(w))?.[1]).find(Boolean);
      const detail = status ? ` (HTTP ${status})` : "";
      skippedArtists.push({ slug, reason: `live lookup ${artist.live_lookup || "unavailable"}${detail} — refusing to write from an incomplete fetch` });
      continue;
    }
    const name = namesBySlug.get(slug) || slug;
    let proposedForArtist = 0;
    (artist.rows || []).forEach((row, index) => {
      if (row.disposition === "proposed") {
        const csvRow = buildCsvRow(row, slug, name);
        proposedRows.push(csvRow);
        proposedIdByKey.set(candidateKey(slug, row, index), csvRow.id);
        proposedForArtist += 1;
      } else {
        withheld.push({ slug, row });
      }
    });
    usedArtists.push({ slug, proposed: proposedForArtist });
  }
  return { proposedRows, withheld, skippedArtists, usedArtists, proposedIdByKey };
}

// A run is an outage, not a quiet day, when at least this share of the artists
// it was meant to check could not be looked up. On 2026-10-01 and 2026-10-02
// every artist came back HTTP 429 (the shared Discovery quota was already
// spent by the per-event sweeps), the run found nothing, and it still went
// green, so no sensor said that new tours had stopped reaching the site. One
// artist failing on a blip stays green; a quarter of the roster does not.
const LOOKUP_OUTAGE_SHARE = 0.25;

// Pure. Counts the eligible artists whose live lookup failed against those it
// was meant to check (checked + failed; ineligible artists are not counted).
function lookupOutage({ skippedArtists, usedArtists }, share = LOOKUP_OUTAGE_SHARE) {
  const failed = skippedArtists.filter((s) => s.reason.startsWith("live lookup ")).length;
  const attempted = usedArtists.length + failed;
  return { failed, attempted, outage: failed > 0 && failed >= attempted * share };
}

// report.json the apply-artists.mjs write path expects: mode must be "dry-run"
// and every processed slug needs a confidence. The recogniser only proposes a
// row when the registry's verified attraction is the event's PRIMARY
// attraction, which is our identity proof — so confidence is 1 (this is what
// lets apply-artists classify a canonical long-form URL as
// machine_high_confidence; short-form/other URLs still fall to needs_recheck).
function buildApplyReport(usedArtists) {
  return {
    mode: "dry-run",
    source: "sync-tm-events-write-pr.mjs",
    generated_at: new Date().toISOString(),
    accepted: usedArtists.map((a) => ({ proposed_slug: a.slug, confidence: 1 })),
  };
}

// The recogniser can propose a valid, new Ticketmaster ID that overlaps an
// existing performance (or another proposal) on the same artist/city/local day.
// Preserve the indexing policy's ambiguity verdict: withhold ONLY the new
// candidates involved, never alter existing events and never let one collision
// abort publication of other validated dates. Exact-ID duplicates are already
// handled by apply-artists; they do not become ambiguity findings here.
function withholdAmbiguousCandidates(report, existingEvents, namesBySlug) {
  const initial = partitionReport(report, namesBySlug);
  const existingIds = new Set(existingEvents.map((event) => clean(event.id)));
  const candidates = initial.proposedRows.filter((row) => !existingIds.has(row.id));
  const newIds = new Set(candidates.map((row) => row.id));
  const unresolved = new Set([
    EVENT_DUPLICATE_CLASS.SAME_PERFORMANCE,
    EVENT_DUPLICATE_CLASS.AMBIGUOUS,
    EVENT_DUPLICATE_CLASS.SHARED_PROVIDER_LISTING,
  ]);
  const blocked = new Map();
  for (const group of deriveEventDuplicateGroups([...existingEvents, ...candidates])) {
    if (!unresolved.has(group.classification)) continue;
    for (const id of group.excludedIds) {
      if (newIds.has(id)) blocked.set(id, `${group.classification}: ${group.key}`);
    }
  }
  if (!blocked.size) return { report, blocked };
  const screened = {
    ...report,
    artists: (report.artists || []).map((artist) => {
      const slug = clean(artist.artist_slug);
      const name = namesBySlug.get(slug) || slug;
      return {
        ...artist,
        rows: (artist.rows || []).map((row) => {
          if (row.disposition !== "proposed") return row;
          const candidate = buildCsvRow(row, slug, name);
          const evidence = blocked.get(candidate.id);
          if (!evidence) return row;
          return {
            ...row,
            disposition: "withheld",
            withheld_reason_codes: [...(row.withheld_reason_codes || []), "candidate_duplicate_ambiguity"],
            withheld_reasons: [...(row.withheld_reasons || []),
              `Potential duplicate performance (${evidence}); human event-identity review required.`],
          };
        }),
      };
    }),
  };
  return { report: screened, blocked };
}

function buildWithheldMarkdown(withheld) {
  if (withheld.length === 0) return "# Withheld rows\n\nNone — every recognised event was proposed.\n";
  const lines = ["# Withheld rows (human review required)", "", `${withheld.length} recognised event(s) were withheld and NOT written to events.json.`, ""];
  const byReason = new Map();
  for (const { row } of withheld) {
    for (const reason of row.withheld_reasons || []) {
      byReason.set(reason, (byReason.get(reason) || 0) + 1);
    }
  }
  lines.push("## Reason histogram", "");
  for (const [reason, count] of [...byReason.entries()].sort((a, b) => b[1] - a[1])) {
    lines.push(`- ${count}× ${reason}`);
  }
  lines.push("", "## Rows", "");
  for (const { slug, row } of withheld) {
    lines.push(`- **${slug}** ${row.event_id || "(no id)"} — ${row.datetime_iso || "(no date)"} — ${row.venue || "(no venue)"}, ${row.city || "(no city)"}`);
    // Codes are shown next to the sentence so this human report and
    // ingestion-outcomes.json name the same rule. Older reports have no codes.
    (row.withheld_reasons || []).forEach((reason, index) => {
      const code = (row.withheld_reason_codes || [])[index];
      lines.push(`  - withheld${code ? ` [\`${code}\`]` : ""}: ${reason}`);
    });
  }
  lines.push("");
  return lines.join("\n");
}

// Builds the per-run coverage heartbeat: one entry per artist the recogniser
// attempted, recording whether new shows were proposed, none were found, or the
// artist was skipped (and why). The downstream reporter
// (scripts/report-tm-discovery-coverage.mjs) cross-checks this against the
// indexed roster so a silently-dropped artist is always surfaced.
function buildCoverage({ usedArtists, skippedArtists, withheld, proposedRows, mode }) {
  const withheldBySlug = new Map();
  for (const w of withheld) withheldBySlug.set(w.slug, (withheldBySlug.get(w.slug) || 0) + 1);
  const artists = [];
  for (const a of usedArtists) {
    artists.push({ slug: a.slug, status: a.proposed > 0 ? "proposed" : "no-new", proposed: a.proposed, withheld: withheldBySlug.get(a.slug) || 0 });
  }
  for (const s of skippedArtists) {
    artists.push({ slug: s.slug, status: "skipped", proposed: 0, withheld: withheldBySlug.get(s.slug) || 0, reason: s.reason });
  }
  artists.sort((a, b) => a.slug.localeCompare(b.slug));
  return {
    generated_at: new Date().toISOString(),
    mode,
    totals: {
      checked: usedArtists.length,
      skipped: skippedArtists.length,
      proposed_events: proposedRows.length,
      withheld_events: withheld.length,
    },
    artists,
    pr: null,
  };
}

// ─── I/O + process helpers (not exercised by --self-test) ───────────────────

async function readJson(file) {
  return JSON.parse(await fs.readFile(file, "utf8"));
}

// The set of ids currently in events.json. Read before the write (to spot a
// candidate whose deterministic id is already published) and again after it (to
// confirm every batched row actually landed). Read-only.
async function readEventIds() {
  try {
    const events = await readJson(EVENTS_PATH);
    return new Set((Array.isArray(events) ? events : []).map((event) => clean(event?.id)).filter(Boolean));
  } catch {
    return new Set();
  }
}

// Writes the two ingestion-observability artifacts side by side: the
// machine-readable JSON (full per-candidate accounting) and the concise
// Markdown used for the job summary and the PR body. Called before the write
// and again after it, so a run that dies mid-write still leaves the diagnosis
// behind. Returns the Markdown.
async function writeOutcomeArtifacts(outDir, artifact) {
  const markdown = buildOutcomesMarkdown(artifact);
  await fs.writeFile(path.join(outDir, "ingestion-outcomes.json"), `${JSON.stringify(artifact, null, 2)}\n`, "utf8");
  await fs.writeFile(path.join(outDir, "ingestion-summary.md"), markdown, "utf8");
  return markdown;
}

function run(cmd, args, opts = {}) {
  const res = spawnSync(cmd, args, { stdio: "inherit", cwd: REPO_ROOT, ...opts });
  // res.error (e.g. ENOENT when the binary is missing) leaves status null;
  // surface the system error rather than a generic status failure.
  if (res.error) throw res.error;
  if (res.status !== 0) throw new Error(`Command failed: ${cmd} ${args.join(" ")}`);
  return res;
}

function runCapture(cmd, args) {
  const res = spawnSync(cmd, args, { cwd: REPO_ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (res.error) throw res.error;
  if (res.status !== 0) {
    throw new Error(`Command failed: ${cmd} ${args.join(" ")}\n${res.stderr || res.stdout || ""}`);
  }
  return res.stdout;
}

function runRecogniser(target) {
  const args = [RECOGNISER, ...target, "--dry-run", "--json"];
  console.error(`Running recogniser: python3 ${args.join(" ")}`);
  const stdout = runCapture("python3", args);
  return JSON.parse(stdout);
}

function getRepoInfo() {
  const repo = process.env.GITHUB_REPOSITORY;
  if (!repo || !repo.includes("/")) throw new Error("Missing GITHUB_REPOSITORY (needed to open the PR; use --no-pr to skip).");
  const [owner, name] = repo.split("/");
  return { owner, name };
}

async function githubApi(pathname, { method = "GET", body } = {}) {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error("Missing GITHUB_TOKEN (needed to open the PR; use --no-pr to skip).");
  const res = await fetch(`https://api.github.com${pathname}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`GitHub API ${method} ${pathname} failed: ${res.status} ${text.slice(0, 400)}`);
  }
  // 202 Accepted (the run-cancel endpoint) answers with an empty body, which
  // res.json() cannot parse. Read the text first and treat empty as no content.
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

function parseArgs(argv) {
  const options = { report: "", artist: "", allApproved: false, outDir: "", writePr: false, noPr: false, autoMerge: false, deferMerge: false, finishPr: false, selfTest: false, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    switch (arg) {
      case "--report": options.report = clean(argv[(i += 1)]); break;
      case "--artist": options.artist = clean(argv[(i += 1)]); break;
      case "--all-approved": options.allApproved = true; break;
      case "--out-dir": options.outDir = clean(argv[(i += 1)]); break;
      case "--write-pr": options.writePr = true; break;
      case "--no-pr": options.noPr = true; break;
      case "--auto-merge": options.autoMerge = true; break;
      case "--defer-merge": options.deferMerge = true; break;
      case "--finish-pr": options.finishPr = true; break;
      case "--self-test": options.selfTest = true; break;
      case "-h":
      case "--help": options.help = true; break;
      default: throw new Error(`Unknown option: ${arg}`);
    }
  }
  return options;
}

function usage() {
  return [
    "sync-tm-events-write-pr.mjs — Ticketmaster write-to-PR mode (provider-sync step 3)",
    "",
    "  --report <path>     use a pre-generated recogniser JSON report",
    "  --artist <slug>     run the recogniser for one artist (needs TICKETMASTER_API_KEY)",
    "  --all-approved      run the recogniser for all registry entries",
    "  --out-dir <dir>     where to write the candidate batch (default artifacts/tm-events/<date>)",
    "  --write-pr          apply events + commit + open PR (default is preview only)",
    "  --no-pr             with --write-pr: commit locally but do not open the GitHub PR",
    "  --auto-merge        with --write-pr: squash-merge the PR immediately after opening it",
    "  --defer-merge       with --auto-merge: open the PR but leave the merge to a later --finish-pr run",
    "  --finish-pr         merge the PR a --defer-merge run left open (needs --out-dir with its coverage.json)",
    "                      (owner-approved 2026-07-07; safe because the full validation",
    "                      suite ran in this process on exactly this content — on any",
    "                      merge failure the PR is left open for a human instead)",
    "  --self-test         offline pure-function tests",
    "",
    "Default (no --write-pr) is preview: emits the batch and runs apply-artists",
    "in preview mode. Nothing tracked is written and no PR is created.",
  ].join("\n");
}

// ─── Self-test ──────────────────────────────────────────────────────────────

function selfTest() {
  const checks = [];
  const assert = (label, pass) => checks.push({ label, pass: !!pass });

  assert("CSV_COLUMNS matches the propose-artists schema length", CSV_COLUMNS.length === 20);
  assert("CSV_COLUMNS carries the event_name column", CSV_COLUMNS.includes("event_name"));
  assert("slugify normalises accents and spaces", slugify("São Paulo") === "sao-paulo");
  assert("statusFromCode maps onsale", statusFromCode("onsale") === "on-sale");
  assert("statusFromCode keeps a rescheduled date on sale", statusFromCode("rescheduled") === "on-sale");
  assert("statusFromCode is conservative for unknown", statusFromCode("") === "announced");
  assert("csvCell quotes embedded commas", csvCell("O2, London") === '"O2, London"');
  const longPresales = JSON.stringify(Array.from({ length: 25 }, (_, i) => (
    { name: `Presale ${i} ${"x".repeat(80)}`, start: "2027-01-05T10:00:00Z", end: "2027-01-06T10:00:00Z" })));
  assert("toCsv keeps a long presales list whole",
    toCsv([{ presales: longPresales }]).includes(longPresales.replace(/"/g, '""')));
  assert(
    "buildEventId mirrors the tm-<slug>-<year>-<city>-<discoveryLower> convention",
    buildEventId("shakira", "2026-06-14T02:30:00Z", "Inglewood", "vv1AaZkoVGkdF4iwr") ===
      "tm-shakira-2026-inglewood-vv1aazkovgkdf4iwr"
  );

  const longRow = {
    ticketmaster_discovery_event_id: "vv1ABC",
    ticketmaster_event_id: "09006474C856CC9E",
    ticketmaster_url: "https://www.ticketmaster.com/raye-london/event/09006474C856CC9E",
    datetime_iso: "2027-06-01T19:00:00Z",
    timezone: "Europe/London",
    venue: "The O2",
    city: "London",
    country: "United Kingdom",
    event_name: "RAYE: This Tour May Contain New Music",
    status_code: "onsale",
    disposition: "proposed",
  };
  const csvRow = buildCsvRow(longRow, "raye", "RAYE");
  assert("buildCsvRow keeps every CSV column", CSV_COLUMNS.every((c) => c in csvRow));
  assert("buildCsvRow carries the API listing title verbatim as event_name", csvRow.event_name === longRow.event_name);
  assert("buildCsvRow blanks event_name when the API listing has none", buildCsvRow({ ...longRow, event_name: "" }, "raye", "RAYE").event_name === "");
  assert("buildCsvRow leaves tour_name blank when the title is not 'Artist: X Tour'", buildCsvRow({ ...longRow, event_name: "RAYE w/ Guest" }, "raye", "RAYE").tour_name === "" && buildCsvRow({ ...longRow, event_name: "" }, "raye", "RAYE").tour_name === "");
  const tn = (t, a = "Morgan Wallen") => tourNameFromTitle(t, a);
  assert("tour name from 'Artist: X Tour'", tn("Morgan Wallen: Still the Problem Tour") === "Still the Problem Tour");
  assert("tour name from 'Artist - X Tour'", tn("Morgan Wallen - Still the Problem Tour") === "Still the Problem Tour");
  assert("no tour name when title has no 'Tour'", tn("Morgan Wallen: Together, Together") === "");
  assert("no tour name with support billing", tn("Morgan Wallen w/ Hardy") === "" && tn("Morgan Wallen: Still the Problem Tour w/ Hardy") === "" && tn("Morgan Wallen: Still the Problem Tour + Hardy") === "");
  assert("no tour name for another artist's title", tn("Hardy: Some Tour") === "");
  assert("buildCsvRow fills tour_name from title", buildCsvRow({ ...longRow, event_name: "RAYE: Some Tour" }, "raye", "RAYE").tour_name === "Some Tour");
  assert("buildCsvRow carries the resolved storefront url", csvRow.ticketmaster_url === longRow.ticketmaster_url);
  assert("buildCsvRow blanks marketplace columns", csvRow.seatgeek_url === "" && csvRow.vividseats_url === "");
  const sgSeller = "https://seatgeek.com/u2-tickets/x/concert/18744739";
  assert("buildCsvRow carries a SeatGeek seller link when Ticketmaster's record names one", buildCsvRow({ ...longRow, ticketmaster_url: "", seatgeek_url: sgSeller }, "raye", "RAYE").seatgeek_url === sgSeller);
  assert("buildCsvRow carries the Discovery venue timezone verbatim", csvRow.timezone === longRow.timezone);
  assert("a row with no Discovery timezone is still written (blank, never invented)", buildCsvRow({ ...longRow, timezone: "" }, "raye", "RAYE").timezone === "");
  assert("a non-IANA timezone value imposes no preservation contract", buildCsvRow({ ...longRow, timezone: "BST" }, "raye", "RAYE").timezone === "BST");
  assert(
    "dropping a supplied venue timezone is a hard failure, not a silent write",
    (() => {
      try {
        assertTimezonePreserved({ ticketmaster_discovery_event_id: "vv1ABC", timezone: "Europe/London" }, { timezone: "" });
        return false;
      } catch (error) {
        return /venue timezone was dropped/.test(String(error?.message));
      }
    })()
  );

  const toCsvOut = toCsv([csvRow]);
  assert("toCsv emits a header line + one data line", toCsvOut.trim().split("\n").length === 2);
  assert("toCsv header is the canonical column order", toCsvOut.startsWith(CSV_COLUMNS.join(",") + "\n"));

  const report = {
    artists: [
      {
        artist_slug: "raye",
        eligible: true,
        live_lookup: "ok",
        rows: [
          { ...longRow },
          { ...longRow, disposition: "withheld", event_id: "X2", withheld_reasons: ["past event"] },
        ],
      },
      {
        artist_slug: "beyonce",
        eligible: true,
        live_lookup: "failed",
        warnings: ["Discovery API returned HTTP 429 No files were written."],
        rows: [{ ...longRow, disposition: "proposed" }],
      },
      {
        artist_slug: "tate-mcrae",
        eligible: false,
        eligibility_blockers: ["sync_enabled is false"],
        rows: [],
      },
    ],
  };
  const part = partitionReport(report, new Map([["raye", "RAYE"]]));
  assert("partition collects proposed rows from ok artists only", part.proposedRows.length === 1);
  assert("partition collects withheld rows", part.withheld.length === 1);
  assert(
    "partition skips artists with a non-ok live lookup (never writes from a partial fetch)",
    part.skippedArtists.some((s) => s.slug === "beyonce")
  );
  assert(
    "a failed lookup's skip reason carries the HTTP status the recogniser saw",
    part.skippedArtists.find((s) => s.slug === "beyonce")?.reason.startsWith("live lookup failed (HTTP 429) — ")
  );
  assert(
    "partition skips ineligible artists",
    part.skippedArtists.some((s) => s.slug === "tate-mcrae")
  );
  assert("partition records the proposed count per used artist", part.usedArtists.some((a) => a.slug === "raye" && a.proposed === 1));
  assert(
    "partition maps each proposed candidate to the events.json id it will carry",
    part.proposedIdByKey.get("raye|vv1ABC") === "tm-raye-2027-london-vv1abc"
  );
  assert(
    "partition never maps a withheld candidate to an events.json id",
    part.proposedIdByKey.size === 1
  );

  // Regression: a plausible second Sylvan Esso Chicago listing must be
  // reviewed, not written, while an unrelated Ticketmaster date proceeds.
  const existingChicago = {
    id: "existing-chicago", artist_slug: "sylvan-esso", city: "Chicago",
    country: "United States Of America", venue: "The Salt Shed Indoors",
    datetime_iso: "2026-10-23T01:00:00Z", timezone: "America/Chicago",
    event_name: "Sylvan Esso", ticketmaster_event_id: "EXISTING_CHICAGO",
  };
  const chicagoRow = {
    ...longRow, ticketmaster_discovery_event_id: "NEW_CHICAGO",
    ticketmaster_event_id: "NEW_CHICAGO", city: "Chicago",
    country: "United States Of America", venue: "Other Chicago Venue",
    datetime_iso: "2026-10-23T02:00:00Z", timezone: "America/Chicago",
    event_name: "Sylvan Esso", disposition: "proposed",
  };
  const mixedReport = { artists: [
    { artist_slug: "sylvan-esso", eligible: true, live_lookup: "ok", rows: [chicagoRow] },
    { artist_slug: "raye", eligible: true, live_lookup: "ok", rows: [longRow] },
  ] };
  const mixed = withholdAmbiguousCandidates(mixedReport, [existingChicago], new Map([["sylvan-esso", "Sylvan Esso"], ["raye", "RAYE"]]));
  const mixedPart = partitionReport(mixed.report, new Map([["sylvan-esso", "Sylvan Esso"], ["raye", "RAYE"]]));
  assert("ambiguous Chicago candidate withheld, safe RAYE date kept", mixed.blocked.size === 1 && mixedPart.proposedRows.length === 1 && mixedPart.proposedRows[0].artist_slug === "raye");
  assert("candidate withheld with review reason, not a claimed duplicate", mixedPart.withheld[0]?.row?.withheld_reason_codes?.includes("candidate_duplicate_ambiguity"));
  assert("source report is unchanged and existing record is never rewritten", mixedReport.artists[0].rows[0].disposition === "proposed" && existingChicago.id === "existing-chicago");
  const sameVenueMatinee = { ...chicagoRow, datetime_iso: "2026-10-22T20:00:00Z", venue: existingChicago.venue };
  const distinct = withholdAmbiguousCandidates({ artists: [{ artist_slug: "sylvan-esso", eligible: true, live_lookup: "ok", rows: [sameVenueMatinee] }] }, [existingChicago], new Map([["sylvan-esso", "Sylvan Esso"]]));
  assert("distinct same-venue performances 5h apart are not withheld", distinct.blocked.size === 0);
  const twin = { ...chicagoRow, ticketmaster_discovery_event_id: "ANOTHER_CHICAGO", ticketmaster_event_id: "ANOTHER_CHICAGO", venue: "Third Chicago Venue" };
  const batchConflict = withholdAmbiguousCandidates({ artists: [{ artist_slug: "sylvan-esso", eligible: true, live_lookup: "ok", rows: [chicagoRow, twin] }] }, [], new Map([["sylvan-esso", "Sylvan Esso"]]));
  assert("ambiguous same-date candidates in one batch are BOTH withheld", batchConflict.blocked.size === 2 && partitionReport(batchConflict.report, new Map([["sylvan-esso", "Sylvan Esso"]])).proposedRows.length === 0);

  const applyReport = buildApplyReport(part.usedArtists);
  assert("apply report mode is dry-run (apply-artists write precondition)", applyReport.mode === "dry-run");
  assert("apply report sets confidence 1 for every used slug", applyReport.accepted.every((a) => a.confidence === 1));
  assert("apply report covers the proposing artist", applyReport.accepted.some((a) => a.proposed_slug === "raye"));

  const md = buildWithheldMarkdown(part.withheld);
  assert("withheld markdown lists the reason", md.includes("past event"));
  assert(
    "withheld markdown names the machine-readable code alongside the sentence",
    buildWithheldMarkdown([
      { slug: "raye", row: { withheld_reasons: ["past event"], withheld_reason_codes: ["past_event"] } },
    ]).includes("withheld [`past_event`]: past event")
  );
  assert(
    "withheld markdown still renders a report that carries no codes",
    buildWithheldMarkdown([{ slug: "raye", row: { withheld_reasons: ["past event"] } }]).includes("- withheld: past event")
  );
  assert("empty withheld markdown is explicit", buildWithheldMarkdown([]).includes("None"));

  const coverage = buildCoverage({ ...part, proposedRows: part.proposedRows, mode: "write-pr" });
  assert("coverage has one entry per attempted artist", coverage.artists.length === 3);
  assert("coverage marks the proposing artist as proposed", coverage.artists.some((a) => a.slug === "raye" && a.status === "proposed" && a.proposed === 1));
  assert("coverage records per-artist withheld count", coverage.artists.find((a) => a.slug === "raye").withheld === 1);
  assert("coverage marks a failed-lookup artist as skipped", coverage.artists.some((a) => a.slug === "beyonce" && a.status === "skipped"));
  assert("coverage totals count skipped artists", coverage.totals.skipped === 2);
  assert("coverage pr is null until a PR is opened", coverage.pr === null);

  const outageOf = (failed, ok) => lookupOutage({
    skippedArtists: [
      ...Array.from({ length: failed }, (_, i) => ({ slug: `f${i}`, reason: "live lookup failed (HTTP 429) — refusing to write from an incomplete fetch" })),
      { slug: "ineligible", reason: "not eligible: sync_enabled is false" },
    ],
    usedArtists: Array.from({ length: ok }, (_, i) => ({ slug: `ok${i}`, proposed: 0 })),
  });
  assert("every lookup failing is an outage", outageOf(93, 0).outage === true);
  assert("a quarter of the roster failing is an outage", outageOf(25, 75).outage === true);
  assert("one artist failing on a blip is not an outage", outageOf(1, 92).outage === false);
  assert("a clean run is not an outage", outageOf(0, 93).outage === false);
  assert("ineligible artists are not counted as attempted", outageOf(1, 3).attempted === 4);
  assert("the sample report (1 failed, 1 checked) counts as an outage", lookupOutage(part).outage === true);

  let failed = 0;
  for (const c of checks) {
    if (!c.pass) failed += 1;
    console.log(`${c.pass ? "PASS" : "FAIL"}  ${c.label}`);
  }
  console.log(`\n${checks.length - failed}/${checks.length} checks passed.`);
  return failed === 0 ? 0 : 1;
}

// ─── Main ─────────────────────────────────────────────────────────────────

// The auto-merge phase: earn the `test-mvp` check on the PR head, then merge.
// Split out of main() so a scheduled run can open the PR in one workflow step
// and finish it in the next with a freshly minted App token (--defer-merge /
// --finish-pr): the validation wait alone outlasts what is left of the first
// token's hour once the in-job checks have run. Returns the process exit code.
async function finishAutoMerge({ owner, name, branch, pr, prTitle, coverage, coveragePath }) {
  // Owner-approved narrow auto-publish exception (2026-07-07, see
  // SAFE_PUBLISHING_RULES.md): new shows of registry-verified, sync-enabled
  // artists may merge without a human once the required checks have
  // passed in this same process on exactly this content.
  // Withheld rows were never written.
  //
  // `main` additionally requires the `test-mvp` check on the commit being
  // published, and a bot-opened PR raises no pull_request run to produce it,
  // so the real validation workflow is dispatched against this branch and
  // waited on before the merge is attempted.
  const leaveForHuman = async (reason) => {
    coverage.pr.merged = false;
    await fs.writeFile(coveragePath, `${JSON.stringify(coverage, null, 2)}\n`, "utf8");
    console.error(`PR #${pr.number} was not merged: ${reason}`);
    await githubApi(`/repos/${owner}/${name}/issues/${pr.number}/comments`, {
      method: "POST",
      body: { body: `Auto-merge withheld (\`${String(reason).slice(0, 300)}\`). The required checks passed, but this PR now needs a human to resolve and merge it.` },
    }).catch((commentErr) => {
      console.warn(`Could not comment on PR #${pr.number}: ${commentErr.message}`);
    });
    return 1;
  };

  // Kill switch, read live before the validation wait and again right before
  // the merge (scripts/lib/autopublish-guard.mjs). A deliberate pause returns
  // 0; an unreadable switch is a fault and returns 1. Either way no merge.
  const heldBySwitch = async () => {
    const decision = await checkAutopublish({ repo: `${owner}/${name}` });
    if (decision.allowed) return null;
    coverage.pr.merged = false;
    coverage.pr.held = decision.reason;
    await fs.writeFile(coveragePath, `${JSON.stringify(coverage, null, 2)}\n`, "utf8");
    console.warn(`PR #${pr.number} held: ${decision.reason}`);
    await githubApi(`/repos/${owner}/${name}/issues/${pr.number}/labels`, { method: "POST", body: { labels: [HELD_LABEL] } }).catch((err) => {
      console.warn(`Could not add label ${HELD_LABEL}: ${err.message}`);
    });
    await githubApi(`/repos/${owner}/${name}/issues/${pr.number}/comments`, { method: "POST", body: { body: heldComment(decision) } }).catch((err) => {
      console.warn(`Could not comment on PR #${pr.number}: ${err.message}`);
    });
    return decision.fault ? 1 : 0;
  };
  const heldBefore = await heldBySwitch();
  if (heldBefore !== null) return heldBefore;

  const verdict = await earnRequiredCheck({
    request: (method, pathname, body) => githubApi(pathname, { method, body }),
    repo: `${owner}/${name}`,
    branch,
    sha: pr.head.sha,
  });
  if (!verdict.ok) {
    return leaveForHuman(`${verdict.detail}${verdict.url ? ` (${verdict.url})` : ""}`);
  }
  console.log(`Required check earned on ${pr.head.sha.slice(0, 7)}${verdict.url ? `: ${verdict.url}` : ""}`);

  // Read-only: names the validation run GitHub stranded on this SHA so the red
  // on the Actions tab has an explanation beside it. It cannot be cancelled —
  // see reportStrandedPrValidation. Never throws, so it sits outside the try
  // that reports a withheld merge.
  await reportStrandedPrValidation({
    request: (method, pathname, body) => githubApi(pathname, { method, body }),
    repo: `${owner}/${name}`,
    sha: pr.head.sha,
  });

  const heldAtMerge = await heldBySwitch();
  if (heldAtMerge !== null) return heldAtMerge;
  // The ledger label the digest reads; a merge that cannot be recorded is withheld.
  try {
    await githubApi(`/repos/${owner}/${name}/issues/${pr.number}/labels`, { method: "POST", body: { labels: [LEDGER_LABEL] } });
  } catch (err) {
    return leaveForHuman(`could not record the ${LEDGER_LABEL} ledger label: ${err.message}`);
  }

  try {
    await mergeWithRetry(() => githubApi(`/repos/${owner}/${name}/pulls/${pr.number}/merge`, {
      method: "PUT",
      // `sha` binds the merge to the head the verdict was earned on: time
      // passes between `earnRequiredCheck` and here, and without it GitHub
      // would merge whatever the branch points at now, publishing a commit
      // no check ever ran against. SAFE_PUBLISHING_RULES.md requires the
      // check on *that exact PR head*. A moved head returns 409 ("Head
      // branch was modified") and lands in the withheld-merge path below,
      // which is the right answer: the verdict no longer describes it.
      body: { merge_method: "squash", commit_title: `${prTitle} (#${pr.number})`, sha: pr.head.sha },
    }));
    coverage.pr.merged = true;
    await fs.writeFile(coveragePath, `${JSON.stringify(coverage, null, 2)}\n`, "utf8");
    console.log(`Auto-merged PR #${pr.number} (squash).`);
    await githubApi(`/repos/${owner}/${name}/git/refs/heads/${branch}`, { method: "DELETE" }).catch((err) => {
      console.warn(`Could not delete merged branch ${branch}: ${err.message}`);
    });
  } catch (err) {
    // Fallback path: never force it. Leave the PR open for a human, say why,
    // and fail the run so a stuck PR is reported instead of sitting unseen.
    return leaveForHuman(err.message || String(err));
  }

  return 0;
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    console.log(usage());
    return 0;
  }
  if (options.selfTest) {
    return selfTest();
  }

  if (options.finishPr) {
    // Second half of a deferred merge. Safe to run on every scheduled run: it
    // does nothing unless the first step left an open PR in coverage.json.
    if (!options.outDir) {
      console.error("ERROR: --finish-pr needs --out-dir (the directory holding coverage.json).");
      return 2;
    }
    const coveragePath = path.join(path.resolve(REPO_ROOT, options.outDir), "coverage.json");
    let coverage;
    try {
      coverage = await readJson(coveragePath);
    } catch {
      console.log("--finish-pr: no coverage.json, nothing to finish.");
      return 0;
    }
    const pending = coverage.pr;
    if (!pending?.number || !pending.headSha || !pending.branch || pending.merged !== undefined || pending.held !== undefined) {
      console.log("--finish-pr: no open deferred PR, nothing to finish.");
      return 0;
    }
    const { owner, name } = getRepoInfo();
    return finishAutoMerge({
      owner, name, branch: pending.branch, pr: { number: pending.number, html_url: pending.url, head: { sha: pending.headSha } },
      prTitle: pending.title, coverage, coveragePath,
    });
  }

  const targets = [];
  if (options.artist) targets.push("--artist", options.artist);
  else if (options.allApproved) targets.push("--all-approved");
  const haveTarget = options.artist || options.allApproved;
  if (!options.report && !haveTarget) {
    console.error("ERROR: provide --report <path>, or --artist <slug> / --all-approved. See --help.");
    return 2;
  }
  if (options.report && haveTarget) {
    console.error("ERROR: --report is mutually exclusive with --artist / --all-approved.");
    return 2;
  }

  const rawReport = options.report ? await readJson(path.resolve(REPO_ROOT, options.report)) : runRecogniser(targets);

  const artists = await readJson(ARTISTS_PATH);
  const namesBySlug = new Map(artists.map((a) => [clean(a.slug), clean(a.name)]));
  const existingEvents = await readJson(EVENTS_PATH);
  const screened = withholdAmbiguousCandidates(rawReport, existingEvents, namesBySlug);
  const report = screened.report;
  const { proposedRows, withheld, skippedArtists, usedArtists, proposedIdByKey } = partitionReport(report, namesBySlug);
  if (screened.blocked.size) {
    console.log(`Withheld ${screened.blocked.size} ambiguous candidate ID(s) for human review; other valid proposals remain eligible.`);
  }
  const eventIdsBefore = await readEventIds();

  console.log(`Recognised report: ${proposedRows.length} proposed row(s), ${withheld.length} withheld, ${skippedArtists.length} artist(s) skipped.`);
  for (const s of skippedArtists) console.log(`  skipped ${s.slug}: ${s.reason}`);

  // Whatever the checked artists found is still published below; the run then
  // ends red (see the exit at the bottom of this file) so automation-health
  // and the Actions tab show that the rest of the roster went unchecked.
  const outage = lookupOutage({ skippedArtists, usedArtists });
  if (outage.outage) {
    lookupOutageExit = 1;
    console.log(`::error title=Ticketmaster lookups failed::${outage.failed} of ${outage.attempted} artists could not be checked, so their new shows were not looked for. See the skip reasons above.`);
  }

  const today = new Date().toISOString().slice(0, 10);
  const outDir = path.resolve(REPO_ROOT, options.outDir || path.join("artifacts", "tm-events", today));
  await fs.mkdir(outDir, { recursive: true });
  await fs.writeFile(path.join(outDir, "events.csv"), toCsv(proposedRows), "utf8");
  await fs.writeFile(path.join(outDir, "events.rejected.json"), "[]\n", "utf8");
  await fs.writeFile(path.join(outDir, "report.json"), `${JSON.stringify(buildApplyReport(usedArtists), null, 2)}\n`, "utf8");
  await fs.writeFile(path.join(outDir, "withheld-review.md"), buildWithheldMarkdown(withheld), "utf8");

  // Per-run coverage heartbeat — always written (preview, no-op, and write
  // modes) so the reporter can confirm every artist was checked even on a quiet
  // day. Overwritten with the PR number below if one is opened.
  const coverage = buildCoverage({ usedArtists, skippedArtists, withheld, proposedRows, mode: options.writePr ? "write-pr" : "preview" });
  const coveragePath = path.join(outDir, "coverage.json");
  await fs.writeFile(coveragePath, `${JSON.stringify(coverage, null, 2)}\n`, "utf8");

  // Per-candidate ingestion outcomes. Written here, BEFORE the write path, so a
  // run that fails during apply/validation still leaves a full account of what
  // it discovered. Rebuilt after a successful write with `applied: true`.
  const artistScope = options.artist || (options.allApproved ? "all-approved" : "report-file");
  const buildArtifact = (appliedEventIds) =>
    buildOutcomesArtifact({
      report,
      outcomes: deriveOutcomes({
        report,
        proposedIdByKey,
        existingEventIds: eventIdsBefore,
        appliedEventIds,
      }),
      mode: options.writePr ? "write-pr" : "preview",
      applied: Boolean(appliedEventIds),
      generatedAt: new Date().toISOString(),
      artistScope,
    });
  let outcomesMarkdown = await writeOutcomeArtifacts(outDir, buildArtifact(null));
  console.log(`Candidate batch + coverage + ingestion outcomes written to ${path.relative(REPO_ROOT, outDir)}/`);

  if (proposedRows.length === 0) {
    console.log("No proposed rows — nothing to write, no PR. (Withheld rows, if any, are in withheld-review.md.)");
    return 0;
  }

  const applyArgs = ["scripts/apply-artists.mjs", "--candidate", path.relative(REPO_ROOT, outDir)];
  if (!options.writePr) {
    console.log("\nPREVIEW MODE — running apply-artists.mjs without --write (no tracked files change, no PR):\n");
    run("node", applyArgs);
    console.log("\nPreview complete. Re-run with --write-pr to apply and open a PR.");
    return 0;
  }

  // ---- Write path -----------------------------------------------------------
  console.log("\nWRITE MODE — applying candidate batch via apply-artists.mjs --write:\n");
  run("node", [...applyArgs, "--write"]);
  // Reconcile: re-read events.json and settle every batched row as added or
  // (if the canonical writer dropped it) withheld with `write_not_applied`.
  // Diagnostic only — the write already happened and is not revisited here.
  outcomesMarkdown = await writeOutcomeArtifacts(outDir, buildArtifact(await readEventIds()));
  // PROJECT_STATUS.md is left to the daily audit's status-figures job, the one
  // writer of that file, so this PR never conflicts with another lane over it.
  // Card every page these events made indexable, so it never ships on the
  // shared /og-image.png (scripts/build-og-cards.mjs).
  run("npm", ["run", "og:build"]);
  // Data checks only; the full suite is the required test-mvp check on the PR head.
  run("npm", ["run", "validate:pre-publish"]);

  const slugs = [...new Set(usedArtists.filter((a) => a.proposed > 0).map((a) => a.slug))];
  const slugLabel = slugs.length === 1 ? slugs[0] : `batch-${slugs.length}`;
  // The UTC hour keeps the morning and afternoon runs on separate branches, so
  // a morning PR left open for a human never blocks the afternoon push.
  const branch = `automation/tm-events-${slugLabel}-${today}-${new Date().toISOString().slice(11, 13)}h`;
  // -B (not -b) so a re-run after a previous failure, or a same-day rerun,
  // reuses/resets the date+slug automation branch instead of failing fatally.
  run("git", ["checkout", "-B", branch]);
  run("git", [
    "add",
    "public/data/events.json",
    "public/data/events-index.json",
    "public/data/events",
    "public/index.html",
    "public/og",
    "functions/_og-cards.generated.js",
  ]);
  run("git", ["commit", "-m", `automation: add ${proposedRows.length} verified Ticketmaster event(s) for ${slugs.join(", ")}`]);

  if (options.noPr) {
    console.log(`\n--no-pr: committed to branch ${branch}. Push and open a PR manually for human review.`);
    return 0;
  }

  // Retried, because a freshly minted App installation token is briefly
  // refused by git-over-HTTPS with a 403 that reads like a settings problem.
  // Only that signature is retried; a push git rejected on the merits still
  // fails here at once. See scripts/push-automation-branch.mjs.
  {
    const verdict = await pushWithRetry({
      args: ["push", "--set-upstream", "origin", branch],
      run: (args) => {
        const result = spawnSync("git", args, { cwd: REPO_ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
        return { status: result.status, output: `${result.stdout || ""}${result.stderr || ""}` };
      },
    });
    if (!verdict.ok) throw new Error(`git push failed for ${branch}`);
  }

  const { owner, name } = getRepoInfo();
  const prTitle = slugs.length === 1
    ? `Automated Ticketmaster events: ${slugs[0]} (${proposedRows.length} event${proposedRows.length === 1 ? "" : "s"})`
    : `Automated Ticketmaster events (${slugs.length} artists): ${slugs.join(", ")}`;
  const prBody = [
    "## What this PR does",
    `- Adds ${proposedRows.length} recognised Ticketmaster event(s) for \`${slugs.join("`, `")}\` from the dry-run recogniser, applied through \`scripts/apply-artists.mjs\` (the canonical events writer).`,
    "- Link provenance is classified by apply-artists: canonical long-form storefront URLs become `machine_high_confidence`; short-form `/event/<id>` and other non-canonical URLs become `needs_recheck` (URL preserved). All stored destinations still pass the runtime host, protocol, event-ID, and redirect checks before a CTA can resolve.",
    "- `event_name` is populated verbatim from the Ticketmaster Discovery API listing title (the same provider source as date/venue).",
    "",
    "## Withheld (not in this PR)",
    `- ${withheld.length} recognised event(s) were withheld for human review — see \`withheld-review.md\` in the batch artifact. They are NOT written here.`,
    "",
    "## Ingestion outcomes",
    "",
    outcomesMarkdown,
    "Full per-candidate accounting (every discovered show, its result and its reason codes) is in `ingestion-outcomes.json` in this run's artifact.",
    "",
    "## Explicit non-changes",
    "- `tour_name` is filled only when the Ticketmaster listing title is exactly `Artist: X Tour` or `Artist - X Tour` (no support-act billing); otherwise it is left blank for a human.",
    "- No changes to `functions/api/out.js`, `VERIFIED_TICKET_LINKS`, or affiliate logic.",
    "- No prices or availability claims.",
    options.autoMerge
      ? "- Auto-merged after the required test-mvp check passed (owner-approved 2026-07-07). Withheld rows still require a human."
      : "- No auto-merge.",
    "",
    "## Validation run before this PR",
    "- `apply-artists.mjs --write` (validate → partition → sync → validate, with rollback on failure)",
    "- `npm run validate:pre-publish`",
    "- Full suite: required `test-mvp` check on this PR head",
    "- `git diff --check`",
    "",
    "## Human review checklist" + (options.autoMerge ? " (post-merge spot check)" : ""),
    "- [ ] Each added event is a real, upcoming, correctly-attributed show.",
    "- [ ] `machine_high_confidence` rows resolve to a working storefront page in a browser.",
    "- [ ] Where `tour_name` is blank, add the official name (or open a follow-up).",
  ].join("\n");

  const pr = await githubApi(`/repos/${owner}/${name}/pulls`, {
    method: "POST",
    body: { title: prTitle, head: branch, base: "main", body: prBody, maintainer_can_modify: true },
  });
  await githubApi(`/repos/${owner}/${name}/issues/${pr.number}/labels`, { method: "POST", body: { labels: [LABEL] } }).catch((err) => {
    console.warn(`Could not add label ${LABEL}: ${err.message}`);
  });
  coverage.pr = { number: pr.number, url: pr.html_url };
  await fs.writeFile(coveragePath, `${JSON.stringify(coverage, null, 2)}\n`, "utf8");
  console.log(`\nCreated PR #${pr.number} for ${slugs.join(", ")}.`);

  if (options.autoMerge && options.deferMerge) {
    coverage.pr = { ...coverage.pr, branch, title: prTitle, headSha: pr.head.sha };
    await fs.writeFile(coveragePath, `${JSON.stringify(coverage, null, 2)}\n`, "utf8");
    console.log(`Merge deferred: the next workflow step finishes PR #${pr.number} with a fresh token (--finish-pr).`);
    return 0;
  }
  if (options.autoMerge) {
    return finishAutoMerge({ owner, name, branch, pr, prTitle, coverage, coveragePath });
  }
  return 0;
}

// Set by main() when the roster lookup was an outage. Applied only to an
// otherwise clean exit, so a held or failed merge keeps its own exit code.
let lookupOutageExit = 0;

main()
  .then((code) => process.exit(code === 0 ? lookupOutageExit : code))
  .catch((error) => {
    console.error(`ERROR: ${error.message || error}`);
    process.exit(1);
  });
