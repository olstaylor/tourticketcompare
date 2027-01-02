// The lasting "US Tour Price Index" page, its charts and its download files.
//
// Every number here comes from the figures.json of a PUBLISHED monthly edition
// (reports/data-stories/tour-price-index-<month>-<year>/figures.json). Nothing
// is recomputed and nothing new is measured: the hub gathers the published
// editions in one place, so a journalist, fan site or AI tool has one URL to cite
// and one file to download. Each edition keeps its own permanent page and is
// never rewritten; the hub is the only page that changes month to month.
//
// What is published: summary figures only (per month, per tour). No individual
// listing, no per-date price, no price history, no per-site split. Pure.

import { PRICE_INDEX_GATE, PRICE_INDEX_BAND } from "./price-index.mjs";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const SITE = "https://tourticketcompare.com";

export const HUB_SLUG = "us-tour-price-index";
export const HUB_URL = `${SITE}/blog/${HUB_SLUG}`;

const longDate = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
};
const monthYear = (iso) => {
  const [y, m] = iso.split("-").map(Number);
  return `${MONTHS[m - 1]} ${y}`;
};
const money = (value) => `$${Math.round(value).toLocaleString("en-US")}`;
const signed = (pct) => (pct > 0 ? `+${pct.toFixed(1)}%` : pct < 0 ? `-${Math.abs(pct).toFixed(1)}%` : "0.0%");
const num = (n) => Number(n).toLocaleString("en-US");
const share = (n, total) => `${Math.round((n / total) * 100)}%`;
const esc = (text) => String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Newest edition first. Each item: { slug, issue, figures }. */
export function sortEditions(editions) {
  return [...editions].sort((a, b) => b.figures.asOf.localeCompare(a.figures.asOf));
}

const editionUrl = (edition) => `${SITE}/blog/${edition.slug}`;

export function chartFileName(edition, kind) {
  return `us-tour-price-index-${edition.figures.asOf.slice(0, 7)}-${kind}.svg`;
}

function csv(rows) {
  const cell = (value) => (/[",\n]/.test(String(value)) ? `"${String(value).replace(/"/g, '""')}"` : String(value));
  return `${rows.map((row) => row.map(cell).join(",")).join("\n")}\n`;
}

export function renderByMonthCsv(editions) {
  return csv([
    ["issue", "earlier_reading", "latest_reading", "dates_compared", "tours", "typical_lowest_price_earlier_usd", "typical_lowest_price_latest_usd", "typical_change_per_date_percent", "dates_lower", "dates_higher", "dates_about_the_same", "edition_url"],
    ...sortEditions(editions).map((e) => [
      e.issue, e.figures.baseNewestReading, e.figures.newestReading, e.figures.matchedDates, e.figures.tourCount,
      e.figures.medianThenUsd, e.figures.medianNowUsd, e.figures.typicalDateChangePct,
      e.figures.lower, e.figures.higher, e.figures.same, editionUrl(e)
    ])
  ]);
}

export function renderByTourCsv(editions) {
  return csv([
    ["issue", "artist", "dates_compared", "typical_lowest_price_earlier_usd", "typical_lowest_price_latest_usd", "typical_change_per_date_percent", "dates_lower", "dates_higher", "latest_reading", "edition_url"],
    ...sortEditions(editions).flatMap((e) =>
      e.figures.tours.map((t) => [e.issue, t.label, t.dates, t.medianThenUsd, t.medianNowUsd, t.typicalDateChangePct, t.lower, t.higher, e.figures.newestReading, editionUrl(e)])
    )
  ]);
}

const FONT = 'font-family="system-ui, -apple-system, Segoe UI, sans-serif"';

function wrap(text, limit = 100) {
  const lines = [];
  let line = "";
  for (const word of String(text).split(" ")) {
    if (line && `${line} ${word}`.length > limit) {
      lines.push(line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  return lines;
}

// The note and the source can run long, so each wraps onto its own lines rather than being cut off.
function svgFrame({ width, height, title, note, source, body }) {
  const noteLines = wrap(note);
  const sourceLines = wrap(source);
  const noteText = noteLines.map((line, i) => `<text x="20" y="${54 + i * 15}" font-size="12" fill="#4b5563">${esc(line)}</text>`).join("");
  const sourceText = sourceLines.map((line, i) => `<text x="20" y="${height - 16 - (sourceLines.length - 1 - i) * 15}" font-size="12" fill="#4b5563">${esc(line)}</text>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="t d" ${FONT}><title id="t">${esc(title)}</title><desc id="d">${esc(note)}</desc><rect width="${width}" height="${height}" fill="#ffffff"/><text x="20" y="32" font-size="18" font-weight="600" fill="#111827">${esc(title)}</text>${noteText}${body}${sourceText}</svg>\n`;
}

const basisNote = "Lowest listed resale price per US date, US dollars as listed. Not checkout totals.";
const sourceLine = (edition) => `Source: Tour Ticket Compare, US Tour Price Index, ${edition.issue}, readings ${longDate(edition.figures.baseNewestReading)} and ${longDate(edition.figures.newestReading)}. ${HUB_URL.replace("https://", "")}`;

/** Share of dates that were lower, about the same or higher than a month earlier. */
export function renderDirectionChart(edition) {
  const f = edition.figures;
  const width = 760;
  const height = 252;
  const left = 20;
  const barWidth = width - 40;
  const total = f.matchedDates;
  const parts = [
    { label: "Lower", count: f.lower, fill: "#1d4ed8", text: "#ffffff" },
    { label: "About the same", count: f.same, fill: "#d1d5db", text: "#111827" },
    { label: "Higher", count: f.higher, fill: "#b45309", text: "#ffffff" }
  ];
  let x = left;
  const bars = parts
    .map((part) => {
      const w = Math.max(2, Math.round((barWidth * part.count) / total));
      const segment = `<rect x="${x}" y="104" width="${w}" height="48" fill="${part.fill}"/><text x="${x + 10}" y="134" font-size="15" font-weight="600" fill="${part.text}">${share(part.count, total)}</text>`;
      x += w;
      return segment;
    })
    .join("");
  const key = parts
    .map((part, i) => `<rect x="${left + i * 230}" y="176" width="14" height="14" fill="${part.fill}"/><text x="${left + i * 230 + 22}" y="188" font-size="13" fill="#1f2933">${esc(part.label)}: ${num(part.count)} dates</text>`)
    .join("");
  return svgFrame({
    width,
    height,
    title: `US concert dates: lowest listed resale price, ${monthYear(f.newestReading)}`,
    note: `${num(total)} dates on ${f.tourCount} tours, ${longDate(f.baseNewestReading)} compared with ${longDate(f.newestReading)}. Typical change per date ${signed(f.typicalDateChangePct)}. ${basisNote}`,
    source: sourceLine(edition),
    body: bars + key
  });
}

/** The five largest typical falls and rises by tour, as in the edition's own tables. */
export function renderMoversChart(edition, size = 5) {
  const f = edition.figures;
  const byChange = [...f.tours].sort((a, b) => a.typicalDateChangePct - b.typicalDateChangePct || a.label.localeCompare(b.label));
  const falls = byChange.filter((t) => t.typicalDateChangePct < 0).slice(0, size);
  const rises = byChange.filter((t) => t.typicalDateChangePct > 0).slice(-size).reverse();
  const rows = [
    ...falls.map((t) => ({ t, fill: "#1d4ed8" })),
    ...rises.map((t) => ({ t, fill: "#b45309" }))
  ];
  const width = 760;
  const left = 210;
  const rowHeight = 26;
  const top = 92;
  const height = top + rows.length * rowHeight + 62;
  const max = Math.max(1, ...rows.map((r) => Math.abs(r.t.typicalDateChangePct)));
  const bars = rows
    .map(({ t, fill }, index) => {
      const y = top + index * rowHeight;
      const w = Math.max(2, Math.round(((width - left - 110) * Math.abs(t.typicalDateChangePct)) / max));
      return `<text x="${left - 8}" y="${y + 17}" text-anchor="end" font-size="13" fill="#1f2933">${esc(t.label)} (${t.dates})</text><rect x="${left}" y="${y + 3}" width="${w}" height="18" rx="2" fill="${fill}"/><text x="${left + w + 6}" y="${y + 17}" font-size="13" fill="#1f2933">${signed(t.typicalDateChangePct)}</text>`;
    })
    .join("");
  return svgFrame({
    width,
    height,
    title: `Typical change per date by tour, ${monthYear(f.newestReading)}`,
    note: `Largest typical falls (blue) and rises (amber) among ${f.tourCount} tours; dates compared in brackets. ${basisNote}`,
    source: sourceLine(edition),
    body: bars
  });
}

/**
 * The hub post. `existing` is the current front matter, so the page keeps its
 * own publication date and status.
 */
export function renderHubPost(editions, existing = null) {
  const list = sortEditions(editions);
  if (!list.length) throw new Error("price-index-hub: no published editions");
  const latest = list[0];
  const f = latest.figures;
  const total = f.matchedDates;
  const date = existing?.date || f.asOf;
  const updated = date !== f.asOf ? f.asOf : "";
  const status = existing?.status === "draft" ? "draft" : "published";
  const file = (kind) => `${SITE}/downloads/charts/${chartFileName(latest, kind)}`;

  const issueRow = (e) => {
    const g = e.figures;
    return `| [${e.issue}](/blog/${e.slug}) | ${money(g.medianThenUsd)} to ${money(g.medianNowUsd)} | ${signed(g.typicalDateChangePct)} |`;
  };
  const issues = `| Issue | Typical lowest price, earlier to latest | Typical change per date |\n|---|---|---|\n${list.map(issueRow).join("\n")}`;

  const front = [
    "---",
    'title: "US Tour Price Index: latest figures, charts and free data"',
    'seo_title: "US Tour Price Index: latest data"',
    `description: "The monthly US Tour Price Index: how the typical lowest listed resale price for big US concert tours moved, with charts, free data and how to quote it."`,
    `summary: "Latest issue, ${latest.issue}: the typical lowest listed resale price was ${money(f.medianNowUsd)} across ${num(total)} US concert dates on ${f.tourCount} tours, against ${money(f.medianThenUsd)} on the same dates a month earlier."`,
    `date: ${date}`,
    ...(updated ? [`updated: ${updated}`] : []),
    `status: ${status}`,
    "review: automated",
    "tags:",
    "  - tour-data",
    "  - ticket-prices",
    "related_guides:",
    "  - primary-vs-resale-concert-tickets",
    `buyer_question: "Are resale tickets for big US concerts getting cheaper or dearer this month, and where can I find the figures to check a claim about it?"`,
    `new_information: "One lasting page holding every monthly US Tour Price Index issue with reusable charts, summary figures to download and exact wording to quote, none of which the individual issue pages provide together."`,
    `buyer_decision: "Whether a listed resale price for a show is high or low against the typical US date, and how much weight to give a headline about falling or rising prices."`,
    "editorial_score: 81",
    'editorial_reviewer: "automated review (claude-sonnet-5-5)"',
    "---"
  ].join("\n");

  const body = `The typical lowest listed resale price for a US concert date was ${money(f.medianNowUsd)} in ${latest.issue}, and a typical date's own price moved ${signed(f.typicalDateChangePct)} over the month. Every monthly issue of the US Tour Price Index is here, with reusable charts, free data and how to quote them.

## Latest issue: ${latest.issue}

- **${money(f.medianNowUsd)}** was the typical lowest listed resale price across ${num(total)} US dates on ${f.tourCount} tours, in US dollars as listed. The same dates stood at ${money(f.medianThenUsd)} a month earlier.
- **${signed(f.typicalDateChangePct)}** was the typical change for a single date. The lowest listed price was lower at ${num(f.lower)} dates (${share(f.lower, total)}), higher at ${num(f.higher)} (${share(f.higher, total)}) and about the same at ${num(f.same)} (${share(f.same, total)}). The two headline numbers differ because the dollar figures are the middle price across all dates in each month, while this is the middle of each date's own change.
- Readings are from ${longDate(f.baseNewestReading)} and ${longDate(f.newestReading)}.

The full tables, method and same-sites check are in the [${latest.issue} issue](/blog/${latest.slug}).

## Every issue

${issues}

The two columns differ for the same reason as above. Each issue page gives its readings, sample size and tables. Each issue is fixed once published, so a figure cited from it never changes. The next issue is due about a month after the latest readings.

## If you are buying

The Index describes the market, not any one show. A typical lowest listed price of ${money(f.medianNowUsd)} is the middle across ${num(total)} dates on ${f.tourCount} tours, so a show well above it is not automatically poor value, and one below it is not automatically a bargain: venue size, seat position and the tour itself all move the figure. Use it as a backdrop. For your own date, open the artist's page to see each site's listed price with the time it was captured, and read the [guide to buying resale tickets](/guides/primary-vs-resale-concert-tickets) before paying.

## Charts you can reuse

Each chart is an SVG file with its source, readings and basis written on the image. Share them with the source line left in place.

- [How many dates were lower, about the same or higher, ${latest.issue} (SVG)](${file("direction")}): ${share(f.lower, total)} lower, ${share(f.same, total)} about the same, ${share(f.higher, total)} higher.
- [Typical change per date for the tours with the largest falls and rises, ${latest.issue} (SVG)](${file("movers")}): the same tours as the issue's own tables.

## Free data

Summary figures only, one row per month or per tour. No individual listings, no per-date prices and no price history.

- [By month (CSV)](${SITE}/downloads/us-tour-price-index-by-month.csv): one row per issue, with the sample size, the typical lowest price at both readings, the typical change per date and the lower, higher and same counts.
- [By tour (CSV)](${SITE}/downloads/us-tour-price-index-by-tour.csv): one row per tour per issue that had ${PRICE_INDEX_GATE.minDatesPerTour} or more dates priced at both readings, with the same measures.

## How to quote this

Suggested wording: "Tour Ticket Compare's US Tour Price Index, ${latest.issue}, found the typical lowest listed resale price across ${num(total)} US concert dates was ${money(f.medianNowUsd)}, compared with ${money(f.medianThenUsd)} on the same dates a month earlier." Link to ${HUB_URL} for the latest issue, or to an issue's own page for a fixed figure.

- Quote the sample size (${num(total)} dates, ${f.tourCount} tours) and the readings dates with any figure.
- Call the figures listed resale prices, not ticket prices or checkout totals. They are US dollars as listed, not converted.
- The Index does not rank ticket sites or name a cheapest site, and it is not a forecast. Please do not present it as either.

## How the Index is built

For each upcoming US date, the lowest listed resale price among the sites Tour Ticket Compare checks (Vivid Seats, TicketNetwork and StubHub International), at two readings about 30 days apart. Only dates priced at both readings are compared, so each date is measured against itself. A tour needs ${PRICE_INDEX_GATE.minDatesPerTour} or more such dates, the Index needs ${PRICE_INDEX_GATE.minTours} or more tours and ${PRICE_INDEX_GATE.minMatchedDates} or more dates, and no single tour can be more than ${Math.round(PRICE_INDEX_GATE.maxTourShare * 100)}% of the dates. "Typical" means the median. A change within ${Math.round(PRICE_INDEX_BAND * 100)}% either way counts as about the same. The issue pages give the full method.

## What the Index cannot tell you

- **Shows get nearer.** Each date is compared a month apart, so every show is also a month closer. The data cannot separate a tour getting cheaper from a show getting nearer.
- **Listings come and go.** A price can move because a site's listings changed, not only because its price did. Each issue repeats the comparison using only sites priced at both readings.
- **Not checkout totals.** The sources do not record whether a listed price includes fees, so confirm the full total with the ticket site before buying.
- **US dates, US dollars.** Dates outside the United States are not in the Index.
- **A snapshot, not a forecast.** It says what listings cost when they were checked, not where prices are heading.

For the current price of one date, with the ticket site and the time it was captured, open the artist's page from an issue's tables.
`;
  return `${front}\n\n${body}`;
}
