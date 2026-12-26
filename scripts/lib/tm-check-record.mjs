// The record of which events' date and venue Ticketmaster confirmed, and when
// (public/data/event-tm-checks.json). Written by the nightly sync
// (scripts/apply-tm-updates.mjs) and read by event pages. It is separate from
// events.json `last_verified_at`, which only moves when a row changes.
//
// Grouped by day with one id per line, so a night on which most events are
// confirmed again changes little more than the day key in the diff.
import fs from 'node:fs/promises';

export async function readCheckRecord(file) {
  const checked = new Map();
  let parsed;
  try {
    parsed = JSON.parse(await fs.readFile(file, 'utf8'));
  } catch (error) {
    if (error?.code === 'ENOENT') return checked;
    throw error;
  }
  for (const [day, ids] of Object.entries(parsed?.dates || {})) {
    for (const id of ids) checked.set(id, day);
  }
  return checked;
}

// `confirmed` is a Map of event id -> the day of the response that confirmed
// it. An event not confirmed this run keeps its older day; ids no longer in
// events.json are dropped. Returns the new file text.
export function mergeCheckRecord(previous, confirmed, knownIds) {
  const merged = new Map(previous);
  for (const [id, day] of confirmed) {
    if (!(merged.get(id) >= day)) merged.set(id, day);
  }
  const byDay = new Map();
  for (const [id, day] of merged) {
    if (!knownIds.has(id)) continue;
    if (!byDay.has(day)) byDay.set(day, []);
    byDay.get(day).push(id);
  }
  const dates = {};
  for (const day of [...byDay.keys()].sort()) dates[day] = byDay.get(day).sort();
  return `${JSON.stringify({ dates }, null, 2)}\n`;
}
