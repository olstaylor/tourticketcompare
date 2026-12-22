// News-day kit: "what listed prices did in the first 24 hours" snapshot.
//
// Pure. Callers pass rows from provider_pricing_history (event_id, provider,
// low_price, currency, source, observed_at) and events.json records. Nothing
// here posts, sends or writes anything.
//
// Data basis (PROVIDER_DATA_POLICY.md, price-honesty rules): each figure is one
// show on one site in one currency, compared only with itself. The window starts
// at OUR first recorded price for that show/site, not at the on-sale instant
// (first capture lags the on-sale because links are verified first), and the
// copy says so. No savings, forecasts or cross-site "cheapest" claims.

const HOUR_MS = 3600000;
export const SNAPSHOT_RULES = Object.freeze({
  windowHours: 24,
  minReadingsInWindow: 2,   // need a first and a later reading to describe movement
  flatBand: 0.02,           // within +/-2% counts as unchanged
});

const t = (v) => String(v ?? "").trim();

export function snapshotSql(artistSlug, sinceIso) {
  if (!/^[a-z0-9-]+$/.test(artistSlug)) throw new Error(`bad artist slug "${artistSlug}"`);
  if (!Number.isFinite(Date.parse(sinceIso))) throw new Error(`bad since "${sinceIso}"`);
  const since = new Date(Date.parse(sinceIso)).toISOString();
  return `SELECT event_id, artist_slug, provider, source, currency, low_price, observed_at FROM provider_pricing_history WHERE artist_slug='${artistSlug}' AND observed_at >= '${since}' ORDER BY event_id, provider, source, currency, observed_at`;
}

/** Group rows into one series per show x site x source x currency. */
export function buildSnapshot(rows, events, { rules = {} } = {}) {
  const r = { ...SNAPSHOT_RULES, ...rules };
  const byId = new Map((Array.isArray(events) ? events : []).map((e) => [t(e?.id), e]));
  const groups = new Map();
  for (const row of Array.isArray(rows) ? rows : []) {
    const price = Number(row?.low_price);
    if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(Date.parse(row?.observed_at))) continue;
    const key = [row.event_id, row.provider, row.source, row.currency].map(t).join("|");
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ price, at: Date.parse(row.observed_at), row });
  }
  const series = [];
  for (const pts of groups.values()) {
    pts.sort((a, b) => a.at - b.at);
    const first = pts[0];
    const inWindow = pts.filter((p) => p.at - first.at <= r.windowHours * HOUR_MS);
    if (inWindow.length < r.minReadingsInWindow) continue;
    const last = inWindow[inWindow.length - 1];
    const event = byId.get(t(first.row.event_id));
    if (!event) continue;
    const change = (last.price - first.price) / first.price;
    series.push({
      eventId: t(event.id), city: t(event.city), venue: t(event.venue), eventDate: t(event.datetime_iso).slice(0, 10),
      provider: t(first.row.provider), currency: t(first.row.currency) || "USD",
      first: { price: first.price, at: new Date(first.at).toISOString() },
      last: { price: last.price, at: new Date(last.at).toISOString() },
      readings: inWindow.length, change,
      direction: Math.abs(change) <= r.flatBand ? "flat" : change > 0 ? "up" : "down",
    });
  }
  series.sort((a, b) => a.eventDate.localeCompare(b.eventDate) || a.city.localeCompare(b.city) || a.provider.localeCompare(b.provider));
  const providers = [...new Set(series.map((s) => s.provider))];
  const summary = { series: series.length, shows: new Set(series.map((s) => s.eventId)).size, providers };
  for (const p of providers) {
    const mine = series.filter((s) => s.provider === p);
    summary[p] = { series: mine.length, up: mine.filter((s) => s.direction === "up").length, down: mine.filter((s) => s.direction === "down").length, flat: mine.filter((s) => s.direction === "flat").length };
  }
  return { series, summary };
}

const pct = (x) => `${x > 0 ? "+" : ""}${(x * 100).toFixed(1)}%`;

export function renderSnapshot({ artistName, onsaleLabel, generatedAt, snapshot }) {
  const { series, summary } = snapshot;
  const lines = [`# ${artistName}: what listed prices did in the first 24 hours`, "", `DRAFT for Ollie. Nothing is published or sent. Generated ${generatedAt}. ${onsaleLabel}`, ""];
  if (!series.length) {
    lines.push("No usable data: no show/site series with at least two readings in its first 24 hours. Do not pitch this story.");
    return lines.join("\n") + "\n";
  }
  lines.push("## Headline numbers (each site compared only with itself)", "");
  for (const p of summary.providers) {
    const s = summary[p];
    lines.push(`- ${p}: ${s.series} show listings tracked; lowest listed price rose on ${s.up}, fell on ${s.down}, within ±2% on ${s.flat}.`);
  }
  lines.push("", "## Per show", "", "| Date | City | Site | First listed low | Latest in window | Change | Readings |", "|---|---|---|---|---|---|---|");
  for (const s of series) {
    lines.push(`| ${s.eventDate} | ${s.city} | ${s.provider} | ${s.currency} ${s.first.price.toFixed(0)} (${s.first.at.slice(0, 16)}Z) | ${s.currency} ${s.last.price.toFixed(0)} (${s.last.at.slice(0, 16)}Z) | ${pct(s.change)} | ${s.readings} |`);
  }
  lines.push("", "## Data basis (copy into any pitch)", "",
    "- Source: lowest listed starting price per show per ticket site, captured by Tour Ticket Compare's scheduled price snapshots. Not inventory, not a checkout total, fees may differ.",
    "- The 24-hour window starts at our first recorded price for each show and site, which can be later than the on-sale itself. It is not an on-sale-minute measurement.",
    "- Each site is compared only with its own earlier reading. No cross-site comparison, no savings and no forecast is implied.",
    "- Timestamps are UTC. Prices are as shown in the listed currency; provider-converted values are not local prices.",
    "- Before sending: re-run this script, check the figures against the live artist page, and state the capture times.");
  return lines.join("\n") + "\n";
}
