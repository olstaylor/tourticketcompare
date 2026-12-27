# Tour Ticket Compare Content Rules

Rules for what can and cannot be published on Tour Ticket Compare. These apply to all human and AI contributors. For provider/price-display rights and the inert-catalog-metadata rule, see `SAFE_PUBLISHING_RULES.md` and `docs/PROVIDER_DATA_POLICY.md`.

---

## What Tour Ticket Compare Is

An independent, unofficial fan-facing ticket research site. The site helps fans find verified ticket links, understand buying risks, and read practical guides before leaving for an external ticket provider.

It is not affiliated with any artist, venue, promoter, or ticket platform.

---

## Voice and Attribution

Owner direction, 2026-09-24.

- **The name is written "Tour Ticket Compare"** wherever a visitor, search engine or email reader sees it (owner decision 2026-12-22). "TourTicketCompare" stays for the domain, repository, code identifiers, user agents and handles, and as the structured-data `alternateName`. "TTC" is internal shorthand.
- **No first-person voice.** Public copy never speaks as "we", "us" or "our". Name the site ("Tour Ticket Compare", "the site", "this site") or use a plain construction ("Prices are checked every few hours"). The reader's own voice is fine: FAQ questions ("How do I…?") and buttons ("Notify me"). Quoted provider wording keeps its own voice.
- **Bylines credit the site.** Guides, blog posts, artist, city and venue pages carry "By Tour Ticket Compare", linked to `/about`, and their Article/BlogPosting/HowTo `author` is the Organization node. `/about/ollie-taylor` is the one page carrying the full Person node.
- **Guides name their reviewer; blog posts name their publisher** (owner direction, 2026-10-23, changed for posts 2026-12-21). A guide's byline adds "Reviewed by Ollie Taylor", linked to `/about/ollie-taylor`, and its Article carries him as `editor` by the creator page's Person `@id`; that is true only because he reads each guide before it publishes. A blog post's byline adds "Published by Ollie Taylor, founder", linked to `/how-it-works`, with no `editor` in its schema, because he has not read every post. Use "Reviewed by" on a post again only once he has read it. Automated pages (artist, artist-city, city, venue, event, price guide, presale) never carry a reviewer, because nobody reviews them by hand.
- **Blog posts read like a person who checked the listings wrote them** (owner direction, 2026-10-23: "high quality, sourced and human sounding"). Lead with the answer to the reader's buying question in the first two sentences. Use the specific dates, venues, cities and listed sale times from the sources, each linked inline to the page it came from, and say what the site's own data does and does not show. Plain second person, short paragraphs, sentences of mixed length, one idea per heading. No throat-clearing intros, no recap conclusions, no stock phrases ("whether you're", "look no further", "it's worth noting", "navigate", "seamless", "delve", "in today's", "game-changer", "unlock", "embark"), no rhetorical questions as headings, no exclamation marks. A post with nothing specific to say is not written. Claude-drafted posts (`scripts/draft-blog-article.mjs`) are held to this mechanically and then by Ollie's review; they carry the same byline as any post and no AI note (owner decision 2026-10-23).
- **Enforced.** `scripts/check-site-voice.mjs` fails `test:content` and `test:mvp` on first-person-plural words in `content/guides` and `content/blog`; `scripts/smoke-prelaunch.mjs` applies the same rule to the rendered `<main>` of every public route and artist page.

---

## Is this article worth publishing?

Owner direction, 2026-12-22. This covers every new blog post and guide, whether a
person, a model or a script wrote it. The test: if the article disappeared tomorrow,
would a concertgoer lose something useful they could not already get from the
comparison pages?

Before writing, answer three questions. If any has no good answer, do not write it.

1. What would a ticket buyer ask, in their words?
2. What will this tell them that no existing page does?
3. What can they decide after reading it?

Then score the finished article out of 100. It needs 80, and each line has its own minimum.

| Criterion | Points | Minimum |
|---|---|---|
| Useful to someone buying a ticket | 20 | 15 |
| Original evidence or analysis | 15 | 11 |
| Accurate and dated | 15 | 13 |
| Relevant to a purchase | 15 | 9 |
| Natural writing | 10 | 7 |
| Says what the figures mean | 10 | 7 |
| Matches what the reader was looking for | 5 | 3 |
| Different from existing pages | 5 | 4 |
| No wasted words | 5 | 3 |

It fails whatever it scores if it has a wrong or unsupported fact, a misleading seller
comparison or a price prediction, if an existing page already answers the question, or if
it has nothing new to say.

Record the answers and the score in the front matter (`buyer_question`,
`new_information`, `buyer_decision`, `editorial_score`, `editorial_reviewer`). They are
never shown on the page. `blog:build` and `guides:build` refuse to publish a new article
without them, and also refuse template copies of another article, filler, slow openings,
stacked caveats and full price lists (`scripts/lib/editorial-standard.mjs`). Articles
live before this date are exempt until each is revised or retired; never add to that list.

---

## Hard Rules

These rules have no exceptions.

### Never invent

Do not publish content that is not confirmed from a verifiable source:

- Tour dates
- Venues or cities
- Ticket prices (face value, resale, or range)
- Ticket availability or inventory status
- Artist tour announcements
- Provider coverage or partnership status

### Never scrape

Do not obtain data from unofficial sources, competitor sites, screen-scraping, or automated crawls of ticketing platforms.

### Never fake

Do not publish:

- Fake comparison tables
- Provider buttons without a destination URL
- Show cards without event data
- "Available" or "on sale" claims without confirmed provider status

### Never expose credentials

Do not publish:

- API keys, secret tokens, or account IDs in public HTML, CSS, JavaScript, JSON, or documentation
- Impact affiliate link parameters or program IDs in client-visible output
- Affiliate URLs as raw `<a href>` tags visible in page source (all affiliate links must go through `/api/out`)

---

## When Ticket Buttons May Appear

A ticket button (CTA) may appear only when **all three conditions** are met:

1. The artist slug is in `public/data/catalog.json` and is a known, verified artist.
2. The provider has a configured, verified `redirectUrl` in `/api/out`'s `VERIFIED_TICKET_LINKS` or a verified event record in `events.json`.
3. The link passes `/api/out` validation (not a placeholder URL, not an open redirect, destination host is allowlisted).

Artist-level buttons (pointing to a provider's artist page) are acceptable when the above conditions are met.

Event-level buttons must additionally have a reviewed local event ID, the provider's exact event identity/destination, and matching provider provenance. One provider's verification never authorizes another provider lane.

---

## Artist Pages

- Only publish artist pages for slugs in `public/data/catalog.json`.
- Unknown artist slugs must return a 404 or honest empty state, not a thin generated page.
- Artist factual summaries must come from confirmed public sources.
- Do not invent tour announcements or imply touring activity that is not confirmed.
- The "artist watchlist" framing is intentional: the page is useful even when no current ticket link exists.

---

## Event and Show Cards

- Do not publish show cards from unreviewed or unverified data.
- Event records must have a confirmed date, venue, and artist.
- Do not add `Event` or `MusicEvent` schema to any page without verified event-level data.
- If no verified events exist, show a polished empty state.

---

## Price Data

- A provider-attributed listed-price snapshot may be published only when the provider has explicit display rights and the lane passes its public/price flags, approved source, exact-event provenance, matching verified URL, timestamp, currency, and freshness checks.
- Do not publish scraped, invented, manually entered, stale, mismatched, availability, or inventory data.
- Comparisons require eligible snapshots for the same local event and currency. Label them as provider-supplied listed-price snapshots, never live inventory or final totals.
- Fees, taxes, delivery, availability, and checkout totals must be confirmed on the provider.
- Provider-specific sources and restrictions are authoritative in `docs/PROVIDER_DATA_POLICY.md`; current activation belongs in `PROJECT_STATUS.md`.

---

## Richer Event Pages (pilot owner go 2026-10-23; every live show from 2026-11-22)

Every live (not cancelled or postponed) event page carries two extra sections wherever the data exists: no tracked days or no sourced venue record means the section does not render. The ten-date pilot list was retired when the sections went to all shows (owner request 2026-11-22: "enrich all show, artist and tour pages with unique data").

- **Price range:** each displayable site's lowest and highest daily listed price since tracking began, from `provider_pricing_daily`, with site, currency and days covered, plus one "Lowest across sites" line that ends on the lowest price the page itself names. Each day of that line follows `pickLowestListed` (StubHub is before fees), StubHub figures are labelled before fees, and there is no combined line where a Vivid Seats price is not comparable (outside the US and Canada). Same currency only, isolated spikes dropped, no timing or buying advice, no fee or total claims.
- **Lowest seller:** the top price, its button and the card's "Lowest listed" line name the same seller. Outside the US and Canada that leaves Vivid Seats out when another seller has a price (owner-approved 2026-12-01), and the page says so.
- **Venue facts:** `functions/_venue-facts.js` holds door rules (bags, re-entry, payment, age) paraphrased from the venue's own page, each venue with its source URL and the date it was read. No record means nothing renders. Never add a venue from a third-party site, and re-read the source when refreshing a date.
- Commentary is templated from these numbers; there is no generated prose.
- **Artist page price data (2026-11-22):** `renderArtistPriceMovementHtml` states how many of the artist's priced dates have a recorded same-site price change in the last 30 days (lower and higher) and how many list a price on two or more sites. Counts only: no figures, no cheapest or dearest date, no ranking, no timing claim. It sits below the date board, never in the lead.

## Guides

- Guide content should answer practical, search-intent questions fans have before buying tickets.
- Guides may reference general market behaviour (e.g., "service fees typically add 20–30% to face value") if that is factual and widely documented.
- Guides may explain the approved snapshot comparison feature, but must not claim guaranteed savings, final checkout totals, availability, or data that is not actually displayed.

### Published dates are claims, and are governed like any other claim

A page's "Updated" date and a citation's "reviewed" date assert that work happened. Neither may be advanced because time passed, because a file was reformatted, or because a deploy ran.

- **Page `lastmod`** is maintained by `scripts/sync-content-provenance.mjs`, which fingerprints each static route's copy and advances the date only when that fingerprint changes. Do not hand-edit it: for a trust route edit the copy in `functions/_route-metadata.js`, for a guide edit `content/guides/<slug>.md`, then run `npm run content:provenance`. A guide's date is not written into its Markdown at all — it is held in `data/content-provenance.json` and emitted into `functions/_guide-routes.generated.js`, so automation never rewrites a file an editor is also editing. `content:provenance:check` runs in `test:mvp` and fails a commit whose published dates disagree with its copy.
- **`datePublished`** is set once, when a page first goes live, and never moves. For guides this is enforced rather than trusted: the first publication is recorded in `data/content-provenance.json` under `guide_publication`, and `npm run guides:build` fails if a guide's `date_published` ever disagrees with that record. The entry is append-only, so it survives the guide being drafted, renamed or deleted — which is also how the build knows a withdrawn guide needs a redirect.
- **A source's `last_checked` is editorial and human-only.** It means a person re-read the cited source and confirmed the guide still describes it correctly. No automation may set it.
- **A source's `linkCheckedAt` is automated and narrower.** It means only that the cited URL still resolved, and is recorded by `scripts/check-guide-source-links.mjs` in the daily audit — in `data/guide-source-link-checks.json`, never in the Markdown, so there is structurally nothing for automation to overwrite in an author's file. It renders as "link checked" precisely so it cannot be read as an editorial review. A 401/403/429 is recorded as blocked and stamps nothing — a WAF challenge is not a successful check.

Do not derive a published date from git commit dates. This repository's history was re-rooted on 2026-07-25 in a single bulk commit, so commit dates report that day for content untouched since June; a git-derived date would backdate eleven guides to a restructure that changed none of their words.

---

## SEO and Schema

- Use `index,follow` only on pages that are fully published and correctly represent real content.
- Use `noindex,follow` on 404 pages, tour pages for unverified tours, and any page that does not meet the content rules above.
- Do not create thin duplicate pages (e.g., `/artists/beyonce-tickets`, city subpages) unless they have distinct verified content.
- Legacy root-level artist URLs (`/beyonce`, `/beyonce-tickets`) redirect to canonical `/artists/beyonce` and must not be revived as canonical pages.
- Do not add BreadcrumbList, FAQPage, or Article schema to pages that do not meet the content rules.

---

## Placeholder and Development Content

Before deploying, confirm that no page contains:

- `example.com`, `localhost`, `127.0.0.1`, `placeholder`, `your-link-here`, `replace-me`, `tbd` in ticket link URLs
- "Coming soon", "Under construction", or dev-mode wording visible to users
- Internal route or function names in public-facing copy
- Fake or sample prices used during development
