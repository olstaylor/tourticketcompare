#!/usr/bin/env node
import assert from "node:assert/strict";
import { GUIDE_BUY_PATHS, placeGuideBuyPath, renderGuideBuyPath } from "../functions/[[path]].js";
import { normalizeCtaLocation } from "../functions/_funnel.js";
import { readingLayout } from "../functions/_reading-layout.js";

const soon = new Date(Date.now() + 10 * 86400000).toISOString();
const fresh = new Date().toISOString();
const later = new Date(Date.now() + 3600000).toISOString();
const lane = (provider, source, price, currency = "USD") => ({ provider, status: "ok", providerStatus: "ok", source, price, currency, fetchedAt: fresh, expiresAt: later });
const mkShow = (id, prices) => ({
  id, artist_slug: "test-artist", artist_name: "Test Artist", city: "New York", country: "US", venue: "Test Arena",
  datetime_iso: soon, dateTimeISO: soon, timezone: "America/New_York", publishable: true,
  seatgeek_url: "https://seatgeek.com/test-artist-tickets/new-york-new-york-test-arena-2030-11-19-7-pm/concert/1234567",
  vividseats_url: "https://www.vividseats.com/test-artist-tickets-test-arena-11-19-2030--concerts/production/9876543",
  provider_links: { seatgeek: { verified: true }, "vivid-seats": { verified: true } }, prices
});
const artist = { slug: "test-artist", name: "Test Artist" };
const availability = { seatGeekAvailable: true, vividSeatsAvailable: true, marketplaceAvailability: {} };
const route = { path: "/guides/seatgeek-vs-ticketmaster" };

assert.equal(GUIDE_BUY_PATHS.size, 3);
assert(normalizeCtaLocation("guide_answer") === "guide_answer", "guide_answer must be in the CTA allowlist");
assert.equal(renderGuideBuyPath({ path: "/guides/seatgeek-vs-stubhub" }, [], availability), "", "other guides untouched");

const two = mkShow("a", [lane("SeatGeek", "seatgeek_partner_api", 120), lane("Vivid Seats", "vividseats_impact_marketplace_api", 135)]);
const one = mkShow("b", [lane("SeatGeek", "seatgeek_partner_api", 120)]);
const mixed = mkShow("c", [lane("SeatGeek", "seatgeek_partner_api", 120, "USD"), lane("Vivid Seats", "vividseats_impact_marketplace_api", 100, "GBP")]);
const html = renderGuideBuyPath(route, [{ artist, show: one }, { artist, show: mixed }, { artist, show: two }], availability);
assert.match(html, /guide-buy-path/);
assert.match(html, /ctaLocation=guide_answer/);
assert.match(html, /href="\/compare-concert-ticket-prices"/);
assert.equal((html.match(/guideBuy\d/g) || []).length >= 1, true);
assert.doesNotMatch(html, /showId=b\b|showId=c\b|id=b&|id=c&/, "single-seller and mixed-currency dates are skipped");
assert.equal(renderGuideBuyPath(route, [{ artist, show: one }], availability), "", "nothing rendered without two priced sellers");

// Promotional artist panels sit under the section's one h2, so their names stay
// out of the guide's "On this page" list (built from h2 headings only).
assert.equal((html.match(/<h2\b/g) || []).length, 1, "only the section heading is an h2");
assert.match(html, /<h3 id="guideBuy0">Test Artist: next date<\/h3>/);
const page = `<main id="mainContent"><section class="content-page guide-page" aria-labelledby="guideTitle"><h1 id="guideTitle">Guide</h1><p class="lead">Lead.</p><section class="nested-panel editorial-section"><h2>Fees compared</h2><p>Editorial.</p></section><section class="nested-panel editorial-section"><h2>Buyer protection</h2><p>Editorial.</p></section>${html}</section></main>`;
const nav = readingLayout(page, { type: "guide", path: route.path }).match(/<nav aria-label="On this page">([\s\S]*?)<\/nav>/)[1];
assert(nav.includes("Fees compared") && !nav.includes("Test Artist"), "artist headings are not in the contents list");

// Placement: after the guide body and provider examples, before related links,
// sources and actions; never before the editorial content.
const guideMain = `<main id="mainContent"><section class="content-page guide-page"><h1 id="guideTitle">Guide</h1><p class="lead">Lead.</p><section class="nested-panel editorial-section"><h2>Answer</h2></section><section class="nested-panel guide-provider-pair">Examples</section><section class="nested-panel"><h2>More on SeatGeek</h2></section><section class="nested-panel guide-sources"><h2>Sources</h2></section><div class="action-row">Next</div></section></main>`;
const placed = placeGuideBuyPath(guideMain, "<section>PANEL</section>");
assert(placed.indexOf("PANEL") > placed.indexOf("Examples") && placed.indexOf("PANEL") < placed.indexOf("More on SeatGeek"), "panel follows the guide and precedes related links");
const bare = `<main id="mainContent"><section class="content-page guide-page"><h1>G</h1><section class="nested-panel"><h2>A</h2></section><div class="action-row">Next</div></section></main>`;
assert(placeGuideBuyPath(bare, "PANEL").indexOf("PANEL") < placeGuideBuyPath(bare, "PANEL").indexOf("action-row"), "falls back to before the actions");
const noMarkers = `<main id="mainContent"><section class="content-page"><h2>A</h2></section></main>`;
assert.equal(placeGuideBuyPath(noMarkers, "PANEL"), `<main id="mainContent"><section class="content-page"><h2>A</h2>PANEL</section></main>`);
assert.equal(placeGuideBuyPath(guideMain, ""), guideMain, "no panel, no change");
console.log("guide-buy-path tests passed");
