// Tests for the "Playing in the next 3 days" block (functions/_last-minute.js).
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let passed = 0;
function assert(condition, message) {
  if (!condition) throw new Error(`last-minute: ${message}`);
  passed += 1;
}
const { deriveLastMinute, renderLastMinuteHtml, LAST_MINUTE_MAX_ITEMS } = await import(pathToFileURL(path.join(root, "functions/_last-minute.js")));
const NOW = Date.parse("2026-12-01T12:00:00Z");
const HOUR = 3600000;
const at = (h) => new Date(NOW + h * HOUR).toISOString();
const show = (id, h, extra = {}) => ({ id, artist_slug: "a", artist_name: "Artist A", venue: "Ryman", city: "Nashville", datetime_iso: at(h), timezone: "America/Chicago", ...extra });

const shows = [
  show("later", 100), show("past", -3), show("soon", 6), show("tomorrow", 30),
  show("held", 8, { held: true }), show("cx", 9, { ticketmaster_status_code: "cancelled" }), show("lc", 9, { lifecycle: "postponed" }), show("edge", 72)
];
const items = deriveLastMinute(shows, NOW);
assert(items.map((i) => i.id).join() === "soon,tomorrow,edge", "only upcoming, not held, within 72h, soonest first");
assert(items[0].day === "Today" && items[1].day === "Tomorrow", "Today and Tomorrow read in the venue's own clock");

assert(/^\d{1,2}:\d{2} [ap]m$/.test(items[0].time), "time is a venue-local clock time");
assert(deriveLastMinute([], NOW).length === 0 && renderLastMinuteHtml([]) === "", "nothing in window renders nothing");
assert(deriveLastMinute([show("x", 10, { id: "" })], NOW).length === 0, "needs an id to link to");

const html = renderLastMinuteHtml(items, { id: "t", showCity: true });
assert(html.includes('href="#show-soon"') && html.includes('href="/concert-tickets-this-week"'), "links the card and the this-week page");
assert(!/\$|USD|GBP|EUR|cheapest|lowest|from \d|\/api\/out|ticketmaster\.com/i.test(html), "no price, claim or ticket link");
const many = deriveLastMinute(Array.from({ length: 7 }, (_, i) => show(`m${i}`, i + 1)), NOW);
const manyHtml = renderLastMinuteHtml(many);
assert((manyHtml.match(/<li>/g) || []).length === LAST_MINUTE_MAX_ITEMS && /3 more shows start/.test(manyHtml), "capped, says how many more");
assert(renderLastMinuteHtml(items, { cardHrefFor: (a) => `/artists/a#${a}` }).includes('href="/artists/a#show-soon"'), "card href can point at another page");
const evil = renderLastMinuteHtml(deriveLastMinute([show("e1", 5, { artist_name: '<img src=x onerror=1>' })], NOW));
assert(!evil.includes("<img"), "escapes text");
console.log(`last-minute tests passed (${passed} assertions)`);
