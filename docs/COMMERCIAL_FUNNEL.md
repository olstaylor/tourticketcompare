# Commercial funnel measurement

How TourTicketCompare measures whether it is earning anything, and what those
numbers do and do not mean. Read this before drawing a commercial conclusion
from any figure in the report.

Related: [ARCHITECTURE.md](ARCHITECTURE.md) (request routing and the `/api/out`
contract) · [PROVIDER_DATA_POLICY.md](PROVIDER_DATA_POLICY.md) (what may be
displayed) · `PROJECT_STATUS.md` (what is live right now).

---

## The funnel

### Canonical definitions

`provider_click` means a visitor activated a provider CTA (client intent).
`outbound_attempt` means a valid known-provider **GET navigation carrying a
browser-controlled user-navigation signal** (`Sec-Fetch-User: ?1`, or
`Sec-Fetch-Site: same-origin` with `Sec-Fetch-Mode: navigate`, which iOS Safari
sends for new-tab CTAs instead) reached `/api/out` and
received a server-generated opaque `click_id`. `outbound_click` means the
reviewed destination and any required Impact tracking URL were validated, the
qualified row was recorded, and a 3xx was issued. `outbound_blocked` means the
same qualified attempt fail-closed before a 3xx, with a safe failure reason.
Valid headerless requests still receive exactly the same redirect or safe
failure response; they simply do not add a funnel receipt.
Qualified rows carry `receiptQualification: "user_navigation_v2"` in their
internal metadata (`fetch_user_v1` rows from 9 to 10 October 2026 required
`Sec-Fetch-User` and recorded no iOS Safari new-tab clicks). Commercial reports
select both markers, so rolling reporting windows do not blend these rows with
legacy unqualified receipts from before the gate.

Burst guard (Ollie's OK, 21 Dec 2026): once one visitor key has `REDIRECT_BURST_MAX` (6) `outbound_click` receipts in the last 60 seconds, `/api/out` still redirects exactly as before but writes no further receipt. It fails open on any lookup error. On 20 Dec, 8 visitors clicking every seller button about 4 times each produced about 140 unbacked redirects. Check that real page-backed redirects in the nightly funnel check do not fall after this ships.

Affiliate/non-affiliate status is based on the actual redirect hostname:
reviewed Impact/tracking hosts are `affiliate_network`; reviewed provider hosts
are `provider_direct`; unknown hosts remain `unknown` and are never silently
reported as direct. One click ID joins one attempt to one terminal row. Reports
count terminal rows for funnel totals and distinct IDs for reconciliation.

| Step | Event | Written by | Trust |
|---|---|---|---|
| 1. Landed on a page | `page_view` | client beacon (`public/app.js`) | Indicative |
| 2. Looked at an artist | `artist_view` | client beacon | Indicative |
| 3. Looked at a specific date | `event_view` | client beacon (viewport) | Indicative |
| 4. Saw a provider button | `provider_cta_view` | client beacon (viewport) | Indicative |
| 5. Clicked a provider button | `provider_click` | client beacon | **Intent only** |
| 6. Entered `/api/out` | `outbound_attempt` | **server, `functions/api/out.js`** | Authoritative receipt |
| 7. Left through `/api/out` | `outbound_click` | **server, `functions/api/out.js`** | **Authoritative success** |
| 7b. Click that never left | `outbound_blocked` | server, `functions/api/out.js` | Authoritative failure |
| 8. Left an email address | `email_signup`, `artist_interest`, `price_alert_interest` | server, `functions/api/signup.js` | Authoritative |

**`outbound_click` is authoritative evidence of a qualified server-issued
redirect, not of a human clicking a button.** Its user-navigation signal
removes ordinary script requests and much automated direct access, but it is
weaker than the v1 `Sec-Fetch-User: ?1` rule: the `same-origin`/`navigate`
fallback carries no user-activation guarantee, so a programmatic same-origin
navigation also qualifies. Browser automation, repeat requests and requests
discovered outside the visible CTA can still reach `/api/out`. Some compatible headerless browsers
may be omitted. Client beacons can be missing independently. Count server
receipts separately from browser CTA intent; neither count proves arrival at
the provider or a sale.

The commercial funnel report therefore withholds visitor CTR and CTA-to-redirect
completion rates, including provider, artist, page-type and landing-page rates.
The full populations have no reliable shared browser-intent identity. A larger
sample, equal aggregate counts, or a ratio below 100% does not fix that problem.
The approximate visitor-day landing join is not a count of converting sessions.

Consented ordinary browser CTA activations can additionally carry a fresh
128-bit `browserIntentId` to TTC's analytics beacon and `/api/out`. It is not
a visitor ID, is never stored in a cookie, and is not forwarded to a provider
or Impact. The server's independently generated `click_id` and existing
SubId1 stay unchanged. The native CTA link is restored after activation;
denied consent, no JavaScript, synthetic and middle-click paths remain unjoined.
The report's `browser_intent_join` counts only token groups with exactly one
client intent and one redirect, matching provider/event (or a non-empty matching
artist for artist-level links without an event) and a five-minute
maximum time span. Duplicates, blocked paths, mismatches and incomplete groups
are reported separately. This partial correlation does not prove a human,
provider arrival or purchase, and does not unlock visitor conversion rates.
`unmatched` splits into `receipt_only` (token on a receipt, no client intent:
the beacon was dropped or never sent; cause not established) and `intent_only`.
`intent_match_rate` is `matched` over token groups with at least one client
intent. Receipt-only groups are excluded from that denominator. It covers
consented tokens only and is not a conversion rate.
Both the normal route shell and fallback app bundle attach this token.
`by_client_page` honors the report’s `--top` and `--min-clicks` thresholds and
groups only accepted matches by client-reported source page,
tab landing page and provider. It exposes event counts without random tokens.
These page associations are not verified Google acquisition or unique users;
missing landing paths remain unknown rather than being inferred from redirects.

For JSON compatibility, existing `provider_clicks` fields still count server
redirects and the legacy conversion-rate fields remain present as `null`.
`measurement` declares the counting basis, withholding reason and approximate
landing attribution. `qualified_affiliate_clicks: null` means unknown, not zero.
Shares within the same server-receipt population (provider share and affiliate
share) remain valid descriptive ratios. Raw receipt rankings are investigation
leads, not evidence of a page's human conversion rate or commercial value.

`outbound_blocked` is a click that reached `/api/out` and did not get a
redirect: an Impact tracking failure, a provider switched off, or a destination
that no longer validates. Without it a broken lane looks merely unpopular. It is
deliberately limited to provider and configuration failures — malformed or
probing requests are not demand signal and are not recorded.

`outbound_attempt` is the server receipt before resolution. It is included for
traceability, but is never added to success or blocked totals.

### Server-event writer protection does not prove human activity

`/api/analytics` is a public, unauthenticated endpoint, and the report
identifies an authoritative click purely by `event_name = 'outbound_click'`.
All three server-only events are therefore rejected by that endpoint's
allow-list: posting `outbound_attempt`, `outbound_click` or `outbound_blocked`
to it returns `400` and writes nothing. `/api/out` is the only writer of them.

The client events that remain open — `page_view`, `artist_view`, `event_view`,
`provider_cta_view`, `provider_click` — are indicative browser telemetry. An
automated browser request can still invoke the legitimate `/api/out` writer and
create a qualified redirect receipt. Protecting event names and requiring the
browser-controlled navigation signal reduce injection and direct-request noise;
they do not authenticate a human or make conversion rates safe.

### Automated redirects and page-backed counting

In September and October 2026 well over 90% of `outbound_click` rows came from
a crawler that requests `/api/out` URLs directly with rotating stock browser
user agents and residential IPs. `isLikelyBot` cannot see it. Those requests
never load a page and arrive with no Referer, so most land on `source_path`
`/` (`page_type` `home`).

Since 9 Oct 2026 `/api/out` writes receipts only for requests carrying
`Sec-Fetch-User: ?1` (see *Canonical definitions*), which drops script-made
direct requests. A browser or headless browser opening a redirect URL
directly still sends that header, so reports also count a redirect only when
it is page-backed: its visitor
key (`request_key`) also sent a browser event (`page_view`, `artist_view`,
`event_view`, `provider_cta_view`, `provider_click` or `web_vitals`) on the
same UTC day. The predicate lives in `scripts/lib/human-clicks.mjs`. The
commercial funnel report shows the raw redirect total, the page-backed total
and the remainder "without page evidence"; every breakdown and share uses
page-backed redirects except the reconciliation table, which stays raw for
matching against Impact. The analytics funnel report and the route-traffic
export (used by the indexing pilot report) also use page-backed redirects.

Page-backed is not proof of a person: `/api/analytics` is public, so
automation that runs page scripts or posts beacons still passes. It also
misses real visitors with JavaScript off, a lost beacon, an IP change
between page and click, or a page view and click either side of midnight UTC, so the remainder is mostly but not provably crawler
traffic.

Every qualified receipt (`outbound_attempt`, `outbound_click`,
`outbound_blocked`) also records `metadata_json.navigation`: `Sec-Fetch-Site`, `Sec-Fetch-Mode`,
whether `Sec-Fetch-User` was set, whether the Referer was same-origin, and
`direct` (neither a same-origin fetch nor a same-origin Referer). A click on a
TTC page is never `direct` in a current browser; a browser opening the
redirect URL from outside the site is (`Sec-Fetch-Site: none`). The flag is evidence only:
the redirect is unchanged and the row is still written. It exists to confirm,
before the owner adds one, that a Cloudflare rule challenging direct hits on
`/api/out` would not touch real clicks.

Page-backed restatement (Sep 2026 to 9 Oct 2026, raw vs page-backed redirects):

| Week | Raw redirects | Page-backed redirects | Clicking visitors | Page-view visitors |
|---|---|---|---|---|
| 1-7 Sep | 4,237 | 58 | 37 | 143 |
| 8-14 Sep | 10,272 | 14 | 12 | 144 |
| 15-21 Sep | 2,736 | 79 | 50 | 166 |
| 22-28 Sep | 3,181 | 63 | 45 | 221 |
| 29 Sep-5 Oct | 5,577 | 134 | 93 | 359 |
| 6-9 Oct (to 16:00 UTC) | 3,024 | 202 | 113 | 327 |

## Ranking existing pages by commercial opportunity

Use the existing commercial-funnel and affiliate-performance reports together.
Raw redirects, page-backed redirects and client intent are separate signals;
none establishes a human visitor or a booking conversion denominator. The plan
scoreboard now labels its receipt series as page-backed redirects and withholds
visitor click rates, matching this contract. Its stored plan targets remain
unchanged. The show-priority report is an owner-approved planning model using
assumed order rates, basket sizes and some commission rates. Its estimated
pounds are not earned commission or a measured page-profit ranking.

The minimum owner inputs for a defensible review are:

- **Search Console performance:** one completed 28-day window for the Domain
  property `tourticketcompare.com`, Search type Web, with the exact start/end
  dates and every country, device and search-appearance filter recorded. Export
  **query × canonical page** rows with clicks, impressions, CTR and average
  position (Search Console API dimensions `query`, `page` if the UI export
  separates those tables). Also export page totals for that window; anonymised
  queries and row limits mean query rows may not sum to page totals. Retain the
  reporting timezone; do not equate GSC dates with UTC receipt days silently.
- **Search Console indexing:** the Page Indexing export, including reason and
  affected example URLs, and sitemap submission/last-read status. For shortlisted
  pages, supply URL Inspection indexing status and Google-selected canonical
  where it differs from the site's canonical. Example exports are samples, not
  complete indexing inventories.
- **Existing TTC reports:** read-only JSON from `report:commercial-funnel` and
  `report:affiliate-performance` for that same stated window. Keep raw,
  page-backed, joined client-intent and blocked counts separate. Include the
  intent-join coverage/rejections and Impact attribution coverage. D1 needs its
  existing Cloudflare credentials; the Impact reader needs its documented
  account/token pair and verified campaign IDs. Missing access remains unknown.
- **Impact evidence:** Action Listing export with action ID/date, campaign,
  status, payout, currency and SubId1; and the dashboard click export by provider
  and day with its date range, timezone and Raw Click/Click definitions. Include
  refunds/reversals and pending state. Identify internal controlled test IDs
  separately; never count those as customer performance. Retained unmatched
  orders can reflect another source or an earlier click window.

Compare existing canonical pages on observed ticket-buying queries, indexing,
joined CTA activity, upcoming exact-event coverage, verified affiliate lanes
and sourced approved payout, keeping currencies separate. A page with relevant
search impressions and verified dates is a demand candidate; a unique eligible
SubId1 match is evidence of an attributed action for its recorded source
page. Only an approved action's sourced payout counts as earned commission;
pending and reversed actions retain their states and do not count as earned. Missing matches are unknown, not zero revenue. Fix a confirmed destination,
coverage or indexing problem before adding content or roster breadth. No new
analytics store, inferred purchase rate or raw-redirect revenue forecast is
needed for this review.

### SEO opportunity report

For a third-party rank export, use `npm run report:seo-opportunities --
--keyword-file <csv> --json <output.json> --markdown <output.md>`. The CSV
must contain `Keyword,Rank,Volume,URL`; additional vendor columns are ignored.
This local baseline groups keywords by URL and checks each URL through the
same renderer used by the route audits. Redirects, nonindexable pages and
canonical mismatches are HOLD. Eligible pages are bucketed as near-term
(a keyword at 4–20), defend (top three), or longer-term; this is a review order,
not a second commercial score. The complete JSON preserves every keyword.
Vendor volumes are not summed across variants, and estimated traffic and
vendor scores never become GSC impressions, measured visits or revenue.
Country and export date remain unknown. Local rendering has no production
provider credentials, so it does not prove live CTA availability.

`--keyword-file` may also supplement a Search Console run; it does not change
the existing scorer. Without Search Console, issue publication and commercial
inputs are rejected. Keep generated baselines in the shared project folder,
outside the repository. Establish query×page×country and conversion evidence
before selecting a revenue experiment; do not widen indexing gates to rescue
a keyword export's stale URL.

`npm run report:seo-opportunities -- --search-console <dir>` turns one unzipped
Search Console Performance export (`Pages.csv` + `Queries.csv`) into a ranked
list where every candidate gets exactly one action: CREATE, IMPROVE, REFRESH,
LINK or HOLD (plan: `plans/seo-growth-engine-2026-10-16.md` in the project
files). It is read-only: it writes nothing to the repository or D1, calls no
AI model, and touches GitHub only to rewrite its issue when given `--issue`.

- Google demand comes only from the export. SeatGeek or Ticketmaster
  popularity is never used as search volume.
- `--remote` adds landing conversion (visitor-days by landing `page_type` that
  sent a `provider_click` the same UTC day, last `--days`) and the stored
  `show_priority` list. Without them, `--conversion-file` and `--priority-file`
  (the `report:show-priority -- --json` output) can be passed, or the report
  falls back to a 30% site-wide rate and says so.
- CREATE needs demand (price or buying-decision searches), verified upcoming
  dates and measured conversion for that page type; otherwise the row is HOLD
  with the missing evidence named. Event pages are HOLD while a cohort read is
  pending; for pages in `SELLING_SOON_PATHS` the near-show LINK suggestion is HOLD while #1621 is measured (other row types are not held, so skip them for those pages until the read).
- "Value" is extra ticket-clickers × £0.45 (inferred), a ranking aid only.
  Clicks are not sales.

There is no scheduled run: the weekly workflow was removed on 2026-10-30
because it never had a Search Console key and only skipped. Run the report
locally with a Search Console or rank export as above.

Blog posts are recorded as page type `blog` (`/blog/<post>`) and `blog_index`
(`/blog`, `/blog/tags/<tag>`) from 16 Oct 2026; earlier rows say `other`.

## Lizzy McAlpine price-guide measurement baseline

Reviewed **2026-10-02**; compare again around **2026-10-30**, allowing about
28 days after the PR deploys. Target URL:
`/artists/lizzy-mcalpine/ticket-prices`. These are the owner's supplied query
export figures, not public page copy or page-filtered performance. The export's
date range, country/device/search-type filters and query-to-page mapping were
not supplied; record them before comparing equivalent reporting windows.

| Query | Clicks | Impressions | CTR | Average position |
| --- | ---: | ---: | ---: | ---: |
| lizzy mcalpine ticket prices | 5 | 511 | 1.0% | 9.3 |
| lizzy mcalpine tour prices | 2 | 113 | 1.8% | 7.6 |
| how much are lizzy mcalpine tickets | 2 | 606 | 0.3% | 9.6 |
| lizzy mcalpine tour ticket prices | 1 | 94 | 1.06%* | 9.1 |
| lizzy mcalpine concert ticket prices | 1 | 35 | 2.86%* | 9.1 |
| Cluster total | 11 | 1,359 | 0.81%* | ~9.27* |

\* Calculated from the supplied counts; cluster position is weighted by
impressions using rounded query positions, so it is approximate.

Before editing, at repository commit `bc1df812`, the target returned **404,
noindex,follow**, with title “Page Not Found | TourTicketCompare”, description
“This TourTicketCompare page is not published.” and no introductory answer.
The artist route returned **200, index,follow**, canonical
`https://tourticketcompare.com/artists/lizzy-mcalpine`, title “Lizzy McAlpine
Tickets 2027 | Compare Prices & Tour Dates” and H1 “Lizzy McAlpine tickets and
tour dates”. Oasis's existing guide returned **200, index,follow** with its
own canonical. Baseline HTML was rendered before editing using the repository
asset fixture; this is a local route audit, not a production observation.

Lizzy qualified at 08:32 UTC: 24 upcoming dates in 24 cities, 21 publishable
dates and 18 snapshot-ready dates, exceeding the existing 6-date / 2-city /
3-snapshot-ready thresholds. Her auto-promoted artist also exceeded its
3-upcoming-date gate. Snapshot readiness is verified event/provider provenance,
not evidence that a fresh numeric cache row exists. Production D1 was not
accessible in this workspace; its local cache and history were empty. No live
numeric price, price-history or commercial-intent baseline is asserted.

In a temporary source copy with only registry approval applied, the original
template would have generated title “Lizzy McAlpine 2027 Ticket Prices: Resale
& Tour Dates”, description “Lizzy McAlpine 2027 ticket prices: face value,
each date's latest listed resale price and recent price moves.” and lead:
“TourTicketCompare tracks 24 upcoming Lizzy McAlpine dates in 24 cities (Wed,
Feb 3, 2027 to Sat, Jul 17, 2027). This page covers what those tickets cost:
where face value is sold, the lowest listed resale price for each date, and
how those prices have moved.” Its tables followed the at-a-glance and
face-value sections. This hypothetical render distinguishes template changes
from the actual pre-change 404.

After deployment, confirm the guide's canonical, indexing eligibility and
fresh provider coverage. Re-export these exact five queries with the same
filters and equivalent date-window length, reviewing both the entire cluster
and query × page results for this guide and the artist page. Compare
impressions, position, clicks and CTR; do not attribute a query-only change
to the new page without its page mapping. Keep the deployment date and
Search Console indexing lag alongside the results.

For outbound provider intent, use existing `provider_click` telemetry filtered
to this guide's `source_path`, `artist_slug=lizzy-mcalpine`,
`page_type=artist_price_guide` and `cta_location=price_guide`. Report
`outbound_click` successes and `outbound_blocked` separately with the same
dimensions; inspect artist-page `event_card` intent separately for visitors
who followed “Compare this show”. Do not claim joined visitor conversion,
provider arrival, orders or commission from these counts. Capture the first
post-deployment 28-day window; the pre-publication guide has no comparable
visitor baseline, and absence of access is unknown rather than zero.

## Dimensions recorded

On the authoritative outbound row, everything below is derived server-side from
either the request or the reviewed event record — never from a client claim:

| Dimension | Column | Source |
|---|---|---|
| Timestamp | `created_at` | server clock |
| Anonymous visitor | `request_key` | SHA-256 of (IP ‖ user-agent); the IP itself is never stored |
| Landing path | `landing_path` | client, per browsing session (page views only) |
| Current page path | `source_path` | explicit CTA parameter, else the same-origin `Referer`; path only |
| Page type | `page_type` | derived from the path (`functions/_funnel.js`) |
| Artist slug | `artist_slug` | resolved event or verified artist link |
| Event id / date / city / venue | `event_id`, `event_date`, `event_city`, `event_venue` | the reviewed `events.json` record |
| Provider | `provider` | validated provider slug |
| CTA component | `cta_location` | `ctaLocation` on the tracked URL, allowlisted |
| ↳ *allowed values* | `CTA_LOCATIONS` in `functions/_funnel.js` | `event_card`, `artist_provider_panel`, `artist_page`, `empty_state`, `comparison_hub`, `guide_provider_pair`, `venue_card`, `city_card`, `artist_city_answer`, `price_guide`, `presale_page`. Anything else is discarded rather than stored — the value arrives on a query string and is attacker-controllable, so the column stays low-cardinality by construction. `price_guide` is the per-date price tables on an artist price guide (`/artists/<artist>/ticket-prices`, page type `artist_price_guide`). `presale_page` is the per-date resale table on an artist presale page (`/artists/<artist>/presale`, page type `artist_presale`). `artist_city_answer` is the per-date price answer at the top of an artist-city page; it is its own surface rather than `event_card` so its contribution to marketplace clicks can be read separately from the show board underneath it. |
| Destination category | `destination_category` | the host actually redirected to |
| Affiliate status | `is_affiliate` | the host actually redirected to, not the provider's lane — a tracking response that resolves to a direct provider URL is genuinely unmonetized and is recorded as 0. A blocked click has no destination, so it falls back to the lane the visitor was trying to use |
| Referrer / acquisition | `referrer`, `acquisition_source` | external referrer origin, **session entry row only**; `NULL` on every later event in the visit |
| UTM | `utm_source`, `utm_medium`, `utm_campaign` | session entry only |
| Device | `device_category` | mobile / tablet / desktop from the user-agent |
| Click id | `click_id` | random per click; see *Reconciling with affiliate dashboards* |

### What "session" means here

There is **no session cookie**. `request_key` is a hash of the IP address and
user agent — an anonymous visitor key, not an identity. The report defines:

- **distinct visitors** = distinct `request_key` in the window
- **sessions** = distinct `request_key` × calendar day

Two people behind one NAT with the same browser count as one visitor. One person
on mobile data whose IP rotates counts as two. Treat both as order-of-magnitude
figures, not exact counts.

`landing_path` is captured client-side per browsing session (tab-scoped
`sessionStorage`, no cookie) and stored on `page_view` rows. `/api/out` has no
client state, so the report attributes an outbound click to the landing page of
the **same visitor key on the same day**, collapsing that visitor-day to its
earliest `page_view` first so one click stays one click however many pages the
visitor saw. That join is the weakest link in the report — see *Attribution
limits*.

`acquisition_source` is written only on the row that actually carries a referrer
or UTM values — the session's entry `page_view`. Later events in the same visit
leave it `NULL` rather than claiming to be `direct`, so read acquisition by
joining back to the entry row, never by filtering clicks on it.

## Running the report

```bash
npm run report:commercial-funnel                      # last 30 days
npm run report:commercial-funnel -- --days 7
npm run report:commercial-funnel -- --since 2026-08-01 --until 2026-09-01
npm run report:commercial-funnel -- --json            # machine-readable
npm run report:commercial-funnel -- --help
```

Remote D1 needs `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` in the
environment. Every statement the script runs is a `SELECT`; it creates no tables
and writes nothing. The `email` and `user_agent` columns are never read, and
`request_key` is only ever counted, never listed — the script fails its own
self-test if a query breaks those rules.

`npm run report:funnel` (the older provider/CTA-location report) still exists.
Since 2026-09-25 it also splits `provider_click` on dates that show the
"Lowest listed" badge: `metadata.lowestListed` is `lowest` when the badged lane
was clicked and `other` for any other lane on that date, and is absent on dates
without a badge, so the split compares the badged lane only with its own
neighbours. Like every `provider_click` figure it is intent, not an outbound
count; the authoritative `/api/out` row does not carry it.

`npm run report:web-vitals -- --days 28` is the separate read-only mobile
performance report. It groups numeric TTFB, FCP, LCP, and LCP render delay by
fixed route template and navigation type, and marks every group with fewer
than 75 samples as provisional. The browser beacon never sends selectors,
element text, resource URLs, or search queries.

### Minimum volumes

Traffic diagnostic tables use **≥ 30 recorded views** and receipt rankings use
**≥ 3 server redirects** by default (`--min-views`, `--min-clicks`). These floors
do not establish human activity. Visitor conversion and completion rates remain
withheld at every sample size until a reliable joined measurement exists.

### Report sections

| Section | Reads as |
|---|---|
| Funnel | Separate counts of browser telemetry, server attempts, redirects and blocked requests |
| Server redirects by provider | Receipt volume and failure counts; not verified human activations |
| Server redirects by artist | Artists associated with redirect requests; not profitability |
| Server redirects by page type | Source-path distribution across artist, city, venue and guide pages |
| Server redirects by CTA component | Recorded component labels; not a conversion experiment |
| Affiliate vs non-affiliate | Share of issued redirects pointing to affiliate destinations |
| Approximate landing attribution | Visitor-day join for investigation, not exact journey attribution |
| Pages with recorded views but no redirects | A candidate for CTA, coverage or telemetry investigation |
| Artists with redirects and weak coverage | Receipt activity alongside ≤1 affiliate provider or affiliate links on under half of upcoming dates; validate human demand before prioritising |
| Signups on pages with no dates | Demand for artists with nothing to sell yet — an onboarding/roster signal |
| Blocked redirects | Clicks that never reached a provider, by failure reason |

## Reconciling with affiliate dashboards

The comparison that matters is **our `outbound_click` count for a provider and
date range vs that provider's own click count in Impact**.

1. Run `npm run report:commercial-funnel -- --since <start> --until <end>`.
2. In Impact, pull the click report for the same campaign and the same UTC
   dates.
3. Compare per provider, per day. Differences are expected, and these are the
   usual reasons:
   - We count the redirect being *issued*; Impact counts the click *arriving*.
     Abandoned navigations exist only in our number.
   - Impact deduplicates repeat clicks from one user within its own window; we
     do not.
   - Crawler filtering differs. We drop self-identifying crawlers before writing
     the row (`functions/_bot-detection.js`); Impact applies its own rules.
   - Timezone boundaries. Our `created_at` is UTC.

The read-only report also exposes a reconciliation table by provider:

```bash
npm run report:commercial-funnel -- --since 2026-08-01 --until 2026-09-01 --json
```

It includes legitimate TTC attempts, successful redirects, blocked redirects,
affiliate redirects, GA4-eligible CTA events, and Impact-reconcilable click
IDs. An ID is reconcilable only when the click ID was actually propagated into
the outbound Impact base-tracking URL; default-off SubID rows, API-generated
TrackingLinks rows, and historical rows are not counted. These figures are expected to differ: TTC records a server-issued
redirect, GA4 records the CTA action, and Impact records what arrived at its
network.

A persistent gap in one direction is worth investigating; day-to-day variation
of a few clicks is not.

### Per-click reconciliation (optional, flag-controlled)

Every redirect gets a random `click_id`, stored on our row. It can also be
passed to Impact as a SubId so individual clicks and actions line up exactly.
This changes a live affiliate URL, so it is behind a flag:

- `OUT_CLICK_ID_SUBID_ENABLED="true"` — enables the passthrough
- `OUT_CLICK_ID_SUBID_PARAM` — the parameter name (default `subId1`)

Both are non-secret `[vars]` in `wrangler.toml`. Before enabling: confirm the
expected parameter name with Impact for these campaigns, enable it, click one
CTA, and check the SubId appears against that click in Impact reporting. If it
does not, set the flag back to `"false"` — nothing else depends on it.

Applies to the base-tracking path only (`*_BASE_TRACKING_URL` on `pxf.io`, or the provider's own Impact domain: `sjv.io` for StubHub International, `goto.ticketnetwork.com` for TicketNetwork, `auhm.net` for Ticket Liquidator, each accepted only for its own provider). Links built through the Impact
API `TrackingLinks` endpoint are **not** covered.

### SubId verification procedure (owner, one-time)

`OUT_CLICK_ID_SUBID_ENABLED` defaults off in the handler. Confirm the parameter
before enabling; the reporting match is verified after a controlled deployment:

1. Confirm with Impact that `subId1` (the default `OUT_CLICK_ID_SUBID_PARAM`)
   is the correct passthrough parameter name for these campaigns.
2. Set `OUT_CLICK_ID_SUBID_ENABLED="true"` in `wrangler.toml` `[vars]` and
   deploy.
3. Click one live provider CTA end to end.
4. In Impact's dashboard (or via `npm run report:affiliate-performance`, see
   below), find the resulting click/action and confirm its `SubId1` matches
   the `click_id` this site wrote for that click (readable from the
   `analytics_events` row, or from the `report:affiliate-performance` output's
   `sub_id_attribution.matched_orders` once a matching action clears).
5. Allow the report's stated processing delay before treating an absent row
   as a mismatch. The dashboard warns that clicks from the last three hours
   may be absent. Use **Performance by Sub ID and Shared ID** for the relevant
   provider; a Ticketmaster-specific report cannot verify a Vivid Seats click.
6. If the SubId still does not appear after reporting catches up, set the flag back to `"false"` — nothing
   else depends on it — and stop; do not guess at a different parameter name
   without confirming it with Impact first.

## Affiliate performance (Impact Actions x TTC clicks)

`npm run report:affiliate-performance` is a **separate** report from
`report:commercial-funnel`. It answers a different question: not "how much
on-site traffic did we get," but "what did Impact do with the clicks we sent
it." It reads Impact's own read-only Publisher API
(`GET /Mediapartners/{AccountSID}/Actions`) — orders, order state
(pending/approved/reversed), commission (`Payout`), and campaign — for the
same window, keyed to a provider by `CampaignId`, and joins that against this
site's own authoritative `outbound_click` count per provider from D1.

```bash
npm run report:affiliate-performance                      # last 30 days
npm run report:affiliate-performance -- --days 7
npm run report:affiliate-performance -- --since 2026-08-01 --until 2026-09-01
npm run report:affiliate-performance -- --json
npm run report:affiliate-performance -- --self-test        # no network, no D1, no Impact call
```

Requires `IMPACT_SEATGEEK_ACCOUNT_SID` / `IMPACT_SEATGEEK_AUTH_TOKEN` in the
environment (the same read-only Impact Publisher API credentials
`functions/api/out.js` and `functions/api/impact/*` already use server-side)
plus `CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_ACCOUNT_ID` for the D1 read. Every
Impact call is a `GET`; every D1 statement is a `SELECT`. It never creates a
tracking link and never writes anything, in Impact or in D1.

What it reports per provider: TTC outbound clicks, Impact actions split by
state (approved/pending/reversed), commission earned (approved `Payout` only —
pending payout is shown separately and is not yet earned), same-window
actions/click and approved-payout/click ratios against **our own**
`outbound_click` count, eligible click IDs, and a daily trend of actions and
payout. These are activity ratios, **not an attributed booking conversion
rate**: actions can follow clicks from an earlier window or another source.
The JSON keys `conversion_rate` and `earnings_per_click` remain for compatibility;
`ratio_basis` makes that limitation explicit. Ticketmaster is never queried — it has no Impact program.

**What it still cannot show, and why:** an aggregate Impact-side click count.
The Impact Partner API's `Clicks` resource retrieves one click by its own ID
only (`GET /Mediapartners/{AccountSID}/Clicks/{Id}`); there is no
list/filter-by-date-range endpoint. A true Impact-side click total requires
either the Impact dashboard UI or Impact's asynchronous `ReportExport` job
flow, both out of scope for this script. Use the manual reconciliation
procedure above (*Reconciling with affiliate dashboards*) for that number.

Per-order attribution (`sub_id_attribution.matched_orders`, in `--json`) now
requires a valid TTC `SubId1`, exactly one retained server `outbound_click`,
`impact_reconciliation_eligible = 1`, and agreement between the action's
mapped campaign and the click's provider. Matching rows include artist, local
event ID, click timestamp, source page, CTA placement, action state, payout and
currency. Pending/reversed actions retain their state and are not promoted to
earned commission.

The lookup uses the existing `click_id` index in batches of 100 IDs from the
returned Impact actions. It searches retained click history rather than only
the action-report window, with no 5,000-click cutoff. Provider click totals
still use the requested reporting window. Duplicate stored IDs are ambiguous
and are never arbitrarily assigned.

Coverage is explicit: `coverage` counts missing or invalid SubId1, missing or
ambiguous click rows, unverified passthrough, unmapped campaigns and provider
mismatches. `ttc_reconcilable_clicks` counts recorded passthrough in the click
window; it does not prove arrival at Impact. No-match counts do not mean zero
bookings. The report no longer claims a local shell flag describes production:
a historical verified match remains valid after passthrough is switched off.
Historical NULL eligibility is not backfilled or inferred.

**Rollout evidence (1 October 2026):** Impact's [Sub ID documentation](https://help.impact.com/partner/what-would-you-like-to-learn-about/platform-features/tracking/tracking-links/link-parameters/sub-id-and-shared-id-parameters-explained-for-partners)
explicitly supports Sub IDs on all Impact tracking links, including vanity
links, and gives `?subId1=test` as its parameter example. This establishes the
parameter name for the existing Impact base links; it does not prove a live
TTC ID appears in reporting. The owner authorized enabling the existing
passthrough in [PR #1243](https://github.com/olstaylor/tourticketcompare/pull/1243).

A controlled Chrome redirect on 1 October reached the correct Vivid Seats
event and produced one stored receipt with reconciliation eligibility set.
At **11:23 UTC (12:23 BST)**, the account-wide **Performance by Sub ID and
Shared ID** report, filtered to 1 October and the exact stored click ID,
displayed one Vivid Seats row with **1 raw click and 0 actions**. The SubId1
matched the eligible TTC receipt. This verifies parameter preservation and
network receipt for the controlled Vivid Seats base-link path, not every
provider campaign. The unfiltered report showed **0 Clicks** for that ID;
do not turn its raw-click receipt into a qualified visitor or conversion rate.

The earlier no-row check used a Ticketmaster-specific report and cannot
establish Vivid Seats compatibility. A separate diagnostic ID appeared in
Impact but had no stored TTC receipt, so it is excluded from reconciliation.
Both visits were internal tests with no purchase.

A separate controlled Chrome redirect at **14:54 UTC (15:54 BST)** reached
the matching SeatGeek Olivia Rodrigo event at Capital One Arena in Washington
for 3 October 2026. It produced exactly one stored eligible TTC receipt.
At **15:36 UTC (16:36 BST)**, the same account-wide report, filtered to
1 October, Program All and the exact stored SubId1, displayed exactly one
SeatGeek row: **1 Raw Click, 1 Click and 0 Actions**. This verifies parameter
preservation for the tested SeatGeek base-link path. The positive match arrived
within the reporting-delay window, so no further absence check is needed for
this test. Exclude this internal click from customer performance, regardless
of Impact's Click classification. The visit opened the rendered CTA URL;
it did not verify a measured client CTA activation or intent/receipt join.

No customer order join, client-intent identity or human conversion-rate
denominator is established by these checks. Remaining provider paths are
unverified; retain the flag-off
rollback for a confirmed mismatch after reporting catches up.

Supply the correct campaign IDs when running the report, especially SeatGeek
and Vivid Seats (no defaults).
The report currently joins **SubId1 only**; other configurable fields such as
SubId2 or SharedId and the API-generated TrackingLinks path are not covered.
This change does not enable tracking, alter marketplace URLs, add a migration,
or introduce an import/store of booking data. Results describe actions returned
by the existing Impact Actions reader; no live booking was verified by the
local fixture tests.

Run `npm run test:affiliate-attribution` for the redirect-to-SQLite-to-action
fixture checks (including fail-closed destinations and default-off tracking),
and `npm run test:funnel-analytics` for the broader existing click contract.
Both are in `test:mvp`.

### Weekly scorecard (manual)

`npm run report:scorecard` composes the page-backed redirect definition and the Impact order ledger
(`impact_action_ledger`) into one page: last full week and trailing 90 days, by provider, with orders by status,
currency and matched/unmatched kept separate (by action date and by commission lock date), an indicative approved
commission per page-backed SubId1 redirect (withheld on small samples or while matched orders are only pending),
illustrative click requirements for 500 and 1,000, and three actions. It reads D1 only (SELECTs), so it needs
Cloudflare D1 read access but no Impact credentials, writes nothing and is not scheduled. Payment status is not
stored in the ledger, so it is shown as unavailable.
Section 4b is the click-date cohort: per lane, page-backed SubId1 redirects and matched orders both dated by click
date (`clicked_at` in the ledger), approved and pending kept apart, commission per 100 clicks withheld below 30
clicks or 3 approved orders. Section 4c lists page-backed redirect counts by landing-page type, artist and show;
no commission is attributed to them. Section 4d joins each page-backed redirect read-side to the same visitor-day's
`provider_click` (same seller and show) to show seller-order arm and button slot; the redirect receipt and `/api/out`
are unchanged, unjoined rows stay in their own bucket and nothing is ranked.
`npm run report:scorecard -- --sample` prints fixture data to show the layout. Search Console clicks, Impact-side
click counts and payment status are shown as unavailable.

## Nightly funnel check

`npm run report:funnel-daily` (scheduled as `funnel-daily.yml`, 06:40 UTC) puts
the on-site funnel and Impact's numbers on one page for the last eight complete
UTC days, using the definitions above: visitor-days, page-backed redirects, Sub
ID eligibility and the SubId1 join from `report:affiliate-performance`. It adds
failure flags rather than new metrics. Redirect health is checked passively
from recorded receipts (a provider with button clicks but no receipts), never by
firing test redirects, because Impact would count those as clicks. Thresholds
live in `THRESHOLDS` in the script.

The issue also carries a per-provider reconciliation table over the whole window:
button clicks, page-backed redirects, their ratio, and the share of button clicks
that carried the consent token (`browserIntentId`). It is descriptive only: no
flag reads it, and Impact click counts are deliberately left out.

An unmatched Impact order raises an amber `attribution_gap`, even when click
delivery is healthy. The report reuses the performance report's retained-click
matcher and shows aggregate reasons: missing or invalid Sub IDs, missing or
ambiguous receipts, ineligible receipts, unmapped campaigns and provider
mismatches. It exposes no raw order IDs or Sub IDs and does not assign unmatched
commission to pages. Missing receipts do not establish a broken redirect or
prove that an order predates tracking. If the click lookup fails after Impact
was read, order states and payouts remain available, attribution is **unknown**,
and `attribution_unavailable` replaces a misleading zero-match result. These
amber findings stay in the rolling report; only new red flags trigger comments.
The workflow passes both current `CAMPAIGN_ID` and legacy `PROGRAM_ID` secrets
for SeatGeek and Vivid Seats, matching the resolver's current-first precedence.
These reporting settings must identify the same campaigns as the live redirects;
a successful redirect alone does not establish that the reporting job is mapped.

## Impact order ledger

`scripts/sync-impact-action-ledger.mjs` (`npm run sync:impact-ledger`) runs as a
step of the nightly funnel workflow and keeps a durable record of Impact orders,
because the Actions API is read in 45-day windows and an order's state and dates
otherwise disappear from every report. It reads Impact (GET Actions only) and
D1 (the retained click for a valid SubId1) and writes three tables
(`migrations/0015_impact_action_ledger.sql`, self-applying):

| Table | One row per | Holds |
|---|---|---|
| `impact_action_ledger` | Impact action id | seller (`provider`), order date (`event_date`), state, commission and currency, `lock_date`/`cleared_date` only when Impact returns them, when we first saw it and when the state last changed, and the matched click's artist, event, page type, source path and CTA **only when `attribution = 'matched'`** |
| `impact_action_state_history` | state change | from-state, to-state, payout and when we observed it |
| `impact_action_import_runs` | nightly import | `ok`, `incomplete` or `failed`, window, counts and flag names |

- **Attribution** is `matched` only under the existing rule (valid SubId1, one
  retained eligible click, provider agrees). Otherwise `unmatched`, `no_sub_id`
  or `invalid_sub_id`, with no page, artist or event assigned. `unknown` means the
  D1 lookup failed that night; a `matched` row is never downgraded.
- **Repeatable:** keyed on the action id, so re-runs update, never duplicate. A
  state change is stamped and written to history once. Values Impact stops
  returning (for example a lock date) are kept, not erased.
- **Approval and payment:** `lock_date` and `cleared_date` are Impact's own
  fields, and the date we first saw `APPROVED` is `state_changed_at`. **No
  payment status or date is stored.** The Actions API gives no order-level
  payment evidence, and an approved order is not assumed to be paid; payouts
  remain visible only as aggregate invoices.
- **Failures are loud:** a missing credential, Impact error or D1 write error
  records a `failed` run; an unsafe id, unknown state, missing payout or failed
  attribution lookup records `incomplete`. Either fails the workflow job. The step
  summary and run log show flag names and counts only.
- **Minimum data and privacy:** no customer, order-value or email fields, and no
  raw action or click IDs in any report or step summary (they exist only in the
  private D1 table). The click ID is kept so a matched order can be re-joined.
- **Retention:** rows are never deleted, which is the point; each row is a few
  hundred bytes (orders run at single digits per week). Access is the same
  Cloudflare API token the nightly jobs already use; the tables are not exposed
  by any site route.
- **Rollback:** remove the "Record Impact orders" workflow step. Nothing reads the
  tables, so nothing else depends on them. `DROP TABLE` the three tables only if
  the history is no longer wanted.
- **Cost:** none expected. A few tiny D1 writes and about a minute of existing
  GitHub Actions time nightly, within the current plans.
- **Backfill limits:** nightly runs read 45 days. A one-off
  `npm run sync:impact-ledger -- --since 2025-11-23` (Impact returns about 12
  months) loads older orders, but orders before SubId1 existed (Oct 2026) stay
  `no_sub_id`, and lock/clearing dates depend on Impact returning them in the
  Actions response, which has not yet been confirmed against a live response.

## What cannot be measured

**Checkout happens on the provider's site. We never see it directly.** The
site's own first-party analytics has no visibility into, and must never claim:

- whether a click became a purchase
- how many tickets were bought, at what price, or with what fees
- refunds or chargebacks
- anything a visitor does after the redirect, beyond what Impact reports back
  at the order level (state, payout, campaign, and — only once
  `OUT_CLICK_ID_SUBID_ENABLED` is verified — the click that referred it)

The `report:commercial-funnel` funnel therefore ends at "left the site through
a monetized link", and it will never print a conversion or revenue figure —
**do not add one to it.** `report:affiliate-performance` (above) is the one
place order state and commission appear, sourced solely from Impact's own
account data, run manually by the owner; it is not part of the public site,
is not displayed to visitors, and does not feed back into rankings, CTA
ordering, or any public page.

Also currently unmeasurable:

- **Search impressions and queries.** Google Search Console is the only source;
  first-party analytics sees a visit only once it arrives.
- **Whether a visit is human.** Bot filtering catches only crawlers that
  identify themselves. Headless automation with a stock browser user agent is
  counted as a visitor. Redirects are counted only when page-backed (see
  *Automated redirects and page-backed counting*), which removes crawlers that
  hit `/api/out` directly but not a headless browser that loads pages first.
- **Cross-device journeys.** No cookie, no login, no identity graph.
- **True sessions.** See *What "session" means here*.
- **Ticketmaster revenue.** Ticketmaster is a plain, unmonetized verification
  link; its clicks are recorded but can never earn anything.

## Attribution limits

- **Landing-page attribution is a same-visitor, same-day join.** A visitor whose
  IP changes mid-visit loses the link between landing page and click. Landing
  pages are directionally useful, not exact.
- **`event_view` and `provider_cta_view` are capped and dwell-gated** (visible
  ≥50% for ≥1s; at most 20 event cards per page view). They are impression
  denominators, not a complete log of what was on screen.
- **Client events need JavaScript.** A no-JS visitor produces no `page_view`,
  but their CTA activation can still produce an `outbound_click`. Automated
  requests can also produce receipts without page views. The size of the gap
  is unknown; the report does not convert it into a visitor conversion rate.
- **Acquisition is captured once per browsing session** and only when the
  referring site sends a referrer. Direct, app-based and privacy-stripped
  referrers all appear as `direct`.
- **Historical rows predate these dimensions.** Rows before the 0008 migration
  have `NULL` for every new column. Per-artist view counts use `page_view`
  rows carrying an artist slug — a column that has always existed — so that
  that field remains available across the history. This does not establish a
  comparable human-traffic population. Counts before
  2026-07-28 are additionally inflated by unfiltered crawler traffic (see
  `PROJECT_STATUS.md`).

## Privacy

- No cookie is set by the analytics path. Only tab-scoped `sessionStorage`.
- No complete IP address is stored — only the SHA-256 of (IP ‖ user-agent).
- `/api/analytics` is write-only and never stores an email address, even if one
  is posted to it. The only address in `analytics_events` is the one a
  subscriber submitted to `/api/signup` themselves, and the funnel report never
  reads that column.
- Paths are stored without query strings; referrers are stored as an origin
  only, never a full URL.
- GA4 receives a **mirror** of `artist_view`, `provider_cta_view`, the legacy
  `provider_click` intent as one `outbound_click` event, and `email_signup` with low-cardinality parameters only
  (page type, artist slug, provider, CTA location, affiliate flag, and
  `lowest_listed` on clicks from a date showing the "Lowest listed" badge). No event id,
  city, venue, path, referrer or address is ever sent to GA4. GA4 cannot see the
  server-side outbound redirect at all, which is why first-party D1 remains
  authoritative. Since 2026-09-25 GA4 (via GTM) loads only for visitors who
  accept cookies (`public/consent.js`), so GA4 counts are a consenting subset;
  the first-party beacons are not consent-gated and still see every visit.

## Deployment

The migration is additive and the writers fall back to the previous column set
when it has not been applied, so code and migration can land in either order:

```bash
npx wrangler d1 execute tourticketcompare-demand --remote \
  --file migrations/0008_analytics_commercial_funnel.sql
```

See [migrations/README.md](../migrations/README.md) for the applied-state
record.
