# Blog and content authoring

How to write, edit, and publish the two editorial collections on Tour Ticket Compare — **blog posts** and **buying guides** — from a browser, from a text editor, or from GitHub, without touching code.

Related: [CONTENT_RULES.md](CONTENT_RULES.md) for what may be published, [../SAFE_PUBLISHING_RULES.md](../SAFE_PUBLISHING_RULES.md) for the non-negotiables, [ROUTE_INDEXABILITY_POLICY.md](ROUTE_INDEXABILITY_POLICY.md) for how the indexability gates work elsewhere on the site.

---

## The short version

- **Posts and guides are Markdown files**, in `content/blog/` and `content/guides/`. One file, one page. The filename is the URL slug.
- **Those two directories are the source of truth.** `public/data/blog-content.json`, `public/data/guides-content.json` and `functions/_guide-routes.generated.js` are generated from them and must never be hand-edited.
- **Three ways to write:** the browser editor at `/admin`, `npm run blog:new` / `npm run guides:new` locally, or GitHub's own file editor. All three produce the same Markdown file.
- **`status: draft` means the page does not exist** — no route, no sitemap entry, no `llms.txt` line, no feed item, 404 on the URL. Set `status: published` when it is ready.
- **A new post or guide has to be worth publishing.** The build refuses one without its buyer's question, what is new in it, the decision it helps with and a score of 80 or more from a named reviewer. See "Is this article worth publishing?" in [CONTENT_RULES.md](CONTENT_RULES.md).
- **Two dates you never type.** A guide's "Updated" date is derived from a fingerprint of its published copy, and a source's "link checked" date is stamped by the nightly automation. See *Dates and what they claim* below.

---

## Where content lives

| Content | Source | Edit it via |
|---|---|---|
| Blog posts | `content/blog/*.md` | `/admin`, a text editor, or GitHub |
| Topic guides | `content/guides/*.md` | `/admin`, a text editor, or GitHub |
| Artist facts | `public/data/artists.json` | The gated artist workflows, never by hand |
| Event data | `public/data/events.json` | Automation only |

Both editorial collections are on the Markdown pipeline. Artist and event data are not, and are not editable from the CMS by design — they are gated by their own verification workflows.

---

## Weekly editorial opportunities

`blog-ideas.yml` runs every Monday at 11:20 UTC and on manual dispatch. It
maintains one issue labelled `automation:blog-ideas`, with up to six ranked
recommendations. It reads committed events, artist eligibility, catalog provider
flags and the Markdown in both editorial collections. It never writes content,
ticket data, affiliate configuration or production data. An editor reviews each
idea and publishes through the existing content PR process.

Preview locally with `npm run blog:ideas`, or use
`npm run blog:ideas -- --json` for structured output. These modes do not contact
GitHub and do not have the issue's suggestion history. The scheduled
`node scripts/propose-blog-ideas.mjs --issue` uses only `GITHUB_TOKEN`, with
`contents: read` and `issues: write`; its first run creates the label and issue.
Later runs update that issue, reopening it if closed. Multiple labelled issues
or damaged history fail clearly rather than starting another report.

Discovery uses these bounded signals:

- At least two verified upcoming dates with a public on-sale in the last
  14 days or next 21 days. The sale must precede the concert; placeholder or
  ambiguous timestamps do not qualify.
- At least two upcoming dates with short explicitly named presale windows opening in the
  next 14 days, or just opened with at least two days remaining. Promotions,
  reserved/preferred tickets, long-running windows and unsafe names are excluded.
  Codes and eligibility rules are never inferred.
- At least three distinct nights at the same venue and city in the next
  90 days, each with two fresh, independently verified provider records.
- An existing artist sale article citing an exact event whose public on-sale
  passed after its last editorial update may be recommended for review and
  updating. Same-day timestamps do not establish an editorial gap.

Evidence requires an indexable, non-demoted artist, a non-held event, a checked
Ticketmaster exact-event source and verification within 30 days. Checked
comparison records additionally require matching URLs, fresh verification and
catalog public flags; production credentials, inventory and prices remain
unproven. `last_verified_at` means a recheck, so it is never treated as a new
announcement. Historical price changes and commercial analytics are not inputs.

The score weights buying intent (up to 26), timeliness (20), evidence (20),
usefulness (14), relevant internal routes (10), longevity (8) and overlap
penalties (up to −8). Scores are editorial rules, not keyword or traffic metrics.
Only scores of 70 or more qualify, with one recommendation per artist per run;
ties use the deadline and stable topic key. Fewer than six, including none, is a
valid result. The initial shortlist needs no external research; missing evidence
is listed so an editor knows what must be verified before writing.

Both published copy and drafts are checked for overlap using artist mentions,
related artists, filenames and title angles. Existing general guides are linked
as context; an artist-specific copy suppresses the new idea. This is deliberately
conservative, and an editor still checks originality. The issue retains 26 weeks
of compact topic keys plus the latest twelve titles: a repeated angle cools down
for 13 weeks, and a different angle for the same artist for four weeks. Re-runs
within the same UTC week update the same history entry. Preserve the hidden
`ttc-blog-ideas:v1` JSON block when editing the issue.

The workflow runs source/content validation and discovery/reporting tests before
updating the issue. Malformed source files, ambiguous issue identity, invalid
history or an active event corpus with no fresh trusted evidence fail the run and
leave the previous issue report unchanged. Automation health monitors this weekly
lane. Ordinary event expiry or a shortage of strong topics produces an explicit
empty shortlist. There are no AI API calls, provider lookups, D1 reads or new paid
services. Test with `npm run blog:ideas:test` (also in `test:mvp`).

## AI article drafts (manual only; automatic drafts paused)

Automatic drafts have been paused since 22 December 2026: all ten drafts the old
process produced were tour guides that repeated the artist page, and none is still
live. The process was rebuilt that day. Setting the repository Actions variable
`BLOG_DRAFT_ENABLED=true` resumes automatic runs after Weekly blog opportunities
(Monday, Thursday), at most one new draft PR in any 7 days.

`blog-draft.yml` runs `scripts/draft-blog-article.mjs`. It never publishes, marks
ready or merges anything.

1. **Should this be written?** `scripts/lib/article-questions.mjs` lists the
   questions an article may answer and decides each one for free. It refuses when
   an existing page answers the question (and names the page), when fewer
   than three visitors clicked through to a seller for the artist in 14 days (unless
   a person named the topic), or when the price record is thin or unclear.
2. **Code works out the comparisons.** The same module produces finished findings,
   a table and the limits, all from one site in one currency. Every upcoming date
   it uses is rechecked with Ticketmaster; a date that no longer matches is left
   out and the figures are worked out again.
3. **The model explains them.** It cannot use a figure that is not in the evidence,
   has no minimum length, is held to about 300 words and 12 prices or percentages
   outside the table, and may answer "reject".
4. **Checks, then a review.** `checkDraft` catches stray figures, links, filler and
   copied templates. A separate review call scores the article on the scorecard in
   [CONTENT_RULES.md](CONTENT_RULES.md) ("Is this article worth publishing?"). Each
   draft gets at most one rewrite, including a passing one with changes still to make.
   After that it is kept or rejected.

| Mode | Cost | What it does |
|---|---|---|
| `preview` | Free | Yes or no, with the reason, for the named topics or for every question across the artists visitors are clicking for |
| `trial` | Paid | Drafts and scores the named topics into the run's `blog-draft-report` artifact. No branch or PR |
| `live` | Paid | The same, and opens a draft PR for an article that passes |

Name topics as `question:artist`, up to four: `which-night:john-mayer`,
`wait-or-buy:don-omar`. The weekly blog-ideas issue is for people and no longer
chooses what the model writes. To add a question, add it to `QUESTIONS` with the
evidence it needs and the page that would already answer it.

Budget: £30 a month (owner decision 2026-11-02). Each article reserves at most
$1.50 over at most five calls, and a run stops starting articles once it has spent
that much. The constants are in `scripts/lib/blog-drafting.mjs` and every run
reports its real cost. A rejected live draft keeps its branch, so an automatic run
never pays for that topic twice.

To publish an accepted draft, read it, then on its PR branch set
`status: published` and the real date, run `npm run blog:build`,
`npm run og:build` and `npm run content:provenance`, and commit the results.
The score is an automated opinion, not approval.

Secrets: `ANTHROPIC_API_KEY`, `TICKETMASTER_API_KEY`, and the Cloudflare read token
for price history. Tests: `npm run blog:draft:test`.

## Cheapest-tickets pilot

Three posts, `/blog/how-to-get-the-cheapest-<artist>-tickets` (Metallica, Zach Bryan, Olivia Rodrigo), are a pilot approved by the owner on 2026-11-16, not a template for mass publishing. `npm run cheapest-guide:build -- --artist <slug>` renders each from `reports/cheapest-guides/<artist>/figures.json`, which holds every number, the city, venue and venue-local date of each listed date, and a note of the D1 queries behind it. `npm run test:cheapest-guide` fails if a post differs from its figures. To refresh, rerun the queries named in the file's `sql` block (stored snapshots for current prices, the daily rollup for history), update the figures and `asOf`, rebuild and run `npm run blog:build`. One post goes live per week (owner rule): the others carry `"status": "draft"` in their figures file until their week, when the figures are refreshed first and the field is removed.

The page uses Vivid Seats and TicketNetwork only (StubHub International is excluded on North American dates because of its placeholder prices), one currency, no UK or Europe comparison, and compares each site only with itself for the same show. The history section is descriptive and says it gives no best day to buy. Add a new artist only when it has finished shows with both readings and current prices on both sites.

## Automated data stories

`npm run stories:build` writes a data story from committed event data, with no
AI call, network request or price input. The only story type so far is the
yearly touring map, `/blog/where-the-big-concert-tours-are-playing-in-<year>`:
announced dates on the tours the site tracks, counted by city, venue, country
and month with the same rules as the `/tours/<year>` hub (indexable artist,
upcoming, not cancelled or postponed, venue-local year).

It writes three files:

- `content/blog/<slug>.md`: a new post is `status: draft`. A re-run keeps the
  first `date` and any `status: published` a person set, and adds `updated`, so
  monthly refreshes land on one URL and its links accumulate.
- `reports/data-stories/<slug>/figures.json`: every number in the post.
- `reports/data-stories/<slug>/press-release.md`: a quote-free release draft.
  Nothing sends or posts it; an owner decides whether and where it goes.

The publish gate in `scripts/lib/data-stories.mjs` refuses, writing nothing,
when the year has fewer than 300 shows, 30 artists or 5 countries, when the
newest recheck is over 14 days old, or when fewer than three cities or venues
have 5+ dates. `npm run stories:check` runs the gate alone. Run
`npm run blog:build` after a refresh. Tests: `npm run test:data-stories`.

`npm run stories:build -- --story price-moves` writes
`/blog/how-resale-ticket-prices-moved-this-month`: for each site with a
listed-price lane (Vivid Seats, TicketNetwork, StubHub International), how many
upcoming dates its lowest listed price is lower, higher or within 2% of the
figure about 30 days earlier, from the daily rollup in production D1 (via
wrangler and `CLOUDFLARE_API_TOKEN`, or `--rows <file.json>` with a saved
query result). It prints counts only, never a price; each count compares one
date with itself on one site; sites are listed in a fixed order and never
compared. A site needs 50+ dates across 10+ artists to appear, and no site
clearing that writes nothing. It has no press release.

`npm run stories:build -- --story city-prices` writes
`/blog/same-tour-different-city-ticket-prices`: for the 10 tours with the most
priced cities (one tour per artist), one site's lowest listed snapshot for the next date in each
city, with its capture time. It reads the current `provider_pricing_cache`
rows (D1 or `--rows`) and runs them through `attachApprovedMarketplacePrices`
with the `wrangler.toml` flags, so only figures a CTA button would print can
appear, and drops any snapshot over 72 hours old. Each site's tracking setup
lives in dashboard secrets, so the build also reads production's
`/api/shows` `providerAvailability` (or `--availability <file.json>`) and
drops any site whose buttons are not rendering; with no answer it refuses.
Gaps round down, so a 1.95× gap reads 1.9×. Each tour uses one site (the
one pricing the most cities, ties in fixed order), one currency and its main
country; sites are never compared, and a city never takes a minimum across its
dates. A tour needs 8+ priced cities and the story needs 5 such tours. Printed
figures rely on the providers' off-site grant and its cross-city scope
([PROVIDER_DATA_POLICY.md](PROVIDER_DATA_POLICY.md), "Off-site use" and "One
site, across cities, in a data story").

`npm run stories:build -- --story tour-league` writes
`/blog/which-us-tours-have-the-highest-ticket-prices` (owner decision
2026-11-02, [PROVIDER_DATA_POLICY.md](PROVIDER_DATA_POLICY.md), "Relaxed
data-story rules"): US tours ranked by the median of each date's lowest listed
price across the three price sites, from the daily rollup in D1 (`--rows` for a
saved result). Logic is in `scripts/lib/tour-league.mjs`: US dollars only,
dates at least 7 days away, readings no older than 3 days, prices under $10 and
prices far below the other sites dropped, 6+ dates per tour and 12+ tours.
It prints the middle half of each tour's dates, the tour count and the date
count. It is a snapshot, not a forecast. Run it from the `Tour league story`
workflow (dispatch only; opens a draft PR, never auto-merged).

`npm run stories:build -- --story price-index` writes the monthly
`/blog/tour-price-index-<month>-<year>` (US Tour Price Index; each edition has its own permanent page and a published one is never rewritten). It reads the league's per-date
figure (`scripts/lib/price-index.mjs`) at two readings 30 days apart, keeps only
dates priced at both, and reports the typical lowest listed price, the typical
change per date and the lower/higher/same counts, USD as listed, never
converted. Gate: 12+ tours with 6+ matched dates, 500+ matched dates, no tour
over 10%. A same-sites check repeats the comparison using only sites priced at both readings. No site-versus-site claim, fee-inclusive claim or forecast. `--rows`
and `--base-rows` replay saved results. Run it from the `US Tour Price Index`
workflow (dispatch only; opens a draft PR, never auto-merged). Re-run on the
publish day: the figures must be from that week.

`npm run index-hub:build` writes the lasting page `/blog/us-tour-price-index`, its
SVG charts (`public/downloads/charts/`) and two CSV downloads (by month, by tour)
from the `figures.json` of every **published** edition: no database, no new
numbers, summary figures only (never listings, per-date prices or history).
`index-hub:check` runs in CI. After an edition is published, re-run the build and
commit its output in the same PR; the edition pages themselves are still never rewritten.

### Data & Insights engine: artist city research

`npm run stories:build -- --story artist-cities --artist <slug>` is the first
research type of the Data & Insights engine. It takes one artist's tour and
sets its cities side by side on one site (plus an optional labelled second table for one other site, in date order and unranked, when it prices 3+ of the same cities), from the same gated figures as
city-prices (`gatherPriceLanes` and `chooseTourMarket` in
`scripts/lib/data-stories.mjs`), and writes these under a stable slug,
`/blog/<artist>-tour-ticket-prices-by-city`:

- `content/blog/<slug>.md`: a draft post (a new one stays a draft until it meets the editorial standard, since 2026-12-22; one already live stays live) with the city table (every city up to
  20, else the ten lowest and ten highest), method, coverage and the shared
  price disclosure. Each city links to its artist-city page, and the post links
  the artist's price guide.
- `reports/data-stories/<slug>/figures.json`: every number.
- A PR package, written only with `--pr-package-dir <dir>` and never into the
  repository: headline, key finding, quotable facts, city story angles that
  each cite their row, method and limits, media categories (never names or
  contacts) and an unticked owner approval list. It is internal working copy,
  and nothing sends it.
- `reports/data-stories/<slug>/chart.svg`: a shareable bar chart that carries
  the site, capture dates and caveat.

The pipeline is data (D1 cache rows, `events.json`) → display gate and age cap →
market choice (one site, one country, one currency) → coverage count against the
tour's own cities → gate → post, package and chart. The gate in
`scripts/lib/artist-city-research.mjs` refuses, writing nothing, when fewer than
8 cities are priced, when under half the tour's cities in that country are
priced, or when the artist page is not indexable. Unpriced cities and other
countries' dates are listed in the post, not hidden. To add another artist run
the command with its slug; a new research type reuses the same gated inputs and
adds its own builder, gate and renderers. Tests: `npm run test:artist-city-research`.

The owner approved publishing single-artist reports on 2026-10-23, under the
same conditions as city-prices and the coverage gate above
([PROVIDER_DATA_POLICY.md](PROVIDER_DATA_POLICY.md), "Single-artist city
report"). The scheduled workflow builds with `--publish` (owner decision 2026-11-02), so a report that passes the gate is published; a run by hand without the flag still writes a draft.
Ranking dates inside one city is not covered and needs its own decision.

Out of scope by policy: prices outside the city-prices and artist-cities stories, cross-site comparisons
([PROVIDER_DATA_POLICY.md](PROVIDER_DATA_POLICY.md)), price-timing claims until
the evidence thresholds are met (the one met so far, final-week moves at US
shows, is in PROVIDER_DATA_POLICY.md), presale window counts (Ticketmaster's lists mix
VIP packages and card offers), and any claim about the whole concert market.

## Writing a post

### Front matter

Every post opens with a YAML block between `---` fences.

```yaml
---
title: Why ticket fees appear so late in checkout
seo_title: Why fees appear late
description: A full sentence, 50-160 characters, written for the search result snippet under the link.
summary: One or two sentences, shown on the blog index card and as the lead paragraph at the top of the post.
date: 2026-08-14
updated: 2026-09-02
status: published
tags:
  - ticket-prices
related_guides:
  - concert-ticket-fees-explained
related_artists:
  - harry-styles
sources:
  - label: Provider fee schedule
    url: https://example.com/fees
---
```

| Key | Required | Notes |
|---|---|---|
| `title` | yes | The page H1. Under 70 characters. |
| `description` | yes | Search snippet. 50-160 characters, enforced. |
| `summary` | yes | Index card text and the page's lead paragraph. |
| `date` | yes | `YYYY-MM-DD`. Publication date. |
| `seo_title` | no | Shorter browser-tab and search title. ` \| Tour Ticket Compare` is appended, so keep this to 40 characters. Defaults to `title`. |
| `updated` | no | `YYYY-MM-DD`, not earlier than `date`. Only move it when a published post's facts or guidance change. Adding or rewording internal links, navigation or a cross-link paragraph is not a revision and leaves it alone (Google treats a date moved without a substantial change as false freshness). |
| `status` | no | `published` or `draft`. Defaults to `published`; the `/admin` editor and `npm run blog:new` default to `draft`. |
| `tags` | no | Lowercase hyphenated slugs. |
| `author` | no | Defaults to `Tour Ticket Compare`, and the build rejects any other value: bylines credit the site (see `docs/CONTENT_RULES.md` → Voice and Attribution). The BlogPosting `author` is the Organization node, and the page adds "Published by Ollie Taylor, founder" (no `editor`, since he has not read every post). |
| `related_guides` | no | Guide slugs without the `/guides/` prefix. Must exist. Each guide named here also links back to the post, under "From the blog" (newest three posts per guide). |
| `related_artists` | no | Artist slugs. Must exist in `public/data/artists.json`. Each artist named here also links back to the post from its artist page (newest three posts per artist). The first three named artists that are indexable and have upcoming shows also get a ticket-routes panel above the post body (date board, price guide when live, next indexable city pages; links only, no prices). |
| `sources` | no | `label` + https `url` pairs. Rendered as a Sources section and as schema citations. |

### Body

Plain Markdown below the front matter.

- Text before the first heading becomes the intro paragraph.
- `## ` opens a section, `### ` opens a subsection.
- **Do not use a single `#`** — the title is already the page H1, and the build rejects it.
- `**bold**`, `*italic*`, `- ` bullet lists, and `|` tables are supported.
- Links must be site paths (`/guides/...`, `/artists/...`, `/blog/...`, `/about`) or `https://` URLs.
  - Guide, artist, blog-post and blog-tag targets are **resolved** at build time, so a typo fails the build instead of shipping a dead link. A published post may not link to a draft.
  - City and venue targets (`/cities/...`, `/venues/...`) are **shape-checked only**. Those routes are calendar-dependent — they drop below their threshold as dates pass and then 301 to a sensible parent — so resolving them would make the build fail on ordinary event expiry. Prefer linking to the artist page.
- Images are not supported by the renderer and are rejected by the build.

---

## Writing a guide

Guides live in `content/guides/`. Same file shape as a post, different front matter.

```yaml
---
title: How to Compare Event Ticket Prices
h1: How to Compare Event Ticket Prices
description: A full sentence, 50-160 characters, written for the search result snippet.
status: published
date_published: 2026-07-14
sources:
  - name: Rule on Unfair or Deceptive Fees
    publisher: US Federal Trade Commission
    url: https://www.ftc.gov/business-guidance/resources/rule-unfair-or-deceptive-fees-frequently-asked-questions
    last_checked: 2026-07-14
howto:
  name: How to Compare Event Ticket Prices
  description: A practical method for comparing live-event ticket totals.
  steps:
    - name: Match the exact event
      text: Confirm event name, date, venue, city, and session on every listing.
---
```

| Key | Required | Notes |
|---|---|---|
| `title` | yes | The search-result headline. ` \| Tour Ticket Compare` is appended automatically when the two fit in 60 characters, so leave the suffix off. |
| `h1` | yes | The heading on the page and the link text everywhere the guide is listed. Under 70 characters. |
| `description` | yes | Search snippet and page lead. 50-160 characters, enforced. |
| `status` | no | `published` or `draft`. Defaults to `draft`. |
| `date_published` | to publish | `YYYY-MM-DD`. Optional while a guide has never been published; required to publish, and fixed for good once it has. |
| `sources` | 2+ to publish | `name`, `publisher`, https `url`, and `last_checked`. |
| `comparison_providers` | no | Exactly two approved ticket sites (`ticketmaster`, `seatgeek`, `vivid-seats`, `ticketnetwork`, `ticket-liquidator`, `stubhub-international`). Adds a block of up to eight upcoming dates, one per artist, with a checked event link on both sites, each behind the same gate as that site's event-card button. Use it on a guide that compares those two sites. |
| `howto` | no | `name`, `description`, and `steps` of `name`/`text`. Published as HowTo structured data, so only for a guide that genuinely walks through steps the page covers. |

Body rules match the blog's: prose before the first heading becomes the intro, `##` opens a section, a single `#` is rejected, images are rejected, links must be site paths or https URLs. A published guide additionally needs a `## FAQ` section written as `**bold questions**` followed by plain answers — the router turns it into the page's FAQPage structured data.

Guide links to `/guides/…`, `/artists/…` and `/blog/…` are resolved at build time. Any other site path must be in the fixed list `INTERNAL_LINK_EXACT` in `scripts/build-guide-content.mjs` (for example `/compare-concert-ticket-prices`, `/on-sale`, `/currency-converter`). Add a new top-level route there before a guide can link to it.

A guide about a specific ticket site should carry the site's name in its slug (`ticketmaster`, `seatgeek`, `vivid-seats`, `stubhub`, `ticketnetwork` or `stubhub-international`). The router then lists it in the "More on <site>" block of every other guide about that site, and lists theirs on it. `docs/ARCHITECTURE.md` → Derived cross-links has the details.

### Dates and what they claim

Four dates appear around a guide and only two of them are yours to type.

| Date | Who sets it | What it claims |
|---|---|---|
| `date_published` | you, once | The day the guide first went live. Recorded in `data/content-provenance.json` at first publication and immutable afterwards — the build fails if the file and the ledger disagree. |
| "Updated" (`lastmod`) | `npm run content:provenance` | Derived from a fingerprint of the published copy. It moves when the words move, and never because a file was touched, a dependency bumped, or a link was re-checked. Nobody types it, and it is not a CMS field. |
| `last_checked` on a source | you | A person re-read that source and confirmed the guide still describes it correctly. Move it when you have actually re-read the page. |
| "link checked" on a source | the nightly audit | Only that the URL still resolved. Stored in `data/guide-source-link-checks.json`, never in the Markdown, and labelled differently on the page precisely so an automated 200 cannot read as an editorial review. |

### Withdrawing a guide

A published guide is a live URL. Setting it back to `draft`, renaming its file, or deleting it would 404 that URL, so the build refuses all three unless `OLD_GUIDE_REDIRECTS` in `functions/_route-metadata.js` carries an entry sending the old path to a published guide. That is a deliberate code change, outside the CMS — which is also why the Guides collection has its delete button switched off.

`/guides/how-to-compare-concert-ticket-prices` is a further exception: the router keeps a standalone copy of its metadata as a render fallback, so it cannot be drafted, renamed or deleted at all.

## Publishing

### From the browser (`/admin`)

1. Go to `https://admin.tourticketcompare.com/admin` and sign in with GitHub. (The editor is not served from the apex — see the setup section for why.)
2. Write the post. The form mirrors the front matter above, with a Markdown editor for the body.
3. Save. The editor commits the Markdown file to `main`.
4. `content-build.yml` compiles it, refreshes provenance, runs the full validation suite, proves the diff touches nothing but its four generated files, and commits them. Cloudflare deploys that commit.

The page is live a few minutes after you save — the compile step is what makes it appear, not the save itself. If validation fails nothing is committed: the Markdown sits on `main` and the site keeps serving the last good build, with the failure on the Actions run.

### From a text editor

```bash
npm run blog:new -- "Why ticket fees appear so late"   # scaffolds a draft post
npm run guides:new -- "How to check a resale listing"  # scaffolds a draft guide

# write it, then set status: published (and date_published, for a guide)
npm run blog:build && npm run guides:build             # compile
npm run content:provenance                             # derive the Updated date
npm run test:mvp                                       # full validation
git add content public/data data functions/_guide-routes.generated.js && git commit && git push
```

### From GitHub directly

Create or edit a file under `content/blog/` or `content/guides/` in GitHub's web editor and commit to `main`. `content-build.yml` does the rest.

---

## What the build enforces

`npm run blog:build` refuses to write anything if a post breaks a rule. It checks:

- Required front-matter keys are present, and no unknown key is silently ignored.
- Title, search-title, and description lengths fit their search-result budgets.
- Dates are valid ISO dates and `updated` is not before `date`.
- Every `related_guides`, `related_artists`, and guide/artist/blog body link resolves to a real page, and no published post links to a draft. City and venue links are shape-checked only (see above).
- No embedded images.
- No claim the site cannot support — a blanket cheapest/lowest/best-price promise or price guarantee ("cheapest tickets anywhere", "we find the cheapest", "best price guarantee"; `UNSUPPORTED_CHEAPEST_CLAIM` in `functions/_price-wording.js`), `guaranteed availability`, `sold out`, `selling fast`, and similar. "Cheapest", "lowest price", "best price" and "best deal" are allowed where they describe compared listed prices or what the reader is looking for (SAFE_PUBLISHING_RULES.md → Price Display, owner decision 2026-10-30). This is a blunt check on purpose. If it fires on a sentence that was actually fine, rephrase rather than working around it.

`npm run blog:check` (wired into `npm run test:mvp` and PR validation) fails if `public/data/blog-content.json` does not match `content/blog/` — the same staleness guard the event data has.

---

## Indexability

Gates live in `functions/_blog.js` and are shared by the router, sitemap, `llms.txt`, and the RSS feed, so a page cannot disagree with the sitemap about whether it should be indexed.

| Route | Renders when | Indexed when |
|---|---|---|
| `/blog` | always | at least one indexable post exists |
| `/blog/<slug>` | the post is `published` | the body is 300+ words |
| `/blog/tags/<tag>` | at least one published post carries the tag | two or more **indexable** posts carry it |

A post or tag page below its threshold still returns 200 with a self-referencing canonical and stays linked — it is `noindex,follow`, not hidden. It enters the index automatically once it clears the bar. This mirrors how single-date artist-city pages are handled.

`/blog/rss.xml` carries the same posts the sitemap does. Drafts and thin posts are excluded from both.

---

## Setting up the `/admin` editor (one-time, owner)

The editor runs on **its own hostname**, `admin.tourticketcompare.com`, not on the apex. That is a security boundary, not cosmetics.

Sveltia persists the signed-in account — **including the GitHub access token** — in `localStorage` under `sveltia-cms.user` (`WM.set` in the vendored bundle is a `localStorage` wrapper; the bundle has no `sessionStorage` path). `localStorage` is shared by every page on an origin, and the apex serves the public site with Google Tag Manager and Analytics on it. An editor on the apex would put a repository-write credential within reach of any third-party tag or any XSS anywhere on the site — and a push to `main` auto-deploys. A separate hostname gives the editor its own storage partition.

Two rules keep the origins apart, both enforced in `functions/_middleware.js` and asserted by the smoke suite:

- The admin host serves **nothing** except `/admin`, `/admin/*` and `/api/admin/*`. Every other path 301s to the apex, so no public page — and therefore no analytics or tag-manager script — ever runs on that origin. It also serves its own `robots.txt` with `Disallow: /`.
- No other host serves the editor. `/admin` and `/api/admin/*` return 404 on the apex, on preview hosts, and on `*.pages.dev`.

The token scope is `public_repo` rather than `repo`, so even a leaked token cannot reach private repositories. If this repository is ever made private that must change to `repo`, and the storage question should be revisited first.

### Steps

1. **Add the hostname to the Cloudflare Pages project.** Pages → `tourticketcompare` → *Custom domains* → *Set up a custom domain* → `admin.tourticketcompare.com`. Cloudflare adds the DNS record for you when the zone is on Cloudflare. It is the same Pages project — there is nothing extra to deploy.
2. **Create a GitHub OAuth App** at <https://github.com/settings/developers> → *New OAuth App*.
   - Application name: anything, e.g. `Tour Ticket Compare content editor`
   - Homepage URL: `https://admin.tourticketcompare.com`
   - **Authorization callback URL: `https://admin.tourticketcompare.com/api/admin/callback`** — this must match exactly.
3. **Generate a client secret** and copy both values.
4. **Add two secrets in the Cloudflare Pages dashboard** (Settings → Environment variables → Production, *encrypted*):
   - `GITHUB_OAUTH_CLIENT_ID`
   - `GITHUB_OAUTH_CLIENT_SECRET`
5. Redeploy (any push to `main` will do) and open `https://admin.tourticketcompare.com/admin`.

Until step 4 is done, the editor loads but signing in returns a 503 explaining exactly what is missing. That is deliberate: it fails closed.

### How access works

The editor holds no site credential. Signing in issues a token against **your own** GitHub account, so the ability to publish is exactly your write access to the repository. Revoking a person's repository access revokes their ability to publish, with nothing to clean up here.

- `/admin` is `noindex`, disallowed by the admin origin's `robots.txt`, and serves its own tightened Content-Security-Policy.
- `/api/admin/auth` runs **only** on the admin host, so a token can never be issued against the apex or a preview origin.
- The OAuth `state` is a random 256-bit value in an HttpOnly, `Secure`, `SameSite=Lax` cookie, checked and burned on callback.
- The client secret is used only in a server-to-server exchange and never reaches the browser.
- The access token is passed to the editor window and never stored, logged, or written to D1 by this site's own code.
- `font-src` allows `cdn.jsdelivr.net`: the bundle loads Material Symbols from there, and an icon font that fails to load leaves every icon button rendering its ligature name as text. A font cannot execute; no third-party *script* origin is permitted.

### Updating the editor

```bash
curl -sSL -o public/admin/sveltia-cms.js https://unpkg.com/@sveltia/cms@<version>/dist/sveltia-cms.js
```

Strip the trailing `//# sourceMappingURL=` line, then load `/admin` and confirm sign-in and a test save still work before committing. The vendored copy is pinned deliberately: nothing auto-updates a bundle that can commit to the repository.

---

## Commands

```bash
npm run blog:new -- "Post title"    # scaffold content/blog/<slug>.md as a draft
npm run blog:build                  # compile content/blog -> public/data/blog-content.json
npm run blog:check                  # fail if the generated file is stale (CI guard)
npm run blog:self-test              # unit-test the parser and validators

npm run guides:new -- "Guide title" # scaffold content/guides/<slug>.md as a draft
npm run guides:build                # compile content/guides -> guides-content.json + the route module
npm run guides:check                # fail if either generated file is stale (CI guard)
npm run guides:self-test            # unit-test the validators, the ledger and the emitters
npm run guides:validate             # route/content/redirect/sitemap/llms.txt drift check

npm run content:provenance          # derive every page's Updated date from its copy
npm run content:cms-contract        # every persisted key has a CMS field, and every file round-trips
npm run test:mvp                    # full validation suite (includes all of the above)
```
