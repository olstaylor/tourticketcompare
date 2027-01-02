// Brief reuse of a database read, for a rush of visitors to one page.
//
// D1 answers one query at a time, and when it refuses, a page renders without
// prices. A read that just succeeded is reused for a minute, so a busy page
// stops asking on every view; if a later read fails, the last good one is used
// for up to half an hour. Only whole database rows are kept, so each price still
// carries its own checked and expiry times, and the display gates that read
// them run on every request as before.
//
// Held in the worker's memory: no service, no running cost. A worker that has
// just started has nothing to fall back on.

export const REUSE_FRESH_MS = 60 * 1000;
export const REUSE_STALE_MS = 30 * 60 * 1000;
const MAX_ENTRIES = 200;
// A page's price history can be thousands of rows, well under the worker's
// memory limit at this total.
const MAX_ROWS = 20_000;

function rowCount(value) {
  if (!(value instanceof Map)) return 1;
  let rows = 0;
  for (const entry of value.values()) rows += Array.isArray(entry) ? entry.length : 1;
  return rows;
}

const stores = new WeakMap();

export async function reuseRead(db, key, read, { freshMs = REUSE_FRESH_MS, staleMs = REUSE_STALE_MS, now = Date.now } = {}) {
  let store = stores.get(db);
  if (!store) stores.set(db, (store = new Map()));
  const held = store.get(key);
  if (held && now() - held.at < freshMs) return held.value;
  try {
    const value = await read();
    store.delete(key);
    store.set(key, { at: now(), value, rows: rowCount(value) });
    let held = 0;
    for (const entry of store.values()) held += entry.rows;
    // Oldest first; the read just made is always kept.
    for (const [oldest, entry] of store) {
      if (store.size === 1 || (store.size <= MAX_ENTRIES && held <= MAX_ROWS)) break;
      store.delete(oldest);
      held -= entry.rows;
    }
    return value;
  } catch (error) {
    if (held && now() - held.at < staleMs) return held.value;
    throw error;
  }
}
