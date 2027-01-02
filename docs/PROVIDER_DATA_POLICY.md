# TourTicketCompare Provider Data Policy

This document defines how TourTicketCompare uses data from ticket providers, affiliate networks, and external APIs.

---

## Safe Model

> Verified ticket links first. Approved provider price snapshots may be displayed and retained only when the provider's rights, exact-event mapping, feature flags, source, and freshness gates all pass. Final prices, fees, availability, delivery terms, and checkout terms are always confirmed by the ticket provider.

---

## Ticketmaster

**Role:** Official event verification source and official ticket link source.

**What Ticketmaster data can be used for:**
- Verifying that an event exists (via Ticketmaster Discovery API, with `TICKETMASTER_API_KEY`)
- Providing artist-level and event-level ticket links (via `/api/out` using verified plain, unmonetized Ticketmaster destinations)
- Populating event show cards with date, venue, and city information

**What Ticketmaster data cannot be used for:**
- Public price display, unless `TICKETMASTER_DISCOVERY_PRICE_CHECKS_ENABLED=true` and the price data is confirmed displayable
- "Lowest price from Ticketmaster" or equivalent claims unless live, timestamped, approved price data is shown

**Affiliate status: none (plain links only).**
The site was removed from the Ticketmaster affiliate programme. All Ticketmaster links — artist-level entries in `/api/out` (`VERIFIED_TICKET_LINKS`) and event-level `ticketmaster_url` redirects — are plain, unmonetized `https://www.ticketmaster.com/...` URLs. There is no Impact Publisher Tag (`public/impact.js` was removed), no `ticketmaster.evyy.net` shortlinks, and `/api/out` never calls the Impact API for a Ticketmaster redirect.

Only plain `ticketmaster.com` (and allowlisted country-TLD) URLs pass `validateConfiguredRedirect` in `functions/api/out.js`; `PROVIDERS.ticketmaster.trustedAffiliateHosts` is empty. As always, do not invent URLs: only use a Ticketmaster URL that has been confirmed from the Ticketmaster API or another trusted source.

**Daily API cap:**
`TICKETMASTER_DAILY_CAP` (default 1000) limits Discovery API calls per day. Stale cached data is served when the cap is hit.

---

## Research source assessment

The internal [UK concert activity prototype](ARCHITECTURE.md#internal-uk-concert-activity-research)
uses only existing reviewed TTC event facts. The selected-artist catalogue
cannot establish national market coverage. Its public research, redistribution
and archival rights have not been established; production event-link permissions
do not establish those rights.

Feasibility reviewed **2026-10-23** against Ticketmaster's official
[Discovery Feed 2.0 documentation](https://developer.ticketmaster.com/products-and-docs/apis/discovery-feed/):
country files include GB in JSON/CSV, accessed with a developer API key. Metadata
includes update time, event count and checksum. Event IDs, location, dates,
status and classifications could support a source-scoped extract without TTC's
artist-roster selection. This remains Ticketmaster ecosystem coverage, not all
UK concerts. A future adapter must filter music/concerts, reject ancillary and
multi-day products, resolve duplicate listings and validate geography.

The [General Terms of Use](https://developer.ticketmaster.com/support/terms-of-use/)
(page dated 2023-06-27, reviewed 2026-10-23) constrain commercial use and caching
to reasonable service periods, and require requested content removal within
24 hours. They do not establish TTC's specific research/press redistribution or
durable snapshot retention rights. Do not infer a fixed 24-hour retention limit
from the removal deadline. Obtain applicable confirmation before collecting a
research archive or releasing a report, including attribution and removal terms.

**Owner confirmation, 2026-10-23.** The owner confirmed that research publication, redistribution and archive rights are established, with no issues. That records the owner's statement; it does not test feed entitlement or add approved hosts.

No feed request, download or entitlement test was made for this milestone.
Runtime key presence does not prove feed entitlement. The documented host is
`app.ticketmaster.com`, while this task's runtime allows `api.ticketmaster.com`;
feed metadata may also direct downloads to storage hosts. A permitted collector
would need the documented host and actual returned download hosts approved in
the environment configuration, with checksums and complete-extract validation.
It must stay separate from artist ingestion and must not change affiliate links.
The MVP therefore ships the internal prototype; source collection and publication
remain blocked, with no fresh feed data retained.

## SeatGeek

**Role:** Primary affiliate provider (Impact network). Artist-level and event-level.

**Operational model:** SeatGeek is an approved affiliate provider at artist and event level.

1. **Event-level:** `/api/out?showId=<id>&provider=seatgeek` resolves a verified event URL, enforces the SeatGeek event-path/host rules, wraps it server-side through Impact, and redirects. On a `needs_recheck` event the SeatGeek CTA requires its own verified provenance.
2. **Artist-level:** `/api/out?artistSlug=<slug>&provider=seatgeek` resolves a protected `VERIFIED_TICKET_LINKS` entry. The destination must be the performer-page URL captured from the SeatGeek API for the registry-verified performer ID and browser-verified before merge; never construct it from a name.

When runtime Impact configuration is absent or tracking generation fails, `/api/out` returns diagnostic JSON and no SeatGeek CTA renders. Current coverage and runtime activation are recorded in `PROJECT_STATUS.md`.

**Approved public display rights:**
- **Ticket links/CTAs:** approved for public display through verified SeatGeek destinations and server-side Impact wrapping.
- **Listed price:** owner-approved for public display when shown with SeatGeek attribution and the existing exact-event, approved-source, currency, timestamp, cache, and freshness checks (owner-confirmed 2026-10-19). This permission does not mean the current feed supplies prices: production has no SeatGeek snapshot rows, and a no-write check for a verified Lizzy McAlpine event returned no usable numeric pricing fields. Do not claim or display an amount unless a valid snapshot is present.
- **Side-by-side comparisons:** a verified, fresh SeatGeek snapshot may participate in same-event comparisons with its own provider attribution and check time. The comparison path remains inert while this client receives no numeric SeatGeek rows.
- **History:** approved for archival and historical display when the provider/source attribution and observation time remain attached.
- **Fees/final checkout total:** not approved from TourTicketCompare data. Users must confirm fees and final totals on SeatGeek.
- **Inventory/availability counts:** remain prohibited; do not say tickets are available, sold out, limited, or scarce from SeatGeek inventory data.

**Constraints:**
- The destination host is `seatgeek.com` (the only allowlisted SeatGeek host). Generic search/venue URLs are rejected on the event lane; the artist lane accepts only the hand-verified performer-page constants in `VERIFIED_TICKET_LINKS`.
- **SeatGeek price snapshots may display only behind their source and freshness gate:** they must come from the approved SeatGeek partner API, pass `SEATGEEK_PRICE_DISPLAY_ENABLED=true`, match a valid verified `seatgeek_url` for the exact event, use a cached row with `source='seatgeek_partner_api'`, carry currency and a timestamp, and be hidden when stale. Do not scrape, invent, or manually enter prices.

---

## Vivid Seats

**Role:** Second affiliate provider (Impact network, approved), live for verified event-level links.

**Operational model:** Vivid Seats is an approved event-level Impact provider. A CTA requires a strict `/production/<numeric id>` destination, matching `provider_links["vivid-seats"]` provenance, runtime configuration, and successful server-side tracking. Artist-level entries are separate scope. Current coverage and workflow state are recorded in `PROJECT_STATUS.md`.

**Approved public display rights:**
- **Ticket links/CTAs:** approved and live for event records that pass the per-event provenance, URL-shape, runtime configuration, and redirect gates.
- **Listed price:** approved for public display from the approved Vivid Seats feed when `VIVIDSEATS_PRICE_DISPLAY_ENABLED=true` and the cache/source/freshness gates pass.
- **Machine-readable redistribution (JSON-LD `offers`):** owner-confirmed with the programme 2026-07-22. A schema.org Offer may mirror the visible snapshot under the schema-offers exception in `SAFE_PUBLISHING_RULES.md` (flag-gated, badge-mirroring, `priceValidUntil` = the row's `expires_at`, no availability).
- **Side-by-side comparisons:** approved for the same verified event with another fresh approved provider snapshot. TourTicketCompare may identify the lower listed snapshot and the price difference. SeatGeek may participate when its snapshot passes the same display gates and the price appears on the SeatGeek CTA; it is not a static SEO route-eligibility lane until this client has reliable numeric data.
- **History:** approved for archival and historical display when the provider/source attribution and observation time remain attached.
- **Fees/final checkout total:** not approved from TourTicketCompare data. Users must confirm fees and final totals on Vivid Seats.
- **Inventory/availability counts:** remain prohibited; do not say tickets are available, sold out, limited, or scarce from Vivid Seats inventory data.

**Operations:** keep event provenance, runtime Impact configuration, exact-event price source, and freshness gates healthy. Tracking failures must remain diagnostic/fail-closed. Treat artist-level Vivid Seats entries as separate scope.

---

## TickPick and Gametime (prepared, dormant)

Two further Impact lanes (TickPick programme 10353, Gametime programme 10874) are registered in `functions/_impact-marketplace-config.js` and `scripts/lib/impact-marketplace-providers.mjs` with every public and price-display flag **default off** (`TICKPICK_*`, `GAMETIME_*` in `wrangler.toml`). The owner has not yet applied to either programme. Nothing renders, syncs or redirects for them: `/api/out`, `[[path]].js`, the sync and snapshot workflows, `catalog.json` and event data are untouched.

Activation order once a programme is approved (each step needs the owner's OK where it touches links or tracking):

1. Ask Impact whether the programme publishes an event catalog (event IDs, URLs, prices). Set `IMPACT_<NAME>_CATALOG_ID`; the default is deliberately empty so the sync fails closed.
2. Read-only dry run of the provider sync for a handful of artists; review matches by hand. Links are written only on an exact artist, venue, city and venue-local date match.
3. Add the lane to `/api/out` (allowlist, tracking-URL env and program-ID maps), the event-page lane lists, `catalog.json` and `provider-identities.json`. Protected files: explicit scope required.
4. Flip `*_PUBLIC_ENABLED`. Price display stays off until a snapshot dry run shows usable rows and written rights to show prices are held.

Price basis (people-first rule): TickPick's listed prices include fees; Gametime's listed prices include fees only behind a toggle. A price is shown only with its confirmed basis stated beside it, and prices with different bases are never compared in one "cheapest" claim. If a basis cannot be confirmed for a lane, it is link-only. Button order is never set by commission.

## TicketNetwork, Ticket Liquidator, and StubHub International

These are three independent provider lanes over the shared Impact Catalogs integration. StubHub International is explicitly separate from StubHub US/Canada. Current activation, coverage, and feed constraints are recorded in `PROJECT_STATUS.md`.

The implementation includes:

- `scripts/sync-impact-marketplace-events.mjs`: catalog keyword lookup for registry-verified artists, followed by exact artist/campaign and event-field validation; a candidate is written only when artist, venue, city, and venue-local date agree unambiguously. It writes only the provider's top-level event URL plus `provider_links.<provider>` event ID, URL, verification date, and listing state. Incomplete catalogs never clear a stored link.
- `/api/out`, `/api/shows`, SSR, and client rendering: provider-specific host allowlists, verified-provenance checks, server-side Impact wrapping, and separate public/display flags.
- `scripts/snapshot-impact-marketplace-prices.mjs`: cache-only display writer fed by an exact stored provider event ID. Conflicting prices or currencies are skipped.
- A manual event-sync workflow whose apply mode opens a review PR and never auto-merges. The shared snapshot workflow schedules only provider lanes with approved numeric price data; non-numeric lanes remain manual and price-disabled.

**Activation evidence and continuing runtime requirements:**

1. The verified SeatGeek-scoped Impact account exposes the exact provider campaign and catalog. A later 401/403 or campaign mismatch is a hard stop for ingestion.
2. Event links and any displayed listed-price snapshot must originate from the approved catalog feed and retain the required affiliate/provider disclosure. Catalog membership does not permit invented inventory, fees, or checkout-total claims.
3. Sample catalog event URLs and tracking redirects were browser-verified against artist, venue, city, and date. New or ambiguous matches remain withheld.
4. The public lanes default on; an explicit provider `*_PUBLIC_ENABLED=false` remains the emergency kill switch. TicketNetwork and StubHub International price display default on behind exact-ID/source/freshness/cache gates. Ticket Liquidator price display defaults off while its feed lacks numeric `CurrentPrice`. **Rights to display its pricing were owner-confirmed on 2026-09-12** ("show pricing where available"), so rights are no longer the blocker; the feed is. Enabling it needs, in this order: a read-only dry run of `impact-marketplace-price-snapshots.yml` (`provider: ticket-liquidator`, `apply: false`) showing a non-zero `usable` count, then the provider added to that workflow's scheduled matrix, then a scheduled apply run that actually writes rows, and only then `TICKETLIQUIDATOR_PRICE_DISPLAY_ENABLED=true`. Step 2 is one change, not two: the workflow's scheduled matrix and the `snapshotsScheduled` flag for this lane in `scripts/check-price-snapshot-freshness.mjs` must move together, because that script's self-test reads the workflow and asserts the two agree. Flipping the display flag first shows nothing and alarms nothing — the `/api/shows` gate is fail-closed on a cached row, and the freshness probe treats a lane as expected only when the flag is on **and** `snapshotsScheduled` is true, so the lane stays correctly "not expected" until a writer exists. Adding it to the scheduled matrix first, before the dry run, is the shortcut that actually breaks something: it turns that hourly lane red on every tick, because its automated-write gate fails the run when `usable` or `written` is zero.
5. **Machine-readable redistribution (JSON-LD `offers`):** owner-confirmed 2026-07-22 for **TicketNetwork and StubHub International only** — schema.org Offers may mirror their visible snapshots under the schema-offers exception in `SAFE_PUBLISHING_RULES.md` (flag-gated, badge-mirroring, `priceValidUntil` = the row's `expires_at`, no availability). Ticket Liquidator is excluded (no numeric price lane, display off), and confirmation is never inferred between StubHub International and StubHub US/Canada.

6. **History:** approved for archival and historical display when the provider/source attribution and observation time remain attached — the same grant SeatGeek and Vivid Seats carry above. **Owner-confirmed 2026-09-21** for **TicketNetwork and StubHub International**, recorded here at the point of confirmation because this section previously documented CTAs, listed price and JSON-LD redistribution but never historical display, while `/api/price-history` had been serving these lanes' history since Phase 1. Ticket Liquidator is excluded for the same reason it is excluded everywhere else: no numeric price lane, display off. Attribution is not decorative — a displayed historical figure must name the provider that recorded it and the instant it was observed, which is why `functions/_event-price-low.js` returns those fields and cannot express an anonymous minimum.

Campaign/catalog IDs and credential routing are server-side configuration and must not be copied into public or stable documentation. Verify them through the provider workflow and record only non-secret current activation in `PROJECT_STATUS.md`.

No inventory/scarcity claim, final-price claim, scraping, cross-provider event guess, or untracked affiliate fallback is permitted. Generic search links are permitted only as the "Check prices" button below and, for the same four sites and with the same links, in the artist page's "Where to buy" list (owner request 2026-12-29), where each is labelled "Search for <artist>" and says it is not one date.

**What the stored price history is, and is not (verified 2026-12-08, for anyone citing it).** `provider_pricing_daily` is never pruned and holds one row per show, site, currency and UTC day from 2026-07-22 (140 of 140 days present at 2026-12-08, Vivid Seats, TicketNetwork and StubHub International only; SeatGeek and Ticket Liquidator are not stored). Each row keeps the site's lowest listed starting price only: first, last, lowest and highest of the day, the observation count, and first and last capture times. A row with `observations = 0` is a carry-forward of an earlier reading, dated by `last_observed_at`; it is not a fresh check, and about 45% of rows on a given day are carried (the Impact request cap leaves some shows unchecked between runs). Every row is USD, including non-US shows, where the figure is provider-converted. No fee basis, face value, average, percentile or ticket count is stored: the provider feeds return none, so `inventory_count` is empty everywhere. `event_date` is the show's UTC start time (it ends in `Z`), not venue-local time, so a US evening show can fall on the next calendar day. `low_price_max` can include a provider's placeholder price (TicketNetwork's very high lows), so use medians or the daily minimum and state any exclusion. The raw `provider_pricing_history` table is pruned to 90 days; the rollup is the long-term record, and `scripts/export-price-history.mjs` makes an off-platform copy on demand, run by hand into private storage (never a public release or artifact).

**"Check prices" on dates with no matched resale link (owner-approved 2026-10-25).** An artist-page show card with no matched link on a resale site offers one "Check prices" button for that site, always through `/api/out` and Impact-wrapped with the Sub ID, and always captioned as not this date. SeatGeek goes to the artist's verified performer page. TicketNetwork, Ticket Liquidator, Vivid Seats and StubHub International (stubhub.ie) go to a search for the artist's name, built server-side by `/api/out` from `artists.json` (`SEARCH_CHECK_URL_BUILDERS`; the request carries no destination). A provider gets a search link only after its URL shape is confirmed live. These buttons make no price claim, carry no `showId`, never replace a matched button, never appear on held or on-sale-pending dates, and report `cta_location = event_card_check`.

---

## AI assistant lookup (on for a trial)

`/api/mcp` (`functions/_ai-app.js`, `functions/api/mcp.js`) is a read-only lookup for AI assistants: any artist with a live artist page, each date's listed price from StubHub International, TicketNetwork and Vivid Seats, and links to our own pages. It is on for a trial from 2026-12-26 (owner approval); set `AI_APP_ENABLED` to `"false"` and it answers 404.

**Permission, owner-confirmed 2026-12-26.**

- StubHub International, TicketNetwork and Vivid Seats said yes to their listed prices being shown inside AI assistant apps. This covers this lookup; it does not change the off-site conditions below (no ranking of sites as cheapest), which the lookup also follows.
- The owner confirmed Ticketmaster's show dates and venues can be used there. Ticketmaster prices and links stay out. For reference, its published [general API terms](https://developer.ticketmaster.com/support/terms-of-use/) (last updated 2023-06-27, read 2026-12-26) do not mention AI, but do bar deriving revenue from use of the API. That line concerns every commercial use of the data, not only this lookup.

The privacy page wording shows only while the flag is on. The trial approval does not cover submitting it to any directory, which needs the owner's approval each time. Approved so far: the Claude connector directory (owner submits) and the official MCP Registry (2026-12-27, name `com.tourticketcompare/prices`; `public/.well-known/mcp-registry-auth` is its public domain proof). Registry versions cannot be edited or deleted, only superseded.

The lookup limits itself to 30 uncached lookups and 120 requests a minute in each running copy of the function. A site-wide limit would be a Cloudflare WAF rule.

SeatGeek is excluded: its API terms bar making its materials available to AI applications (read 2026-12-26 from a stored copy of seatgeek.ca/api-terms; SeatGeek blocks automated reads). Ticket Liquidator has no price feed and Ticketmaster is link-only. No seller, date or city is ranked.

---

## Off-site use: social posts and press

**Owner-confirmed 2026-10-17** for **Vivid Seats, TicketNetwork and StubHub International**: each programme replied yes to the request in which the owner asked to use their listed-price snapshots off the site, in two ways:

- **Social posts** on TourTicketCompare's own accounts, linking to the site's event page.
- **Press use:** price figures sent to journalists in a pitch, and figures in a published data story that a reporter may quote.

The request set these conditions, and they bind every off-site use:

- Every figure names the provider, carries its capture time, and is called a listed price, never a checkout total.
- Only figures that already pass the on-site display gates (exact-event mapping, approved source, freshness) may be used, and aggregates are built only from such snapshots.
- No ranking of sites as cheapest, and no availability, scarcity or inventory claims.

SeatGeek was also asked and said yes, but it has no numeric price lane, so there is nothing to use. Ticket Liquidator was not asked and stays excluded. As everywhere else, confirmation is never inferred between StubHub International and StubHub US/Canada.

**One site, across cities, in a data story (owner decision 2026-10-18).** The request above named this use in a published data story ("across [N] shows, [provider]'s lowest listed price was ..."), which each programme approved, and the owner confirmed the scope on 2026-10-18. Only in the "same tour, different city" data story (`--story city-prices`, docs/BLOG.md) and in the single-artist city report below may one site's figures for different dates of one tour be set side by side, with its highest and lowest city named and the gap between them. Conditions: each figure is the next date in its city on that one site, never a minimum across a city's dates; it passes the live display gate, including that site's buttons rendering in production; it is under 72 hours old and carries its capture time; one country and one currency per tour; no conversion; sites are never compared or ranked. This does not allow on-site "<city> tickets from <price>" claims (see "Starting prices are separate listings" below).

**Single-artist city report (owner decision 2026-10-23).** The owner approved the same use for one artist's tour in the artist city research (`--story artist-cities`, docs/BLOG.md), published as `/blog/<artist>-tour-ticket-prices-by-city`. Every condition above applies unchanged, and the build also refuses the report unless 8 or more cities are priced and more than half of the tour's cities in that country are priced; cities left out and other countries' dates are named on the page. It does not allow ranking the dates inside one city, comparing sites, or on-site "<city> tickets from <price>" claims.

This grant covers rights only. A claim about price behaviour, such as prices falling before a show, still needs evidence that meets its own bar, and every automated publish path stays under `SAFE_PUBLISHING_RULES.md`.

**Final-week price moves (owner decision 2026-10-30).** One timing claim has met its bar and is published at `/blog/do-concert-ticket-prices-drop-in-the-last-week`: for US shows, the lowest listed price the day before a show was lower than seven days before at at 57% of shows, and show day itself showed no clear direction. The bar was 50+ shows, 15+ artists, no artist over 20% of the sample, an artist-weighted share above half, two months of history and every site agreeing on its own. Refreshed 2026-12-16 and still met: 1,177 shows, 143 artists, largest artist 33 shows (2.8%), weighted share 52.9% to 60.4%, each site 55% to 58% (first published 2026-10-30 at 421 shows, 59%). A month-out comparison (666 shows, 88 artists, 63% lower, 30 to 7 days out 55% with an interval that includes half) is reported in the post but 30 to 7 days alone is not claimed. The post compares each site only with itself, names the sites and dates, and makes no forecast. Figures are in `reports/data-stories/do-concert-ticket-prices-drop-in-the-last-week/figures.json`. This does not allow other timing claims (a month out, non-US shows, a single artist) without their own evidence.

**First-fortnight price moves (2026-11-03, under the owner's 2026-11-02 approval for data stories that pass checks).** A second timing claim is published at `/blog/do-resale-ticket-prices-drop-after-a-tour-goes-on-sale`: for US shows on newly listed tours, the lowest listed price 14 days after TourTicketCompare first recorded a price for a show was lower about twice as often as it was higher (788 lower, 390 higher, 430 within 2%, of 1,608 shows by 100 artists; largest artist 60 shows; artist-clustered share lower 43% to 55%; falls outnumbered rises on every site). The post claims only that falls were more common than rises, not that most shows got cheaper, and says the first recorded day is when TourTicketCompare first recorded a price (which can be on-sale day or later), not the official on-sale date, so it makes no on-sale-day claim. It compares each site only with itself, names the sites and dates, and makes no forecast. Figures are in `reports/data-stories/do-resale-ticket-prices-drop-after-a-tour-goes-on-sale/figures.json`.

**Weekday check (2026-11-22, under the owner's 2026-11-02 approval for data stories that pass checks).** Published at `/blog/is-there-a-cheapest-day-to-check-resale-concert-prices` as a myth-check, not a timing claim: for each show and site, the lowest listed price on each UTC weekday against the other readings within three days, 15 September to 18 November 2026, at least 14 days before the show (269,153 readings from complete seven-day windows, 3,924 shows, 230 artists, largest artist 4.0% of readings). Monday to Wednesday ran 0.7 percentage points above Friday and Saturday, the same direction on every site, but the gap is a quarter of a normal day-to-day move, the grouping was chosen after looking, and July to mid-September showed nothing. The post says so, never says to buy on a particular day, compares each site only with itself, names the sites and dates and makes no forecast. Not an allowed claim: "cheapest day", "best day to buy", any saving. Figures and query are in `reports/data-stories/is-there-a-cheapest-day-to-check-resale-concert-prices/`.

**Multi-night runs (2026-11-22, re-run 2026-11-29, under the owner's 2026-11-02 approval for data stories that pass checks).** Published at `/blog/weekend-or-weeknight-multi-night-concert-ticket-prices`. For US runs of 2 to 6 nights, each night's lowest listed price against its run's average on the same site and day (days with every night priced only), Friday and Saturday against other nights, 15 September to 28 November 2026, at least 14 days before the first night. 108 runs, 281 shows, 62 artists, largest artist 11% of readings; Friday and Saturday ran 7.5 percentage points higher (artist median 8.2, quartiles -0.3 and 20.2), 69% of artists the same way, higher on every site (StubHub International 12.1, Vivid Seats 11.8, TicketNetwork 6.1) and in both periods (10.6, then 8.7). It meets the pooled-claim bar above. It compares each site only with itself, names the sites and dates and makes no forecast. Not an allowed claim: "cheapest night", "best night to buy", any saving, or a claim about availability. Figures and query are in `reports/data-stories/weekend-or-weeknight-multi-night-concert-ticket-prices/`.

**Is it worth waiting? (2026-11-03, owner pick).** `/is-it-worth-waiting` restates the published first-fortnight and final-week counts (constants in `functions/_worth-waiting.js`, mirroring the data-story figures) and adds a live per-artist table: for upcoming US shows, each approved site's last lowest listed price on yesterday's UTC day against 14 days earlier, same site and show only, median across sites, counted as lower, higher or within 2%. It shows counts and sample sizes (artists need 5+ compared shows), never prices saved, a forecast or a guarantee. Event pages show one line with the cheapest listed price for that date (site and capture time, from the same lanes as the buttons) and the day-one counts, only when a captured price exists.

**Cheapest-tickets pilot (owner approval 2026-11-16; built 2026-11-21).** Three single-artist posts at `/blog/how-to-get-the-cheapest-<artist>-tickets` (Metallica, Zach Bryan, Olivia Rodrigo) show, for one artist, the lowest dates by Vivid Seats and TicketNetwork figure, each site's own price beside it, and a descriptive before-the-show comparison (about 30 days out against 2 days out, each site against itself, same show, finished shows only, sample size stated). StubHub International is left out on North American dates (placeholder prices), UK and Europe dates are left out (basis unconfirmed), and the post gives no best day to buy or forecast. Figures are in `reports/cheapest-guides/<artist>/figures.json`; measurement is read four weeks after launch (see the PR).

**Price movers (2026-11-24, owner approved the return-visits plan).** `/price-movers` (`functions/_price-movers.js`) lists shows where one approved site (Vivid Seats, TicketNetwork, StubHub International) has a held fall in its lowest listed price: at least 20% and 20 in the listed currency below the reading 6-8 days earlier, on the last two daily readings, 3+ readings, show 3+ days away, newest reading under 30 hours old, same show, site and currency only. It reads the stored top-priority shows from `provider_pricing_daily` (SELECT only) and uses the same trigger as the price-drop post drafts (`DROP_RULES`; keep the two in step). Each row prints the site, both dated prices and the check time with "Fees not confirmed", and links to the show on its artist page, so no affiliate or `/api/out` logic is involved. No forecast, no ranking of sites, no savings claim. Launched `noindex` (`PRICE_MOVERS_INDEXABLE`) and absent from the sitemap and llms.txt; indexing is a later reviewed PR.

**Concert tickets this week (2026-11-25, owner approved).** `/concert-tickets-this-week` (`functions/_tickets-this-week.js`) lists concerts in the next 7 days that have at least two verified seller links and, after the normal price lookup, a dated approved listed price. It renders the same price panel, CTA gates and `/api/out` links as the home and on-sale panels (`ctaLocation=this_week_answer`, an analytics label only); a date with no price is left out, a cancelled or postponed date is never listed, and sellers are not reordered. Launched noindex. From 2026-12-21 it is indexable for a 14-day test (owner OK), US shows only (`normalizeCountry`, because events.json files most US shows as "United States Of America"), only dates where at least two sellers have a dated price, up to 8 dates per artist, and it serves noindex on a day with no priced date. A price read that fails (database overload or timeout) is not "no priced date": the page then answers 503 with `Retry-After: 120` and `Cache-Control: no-store`, keeps its indexable signal, and prints no price or link. The existing StubHub North America low-price guard still hides a StubHub figure under half the other sellers' (the date stays). Flip `TICKETS_THIS_WEEK_INDEXABLE` back only in a reviewed PR.

**City index (2026-11-06, under the owner's 2026-11-02 approval for data stories that pass checks).** Published at `/blog/cheapest-us-cities-to-see-a-concert-tour`: for US tours with 5+ priced dates, each metro's median daily lowest listed price relative to the tour's median show, then the median across tours (12+ tours per metro in October 2026, 10+ in September; 105 to 116 tours and 1,651 to 1,849 shows per site in October; no tour over about 3% of shows). The post names only metros that agreed on Vivid Seats and TicketNetwork in both months (cheaper: Pittsburgh, Nashville, Miami; dearer: New York, San Francisco), compares each site only with itself, and says the fee and display basis of listed prices is unconfirmed and can differ by state. Figures are in `reports/data-stories/cheapest-us-cities-to-see-a-concert-tour/figures.json`.

**Day-to-day price moves (2026-11-06, same approval).** Published at `/blog/how-often-do-resale-ticket-prices-change`: for US shows with 30+ priced days from 1 September to 2 November 2026, how often each site's lowest listed price for the same show was unchanged overnight, moved 20%+ overnight at least once, or doubled between its low and high (533 to 1,233 shows and 58 to 82 artists per site; largest artist about 10%). It also reports back-to-back nights at one venue with no consistent direction on any site. It is descriptive only and makes no forecast. Figures are in `reports/data-stories/how-often-do-resale-ticket-prices-change/figures.json`.

**Monthly tour movers (2026-11-06, same approval).** Published at `/blog/which-tours-got-cheaper-on-resale-november-2026`, the first of a monthly series: for upcoming US dates, each site's lowest listed price compared only with the same date on the same site a month earlier (medians of three daily readings at each end, 5-7 October and 3-5 November 2026), 2,344 comparisons across 1,072 dates and 71 artists. It names tours by their median change only when they have 8+ dates, a move of 5% or more, and agreement on every site with 5+ of their dates (at least two such sites). Prices of $1,000 or more are excluded as placeholders and the exclusion is stated. It is descriptive and makes no forecast. Figures are in `reports/data-stories/which-tours-got-cheaper-on-resale-november-2026/figures.json`.

**Monthly tour movers, December edition (2026-11-20, same approval as the November edition).** Published at `/blog/which-tours-got-cheaper-on-resale-december-2026` with the same method and naming rule: upcoming US dates, each site compared only with itself (medians of three daily readings, 18-20 October and 17-19 November 2026), 3,220 comparisons across 1,530 dates and 93 artists. Readings of $1,000 or more are excluded as placeholders and the exclusion is stated. Descriptive only, no forecast. Figures are in `reports/data-stories/which-tours-got-cheaper-on-resale-december-2026/figures.json`.

**Held, not published (2026-11-06):** a UK-versus-US comparison of the same artists on the same site showed UK listings typically 1.4 to 1.8 times US listings, but the sites' fee, tax and currency basis for UK events is unconfirmed (UK rules require fee-inclusive display, and the sites return USD for UK events), so it stays unpublished until the basis is confirmed, like the cross-site gap.

**Relaxed data-story rules (owner decision 2026-11-02; the owner confirmed the affiliate partners also agree).** Data stories may (1) compare sites on the same show, naming each site, currency and capture time, (2) rank tours, cities or artists by price using history-based figures such as medians, stating the site, currency, date range, sample size and that they are listed prices, and (3) use figures older than 72 hours when they are dated. The dropped limits are the no-site-comparison condition and the live-snapshot-only condition above. Unchanged: no invented, scraped or hand-typed prices, no availability or scarcity claims, no checkout-total wording, no conversion between currencies without saying so, and a placeholder or outlier price (for example TicketNetwork's very high placeholder lows) is excluded and the exclusion stated. Generator guards in `scripts/lib/data-stories.mjs` still enforce the older limits until a PR changes them. Provider rights (owner, 2026-11-02): where a programme's written terms or the owner's confirmation with it allow a use, record that here and treat it as granted; affiliate approval alone still does not imply price rights.

---

## Ticombo (Partnerize), dark

Joined 2026-12-08 (Partnerize campaigns US, UK, Europe, Germany, Spain, LATAM, Mexico, APAC, Singapore; US is 7% CPA with a 30-day cookie). Source of event pages: the campaign's own Partnerize product feed (a private URL, never committed). `scripts/match-seller-feed.mjs` dry-runs it against our events; exact artist, venue, city and date matches only, ambiguous ones skipped.

- **Link only, no price.** The feed is in EUR for every country, its `min_final_sell_price` is `min_sell_price` x 1.35 while Ticombo's own event page shows `min_sell_price`, and fee basis and the currency a buyer sees are unconfirmed (checked 2026-12-21). Do not display or convert a Ticombo price until Ticombo confirms the basis and supplies a feed in the buyer's currency.
- **`/api/out` lane (`provider=ticombo`, showId only).** Reads the stored `ticombo_url` (an https `ticombo.com/<locale>/discover/event/<slug>` page, with `provider_links.ticombo.verified`) and builds `https://ticombo.prf.hn/click/camref:<TICOMBO_CAMREF>/pubref:<click id>/destination:<url>` at click time. `pubref` follows the existing `OUT_CLICK_ID_SUBID_ENABLED` switch. Dark unless `TICOMBO_PUBLIC_ENABLED=true` and `TICOMBO_CAMREF` is set; there is no artist-level link and no untracked fallback.
- **Data and button (US shows only, owner scope 2026-12-22).** `scripts/apply-ticombo-links.mjs --feed <local csv> --apply` writes `ticombo_url` and `provider_links.ticombo` (verified, dated) on exact US matches from a local copy of the feed (never commit the feed or its URL), then `npm run events:partition`. Rerun it to refresh `last_verified_at`; links for events that leave the feed are not removed automatically. The button is a plain "Check ticket site" link listed last, below every other seller (it is not in `PROVIDER_DISPLAY_ORDER`, so neither seller-order arm moves it), with no price (`approvedServerPriceLane` has no Ticombo source). `public/data/catalog.json` carries a `ticombo` provider (`public_enabled: false`; the runtime flag above governs it).
- **Live for US shows from 2026-12-22 (owner OK).** `wrangler.toml` sets `TICOMBO_PUBLIC_ENABLED = "true"` and `TICOMBO_CAMREF` to the Ticombo US campaign reference (the feed's own deep links carry a different campaign's reference and are never reused; the click-out builds its link from the stored event page plus this setting). Roll back by setting the flag to "false". Ticombo sales are paid through Partnerize, so they do not appear in the Impact ledger. Tested by `scripts/out-ticombo.test.mjs` and `scripts/ticombo-lane.test.mjs`. To check Partnerize recorded the clicks, run the manual `Partnerize check` workflow (read-only, no schedule; secrets `PARTNERIZE_APPLICATION_KEY`, `PARTNERIZE_USER_API_KEY`, `PARTNERIZE_PUBLISHER_ID`); it prints counts by campaign only.

## Impact Affiliate Network

**Role:** Affiliate tracking and link generation for approved providers.

**Server-side only.** `IMPACT_ACCOUNT_SID` and `IMPACT_AUTH_TOKEN` are secrets; they must never appear in public HTML, JavaScript, JSON, or documentation.

**What Impact integration does:**
- Generates tracking URLs via `POST /Mediapartners/{AccountSID}/Programs/{ProgramId}/TrackingLinks`
- Used in `/api/out` to wrap verified event deep links with Impact tracking
- Affiliate redirects fail closed when Impact tracking credentials are missing or the API call fails; no untracked affiliate redirect is emitted

**What Impact approval does NOT grant:**
- Blanket permission to invent prices, omit attribution, or compare mismatched or stale events
- Permission to present provider snapshot prices as final checkout totals

**Ticketmaster is an event-verification and link source, not a price source.** Do not present Ticketmaster data as a price or as a price comparison.

**Catalog capability flags are inert metadata.** The `pricing_type`, `supports_pricing`, `price_aggregation`, and `real_time_inventory` fields in `public/data/catalog.json` describe what a provider's API *could* do — they do **not** substitute for runtime gates. Every provider display requires its enabled feature flags plus the approved source, verified event URL, exact-event mapping, timestamps, and unexpired cache rows.

**Impact credentials required for:**
- `GET /api/impact/health` to report credential presence (it does not claim live Catalogs access without a probe)
- `GET /api/impact/catalogs` and `GET /api/impact/products` to return Catalogs API data; both default to current API v16 and can safely probe the provider-specific SeatGeek credentials with `credentialSet=seatgeek`
- `POST /api/impact/tracking-links` to generate tracking URLs

**`/api/impact/*` is token-gated — it is not a public API.** Every route in that
directory proxies an authenticated Publisher API call on the account's own
credentials, so all four require `DEBUG_API_TOKEN` (as `?token=` or an
`X-Debug-Token` header) and return a generic `404 Not found` otherwise — the
same posture as `/api/debug-seatgeek`. The gate fails closed: an unset
`DEBUG_API_TOKEN` denies everything rather than reverting to open access.
Confirm the token is configured via `bindings.debugApiToken` in `/api/health`.

Automation that reads catalogs through `IMPACT_CATALOG_PROXY_URL` (the
marketplace provider-sync and price-snapshot workflows) must therefore also set
`IMPACT_CATALOG_PROXY_TOKEN`. Two distinct misconfigurations are both made
loud, because the sync's safe response to a bad catalog is to change nothing —
which is indistinguishable from a healthy run with nothing to do:

- **No token in CI** — the scripts throw before the first request.
- **Token present but rejected by the deployed gate** (the Actions secret and
  the Cloudflare Pages secret have diverged) — a proxied 404 is treated as an
  authentication failure, not an incomplete catalog, so the run fails instead
  of exiting 0 having silently done nothing.

**Missing credentials behaviour:**
- `/api/impact/*` returns a safe `missing_credentials` response to an authorised caller
- `/api/out` returns diagnostic JSON for Impact affiliate providers when tracking is unavailable; it never emits an untracked affiliate redirect. The three new providers additionally return `provider_not_configured` unless their provider-specific public flag is true. Plain Ticketmaster links remain direct because Ticketmaster is not an affiliate provider.

---

## Face value (published primary-sale prices)

`functions/_face-values.data.js` holds hand-verified face values for artist-city pages, shown as one line, "Face value from £X (source, date)", above the date table. Each entry needs an https source URL, a source name and the source's publication date; no source, no entry. Currency is shown as published. The figure is display only: never subtract it from a resale price, compute a "saving" or print a ratio. Ticketmaster Discovery `priceRanges` count as a source only where the API returns them (blank for most dynamic-priced shows). Tested by `npm run test:face-values`.

## `/api/shows` Price Display Rules

- **Dated SEO snippets:** HTML meta, Open Graph and Twitter descriptions on an event page may mirror that show's visible, gated listed-price snapshot with its date, provider, explicit currency, capture time and fee caveat. Artist-city and price-guide snippets (the latter owner-approved 2026-10-25) use the next priced show's own snapshot, never a cross-date minimum; if that date has no eligible price, use price-free copy. The snippet reads `serverShowCtaSpecs` and remains separate from all JSON-LD descriptions, so schema-offers controls still apply independently. If the complete attribution cannot fit the description budget, omit the price. A search engine may retain older copy; the capture time describes the observation rather than promising a live price or final total.
`GET /api/shows` supports an optional `includePrices=true` parameter, subject to these rules:

- `includePrices=true` requires a `showId` parameter, **except** when `priceProviders=approved-marketplaces` is also set. Bulk price fan-out to provider APIs is not permitted in any mode; the approved-marketplaces exception (added 2026-07-12 so boards can show snapshots for every eligible show) is safe because those lanes are served exclusively from the D1 `provider_pricing_cache` written by the scheduled snapshot workflows — a list request performs a batched cache read and never calls an external provider API. Ticketmaster and any live-lookup lane remain single-`showId` only.
- `MOCK_MODE` and `ALLOW_MOCK_PRICES` must both be `false` in production. Mock prices must never be displayed to users.
- `TICKETMASTER_DISCOVERY_PRICE_CHECKS_ENABLED` must be `true` and a valid `TICKETMASTER_API_KEY` must be configured for live Ticketmaster price lookups.
- SeatGeek returns `status: unavailable` unless `SEATGEEK_PRICE_DISPLAY_ENABLED=true`, `provider_links.seatgeek.verified === true`, the verified provider URL matches the event's `seatgeek_url`, and a fresh D1 `provider_pricing_cache` row exists for the local event ID with `provider='seatgeek'`, `source='seatgeek_partner_api'`, a valid timestamp, an unexpired `expires_at`, a finite non-negative `low_price`, and a currency.
- Vivid Seats returns `status: unavailable` unless `VIVIDSEATS_PRICE_DISPLAY_ENABLED=true`, `provider_links.vividseats.verified === true`, the verified provider URL matches the event's `vividseats_url`, and a fresh D1 `provider_pricing_cache` row exists for the local event ID with `provider='vivid-seats'`, `source='vividseats_impact_marketplace_api'`, a valid timestamp, an unexpired `expires_at`, a finite non-negative `low_price`, and a currency.
- TicketNetwork, Ticket Liquidator, and StubHub International return `status: unavailable` unless both the provider's public flag and price-display flag are true, matching verified provider provenance exists, the URL passes that provider's host/event-page checks, and the D1 row has the exact provider slug/source (`ticketnetwork_impact_marketplace_api`, `ticketliquidator_impact_marketplace_api`, or `stubhub_international_impact_marketplace_api`) with valid timestamps, expiry, price, and currency.
- Price results include `fetchedAt` timestamps. Do not display prices without showing or conveying freshness. A side-by-side comparison additionally requires two fresh approved provider lanes for the same local event ID; when currencies match, the UI may calculate and label the lower listed snapshot and absolute difference.
- **An expired snapshot may show as "last seen", never as a price** (owner-approved 2026-11-03). Writers run hourly and GitHub sometimes drops scheduled runs, so a lane's row can pass its `expires_at` while the listing is still there. When a card has **no** fresh priced lane, a lane whose row fails only the expiry gate (same verified provider link, approved source, plausible price, currency and timestamp checks) and whose `verified_at` is at most 7 days old (`LAST_SEEN_MAX_DAYS`) may be named in the card's price note: "Last seen USD 62 at Vivid Seats on 24 Oct. Not checked since, so it may have changed. Check the ticket site for today's price." Each figure keeps its own site and capture date; figures are listed in button order and never compared. A later `no_price` check for that lane suppresses it. It travels on a separate `lastSeen` field of an unavailable lane in `attachApprovedMarketplacePrices`, so it never reaches a button amount, the price-history panel, JSON-LD `offers`, meta snippets, cheapest or side-by-side comparisons, recorded lows, price moves, 7-day changes or data stories, all of which still require a fresh (`status: ok`) lane. Rows older than 7 days stay hidden. The 24-hour freshness window and every fresh-price gate are unchanged.
- **Where a price may be rendered.** A gated snapshot may appear outside a CTA badge only when it is the same snapshot that badge would print on the same render, attributed to its own event, provider, currency and capture time. Four render sites satisfy this today: the per-show CTA buttons (`renderProviderCtaButtonHtml`); the per-date price answer at the top of an artist-city page (`renderArtistCityPriceAnswer`); the by-city link list on an artist page (`artistCityNextDatePriceLabel`), which names one city's next tracked date, that date's own lowest listed snapshot, the provider offering it and its capture time; and the per-date tables on an artist price guide (`renderPriceGuideCityTables`, `/artists/<artist>/ticket-prices`), which are the artist-city answer table repeated for every city the artist plays, rows in calendar order and never ranked. All four derive every figure from the same `serverShowCtaSpecs` output rather than re-deriving eligibility. There is no second price gate, so a lane the badge withholds can never reach the answer table or the by-city list. The capture time is not optional at any of them: `artistCityNextDatePriceLabel` drops the price from the row entirely when `fetchedAt` will not format, because an event date in a future year conveys nothing about when the figure beside it was captured.
- **A recorded low is a historical figure, not a current one.** The artist-city answer table may also show the lowest listed price recorded for **one event** over a trailing 30-day window (`functions/_event-price-low.js`). It is bounded the same way every other comparison is — same local event, same currency, providers never converted — and it is computed only for a lane that is passing the live display gate at that render, so a lane whose badge is withheld contributes nothing however cheap its history. Because `provider_pricing_history` is change-only, the window's opening state comes from the newest row at or before the window start; a naive `observed_at >= start` query would report "no history" for a price that had been standing unchanged for months. The published figure can never exceed the current price on the button beside it, because the live snapshot is itself a candidate. It always carries the provider and the observation time, per the History grants above.
- **A recorded price move is historical, per event and per provider.** The artist price guide may state the latest recorded change for one date (`functions/_event-price-moves.js`): the newest `provider_pricing_history` figure that differs from the price on that date's button, for the **same provider, same event and same currency**, with both observation times attached — the History grants above. It is computed only for a lane passing the live display gate at that render, implausible rows are floored out on read, and it is never computed across dates or providers. A count of per-date moves ("N lower and M higher than that ticket site's previous recorded figure") aggregates same-event comparisons and ranks nothing. Face value is not displayed anywhere: no approved source supplies it, and a hand-entered figure would be a manually entered price.
- **A 7-day change is the same comparison, dated, and only close to show day.** For a date starting within 14 days, the artist-city answer table (for the lane on the button) and the event page (for each displayed lane) may state how that lane's lowest listed price has moved over the last 7 days (`deriveWeeklyPriceChange` in `functions/_event-price-moves.js`): from the standing recorded price exactly 7 days before the render to the price on the button, same provider, same event, same currency, only for a lane passing the live display gate. Rises and drops are stated the same way; a move under 10% is not stated; with no recorded row 7 days old nothing is stated. It describes what one date's listed price did, never what it will do. Measured over 101 shows that took place between 2026-08-21 and 2026-10-01, the lowest listed price was at least 10% lower one day out than 30 days out in 61% of event × lane series, and at least 10% higher in 19% — which is why no surface predicts a direction.
- **An isolated spike is never a claim.** A recorded row whose neighbours either side both exist, and which sits below half the lower of them or above twice the higher, is a feed glitch (`functions/_price-outliers.js`): it reverted at the next observation, so nobody could have bought at it. The recorded low, the latest recorded move, the 7-day change and `/api/price-history` all drop it on read; the live badge price serves as the newest row's later neighbour. Production on 2026-10-02 held 89 such rows of 436,850 (0.02%), among them a $57.07 StubHub International reading between $428.16 and $414.72 on an Olivia Rodrigo Washington date. The raw table and the daily rollup keep every row as written; the rule applies on read.
- **StubHub International placeholder prices are hidden on US/Canada dates.** If StubHub International's figure on a North American date is less than half of the lowest other fresh price for the same event, it is treated as a feed placeholder (audit 2026-11-20: 44 of 1,009 dates; StubHub's own pages read 2-5x higher) and is not shown or named "Lowest listed" (`STRICT_LOW_RATIO` in `functions/_price-outliers.js`). Only the price is hidden; the button stays. EU and Mexico dates are exempt because the other sites quote a different basis there.
- **Starting prices are separate listings.** The primary ticket site appears first; other marketplaces follow in alphabetical order on half of dates and reverse-alphabetical order on the other half, chosen by a hash of the event id (`providerOrderArm` in `functions/[[path]].js` and `public/app.js`; owner-approved seller-order test, 2026-11-20, read out 2026-12-04). Neither order depends on commission, and each button logs its arm and position. If the test ends, remove the reverse arm and restore the fixed-order wording. Each button states its provider role. Prices keep their source currency and capture time. One exception (owner decision 2026-11-16, overturning the earlier no-winner-badge rule): a date card with two or more fresh listed prices in the same currency names the lowest of them as one line, `Lowest listed: USD X on <provider>`, under the "Separate provider starting prices" label (`lowestListedSpec` in `functions/[[path]].js` and `public/app.js`). It reads the same snapshots the buttons print, compares nothing across currencies, never reorders the buttons (still not by commission), and is not a claim of equivalence: seat, quantity and fee equivalence is still not available in the cache, so it never says "best", "deal" or "save". Event pages show recorded prices per provider. Date-based summaries may identify a recorded starting price for each date, qualified as separate listings rather than equivalent checkout totals; dates are never ranked against each other. Historical changes remain same-event, same-provider and same-currency. No tour-wide range, bare "from <price>" or guaranteed-cheapest claim is permitted. One cross-date pick is (owner decision 2026-10-30): the "Cheapest <artist> tickets" panel on the price guide and multi-date artist-city pages names the cheapest of the dates' own lowest listed prices, in one currency, as that date's tracked button with its provider, date and capture time. It reuses snapshots already passing the display gate on the same render, so it needs no new rights; the off-site conditions above (no ranking of sites as cheapest) are programme terms and are unchanged. Affiliate redirect and price eligibility gates are unchanged.
- Dedicated SeatGeek/Vivid Seats snapshot workflows and the shared Impact marketplace snapshot workflow are the only approved writers for their enabled lanes. The shared workflow schedules only approved numeric-price providers and keeps other lanes manual/display-disabled. Summaries must make zero-row, partial, stale, configuration, provider, and write failures explicit. A failed fetch or unusable observation is skipped; it must not overwrite an existing fresh row.

---

## Optional Price-Disclosure Fields (EU readiness)

The EU Digital Fairness Act proposal (11 Nov 2026, not yet law) may require ticket sellers to disclose original total price, category/row/seat, the number of tickets at the advertised price and the maximum possible price. TTC's own obligations are unsettled. `scripts/lib/price-disclosure-fields.mjs` defines the optional shape: `original_total_price`, `displayed_total_price`, `fees_included`, `ticket_category`, `section`, `row`, `seat`, `price_ceiling`, `inventory_at_price`, `jurisdiction`, `price_checked_at`. Unknown is `null`: nothing is estimated, defaulted or inferred, and invalid input is nulled, not coerced. Today only `price_checked_at` is derivable (from `verified_at`); `low_price` is not a verified total and `inventory_count` is not tied to a price. Persisting the fields needs an additive D1 migration (owner-gated); no frontend or display change is implied. Reassess after Parliament and Council act.

## Placeholder URL Rejection

The following URL patterns are rejected by `/api/out` and `/api/shows`:

- `example.com`
- `your-affiliate-link`
- `your-link-here`
- `replace-me`
- `placeholder`
- `tbd`
- `localhost` and `127.0.0.1`
- RFC 1918 private IP ranges

Any provider URL containing these patterns must not appear as a public CTA.

---

## Provider Scope

The currently activated provider set is recorded in `PROJECT_STATUS.md`. Do not add another provider, revive the parked provider-abstraction scaffolding, create a parallel cache schema, or infer approval across related brands without a separately approved integration backed by verified destinations and explicit usage rights.
