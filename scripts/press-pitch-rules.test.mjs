import assert from "node:assert/strict";
import { OPT_OUT_LINE, buildEmail, checkPitch, parseList } from "./lib/press-pitch-rules.mjs";

const now = Date.parse("2026-12-08T16:00:00Z");
const item = (extra = {}) => ({ id: "a", kit: "u2", name: "A Writer", outlet: "Example Times", email: "a@example.com", articleUrl: "https://example.com/story",
  subject: "s", text: `Hi A. Median lowest listed price, as of 8 Dec 14:30 UTC, fell.\n\nCite as: Tour Ticket Compare, test, as of 8 Dec 2026.\n\n${OPT_OUT_LINE}`, ...extra });
const dnc = parseList("Line of Best Fit; Rolling Stone; Consequence (consequence.net); Billboard");
const run = (it, o = {}) => checkPitch(it, { dnc, now, ...o });

assert.ok(run(item()).ok);
assert.ok(!run(item({ email: "bad" })).ok);
assert.ok(!run(item({ articleUrl: "" })).ok);
assert.ok(!run(item({ text: "Hi as of today" })).ok, "opt-out required");
assert.ok(!run(item({ text: `Hi.\n\nCite as: x.\n${OPT_OUT_LINE}` })).ok, "dated figures required");
assert.ok(!run(item({ text: `Hi, as of today.\n${OPT_OUT_LINE}` })).ok, "cite line required");
assert.ok(!run(item({ text: `${"word ".repeat(125)}as of x\nCite as: y\n${OPT_OUT_LINE}` })).ok, "120 word limit");
assert.ok(!run(item({ text: `Cheapest as of now. ${OPT_OUT_LINE}` })).ok, "banned wording");
assert.ok(!run(item({ outlet: "Rolling Stone" })).ok, "do-not-contact by outlet");
assert.ok(!run(item({ email: "x@consequence.net" })).ok, "do-not-contact by domain");
assert.ok(!run(item(), { suppressed: ["a@example.com"] }).ok, "opt-out list");
const sent = (e, d) => ({ status: "sent", email: e, kit: "u2", at: d });
assert.ok(!run(item(), { log: [sent("a@example.com", "2026-11-01T00:00:00Z")] }).ok, "no chasers, ever");
assert.ok(!run(item({ email: "b@example.com" }), { log: [sent("a@example.com", "2026-12-01T00:00:00Z")] }).ok, "one per outlet per kit");
const many = Array.from({ length: 10 }, (_, i) => sent(`w${i}@o${i}.com`, "2026-12-05T00:00:00Z"));
assert.ok(!run(item(), { log: many }).ok, "weekly cap");
assert.ok(run(item(), { log: many.map((m) => ({ ...m, at: "2026-11-20T00:00:00Z" })) }).ok, "cap is per rolling week");
const mail = buildEmail(item(), { from: "hello@tourticketcompare.com", replyTo: "owner@example.com", postalAddress: "1 Test Street, Testville AB1 2CD" });
assert.match(mail.text, /1 Test Street, Testville AB1 2CD\n$/);
assert.throws(() => buildEmail(item(), { from: "hello@tourticketcompare.com", replyTo: "o@example.com" }), /postal address/);
assert.equal(mail.from, "TTC data desk <hello@tourticketcompare.com>");
assert.ok(mail.headers["List-Unsubscribe"].includes("STOP"));
assert.ok(mail.text.includes("TTC data desk") && !/ollie/i.test(mail.text));
console.log("press-pitch-rules tests passed");

const named = buildEmail(item(), { from: "Tour Ticket Compare <alerts@tourticketcompare.com>", replyTo: "o@example.com", postalAddress: "1 Test Street" });
assert.equal(named.from, "TTC data desk <alerts@tourticketcompare.com>");
assert.equal(named.headers["List-Unsubscribe"], "<mailto:alerts@tourticketcompare.com?subject=STOP>");
