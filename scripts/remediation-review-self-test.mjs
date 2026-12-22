import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { sanitizeMetadata } from "../functions/api/analytics.js";

const analytics = await readFile("functions/api/analytics.js", "utf8");
const server = await readFile("functions/[[path]].js", "utf8");
const client = await readFile("public/app.js", "utf8");
const shell = await readFile("public/index.html", "utf8");
const smoke = await readFile("scripts/smoke-prelaunch.mjs", "utf8");
const route = await readFile("functions/[[path]].js", "utf8");
const homeModule = await readFile("public/ttc-home.js", "utf8");
const artistModule = await readFile("public/artist-board.js", "utf8");
// Price history panels and the price-drop interest form moved out of
// artist-board.js on 2026-09-24 so city and venue cards get them too.
const priceHistoryModule = await readFile("public/price-history.js", "utf8");
const sharedShell = await readFile("public/shell.js", "utf8");
const webVitals = await readFile("public/web-vitals.js", "utf8");
const vitalsReport = await readFile("scripts/report-web-vitals.mjs", "utf8");
const guideBuilder = await readFile("scripts/build-guide-content.mjs", "utf8");

const metadata = sanitizeMetadata({
  priceSnapshot: "present",
  ctaLocation: "event_card",
  rawUrl: "https://provider.example/listing",
  destinationPath: "/api/out?showId=secret",
  oversized: "x".repeat(500)
});
assert.deepEqual(metadata, { priceSnapshot: "present", ctaLocation: "event_card" });
assert.match(analytics, /"priceSnapshot"/);
assert.match(analytics, /"ctaLocation"/);

// A no-JavaScript browser must get a working, safe native form: it POSTs to
// /api/signup (never a GET that would leak the email into the artist-page URL),
// carries hidden artistSlug/sourcePath, and has an enabled submit button. With
// JavaScript, the client intercepts the submit via the data-watchlist-shell
// hook and posts JSON for inline status instead.
assert.match(server, /data-watchlist-shell=/);
assert.match(server, /<form class="watchlist-signup" method="post" action="\/api\/signup"/);
assert.match(server, /<input type="hidden" name="sourcePath"/);
assert.match(server, /type="submit">Notify me<\/button>/);
assert.doesNotMatch(server, /Enable JavaScript to join/);
assert.match(client, /form\.method = "post"/);
assert.match(client, /form\.action = "\/api\/signup"/);
assert.match(client, /dataset\.signupSubmitting === "true"/);
assert.match(client, /submitButton\.disabled = true/);

// Every checked provider stays in the fixed provider order. A fresh numeric
// snapshot changes only the right-hand value; it does not split or reorder rows.
assert.match(server, /const buttonsHtml = ctaSpecs/);
assert.match(client, /for \(const spec of ctaSpecs\)/);
assert.doesNotMatch(server, /More providers — no current price snapshot/);
assert.doesNotMatch(client, /More providers — no current price snapshot/);
// The hub's price section must keep snapshot framing (a captured listed price),
// never a live-comparison claim.
assert.match(server, /<section id="current-events" class="nested-panel" data-nosnippet><h2>Prices on upcoming shows/);
assert.match(server, /<\/h2>\$\{renderMoneyDisclosureHtml\(\)\}<div class="card-grid show-card-grid">/);
const priceWording = await readFile(new URL("../functions/_price-wording.js", import.meta.url), "utf8");
assert.match(priceWording, /Starting prices are recorded separately from each ticket site, in its source currency/);
assert.match(priceWording, /included fees may differ/);
assert.match(priceWording, /Check the full order total, delivery and terms on the ticket site/);
assert.doesNotMatch(priceWording, /fees are added at checkout/);
assert.doesNotMatch(server, /Current provider price comparisons/);
assert.doesNotMatch(server, /data-watchlist-signup="\$\{escapeAttr\(artistSlug\)\}"/);

const appVersion = shell.match(/\/app\.js\?v=([0-9a-z]+)/)?.[1];
const smokeVersion = smoke.match(/const APP_ASSET_VERSION = "([0-9a-z]+)"/)?.[1];
assert.equal(appVersion, smokeVersion);
// An unclosed rule in a shared stylesheet silently turns later rules into
// nested ones that only apply inside a media query (22 Dec 2026, ttc-shell.css).
for (const sheet of ["public/ttc-shell.css", "public/styles.css"]) {
  const css = (await readFile(new URL(`../${sheet}`, import.meta.url), "utf8")).replace(/\/\*[\s\S]*?\*\//g, "");
  assert.equal(css.split("{").length, css.split("}").length, `${sheet} has unbalanced braces`);
}
assert.equal(shell.match(/\/ttc-shell\.css\?v=([0-9a-z]+)/)?.[1], "20261223k");
assert.equal(route.match(/\/ttc-home\.css\?v=([0-9a-z]+)/)?.[1], "20261023b");
assert.equal(route.match(/\/ttc-home\.js\?v=([0-9a-z]+)/)?.[1], "20261127a");
assert.match(route, /\/artist-board\.js\?v=20261222d/);
assert.match(route, /\/currency-converter\.js\?v=20260821a/);

// PR #727 split the universal application bundle into route modules. These
// source-level invariants keep the smaller modules from silently dropping the
// behavior the old bundle owned while preserving the homepage's final SSR DOM.
assert.match(homeModule, /\/data\/events-index\.json/);
assert.doesNotMatch(homeModule, /\/data\/(?:events|catalog)\.json/);
assert.match(homeModule, /record\.city/);
assert.match(homeModule, /record\.venue/);
assert.doesNotMatch(homeModule, /ttc-main[^\n]*replaceChildren/);

assert.match(artistModule, /function refreshCityOptions/);
assert.match(artistModule, /var visibleCountry = !grouped && country/);
assert.match(artistModule, /if \(visibleCountry\) bar\.append\(country\)/);
assert.match(priceHistoryModule, /\/api\/price-history\?showId=/);
assert.match(priceHistoryModule, /\/api\/price-alert"/);
assert.match(priceHistoryModule, /price-alert-interest-template/);
assert.match(route, /data-price-history=/);

for (const field of ["landingPath", "artistSlug"]) assert.match(sharedShell, new RegExp(`${field}:`));
for (const eventName of ["artist_view", "event_view", "provider_cta_view"]) assert.match(sharedShell, new RegExp(`"${eventName}"`));
assert.match(sharedShell, /mirrorToGa4/);
assert.match(sharedShell, /isAffiliate:/);

assert.match(route, /renderComparisonHubEventCards\(\s*events,\s*env\s*\)/);
assert.match(route, /ctaLocation: "comparison_hub"/);
assert.match(route, /attachApprovedMarketplacePrices\(priceCandidates, env\)/);

assert.match(guideBuilder, /ALLOWED_COMPARISON_PROVIDERS/);
assert.match(guideBuilder, /is not allowlisted/);

assert.match(webVitals, /parts\[1\] === "tags"/);
assert.match(webVitals, /return "blog-tag"/);
assert.match(vitalsReport, /group\.values\[metric\]\.length < LOW_SAMPLE/);
assert.match(vitalsReport, /provisional:/);

console.log("remediation review self-test passed (analytics, privacy, route-module parity, CTA ordering, watchlist, and asset invariants).");
