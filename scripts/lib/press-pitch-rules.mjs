// Guardrails for automatic press pitches from the "TTC data desk" (owner approval 2026-12-08).
// Pure functions: callers pass the queue item, lists, log and a clock. Nothing here sends anything.

export const WEEKLY_CAP = 10;
export const MAX_WORDS = 120; // pitch text, not counting the cite line or the opt-out line
export const OPT_OUT_LINE = "Not relevant? Reply STOP and we will not email you again.";
const WEEK_MS = 7 * 86400000;
const norm = (v) => String(v ?? "").trim().toLowerCase();
const domainOf = (email) => norm(email).split("@")[1] || "";

export function parseList(text) {
  return String(text ?? "").split(/[\n;,]/).map((s) => norm(s.replace(/\(.*?\)/g, "")).replace(/^[-*]\s*/, "")).filter((s) => s.length > 2 && !s.startsWith("#"));
}

/** Returns { ok, reasons[] } for one queued pitch. */
export function checkPitch(item, { dnc = [], suppressed = [], log = [], now = Date.now(), cap = WEEKLY_CAP } = {}) {
  const reasons = [];
  const email = norm(item?.email);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) reasons.push("no valid recipient address");
  if (!item?.articleUrl || !/^https:\/\//.test(item.articleUrl)) reasons.push("no covering article named");
  if (!item?.name || !item?.outlet) reasons.push("missing writer or outlet");
  const body = String(item?.text ?? "");
  if (!body.includes(OPT_OUT_LINE)) reasons.push("missing opt-out line");
  if (!/\bas of\b/i.test(body)) reasons.push("figures not dated (\"as of\")");
  if (/\b(cheapest|guarantee|you will save|will drop|will fall)\b/i.test(body)) reasons.push("banned claim wording");
  if (!/^Cite as: .+/m.test(body)) reasons.push("missing cite line");
  const pitchWords = body.split("\n").filter((l) => !l.startsWith("Cite as:") && !l.includes(OPT_OUT_LINE)).join(" ").split(/\s+/).filter(Boolean).length;
  if (pitchWords > MAX_WORDS) reasons.push(`over ${MAX_WORDS} words (${pitchWords})`);
  const hay = [item?.outlet, item?.name, domainOf(email)].map(norm).join(" | ");
  for (const entry of dnc) if (entry && (hay.includes(entry) || entry.split(/\s+/).join("").length > 3 && hay.replace(/[\s.]/g, "").includes(entry.replace(/[\s.]/g, "")))) { reasons.push(`on do-not-contact list (${entry})`); break; }
  if (suppressed.map(norm).includes(email) || suppressed.map(norm).includes(domainOf(email))) reasons.push("opted out");
  const sent = log.filter((l) => l.status === "sent");
  if (sent.some((l) => norm(l.email) === email)) reasons.push("already emailed once (no chasers)");
  if (sent.some((l) => norm(l.kit) === norm(item?.kit) && domainOf(l.email) === domainOf(email))) reasons.push("outlet already pitched for this kit");
  if (sent.filter((l) => now - Date.parse(l.at) < WEEK_MS).length >= cap) reasons.push(`weekly cap of ${cap} reached`);
  return { ok: reasons.length === 0, reasons };
}

export function buildEmail(item, { from, replyTo, postalAddress }) {
  const address = String(postalAddress || "").trim();
  if (!address) throw new Error("buildEmail needs a postal address for the footer");
  const addr = String(from).match(/<([^>]+)>/)?.[1] || String(from).trim();
  return {
    from: `TTC data desk <${addr}>`,
    to: [item.email],
    reply_to: replyTo,
    subject: item.subject,
    headers: { "List-Unsubscribe": `<mailto:${addr}?subject=STOP>` },
    text: `${item.text.trim()}\n\n--\nTTC data desk\nTour Ticket Compare: independent concert ticket research\nhttps://tourticketcompare.com\n${address}\n`,
  };
}
