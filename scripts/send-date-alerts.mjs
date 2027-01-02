#!/usr/bin/env node
// Artist date alerts: the email the watchlist form promises.
//
// The form on an artist page with no dates says "Leave your email to hear when
// confirmed <artist> dates are listed. Nothing else." /api/signup stores that
// as an artist_interests row. This script finds the rows whose artist now has
// listed upcoming dates in public/data/events.json and sends each person one
// email for that artist, once. It reads the same events.json the site renders,
// so it never says more than the artist page does.
//
// Modes:
//   preview (default)  Reads D1 and prints how many alerts are due, per artist.
//                      Writes nothing, sends nothing, prints no addresses.
//   test               Sends one sample alert to --test-to only. Records nothing.
//   send               Sends every due alert and records each one in D1, so no
//                      one is emailed twice for the same artist.
//
// Rules this keeps:
//   - Only artist date-alert signups. A price-drop "register interest" address
//     is never in artist_interests (see functions/api/signup.js), so it is
//     never reached.
//   - Anyone in email_unsubscribes is skipped, unless they signed up for that
//     artist again after unsubscribing.
//   - One email per address and artist, ever (email_alert_sends primary key).
//     A row is claimed before the send and marked sent or failed after; a crash
//     in between leaves it claimed, which is never retried, so the failure mode
//     is a missed email rather than a duplicate.
//   - Every email carries an unsubscribe link and one-click List-Unsubscribe
//     headers, the sender's postal address, and why the person got it.
//   - No prices, no "cheapest", no availability claims: dates, cities, venues
//     and on-sale times only, exactly as the site lists them.

import { execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

import { EMAIL_ALERT_SCHEMA_STATEMENTS, DATE_ALERT_KIND, isUnsubscribeToken } from "../functions/_email-alerts.js";
import { eventLifecycleHeld, eventPublishable, publicOnsalePending } from "../functions/_route-indexability.js";
import { renderEmail } from "../functions/_email-layout.js";

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const DEFAULT_D1_DATABASE = "tourticketcompare-demand";
const SITE_URL = "https://tourticketcompare.com";
const DEFAULT_LIMIT = 50;
const DATES_SHOWN = 6;
const RESEND_ENDPOINT = "https://api.resend.com/emails";

function usage() {
  return `Usage: node scripts/send-date-alerts.mjs [options]

Sends the one-off "dates are now listed" email to watchlist signups whose
artist now has upcoming dates on the site.

Options:
  --mode <preview|test|send>  preview (default) writes and sends nothing
  --test-to <address>         Recipient for --mode test (required there)
  --artist <slug>             Artist for the --mode test sample
  --limit <n>                 Most alerts sent in one run (default: ${DEFAULT_LIMIT})
  --database <name>           D1 database name (default: ${DEFAULT_D1_DATABASE})
  --local                     Use local D1 instead of remote
  --self-test                 Run unit tests only; no network, no D1
  -h, --help                  Show this help

Environment (test and send modes):
  RESEND_API_KEY        Resend API key
  ALERT_EMAIL_FROM      From header, e.g. "Tour Ticket Compare <alerts@tourticketcompare.com>"
  ALERT_POSTAL_ADDRESS  Sender postal address printed in every email (optional for date alerts)
  ALERT_REPLY_TO        Optional Reply-To address

Environment (all modes except --self-test):
  CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID  for wrangler's remote D1 access
`;
}

export function parseArgs(argv) {
  const options = {
    mode: "preview",
    testTo: "",
    artist: "",
    limit: DEFAULT_LIMIT,
    database: DEFAULT_D1_DATABASE,
    remote: true,
    selfTest: false,
    help: false
  };
  const value = (i, flag) => {
    const next = argv[i];
    if (!next || next.startsWith("--")) throw new Error(`${flag} requires a value`);
    return next;
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--mode") options.mode = value(++i, arg);
    else if (arg === "--test-to") options.testTo = value(++i, arg).trim().toLowerCase();
    else if (arg === "--artist") options.artist = value(++i, arg).trim().toLowerCase();
    else if (arg === "--limit") {
      const parsed = Number(value(++i, arg));
      if (!Number.isInteger(parsed) || parsed < 1) throw new Error("--limit requires an integer >= 1");
      options.limit = parsed;
    } else if (arg === "--database") options.database = value(++i, arg);
    else if (arg === "--local") options.remote = false;
    else if (arg === "--self-test") options.selfTest = true;
    else if (arg === "-h" || arg === "--help") options.help = true;
    else throw new Error(`Unknown argument: ${arg}`);
  }
  if (!["preview", "test", "send"].includes(options.mode)) throw new Error(`Unknown --mode: ${options.mode}`);
  if (options.mode === "test" && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(options.testTo)) {
    throw new Error("--mode test requires --test-to <address>");
  }
  return options;
}

// ── What counts as "dates are listed" ──────────────────────────────────────
// An upcoming date the artist page shows: not cancelled or postponed, and
// either with a publishable ticket link now or with a Ticketmaster public
// on-sale still to come (the page lists those with their on-sale time).

export function listedDatesFor(events, artistSlug, now = Date.now()) {
  return events
    .filter((event) => event?.artist_slug === artistSlug)
    .filter((event) => {
      const at = Date.parse(String(event?.datetime_iso || ""));
      return Number.isFinite(at) && at >= now;
    })
    .filter((event) => !eventLifecycleHeld(event))
    .filter((event) => eventPublishable(event, now) || publicOnsalePending(event, now))
    .sort((a, b) => Date.parse(a.datetime_iso) - Date.parse(b.datetime_iso));
}

// ── Who is due ─────────────────────────────────────────────────────────────

// Domains reserved for documentation (RFC 2606). Resend rejects them, and a
// failed send stays due, so one such signup would fail every run.
const RESERVED_DOMAIN = /@(?:[^@]*\.)?(?:example\.(?:com|net|org)|example|invalid)$/i;

export function planAlerts({ interests = [], unsubscribes = [], sends = [], artists = [], events = [], now = Date.now() }) {
  const artistBySlug = new Map(artists.map((artist) => [artist.slug, artist]));
  const unsubscribedAt = new Map(unsubscribes.map((row) => [row.email, row.unsubscribed_at]));
  // A failed send stays due so the next run retries it; a sent or claimed row
  // (claimed = the run stopped mid-send, outcome unknown) never is.
  const alreadySent = new Set(
    sends
      .filter((row) => row.alert_kind === DATE_ALERT_KIND && row.status !== "failed")
      .map((row) => `${row.email}|${row.artist_slug}`)
  );
  const datesCache = new Map();
  const due = [];
  const skipped = { unknown_artist: 0, artist_under_review: 0, no_listed_dates: 0, unsubscribed: 0, already_sent: 0, undeliverable: 0 };

  for (const interest of interests) {
    const { email, artist_slug: slug } = interest;
    if (RESERVED_DOMAIN.test(email)) { skipped.undeliverable += 1; continue; }
    const artist = artistBySlug.get(slug);
    if (!artist) { skipped.unknown_artist += 1; continue; }
    if (artist.indexing_status === "review_required") { skipped.artist_under_review += 1; continue; }
    if (alreadySent.has(`${email}|${slug}`)) { skipped.already_sent += 1; continue; }
    const optOut = unsubscribedAt.get(email);
    // Signing up for the artist again after unsubscribing is fresh consent.
    if (optOut && !(String(interest.updated_at || "") > String(optOut))) { skipped.unsubscribed += 1; continue; }
    if (!datesCache.has(slug)) datesCache.set(slug, listedDatesFor(events, slug, now));
    const dates = datesCache.get(slug);
    if (!dates.length) { skipped.no_listed_dates += 1; continue; }
    due.push({ email, artist, dates });
  }
  due.sort((a, b) => a.artist.slug.localeCompare(b.artist.slug));
  return { due, skipped };
}

export function summarizeByArtist(due) {
  const counts = new Map();
  for (const alert of due) counts.set(alert.artist.slug, (counts.get(alert.artist.slug) || 0) + 1);
  return [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0]));
}

// ── The email ──────────────────────────────────────────────────────────────

function formatInZone(iso, timeZone, options) {
  const date = new Date(iso);
  try {
    return date.toLocaleString("en-US", { ...options, timeZone: timeZone || "UTC" });
  } catch (error) {
    return date.toLocaleString("en-US", { ...options, timeZone: "UTC" });
  }
}

export function dateLine(event, now = Date.now()) {
  const day = formatInZone(event.datetime_iso, event.timezone, { weekday: "short", month: "short", day: "numeric", year: "numeric" });
  const place = [event.city, event.venue].filter(Boolean).join(", ");
  const onsale = publicOnsalePending(event, now)
    ? ` (public on-sale ${formatInZone(event.public_onsale_at, event.timezone, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" })} per Ticketmaster)`
    : "";
  return `${day}: ${place}${onsale}`;
}

export function artistUrl(slug) {
  const url = new URL(`/artists/${slug}`, SITE_URL);
  url.searchParams.set("utm_source", "ttc_alerts");
  url.searchParams.set("utm_medium", "email");
  url.searchParams.set("utm_campaign", "date_alert");
  return url.toString();
}

export function unsubscribeUrl(token) {
  return `${SITE_URL}/api/unsubscribe?t=${token}`;
}

export function buildEmail({ artist, dates, token, postalAddress, now = Date.now() }) {
  const name = artist.name;
  const count = dates.length;
  const items = dates.slice(0, DATES_SHOWN).map((event) => {
    const line = dateLine(event, now);
    const [day, ...rest] = line.split(": ");
    return { title: day, detail: rest.join(": "), textLine: line };
  });
  const more = count - items.length;
  const link = artistUrl(artist.slug);
  const unsubscribe = unsubscribeUrl(token);
  const subject = `${name}: ${count} ${count === 1 ? "date" : "dates"} now listed`;
  const intro = `You asked Tour Ticket Compare to email you when confirmed ${name} dates were listed. ${count} upcoming ${count === 1 ? "date is" : "dates are"} on the site now.`;
  const sellerNote = "Each ticket link goes to the seller's own page, which shows current prices, fees and availability.";
  const why = `This is a one-off alert: you won't get another email about ${name}. You got it because this address was entered in the date-alert form on tourticketcompare.com.`;
  const independence = "Tour Ticket Compare is an independent fan site, not affiliated with any artist, venue or ticket seller.";
  const { html, text } = renderEmail({
    subject,
    preheader: `${items[0]?.textLine || "Dates are listed"}. Tap to see every date and ticket link.`,
    kicker: "Dates announced",
    headline: name,
    sub: `${count} upcoming ${count === 1 ? "date" : "dates"} listed`,
    lines: [intro],
    items,
    moreLine: more > 0 ? `and ${more} more` : "",
    cta: { label: `See ${name} dates and ticket links`, href: link },
    notes: [sellerNote],
    footer: {
      why,
      links: [
        { label: "Unsubscribe from all emails", textLabel: "Unsubscribe from all Tour Ticket Compare emails", href: unsubscribe },
        { label: "Delete my data", textLabel: "Delete the information we hold about you", href: `${SITE_URL}/api/my-data?t=${token}` }
      ],
      independence,
      postal: postalAddress
    }
  });
  return {
    subject,
    text,
    html,
    headers: {
      "List-Unsubscribe": `<${unsubscribe}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click"
    }
  };
}

// ── Sending ────────────────────────────────────────────────────────────────

// requirePostal: the weekly digest and outreach need a postal address; date
// alerts (double opt-in, requested by the recipient) and price alerts do not
// (owner decision 2026-12-14). The address is printed whenever it is set.
export function readSendConfig(env = process.env, { requirePostal = true } = {}) {
  const config = {
    apiKey: String(env.RESEND_API_KEY || "").trim(),
    from: String(env.ALERT_EMAIL_FROM || "").trim(),
    postalAddress: String(env.ALERT_POSTAL_ADDRESS || "").trim(),
    replyTo: String(env.ALERT_REPLY_TO || "").trim()
  };
  const missing = [
    ["RESEND_API_KEY", config.apiKey],
    ["ALERT_EMAIL_FROM", config.from],
    ...(requirePostal ? [["ALERT_POSTAL_ADDRESS", config.postalAddress]] : [])
  ].filter(([, v]) => !v).map(([k]) => k);
  if (missing.length) throw new Error(`Sending needs ${missing.join(", ")}. Nothing was sent.`);
  return config;
}

export async function sendEmail(config, to, message, idempotencyKey) {
  const response = await fetch(RESEND_ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": idempotencyKey
    },
    body: JSON.stringify({
      from: config.from,
      to: [to],
      subject: message.subject,
      html: message.html,
      text: message.text,
      headers: message.headers,
      ...(config.replyTo ? { reply_to: config.replyTo } : {})
    })
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`Resend returned ${response.status}: ${String(body?.message || body?.name || "").slice(0, 200)}`);
  return String(body?.id || "");
}

// ── D1 through wrangler ────────────────────────────────────────────────────

export function sqlString(value) {
  return `'${String(value ?? "").replace(/'/g, "''")}'`;
}

// --command, not --file: with --remote, wrangler treats --file as a bulk
// import, which returns only a summary (no rows) and makes the database
// unavailable while it runs. --command runs the statements as one batch and
// returns one result set per statement.
export async function runD1(statements, options) {
  const args = [
    "wrangler", "d1", "execute", options.database,
    options.remote ? "--remote" : "--local",
    "--command", statements.map((sql) => `${sql};`).join("\n"),
    "--json"
  ];
  const result = await execFileAsync("npx", args, { cwd: REPO_ROOT, maxBuffer: 1024 * 1024 * 10 });
  return parseD1Results(result.stdout, statements.length);
}

export function parseD1Results(stdout, expected) {
  let parsed;
  try {
    parsed = JSON.parse(stdout);
  } catch (error) {
    throw new Error(`wrangler d1 execute did not return JSON: ${String(stdout).slice(0, 200)}`);
  }
  if (!Array.isArray(parsed) || parsed.length !== expected || parsed.some((entry) => entry?.success !== true || !Array.isArray(entry.results))) {
    throw new Error(`Expected ${expected} successful D1 result sets`);
  }
  return parsed.map((entry) => entry.results);
}

async function readSubscriberState(options) {
  const [tables] = await runD1(
    ["SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('email_alert_sends', 'email_unsubscribes')"],
    options
  );
  const present = new Set(tables.map((row) => row.name));
  const statements = ["SELECT email, artist_slug, created_at, updated_at FROM artist_interests"];
  if (present.has("email_unsubscribes")) statements.push("SELECT email, unsubscribed_at FROM email_unsubscribes");
  if (present.has("email_alert_sends")) statements.push("SELECT email, artist_slug, alert_kind, status FROM email_alert_sends");
  const results = await runD1(statements, options);
  return {
    interests: results[0],
    unsubscribes: present.has("email_unsubscribes") ? results[1] : [],
    sends: present.has("email_alert_sends") ? results[results.length - 1] : []
  };
}

async function readRepoData() {
  const read = async (file) => JSON.parse(await fs.readFile(path.join(REPO_ROOT, file), "utf8"));
  return { artists: await read("public/data/artists.json"), events: await read("public/data/events.json") };
}

function printPlan({ due, skipped }, limit) {
  console.log(`Date alerts due: ${due.length}${due.length > limit ? ` (this run sends at most ${limit}; run send again for the rest)` : ""}`);
  for (const [slug, count] of summarizeByArtist(due)) console.log(`  ${slug}: ${count}`);
  console.log(`Not due: ${Object.entries(skipped).map(([reason, n]) => `${reason}=${n}`).join(", ")}`);
}

async function run(options) {
  const repo = await readRepoData();

  if (options.mode === "test") {
    const config = readSendConfig(process.env, { requirePostal: false });
    const state = await readSubscriberState(options);
    const plan = planAlerts({ ...state, ...repo });
    const slug = options.artist || plan.due[0]?.artist.slug;
    const artist = repo.artists.find((candidate) => candidate.slug === slug);
    const dates = artist ? listedDatesFor(repo.events, artist.slug) : [];
    if (!artist || !dates.length) throw new Error("No artist with listed dates to sample; pass --artist <slug>.");
    // A token no send row holds: the sample's unsubscribe link opens the
    // "link didn't work" page instead of unsubscribing anyone.
    const message = buildEmail({ artist, dates, token: "0".repeat(48), postalAddress: config.postalAddress });
    await sendEmail(config, options.testTo, { ...message, subject: `[Test] ${message.subject}` }, `ttc-test-${randomBytes(8).toString("hex")}`);
    console.log(`Sent one test alert for ${artist.slug}. Nothing was recorded.`);
    return;
  }

  if (options.mode === "preview") {
    printPlan(planAlerts({ ...(await readSubscriberState(options)), ...repo }), options.limit);
    console.log("Preview only: nothing was sent or written.");
    return;
  }

  const config = readSendConfig(process.env, { requirePostal: false });
  await runD1([...EMAIL_ALERT_SCHEMA_STATEMENTS], options);
  const plan = planAlerts({ ...(await readSubscriberState(options)), ...repo });
  printPlan(plan, options.limit);
  const batch = plan.due.slice(0, options.limit);
  if (!batch.length) return;

  const runId = `${new Date().toISOString()}-${randomBytes(4).toString("hex")}`;
  const claim = async (chunk) => {
    const claimedAt = new Date().toISOString();
    // A previously failed row is re-claimed; a sent or still-claimed row is left
    // alone and so is not in the result.
    await runD1(
      chunk.map(
        (alert) => `INSERT INTO email_alert_sends (email, artist_slug, alert_kind, status, run_id, unsubscribe_token, claimed_at)
VALUES (${sqlString(alert.email)}, ${sqlString(alert.artist.slug)}, ${sqlString(DATE_ALERT_KIND)}, 'claimed', ${sqlString(runId)}, ${sqlString(randomBytes(24).toString("hex"))}, ${sqlString(claimedAt)})
ON CONFLICT(email, artist_slug, alert_kind) DO UPDATE SET status = 'claimed', run_id = excluded.run_id, claimed_at = excluded.claimed_at, error = NULL
WHERE email_alert_sends.status = 'failed'`
      ),
      options
    );
    const [claimed] = await runD1(
      [`SELECT email, artist_slug, unsubscribe_token FROM email_alert_sends WHERE run_id = ${sqlString(runId)} AND status = 'claimed'`],
      options
    );
    return new Map(claimed.map((row) => [alertKey({ email: row.email, artist: { slug: row.artist_slug } }), row.unsubscribe_token]));
  };
  const send = (alert, token) => sendEmail(
    config,
    alert.email,
    buildEmail({ artist: alert.artist, dates: alert.dates, token, postalAddress: config.postalAddress }),
    `ttc-date-alert-${token}`
  );
  const record = (results) => runD1(
    results.map(({ alert, messageId, error }) => {
      const where = `WHERE email = ${sqlString(alert.email)} AND artist_slug = ${sqlString(alert.artist.slug)} AND alert_kind = ${sqlString(DATE_ALERT_KIND)} AND run_id = ${sqlString(runId)}`;
      return error
        ? `UPDATE email_alert_sends SET status = 'failed', error = ${sqlString(error.slice(0, 300))} ${where}`
        : `UPDATE email_alert_sends SET status = 'sent', sent_at = ${sqlString(new Date().toISOString())}, provider_message_id = ${sqlString(messageId)} ${where}`;
    }),
    options
  );

  const { sent, failed, quotaReached } = await deliverAlerts(batch, { claim, send, record });
  console.log(`Sent ${sent}, failed ${failed}.`);
  if (quotaReached) console.log(`The email plan's quota is used up: ${batch.length - sent} still due, and a later run sends them.`);
  if (failed) process.exitCode = 1;
}

// ── Delivery ───────────────────────────────────────────────────────────────

const CHUNK_SIZE = 25;
const RATE_LIMIT_TRIES = 4;
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// A 429 that is not about the quota is the per-second limit, shared with every
// other sender on the account. The idempotency key makes a second try safe.
async function sendWhenAllowed(send, alert, token, wait) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await send(alert, token);
    } catch (error) {
      const throttled = /returned 429/.test(error.message) && !/quota/i.test(error.message);
      if (!throttled || attempt >= RATE_LIMIT_TRIES) throw error;
      await wait(1000 * attempt);
    }
  }
}

export function alertKey(alert) {
  return `${alert.email}|${alert.artist.slug}`;
}

// Claim, send and record a few at a time. One database command for hundreds of
// rows is too long for the system to start, and a run cut off part-way leaves at
// most one chunk claimed (claimed rows are never resent).
export async function deliverAlerts(batch, { claim, send, record, wait = pause, chunkSize = CHUNK_SIZE }) {
  let sent = 0;
  let failed = 0;
  let quotaReached = false;
  for (let at = 0; at < batch.length && !quotaReached; at += chunkSize) {
    const chunk = batch.slice(at, at + chunkSize);
    const claimed = await claim(chunk);
    const results = [];
    for (const alert of chunk) {
      const token = claimed.get(alertKey(alert));
      if (!isUnsubscribeToken(token)) continue;
      // After a quota refusal the rest of the chunk is released, not tried.
      if (quotaReached) {
        failed += 1;
        results.push({ alert, error: "email quota reached before sending" });
        continue;
      }
      try {
        results.push({ alert, messageId: await sendWhenAllowed(send, alert, token, wait) });
        sent += 1;
      } catch (error) {
        failed += 1;
        quotaReached = /quota/i.test(error.message);
        console.error(`Alert for ${alert.artist.slug} failed: ${error.message}`);
        results.push({ alert, error: String(error.message) });
      }
    }
    if (results.length) await record(results);
  }
  return { sent, failed, quotaReached };
}

// ── Self-test ──────────────────────────────────────────────────────────────

async function selfTest() {
  const now = Date.parse("2026-10-02T12:00:00Z");
  const event = (overrides) => ({
    id: "e",
    artist_slug: "olivia-rodrigo",
    city: "Toronto",
    venue: "Scotiabank Arena",
    datetime_iso: "2026-11-01T23:00:00Z",
    timezone: "America/Toronto",
    ticketmaster_url: "https://www.ticketmaster.ca/event/1",
    provider_links: { ticketmaster: { verified: true, url: "https://www.ticketmaster.ca/event/1" } },
    ...overrides
  });
  const events = [
    event({ id: "future" }),
    event({ id: "past", datetime_iso: "2026-09-01T23:00:00Z" }),
    event({ id: "cancelled", ticketmaster_status_code: "cancelled" }),
    event({ id: "onsale-pending", datetime_iso: "2026-12-01T23:00:00Z", public_onsale_at: "2026-10-09T14:00:00Z" }),
    event({ id: "tame", artist_slug: "tame-impala" })
  ];

  const listed = listedDatesFor(events, "olivia-rodrigo", now).map((e) => e.id);
  assert.deepEqual(listed, ["future", "onsale-pending"], "past and cancelled dates are not listed; on-sale-pending dates are");

  const artists = [
    { slug: "olivia-rodrigo", name: "Olivia Rodrigo", indexing_status: "indexable_with_substantial_content" },
    { slug: "tame-impala", name: "Tame Impala", indexing_status: "review_required" },
    { slug: "rosalia", name: "Rosalía", indexing_status: "indexable_with_substantial_content" }
  ];
  const interests = [
    { email: "a@x.test", artist_slug: "olivia-rodrigo", updated_at: "2026-07-24T00:00:00Z" },
    { email: "b@x.test", artist_slug: "olivia-rodrigo", updated_at: "2026-07-24T00:00:00Z" },
    { email: "c@x.test", artist_slug: "olivia-rodrigo", updated_at: "2026-07-24T00:00:00Z" },
    { email: "d@x.test", artist_slug: "olivia-rodrigo", updated_at: "2026-09-30T00:00:00Z" },
    { email: "e@x.test", artist_slug: "tame-impala", updated_at: "2026-07-24T00:00:00Z" },
    { email: "f@x.test", artist_slug: "rosalia", updated_at: "2026-07-24T00:00:00Z" },
    { email: "g@x.test", artist_slug: "gone", updated_at: "2026-07-24T00:00:00Z" },
    { email: "h@example.com", artist_slug: "olivia-rodrigo", updated_at: "2026-07-24T00:00:00Z" }
  ];
  const unsubscribes = [
    { email: "b@x.test", unsubscribed_at: "2026-08-01T00:00:00Z" },
    { email: "d@x.test", unsubscribed_at: "2026-08-01T00:00:00Z" }
  ];
  const sends = [
    { email: "c@x.test", artist_slug: "olivia-rodrigo", alert_kind: DATE_ALERT_KIND, status: "sent" },
    { email: "a@x.test", artist_slug: "olivia-rodrigo", alert_kind: DATE_ALERT_KIND, status: "failed" }
  ];
  const plan = planAlerts({ interests, unsubscribes, sends, artists, events, now });
  assert.deepEqual(plan.due.map((alert) => alert.email).sort(), ["a@x.test", "d@x.test"], "due: a failed send (retried), and a re-signup after unsubscribing");
  assert.deepEqual(plan.skipped, { unknown_artist: 1, artist_under_review: 1, no_listed_dates: 1, unsubscribed: 1, already_sent: 1, undeliverable: 1 });
  assert.deepEqual(summarizeByArtist(plan.due), [["olivia-rodrigo", 2]]);

  const token = "a".repeat(48);
  assert.ok(isUnsubscribeToken(token) && !isUnsubscribeToken("abc"), "token shape");
  const email = buildEmail({
    artist: { slug: "olivia-rodrigo", name: "Olivia <Rodrigo>" },
    dates: listedDatesFor(events, "olivia-rodrigo", now),
    token,
    postalAddress: "1 Test Street",
    now
  });
  assert.equal(email.subject, "Olivia <Rodrigo>: 2 dates now listed");
  assert.ok(email.html.includes("Olivia &lt;Rodrigo&gt;") && !email.html.includes("Olivia <Rodrigo>"), "names are escaped in HTML");
  assert.ok(email.text.includes("Sun, Nov 1, 2026: Toronto, Scotiabank Arena"), "dates render in the venue's zone");
  assert.ok(/public on-sale Oct 9, 10:00 AM EDT per Ticketmaster/.test(email.text), "pending on-sale time is shown");
  assert.ok(email.text.includes(`${SITE_URL}/api/unsubscribe?t=${token}`) && email.html.includes(`/api/unsubscribe?t=${token}`), "unsubscribe link in both parts");
  assert.equal(email.headers["List-Unsubscribe"], `<${SITE_URL}/api/unsubscribe?t=${token}>`);
  assert.equal(email.headers["List-Unsubscribe-Post"], "List-Unsubscribe=One-Click");
  assert.ok(email.text.includes("1 Test Street"), "postal address present");
  assert.ok(email.text.includes("utm_campaign=date_alert"), "artist link is tagged");
  assert.ok(!/cheapest|lowest price|\$\d|£\d|€\d|sold out|selling fast/i.test(email.text), "no price or availability claims");

  const claimedPlan = planAlerts({ interests: interests.slice(0, 1), sends: [{ ...sends[1], status: "claimed" }], artists, events, now });
  assert.equal(claimedPlan.due.length, 0, "a claimed row (outcome unknown) is never resent");
  assert.deepEqual(parseD1Results('[{"results":[{"n":1}],"success":true},{"results":[],"success":true}]', 2), [[{ n: 1 }], []]);
  assert.throws(() => parseD1Results('[{"Total queries executed":2,"success":true}]', 2), /Expected 2/, "an import-style summary is rejected, not read as rows");
  assert.equal(sqlString("o'brien@x.test"), "'o''brien@x.test'");
  assert.throws(() => readSendConfig({}), /RESEND_API_KEY, ALERT_EMAIL_FROM, ALERT_POSTAL_ADDRESS/);
  assert.equal(readSendConfig({ RESEND_API_KEY: "k", ALERT_EMAIL_FROM: "a <a@b.test>" }, { requirePostal: false }).postalAddress, "", "date alerts send without a postal address");
  assert.throws(() => readSendConfig({ RESEND_API_KEY: "k", ALERT_EMAIL_FROM: "a <a@b.test>" }), /ALERT_POSTAL_ADDRESS/, "the digest still requires one");
  assert.equal(parseArgs([]).mode, "preview");
  assert.throws(() => parseArgs(["--mode", "test"]), /--test-to/);
  assert.throws(() => parseArgs(["--mode", "blast"]), /Unknown --mode/);
  // Hundreds of sign-ups: one command for all of them is too long for the
  // system to start (E2BIG), and the free email plan stops at 100 a day.
  const crowd = Array.from({ length: 60 }, (_, i) => ({ email: `fan${i}@x.test`, artist: { slug: "beyonce" } }));
  const fakes = (quota) => {
    const log = { claims: [], status: new Map(), attempts: 0 };
    return {
      log,
      claim: async (chunk) => { log.claims.push(chunk.length); return new Map(chunk.map((a) => [alertKey(a), "a".repeat(48)])); },
      send: async () => { log.attempts += 1; if (log.attempts > quota) throw new Error("Resend returned 429: You have reached your daily email sending quota."); return "id"; },
      record: async (results) => { for (const r of results) log.status.set(alertKey(r.alert), r.error ? "failed" : "sent"); }
    };
  };
  const all = fakes(1000);
  assert.deepEqual(await deliverAlerts(crowd, all), { sent: 60, failed: 0, quotaReached: false });
  assert.deepEqual(all.log.claims, [25, 25, 10], "claimed in small groups");
  const capped = fakes(30);
  assert.deepEqual(await deliverAlerts(crowd, capped), { sent: 30, failed: 20, quotaReached: true });
  assert.deepEqual(capped.log.claims, [25, 25], "nothing more is claimed once the quota is reached");
  assert.equal(capped.log.attempts, 31, "no further sends are tried");
  assert.ok([...capped.log.status.values()].filter((v) => v === "failed").length === 20, "claimed but unsent alerts stay due");
  // The provider also limits requests per second: that refusal is waited out.
  const busy = fakes(1000);
  const waits = [];
  let calls = 0;
  busy.send = async () => { calls += 1; if (calls % 3 === 0) throw new Error("Resend returned 429: Too many requests."); return "id"; };
  busy.wait = async (ms) => { waits.push(ms); };
  assert.deepEqual(await deliverAlerts(crowd.slice(0, 10), busy), { sent: 10, failed: 0, quotaReached: false });
  assert.ok(waits.length > 0 && waits.every((ms) => ms >= 1000), "waits a full second before trying again");
  console.log("send-date-alerts self-test passed");
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  try {
    const options = parseArgs(process.argv.slice(2));
    if (options.help) console.log(usage());
    else if (options.selfTest) await selfTest();
    else await run(options);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
