// The questions an article may answer, and the evidence each one needs.
//
// Everything here runs before a model is called and costs nothing. A topic is
// refused unless a buyer would ask it, no existing page answers it, and the
// price record gives a clear answer. Code works out every comparison; the
// writer only explains what the figures mean (owner direction 2026-12-22).
//
// All figures come from one site, so no comparison mixes sites or fee rules.
// US dates only: that is where the record is deep enough. Pure: callers pass
// every input, including `now`.

import { derivePriceGuide, priceGuideRegistered, priceGuideRouteDecision } from "../../functions/_price-guides.js";
import { artistPageIndexable } from "../../functions/_artist-indexability.js";
import { eventLifecycleHeld } from "../../functions/_route-indexability.js";
import { eventLocalDateIso } from "../../functions/_event-local-date.js";

export const PRICE_SITE = { provider: "vivid-seats", label: "Vivid Seats" };
const US = new Set(["united states of america", "united states", "usa", "us"]);
const DAY = 86400000;
const SAME_BAND = 0.02; // within 2% either way is "about the same"
const HISTORY_DAYS = 125;

export const GATES = {
  minNights: 6,
  // Dearest night at least this many times the least expensive, or the choice hardly matters.
  minNightRatio: 1.4,
  minPlayed: 10,
  minPlayedCities: 5,
  minUpcoming: 5,
  // Share of shows moving the same way before the record says anything clear.
  clearShare: 0.65,
  // Visitors who clicked through to a seller in 14 days, for a topic nobody named.
  minClickers: 3
};

export function priceHistorySql(artistSlug) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(artistSlug)) throw new Error("invalid artist slug");
  return `SELECT event_id, observed_date, low_price_last AS price FROM provider_pricing_daily WHERE artist_slug='${artistSlug}' AND observed_date >= date('now','-${HISTORY_DAYS} day') AND provider='${PRICE_SITE.provider}' AND currency='USD' ORDER BY event_id, observed_date`;
}

/** Browser clicks to a seller by show, one bounded scan. */
export function buyerInterestSql(now) {
  return `SELECT event_id, COUNT(DISTINCT request_key || '|' || substr(created_at, 1, 10)) AS n FROM analytics_events WHERE event_name = 'provider_click' AND event_id IS NOT NULL AND request_key IS NOT NULL AND created_at >= '${new Date(now - 14 * DAY).toISOString()}' GROUP BY event_id`;
}

/** Artists with real recent seller clicks, most first. */
export function interestByArtist(rows, events) {
  const artistOf = new Map(events.map((e) => [e.id, e.artist_slug]));
  const totals = new Map();
  for (const { event_id: id, n } of rows || []) {
    const slug = artistOf.get(id);
    if (slug) totals.set(slug, (totals.get(slug) || 0) + Number(n));
  }
  return new Map([...totals].filter(([, n]) => n >= GATES.minClickers).sort((a, b) => b[1] - a[1]));
}

const isoDay = (ms) => new Date(ms).toISOString().slice(0, 10);
const daysBetween = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / DAY);
const usd = (value) => `$${Math.round(value).toLocaleString("en-US")}`;
const pct = (value) => `${Math.abs(Math.round(value * 100))}%`;
const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};
const weekday = (iso) => new Intl.DateTimeFormat("en-GB", { weekday: "long", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`));
export const dayLabel = (iso) => new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`)).replace(",", "");

/**
 * Daily readings per show with placeholder prices removed. A reading under a
 * fifth of the previous two weeks' median is a feed placeholder or an add-on
 * such as parking (a $20 "ticket" on a $400 show), not a ticket price.
 */
export function cleanHistory(rows) {
  const byEvent = new Map();
  for (const row of rows || []) {
    const price = Number(row.price);
    if (!(price > 0) || !/^\d{4}-\d{2}-\d{2}$/.test(row.observed_date || "")) continue;
    if (!byEvent.has(row.event_id)) byEvent.set(row.event_id, []);
    byEvent.get(row.event_id).push({ day: row.observed_date, price });
  }
  let dropped = 0;
  for (const [id, readings] of byEvent) {
    readings.sort((a, b) => a.day.localeCompare(b.day));
    const typical = median(readings.map((r) => r.price));
    const kept = [];
    for (const reading of readings) {
      const recent = kept.slice(-14).map((r) => r.price);
      if (reading.price < 0.2 * (recent.length ? median(recent) : typical)) { dropped += 1; continue; }
      kept.push(reading);
    }
    byEvent.set(id, kept);
  }
  return { byEvent, dropped };
}

/** The reading nearest `day`, no more than `slack` days away. */
function near(readings, day, slack) {
  let best = null;
  for (const reading of readings || []) {
    const gap = Math.abs(daysBetween(reading.day, day));
    if (gap <= slack && (!best || gap < Math.abs(daysBetween(best.day, day)))) best = reading;
  }
  return best;
}

function artistShows(source, slug, now) {
  const today = isoDay(now);
  return (source.events || [])
    .filter((e) => e.artist_slug === slug && !eventLifecycleHeld(e) && US.has(String(e.country || "").toLowerCase()))
    .map((event) => ({ id: event.id, event, date: eventLocalDateIso(event), city: event.city, venue: event.venue }))
    .filter((show) => show.date)
    .map((show) => ({ ...show, daysOut: daysBetween(today, show.date) }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}

const direction = (change) => (change > SAME_BAND ? "higher" : change < -SAME_BAND ? "lower" : "same");
function tally(pairs) {
  const changes = pairs.map(({ from, to }) => (to - from) / from);
  const count = (way) => changes.filter((change) => direction(change) === way).length;
  const middle = median(changes);
  return { shows: pairs.length, lower: count("lower"), higher: count("higher"), same: count("same"), middle,
    middleText: Math.abs(middle) < 0.005 ? "no change" : `${middle > 0 ? "up" : "down"} ${pct(middle)}`,
    fellQuarter: changes.filter((c) => c <= -0.25).length, roseQuarter: changes.filter((c) => c >= 0.25).length };
}
const clear = (t) => (t.lower / t.shows >= GATES.clearShare && t.middle < -SAME_BAND ? "lower" : t.higher / t.shows >= GATES.clearShare && t.middle > SAME_BAND ? "higher" : null);
const splitText = (t) => `${t.lower} of ${t.shows} lower, ${t.higher} higher, ${t.same} about the same; typical change ${t.middleText}`;

const refuse = (reason) => ({ refused: reason });

// ---- Which night of a long run ---------------------------------------------

function whichNight(ctx) {
  const venues = new Map();
  for (const show of ctx.shows) {
    if (show.daysOut < 14) continue;
    const key = `${show.venue}|${show.city}`;
    if (!venues.has(key)) venues.set(key, []);
    venues.get(key).push(show);
  }
  const run = [...venues.values()].sort((a, b) => b.length - a.length)[0] || [];
  if (run.length < GATES.minNights) return refuse(`no venue has ${GATES.minNights} or more upcoming nights, so there is no choice of night to explain`);
  const nights = run.map((show) => {
    const readings = ctx.history.get(show.id);
    return { ...show, now: near(readings, ctx.today, 3), before: near(readings, isoDay(ctx.now - 30 * DAY), 4) };
  });
  const priced = nights.filter((n) => n.now);
  if (priced.length < GATES.minNights || priced.length / nights.length < 0.8) return refuse(`only ${priced.length} of ${nights.length} nights have a recent ${PRICE_SITE.label} price`);
  const ranked = [...priced].sort((a, b) => a.now.price - b.now.price || a.date.localeCompare(b.date));
  const low = ranked[0];
  const high = ranked.at(-1);
  if (high.now.price / low.now.price < GATES.minNightRatio) return refuse(`the nights are too close in price to matter (${usd(low.now.price)} to ${usd(high.now.price)})`);
  // The order has to have held, or the article is out of date when it is read.
  const both = priced.filter((n) => n.before);
  if (both.length / priced.length < 0.8) return refuse("too few nights have a price from a month ago to show whether the order holds");
  const third = Math.ceil(both.length / 3);
  const cheapNow = [...both].sort((a, b) => a.now.price - b.now.price).slice(0, third);
  const cheapBefore = new Set([...both].sort((a, b) => a.before.price - b.before.price).slice(0, third).map((n) => n.id));
  const held = cheapNow.filter((n) => cheapBefore.has(n.id)).length;
  if (held / third < 0.6) return refuse(`the order of nights changed too much in a month (${held} of the ${third} lowest-priced nights are the same)`);

  // The nearest lower-priced night to each dear one: the swap a buyer could make.
  const swaps = priced.flatMap((from) => priced.filter((to) => to.id !== from.id && Math.abs(daysBetween(from.date, to.date)) <= 4 && to.now.price < from.now.price)
    .map((to) => ({ from, to, saves: from.now.price - to.now.price }))).sort((a, b) => b.saves - a.saves).slice(0, 3);
  // Nights no more than three days apart are one block, the way a run is played.
  const blocks = [];
  for (const night of priced) {
    const last = blocks.at(-1)?.at(-1);
    if (last && daysBetween(last.date, night.date) <= 3) blocks.at(-1).push(night);
    else blocks.push([night]);
  }
  const weekend = priced.filter((n) => /Friday|Saturday/.test(weekday(n.date)));
  const other = priced.filter((n) => !/Friday|Saturday/.test(weekday(n.date)));
  const move = tally(both.map((n) => ({ from: n.before.price, to: n.now.price })));
  const name = (n) => dayLabel(n.date);
  const blocked = blocks.length >= 3 && blocks.every((block) => block.length <= 5);
  const span = (block) => `${name(block[0])}${block.length > 1 ? ` to ${name(block.at(-1))}` : ""}`;
  const findings = [
    `The lowest-priced night is ${name(low)} at ${usd(low.now.price)}. The dearest is ${name(high)} at ${usd(high.now.price)}, ${(Math.floor((high.now.price / low.now.price) * 10) / 10)} times as much.`,
    `The gap between those two nights is ${usd(high.now.price - low.now.price)} a ticket, or ${usd(2 * (high.now.price - low.now.price))} for two.`,
    `The three lowest-priced nights: ${ranked.slice(0, 3).map((n) => `${name(n)} ${usd(n.now.price)}`).join("; ")}.`,
    `The three dearest nights: ${ranked.slice(-3).reverse().map((n) => `${name(n)} ${usd(n.now.price)}`).join("; ")}.`,
    ...(blocked ? [`Typical price by block of nights: ${blocks.map((block) => `${span(block)} ${usd(median(block.map((n) => n.now.price)))}`).join("; ")}.`] : []),
    ...(weekend.length >= 3 && other.length >= 3 ? [`Typical price of the ${weekend.length} Friday and Saturday nights: ${usd(median(weekend.map((n) => n.now.price)))}. Typical price of the ${other.length} other nights: ${usd(median(other.map((n) => n.now.price)))}.`] : []),
    ...swaps.map((s) => `Moving from ${name(s.from)} (${usd(s.from.now.price)}) to ${name(s.to)} (${usd(s.to.now.price)}) is ${usd(s.saves)} less a ticket, ${usd(2 * s.saves)} for two.`),
    `The order has held: ${held} of the ${third} lowest-priced nights now were also among the ${third} lowest a month ago.`,
    `Over the last month, night by night: ${splitText(move)}.`
  ];
  const every = priced.map((n) => `| ${name(n)} | ${usd(n.now.price)} | ${n.before ? usd(n.before.price) : "not recorded"} |`);
  return { subject: `${low.venue}, ${low.city}`, shows: priced, findings, everyDate: every.join("\n"),
    // The price page already lists every night, so a long run is shown by block.
    table: (blocked && priced.length > 10
      ? ["| Nights | Typical price | Lowest-priced night |", "|---|---|---|", ...blocks.map((block) => { const best = [...block].sort((a, b) => a.now.price - b.now.price)[0]; return `| ${span(block)} | ${usd(median(block.map((n) => n.now.price)))} | ${name(best)}, ${usd(best.now.price)} |`; })]
      : ["| Night | Lowest listed now | A month ago |", "|---|---|---|", ...every]).join("\n"),
    limits: ["It is the same act at the same venue on every night, but the lowest listing can be a different section on each night.", ...(priced.length < nights.length ? [`${nights.length - priced.length} of the ${nights.length} nights had no recent price and are left out.`] : [])] };
}

// ---- Wait or buy now -------------------------------------------------------

function waitOrBuy(ctx) {
  const upcoming = ctx.shows.filter((s) => s.daysOut >= 14).map((s) => {
    const readings = ctx.history.get(s.id);
    return { ...s, now: near(readings, ctx.today, 3), before: near(readings, isoDay(ctx.now - 30 * DAY), 4) };
  }).filter((s) => s.now);
  if (upcoming.length < GATES.minUpcoming) return refuse(`only ${upcoming.length} upcoming US dates have a price, so few readers could act on it`);
  const at = (show, days, slack) => near(ctx.history.get(show.id), isoDay(Date.parse(show.date) - days * DAY), slack);
  const played = ctx.shows.filter((s) => s.daysOut < 0 && s.daysOut >= -90)
    .map((s) => ({ ...s, month: at(s, 30, 3), week: at(s, 7, 1), eve: at(s, 1, 0) })).filter((s) => s.month && s.week && s.eve);
  const cities = new Set(played.map((s) => s.city));
  if (played.length < GATES.minPlayed || cities.size < GATES.minPlayedCities) {
    return refuse(`only ${played.length} played US shows in ${cities.size} cities have the full price record (needs ${GATES.minPlayed} shows in ${GATES.minPlayedCities} cities)`);
  }
  const whole = tally(played.map((s) => ({ from: s.month.price, to: s.eve.price })));
  const lastWeek = tally(played.map((s) => ({ from: s.week.price, to: s.eve.price })));
  const tracked = upcoming.filter((s) => s.before);
  const recent = tracked.length >= GATES.minUpcoming ? tally(tracked.map((s) => ({ from: s.before.price, to: s.now.price }))) : null;
  if (!clear(whole) && !clear(lastWeek) && !(recent && clear(recent))) {
    return refuse(`the record gives no clear answer (a month out to the day before: ${splitText(whole)})`);
  }
  const moves = played.map((s) => ({ ...s, change: s.eve.price - s.month.price })).sort((a, b) => a.change - b.change);
  const example = (s) => `${s.city}, ${dayLabel(s.date)}: ${usd(s.month.price)} a month before, ${usd(s.week.price)} a week before, ${usd(s.eve.price)} the day before`;
  // The same 2% band as the counts, or the two would disagree about how many rose.
  const share = (s) => s.change / s.month.price;
  const fallen = moves.filter((s) => direction(share(s)) === "lower").map((s) => -s.change);
  const risen = moves.filter((s) => direction(share(s)) === "higher").map((s) => s.change);
  const findings = [
    `Played shows, a month before to the day before: ${splitText(whole)}.`,
    `Played shows, a week before to the day before: ${splitText(lastWeek)}.`,
    `${fallen.length ? `When waiting a month worked, the typical saving was ${usd(median(fallen))} a ticket (${fallen.length} shows).` : "Waiting a month saved more than 2% at no show."} ${risen.length ? `When it did not, the typical extra cost was ${usd(median(risen))} (${risen.length} shows).` : "It cost more than 2% extra at no show."}`,
    `Over that month the price fell by a quarter or more at ${whole.fellQuarter} of ${whole.shows} shows and rose by a quarter or more at ${whole.roseQuarter}.`,
    ...(fallen.length ? [`Biggest fall: ${example(moves[0])}.`] : []),
    ...(risen.length ? [`Biggest rise: ${example(moves.at(-1))}.`] : []),
    ...(recent ? [`Upcoming shows, a month ago to now: ${splitText(recent)}.`] : []),
    `Upcoming shows with a price: ${upcoming.length}, ${dayLabel(upcoming[0].date)} to ${dayLabel(upcoming.at(-1).date)}.`,
    `The final month before the first of them, in ${upcoming[0].city}, starts on ${dayLabel(isoDay(Date.parse(upcoming[0].date) - 30 * DAY))}.`
  ];
  const repeatCities = cities.size < played.length;
  const outcome = (label, test) => `| ${label} | ${moves.filter((s) => test(share(s))).length} |`;
  return { subject: `${played.length} played US shows, ${dayLabel(played[0].date)} to ${dayLabel(played.at(-1).date)}`, shows: upcoming, findings, everyDate: played.map(example).join("\n"),
    table: ["| Price the day before, against a month earlier | Shows |", "|---|---|",
      outcome("Down 25% or more", (c) => c <= -0.25), outcome("Down 2% to 25%", (c) => c > -0.25 && c < -SAME_BAND), outcome("Within 2% either way", (c) => Math.abs(c) <= SAME_BAND),
      outcome("Up 2% to 25%", (c) => c > SAME_BAND && c < 0.25), outcome("Up 25% or more", (c) => c >= 0.25)].join("\n"),
    limits: ["This is a record of shows already played, not a prediction for the ones to come.", ...(repeatCities ? ["Some cities had more than one night, and those nights tend to move together."] : [])] };
}

// ---- The catalogue ---------------------------------------------------------

const priceGuide = (ctx) => {
  const guide = derivePriceGuide(ctx.source.events, ctx.slug, { now: ctx.now });
  return priceGuideRouteDecision(guide, { registered: priceGuideRegistered(ctx.slug), artistEditoriallyIndexable: true }) === "render" ? guide.path : null;
};
const onlyAbout = (doc, slug) => doc.status === "published" && doc.file.startsWith("content/blog/") && doc.relatedArtists.length === 1 && doc.relatedArtists[0] === slug;
const bodyAnswers = (pattern) => (ctx) => ctx.source.documents.find((doc) => onlyAbout(doc, ctx.slug) && pattern.test(`${doc.title}\n${doc.body}`))?.path || null;
const artistPage = (ctx) => `/artists/${ctx.slug}`;

export const QUESTIONS = {
  "which-night": {
    ask: (name) => `Which night of ${name}'s run costs least, and is it worth changing dates?`,
    decision: "Pick a night, or decide the dearer one is worth it.",
    title: (name) => `${name}: which night costs least?`,
    slug: (artist) => `${artist}-which-night-costs-least`,
    answered: bodyAnswers(/\bwhich night|choosing a .* night|night you pick/i),
    evidence: whichNight
  },
  "wait-or-buy": {
    ask: (name) => `Should you buy ${name} tickets now or wait until nearer the show?`,
    decision: "Buy now, or wait and accept the risk shown by the record.",
    title: (name) => `${name} tickets: buy now or wait?`,
    slug: (artist) => `${artist}-tickets-buy-now-or-wait`,
    answered: bodyAnswers(/prices moved before shows|buy now or wait|nearer the show/i),
    evidence: waitOrBuy
  },
  // Listed so a request for one is refused with the page that already answers
  // it. Most of the weak articles found on 22 Dec 2026 were one of these.
  "cheapest-city": {
    ask: (name) => `Which city has the lowest ${name} prices?`,
    answered: (ctx) => priceGuide(ctx) || artistPage(ctx)
  },
  "tour-dates": {
    ask: (name) => `Where and when is ${name} playing?`,
    answered: artistPage
  }
};

/**
 * Decide one topic for free.
 * @param {{ question: string, artistSlug: string, source: any, rows: any[], now: number, clickers?: number, named?: boolean }} input
 *   `clickers` is how many visitors clicked through to a seller for this artist
 *   in the last 14 days. A topic nobody named needs some.
 * @returns {{ go: boolean, topic: string, ask: string, reason?: string, answeredBy?: string, evidence?: any }}
 */
export function considerTopic({ question, artistSlug, source, rows, now, clickers = 0, named = false }) {
  const spec = QUESTIONS[question];
  const topic = `${question}:${artistSlug}`;
  if (!spec) return { go: false, topic, ask: "", reason: `not a question this site can answer with evidence (known: ${Object.keys(QUESTIONS).join(", ")})` };
  const artist = (source.artists || []).find((a) => a.slug === artistSlug);
  const ask = spec.ask(artist?.name || artistSlug);
  const no = (reason, extra = {}) => ({ go: false, topic, ask, reason, ...extra });
  if (!artist || !artistPageIndexable(artist, source.events, artistSlug, now)) return no("the artist is unknown or its page is not open to search");
  const ctx = { source, slug: artistSlug, now, today: isoDay(now) };
  const answeredBy = spec.answered(ctx);
  if (answeredBy) return no(`${answeredBy} already answers this`, { answeredBy });
  if (clickers < GATES.minClickers && !named) return no("no recent buyer interest in this artist on the site");
  const { byEvent, dropped } = cleanHistory(rows);
  const result = spec.evidence({ ...ctx, history: byEvent, shows: artistShows(source, artistSlug, now) });
  if (result.refused) return no(result.refused);
  const guide = priceGuide(ctx);
  return { go: true, topic, ask, evidence: {
    question: ask, decision: spec.decision, artist: artist.name, artistSlug, title: spec.title(artist.name), slug: spec.slug(artistSlug),
    demand: clickers >= GATES.minClickers ? `${clickers} visitors clicked through to a seller for this artist in the last 14 days` : "named by an editor; few or no recent seller clicks on the site for this artist",
    subject: result.subject, checkedOn: dayLabel(isoDay(now)), site: PRICE_SITE.label,
    measure: `Lowest listed price per ticket on ${PRICE_SITE.label}, in US dollars, at the last check of each day. "Typical" is the middle value (the median). The seller sets the total at checkout.`,
    // For checking general claims; the article prints the shorter table.
    findings: result.findings, table: result.table, every_date: result.everyDate,
    limits: [...result.limits, ...(dropped ? [`${dropped} daily readings under a fifth of the show's usual price were left out as placeholders.`] : [])],
    links: [`/artists/${artistSlug}`, ...(guide ? [guide] : [])],
    shows: result.shows.map(({ id, date, city, venue }) => ({ id, date, city, venue }))
  } };
}

/** Every dollar figure, count and date part the evidence contains. */
export function evidenceNumbers(evidence) {
  const text = [evidence.subject, evidence.checkedOn, evidence.measure, ...evidence.findings, evidence.table, evidence.every_date, ...evidence.limits, evidence.artist, ...evidence.shows.map((s) => `${s.venue} ${s.city}`)].join("\n");
  return new Set((text.match(/\$?\d[\d,]*(?:\.\d+)?%?/g) || []).map((n) => n.replace(/,/g, "").replace(/\.$/, "")));
}
