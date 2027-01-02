# Safe Publishing Rules

Non-negotiable rules for TourTicketCompare. Violating these compromises the site's integrity or affiliate agreements.

See [docs/CONTENT_RULES.md](docs/CONTENT_RULES.md) and [docs/PROVIDER_DATA_POLICY.md](docs/PROVIDER_DATA_POLICY.md) for full detail and provider-specific policy.

---

## Sanctioned automated writers

Index of every automation permitted to write **to this repository** without a
human merge. It is a map to the binding prose below, which is unchanged and
remains authoritative — each row's full conditions live in the section named in
its last column. Any other repository write needs a human to merge it.

**Repository writers only.** Provider price snapshots are written straight to
production D1 by three scheduled workflows — `seatgeek-price-snapshots.yml`,
`vividseats-price-snapshots.yml` and
`impact-marketplace-price-snapshots.yml` — with no merge and no commit, so they
are outside this index by construction. Those rows can reach a public page, and
their rules are Price Display and Provider Rights and Catalog Metadata below,
not this table.

**A. Event auto-publish paths.** These five, and only these five, may publish
event data. Since 2026-09-11 they all land the same way — a branch and a PR the
run squash-merges itself. That shape came from a repository ruleset requiring
the `test-mvp` status check on whatever commit is published, which a commit
built on a runner carries none of. Ruleset `20115269` is active again, with
`test-mvp` required and no bypass actors (connected read 2026-10-14). The
PR shape makes the merge conditional on a verdict GitHub can read (see [DEPLOYMENT.md → Repository write capability](docs/DEPLOYMENT.md#repository-write-capability)).
What every path shares is two gates: data checks in the same job on exactly the
content it is about to publish (`npm run validate:pre-publish`: production
events, partitions, provider rules and patch whitespace; `content-build.yml` runs
`test:content` and its own schema and surface checks), and then the full
`test:mvp` suite as a `test-mvp` check earned on that exact PR head before the
merge. **Both are mandatory regardless of what
the branch itself enforces.** A lane may not publish on the strength of branch
enforcement, and may not skip either gate because enforcement is off. The rest of each path's gate differs — event and
partition validation, `git diff --check`, an apply-with-rollback — so read the
per-path prose for the authoritative list rather than assuming a common set; two
paths do not run `git diff --check` at all. A failed or withheld merge leaves
the PR open for a human, fails the run, and is never forced.

| Path | Workflow | May write | How it lands | Detail in |
| --- | --- | --- | --- | --- |
| New-show discovery | `tm-new-shows-pr.yml` | new shows of registry-verified, `sync_enabled` artists, with their named presale windows (`presales`) | auto-merged PR | Artist Page Publishing |
| Nightly lossless field-sync | `nightly-data-sync.yml` | date/time, venue/city, `event_name`, canonical TM URL, named presale windows (`presales`), `verification_status` `needs_recheck` → `machine_high_confidence` on a confirmed canonical link, on events that already exist | auto-merged PR | Discovery, Enrichment, and Rendering |
| SeatGeek CTA sync | `seatgeek-cta-sync.yml` | event-level `seatgeek_url` + verified `provider_links.seatgeek` provenance | auto-merged PR | Artist Page Publishing |
| Vivid Seats CTA sync | `vividseats-cta-sync.yml` | event-level `vividseats_url` + `provider_links.vivid-seats` | auto-merged PR | Discovery, Enrichment, and Rendering |
| Shared Impact marketplace sync | `impact-marketplace-provider-sync.yml` | campaign-isolated exact-event links for TicketNetwork, Ticket Liquidator, StubHub International | auto-merged PR | Discovery, Enrichment, and Rendering |

**B. Machine-owned generated writes.** Not event data and not a discovery path.
Each asserts its own diff allowlist before committing and earns `test-mvp` on
the exact PR head after the in-job checks. (The status-figures job writes
`PROJECT_STATUS.md` alone, so its in-job gate is `docs:check`, `status:validate:strict`
and `git diff --check`; its full `test:mvp` runs as the required PR check — owner decision pending 2026-11-22.) Status figures and generated
content squash-merge that PR. Verification dates integrate the validated PR
head through a protected, non-forced fast-forward: its sole parent must be the
audited source commit, so GitHub rejects integration if main advances. No new
commit is constructed, checks and protections remain enforced, and GitHub must
confirm the PR as merged. Invalidated audit PRs are closed for fresh scheduled
evidence; other failed publishing PRs remain for human review. The field/file
scope of these writers is unchanged. Ownership here is by
**field or region, not by file**: `public/data/artists.json` and
`PROJECT_STATUS.md` are human-authored documents that these writers touch in
narrowly defined places — a timestamp field, a `<!-- generated:… -->` block —
and everything else in them stays human. Treating the whole file as generated
would put real editorial content at risk of being overwritten.

| Writer | Workflow (job) | May write | Detail in |
| --- | --- | --- | --- |
| Verification dates + guide-source link record | `daily-audit.yml` (`verification-dates`) | one commit: `last_verified_at` fields in `artists.json`, `data/guide-source-link-checks.json`, the rebuilt `guides-content.json`, and the generated blocks of `PROJECT_STATUS.md` | Discovery, Enrichment, and Rendering |
| Status figures | `daily-audit.yml` (`status-figures`) | the generated blocks of `PROJECT_STATUS.md` only — never its human prose or notes | Discovery, Enrichment, and Rendering |
| Generated content | `content-build.yml` | exactly four generated files, never `content/**` | Discovery, Enrichment, and Rendering |
| Price-guide approvals (owner-approved 2026-10-17) | `price-guide-candidates.yml` | appends slugs to `PRICE_GUIDE_ARTISTS` in `functions/_price-guides.js` via `price-guides:propose --apply`, only for artists whose guide would be indexed today under the unchanged guide gate, plus their regenerated OG cards; never the gate, the template or any data file | Schema and SEO |

**C. Display-only exception.** `MusicEvent` `offers` behind
`SCHEMA_OFFERS_ENABLED` is a schema/display exception, **not** an automation
path. When the flag is on it *does* emit public JSON-LD — that is the point of
it — but it writes no source data and publishes no record: it mirrors, at render
time, a price the page already shows under the same gate. It does not extend
group A. See Schema and SEO.

**Shows sold only by SeatGeek (owner decision 2026-12-29).** `seatgeek-cta-sync.yml` may add a date for an artist we already cover when SeatGeek's API marks the show as one it sells for the venue (`is_open`) and a complete Ticketmaster read does not list that date. Every fact is SeatGeek's own, the link is plain, and no price is taken. A row may carry `official_seller: "seatgeek"` only then, or when Ticketmaster's own record links to SeatGeek. These `sg-` rows never reach the AI price lookup: SeatGeek's API terms bar AI applications.

**D. Artist auto-promote (owner-approved 2026-09-23; off by default).**
`auto-promote.yml` → `scripts/auto-promote.mjs` may create an artist shell and
promote it in one auto-merged PR, only while the repo variable
`AUTOPROMOTE_ENABLED` is `"true"` and `AUTOPUBLISH_ENABLED` is not `"false"`
(both re-read before the merge). Every candidate must pass criteria D1–D5 in
`BACKLOG.md`, plus D6 (at least one real listed price on our TicketNetwork or StubHub International Impact catalog feeds, never relaxed; owner decisions 2026-12-15 and 2026-12-18), on identities re-captured from the Ticketmaster and SeatGeek APIs
in the same job, including Ticketmaster classifying it as music and not as a
tribute act; any failure leaves it a proposal in the
`automation:roster-candidates` issue, never retried on looser criteria. **Owner requests (owner-approved 2026-09-24):** an artist the owner names in `data/artist-requests.json` is screened with the volume thresholds D3 and D4 relaxed to one upcoming date on either provider — the owner's naming is the judgement they stand in for — and nothing else relaxed: identity (D1), the denylist, collision pattern and music classification (D2), artist-page liveness and the title checks (D5) still hold, and the same daily and weekly caps apply. At most
1 artist a day and 3 in a rolling week from 2026-12-20 (owner quality checklist 2026-12-19, review 2027-01-15; 2 and 10 from 2026-12-17; earlier caps were 3 and 21, 8 and 56, 6 and 40, and 5 and 20). **Major tours sit outside that limit (owner decision 2026-12-29: "we shouldn't be missing major tours like this, regardless of our three a week limit").** The owner lifted the limit; the definition of "major" is the project coordinator's working one: a headline tour with any US stadium date, or with arena and stadium dates scoring 10 or more (arena 1, stadium 2). Such a tour is published as soon as it passes the screen, up to 10 a run, and uses none of the three slots. A US stadium date also stands in for the volume thresholds D3 and D4, as an owner request does. Nothing else is relaxed. Shell copy is a template that states
only the name and Ticketmaster's verbatim genre — no biography, no invented
fact. The record is marked `promotion_source: "auto"` and is indexable only
while it has 3 or more upcoming dates. The job ingests the new artists' dates
before it ends, may change `functions/api/out.js` only by appending
`VERIFIED_TICKET_LINKS` entries (any other change withholds the merge), and
merges only after `validate:pre-publish` passes in-job and `test-mvp` passes on
the PR head. The rollback sensor (`autopublish-health.yml`) demotes on denylist, a
dead link or a duplicate title; the owner reviews every merge in the daily
`automation:autopublish-digest` issue. None of the non-negotiables loosen:
never invent data, never scrape, no client-side credentials, the `/api/out`
contract and Impact wrapping, no price or availability claim without a source.

**Not sanctioned:** `work-queue-repair.yml`, the maintenance loop's Stage 3
worker, is PR-only by design — never a direct commit: it may push one
branch and open one pull request regenerating an artefact already on the
machine-owned list in group B, or verifying an `event_needs_provider_url`
batch through the existing SeatGeek API verifier. The latter is limited to
positive exact-event matches for at most 20 explicit event IDs of one
registry-verified artist: only `seatgeek_url`, `provider_links.seatgeek`, that
artist's partition and generated status figures may change. Field and file
guards, production event/partition validation, `test:providers`, `test:mvp`
and the exact-head check are required. Unmatched events stay unresolved;
`tour_name`, `verification_status`, Ticketmaster and other providers stay
untouched. It stops at a human-reviewed PR. It holds no merge call at
all, so it is not a writer this index governs — the human who merges its pull
request is. Widening it into an auto-merge path is Stage 4 in
[BACKLOG.md](BACKLOG.md), which is unbuilt and needs owner approval and a row in
group B before any of it lands.

---

## Data Integrity

- **Never invent** tours, artists, events, dates, venues, prices, availability, providers, or partner relationships.
- **Never scrape** ticket providers or unofficial sources.
- Accepted verification sources: official artist/venue websites, verified social accounts, Ticketmaster artist pages, Billboard/Pollstar/Variety. Wikipedia alone is not sufficient; AI-generated data is not a source.

## Ticket CTAs

An artist-level "Buy tickets" button may appear only when the artist exists in `public/data/catalog.json`, the provider destination is present in `VERIFIED_TICKET_LINKS`, and the configured redirect passes the provider allowlist and placeholder checks.

An event-level button additionally requires a reviewed event record, a provider-specific destination with publishable verification/provenance, strict provider URL validation, and the required runtime provider configuration. `verification_status` remains provenance metadata, not a human-review gate: a stored Ticketmaster destination is eligible when the runtime host, protocol, event-ID, and redirect checks pass. Impact marketplace lanes still require their own verified provenance; SeatGeek and Vivid Seats retain their existing event-link fallback.

If any applicable condition is unmet, show the watchlist / empty state. No placeholder or dead-end links as real CTAs.

## Artist Page Publishing

Artist pages may exist in `indexing_status: "review_required"` with no CTAs. This is the safe default for new artists.

Pages become indexable and conversion-led only after completing the phase gates in [.claude/skills/artist-onboarding/SKILL.md](.claude/skills/artist-onboarding/SKILL.md). Do not set `indexing_status: "indexable_with_substantial_content"` without human browser verification of the live ticket URL.

**New artists are never auto-published outside path D** (auto-promote, above, off unless `AUTOPROMOTE_ENABLED` is `"true"`). Otherwise discovery tooling may only *propose* new artists for human review. Promotion to indexable, and any `VERIFIED_TICKET_LINKS` / `/api/out` entry, require a human to verify the live ticket URL in a browser and to follow the phase gates. New-artist onboarding is no longer parked (lifted 2026-06-10), but every artist must still pass these gates — start from a `review_required` shell per `.claude/skills/artist-onboarding/SKILL.md`.

**New events — sanctioned path A, new-show discovery (owner-approved 2026-07-07).** The Ticketmaster new-show loop, scheduled daily (a second 16:20 pass, added 2026-10-02, was dropped 2026-11-23 because it could not run), (`.github/workflows/tm-new-shows-pr.yml` → `scripts/sync-tm-events-write-pr.mjs --write-pr --auto-merge`) may squash-merge its own PR for **new shows of registry-verified, `sync_enabled` artists only**, and only after its data checks (apply-artists validate-with-rollback, `validate:pre-publish`) have passed in the same job and `test-mvp` has passed on the PR head, on exactly the proposed content. Withheld/risky rows are never written, `tour_name` is set only from a strict `Artist: X Tour` / `Artist - X Tour` Ticketmaster listing title with no extra billing (owner-approved 2026-11-21; otherwise blank), and a failed merge leaves the PR open for a human — it is never forced. Event URL safety is enforced at render and redirect time rather than by a manual status flip. Since 2026-09-23 (owner-approved, auto-ingest PR 5) it may also publish an `offsale` date whose Ticketmaster `sales.public.startDateTime` is still in the future, as status `announced` with that value carried verbatim in `public_onsale_at`; until that time passes the card renders no Ticketmaster CTA and states "Public on-sale <time> per Ticketmaster." **Owner-approved 2026-10-09:** it may also publish a date Ticketmaster reports `rescheduled`, as `on-sale` with the record's current date (cancelled and postponed stay withheld). **Owner-approved 2026-09-24:** resale lanes carrying their own verified exact-event provenance may still render (with their gated snapshots) before the public on-sale, labelled as resale listings; a pre-on-sale date with no such lane renders no button.

**SeatGeek event CTAs — sanctioned path A, SeatGeek CTA sync (owner-approved 2026-07-07).** The nightly SeatGeek CTA sync (`.github/workflows/seatgeek-cta-sync.yml`) may squash-merge its own PR containing only: high-confidence event-level `seatgeek_url` additions for Ticketmaster-verified events and, since 2026-10-06 (owner-approved), `machine_high_confidence` events that carry a Ticketmaster identity (source, event id, https storefront URL); and, since 2026-10-25 (owner-approved), `needs_recheck` events that keep their Ticketmaster source and event id (`scripts/enrich-seatgeek-events.mjs`, unchanged match criteria), and `provider_links.seatgeek` verified provenance written by `scripts/verify-seatgeek-events.mjs` after confirming the exact event against the SeatGeek API record for the **registry-verified `seatgeek_performer_id`** (UTC-instant match ±3h, city and venue match, event-URL shape; date-only/timezone-ambiguous rows are skipped). A checked event destination or independently verified SeatGeek provenance can publish the SeatGeek CTA on a `needs_recheck` event; the status tracks Ticketmaster provenance and no longer blocks a stored destination. The same loop self-heals only in the safe direction and only on positive evidence (a URL is corrected or cleared solely after a confirmed-gone/confirmed-mismatch API record plus a successful zero-candidate discovery query; ambiguous matches are reported, never guessed; transient API failures leave data untouched and auth failures abort the run with no writes) and merges only after `validate:pre-publish` passes in-job and `test-mvp` passes on the PR head, on exactly the proposed content. It never touches `verification_status`, Ticketmaster links, `tour_name`, `/api/out`, or affiliate logic. Artist-level SeatGeek discovery and new-artist onboarding remain propose-only.

## Price Display

- Do not say "sold out" or "available" based on unverified inventory data.
- Do not publish scraped, invented, manually entered, stale, or mismatched prices.
- A provider lane may display a listed-price snapshot only when explicit display rights, the approved source, exact-event provenance, a matching verified URL, provider flags, currency, observation time, and expiry all pass.
- Comparisons require eligible snapshots for the same local event and currency. Any lower-price statement must make clear the figures are each ticket site's listed price at the time it was checked, not a live price or a final total (plain wording such as "each ticket site's listed price when it was last checked" satisfies this; public copy avoids jargon like "snapshot", owner request 2026-10-11).
- **"Cheapest" (owner decision 2026-10-17; the earlier blanket ban is lifted).** Copy may say "cheapest" for what the page shows: the lowest of the listed prices the site captured for one show, with each site's name and capture time beside it. A cross-site "cheapest" needs fresh listed prices from at least two ticket sites for the same show (`cheapestListedPriceLabel` in `functions/_price-wording.js`); one site's figure is only that site's lowest listing. Titles and headings may use the word as search wording ("how to find the cheapest <artist> tickets") where the page carries that comparison. Never a blanket promise: no "cheapest tickets anywhere/online", "guaranteed cheapest", or "we always find the cheapest" — `UNSUPPORTED_CHEAPEST_CLAIM` fails the build on those.
- **Homepage headline (owner decision 2026-12-27).** "Find the cheapest concert tickets" is search wording, allowed only with the note beside it that prices are shown where available, fees differ and the total is on the ticket site.
- **"Lowest price", "best price", "best deal" and the cheapest date (owner decision 2026-10-30).** These words follow the same terms as "cheapest": allowed for compared listed prices and as search wording ("how to get the best price on <artist> tickets"), never as a blanket promise, a price guarantee or price matching (`UNSUPPORTED_CHEAPEST_CLAIM`). An artist's price guide and a multi-date artist-city page may name the cheapest of their dates' own lowest listed prices ("Cheapest <artist> tickets"): one currency at a time, at least two priced dates, shown as that date's tracked button with its site, date, place and check time, and saying it covers the sites the page checks. A bare "tickets from <price>" stays out: it implies that price is on every date, and advertising rules require a "from" price to be genuinely available. Kept for legal or programme reasons: savings claims (need a real reference price), "from <price>", and off-site use (social, press, data stories), where the programmes' approval forbids ranking sites as cheapest. Emails carry no prices, so they carry no "cheapest" claim either. Other rankings across different dates or cities still need their own scoped change; the two scoped so far are the "same tour, different city" data story (owner decision 2026-10-18) and a single artist's city report (owner decision 2026-10-23), one site per tour, under the conditions in `docs/PROVIDER_DATA_POLICY.md` ("One site, across cities, in a data story"). An artist page may also let a visitor sort its cities by their lowest listed price (owner decision 2026-12-29): date order stays the default, only when every priced city shares one currency, StubHub's before-fee price sorts with its fees allowed for, no city is called the cheapest, and seller order never changes.
- **Relaxed price rules (owner, 2026-11-02; partners agree).** Same-show site comparisons and "cheapest" are fine wherever listed prices show it. Data stories may use dated history-based figures (see `docs/PROVIDER_DATA_POLICY.md`). Still banned: invented prices, guarantees, price matching, savings without a real was-price, availability claims.
- Fees, taxes, availability, delivery, and final checkout totals remain provider-controlled and must be clearly qualified.
- Ticketmaster remains a verification/link source, not a public comparison lane, unless a separately approved source and feature gate are explicitly activated.

## Provider Rights and Catalog Metadata

- Affiliate approval grants link/commission rights only; it never implies price-display, event-data, or comparison rights.
- Marketplace pricing is allowed only where an approved feed/API explicitly permits it. Provider-specific evidence and sources live in `docs/PROVIDER_DATA_POLICY.md`.
- Capability fields in `public/data/catalog.json` are inert metadata. They never substitute for runtime flags, rights, source, exact-event verification, timestamps, or cache freshness.
- Approved snapshot writers are the dedicated provider workflows and the shared Impact marketplace workflow for explicitly enabled numeric-price lanes. A run must expose eligible, fetched, usable, written, skipped, stale, and failed outcomes plus an explicit zero-row reason.
- Failed or unusable observations must never replace an existing fresh row.

## Affiliate and Redirect Rules

- All ticket outbound links must route through `/api/out` — no raw affiliate URLs in HTML or data files.
- `functions/api/out.js` and `VERIFIED_TICKET_LINKS` are protected. Do not modify without explicit scope.
- Impact credentials (network-level and provider-specific) are server-side only. Never expose them in public assets, API responses, client-side code, logs, or documentation.
- **Ticketmaster links carry no affiliate tracking** (the site left the Ticketmaster affiliate programme, 2026-07): they are plain redirects to the verified stored destination. Never re-add Impact wrapping, the Publisher Tag, or `evyy.net` shortlinks for Ticketmaster.
- Each affiliate base tracking URL is accepted only on the shared `pxf.io` hosts or that provider's own Impact vanity host; a provider's vanity host (`sjv.io`, `goto.ticketnetwork.com`, `auhm.net`) is never accepted for another provider.
- The Cloudflare WAF challenge on direct `/api/out` requests (owner-set 2026-10-16) stays on. Do not loosen it, and do not add automation that fetches live `/api/out`, without the owner's say.
- Every affiliate-provider redirect is server-side tracked and provider-allowlisted. If configuration, validation, or tracking fails, `/api/out` returns diagnostic JSON—never an untracked redirect or a made-up destination.

## Schema and SEO

- HTML meta, Open Graph and Twitter descriptions may mirror a fresh, visible listed-price snapshot for one named show date, carrying its provider, explicit currency, capture time and fee caveat. Price-guide snippets quote the next tracked date with a price (the guide's own lead example, owner-approved 2026-10-25), never a minimum across dates or a market-wide cheapest claim. Multi-date artist-city snippets name the date their own "Cheapest" panel names (owner-approved 2026-12-29: Ollie answered YES to "show the cheapest night instead of the first"; same one-currency, two-priced-dates and unknown-fee rules as the panel), with site, currency, capture time and fee caveat, and fall back to the next tracked date when no date can be named cheapest; one owner-approved test is the exception (2026-12-22, `/artists/u2` only, `ARTIST_CHEAPEST_SNIPPET_PATHS`): that artist description may lead with the date its own "Cheapest" panel names, with city, site, currency, capture time and fee caveat, reviewed 2027-01-15; a cross-site "cheapest" for that one date follows Price Display. Missing or withheld snapshots retain price-free copy. This HTML snippet must stay separate from JSON-LD descriptions and does not extend the schema-offers exception below.
- Do not add `Event` or `MusicEvent` JSON-LD schema without verified event-level data (confirmed date, venue, artist from an official source).
- Individual event pages (`/events/<slug>-<key>`) stay `noindex,follow` and out of every sitemap and `llms.txt`, except the active members of the frozen indexing cohorts: the pilot (2026-09-27, the 30 stable keys in `EVENT_INDEXING_PILOT_KEYS`) and the staged batches (owner-approved 2026-10-09, `EVENT_INDEXING_BATCHES` in `functions/_event-indexing-batches.js`, recorded in `data/event-indexing-batches.json`), each only while it is eligible, with `EVENT_PAGES_INDEXING="pilot"`, on the canonical host. Being *eligible* under the event-page indexability policy (`functions/_event-indexability.js`) never indexes a page by itself. Each cohort is frozen: a member that becomes ineligible drops out and is never replaced, and adding a batch, changing a cohort or the flag is a reviewed PR only — no automation may set the flag or add, swap or remove a key (`scripts/select-event-indexing-batch.mjs` only proposes). Eligibility is derived only from canonical data — never from a cached price, a price's freshness or D1 availability.
- MusicEvent nodes carry no `offers`, prices, or availability by default — `scripts/validate-route-schema.mjs` fails the build if they appear — with one exception below.
- **MusicEvent `offers` — display-only exception C (owner-approved 2026-07-22).** This is a display/schema exception, not an automation path — the five sanctioned auto-publish paths in group A are unchanged. The owner confirmed with each programme that display rights for Vivid Seats, TicketNetwork, and StubHub International listed-price snapshots extend to machine-readable redistribution via schema.org Offer JSON-LD. Behind `SCHEMA_OFFERS_ENABLED=true` (default off; `SCHEMA_OFFERS_PILOT_SLUGS` optionally scopes rollout to named artists), a MusicEvent node may carry an `offers` array only for lanes on the code-level allowlist (`SCHEMA_OFFERS_APPROVED_PROVIDERS` in `functions/[[path]].js`), and only when the exact server-side gate that renders the visible price badge passes on the same render — provider configured, event-level provenance publishable, tracked `/api/out` destination, approved source, fresh unexpired cache row, finite price, ISO currency. Each Offer carries only `price`, `priceCurrency`, `priceValidUntil` (the snapshot row's `expires_at` verbatim — the machine-readable claim is time-bounded by the same expiry that hides the visible price), and the tracked `/api/out` URL. **Availability and inventory are never emitted under any flag.** Schema never asserts a price the page does not visibly show at the same render; third-party indexed copies persist until recrawl and are bounded only by their embedded `priceValidUntil` — there is no revocation mechanism. Ticketmaster, SeatGeek, and Ticket Liquidator are excluded. The exception covers the artist, artist-city, city and venue boards only: an individual event page's `MusicEvent` carries no `offers` under any flag. `validate-route-schema.mjs` enforces both the default-environment ban and the mirrored-gate fixture scenarios.
- **Official event metadata (owner-scoped 2026-10-14):** the exact-identity, blocker-free Ticketmaster field sync may store verbatim promoter names as `organizer_names` and an explicit `dates.end.dateTime` after the event start as `end_datetime_iso`. These facts may be shown visibly and mirrored as MusicEvent `organizer` / `endDate`. Never substitute performers, venues, sales-window ends, or assumed durations. Missing source fields are not deletion evidence; a moved start invalidates an old end without a replacement.
- Do not set a page to `indexable` status until it has substantial, verified content.
- Do not include `noindex` pages in the sitemap.

## Empty States

- When no verified ticket destination exists for an artist or event, show the honest watchlist / empty state — never a placeholder, a dead-end link, or an artist-level link presented as event-specific.

## Discovery, Enrichment, and Rendering

- SeatGeek is **artist-level and event-level** (artist-level unparked and shipped 2026-07-02). Artist-level destinations must be performer-page URLs captured from the SeatGeek `/2/performers/{id}` API for a registry-verified performer id — never constructed from names. Event-level enrichment auto-apply is limited to high-confidence matches (logged); event-level verification provenance is written only by `scripts/verify-seatgeek-events.mjs`. Owner-approved display exception (2026-10-19): an independently verified exact-event SeatGeek snapshot may appear on its attributed CTA and same-event price answers only when the approved partner API source, runtime display flags, numeric amount, currency, capture time and unexpired freshness gates all pass. The current API feed still has no usable numeric rows; the snapshot writer remains dispatch-only. Public copy must remain conditional and must not imply price availability, inventory or checkout totals. This exception does not admit SeatGeek into static SEO price eligibility or structured-data offers.
- **Vivid Seats is live at event level — sanctioned path A, Vivid Seats CTA sync; artist-level entries are not configured.** `scripts/sync-vividseats-events.mjs` is the only writer of event-level `vividseats_url` / `provider_links.vivid-seats` data: it queries the Impact Marketplace Products catalog by exact registry-verified artist name and uses it as both the discovery set and verification oracle (positive match only—clears/un-verifies require a fully paginated catalog confirming the stored ID is gone, never an incomplete fetch). Its sanctioned scheduled/apply path writes only through a validated automation PR.
- **Shared Impact marketplace event sync — sanctioned path A, shared Impact marketplace sync (owner-approved 2026-07-15).** TicketNetwork, Ticket Liquidator, and StubHub International run in serialized nightly lanes through `.github/workflows/impact-marketplace-provider-sync.yml` after their provider-specific Impact credentials and catalog contracts were confirmed by the owner. Each lane may write and auto-merge only campaign-isolated, unambiguous exact-event links after the offline matcher and `validate:pre-publish` pass in the same job and `test-mvp` passes on the PR head, on exactly the proposed content. Incomplete catalogs preserve existing links, ambiguous matches do not write, no prices or availability claims are created, manual dispatch remains preview-first, and approval is never inferred between StubHub International and StubHub US/Canada.
- **Nightly authoritative field-sync — sanctioned path A, nightly lossless field-sync** (`.github/workflows/nightly-data-sync.yml` → `scripts/apply-tm-updates.mjs`) may auto-commit **lossless factual updates to events that already exist in `events.json`** — date/time, venue/city, the official listing title (`event_name`, verbatim Discovery API `name`; owner-approved 2026-07-07), and the canonical Ticketmaster URL (refreshed so the `/event/<id>` slug and the `out.js` event-id match stay valid) — sourced directly from the Ticketmaster Discovery API for that exact event id. This sanctioned auto-commit to `events.json` is gated on `events:validate:prod` and the smoke suite passing, and updates are only applied to events with zero review blockers of their own. It is **not** licence to auto-publish anything unverified: event deletions (404/410), removing or tombstoning a cancelled row, and `tour_name` (verification-gated, issue #172) are **never auto-applied** — they are surfaced in the rolling `automation:data-sync` issue for human review. **Lifecycle status (owner-scoped 2026-09-26):** when that event's own Discovery record reports `cancelled`/`canceled`, `postponed` or `rescheduled`, the sync records the code verbatim as `ticketmaster_status_code`, and removes it when Ticketmaster reports the event `onsale` again. A cancelled or postponed code only ever *withholds*: every ticket link, price and `MusicEvent` node for that date is suppressed on every page and `/api/out` refuses it. A cancelled or postponed code is recorded whenever the identity checks pass, even past an unrelated ambiguity, because withholding is the safe direction; recording `rescheduled` (which keeps the links and labels the stored date as the new one) and clearing any code both need a record with no review blockers. `offsale` and unrecognised codes are never recorded and stay review-only. No replacement or reschedule relationship between events is ever inferred. The one status change it may apply is `announced` → `on-sale` on a row carrying `public_onsale_at` once Ticketmaster reports that event `onsale` (clearing the field); it may also follow a moved public on-sale time on such rows. **Link-confirmed recheck upgrade (owner-approved 2026-11-06).** On a row with zero review blockers and no hold, the sync may change `verification_status` from `needs_recheck` to `machine_high_confidence`, and only in that direction, when that event's own Discovery record (a) lists the artist's registry-verified `ticketmaster_attraction_id` (`data/provider-identities.json`, `review_status: verified`), (b) points to the same canonical storefront link as the stored `ticketmaster_url` for the same `ticketmaster_event_id`, either `/<slug>/event/<id>` or the international `/event/<event-name-slug>/<numeric-id>`, (c) has a specific start time, and (d) reports `onsale`, `offsale` or `rescheduled`; the row must also hold a full datetime, venue and city. Short `/event/<id>` links never qualify. Discovery's affiliate-wrapped `url` is only unwrapped to compare the inner storefront link and is never stored. No other field changes because of this rule, it never downgrades or touches `human_verified`, and it does not affect frozen indexing cohorts. Brand-new shows go through the discovery PR flow above (auto-merged only under its owner-approved exception).

**Presale windows — sanctioned path A, nightly field-sync (owner-approved 2026-10-02: presale times refresh daily through an auto-merged lane).** The same nightly field-sync may write `presales: [{ name, start, end }]` on an event that already exists, carried verbatim from that exact event's Discovery record (`sales.presales[]` `name`, `startDateTime`, `endDateTime`), under the same rule as every other field it writes: only on a record with zero review blockers, gated on `validate:pre-publish` in-job and `test-mvp` on the PR head. It reads the same per-event responses as the rest of the sync (and the shared daily-audit snapshot), so it adds no Ticketmaster API calls. **Never a code:** a window's description and URL are never read or stored, and a window whose name looks like it carries a code, password or link is dropped whole (`functions/_presales.js`, mirrored in `scripts/validate-events.py`). Windows that have ended are removed, so the field exists only while a presale is open or ahead; a Discovery record with no presales list at all leaves stored windows alone (absence is not evidence), apart from dropping ended ones. Windows are grouped across dates only when name, start and end are identical; nothing is inferred between dates. New-show discovery writes the same field through the same filter when it first adds a show, from the Discovery record it already read, so presale times are not a day behind the dates. They render on `/artists/<artist>/presale`, the `/on-sale` presale section and one line on the artist page, linked only to artist pages, never to a ticket site, and they never unlock a Ticketmaster button before `public_onsale_at` (the existing pre-on-sale rules are unchanged). The presale page may also show each listed date's lowest listed resale price under the existing price-snapshot rules, in the same per-date table and tracked buttons as an artist-city page (owner-approved 2026-10-09); the presale windows themselves still link to no ticket site.
- **Daily verification-date auto-commit (owner-approved 2026-07-28).** The daily audit (`.github/workflows/daily-audit.yml` → `scripts/bump-verified-dates.mjs`) may publish `last_verified_at` bumps on `public/data/artists.json` **without human review**, but only for artists whose URL liveness check and Ticketmaster Discovery diff both came back clean that day, and only after in-job checks (`validate:pre-publish`, `test:content`) and `test-mvp` on the PR head pass on exactly the bumped content. This writes a freshness timestamp on already-published clean artists — it never adds/removes artists, never changes CTAs, links, prices, `tour_name`, or `verification_status`, and never touches `/api/out` or affiliate logic. The TM-skip/failure and WAF-blocked (401/403/429) guards still hold the bump when liveness is unproven. Exception (owner-approved 2026-11-21): a Ticketmaster or SeatGeek link that is WAF-blocked for the runner no longer holds the bump when an API check of that same upcoming event is on record (Discovery audit clean and the URL carries the event id; or the SeatGeek verifier stamped that exact URL `verified` within 7 days; TicketWeb, Ticketmaster's own storefront, follows the Ticketmaster rule and also needs a Discovery id on the event). Every other blocked link still holds. It publishes through an `automation/verified-dates-*` PR whose validated head is a direct child of the audited commit. After the required `test-mvp` check passes, a protected non-forced fast-forward integrates that exact head and rejects any intervening main change; GitHub must confirm the PR as merged. Invalidated audit PRs are closed for the next scheduled audit. The same workflow's `status-figures` job publishes `PROJECT_STATUS.md` alone through a validated squash-merged PR, recomputed by `scripts/validate-status-counts.mjs --write` and `scripts/audit-indexable-surface.mjs --write-status` from data already in the repository — a documentation refresh with no data record, CTA, price or link in scope. Neither writer may be extended to touch anything but `PROJECT_STATUS.md`.
- **Daily guide-source link record (owner-approved 2026-08-19).** The same daily audit (`.github/workflows/daily-audit.yml` → `scripts/check-guide-source-links.mjs`) may auto-commit `data/guide-source-link-checks.json` — a machine-owned record of when each cited guide-source URL last resolved — and the `public/data/guides-content.json` rebuilt from it. It may never write `content/guides/*.md`, `functions/_guide-routes.generated.js`, or `data/content-provenance.json`; the job asserts those three are unchanged and fails rather than committing, so an automated link check can never advance a guide's published or updated date. The editorial `last_checked` claim stays human-only, in the Markdown, where automation does not reach. Only a confirmed 2xx/3xx records anything: 401/403/429 is blocked, not verified, and 404/410/5xx records nothing and is reported for human follow-up. The same `assert-diff-allowlist.sh` gate applies to this job's whole commit (`public/data/artists.json`, `data/guide-source-link-checks.json`, `public/data/guides-content.json`, `PROJECT_STATUS.md`).
- **Generated-content auto-commit (owner-approved 2026-08-01; extended to guides 2026-08-19).** `.github/workflows/content-build.yml` may auto-commit **exactly four machine-owned files** and no others: `public/data/blog-content.json` and `public/data/guides-content.json` (recompiled from `content/blog/*.md` and `content/guides/*.md`), `functions/_guide-routes.generated.js` (the published-guide route table and the router's standalone event-price-guide render fallback, generated from the same Markdown), and `data/content-provenance.json` (the machine-owned record of each page's content fingerprint, its derived `lastmod`, and each guide's immutable first-publication date). It commits only after `npm run test:content`, `npm run schema:validate`, `npm run audit:indexable-surface:check` and `git diff --check` pass in-job on exactly that output (and `test-mvp` must pass on the PR head), and only after `.github/workflows/scripts/assert-diff-allowlist.sh` has proved the working tree contains no change outside those four paths. It publishes no data records: event, artist, catalogue, provider, pricing, redirect and affiliate files are untouched, `OLD_GUIDE_REDIRECTS` stays hand-authored, and it never writes `content/**` — the Markdown is human-authored and automation must not race an editor's save. A guide's `date_published` is fixed at first publication and any later disagreement fails the build; a previously published guide cannot be drafted, renamed or deleted without an explicit redirect decision. This is a build step, not a discovery path — it is separate from the five event auto-publish exceptions and does not extend them. The workflow may not be extended to write any file outside these four.
- **Diagnostics are never public.** `/api/impact/*` and `/api/debug-seatgeek` proxy authenticated Publisher/provider API calls on the account's own credentials; every one requires `DEBUG_API_TOKEN` and 404s without it. Do not add an unauthenticated diagnostic route, and do not treat a proxied 404 as an empty provider catalog — an auth failure must never be able to clear verified links.
- Every non-root route must return route-specific H1, title, and canonical in raw HTML (SSR via `functions/[[path]].js`). Smoke tests assert this; production proof for issue #10 is a human curl/browser checklist.
- **Ticketmaster buying facts (owner pick 2026-11-06):** the nightly field-sync (sanctioned path A), under the same identity and zero-blocker checks, may store `ticket_limit` (a whole number, only when Discovery's `ticketLimit.info` text states exactly one limit), `legal_age_enforced: true` (only an explicit `ageRestrictions.legalAgeEnforced: true`; false is never shown as all-ages) and `genre` (the primary Music classification's genre name, placeholders such as Undefined excluded). Event pages show the limit and the age rule as facts; genre is stored for future filters only. Free-text notes (`pleaseNote`, `info`) are never stored or shown. Missing source fields preserve stored facts; a present field without a usable value clears them.

## What AI Agents May Not Change Without an Explicit Scoped Issue

- Protected code/data: `functions/api/out.js`, `functions/_middleware.js`, `functions/[[path]].js`, `functions/_route-metadata.js`, `public/_routes.json`, and records in `public/data/{artists,catalog,events}.json`.
- Impact credentials and affiliate/CTA destination generation.
- Agents must not invent data, scrape providers, auto-publish artists outside path D, or create new governance docs. Auto-publishing events is allowed only via the five sanctioned automation paths in group A of "Sanctioned automated writers" above (the validated new-show auto-merge, the nightly lossless field-sync, the nightly SeatGeek CTA sync, the nightly Vivid Seats CTA sync, and the nightly shared Impact marketplace link sync) — never ad hoc. Edit the canonical docs (`CLAUDE.md` → `PROJECT_STATUS.md` → `BACKLOG.md`) instead of adding parallel ones.

## Dev and Placeholder Content

- No internal or dev wording on public pages at deploy time.
- No mock prices or mock events in production (`MOCK_MODE=false`, `ALLOW_MOCK_PRICES=false`, set in `wrangler.toml` `[vars]` — this project's non-secret flags are repo-managed, not dashboard settings).
- No `localhost`, `example.com`, `replace-me`, `placeholder`, or `tbd` strings in any live configuration.
