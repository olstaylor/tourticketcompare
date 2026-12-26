// /api/my-data?t=<token from any Tour Ticket Compare email>: delete everything
// held for the address the email went to (UK GDPR right to erasure).
//
// GET shows a page with one button and changes nothing, so a mail scanner that
// pre-fetches links cannot delete anything. POST erases the address's records
// (see deleteAllForEmail in functions/_subscriber.js) and keeps only the
// address itself on the do-not-email list, so nothing is sent again unless the
// person signs up afresh. Accepts the unsubscribe token every email carries
// or the confirm token from a confirmation email.

import { isUnsubscribeToken } from "../_email-alerts.js";
import { getDb, ensureSchema, deleteAllForEmail } from "../_subscriber.js";

const PAGES = {
  confirm: { status: 200, heading: "Delete my data", message: "Press the button to delete everything Tour Ticket Compare holds for the email address this link was sent to: signups, any name, saved shows and price alerts. We keep only the address itself on a do-not-email list, so you hear nothing more from us. This can't be undone." },
  done: { status: 200, heading: "Your data has been deleted", message: "Everything held for that address has been removed, apart from the address on our do-not-email list. If you sign up again later, that is a fresh signup." },
  invalid: { status: 400, heading: "That link didn't work", message: "The link may have been cut short. Email hello@tourticketcompare.com and the address will be removed by hand." },
  unavailable: { status: 503, heading: "Deleting is briefly unavailable", message: "Please try the link again shortly, or email hello@tourticketcompare.com and the address will be removed by hand." }
};

function page(kind, token = "") {
  const { status, heading, message } = PAGES[kind];
  const form =
    kind === "confirm"
      ? `<form method="post" action="/api/my-data?t=${token}"><button class="button button-primary" type="submit">Delete my data</button></form><p class="muted"><a href="/api/unsubscribe?t=${token}">Or just unsubscribe from emails</a></p>`
      : `<div class="action-row"><a class="button button-secondary" href="/">Back to Tour Ticket Compare</a></div>`;
  const body = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><meta name="robots" content="noindex" /><title>${heading} | Tour Ticket Compare</title><link rel="stylesheet" href="/styles.css?v=20261106a" /></head><body><main id="mainContent"><section class="content-page"><h1>${heading}</h1><p class="lead">${message}</p>${form}</section></main></body></html>`;
  return new Response(body, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
}

const tokenFrom = (request) => {
  const t = new URL(request.url).searchParams.get("t") || "";
  return isUnsubscribeToken(t) ? t : null;
};

export async function onRequestGet({ request }) {
  const token = tokenFrom(request);
  return token ? page("confirm", token) : page("invalid");
}

export async function onRequestPost({ request, env }) {
  const token = tokenFrom(request);
  if (!token) return page("invalid");
  const db = getDb(env);
  if (!db) return page("unavailable");
  try {
    await ensureSchema(db);
    const row =
      (await db.prepare("SELECT email FROM email_alert_sends WHERE unsubscribe_token = ?1").bind(token).first()) ||
      (await db.prepare("SELECT email FROM price_alert_subscriptions WHERE confirm_token = ?1").bind(token).first());
    if (!row?.email) return page("invalid");
    await deleteAllForEmail(db, row.email, new Date().toISOString());
    return page("done");
  } catch {
    return page("unavailable");
  }
}
