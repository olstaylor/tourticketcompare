import { insertAnalyticsRow } from "../_analytics-write.js";
import { classifyDeviceCategory, classifyPageType, normalizeAnalyticsPath } from "../_funnel.js";
import { EMAIL_ALERT_SCHEMA_STATEMENTS, UPDATES_CONSENT_TEXT } from "../_email-alerts.js";
import { SUBSCRIBER_SCHEMA_STATEMENTS, upsertProfile } from "../_subscriber.js";

const MAX_BODY_SIZE = 8 * 1024;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_SWEEP_CHANCE = 0.02;
const ARTISTS_JSON_PATH = "/data/artists.json";

// Allowlist is derived from artists.json at runtime — every artist record
// (including review_required ones) accepts watchlist signups; CTAs are gated
// separately via indexing_status. Cached for the isolate lifetime; a failed
// or empty load is never cached.
let CACHED_ARTIST_SLUGS = null;

async function loadArtistSlugs(env) {
  if (CACHED_ARTIST_SLUGS) return CACHED_ARTIST_SLUGS;
  const assets = env?.ASSETS;
  if (!assets || typeof assets.fetch !== "function") return null;

  try {
    const req = new Request(`https://assets.local${ARTISTS_JSON_PATH}`, { method: "GET" });
    const res = await assets.fetch(req);
    if (!res.ok) return null;
    const data = await res.json();
    if (!Array.isArray(data)) return null;
    const slugs = new Set(
      data
        .map((artist) => String(artist?.slug || "").trim().toLowerCase())
        .filter(Boolean)
    );
    if (slugs.size === 0) return null;
    CACHED_ARTIST_SLUGS = slugs;
    return slugs;
  } catch (error) {
    return null;
  }
}

// The optional updates box. A native form sends "yes" only when it is ticked;
// the JS path sends a boolean. Anything else is no.
function wantsUpdates(value) {
  return value === true || String(value || "").trim().toLowerCase() === "yes";
}

function json(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}

function clean(value, max = 255) {
  return String(value || "").trim().slice(0, max);
}

function normalizeEmail(value) {
  return clean(value, 254).toLowerCase();
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i.test(value) && value.length <= 254;
}

function getDemandDb(env) {
  const candidate = env?.DEMAND_DB;
  return candidate && typeof candidate.prepare === "function" ? candidate : null;
}

async function hashRequestKey(request) {
  const ip = clean(request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for"), 120);
  const ua = clean(request.headers.get("user-agent"), 255);
  const bytes = new TextEncoder().encode(`${ip}|${ua}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

// The rate-limit bucket is keyed on the client IP alone. Folding the
// user-agent in (as the stored request_key does) let a caller reset their
// bucket just by rotating the User-Agent header.
async function hashRateLimitKey(request) {
  const ip = clean(request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for"), 120);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`signup-ip|${ip}`));
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

async function applyRateLimit(db, key, now) {
  const windowStart = new Date(Math.floor(now.getTime() / RATE_LIMIT_WINDOW_MS) * RATE_LIMIT_WINDOW_MS).toISOString();
  const resetAt = new Date(Date.parse(windowStart) + RATE_LIMIT_WINDOW_MS).toISOString();
  const limitKey = `signup:${key}:${windowStart}`;
  await db
    .prepare(
      `INSERT INTO rate_limits (key, window_start, count, reset_at)
       VALUES (?1, ?2, 1, ?3)
       ON CONFLICT(key) DO UPDATE SET count = count + 1`
    )
    .bind(limitKey, windowStart, resetAt)
    .run();
  const row = await db.prepare("SELECT count FROM rate_limits WHERE key = ?1").bind(limitKey).first();
  // Each window writes a fresh row, so expired rows are swept occasionally
  // rather than left to grow the table forever.
  if (Math.random() < RATE_LIMIT_SWEEP_CHANCE) {
    try {
      await db.prepare("DELETE FROM rate_limits WHERE key LIKE 'signup:%' AND reset_at < ?1").bind(now.toISOString()).run();
    } catch (error) {
      // Housekeeping only; never fail a signup over it.
    }
  }
  return Number(row?.count || 0) <= RATE_LIMIT_MAX;
}

async function insertAnalytics(db, eventName, row, metadata = null) {
  try {
    let metadataJson = "{}";
    if (metadata && typeof metadata === "object") {
      try {
        metadataJson = JSON.stringify(metadata);
      } catch (error) {
        metadataJson = "{}";
      }
    }
    const sourcePath = normalizeAnalyticsPath(row.sourcePath || "/");
    const pageType = classifyPageType(sourcePath);
    await insertAnalyticsRow(db, {
      created_at: row.createdAt,
      event_name: eventName,
      source_path: sourcePath,
      artist_slug: row.artistSlug || null,
      // The subscriber's own address on their own consented signup. It is the
      // one place an address is written to analytics_events, it predates the
      // commercial funnel, and the funnel report never selects this column —
      // see docs/COMMERCIAL_FUNNEL.md.
      email: row.email || null,
      request_key: row.requestKey || null,
      referrer: row.referrer || null,
      user_agent: row.userAgent || null,
      metadata_json: metadataJson,
      provider: null,
      tour_slug: null,
      destination_host: null,
      link_id: null,
      page_type: pageType,
      landing_path: null,
      event_id: null,
      event_date: null,
      event_city: null,
      event_venue: null,
      cta_location: null,
      destination_category: null,
      is_affiliate: null,
      device_category: classifyDeviceCategory(row.userAgent),
      acquisition_source: null,
      utm_source: null,
      utm_medium: null,
      utm_campaign: null,
      click_id: null
    });
  } catch (error) {
    // Signup should not fail because a secondary analytics insert failed.
  }
}

// A no-JS watchlist submit is a native <form> POST (form-encoded), not the
// fetch(JSON) path public/app.js uses. Anything that is not JSON is treated as
// a form post and answered with a small HTML confirmation page (Post/Redirect/
// Get-style landing) instead of a JSON body, so the browser shows a readable
// result rather than raw JSON.
function wantsHtmlResponse(request) {
  return !String(request.headers.get("content-type") || "").toLowerCase().includes("application/json");
}

// Restrict the "back" link to a same-origin site path so a crafted sourcePath
// can never turn the confirmation page into an open redirect surface.
function safeBackHref(value) {
  const raw = clean(value, 255);
  return /^\/[A-Za-z0-9/_-]*$/.test(raw) ? raw : "/artists";
}

const HTML_MESSAGES = {
  subscribed: "You're on the watchlist. You'll get an email when verified dates and checked ticket links are listed.",
  subscribed_price_interest: "Thanks, your interest in price-drop emails is noted. Price alerts aren't switched on yet, and nothing is emailed until they are.",
  subscribed_updates: "You're on the watchlist. You'll get an email when verified dates and checked ticket links are listed, plus the weekly presale and on-sale email you asked for.",
  invalid_email: "That email address didn't look right. Please go back and try again.",
  invalid_form: "That submission couldn't be read. Please go back and try again.",
  invalid_artist: "That artist couldn't be matched. Please go back and try again.",
  artist_validation_unavailable: "Signups are briefly unavailable. Please try again shortly.",
  rate_limited: "Too many signups from this connection just now. Please try again in a few minutes.",
  spam_detected: "That submission looked automated and was not saved.",
  payload_too_large: "That submission was too large to process.",
  storage_unavailable: "Signups are briefly unavailable. Please try again shortly."
};

function htmlResponse(result, status, backHref = "/artists") {
  const heading = result.ok ? (result.priceInterest ? "Interest noted" : "You're on the watchlist") : "Signup not completed";
  const messageKey = result.ok && result.priceInterest ? "subscribed_price_interest" : result.ok && result.updates ? "subscribed_updates" : result.status;
  const message = HTML_MESSAGES[messageKey] || "Something went wrong. Please go back and try again.";
  const body = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><meta name="robots" content="noindex" /><title>${heading} | Tour Ticket Compare</title><link rel="stylesheet" href="/styles.css?v=20261106a" /></head><body><main id="mainContent"><section class="content-page"><h1>${heading}</h1><p class="lead">${message}</p><div class="action-row"><a class="button button-primary" href="${backHref}">Back to the artist page</a><a class="button button-secondary" href="/artists">Browse artists</a></div></section></main></body></html>`;
  return new Response(body, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex"
    }
  });
}

export async function onRequestPost({ request, env }) {
  const asHtml = wantsHtmlResponse(request);
  // Populated from the submitted sourcePath once parsed; only used by the HTML
  // (no-JS) branch for its "back" link.
  let backHref = "/artists";
  const respond = (result, status) =>
    asHtml ? htmlResponse(result, status, backHref) : json(result, status);

  const db = getDemandDb(env);
  if (!db) return respond({ ok: false, status: "storage_unavailable" }, 503);

  const contentLength = Number(request.headers.get("content-length") || "0");
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_SIZE) {
    return respond({ ok: false, status: "payload_too_large" }, 413);
  }
  // Content-Length is absent on chunked uploads, so the size is enforced on
  // the bytes actually read as well.
  let rawBody;
  try {
    rawBody = await request.arrayBuffer();
  } catch (error) {
    return respond({ ok: false, status: asHtml ? "invalid_form" : "invalid_json" }, 400);
  }
  if (rawBody.byteLength > MAX_BODY_SIZE) {
    return respond({ ok: false, status: "payload_too_large" }, 413);
  }

  let payload = null;
  if (asHtml) {
    try {
      const form = await new Response(rawBody, {
        headers: { "Content-Type": request.headers.get("content-type") || "" }
      }).formData();
      payload = Object.fromEntries(Array.from(form.entries()).map(([key, value]) => [key, String(value)]));
    } catch (error) {
      return respond({ ok: false, status: "invalid_form" }, 400);
    }
  } else {
    try {
      payload = JSON.parse(new TextDecoder().decode(rawBody));
    } catch (error) {
      return respond({ ok: false, status: "invalid_json" }, 400);
    }
  }
  backHref = safeBackHref(payload?.sourcePath);

  if (clean(payload?.website, 120)) return respond({ ok: false, status: "spam_detected" }, 400);

  const email = normalizeEmail(payload?.email);
  if (!isValidEmail(email)) return respond({ ok: false, status: "invalid_email" }, 400);

  const artistSlug = clean(payload?.artistSlug, 80).toLowerCase();
  if (artistSlug) {
    const artistSlugs = await loadArtistSlugs(env);
    // Fail closed: if the allowlist cannot be loaded, reject artist-tagged
    // signups rather than letting unknown slugs into artist_interests.
    if (!artistSlugs) return respond({ ok: false, status: "artist_validation_unavailable" }, 503);
    if (!artistSlugs.has(artistSlug)) return respond({ ok: false, status: "invalid_artist" }, 400);
  }

  const now = new Date();
  const createdAt = now.toISOString();
  const requestKey = await hashRequestKey(request);
  const allowed = await applyRateLimit(db, await hashRateLimitKey(request), now);
  if (!allowed) return respond({ ok: false, status: "rate_limited" }, 429);

  const row = {
    email,
    artistSlug,
    sourcePath: clean(payload?.sourcePath, 255) || "/",
    requestKey,
    referrer: clean(request.headers.get("referer"), 512),
    userAgent: clean(request.headers.get("user-agent"), 255),
    createdAt
  };

  // Price-drop demand instrument (Phase 1): the "register interest" control
  // posts intent=price_alert. It reuses this capture path, but it is not an
  // artist date-alert signup: the address is never enrolled in
  // artist_interests or credited with an artist on the subscriber row, so a
  // future date-alert send cannot reach someone who only registered price
  // interest. NOTHING is ever emailed for it. The distinct analytics event
  // (with the artist and event id) is what lets the owner gauge whether the
  // alert email stack is worth building.
  const isPriceAlertInterest = clean(payload?.intent, 40).toLowerCase() === "price_alert";
  const alertArtistSlug = isPriceAlertInterest ? "" : artistSlug;
  // The weekly updates opt-in exists only on the date-alert form, so a price
  // interest submission can never carry it.
  const updatesOptIn = !isPriceAlertInterest && wantsUpdates(payload?.updates);

  await db
    .prepare(
      `INSERT INTO email_subscribers (
        email, created_at, updated_at, source_path, latest_artist_slug, request_key, referrer, user_agent
      ) VALUES (?1, ?2, ?2, ?3, ?4, ?5, ?6, ?7)
      ON CONFLICT(email) DO UPDATE SET
        updated_at = excluded.updated_at,
        source_path = excluded.source_path,
        latest_artist_slug = COALESCE(excluded.latest_artist_slug, email_subscribers.latest_artist_slug),
        request_key = excluded.request_key,
        referrer = excluded.referrer,
        user_agent = excluded.user_agent`
    )
    .bind(email, createdAt, row.sourcePath, alertArtistSlug || null, requestKey, row.referrer || null, row.userAgent || null)
    .run();

  if (alertArtistSlug) {
    await db
      .prepare(
        `INSERT INTO artist_interests (
          email, artist_slug, created_at, updated_at, source_path, request_key, referrer, user_agent
        ) VALUES (?1, ?2, ?3, ?3, ?4, ?5, ?6, ?7)
        ON CONFLICT(email, artist_slug) DO UPDATE SET
          updated_at = excluded.updated_at,
          source_path = excluded.source_path,
          request_key = excluded.request_key,
          referrer = excluded.referrer,
          user_agent = excluded.user_agent`
      )
      .bind(email, artistSlug, createdAt, row.sourcePath, requestKey, row.referrer || null, row.userAgent || null)
      .run();
  }

  // Optional first and last name from the date-alert form, kept only to greet
  // the person in the emails they asked for and to find their records.
  if (alertArtistSlug && (clean(payload?.firstName, 80) || clean(payload?.lastName, 80))) {
    try {
      for (const sql of SUBSCRIBER_SCHEMA_STATEMENTS) await db.prepare(sql).run();
      await upsertProfile(db, { email, firstName: payload?.firstName, lastName: payload?.lastName, sourcePath: row.sourcePath }, createdAt);
    } catch (error) {
      // The name is optional; never fail a signup over it.
    }
  }

  if (updatesOptIn) {
    for (const sql of EMAIL_ALERT_SCHEMA_STATEMENTS) {
      await db.prepare(sql).run();
    }
    await db
      .prepare(
        `INSERT INTO email_update_consents (email, consented_at, consent_text, source_path)
         VALUES (?1, ?2, ?3, ?4)
         ON CONFLICT(email) DO UPDATE SET
          consented_at = excluded.consented_at,
          consent_text = excluded.consent_text,
          source_path = excluded.source_path`
      )
      .bind(email, createdAt, UPDATES_CONSENT_TEXT, row.sourcePath)
      .run();
  }

  const rawEventId = clean(payload?.eventId, 120);
  const eventId = /^[a-z0-9-]{1,120}$/i.test(rawEventId) ? rawEventId : null;
  const analyticsEventName = isPriceAlertInterest
    ? "price_alert_interest"
    : (artistSlug ? "artist_interest" : "email_signup");
  const analyticsMetadata = isPriceAlertInterest
    ? { intent: "price_alert", event_id: eventId }
    : (updatesOptIn ? { updates_opt_in: true } : null);
  await insertAnalytics(db, analyticsEventName, row, analyticsMetadata);

  return respond(
    {
      ok: true,
      // Same answer whether or not the address was already on the list, so the
      // endpoint cannot be used to check who has subscribed.
      status: "subscribed",
      email,
      artistSlug: artistSlug || null,
      updates: updatesOptIn,
      priceInterest: isPriceAlertInterest
    },
    200
  );
}
