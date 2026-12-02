#!/usr/bin/env node
// Email capture end to end against a real in-memory SQLite (D1 is SQLite):
// /api/subscribe (consent, names, saved shows, pending until confirmed),
// the shared confirm link, the 30-day sweep, and /api/my-data (erase).

import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const load = (f) => import(pathToFileURL(path.join(root, f)));
const subscribe = await load("functions/api/subscribe.js");
const priceAlert = await load("functions/api/price-alert.js");
const confirm = await load("functions/api/price-alert-confirm.js");
const myData = await load("functions/api/my-data.js");
const unsubscribe = await load("functions/api/unsubscribe.js");
const { sweepStale, cleanName } = await load("functions/_subscriber.js");

let passed = 0;
function assert(condition, message) {
  if (!condition) throw new Error(`subscriber-capture: ${message}`);
  passed += 1;
}

function newDb() {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(`
    CREATE TABLE rate_limits (key TEXT PRIMARY KEY, window_start TEXT, count INTEGER, reset_at TEXT);
    CREATE TABLE email_subscribers (email TEXT PRIMARY KEY, created_at TEXT);
    CREATE TABLE artist_interests (email TEXT, artist_slug TEXT, created_at TEXT, PRIMARY KEY (email, artist_slug));
    CREATE TABLE analytics_events (id INTEGER PRIMARY KEY, event_name TEXT, email TEXT);
  `);
  return {
    sqlite,
    prepare(sql) {
      const st = { args: [], bind(...a) { st.args = a; return st; },
        async run() { sqlite.prepare(sql).run(...st.args); return {}; },
        async first() { return sqlite.prepare(sql).get(...st.args) ?? null; },
        async all() { return { results: sqlite.prepare(sql).all(...st.args) }; } };
      return st;
    }
  };
}
const rows = (db, sql, ...a) => db.sqlite.prepare(sql).all(...a);

const FUTURE = (d) => new Date(Date.now() + d * 86400000).toISOString();
const partition = [
  { id: "ev-1", artist_slug: "fixture-artist", artist_name: "Fixture Artist", city: "Leeds", datetime_iso: FUTURE(60), timezone: "Europe/London" },
  { id: "ev-2", artist_slug: "fixture-artist", artist_name: "Fixture Artist", city: "York", datetime_iso: FUTURE(90), timezone: "Europe/London" },
  { id: "ev-old", artist_slug: "fixture-artist", artist_name: "Fixture Artist", city: "Hull", datetime_iso: "2020-01-01T20:00:00Z", timezone: "Europe/London" }
];
const assets = { async fetch(req) { return new URL(req.url).pathname.endsWith("/fixture-artist.json") ? new Response(JSON.stringify(partition)) : new Response("", { status: 404 }); } };
const req = (url, body, method = "POST") => new Request(url, { method, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
const good = { email: "Fan@Example.org", firstName: "  Ada ", lastName: "Lovelace", consent: true, sourcePath: "/my-shows",
  shows: [{ slug: "fixture-artist", id: "ev-1" }, { slug: "fixture-artist", id: "ev-2" }, { slug: "fixture-artist", id: "ev-old" }, { slug: "fixture-artist", id: "nope" }] };
const call = (db, body, env = {}) => subscribe.onRequestPost({ request: req("https://tourticketcompare.com/api/subscribe", body), env: { DEMAND_DB: db, ASSETS: assets, ...env } });

// Consent is required and explicit.
{
  const db = newDb();
  for (const bad of [{ ...good, consent: undefined }, { ...good, consent: "yes" }, { ...good, consent: false }]) {
    const res = await call(db, bad);
    assert(res.status === 400 && (await res.json()).status === "consent_required", "no explicit consent, nothing stored");
  }
  assert((await call(db, { ...good, email: "nope" })).status === 400, "bad email");
  assert((await call(db, { ...good, website: "x" })).status === 400, "honeypot");
  assert((await call(db, { ...good, shows: [{ slug: "fixture-artist", id: "ev-old" }] })).status === 400, "only past/unknown shows");
  assert(rows(db, "SELECT name FROM sqlite_master WHERE name = 'subscriber_profiles'").length === 0, "refused requests create and store nothing");
}

// A valid request: pending rows, names, saved shows, no email with the stub.
const db = newDb();
{
  const realFetch = globalThis.fetch;
  let fetched = 0;
  globalThis.fetch = async () => { fetched += 1; return new Response("{}"); };
  const res = await call(db, good);
  const body = await res.json();
  globalThis.fetch = realFetch;
  assert(res.status === 200 && body.status === "pending_confirmation" && body.emailSent === false && body.shows === 2, "two real upcoming shows accepted, stub sends nothing");
  assert(fetched === 0, "stub makes no network call");
  const profile = rows(db, "SELECT * FROM subscriber_profiles")[0];
  assert(profile.email === "fan@example.org" && profile.first_name === "Ada" && profile.last_name === "Lovelace", "names trimmed and stored");
  assert(/delete my data/.test(profile.shows_consent_text) && profile.shows_consent_at, "consent wording and time stored with the profile");
  assert(rows(db, "SELECT * FROM subscriber_saved_shows").length === 2, "saved shows stored");
  const subs = rows(db, "SELECT * FROM price_alert_subscriptions");
  assert(subs.length === 2 && subs.every((s) => s.status === "pending" && /^[a-f0-9]{48}$/.test(s.confirm_token) && s.consent_text.includes("saved")), "one pending alert request per show with the consent text");
}

// One confirmation covers every request the address made; GET changes nothing.
{
  const token = rows(db, "SELECT confirm_token FROM price_alert_subscriptions ORDER BY event_id")[0].confirm_token;
  const url = `https://tourticketcompare.com/api/price-alert-confirm?t=${token}`;
  const get = await confirm.onRequestGet({ request: new Request(url) });
  assert(get.status === 200 && rows(db, "SELECT * FROM price_alert_subscriptions WHERE status = 'confirmed'").length === 0, "GET confirms nothing");
  const post = await confirm.onRequestPost({ request: new Request(url, { method: "POST" }), env: { DEMAND_DB: db } });
  assert(post.status === 200 && rows(db, "SELECT * FROM price_alert_subscriptions WHERE status = 'confirmed'").length === 2, "one confirm link confirms both shows");
}

// Confirmed shows are left alone by a repeat; a live provider sends one email for new requests only.
{
  const env = { PRICE_ALERTS_PROVIDER: "resend", RESEND_API_KEY: "k", ALERT_POSTAL_ADDRESS: "PO Box 1" };
  const realFetch = globalThis.fetch;
  const sent = [];
  globalThis.fetch = async (u, init) => { sent.push(JSON.parse(init.body)); return new Response(JSON.stringify({ id: "m1" })); };
  await call(db, good, env);
  assert(sent.length === 0, "everything already confirmed: no second email");
  const db2 = newDb();
  const live = await (await call(db2, good, env)).json();
  assert(live.emailSent === true && sent.length === 1, "live provider sends exactly one confirmation for the batch");
  assert(sent[0].to[0] === "fan@example.org" && sent[0].text.includes("the 2 shows you saved") && sent[0].text.includes("/api/price-alert-confirm?t=") && sent[0].text.includes("/api/my-data?t=") && sent[0].text.includes("/api/unsubscribe?t="), "email: confirm, unsubscribe and delete links");
  const tokensBefore = rows(db2, "SELECT confirm_token FROM price_alert_subscriptions ORDER BY event_id").map((r) => r.confirm_token).join();
  await call(db2, good, env);
  assert(sent.length === 1, "asking again within minutes sends nothing more");
  assert(rows(db2, "SELECT confirm_token FROM price_alert_subscriptions ORDER BY event_id").map((r) => r.confirm_token).join() === tokensBefore, "the emailed confirm link stays valid when a repeat sends nothing");
  globalThis.fetch = realFetch;
}

// A stale target is cleared; an opt-out after confirming needs fresh consent.
{
  const db4 = newDb();
  await call(db4, good);
  db4.sqlite.exec("UPDATE price_alert_subscriptions SET target_price = 50, target_currency = 'GBP'");
  await call(db4, good);
  assert(rows(db4, "SELECT * FROM price_alert_subscriptions WHERE target_price IS NOT NULL").length === 0, "replacing a pending request clears the old target");
  db4.sqlite.exec("UPDATE price_alert_subscriptions SET status = 'confirmed', confirmed_at = '2026-01-01T00:00:00.000Z'");
  db4.sqlite.exec("INSERT INTO email_unsubscribes (email, unsubscribed_at, source) VALUES ('fan@example.org', '2026-06-01T00:00:00.000Z', 'link')");
  await call(db4, good);
  assert(rows(db4, "SELECT * FROM price_alert_subscriptions WHERE status = 'pending'").length === 2, "signing up again after an opt-out returns confirmed shows to pending");
}

// Names are optional and never overwritten with blanks; markup is refused.
{
  const db3 = newDb();
  await call(db3, { ...good, firstName: "", lastName: "" });
  assert(rows(db3, "SELECT * FROM subscriber_profiles")[0].first_name === null, "no name given, none stored");
  await call(db3, { ...good, firstName: "Grace", lastName: "<script>" });
  assert(rows(db3, "SELECT * FROM subscriber_profiles")[0].first_name === "Grace" && rows(db3, "SELECT * FROM subscriber_profiles")[0].last_name === null, "markup in a name is dropped");
  await call(db3, { ...good, firstName: "", lastName: "" });
  assert(rows(db3, "SELECT * FROM subscriber_profiles")[0].first_name === "Grace", "a blank later submission keeps the stored name");
  assert(cleanName("  Mary   Ann ") === "Mary Ann" && cleanName("x".repeat(100)).length === 60 && cleanName("a\u0000b") === "", "name cleaning");
}

// Single-show form also stores the name.
{
  const db4 = newDb();
  const res = await priceAlert.onRequestPost({ request: req("https://tourticketcompare.com/api/price-alert", { email: "a@b.org", artistSlug: "fixture-artist", eventId: "ev-1", firstName: "Ada", lastName: "L" }), env: { DEMAND_DB: db4, ASSETS: assets } });
  assert(res.status === 200 && rows(db4, "SELECT first_name FROM subscriber_profiles")[0].first_name === "Ada", "event-page alert form stores the optional name");
}

// The 30-day sweep removes unconfirmed requests and orphaned profiles, keeps active ones.
{
  const db5 = newDb();
  await call(db5, good);
  await call(db5, { ...good, email: "keep@example.org" });
  const tok = rows(db5, "SELECT confirm_token FROM price_alert_subscriptions WHERE email = 'keep@example.org'")[0].confirm_token;
  await confirm.onRequestPost({ request: new Request(`https://x.test/?t=${tok}`, { method: "POST" }), env: { DEMAND_DB: db5 } });
  const old = new Date(Date.now() - 40 * 86400000).toISOString();
  db5.sqlite.exec(`UPDATE price_alert_subscriptions SET created_at = '${old}'; UPDATE subscriber_saved_shows SET saved_at = '${old}'; UPDATE subscriber_profiles SET updated_at = '${old}'`);
  await sweepStale(db5);
  assert(rows(db5, "SELECT * FROM price_alert_subscriptions WHERE email = 'fan@example.org'").length === 0, "old unconfirmed requests deleted");
  assert(rows(db5, "SELECT * FROM subscriber_profiles WHERE email = 'fan@example.org'").length === 0 && rows(db5, "SELECT * FROM subscriber_saved_shows WHERE email = 'fan@example.org'").length === 0, "their profile and saved shows go too");
  assert(rows(db5, "SELECT * FROM subscriber_profiles WHERE email = 'keep@example.org'").length === 1 && rows(db5, "SELECT * FROM price_alert_subscriptions WHERE email = 'keep@example.org'").length === 2, "a confirmed subscriber is kept");
}

// Delete my data.
{
  const env = { PRICE_ALERTS_PROVIDER: "resend", RESEND_API_KEY: "k", ALERT_POSTAL_ADDRESS: "PO Box 1" };
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ id: "m" }));
  const db6 = newDb();
  await call(db6, good, env);
  globalThis.fetch = realFetch;
  db6.sqlite.exec(`INSERT INTO email_subscribers VALUES ('fan@example.org','2026-12-01'); INSERT INTO artist_interests VALUES ('fan@example.org','fixture-artist','2026-12-01'); INSERT INTO analytics_events (event_name, email) VALUES ('artist_interest','fan@example.org'), ('artist_interest','other@example.org')`);
  const sendTok = rows(db6, "SELECT unsubscribe_token FROM email_alert_sends")[0].unsubscribe_token;
  const url = (t) => `https://tourticketcompare.com/api/my-data?t=${t}`;
  const get = await myData.onRequestGet({ request: new Request(url(sendTok)) });
  assert(get.status === 200 && /<form method="post"/.test(await get.text()) && rows(db6, "SELECT * FROM subscriber_profiles").length === 1, "GET shows a button and deletes nothing");
  assert((await myData.onRequestPost({ request: new Request(url("c".repeat(48)), { method: "POST" }), env: { DEMAND_DB: db6 } })).status === 400, "unknown token deletes nothing");
  assert((await myData.onRequestPost({ request: new Request(url("zzz"), { method: "POST" }), env: { DEMAND_DB: db6 } })).status === 400, "malformed token refused");
  const done = await myData.onRequestPost({ request: new Request(url(sendTok), { method: "POST" }), env: { DEMAND_DB: db6 } });
  assert(done.status === 200, "POST erases");
  for (const table of ["subscriber_profiles", "subscriber_saved_shows", "price_alert_subscriptions", "email_subscribers", "artist_interests", "email_alert_sends"]) {
    assert(rows(db6, `SELECT * FROM ${table}`).length === 0, `${table} emptied`);
  }
  assert(rows(db6, "SELECT email FROM analytics_events WHERE email = 'fan@example.org'").length === 0 && rows(db6, "SELECT email FROM analytics_events WHERE email = 'other@example.org'").length === 1, "address blanked on analytics rows, other people untouched");
  const sup = rows(db6, "SELECT * FROM email_unsubscribes");
  assert(sup.length === 1 && sup[0].email === "fan@example.org" && sup[0].source === "data_deleted", "only a do-not-email entry remains");
  assert((await myData.onRequestPost({ request: new Request(url(sendTok), { method: "POST" }), env: { DEMAND_DB: db6 } })).status === 400, "a used link no longer resolves");
  const page = await unsubscribe.onRequestGet({ request: new Request(`https://tourticketcompare.com/api/unsubscribe?t=${sendTok}`) });
  assert((await page.text()).includes("/api/my-data?t="), "unsubscribe page offers deleting data");
}

console.log(`subscriber-capture: ${passed} checks passed`);
