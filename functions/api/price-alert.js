// POST /api/price-alert: ask for an email when ONE show's lowest listed price
// drops. Step 1 of a double opt-in: this only stores a PENDING request and
// sends a confirmation email. Nothing else is emailed until the address
// confirms at /api/price-alert-confirm. See plans/price-alerts-plan.md.
//
// Nothing here touches /api/out, links or tracking. The show is checked
// against the site's own event partition, so an alert can only be requested
// for a real, upcoming, published show.
//
// Provider: functions/_email-provider.js. Default stub sends nothing; the
// request is still stored as pending so the owner can see demand.

import { PRICE_ALERT_CONSENT_TEXT, PRICE_ALERT_TARGET, PRICE_ALERT_CAPS, targetCurrencyOk, randomToken } from "../_price-alerts.js";
import {
  clean, emailOk, slugOk, idOk, json, getDb, ensureSchema, withinRateLimit, readPartition,
  upsertProfile, sendConfirmation, sweepStale
} from "../_subscriber.js";
import { createEmailProvider } from "../_email-provider.js";
import { isUpcomingShow } from "../_upcoming.js";
import { eventLifecycleHeld } from "../_route-indexability.js";

const MAX_BODY = 4 * 1024;

async function findEvent(env, slug, id) {
  const list = await readPartition(env, slug);
  if (list === null) return { error: "unavailable" };
  return { event: list.find((e) => String(e?.id) === id) || null };
}

export async function onRequestPost({ request, env }) {
  const db = getDb(env);
  if (!db) return json({ ok: false, status: "storage_unavailable" }, 503);

  const raw = new Uint8Array(await request.arrayBuffer().catch(() => new ArrayBuffer(0)));
  if (raw.byteLength > MAX_BODY) return json({ ok: false, status: "payload_too_large" }, 413);
  let payload;
  try {
    payload = JSON.parse(new TextDecoder().decode(raw));
  } catch {
    return json({ ok: false, status: "invalid_json" }, 400);
  }
  if (clean(payload?.website, 120)) return json({ ok: false, status: "spam_detected" }, 400);

  const email = clean(payload?.email, 254).toLowerCase();
  const slug = clean(payload?.artistSlug, 80).toLowerCase();
  const eventId = clean(payload?.eventId, 160);
  if (!emailOk(email)) return json({ ok: false, status: "invalid_email" }, 400);
  if (!slugOk(slug) || !idOk(eventId)) return json({ ok: false, status: "invalid_show" }, 400);

  // Optional target: "only when it falls to X", in the currency the visitor
  // saw. Both parts or neither; a bad value is refused, never guessed.
  const rawTarget = payload?.target;
  let target = null;
  let targetCurrency = null;
  if (rawTarget !== undefined && rawTarget !== null && String(rawTarget).trim() !== "") {
    target = Math.round(Number(String(rawTarget).replace(/[,\s]/g, "")) * 100) / 100;
    targetCurrency = clean(payload?.targetCurrency, 3).toUpperCase();
    if (!Number.isFinite(target) || target < PRICE_ALERT_TARGET.min || target > PRICE_ALERT_TARGET.max || !targetCurrencyOk(targetCurrency)) {
      return json({ ok: false, status: "invalid_target" }, 400);
    }
  }

  const now = Date.now();
  const found = await findEvent(env, slug, eventId);
  if (found.error) return json({ ok: false, status: "show_check_unavailable" }, 503);
  if (!found.event || !isUpcomingShow(found.event, now) || eventLifecycleHeld(found.event)) {
    return json({ ok: false, status: "invalid_show" }, 400);
  }

  try {
    await ensureSchema(db);
    if (!(await withinRateLimit(db, request, now))) return json({ ok: false, status: "rate_limited" }, 429);
    if (Math.random() < 0.02) await sweepStale(db, now);

    const nowIso = new Date(now).toISOString();
    const existing = await db
      .prepare("SELECT status, confirm_sent_at, confirmed_at FROM price_alert_subscriptions WHERE email = ?1 AND event_id = ?2")
      .bind(email, eventId)
      .first();
    const recentlySent = existing?.confirm_sent_at && now - Date.parse(existing.confirm_sent_at) < PRICE_ALERT_CAPS.confirmResendMinutes * 60000;
    // Unsubscribing withdraws a confirmation; asking again afterwards is fresh consent.
    const optOut = existing?.status === "confirmed"
      ? await db.prepare("SELECT unsubscribed_at FROM email_unsubscribes WHERE email = ?1").bind(email).first()
      : null;
    const confirmedStill = existing?.status === "confirmed" && !(optOut?.unsubscribed_at && String(optOut.unsubscribed_at) > String(existing.confirmed_at || ""));
    const settled = confirmedStill || (existing?.status === "pending" && recentlySent);

    // Same answer whether or not the address is new, already confirmed or
    // asked a moment ago, so the endpoint cannot be used to look people up.
    const canSendNow = createEmailProvider(env).live && Boolean(clean(env?.ALERT_POSTAL_ADDRESS, 300));
    const respond = () => json({ ok: true, status: "pending_confirmation", emailSent: canSendNow });
    if (settled) return respond();

    const confirmToken = randomToken();
    const unsubscribeToken = randomToken();
    await db
      .prepare(
        `INSERT INTO price_alert_subscriptions (email, event_id, artist_slug, status, confirm_token, consent_text, source_path, created_at, target_price, target_currency)
         VALUES (?1, ?2, ?3, 'pending', ?4, ?5, ?6, ?7, ?8, ?9)
         ON CONFLICT(email, event_id) DO UPDATE SET
           status = 'pending', confirm_token = excluded.confirm_token, consent_text = excluded.consent_text,
           source_path = excluded.source_path, created_at = excluded.created_at, confirmed_at = NULL,
           target_price = excluded.target_price, target_currency = excluded.target_currency`
      )
      .bind(email, eventId, slug, confirmToken, PRICE_ALERT_CONSENT_TEXT, clean(payload?.sourcePath, 255) || "/", nowIso, target, targetCurrency)
      .run();
    await upsertProfile(db, { email, firstName: payload?.firstName, lastName: payload?.lastName, sourcePath: payload?.sourcePath }, nowIso);

    const label = `${clean(found.event.artist_name, 120)}, ${clean(found.event.city, 80)}`;
    const result = await sendConfirmation(db, env, { email, artistSlug: slug, kindKey: eventId, showLabel: label, confirmToken, unsubscribeToken, nowIso });
    if (result.sent) {
      await db
        .prepare("UPDATE price_alert_subscriptions SET confirm_sent_at = ?1 WHERE email = ?2 AND event_id = ?3")
        .bind(nowIso, email, eventId)
        .run();
    }
    return respond();
  } catch {
    return json({ ok: false, status: "storage_unavailable" }, 503);
  }
}
