#!/usr/bin/env node
// Self-test for functions/_plan-your-concert.js (hotels experiment).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { hotelSearchLink, hotelsEnabled, renderPlanYourConcertHtml, HOTEL_COHORT_ARTISTS, HOTEL_EXCLUDED_ARTISTS } from "../functions/_plan-your-concert.js";

const now = Date.parse("2026-12-09T12:00:00Z");
const show = {
  id: "tm-metallica-2027-las-vegas-abc",
  venue: "Sphere",
  city: "Las Vegas",
  country: "United States Of America",
  datetime_iso: "2027-01-30T04:00:00Z", // 20:00 local on 29 Jan
  timezone: "America/Los_Angeles"
};
const env = { PLAN_HOTELS_ENABLED: "true", STAY22_AID: "ttc-test" };
const base = { show, artistSlug: "metallica", eventKey: "5e3215d7a36ec741", env, now };

// Flag and affiliate id both required.
assert.equal(hotelsEnabled(env), true);
assert.equal(hotelsEnabled({ PLAN_HOTELS_ENABLED: "false", STAY22_AID: "ttc-test" }), false);
assert.equal(hotelsEnabled({ PLAN_HOTELS_ENABLED: "true" }), false);
assert.equal(hotelsEnabled({ PLAN_HOTELS_ENABLED: "true", STAY22_AID: "bad id!" }), false);
assert.equal(hotelSearchLink({ ...base, env: { PLAN_HOTELS_ENABLED: "true" } }), null);

// Link uses the venue-local date, next-day checkout, an underscore-only campaign.
const link = hotelSearchLink(base);
const url = new URL(link.url);
assert.equal(url.origin + url.pathname, "https://www.stay22.com/allez/roam");
assert.equal(url.searchParams.get("aid"), "ttc-test");
assert.equal(url.searchParams.get("checkin"), "2027-01-29");
assert.equal(url.searchParams.get("checkout"), "2027-01-30");
assert.equal(url.searchParams.get("address"), "Sphere, Las Vegas, United States");
assert.match(url.searchParams.get("campaign"), /^ttc_hotels_metallica_5e3215d7a36ec741$/);
assert.ok(!url.searchParams.get("campaign").includes("-"));

// Gates: held, other artist, excluded artist, past, too far off, missing venue.
assert.equal(hotelSearchLink({ ...base, held: true }), null);
assert.equal(hotelSearchLink({ ...base, artistSlug: "taylor-swift" }), null);
for (const slug of HOTEL_EXCLUDED_ARTISTS) assert.equal(hotelSearchLink({ ...base, artistSlug: slug }), null);
assert.equal(HOTEL_COHORT_ARTISTS.filter((slug) => HOTEL_EXCLUDED_ARTISTS.includes(slug)).length, 0);
assert.equal(hotelSearchLink({ ...base, show: { ...show, datetime_iso: "2026-12-10T04:00:00Z" } }), null);
assert.equal(hotelSearchLink({ ...base, show: { ...show, datetime_iso: "2028-01-30T04:00:00Z" } }), null);
assert.equal(hotelSearchLink({ ...base, show: { ...show, venue: "" } }), null);
assert.equal(hotelSearchLink({ ...base, show: { ...show, datetime_iso: "2027-01-30", timezone: "" } }), null);

// Section: disclosure, sponsored rel, off when flag off, no price claims.
const html = renderPlanYourConcertHtml({ ...base, artistName: "Metallica", dateLabel: "Fri, Jan 29, 2027", disclosureLink: "" });
assert.match(html, /Plan your concert/);
assert.match(html, /rel="sponsored nofollow noopener"/);
assert.match(html, /may earn a commission at no extra cost/);
assert.match(html, /data-plan-module="hotels"/);
assert.doesNotMatch(html, /cheapest|lowest|save/i);
assert.equal(renderPlanYourConcertHtml({ ...base, env: { PLAN_HOTELS_ENABLED: "false", STAY22_AID: "ttc-test" }, dateLabel: "x" }), "");

// Shipped default is off, and the analytics endpoint accepts the two beacons.
assert.match(readFileSync("wrangler.toml", "utf8"), /PLAN_HOTELS_ENABLED = "false"/);
const analytics = readFileSync("functions/api/analytics.js", "utf8");
assert.match(analytics, /"plan_module_view"/);
assert.match(analytics, /"plan_module_click"/);
assert.match(analytics, /"planModule"/);
console.log("plan-your-concert: ok");
