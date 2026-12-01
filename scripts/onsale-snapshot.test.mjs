import assert from "node:assert/strict";
import { buildSnapshot, renderSnapshot, snapshotSql } from "./lib/onsale-snapshot.mjs";

const ev = [{ id: "e1", city: "Dublin", venue: "Croke Park", datetime_iso: "2027-06-01T18:00:00Z" }];
const row = (provider, price, at) => ({ event_id: "e1", provider, source: "feed", currency: "USD", low_price: price, observed_at: at });
const rows = [
  row("vivid-seats", 100, "2026-12-04T16:00:00Z"), row("vivid-seats", 130, "2026-12-05T10:00:00Z"), row("vivid-seats", 90, "2026-12-07T10:00:00Z"),
  row("seatgeek", 200, "2026-12-04T16:00:00Z"), row("seatgeek", 201, "2026-12-05T09:00:00Z"),
  row("ticketnetwork", 80, "2026-12-04T16:00:00Z"),           // one reading: excluded
  { ...row("seatgeek", 0, "2026-12-04T17:00:00Z") },           // invalid price ignored
];
const snap = buildSnapshot(rows, ev);
assert.equal(snap.series.length, 2);
const vivid = snap.series.find((s) => s.provider === "vivid-seats");
assert.equal(vivid.last.price, 130); // reading at +2 days is outside the window
assert.equal(vivid.direction, "up");
assert.equal(snap.series.find((s) => s.provider === "seatgeek").direction, "flat");
const md = renderSnapshot({ artistName: "U2", onsaleLabel: "x", generatedAt: "2026-12-05T00:00:00Z", snapshot: snap });
assert.match(md, /DRAFT for Ollie/);
assert.match(md, /not an on-sale-minute measurement/);
assert.doesNotMatch(md, /cheapest|you will save/i);
assert.match(renderSnapshot({ artistName: "U2", onsaleLabel: "x", generatedAt: "z", snapshot: buildSnapshot([], ev) }), /Do not pitch/);
assert.throws(() => snapshotSql("u2'; drop", "2026-12-04T00:00:00Z"));
console.log("onsale-snapshot tests passed");
