// One seller listing belongs to one show. When a sync is about to attach a listing that another row
// already holds, the two rows are usually one show listed twice (Teddy Swims at The O2, filed under London
// and under Greenwich, 2027-01-02). Report it instead: the integrity test rejects a shared listing, and
// that held back the other 114 links of the same run.
export const listingHolders = (events, field) => new Map(events.filter((event) => event?.[field]).map((event) => [event[field], event.id]));

export function refuseHeldListing(outcome, eventId, holders) {
  if (outcome.action !== "add" && outcome.action !== "correct") return outcome;
  const holder = holders.get(outcome.url);
  if (holder && holder !== eventId) {
    return { ...outcome, action: "conflict", url: "", notes: [...outcome.notes, `listing already linked to ${holder}: likely one show listed twice`] };
  }
  holders.set(outcome.url, eventId);
  return outcome;
}
