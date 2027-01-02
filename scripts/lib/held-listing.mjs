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
// `addOnly`: the caller never withdraws a stored link, so a row it would clear still holds its listing.
export function refuseHeldListing(outcome, eventId, holders, { storedFailed = false, addOnly = false } = {}) {
  let result = outcome;
  const writes = outcome.action === "add" || outcome.action === "correct";
  const id = writes ? String(outcome.sku ?? outcome.seatgeekId ?? "") || urlId(outcome.url) : "";
  const holder = holders.get(id);
  if (writes && holder && holder !== eventId) {
    result = {
      ...outcome,
      action: outcome.action === "correct" && storedFailed ? "clear" : "conflict",
      url: "",
      ...("sku" in outcome ? { sku: null } : { seatgeekId: null }),
      notes: [...outcome.notes, `listing ${id} already linked to ${holder}: likely one show listed twice`]
    };
  }
  // A row that is corrected or cleared lets go of its old listing, so the right show can take it in the same run.
  const withdrawn = (result.action === "clear" || result.action === "unverify") && !addOnly;
  if (withdrawn || result.action === "add" || result.action === "correct") {
    for (const [held, by] of holders) if (by === eventId) holders.delete(held);
  }
  if (result.action === "add" || result.action === "correct") holders.set(id, eventId);
  return result;
}
