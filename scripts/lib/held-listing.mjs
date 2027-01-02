// One seller listing belongs to one show. When a sync is about to attach a listing that another row
// already holds, the two rows are usually one show listed twice (Teddy Swims at The O2, filed under London
// and under Greenwich, 2027-01-02). Report it instead: the integrity test rejects a shared listing, and
// that held back the other 114 links of the same run.
//
// Compared by the seller's listing id, as the integrity test does: one listing can have several URLs.
const urlId = (url) => String(url || "").split(/[?#]/)[0].match(/\/(\d+)\/?$/)?.[1] || "";

export function listingHolders(events, lane, urlField) {
  const holders = new Map();
  for (const event of events) {
    const id = String(event?.provider_links?.[lane]?.event_id || urlId(event?.[urlField]));
    if (id) holders.set(id, event.id);
  }
  return holders;
}

// `storedFailed`: this row's own stored link was checked and is not this show. It must not stay published
// just because its replacement is taken, so the row is cleared rather than left alone.
export function refuseHeldListing(outcome, eventId, holders, { storedFailed = false } = {}) {
  if (outcome.action !== "add" && outcome.action !== "correct") return outcome;
  const id = String(outcome.sku ?? outcome.seatgeekId ?? "") || urlId(outcome.url);
  const holder = holders.get(id);
  if (holder && holder !== eventId) {
    return {
      ...outcome,
      action: outcome.action === "correct" && storedFailed ? "clear" : "conflict",
      url: "",
      ...("sku" in outcome ? { sku: null } : { seatgeekId: null }),
      notes: [...outcome.notes, `listing ${id} already linked to ${holder}: likely one show listed twice`]
    };
  }
  // A corrected row lets go of the listing it held, so the right show can take it in the same run.
  for (const [held, by] of holders) if (by === eventId) holders.delete(held);
  holders.set(id, eventId);
  return outcome;
}
