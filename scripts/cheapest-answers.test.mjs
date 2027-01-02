// Tests for the "five cheapest nights first" pick used on long runs.
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const { cheapestNightsFirst } = await import(pathToFileURL(path.join(root, "functions/_cheapest-answers.js")));

let passed = 0;
function assert(condition, message) {
  if (!condition) throw new Error(`cheapest-answers: ${message}`);
  passed += 1;
}

const lane = (provider, price) => ({ provider, price, name: provider });
const row = (i, price, { provider = "vivid-seats", currency = "USD", compared = 3, checked = true } = {}) => ({
  showId: `n${i}`,
  datetimeISO: `2027-02-${String(i).padStart(2, "0")}T04:00:00Z`,
  checked,
  currency,
  comparedCount: compared,
  lowest: price == null ? null : lane(provider, price),
  claim: price == null ? null : lane(provider, price)
});
const run = (prices, extra = {}) => prices.map((price, index) => row(index + 1, price, extra));

const eight = run([500, 450, 600, 420, 480, 700, 430, 510]);
const picked = cheapestNightsFirst(eight);
assert(picked && picked.rows.map((r) => r.lowest.price).join() === "420,430,450,480,500", "picks the five cheapest nights, lowest first");
assert(picked.pricedDates === 8 && picked.currency === "USD", "reports the priced dates and the currency");
assert(cheapestNightsFirst(run([500, 450, 600, 420, 480, 700])) === null, "six dates is not a long run");
assert(cheapestNightsFirst(run([500, 450, 600, 420, null, null, null])) === null, "fewer than five priced dates gives nothing");
assert(cheapestNightsFirst(run([500, 450, 600, 420, 480, 700, 430], { compared: 1 })) === null, "one seller per date is not a comparison");
assert(cheapestNightsFirst([...run([500, 450, 600, 420, 480, 700]), row(7, 400, { currency: "CAD" })]) === null, "two currencies are never ranked together");
assert(cheapestNightsFirst(run([500, 450, 600, 420, 480, 700, 430], {}).map((r, i) => (i === 3 ? { ...r, checked: false } : r)))?.rows.every((r) => r.checked), "an unchecked date is never ranked");
// StubHub's price is before fees, so it is compared at the fee-adjusted figure.
const stub = run([500, 450, 600, 480, 700, 430, 510]);
stub[3] = row(4, 420, { provider: "stubhub-international" });
const stubPick = cheapestNightsFirst(stub);
assert(stubPick.rows.map((r) => r.lowest.price).join() === "430,450,500,510,420", "StubHub before-fees price is ranked at its fee-adjusted figure (420 before fees ranks like 533)");
// Input is never mutated.
const copy = run([500, 450, 600, 420, 480, 700, 430, 510]);
const before = copy.map((r) => r.showId).join();
cheapestNightsFirst(copy);
assert(copy.map((r) => r.showId).join() === before, "the rows are not reordered in place");

console.log(`cheapest-answers: ${passed} assertions passed.`);
