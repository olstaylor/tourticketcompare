// Shared contract for price-drop email alerts (design: plans/price-alerts-plan.md).
//
// A visitor asks to be told when ONE show's lowest listed price on a ticket
// site drops. Flow: signup (/api/price-alert) -> confirmation email with a
// button link (double opt-in, /api/price-alert-confirm) -> alerts sent by
// scripts/send-price-alerts.mjs only when the same detector the X price-drop
// drafts use finds a real, dated drop. Unsubscribing reuses the site-wide
// /api/unsubscribe: every email this feature sends is recorded in
// email_alert_sends with its own token.

export const PRICE_ALERT_SCHEMA_STATEMENTS = Object.freeze([
  `CREATE TABLE IF NOT EXISTS price_alert_subscriptions (
  email TEXT NOT NULL,
  event_id TEXT NOT NULL,
  artist_slug TEXT NOT NULL,
  status TEXT NOT NULL,
  confirm_token TEXT NOT NULL,
  consent_text TEXT NOT NULL,
  target_price REAL,
  target_currency TEXT,
  source_path TEXT,
  created_at TEXT NOT NULL,
  confirm_sent_at TEXT,
  confirmed_at TEXT,
  PRIMARY KEY (email, event_id)
)`,
  "CREATE UNIQUE INDEX IF NOT EXISTS idx_price_alert_subscriptions_token ON price_alert_subscriptions(confirm_token)",
  "CREATE INDEX IF NOT EXISTS idx_price_alert_subscriptions_status ON price_alert_subscriptions(status, event_id)"
]);

// Exact wording shown next to the signup button; stored with every signup as
// the record of what was agreed to. Change the wording => change this string.
export const PRICE_ALERT_CONSENT_TEXT =
  "Email me when the lowest listed price for this show drops, or falls to my target price if I set one. I'll confirm by email first. You'll get only price emails for this show, at most 2 a week, and can unsubscribe any time.";

// Target price limits (a typo like 1 or 99999999 is rejected, not stored).
export const PRICE_ALERT_TARGET = Object.freeze({ min: 5, max: 100000 });
export const targetCurrencyOk = (v) => /^[A-Z]{3}$/.test(String(v || ""));

export const PRICE_ALERT_KIND_PREFIX = "price_drop:";
export const PRICE_ALERT_CONFIRM_KIND_PREFIX = "price_alert_confirm:";

// Frequency caps (owner can tune; documented in plans/price-alerts-plan.md).
export const PRICE_ALERT_CAPS = Object.freeze({
  perAddressPerWeek: 2,
  perShowCooldownDays: 7,
  confirmResendMinutes: 10,
  confirmValidDays: 7
});

import { renderEmail } from "./_email-layout.js";

const SITE_URL = "https://tourticketcompare.com";

export const isConfirmToken = (value) => /^[a-f0-9]{48}$/.test(String(value || ""));

export function randomToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

const INDEPENDENCE = "Tour Ticket Compare is an independent fan site, not affiliated with any artist, venue or ticket seller.";

export const confirmUrl = (token) => `${SITE_URL}/api/price-alert-confirm?t=${token}`;
export const unsubscribeUrl = (token) => `${SITE_URL}/api/unsubscribe?t=${token}`;
export const deleteDataUrl = (token) => `${SITE_URL}/api/my-data?t=${token}`;

function footerFor(why, unsubscribeToken, postalAddress) {
  return {
    why,
    links: [
      { label: "Unsubscribe from all emails", textLabel: "Unsubscribe from all Tour Ticket Compare emails", href: unsubscribeUrl(unsubscribeToken) },
      { label: "Delete my data", textLabel: "Delete the information we hold about you", href: deleteDataUrl(unsubscribeToken) }
    ],
    independence: INDEPENDENCE,
    postal: postalAddress
  };
}

const unsubHeaders = (token) => ({ "List-Unsubscribe": `<${unsubscribeUrl(token)}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" });

/** Confirmation email: nothing else is sent until this is confirmed. */
export function buildConfirmEmail({ showLabel, confirmToken, unsubscribeToken, postalAddress }) {
  const subject = "Confirm your price alert";
  const spec = {
    subject,
    preheader: `One tap to start price emails for ${showLabel}. Nothing is sent until you confirm.`,
    kicker: "One step left",
    headline: "Confirm your price alert",
    sub: showLabel,
    lines: [
      "Someone entered this address on Tour Ticket Compare to get an email when the lowest listed ticket price drops for this show. If that was you, confirm below. If not, ignore this email and nothing will be sent."
    ],
    cta: { label: "Confirm price alert", href: confirmUrl(confirmToken) },
    notes: [`You get this once. The confirm link works for ${PRICE_ALERT_CAPS.confirmValidDays} days.`],
    footer: footerFor(null, unsubscribeToken, postalAddress)
  };
  const { html, text } = renderEmail(spec);
  return { subject, text, html, headers: unsubHeaders(unsubscribeToken) };
}

const money = (price, currency) =>
  new Intl.NumberFormat("en", { style: "currency", currency, maximumFractionDigits: price % 1 === 0 ? 0 : 2 }).format(price);
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const shortDate = (iso) => `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]}`;
const longDate = (iso) => `${shortDate(iso)} ${iso.slice(0, 4)}`;

export function alertShowLabel(drop) {
  return `${drop.artist}, ${[drop.city, drop.venue].filter(Boolean).join(", ")}, ${longDate(drop.localDate)}`;
}

/**
 * Price-drop email from one detectPriceDrops() result. States only what was
 * recorded: one site, one currency, two dated readings and the capture time.
 * No "cheapest", no prediction, no availability. Links to the show page, never
 * to /api/out or an affiliate URL.
 */
export function buildPriceDropEmail({ drop, unsubscribeToken, postalAddress }) {
  const label = alertShowLabel(drop);
  const hasFrom = Boolean(drop.from && drop.from > drop.to);
  const underTarget = Number(drop.target) > 0;
  const where = `${drop.artist}, ${drop.city} ${shortDate(drop.localDate)}`;
  const pct = Math.floor(drop.dropShare * 100);
  const subject = underTarget
    ? `${money(drop.to, drop.currency)}: under your target, ${where}`
    : hasFrom
      ? `${money(drop.to, drop.currency)}, down from ${money(drop.from, drop.currency)}: ${where}`
      : `${money(drop.to, drop.currency)} listed: ${where}`;
  const target = underTarget ? ` That is at or below your target of ${money(drop.target, drop.currency)}.` : "";
  const line = hasFrom
    ? `${drop.site}'s lowest listed price for ${label} was ${money(drop.from, drop.currency)} on ${longDate(drop.fromDate)} and is ${money(drop.to, drop.currency)} on ${longDate(drop.toDate)} (${pct}% lower).${target}`
    : `${drop.site}'s lowest listed price for ${label} is ${money(drop.to, drop.currency)} on ${longDate(drop.toDate)}.${target}`;
  const captured = `Captured ${drop.capturedAt.slice(0, 10)} ${drop.capturedAt.slice(11, 16)} UTC.`;
  const caveat = "This is a listed starting price from a snapshot, not a promise of availability or a checkout total. Fees and what's left are shown on the seller's page.";
  const url = new URL(drop.eventPath, SITE_URL);
  // The show page carries the normal buy buttons (and /api/out); the email
  // itself never holds a seller or affiliate link.
  url.searchParams.set("utm_source", "email");
  url.searchParams.set("utm_medium", "alert");
  url.searchParams.set("utm_campaign", "price_alert");
  const why = `You asked for price emails for this show and confirmed by email. At most ${PRICE_ALERT_CAPS.perAddressPerWeek} a week.`;
  const { html, text } = renderEmail({
    subject,
    preheader: `${drop.site} lowest listed price, captured ${drop.capturedAt.slice(0, 10)}. Tap to see the show.`,
    kicker: underTarget ? "Under your target" : "Price drop",
    headline: drop.artist,
    sub: `${[drop.city, drop.venue].filter(Boolean).join(", ")} · ${longDate(drop.localDate)}`,
    hero: {
      value: money(drop.to, drop.currency),
      caption: hasFrom ? `Lowest listed on ${drop.site}, ${pct}% lower` : `Lowest listed on ${drop.site}`,
      detail: hasFrom ? `Was ${money(drop.from, drop.currency)} on ${longDate(drop.fromDate)}. Now ${longDate(drop.toDate)}.` : `Reading from ${longDate(drop.toDate)}.`
    },
    lines: [line + " " + captured],
    cta: { label: `See ${drop.artist} in ${drop.city}`, href: url.toString() },
    notes: [caveat],
    footer: footerFor(why, unsubscribeToken, postalAddress)
  });
  return { subject, text, html, headers: unsubHeaders(unsubscribeToken) };
}
