// Shared pieces for email capture: the subscriber profile (optional first and
// last name), the shows a subscriber saved, the consent wording, the 30-day
// sweep of unconfirmed requests, and "delete my data".
//
// Design and consent notes: plans/price-alerts-plan.md. Purposes are narrow:
// the address is used to confirm the request and to send the emails it asked
// for (price drops on the listed shows, date alerts for the listed artist).
// Names are optional and used only to greet the person in those emails and to
// find their records if they ask. Nothing here is sold, shared with ticket
// sites or used for ads.

import { EMAIL_ALERT_SCHEMA_STATEMENTS } from "./_email-alerts.js";
import {
  PRICE_ALERT_SCHEMA_STATEMENTS,
  PRICE_ALERT_CONFIRM_KIND_PREFIX,
  PRICE_ALERT_CAPS,
  buildConfirmEmail
} from "./_price-alerts.js";
import { createEmailProvider } from "./_email-provider.js";

export const SUBSCRIBER_SCHEMA_STATEMENTS = Object.freeze([
  `CREATE TABLE IF NOT EXISTS subscriber_profiles (
  email TEXT PRIMARY KEY,
  first_name TEXT,
  last_name TEXT,
  shows_consent_text TEXT,
  shows_consent_at TEXT,
  source_path TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
)`,
  `CREATE TABLE IF NOT EXISTS subscriber_saved_shows (
  email TEXT NOT NULL,
  event_id TEXT NOT NULL,
  artist_slug TEXT NOT NULL,
  saved_at TEXT NOT NULL,
  PRIMARY KEY (email, event_id)
)`
]);

export const ALL_SCHEMA_STATEMENTS = Object.freeze([
  ...EMAIL_ALERT_SCHEMA_STATEMENTS,
  ...PRICE_ALERT_SCHEMA_STATEMENTS,
  ...SUBSCRIBER_SCHEMA_STATEMENTS
]);

// Wording next to the "My shows" email box; stored with the request.
export const SAVED_SHOWS_CONSENT_TEXT =
  "Email me when the lowest listed price drops for the shows I've saved, and keep my saved shows (and my name, if I give it) with my email address. I'll confirm by email first. At most 2 emails a week; I can unsubscribe or delete my data any time.";

export const PENDING_RETENTION_DAYS = 30;
export const MAX_SAVED_SHOWS = 20;

const SITE = "https://tourticketcompare.com";
export const clean = (v, max = 255) => String(v ?? "").trim().slice(0, max);
export const emailOk = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) && v.length <= 254;
export const slugOk = (v) => /^[a-z0-9][a-z0-9-]{0,80}$/.test(v);
export const idOk = (v) => /^[A-Za-z0-9_.-]{1,160}$/.test(v);
export const json = (payload, status = 200) =>
  new Response(JSON.stringify(payload), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });

/** A name field: trimmed, one line, no markup or control characters, 60 chars. */
export function cleanName(value) {
  const s = String(value ?? "").replace(/\s+/g, " ").trim().slice(0, 60);
  if (!s || /[<>\u0000-\u001f\u007f]/.test(s)) return "";
  return s;
}

export function getDb(env) {
  return env?.DEMAND_DB && typeof env.DEMAND_DB.prepare === "function" ? env.DEMAND_DB : null;
}

export async function ensureSchema(db) {
  for (const sql of ALL_SCHEMA_STATEMENTS) await db.prepare(sql).run();
}

async function sha256Hex(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX = 5;
export async function withinRateLimit(db, request, now, prefix = "pricealert") {
  const ip = clean(request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for"), 120);
  const windowStart = new Date(Math.floor(now / RATE_WINDOW_MS) * RATE_WINDOW_MS).toISOString();
  const key = `${prefix}:${await sha256Hex(`${prefix}-ip|${ip}`)}:${windowStart}`;
  await db
    .prepare(
      `INSERT INTO rate_limits (key, window_start, count, reset_at) VALUES (?1, ?2, 1, ?3)
       ON CONFLICT(key) DO UPDATE SET count = count + 1`
    )
    .bind(key, windowStart, new Date(Date.parse(windowStart) + RATE_WINDOW_MS).toISOString())
    .run();
  const row = await db.prepare("SELECT count FROM rate_limits WHERE key = ?1").bind(key).first();
  return Number(row?.count || 0) <= RATE_MAX;
}

/** The artist's event partition from the site's own data; null on failure. */
export async function readPartition(env, slug) {
  const assets = env?.ASSETS;
  if (!assets || typeof assets.fetch !== "function") return null;
  try {
    const res = await assets.fetch(new Request(`https://assets.local/data/events/${encodeURIComponent(slug)}.json`));
    if (res.status === 404) return [];
    if (!res.ok) return null;
    const body = await res.json();
    return Array.isArray(body) ? body : null;
  } catch {
    return null;
  }
}

/** Store or refresh the optional name. Never overwrites a stored name with blanks. */
export async function upsertProfile(db, { email, firstName, lastName, sourcePath, showsConsentText = null }, nowIso) {
  const first = cleanName(firstName);
  const last = cleanName(lastName);
  if (!first && !last && !showsConsentText) return;
  await db
    .prepare(
      `INSERT INTO subscriber_profiles (email, first_name, last_name, shows_consent_text, shows_consent_at, source_path, created_at, updated_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?7)
       ON CONFLICT(email) DO UPDATE SET
         first_name = COALESCE(excluded.first_name, subscriber_profiles.first_name),
         last_name = COALESCE(excluded.last_name, subscriber_profiles.last_name),
         shows_consent_text = COALESCE(excluded.shows_consent_text, subscriber_profiles.shows_consent_text),
         shows_consent_at = COALESCE(excluded.shows_consent_at, subscriber_profiles.shows_consent_at),
         source_path = excluded.source_path,
         updated_at = excluded.updated_at`
    )
    .bind(email, first || null, last || null, showsConsentText, showsConsentText ? nowIso : null, clean(sourcePath, 255) || "/", nowIso)
    .run();
}

/**
 * Sends (or, with the stub provider, records as not sent) one confirmation
 * email for every pending request the address has. Returns whether an email
 * actually went out.
 */
export async function sendConfirmation(db, env, { email, artistSlug, kindKey, showLabel, confirmToken, unsubscribeToken, nowIso }) {
  const provider = createEmailProvider(env);
  const postal = clean(env?.ALERT_POSTAL_ADDRESS, 300);
  // The postal address is optional here: these emails are double opt-in
  // messages the person asked for (owner decision 2026-12-14). Date alerts, the
  // digest and outreach still require one.
  const canSend = provider.live;
  const kind = `${PRICE_ALERT_CONFIRM_KIND_PREFIX}${kindKey}`;
  await db
    .prepare(
      `INSERT INTO email_alert_sends (email, artist_slug, alert_kind, status, run_id, unsubscribe_token, claimed_at)
       VALUES (?1, ?2, ?3, 'claimed', 'signup', ?4, ?5)
       ON CONFLICT(email, artist_slug, alert_kind) DO UPDATE SET
         status = 'claimed', unsubscribe_token = excluded.unsubscribe_token, claimed_at = excluded.claimed_at, error = NULL`
    )
    .bind(email, artistSlug, kind, unsubscribeToken, nowIso)
    .run();
  let status = "not_sent";
  let messageId = "";
  let error = "";
  if (canSend) {
    try {
      const message = buildConfirmEmail({ showLabel, confirmToken, unsubscribeToken, postalAddress: postal });
      const result = await provider.send(email, message, `ttc-price-confirm-${unsubscribeToken}`);
      status = result.delivered ? "sent" : "not_sent";
      messageId = result.id || "";
    } catch (err) {
      status = "failed";
      error = String(err?.message || err).slice(0, 300);
    }
  }
  await db
    .prepare(
      `UPDATE email_alert_sends SET status = ?1, sent_at = ?2, provider_message_id = ?3, error = ?4
       WHERE email = ?5 AND artist_slug = ?6 AND alert_kind = ?7`
    )
    .bind(status, status === "sent" ? nowIso : null, messageId || null, error || null, email, artistSlug, kind)
    .run();
  return { canSend, sent: status === "sent" };
}

export const CONFIRM_RESEND_MS = PRICE_ALERT_CAPS.confirmResendMinutes * 60000;

/**
 * Housekeeping, run now and then from a signup (never fails a signup):
 * requests nobody confirmed within 30 days, and profile or saved-show rows
 * for an address that has nothing active, are deleted.
 */
export async function sweepStale(db, now = Date.now()) {
  const cutoff = new Date(now - PENDING_RETENTION_DAYS * 86400000).toISOString();
  try {
    await db.prepare("DELETE FROM price_alert_subscriptions WHERE status = 'pending' AND created_at < ?1").bind(cutoff).run();
    await db
      .prepare(
        `DELETE FROM subscriber_saved_shows WHERE saved_at < ?1
           AND email NOT IN (SELECT email FROM price_alert_subscriptions)
           AND email NOT IN (SELECT email FROM artist_interests)`
      )
      .bind(cutoff)
      .run();
    await db
      .prepare(
        `DELETE FROM subscriber_profiles WHERE updated_at < ?1
           AND email NOT IN (SELECT email FROM price_alert_subscriptions)
           AND email NOT IN (SELECT email FROM artist_interests)
           AND email NOT IN (SELECT email FROM email_update_consents)`
      )
      .bind(cutoff)
      .run();
  } catch {
    // Housekeeping only.
  }
}

/**
 * Erase everything held for an address, keeping only a suppression entry
 * (the address itself, so nothing is ever sent to it again unless the person
 * signs up afresh). Also blanks the address on stored analytics signup rows.
 */
export async function deleteAllForEmail(db, email, nowIso) {
  const tables = [
    "price_alert_subscriptions",
    "subscriber_saved_shows",
    "subscriber_profiles",
    "email_update_consents",
    "artist_interests",
    "email_subscribers",
    "email_alert_sends"
  ];
  for (const table of tables) {
    await db.prepare(`DELETE FROM ${table} WHERE email = ?1`).bind(email).run();
  }
  await db.prepare("UPDATE analytics_events SET email = NULL WHERE email = ?1").bind(email).run();
  await db
    .prepare(
      `INSERT INTO email_unsubscribes (email, unsubscribed_at, source) VALUES (?1, ?2, 'data_deleted')
       ON CONFLICT(email) DO UPDATE SET unsubscribed_at = excluded.unsubscribed_at, source = excluded.source`
    )
    .bind(email, nowIso)
    .run();
}

export const SITE_URL = SITE;
