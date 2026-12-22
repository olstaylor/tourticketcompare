// The editorial standard every article must meet before it is published,
// whoever or whatever wrote it (owner direction 2026-12-22, docs/CONTENT_RULES.md
// "Is this article worth publishing?").
//
// Two halves. `judgeReview` turns a scored review into pass or fail: a wrong
// fact, a duplicate or a dull article fails whatever the total says.
// `dullnessProblems` is the part a machine can check without judgement:
// template copies, table dumps, stacked caveats and slow openings. The blog
// and guide builds refuse to publish a new article without both.

export const SCORECARD = [
  // `min` stops a well-written article with nothing to say from passing on points.
  { key: "customer_usefulness", max: 20, min: 15, asks: "Does it answer a question a ticket buyer has, and help them decide?" },
  { key: "originality", max: 15, min: 11, asks: "Does it use evidence or analysis a reader cannot get elsewhere?" },
  { key: "accuracy_freshness", max: 15, min: 13, asks: "Is every claim supported by the evidence and dated?" },
  { key: "commercial_relevance", max: 15, min: 9, asks: "Would someone about to buy a ticket read it?" },
  { key: "natural_writing", max: 10, min: 7, asks: "Does it read like a person who knows ticket prices?" },
  { key: "interpretation", max: 10, min: 7, asks: "Does it say what the numbers mean for a buyer, not only list them?" },
  { key: "search_intent", max: 5, min: 3, asks: "Does it match what someone asking this would want?" },
  { key: "distinct_value", max: 5, min: 4, asks: "Would the reader lose something if it disappeared, given the existing pages?" },
  { key: "concise", max: 5, min: 3, asks: "Is every sentence needed?" }
];
export const PASS_SCORE = 80;
export const HARD_FAILS = ["wrong_or_unsupported_fact", "misleading_seller_comparison", "answered_by_existing_page", "nothing_new_to_say", "price_prediction"];

/** @param {{ scores?: Record<string, number>, hard_fails?: string[] }} review */
export function judgeReview(review) {
  const problems = [];
  const scores = review?.scores && typeof review.scores === "object" ? review.scores : {};
  let score = 0;
  for (const { key, max, min } of SCORECARD) {
    const value = scores[key];
    if (!Number.isInteger(value) || value < 0 || value > max) { problems.push(`no valid score for ${key}`); continue; }
    score += value;
    if (value < min) problems.push(`${key} scored ${value} of ${max} (needs ${min})`);
  }
  if (!Array.isArray(review?.hard_fails)) problems.push("the review did not list hard fails");
  else for (const fail of review.hard_fails) problems.push(`hard fail: ${fail}`);
  if (score < PASS_SCORE) problems.push(`total ${score} of 100 (needs ${PASS_SCORE})`);
  return { pass: problems.length === 0, score, problems };
}

// Phrasing that takes space and says nothing (docs/CONTENT_RULES.md, voice).
export const FILLER = /\b(?:whether you.re|look no further|it.s worth noting|it is worth noting|it.s important to|navigat(?:e|ing) the|seamless(?:ly)?|delve|in today.s|game.changer|unlock(?:s|ing)?|embark|elevate your|in conclusion|in summary|without further ado|rest assured|a testament to|the world of|depending on (?:your|their) (?:preferences|budget)|variety of options)\b|[a-z]!(?:\s|$)/i;

// One qualification is honest. Repeating it tells the reader nothing new.
const CAVEAT = /\b(?:not a (?:forecast|rule|prediction|promise)|says? nothing|nothing here says|does ?n[o']t say|not like-for-like|not (?:a |the )?(?:checkout |final )?totals?|not final totals|check the (?:full|final|order) total|may differ|no claim|not ranked|is not a guarantee)\b/gi;
export const MAX_CAVEATS = 4;
export const MAX_LEAD_WORDS = 75;
export const MAX_TABLE_ROWS = 30;
export const MAX_SHARED_SENTENCES = 0.2;

const EDITION = /-(?:january|february|march|april|may|june|july|august|september|october|november|december)-20\d\d$/;

const words = (text) => String(text).split(/\s+/).filter(Boolean).length;
const isTable = (line) => /^\s*\|/.test(line);
const plain = (text) => String(text).replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[*_`]/g, "");

/** Prose sentences with names and numbers masked, so a swapped template still matches. */
export function maskedSentences(body) {
  const prose = plain(body.split("\n").filter((line) => !isTable(line) && !/^#/.test(line)).join("\n"));
  return prose.split(/(?<=[.:])\s+|\n+/)
    .map((sentence) => sentence.replace(/^[-\s]+/, "").replace(/[$£€]?\d[\d,.:×%]*/g, "#")
      .replace(/(?<=\S\s)(?:[A-Z][\p{L}'’&.-]*\s?)+/gu, "@ ").replace(/^(?:[A-Z][\p{L}'’&.-]*\s)+/u, "@ ")
      .toLowerCase().replace(/[^\p{L}#@]+/gu, " ").trim())
    .filter((sentence) => words(sentence) >= 6);
}

/**
 * Mechanical reasons an article is not worth publishing.
 * @param {{ body: string, title?: string, description?: string, summary?: string }} post
 * @param {Array<{ slug: string, body: string }>} others existing articles
 */
export function dullnessProblems(post, others = []) {
  const problems = [];
  const lines = post.body.trim().split("\n");
  const text = `${post.title || ""}\n${post.description || ""}\n${post.summary || ""}\n${plain(post.body)}`;
  const filler = text.match(FILLER);
  if (filler) problems.push(`filler phrasing ("${filler[0]}")`);
  const lead = plain(post.body.trim().split(/\n\s*\n/)[0]);
  if (/^#/.test(lead) || isTable(lead)) problems.push("the first paragraph must answer the question");
  if (words(lead) > MAX_LEAD_WORDS) problems.push(`the opening paragraph is ${words(lead)} words (limit ${MAX_LEAD_WORDS}); answer first`);
  if (/^(?:this (?:guide|page|article|post)|tour ?ticket ?compare|the site)\b/i.test(lead)) problems.push("the opening talks about the site, not the reader's question");
  const caveats = (plain(post.body).match(CAVEAT) || []).length;
  if (caveats > MAX_CAVEATS) problems.push(`${caveats} separate caveats (limit ${MAX_CAVEATS}); say each once`);
  const rows = lines.filter((line) => isTable(line) && !/^\s*\|[\s:|-]+\|\s*$/.test(line)).length;
  if (rows > MAX_TABLE_ROWS) problems.push(`${rows} table rows (limit ${MAX_TABLE_ROWS}); a full price list belongs on the artist's price page`);
  if (/^#{2,3} [^\n]*\?\s*$/m.test(post.body)) problems.push("a question used as a heading");
  const sentences = maskedSentences(post.body);
  // Editions of one named series (a monthly index) share a form on purpose.
  const series = (slug) => String(slug || "").replace(EDITION, "");
  for (const other of others) {
    if (EDITION.test(post.slug || "") && EDITION.test(other.slug) && series(post.slug) === series(other.slug)) continue;
    const known = new Set(maskedSentences(other.body));
    const shared = sentences.filter((sentence) => known.has(sentence)).length;
    if (sentences.length && shared >= 3 && shared / sentences.length > MAX_SHARED_SENTENCES) {
      problems.push(`${shared} of ${sentences.length} sentences are the same as ${other.slug} with names or numbers changed`);
      break;
    }
  }
  return problems;
}

// The record a new article carries in its front matter, never shown on the page.
export const EDITORIAL_KEYS = ["buyer_question", "new_information", "buyer_decision", "editorial_score", "editorial_reviewer"];

/**
 * Problems that stop a new article being published. `exempt` is for articles
 * that were live before the standard.
 */
export function editorialProblems(post, others = [], { exempt = PRE_STANDARD_POSTS.has(post.slug) } = {}) {
  if (exempt) return [];
  const fm = post.frontMatter || {};
  const problems = [];
  for (const key of EDITORIAL_KEYS) if (!String(fm[key] ?? "").replace(/^TODO.*/, "").trim()) problems.push(`needs "${key}" in its front matter`);
  if (String(fm.editorial_score ?? "").trim() && !(Number(fm.editorial_score) >= PASS_SCORE && Number(fm.editorial_score) <= 100)) {
    problems.push(`editorial_score must be ${PASS_SCORE} to 100 (got ${fm.editorial_score})`);
  }
  return [...problems, ...dullnessProblems(post, others)];
}


/** The record as front-matter lines, so a script that rewrites a post keeps it. */
export const editorialRecordLines = (frontMatter = {}) => EDITORIAL_KEYS.filter((key) => String(frontMatter[key] ?? "").trim())
  .map((key) => `${key}: ${key === "editorial_score" ? Number(frontMatter[key]) : JSON.stringify(String(frontMatter[key]))}`);

// A guide first published after this date meets the standard for good.
export const STANDARD_DATE = "2026-12-22";

// Live before the standard existed. They stay as they are until each is revised
// or retired under the audit on #2972. Never add to this list: a new article
// meets the standard instead.
export const PRE_STANDARD_POSTS = new Set([
  "2027-concert-tickets-as-christmas-gifts-listed-prices",
  "beyonce-2027-tour-what-we-know",
  "bruno-mars-falcon-stadium-base-access",
  "buying-tickets-for-a-concert-in-another-country",
  "carly-rae-jepsen-tour-ticket-prices-by-city",
  "cheapest-us-cities-to-see-a-concert-tour",
  "choosing-a-harry-styles-madison-square-garden-night",
  "choosing-a-metallica-sphere-night",
  "do-concert-ticket-prices-drop-in-the-last-week",
  "do-resale-ticket-prices-drop-after-a-tour-goes-on-sale",
  "doja-cat-tour-ticket-prices-by-city",
  "don-omar-tour-ticket-prices-by-city",
  "eagles-sphere-january-2027-presale-and-on-sale",
  "floor-or-seats-at-a-stadium-concert",
  "gracie-abrams-tour-ticket-prices-by-city",
  "greta-van-fleet-tour-ticket-prices-by-city",
  "hans-zimmer-tour-ticket-prices-by-city",
  "have-2027-concert-ticket-prices-gone-down-since-first-listed",
  "hilary-duff-lucky-me-tour-2027-on-sale",
  "hilary-duff-tour-ticket-prices-by-city",
  "how-a-ticket-link-gets-published",
  "how-often-do-resale-ticket-prices-change",
  "how-resale-ticket-prices-moved-this-month",
  "how-to-get-the-cheapest-metallica-tickets",
  "how-to-get-the-cheapest-olivia-rodrigo-tickets",
  "how-to-get-the-cheapest-zach-bryan-tickets",
  "is-there-a-cheapest-day-to-check-resale-concert-prices",
  "lizzy-mcalpine-tour-ticket-prices-by-city",
  "metallica-m72-2027-stadium-dates-on-sale",
  "my-chemical-romance-hollywood-bowl-2026-which-night",
  "niall-horan-tour-ticket-prices-by-city",
  "oasis-live-27-code-only-ticket-sale",
  "oasis-live-27-ticket-prices",
  "olivia-rodrigo-tour-ticket-prices-by-city",
  "olivia-rodrigo-unraveled-tour-ticket-types",
  "pentatonix-tour-ticket-prices-by-city",
  "riley-green-tour-ticket-prices-by-city",
  "same-tour-different-city-ticket-prices",
  "sombr-tour-ticket-prices-by-city",
  "tour-price-index-december-2026",
  "trans-siberian-orchestra-2026-matinee-or-evening",
  "trivium-tour-ticket-prices-by-city",
  "weekend-or-weeknight-multi-night-concert-ticket-prices",
  "what-a-price-snapshot-actually-is",
  "where-the-big-concert-tours-are-playing-in-2027",
  "which-tours-got-cheaper-on-resale-december-2026",
  "which-tours-got-cheaper-on-resale-november-2026",
  "which-us-tours-have-the-highest-ticket-prices",
  "why-a-price-here-disappears",
  "why-some-artist-pages-show-no-dates",
  "zach-bryan-2027-stadium-tour-tickets"]);
