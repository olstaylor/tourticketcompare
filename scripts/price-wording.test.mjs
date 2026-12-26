// The price vocabulary lives in functions/_price-wording.js. public/app.js is a
// classic script and mirrors it; this fails when the two drift, and when a
// rendered page's visible copy slips back to the retired price words.
import { readFile } from "node:fs/promises";
import * as wording from "../functions/_price-wording.js";

let passed = 0;
function assert(condition, message) {
  if (!condition) throw new Error(`price-wording: ${message}`);
  passed += 1;
}

const appJs = await readFile(new URL("../public/app.js", import.meta.url), "utf8");
for (const name of ["PRICE_SUMMARY", "PRICE_DISCLOSURE", "NO_PRICE_NOTE", "PRICE_HISTORY_LABEL", "MONEY_DISCLOSURE", "LOWEST_FEE_NOTE", "VIVID_NON_US_NOTE"]) {
  assert(appJs.includes(JSON.stringify(wording[name])), `public/app.js mirrors ${name} (${JSON.stringify(wording[name])})`);
}
assert(appJs.includes(JSON.stringify(wording.LOWEST_FEE_NOTE_STUBHUB_INTERNATIONAL).replace(/\\u0027/g, "'")) || appJs.includes(wording.LOWEST_FEE_NOTE_STUBHUB_INTERNATIONAL), "public/app.js mirrors LOWEST_FEE_NOTE_STUBHUB_INTERNATIONAL");
assert(wording.lowestFeeNote("stubhub-international") === wording.LOWEST_FEE_NOTE_STUBHUB_INTERNATIONAL && wording.lowestFeeNote("vivid-seats") === wording.LOWEST_FEE_NOTE && wording.lowestFeeNote() === wording.LOWEST_FEE_NOTE, "only StubHub International gets a note");
// StubHub before-fees test (owner-approved 2026-12-21): the list price is compared with its
// fee uplift allowed for, and a seller with unknown fees is never named against it.
for (const name of ["STUBHUB_FEE_NOTE", "STUBHUB_BEFORE_FEES"]) assert(appJs.includes(JSON.stringify(wording[name])), `public/app.js mirrors ${name}`);
assert(appJs.includes(`const STUBHUB_FEE_FACTOR = ${wording.STUBHUB_FEE_FACTOR};`) && appJs.includes("const STUBHUB_FEE_TEST = true;") && wording.STUBHUB_FEE_TEST === true, "public/app.js mirrors the StubHub fee factor and switch");
{
  const L = (provider, price) => ({ provider, price });
  const sh = "stubhub-international";
  assert(wording.pickLowestListed([L("vivid-seats", 100), L("ticketnetwork", 90)]).provider === "ticketnetwork", "no StubHub: plain minimum, unchanged");
  assert(wording.pickLowestListed([L(sh, 100), L("vivid-seats", 120)]).provider === "vivid-seats", "StubHub before fees x1.27 is above Vivid at 120");
  assert(wording.pickLowestListed([L(sh, 100), L("vivid-seats", 130)]).provider === sh, "StubHub stays lowest when 127 is below Vivid at 130");
  assert(wording.pickLowestListed([L(sh, 100), L("ticketnetwork", 110)]).provider === "ticketnetwork", "TicketNetwork is treated as fees included (owner check 2026-12-21): named when below StubHub x1.27");
  assert(wording.pickLowestListed([L(sh, 100), L("ticket-liquidator", 110)]) === null, "Ticket Liquidator fee basis unknown: nobody named");
  assert(wording.pickLowestListed([L(sh, 100), L("ticketnetwork", 130)]).provider === sh, "StubHub still lowest at 127 against TicketNetwork 130");
  assert(wording.pickLowestListed([L(sh, 100)]).provider === sh && wording.pickLowestListed([]) === null, "single lane and empty set");
  assert(wording.comparablePrice(sh, 100) === 127 && wording.comparablePrice("vivid-seats", 100) === 100, "only StubHub is scaled, and only for comparison");
  assert(wording.lowestFeeNote(sh) === "price before fees", "StubHub note says before fees");
  assert(wording.beforeFeesSuffix(sh) === " (before fees)" && wording.beforeFeesSuffix("vivid-seats") === "" && wording.beforeFeesSuffix("ticketnetwork") === "", "suffix only for StubHub");
}
assert(appJs.includes(JSON.stringify(wording.LAST_SEEN_TAIL)), "public/app.js mirrors LAST_SEEN_TAIL");
assert(appJs.includes(`const LAST_SEEN_MAX_DAYS = ${wording.LAST_SEEN_MAX_DAYS};`), "public/app.js mirrors LAST_SEEN_MAX_DAYS");
{
  const shows = await import("../functions/api/shows.js");
  assert(shows.LAST_SEEN_MAX_DAYS === wording.LAST_SEEN_MAX_DAYS, "functions/api/shows.js and _price-wording.js agree on LAST_SEEN_MAX_DAYS");
}
assert(wording.lastSeenDate("2026-10-24T18:00:00Z") === "24 Oct", "lastSeenDate");
assert(wording.lastSeenNote([{ amount: "USD 62", name: "Vivid Seats", date: "24 Oct" }]) === `Last seen USD 62 at Vivid Seats on 24 Oct. ${wording.LAST_SEEN_TAIL}`, "lastSeenNote");
assert(!wording.UNSUPPORTED_CHEAPEST_CLAIM.test(wording.LAST_SEEN_TAIL), "the last-seen tail makes no price claim");
const now = Date.parse("2026-10-06T12:00:00Z");
assert(wording.relativeCheckAge("2026-10-06T11:30:00Z", now) === "under an hour ago", "age under an hour");
assert(wording.relativeCheckAge("2026-10-06T07:00:00Z", now) === "5 hours ago", "age in hours");
assert(wording.relativeCheckAge("2026-10-03T12:00:00Z", now) === "3 days ago", "age in days");
assert(wording.relativeCheckAge("", now) === "recently", "unparseable age");

// Retired wording in the page templates' visible strings: "current"/"recent"
// prices (a ticket site can move a price seconds after the check) and the
// old per-card caveat.
const pathSource = await readFile(new URL("../functions/[[path]].js", import.meta.url), "utf8");
const visible = pathSource
  .split("\n")
  .filter((line) => !/^\s*(\/\/|\*)/.test(line))
  .join("\n");
for (const phrase of ["Listed prices, not final totals", "Listed prices, not your final total", "Show price snapshot history", "isn't matched yet", "Lowest current listed price", "currently on record", "recent listed prices", "current listed prices", "current listed-price", "eligible provider listed-price"]) {
  assert(!visible.includes(phrase), `functions/[[path]].js no longer prints "${phrase}"`);
}
assert(!appJs.includes("Show price snapshot history") && !appJs.includes("Listed prices, not final totals"), "public/app.js no longer prints retired price wording");

// Owner decision 2026-10-30: search wording such as "cheapest", "lowest price",
// "best price" and "best deal" is allowed; blanket promises and guarantees are not.
for (const fine of [
  "Cheapest Metallica tickets",
  "How to find the cheapest Olivia Rodrigo tickets",
  "Lowest price found on the sites checked",
  "How to get the best price on Zach Bryan tickets",
  "Is this the best deal for that date? Compare the final total."
]) {
  assert(!wording.UNSUPPORTED_CHEAPEST_CLAIM.test(fine), `"${fine}" is allowed`);
}
for (const blanket of [
  "Guaranteed cheapest tickets",
  "Cheapest tickets anywhere",
  "Lowest prices online",
  "Best price guarantee",
  "Guaranteed lowest price",
  "We find the best deals",
  "Tour Ticket Compare finds you the lowest price",
  "We price match"
]) {
  assert(wording.UNSUPPORTED_CHEAPEST_CLAIM.test(blanket), `"${blanket}" is refused`);
}

console.log(`price-wording: ${passed} assertions passed`);

// Vivid Seats prices are USD with no fee/quantity field; outside the US and
// Canada the card says so (owner-approved 2026-12-01). Unknown country: no note.
{
  const nonUs = ["Great Britain", "United Kingdom", "Germany", "Ireland", "Mexico"];
  const us = ["United States Of America", "United States", "US", "Canada", ""];
  assert(nonUs.every((c) => wording.vividNonUsBasis(c)) && us.every((c) => !wording.vividNonUsBasis(c)) && !wording.vividNonUsBasis(undefined), "vividNonUsBasis flags only known non-US/CA countries");
  assert(/USD/.test(wording.VIVID_NON_US_NOTE) && /not confirmed/.test(wording.VIVID_NON_US_NOTE) && /do not compare/.test(wording.VIVID_NON_US_NOTE), "note says USD, unconfirmed, do not compare");
  assert(appJs.includes("function vividNonUsBasis") && appJs.includes('"united states of america"'), "public/app.js mirrors vividNonUsBasis");
}
