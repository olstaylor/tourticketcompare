# Provider synchronization

This runbook describes how verified provider identities, event links, and provider observations enter the repository. Current coverage and rollout state belong in [PROJECT_STATUS.md](../PROJECT_STATUS.md); provider rights and display rules live in [PROVIDER_DATA_POLICY.md](PROVIDER_DATA_POLICY.md).

## Non-negotiable invariants

- Sync only registry-verified artists and provider identities.
- Use official APIs or approved affiliate/catalog feeds; never scrape.
- Match exact events with provider-specific identity, date/time, city, venue, URL-shape, and ambiguity gates.
- Zero or multiple qualifying candidates do not write.
- Ticketmaster lists some shows that SeatGeek sells and links to SeatGeek from its own record. The recogniser (`scripts/sync-ticketmaster-events.py`) keeps the Ticketmaster identity, stores the SeatGeek link and leaves `ticketmaster_url` blank.
- An artist billed under a second Ticketmaster attraction (Slash and Slash featuring Myles Kennedy) lists it as `ticketmaster_also_billed_as` in `data/provider-identities.json`.
- A deleted add-on, parking or package listing in `data/deleted-events.json` carries no `venue`: with one, it also hides the concert that night.
- Transient/auth/incomplete-feed failures never clear a stored verified link.
- Apply modes regenerate derived data, run validation, and propose changes through a pull request.
- `tour_name`, new artists, and ambiguous/withheld rows remain human-gated.
- `/api/out` and public rendering remain fail closed.

## Venue-local dates: one shared resolver

Every provider event matcher answers the same two questions before it may match a listing to one of our events: what UTC instant is this show, and what calendar date is it *at the venue*. Both live in `functions/_event-local-date.js`, re-exported as `scripts/lib/event-local-date.mjs`, which the SeatGeek enrichment/verification, Vivid Seats, and shared Impact marketplace matchers all import — there is no per-script copy.

Resolution order, and what is deliberately refused:

- An IANA `timezone` on the event always wins. The instant is resolved first, then formatted in that zone.
- Failing that, an explicit numeric UTC offset in `datetime_iso` already states the local wall time, so its `YYYY-MM-DD` prefix **is** the venue-local date. Nothing is inferred — the offset is used only for the date it literally states.
- A `Z` (UTC) datetime with no IANA timezone stays **unresolved**. The local date is unrecoverable and is never guessed; the matcher skips the event with an explicit reason rather than searching the wrong night.
- Date-only, missing, and malformed values stay unresolved.

`npm run test:event-local-date` covers midnight boundaries, positive and negative offsets, DST transition dates, malformed values, and the UTC-without-timezone rule.

TicketNetwork's catalog `Bullets` also supply a venue-local performance start (`YYYY-MM-DDTHH:mm`). When date-level matches are ambiguous, a single parsed start must match the event's resolved local date and time exactly; missing, malformed, and conflicting starts cannot qualify by elimination. Unresolved ambiguity preserves a verified link only when that listing's own start evidence is unresolved; an explicitly mismatched start or definitive complete-catalog absence still un-verifies it. Incomplete catalogs remain unprocessed, and missing start evidence has its own ambiguity note rather than a cross-performance reuse flag. Untimed listings are never verified or added by elimination. Unambiguous single-performance matches retain their existing date-level gate, since providers may report doors and performance times differently. Catalog timestamps such as `LaunchDate` cannot disambiguate a matinee from an evening performance. A listing that still matches multiple start instants is ambiguous, including two performances on the same day. This allows separate, exact matches for matinees and evenings without relaxing the artist, city, venue, campaign, or complete-catalog gates.

Missing timezones are fixed at source, never guessed:

```bash
npm run events:backfill-timezones          # dry run (default)
npm run events:backfill-timezones:apply    # writes `timezone` only
npm run events:backfill-timezones:self-test
```

`scripts/backfill-event-timezones.mjs` fills an **absent** `timezone` from the Discovery record for that row's own Discovery event id, after confirming the response id, venue, and city match the stored row, and after confirming the candidate zone reproduces Discovery's own stated local start time from the row's stored instant. A zone that would change what the row means is reported as ambiguous and never written. It never rewrites a stored zone and touches no other field. Without `TICKETMASTER_API_KEY` it is a safe no-op.

Ingestion cannot silently drop a supplied zone: the recogniser reads it from `dates.timezone`, `dates.start.timeZone`, or the single embedded venue record (`scripts/sync-ticketmaster-events.py`), the write-to-PR step fails loudly if a supplied zone does not reach the candidate row, and the canonical event writer throws rather than emitting a row that lost one.

## Provider identity registry

`data/provider-identities.json` is the canonical cross-provider identity registry. An entry is usable only when `review_status` is `verified`.

Common fields include:

| Field | Purpose |
|---|---|
| `artist_slug` | Stable local artist key |
| `ticketmaster_attraction_id` | Discovery API identity |
| `ticketmaster_artist_url` | Browser-verified artist storefront |
| `seatgeek_performer_id` | SeatGeek API identity |
| `seatgeek_artist_url` | API-captured and browser-verified performer page |
| `sync_enabled` | Explicit opt-in for automated event discovery |
| `review_status` / verification metadata | Human approval state and evidence |

Provider event URLs never belong in the identity registry; they live on reviewed event records with provider-specific provenance.

Validate the registry with:

```bash
npm run providers:identities:validate
```

## Ticketmaster event discovery

Ticketmaster is the official event identity/source lane and produces plain unmonetized links.

```bash
# Read-only Discovery report
npm run providers:sync:tm:dry-run

# Offline writer self-test
npm run providers:sync:tm:write-pr:self-test

# Offline recogniser + ingestion-accounting self-tests
npm run providers:sync:tm:self-test
npm run test:tm-ingestion-outcomes
```

The scheduled new-show workflow (`tm-new-shows-pr.yml`) uses verified attraction IDs and `sync_enabled` artists. Its writer (`scripts/sync-tm-events-write-pr.mjs`) applies only proposed rows through the canonical event writer, regenerates derived data, validates the exact proposed content, and opens one pull request (`automation:tm-events` label); it never commits to `main` directly. The recogniser withholds events already in `events.json`, so a quiet day produces no commit and no PR; `event_name` is populated verbatim from the Discovery API listing title and `tour_name` is filled only from a strict `Artist: X Tour` / `Artist - X Tour` listing title (owner-approved 2026-11-21), else left blank. Its sanctioned auto-merge is limited by [SAFE_PUBLISHING_RULES.md](../SAFE_PUBLISHING_RULES.md); a failed merge leaves the PR open for a human. Manual `workflow_dispatch` defaults to a safe preview (no PR), accepts an optional single-artist `artist` input, and only auto-merges when the `auto_merge` input is set. Without `TICKETMASTER_API_KEY` the recogniser no-ops safely. Withheld rows are reported, not published.

### New-show ingestion outcomes (observability)

Every new-shows run accounts for **every** candidate the recogniser discovered. The run artifact (`.tm-discovery/`, uploaded by `tm-new-shows-pr.yml`) carries two diagnostic files alongside `coverage.json`, both produced by `scripts/lib/tm-ingestion-outcomes.mjs`:

- **`ingestion-outcomes.json`** — one entry per candidate with exactly one result (`added`, `duplicate`, or `withheld`), the stable reason codes behind it, totals by result / by reason code / by artist, and a capped sample. An unresolved or unexplained candidate is a hard failure, not a silent gap.
- **`ingestion-summary.md`** — the same figures as a short table, rendered into the workflow job summary (on failure too) and into the PR body.

Reason codes are attached where each rule actually fires: the recogniser owns `WITHHOLD_REASON_CODES` in `scripts/sync-ticketmaster-events.py` and ships that catalogue inside its `--json` report, so nothing downstream parses English prose. The writer adds only the codes the recogniser cannot see — an artist skipped before its rows were read (`artist_not_eligible`, `artist_lookup_failed`), a proposed row whose deterministic id is already published (`duplicate_existing_event_row`), and a batched row missing from `events.json` after the write (`write_not_applied`). Codes are an output contract: add new ones rather than renaming existing ones, or historical artifacts stop comparing.

`duplicate` means de-duplication was the *only* reason a candidate was held back. A tombstoned match, or a duplicate that also tripped another rule, stays `withheld` — a human still has something to look at. The report is diagnostics only: it changes no eligibility rule, writes no event data, and does not affect auto-merge.

The recogniser withholds any date Ticketmaster does not report `onsale` or `rescheduled` (a rescheduled record carries its new date and stays on sale; it is published as `on-sale` unless the date is over 450 days out, which Ticketmaster uses as a placeholder; owner-approved 2026-10-09), with one exception: an `offsale` date whose `sales.public.startDateTime` is still in the future is proposed as `announced` with that value carried verbatim in `public_onsale_at`. Until that time passes, the page and `app.js` render no ticket CTA for it, only "Public on-sale <time> per Ticketmaster." Cancelled, postponed, and offsale-without-a-future-on-sale dates stay withheld. `/api/out` is unchanged, so a hand-built `showId` URL for such a date still redirects to the Ticketmaster listing; only the rendered buttons are suppressed.

The recogniser also consults a tombstone registry, `data/deleted-events.json`. When an owner deletes a row from `events.json` that Ticketmaster still lists (a de-duplicated or dead-storefront copy, or a cancelled date the owner chose to remove), adding that row's ids and/or venue/date to the registry stops the next run from re-proposing it. Record the row's `events.json` `id` too: it is the event's permanent identity (price history, `/api/out` showId, future event URL key), and it is lost with the row otherwise. Matching mirrors the live dedup keys (Ticketmaster id **or** normalized venue/date), tombstoned candidates are withheld with a distinct reason, and the registry can only ever withhold more — never widen what gets proposed. A missing or malformed file fails open (no tombstones). For a removed duplicate, also record `canonical_id` — the retained row, where the show's price history and provider identity continue.

Two more dedup rules catch what id and venue/date matching cannot. `duplicate_start_instant` withholds a candidate at the exact start instant, in the same city, of an existing (or earlier-fetched) row for the same artist — one show carried by two Discovery records under different venue names, such as a storefront listing and a Discovery-only `Z7r9j…` copy. The city is part of the key because an act with two touring companies (Trans-Siberian Orchestra) starts different shows at the same instant in different cities. `add_on_listing` withholds a candidate named `<another listing's full name> | <product>` in the same city on the same venue-local date — a hospitality or lounge product sold beside the concert rather than admission to it, whichever of the pair Discovery returns first. `travel_package_listing` also covers the German storefront's box-seat products (`| Box seat`, `| Box-Seat`, `| Logen-Seat`), mirroring `BOX_SEAT_NAME_RE` in `functions/_event-pages.js`, which makes an already-ingested one a 404 non-performance event page.

The nightly field-sync (`nightly-data-sync.yml`, via `scripts/apply-tm-updates.mjs`) updates only lossless factual fields on existing events — date/time, venue/city, the official listing title `event_name`, the refreshed canonical TM URL, and named presale windows (`presales`: name, start and end only, ended windows dropped, never a code or link) — pulled per event id from the Discovery API when the Discovery identity is exact and that row has no review blockers of its own. It then regenerates the partitions and publishes the result through an auto-merged PR (see [DEPLOYMENT.md → Repository write capability](DEPLOYMENT.md#repository-write-capability)). Manual runs default to `dry_run: true`; a dry-run writes `.audit/tm-sync.json` as an uploaded artifact and cannot commit or push. The publish is blocked by any non-transient error (a 429, 5xx or network failure only leaves that one event untouched, and the job still ends red), missing report, dry-run input, validation failure, smoke-test failure, or absent `events.json` diff; review items and blocked updates on other events go to the rolling `automation:data-sync` issue (via `scripts/report-tm-sync-review.mjs`) without vetoing clean updates on unrelated events. Findings tied exclusively to past events remain in the run artifact but are omitted from the current-action list; an unknown or malformed date stays actionable, and a past local row whose Ticketmaster response moves into the future stays actionable. Deletions (404/410), new shows, and `tour_name` are never auto-applied. Lifecycle status is: a Discovery `dates.status.code` of `cancelled`/`canceled`, `postponed` or `rescheduled` is stored verbatim as `ticketmaster_status_code` and removed when Ticketmaster reports the event `onsale` again. Cancelled and postponed withhold every ticket link for the date everywhere (`eventLifecycleHeld` in `functions/_route-indexability.js`) and are still listed in the issue so an owner can decide whether to remove and tombstone the row; rescheduled keeps its links, takes its new date from the same record, and is labelled rescheduled. When that record confirms a real date change, the sync retains the previously verified Ticketmaster date in `previous_start_date` (a date-only value, its explicit UTC offset, or a UTC instant resolved through the old timezone) and its original timezone in `previous_start_timezone`. The original date is shown on cards and event pages and emitted as `previousStartDate` only while the event is rescheduled. Repeated syncs retain existing history; unverified old dates, cosmetic UTC/local conversions, blocked updates and events first discovered after rescheduling never generate a previous date. A hold is recorded whenever the identity checks pass, even when the start time is not confirmed; recording `rescheduled`, and clearing any code, needs a record with no review blockers, so a rescheduled label never sits on a date that was not updated. `report:link-coverage` and `report-price-coverage.mjs` report held dates separately and leave them out of their zero-link and coverage gates. `offsale` and unrecognised codes are never recorded and stay review-only. The single status exception: a row carrying `public_onsale_at` flips `announced` → `on-sale` (and drops the field) when Ticketmaster reports that event `onsale`, and follows a moved public on-sale time while it stays `offsale`. Without `TICKETMASTER_API_KEY` the run writes a skipped report and no-ops safely.

Before applying any rows, the nightly field-sync checks the complete proposed batch against the existing event duplicate policy. A date, timezone, venue, city or title change that introduces a duplicate or ambiguous performance is withheld and sent to the rolling review issue with its conflicting event IDs and proposed changes. Cancellation and postponement holds are still recorded, but withheld rows cannot clear a hold, gain a rescheduled label or bump verification. Clean simultaneous date swaps and distinct same-venue performances remain eligible; restoring a withheld row triggers another check for cascading collisions. Unrelated clean updates can proceed through the existing publication checks. Resolving the conflicting identities, preserving canonical links and tombstoning a removed duplicate requires a reviewed PR; frozen indexing cohorts remain unchanged.

**Batched Discovery requests.** Both Ticketmaster sweeps (the nightly field-sync and the daily audit, `scripts/lib/tm-event-snapshot.mjs` `prefetch`) ask Discovery for up to 100 tracked events per call (`events.json?id=a,b,c`) instead of one call each, which takes a full sweep from about 4,000 calls to about 60 of the 5,000-call rolling daily allowance (the window resets about 12:04 UTC, not at midnight). An event the batch does not return is never treated as missing: it falls back to the single-event request, so 404/410 findings and the retry rules are unchanged. Before using batch results, three returned events are fetched singly and must project identically, otherwise the batch is ignored for that run. Setting `TM_BATCH_FETCH=0` in a workflow `env:` entry turns batching off (the workflows do not set it today).

## Daily Ticketmaster audit

`daily-audit.yml` performs, in order:

1. URL liveness via `scripts/verify-outbound-links.mjs`.
2. A Ticketmaster Discovery diff via `scripts/audit-tm-events.mjs` (requires `TICKETMASTER_API_KEY`; skipped safely if absent).
3. Reporting via `scripts/daily-audit-report.mjs` into a single rolling GitHub issue (`automation:daily-audit`).
4. Verification-date bumps via `scripts/bump-verified-dates.mjs`, published without human review after in-job checks (`validate:pre-publish`, `test:content`) through a branch whose PR the run squash-merges once the required `test-mvp` check has been earned on it; owner-approved 2026-07-28, replacing the former human-review PR. A TM-skip/failure guard prevents date bumps when TM data is unavailable, and the conservative blocked-link guard holds date bumps while liveness results are WAF/bot-blocked (401/403/429) — blocked is not proof of life or death.

URL and Discovery failures referenced exclusively by past events are classified as historical: they remain in the uploaded JSON artifacts, do not turn the rolling issue red, and do not block verification-date bumps for an otherwise clean artist. Each rolling issue closes automatically when no current finding remains; a later current finding starts a fresh issue. A URL shared with any upcoming event remains current-action work. Unknown or malformed event dates fail conservatively as current.

The Discovery API is keyed by the **Discovery event id** (`ticketmaster_discovery_event_id` / `provider_links.ticketmaster.discovery_event_id`), NOT the consumer-website `/event/<id>` code stored in `ticketmaster_event_id` (16-char hex) or the international numeric storefront id. Events lacking a Discovery-format id are reported as **`unresolvable`** — surfaced for backfill, never counted as missing. `scripts/backfill-discovery-ids.mjs` (`npm run audit:backfill-discovery-ids`; dry-run by default, `--apply` to write) recovers Discovery ids from the verified per-artist attraction feed by venue-local-date + city match, writing only on unambiguous API matches.

Date/venue/status comparison is timezone-aware. Status comparison uses the recorded `ticketmaster_status_code`, so an unchanged cancellation, postponement or reschedule is not reported again. A new lifecycle code or a recorded lifecycle code returning to `onsale` remains actionable; routine `offsale` churn does not prove a hold has cleared.

## SeatGeek event URLs

SeatGeek discovery and verification are separate steps:

```bash
npm run seatgeek:propose
npm run seatgeek:enrich          # dry run
npm run seatgeek:verify          # dry run
npm run seatgeek:enrich:self-test
npm run seatgeek:verify:self-test
```

Discovery scopes by the registry-verified performer ID where available. Enrichment applies only high-confidence matches. Verification checks the stored SeatGeek event against performer ID, instant, city, venue, and event URL shape before writing `provider_links.seatgeek` provenance.

**Enrichment scheduling.** Only upcoming events are eligible — a finished show costs API calls and can never gain a useful CTA, so past events are excluded before the first request. Eligible events are ordered by fewest currently publishable exact-event CTAs, then nearest date; a capped run checks one **window** of that order, and the window advances every run (`--rotation-key`, defaulting to the UTC day number), so `ceil(eligible / events-per-run)` consecutive runs check every eligible event. The window size is `--events-per-run`, defaulting to `--max-api-calls / 5` because the attempt ladder issues up to five queries per event. This is stateless on purpose: the earlier design wrote a resume cursor into the audit log, which the workflow only commits when the run also changed event data, so on a quiet night the cursor was discarded and the next run restarted from the top. `--resume-from` / `--resume-from-log` remain for manual operator runs. `--artist` means an exact artist slug or artist name in both the enrichment and verification lanes (`scripts/lib/artist-filter.mjs`).

The scheduled SeatGeek CTA workflow may apply and auto-merge only within its documented validation/safe-direction gates. It writes its latest audit evidence to:

- `reports/provider-sync/seatgeek-cta-auto-add.md`
- `reports/provider-sync/seatgeek-cta-verify.md`

See [SEATGEEK_DISCOVERY.md](SEATGEEK_DISCOVERY.md) for the full matching and self-heal contract.

## Vivid Seats event URLs

```bash
npm run vividseats:sync          # dry run
npm run vividseats:sync:apply
npm run vividseats:sync:self-test
```

The Vivid Seats sync uses the approved Impact Marketplace Products catalog as both discovery set and verification oracle. Artist name, venue, city, venue-local date, production ID, URL shape, and ambiguity must all pass. A complete successful catalog is required before a confirmed-gone record can be cleared; incomplete/transient results preserve existing data.

The Vivid Seats price writer normally shares one artist catalog across that artist's verified events. If a common name such as Valley exceeds the pagination cap, it falls back to `Sku` queries for the production IDs already captured in verified event URLs, under the same configured program. Each exact query must complete pagination and return a unique price and currency for that production ID. An incomplete exact query records neither a price nor a no-price check; a failed query remains a failure. This fallback does not discover or verify event links.

The scheduled workflow regenerates derived data, validates, and proposes its changes through the sanctioned automation path. The latest report is `reports/provider-sync/vividseats-cta-sync.md`.

## Shared Impact marketplace providers

TicketNetwork, Ticket Liquidator, and StubHub International share one implementation while retaining independent slugs, campaigns/catalogs, host allowlists, flags, provenance, and D1 sources. StubHub International is not StubHub US/Canada.

```bash
# Offline matcher and price-writer tests
npm run impact-providers:sync:self-test
npm run impact-providers:prices:self-test

# Read-only event-link preview
node scripts/sync-impact-marketplace-events.mjs --provider ticketnetwork
node scripts/sync-impact-marketplace-events.mjs --provider ticket-liquidator
node scripts/sync-impact-marketplace-events.mjs --provider stubhub-international

# Explicit apply (review PR path)
node scripts/sync-impact-marketplace-events.mjs --provider ticketnetwork --apply

# Exact external-ID price preview
node scripts/snapshot-impact-marketplace-prices.mjs --provider ticketnetwork --json

# History retention (dry-run by default; --apply performs the delete)
node scripts/prune-provider-pricing-history.mjs --provider ticketnetwork --json
```

The event-link workflow runs nightly in three serialized provider lanes after the Ticketmaster, SeatGeek, and Vivid Seats jobs. Catalog results are campaign-isolated and write only unambiguous artist + venue + city + venue-local-date matches. Two guards keep a listing on its own night: a candidate whose own URL names a different date (a month-name or ISO date in the path, e.g. Ticket Liquidator's `…-Fri-Mar-5-2027-…`) is rejected even when the catalog item's text also carries the event's date — its catalog stamps can spell the neighbouring day — and a listing id that still passes for performances at more than one start instant is written to none of them (reported as `conflict`, `ambiguous_listing: true`); a link already stored and verified is left as it is. `scripts/event-indexability.test.mjs` then fails, in-job, any events.json in which a verified provider URL names another night or one listing is held by two performances. Scheduled changes auto-merge only after the in-job data checks and the required `test-mvp` check pass; manual dispatch remains preview-first and manual apply remains review-only. Provider-specific credentials may override an explicitly approved fallback credential set.

The venue check (`venueVariants` in `scripts/sync-impact-marketplace-events.mjs`) also accepts the Ticketmaster venue name without the tail that resale catalogs drop, but only when that tail names no room. It strips "Presented by …", "Powered by …" and "in concert with …". It strips a trailing "(City)", " - City", "-ST" or "at City" only when the tail is the event's own city or a 2–3 letter region code. It also drops a leading "The". A tail that may name a room or a parent venue stays, so a listing for that place never passes: "The Masquerade - Hell" and "Infosys Theater at Madison Square Garden" are kept whole. Initials are compared without their spaces, so "F.M. Kirby Center" matches "FM Kirby Center". Each variant is still a whole phrase that the listing must contain alongside the artist, city and venue-local date. A variant must keep two words besides "the", or one word of at least eight letters, so "The O2" never shrinks to "o2". Several passing listings remain a conflict.

Each artist's catalog is read up to 20 pages of 100 items. Discovery searches a distinctive token from the artist name because Impact's keyword search matches individual words: a full name containing common words can return thousands of unrelated listings and hit the pagination cap. The matcher still requires the complete artist name, city, venue and venue-local date; narrowing discovery never weakens those checks. A stored link absent from narrowed discovery is rechecked by its exact provider ID within the same call and runtime budgets; Ticket Liquidator also rechecks its TicketNetwork reference. Only a complete exact-ID lookup can establish removal. Incomplete, capped or failed lookups preserve the link, and authorization failures abort the run. Exact-ID price queries are unchanged. A page that times out (60 s, body included), arrives cut off, or returns a transient 429/5xx is retried once. A catalog that ends incomplete never adds or corrects a link, even when one listing passes: an unfetched page could hold a second, which would make the event ambiguous. The scheduled run stops cleanly at 35 minutes or 1,200 catalog calls, and starts from a different artist each UTC day (`--rotation-key`), so a run cut short never leaves the same artists unchecked; whatever it did not reach is logged as `not checked: catalog incomplete (runtime_limit)` or `(api_call_limit)`. The log lists events in a fixed order whatever the day's starting artist, so it changes only when an outcome does.

Every completed run, dry or applied, rewrites `reports/provider-sync/<provider>-event-sync.md`: one row per selected event with its action and a note (`not checked: catalog incomplete (<reason>)`, `no qualifying listing (…)`, or `ambiguous: …`). The workflow commits it with the provider PR, and also opens that PR for the log alone when no link changed but the log's outcome rows did (timestamps and run counters never trigger one). A filtered run (`--artist`, `--limit`) replaces its own events' rows in place and carries the rest over; an `--artist` run also drops that artist's earlier rows it did not check, so they read as "no recorded check" rather than a stale outcome. `scripts/report-link-coverage.mjs` reads the notes as coverage evidence, so a marketplace gap is reported as unchecked, not listed or ambiguous instead of "no recorded check". Events the sync never selects (no registry entry, an apostrophe in the artist name, or a missing city or venue) still read as "no recorded check".

The snapshot workflow reads the exact stored provider event ID. It skips missing/conflicting price or currency observations. Only providers with approved numeric feed data and enabled schedules write D1; other provider lanes remain manual and price-disabled. Check workflow YAML and `docs/OPERATIONS.md` for current activation rather than copying campaign IDs or schedules here.

Full-roster Impact marketplace snapshot runs keep the show-priority list first, then visit unchecked events and the oldest completed price checks. A run that reaches its fetch deadline therefore leaves the next run's oldest work at the front rather than repeatedly refreshing the same prefix. Completed no-price and unusable checks also move back; a failed lookup records nothing. The ordering reads each provider's own `provider_price_checks` rows and falls back to file order if that read fails. Final-48-hour passes retain their nearest-show-first order.

Snapshot cadence is bounded on two sides. The cron interval sets how stale a displayed price can be on average; `DEFAULT_FRESHNESS_HOURS` in each snapshot script sets the hard cap, and **must stay strictly larger than the cron interval** or rows expire between runs and badges blink out. Keep the two in step whenever either changes.

The snapshot writers are append-only against `provider_pricing_history` — both self-tests assert the generated SQL contains no `DELETE`/`UPDATE` for that table. Retention is therefore a separate step, `scripts/prune-provider-pricing-history.mjs`, which is dry-run by default and only ever emits a provider-scoped, cutoff-bounded delete (so it seeks `idx_provider_pricing_history_provider_observed` rather than scanning). Scheduled apply runs prune the lanes they just wrote; preview dispatches never delete.

The same writers also capture internal timing evidence through their price-check
import. Unlike change-only history, unchanged observations and failed/incomplete
lookups compete for the six checkpoints. Nearest prices and attempt outcomes are
retained separately in compact, permanent D1 rows, with showtime and schedule
revision. The 90-day history prune never touches those tables. The public cache
is written first; a failed analytical/check import leaves prices published and
fails the collection CLI so the coverage gap is visible. Extra half-hour ticks
use `--within-hours 48`; the full roster remains hourly. See
[ARCHITECTURE → Internal historical price timing foundations](ARCHITECTURE.md#internal-historical-price-timing-foundations)
for selection, cohort and claim rules, and [OPERATIONS → Price snapshot cadence](OPERATIONS.md#price-snapshot-cadence)
for rollout and rollback.

## Derived files and reports

Any event-data write must regenerate:

- `public/data/events/<artist>.json`
- `public/data/events-index.json`

Run `npm run events:partition`. Generated provider reports live in `reports/provider-sync/` and are operational evidence, not policy or current-state authority.

## Link-coverage reporting

```bash
npm run report:link-coverage          # human report
npm run report:link-coverage:json     # machine-readable
npm run report:link-coverage:check    # fails on zero-link upcoming events
```

`scripts/report-link-coverage.mjs` answers "how many checked ticket sites does each upcoming date actually lead to?" using `scripts/lib/event-link-coverage.mjs` — an offline mirror of the runtime `providerEventPublishable`, provider-enabled, and URL-shape gates, also read by the SeatGeek enrichment prioritiser so the report and the scheduler cannot disagree. It reports the 0/1/2/3+ distribution and groups low-coverage upcoming events by artist, country, and cause (missing/invalid time data, provider not configured, no qualifying provider listing, ambiguous match, unprocessed/API-cap). Cause attribution reads the committed audit logs in `reports/provider-sync/` tolerantly: a missing or restructured log simply contributes no evidence.

`--check` runs in `test:mvp`. **A zero-link upcoming event fails the build** — a listed date that leads nowhere is the state this pipeline exists to prevent. A one-link event is a reported **warning**, never a failure: a provider genuinely not listing a show is an allowed outcome, and forcing a second link would mean inventing one. Nothing is generated into the repository; the automation evidence that belongs in git already lives in `reports/provider-sync/`.

## Validation

Run the relevant provider self-tests plus:

```bash
npm run docs:check
npm run providers:identities:validate
npm run validate:cta-provider-state
npm run report:link-coverage:check
npm run events:validate:prod
npm run events:validate:partitions
npm run test:mvp
git diff --check
```

If event data changed, inspect the diff for unexpected changes to `verification_status`, Ticketmaster fields, provider URLs/provenance, and `tour_name`. A provider tool must only touch the fields documented for its lane.

### Official organizer and event end

The tracked-event snapshot preserves only the official `promoter.name` / `promoters[].name` and `dates.end.dateTime` fields for metadata enrichment. Anonymous or internal promoter-account labels (including promoted-by-venue, undefined/miscellaneous promoters, do-not-use accounts, price groups and mailing-list/news accounts) are omitted rather than presented as organizations. Names matching the event artist, venue, or embedded source attractions/venues are also withheld: a matching account does not independently verify an organizer role. Independently named co-organizers remain eligible. The sync also clears stored anonymous or artist/venue identity labels without requiring a replacement name, including when a newly verified venue change creates the ambiguity; missing source fields still preserve genuine recorded names. The identity-checked, blocker-free nightly sync stores names as `organizer_names` and an explicit event end after the start as `end_datetime_iso`. Both appear visibly on cards and event pages and in their MusicEvent nodes. Missing fields leave existing facts intact; a changed start clears an old end unless the same response supplies a valid replacement. Both end-time qualifiers (`approximate` and `noSpecificTime`) must explicitly be false; an affirmative qualifier clears a previously stored exact end. Sales-window end dates are never event ends. Older snapshots remain compatible and enrichment arrives as fresh snapshots are collected.

### What each verification date means

Three different dates are stored, and none of them is a blanket "everything re-checked today" stamp (checked 2026-11-07):

- `artists.json` `last_verified_at` is bumped by `scripts/bump-verified-dates.mjs` in the daily audit. It moves only for an indexable artist with no actionable link failure, no WAF-blocked link and no missing, changed or erroring Ticketmaster date in that day's audit, and only when the Ticketmaster audit itself reported `ok`. It renders as "ticket links checked automatically against the ticket site on <date>" on the artist page, and is withheld on an empty board. The artist page prints (and uses as `dateModified`) the later of this date and the newest `verified` seller-link `last_verified_at` on one of the artist's upcoming dates (`newestLinkCheckDate` in `functions/[[path]].js`), because the daily audit holds the artist date while Ticketmaster and SeatGeek answer the link checker 403. Since 2026-11-21 a blocked Ticketmaster or SeatGeek link on an upcoming event stops holding the artist only when an API check of that same event is on record (`scripts/lib/api-confirmed-links.mjs`): the Discovery audit fetched the event cleanly and the URL carries its id, or the SeatGeek verifier stamped that exact URL `verified` within 7 days; a TicketWeb link (Ticketmaster's storefront, refused host-wide by the runner) follows the Ticketmaster rule and also needs a Discovery id on the event. Every other blocked link still holds. Nothing is written back to `artists.json`.
- `events.json` `last_verified_at` (and `provider_links.ticketmaster.last_verified_at`) is stamped by the nightly field sync, `stampVerified` in `scripts/apply-tm-updates.mjs`, only when that night applied at least one Ticketmaster change to the row with no blockers. An unchanged row keeps its older date, so the date understates freshness rather than overstating it. It renders as "Details last checked" on the event page and as `dateModified`. A row added before stamping existed, or never changed since, has none, and the page then shows no date.
- `provider_links.<seller>.last_verified_at` is written by that seller's own sync, and the sellers differ:
  - SeatGeek (`verify-seatgeek-events.mjs`) and Vivid Seats (`sync-vividseats-events.mjs`) re-check a verified link once it is 3 or more days old, within each run's caps, and re-stamp it when it still passes. An old date on these lanes means the link has not been reached by a recheck since then.
  - The Impact lanes (TicketNetwork, Ticket Liquidator, StubHub International) re-check a stored link whenever that night's run reaches its artist (runs rotate and are capped). When the same run's full matcher confirms the stored link against the live listing, the outcome is `refresh`: only `last_verified_at` moves to today (url and id untouched); a link not reached, not confirmed, or incomplete keeps its date. The run summary reports these as "Verified dates refreshed", separate from "Verified provenance written" (first-time verification). Links last stamped before this change carry their original date until the run reaches them again.

  SeatGeek's capped runs check unverified links first (rotating daily), then stale proofs oldest `last_verified_at` first, then fresh `needs_recheck` proofs.

  In both cases the seller's price and its own "checked" time come from the price snapshots, never from this field.

### Ticket limit, age rule and genre

The snapshot also keeps `ticketLimit.info`, `ageRestrictions.legalAgeEnforced` and each classification's segment, genre and sub-genre names (`snapshotFields` in `scripts/lib/tm-event-snapshot.mjs`). `buyingFacts` in `functions/_event-metadata.js` turns them into `ticket_limit`, `legal_age_enforced` and `genre`: a limit only when the text states exactly one number from 1 to 50 (a presale with its own cap makes it ambiguous, so nothing is stored), the age flag only when explicitly true, and the genre only from a single primary Music classification. `validate-events.py` enforces the same shapes. Event pages show "Ticket limit" and "Age rule" rows in Event details; genre is not rendered yet.

Public Ticketmaster sale dates are not resale-offer `validFrom` dates. No stock claim or offer is generated from a ticket link, lifecycle status, or price observation. Those warnings remain until the corresponding approved provider supplies exact-offer evidence.
