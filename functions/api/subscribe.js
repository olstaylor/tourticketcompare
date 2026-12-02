// POST /api/subscribe: "email me about my saved shows" from /my-shows.
//
// Body: { email, firstName?, lastName?, consent: true, shows: [{ slug, id }],
// sourcePath, website }. Needs the explicit consent flag (an unticked box in
// the form). Stores, all PENDING until the address confirms by email:
//   - an optional first and last name (subscriber_profiles)
//   - the saved shows list (subscriber_saved_shows)
//   - one price-drop alert request per saved show (price_alert_subscriptions)
// and sends ONE confirmation email (functions/_email-provider.js; the stub
// default sends nothing). Shows are checked against the site's own data, so
// only real, upcoming, published shows are stored. Unconfirmed requests are
// deleted after 30 days. See plans/price-alerts-plan.md.

import { randomToken } from "../_price-alerts.js";
import { createEmailProvider } from "../_email-provider.js";
import {
  SAVED_SHOWS_CONSENT_TEXT, MAX_SAVED_SHOWS, CONFIRM_RESEND_MS,
  clean, emailOk, slugOk, idOk, json, getDb, ensureSchema, withinRateLimit, readPartition,
  upsertProfile, sendConfirmation, sweepStale
} from "../_subscriber.js";
import { isUpcomingShow } from "../_upcoming.js";
import { eventLifecycleHeld } from "../_route-indexability.js";

const MAX_BODY = 8 * 1024;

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
  if (payload?.consent !== true) return json({ ok: false, status: "consent_required" }, 400);

  const email = clean(payload?.email, 254).toLowerCase();
  if (!emailOk(email)) return json({ ok: false, status: "invalid_email" }, 400);

  const wanted = [];
  const seen = new Set();
  for (const item of Array.isArray(payload?.shows) ? payload.shows.slice(0, MAX_SAVED_SHOWS) : []) {
    const slug = clean(item?.slug, 80).toLowerCase();
    const id = clean(item?.id, 160);
    if (!slugOk(slug) || !idOk(id) || seen.has(id)) continue;
    seen.add(id);
    wanted.push({ slug, id });
  }
  if (!wanted.length) return json({ ok: false, status: "invalid_show" }, 400);

  const now = Date.now();
  const slugs = [...new Set(wanted.map((w) => w.slug))];
  const partitions = new Map(await Promise.all(slugs.map(async (s) => [s, await readPartition(env, s)])));
  if ([...partitions.values()].some((p) => p === null)) return json({ ok: false, status: "show_check_unavailable" }, 503);
  const valid = wanted
    .map((w) => ({ ...w, event: partitions.get(w.slug).find((e) => String(e?.id) === w.id) }))
    .filter((w) => w.event && isUpcomingShow(w.event, now) && !eventLifecycleHeld(w.event));
  if (!valid.length) return json({ ok: false, status: "invalid_show" }, 400);

  try {
    await ensureSchema(db);
    if (!(await withinRateLimit(db, request, now, "subscribe"))) return json({ ok: false, status: "rate_limited" }, 429);
    if (Math.random() < 0.02) await sweepStale(db, now);
    const nowIso = new Date(now).toISOString();
    const sourcePath = clean(payload?.sourcePath, 255) || "/my-shows";

    const recent = await db
      .prepare("SELECT confirm_sent_at FROM price_alert_subscriptions WHERE email = ?1 AND status = 'pending' AND confirm_sent_at IS NOT NULL ORDER BY confirm_sent_at DESC")
      .bind(email)
      .first();
    const justAsked = recent?.confirm_sent_at && now - Date.parse(recent.confirm_sent_at) < CONFIRM_RESEND_MS;
    const canSendNow = createEmailProvider(env).live && Boolean(clean(env?.ALERT_POSTAL_ADDRESS, 300));
    const respond = () => json({ ok: true, status: "pending_confirmation", emailSent: canSendNow, shows: valid.length });

    const optOut = await db.prepare("SELECT unsubscribed_at FROM email_unsubscribes WHERE email = ?1").bind(email).first();
    let firstToken = "";
    for (const { slug, id } of valid) {
      const existing = await db
        .prepare("SELECT status, confirm_token, confirmed_at FROM price_alert_subscriptions WHERE email = ?1 AND event_id = ?2")
        .bind(email, id)
        .first();
      await db
        .prepare("INSERT INTO subscriber_saved_shows (email, event_id, artist_slug, saved_at) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(email, event_id) DO NOTHING")
        .bind(email, id, slug, nowIso)
        .run();
      // Still confirmed unless they opted out after confirming; then fresh consent is needed.
      const confirmedStill = existing?.status === "confirmed" && !(optOut?.unsubscribed_at && String(optOut.unsubscribed_at) > String(existing.confirmed_at || ""));
      if (confirmedStill) continue;
      // A confirmation went out moments ago and no new one will be sent: keep its token valid.
      if (justAsked && existing?.status === "pending") continue;
      const token = randomToken();
      if (!firstToken) firstToken = token;
      await db
        .prepare(
          `INSERT INTO price_alert_subscriptions (email, event_id, artist_slug, status, confirm_token, consent_text, source_path, created_at)
           VALUES (?1, ?2, ?3, 'pending', ?4, ?5, ?6, ?7)
           ON CONFLICT(email, event_id) DO UPDATE SET
             status = 'pending', confirm_token = excluded.confirm_token, consent_text = excluded.consent_text,
             source_path = excluded.source_path, created_at = excluded.created_at, confirmed_at = NULL,
             target_price = NULL, target_currency = NULL`
        )
        .bind(email, id, slug, token, SAVED_SHOWS_CONSENT_TEXT, sourcePath, nowIso)
        .run();
    }
    await upsertProfile(db, { email, firstName: payload?.firstName, lastName: payload?.lastName, sourcePath, showsConsentText: SAVED_SHOWS_CONSENT_TEXT }, nowIso);

    // Nothing new to confirm (all already confirmed) or asked a moment ago.
    if (!firstToken || justAsked) return respond();
    const label = valid.length === 1 ? `${clean(valid[0].event.artist_name, 120)}, ${clean(valid[0].event.city, 80)}` : `the ${valid.length} shows you saved`;
    const result = await sendConfirmation(db, env, { email, artistSlug: "*", kindKey: "batch", showLabel: label, confirmToken: firstToken, unsubscribeToken: randomToken(), nowIso });
    if (result.sent) {
      await db.prepare("UPDATE price_alert_subscriptions SET confirm_sent_at = ?1 WHERE email = ?2 AND status = 'pending'").bind(nowIso, email).run();
    }
    return respond();
  } catch {
    return json({ ok: false, status: "storage_unavailable" }, 503);
  }
}
