# TourTicketCompare deployment

Production runs on Cloudflare Pages with Pages Functions. Normal production changes deploy from merges to GitHub `main`; manual CLI deployment is an emergency/operator path.

Current binding presence and provider rollout state are tracked in [PROJECT_STATUS.md](../PROJECT_STATUS.md); the workflow schedule, secrets reference, and known operational incidents are tracked in [OPERATIONS.md](OPERATIONS.md).

## Local development

```bash
npm install
npm run dev
```

The preview listens on `http://localhost:3000`; check `http://localhost:3000/api/health`.

Run the combined suite before a deploy:

```bash
npm run test:mvp
git diff --check
```

Use targeted syntax/data checks from [CONTRIBUTING.md](../CONTRIBUTING.md) while developing.

## Normal production deploy

1. Open a pull request against `main`.
2. Run the relevant validation and ensure CI passes.
3. Merge the reviewed pull request.
4. Cloudflare Pages Git integration builds and deploys the repository.
5. Verify health, representative routes, and affected provider redirects.

No standalone Worker or Vercel build is required.

## Manual deploy

Use the guarded command:

```bash
npm run deploy:pages:safe
```

It runs `npm run test:mvp` before `wrangler pages deploy public`. The unguarded `npm run deploy:pages` command exists for diagnosed emergencies only; record why the preflight could not be used.

## Post-deploy verification

```bash
curl -fsS https://tourticketcompare.com/api/health
curl -fsSI https://www.tourticketcompare.com/
```

Confirm:

- health returns `ok: true` and `runtime: "cloudflare-pages-functions"`;
- the response reports configuration presence without secret values (booleans and counts only — `debugApiToken` reports the same gate the diagnostics enforce);
- `/api/impact/health` returns 404 without `DEBUG_API_TOKEN`, and the editor paths (`/admin`, `/admin/*`, `/api/admin/*`) return 404 on the apex;
- `www` redirects to the apex domain;
- the home page and one affected artist/guide route return route-specific HTML;
- affected `/api/out` redirects either reach the verified provider destination or fail closed with diagnostic JSON; and
- price lanes, when in scope, include the expected source and `fetchedAt` freshness.

Never place credentials in browser URLs, command output, issue text, or screenshots.

## Search-engine notification (IndexNow)

`indexnow-ping.yml` submits the live sitemap's URL list to [IndexNow](https://www.indexnow.org) (Bing/Yandex-class engines, which also feed ChatGPT search and Copilot) so newly verified shows are announced instead of waiting for a scheduled recrawl. It fires on pushes to `main` that touch the data or code determining which routes are indexable — including the auto-merged sync lanes — and on manual dispatch (preview by default).

The job snapshots production's sitemap, derives the expected sitemap from the merged commit (running the real `functions/sitemap.xml.js` against a filesystem-backed assets stub), polls production until it serves that sitemap, then submits **only the URLs that changed** — new URLs, or ones whose `lastmod` moved. Entries are compared as `loc` + `lastmod`, so a freshness-only change such as a `last_verified_at` bump is detected even though the URL set is identical.

Every fallback is toward the safe, boring outcome. If the delta cannot be isolated — the deploy was already live when the job started, the wait timed out, or production could not be read — it submits the full live URL list instead, which is always valid. It never submits a URL production does not currently serve, and the submission retries with backoff before failing.

It publishes nothing and changes no data. Google does not participate in IndexNow — it is not a substitute for Search Console coverage.

```bash
npm run indexnow:ping:self-test           # offline checks, no network
npm run indexnow:ping -- --dry-run        # list what would be submitted
npm run indexnow:ping -- --await-deploy   # wait for the deploy, then submit
```

Submission requires `public/9ffca7bd48067983c70d2ce6601728d3.txt` to be served at the apex; the script verifies this first and refuses to ping if it is missing.

## Search Console and Bing Webmaster Tools (owner, manual)

The repository cannot do these; each needs the owner's account. Do them once
after the sitemap-index change deploys, then revisit the reports monthly.

1. **Google Search Console → Sitemaps:** submit `https://tourticketcompare.com/sitemap-index.xml`. Remove the old `sitemap.xml` submission once the index shows "Success", so coverage is reported per sitemap (pages, artists, artist-cities, cities, venues, blog, events) rather than as one block. The `events` segment is the frozen event-page indexing pilot (`docs/ROUTE_INDEXABILITY_POLICY.md` → Event): at most 30 URLs, listed only while each is indexable.
2. **Bing Webmaster Tools → Sitemaps:** submit the same index URL. IndexNow (above) already pings Bing on every deploy that changes an indexable route; the sitemap is its fallback crawl list.
3. **Search Console → Pages (indexing report):** filter by each sitemap. Expect "Excluded by 'noindex' tag" for single-date artist-city pages, below-threshold cities and venues, artists that have never had a date, and every individual event page outside the indexing pilot (they are linked from the boards but in no sitemap). That is by design. For the `events` sitemap, a URL that later reports noindex is a pilot member that stopped being eligible (cancelled, postponed, lost coverage); it leaves the sitemap on the same render and is not replaced. Investigate anything under "Soft 404", "Duplicate without user-selected canonical" or "Crawled – currently not indexed" on artist, city or venue pages.
4. **URL Inspection:** request indexing for one artist, one city and one artist-city page after the deploy (and a handful of pilot event pages when the event pilot launches), to confirm the rendered HTML, canonical and robots meta Google sees match the source.
5. **Enhancements → Events / Breadcrumbs / FAQ:** confirm no errors. `MusicEvent` offers mirror the visible price badge (exception C in `SAFE_PUBLISHING_RULES.md`), so an "invalid price" error means a gate mismatch worth a bug report.
6. **Core Web Vitals report:** check the mobile "Poor" group for `/artists/*` URLs first; large boards are the heaviest templates.
7. **Export for the backlog:** a query × page export for the same window, which `BACKLOG.md` item 1.5 still needs for page-level ranking work.

## Cloudflare Pages configuration

Production requires:

- D1 binding: `DEMAND_DB`;
- non-secret safety flags such as `MOCK_MODE=false` and `ALLOW_MOCK_PRICES=false` — these and the other `[vars]` are **repo-managed in `wrangler.toml`**, not dashboard settings; only Secrets live in the dashboard;
- provider public/price-display flags documented in [PROVIDER_DATA_POLICY.md](PROVIDER_DATA_POLICY.md);
- server-side credentials for the provider lanes that are enabled;
- `DEBUG_API_TOKEN`, without which `/api/debug-seatgeek` and every `/api/impact/*` diagnostic 404 (they are never public — each proxies an authenticated Publisher API call); and
- for the `/admin` content editor only: the `admin.tourticketcompare.com` custom domain on this same Pages project, plus `GITHUB_OAUTH_CLIENT_ID` / `GITHUB_OAUTH_CLIENT_SECRET`. Pages binds environment variables at deploy time, so adding or rotating either value requires a redeploy before it takes effect, and sign-in fails closed until that deploy lands. Current configuration state: [OPERATIONS.md](OPERATIONS.md). Setup steps: [BLOG.md](BLOG.md).

Provider credential families currently used by code include network-level Impact credentials, SeatGeek, Vivid Seats, and optional marketplace-provider overrides. Exact current configuration belongs in `PROJECT_STATUS.md` and should be verified via `/api/health` plus a fail-closed redirect test. Obsolete `IMPACT_TICKETMASTER_*` values should not be restored. Impact site verification is a plain-text `Impact-Site-Verification:` line in the `public/index.html` footer (added 2026-11-20); keep it.

`wrangler.toml` is useful for local/CLI defaults but does not replace Cloudflare Pages dashboard configuration for Git-integrated production deployments.

### Optional: shared-cache rule for content-only routes

`htmlCacheControl()` in `functions/[[path]].js` sends two different `Cache-Control` values on rendered HTML:

| Routes | Header |
|---|---|
| Content-only: guides (except provider-pair guides, those with `comparison_providers`), blog, and the static trust pages | `public, max-age=0, s-maxage=600, stale-while-revalidate=3600` |
| Everything event-derived: `/`, `/artists`, `/cities`, `/venues`, and every artist, city, venue, artist-city and comparison-hub page | `no-cache, max-age=0, must-revalidate` |

Both keep `max-age=0`, so a browser always revalidates and a deploy that bumps a versioned asset URL still reaches returning visitors on their next request.

The `s-maxage` half is **inert without a dashboard Cache Rule**. Pages Functions responses are ruled non-cacheable at request time — `cf-cache-status: DYNAMIC` — and no response header overrides a request-time decision. To activate it, add a Cache Rule that marks *only* the content-only paths eligible for cache and leaves the edge TTL to the origin header, so the two never disagree:

- match `/guides`, `/guides/*`, `/blog`, `/blog/*`, `/how-it-works`, `/currency-converter`, `/affiliate-disclosure`, `/privacy`, `/terms`, `/editorial-policy`, `/about`, `/about/*`, `/contact`;
- exclude `/guides/vivid-seats-vs-ticketmaster`, which stamps a per-render `calculatedAt` into its visible methodology note;
- set *Eligible for cache*, and leave edge TTL on "Use cache-control header if present".

Never widen the match to an event-derived route. Those render approved price snapshots and upcoming-date sets filtered against the current time; a stale shared copy would keep serving a price or a date the freshness gates have already withdrawn, which the provider display rules in [PROVIDER_DATA_POLICY.md](PROVIDER_DATA_POLICY.md) do not permit. `scripts/smoke-prelaunch.mjs` asserts the split per route, so the repo side fails loudly if the two lists drift apart; the dashboard side has no such guard.

### Price guides: in-function edge cache

`/artists/<artist>/ticket-prices` is the one event-derived route that is edge cached, and it does not use the header path above. `onRequest` in `functions/[[path]].js` keeps each render in the colo's Cache API: fresh for 5 minutes, then served stale for up to an hour while one background render replaces it. A copy is never served past the earliest price-snapshot expiry or show start it rendered, and a render whose price read failed is never stored, so the freshness gates hold. The browser header stays `no-cache, max-age=0, must-revalidate`; `X-TTC-Edge-Cache: HIT|STALE|MISS` shows what happened. No dashboard rule is needed. Tests: `scripts/price-guides.test.mjs` part 5. Artist pages (`/artists/<artist>`) and, since 2026-12-09, city and venue pages (`/cities/<city>`, `/venues/<venue>`) use the same cache and validity bound with shorter windows: fresh for 1 minute, stale for at most 5 more. Since 2026-12-11 the home page (`/`) does too; its copy also ends at the next public on-sale or show start anywhere in the events file, because it lists on-sale times and upcoming dates beyond its priced picks.

Artist pages (`/artists/<artist>`) use the same in-function cache with shorter windows (fresh 1 minute, stale up to 5 more) and the same validity bound: the priced dates the page lists end a copy at the earliest snapshot expiry, show start, show-day midnight or pending public on-sale. It exists so a traffic spike renders each artist page about once a minute per colo instead of once per view. Artist-city, event and presale routes are still never cached.

## GitHub Actions configuration

Automation may require:

- `TICKETMASTER_API_KEY` for Discovery-based event checks and sync;
- `SEATGEEK_CLIENT_ID` / `SEATGEEK_CLIENT_SECRET` for SeatGeek API lanes;
- provider-specific or approved fallback Impact credentials for catalog/tracking lanes;
- `DEBUG_API_TOKEN` for any lane reading Impact catalogs through `IMPACT_CATALOG_PROXY_URL` — the proxy routes are token-gated, and a 404 from the proxy is treated as an auth failure rather than an empty catalog, so a missing token can never look like a provider that dropped its listings; and
- `CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_ACCOUNT_ID` for remote D1 writes.

Missing credentials must cause a safe no-op or explicit failure, never guessed data or an untracked redirect.

### Repository write capability

Every write-capable lane commits to a branch, opens a PR and earns `test-mvp`
on that exact head after in-job data checks. They squash-merge except the
verification-date writer: it integrates that validated PR head with a protected
non-forced fast-forward, whose sole parent is the audited commit. A main change
rejects the integration atomically; GitHub must confirm the PR as merged.
No unvalidated commit is pushed to main. **Widening what any of these may write is an owner
decision, not a maintenance change.**

How the check is earned matters. A PR opened with the **Actions token** gets no
usable `pull_request` run of its own: GitHub records the run and then concludes
it `failure` with no jobs, no billable time and no check run on the head, so the
red entry in the Actions tab for such a PR is that, not a validation failure.
Each lane therefore dispatches the real Prelaunch Validation workflow against
its pushed branch and waits for the verdict on that exact SHA
(`scripts/lib/required-check.mjs`, reachable by hand as
`npm run required-check:earn -- --branch <branch>`). The merge happens only on
green. Publishing a hand-made check run of that name would satisfy a required
check without running anything, and is deliberately not implemented.

**Under the App identity that condition no longer holds, and the dispatch stays
anyway.** With `AUTOMATION_APP_ENABLED=true` the lanes publish as
`tourticketcompare-automation[bot]`, and the natural `pull_request` run executes
normally — jobs, billable time, a real check run on the head. Four App-authored
PRs on 2026-09-21 (#1056, #1057, #1059, #1064) each carried **two** green
`test-mvp` check runs of roughly two minutes each: the natural run and the
dispatched one. Since 2026-12 the natural run is used when it exists, because its check is
bound to the same exact SHA, and the dispatch is the fallback when no usable run
appears within 90 seconds.

**Branch enforcement is active.** A connected GitHub read on 2026-10-14
confirmed ruleset `20115269` is active for `main`, with deletion and non-fast-forward
protections and required `test-mvp` bound to GitHub Actions (`integration_id:
15368`). Its required-check policy is not strict, it has no `pull_request` rule,
and it has no bypass actors. This supersedes the disabled/restoration snapshot
from 2026-09-12. The in-job data checks and exact-head check remain mandatory.

The verification-date transport relies on that current configuration: GitHub
must accept a protected fast-forward of the already validated PR head. Adding
“Require a pull request before merging” may reject a direct ref update even
when the head belongs to an open PR. Such a rejection withholds publication;
there is no bypass, force push, protection edit or racy squash-merge fallback.
That future configuration needs a supported atomic PR integration mechanism
before verification-date publishing can be considered recovered. A live
scheduled audit must still prove the current transport and GitHub PR confirmation.

Write-capable lanes and what each may put on `main`:

| Workflow | Writes | Gate |
|---|---|---|
| `nightly-data-sync.yml` | Lossless factual event fields only (see [PROVIDER_SYNC.md](PROVIDER_SYNC.md)) | In-job validation, then the required check on the PR head |
| `daily-audit.yml` (`verification-dates` job) | `last_verified_at` bumps on clean artists, the guide-source link record and the `guides-content.json` rebuilt from it | In-job validation (owner-approved 2026-07-28, replacing the former human-review PR flow), then the required check |
| `daily-audit.yml` (`status-figures` job) | `PROJECT_STATUS.md` alone — per-artist table, route surface, empty-board list | Same in-job validation. Touches no data record, and runs whatever the audit job's outcome, because those figures move with the calendar rather than with a commit |
| `content-build.yml` | Four compiled content files: `public/data/blog-content.json`, `public/data/guides-content.json`, `functions/_guide-routes.generated.js`, `data/content-provenance.json` | `test:content`, `schema:validate`, the indexable-surface check and `git diff --check` all pass in-job, then `assert-diff-allowlist.sh` proves the working tree changed nothing outside those four paths. A validation failure leaves `main` unchanged |
| `tm-new-shows-pr.yml`, `seatgeek-cta-sync.yml`, `vividseats-cta-sync.yml`, `impact-marketplace-provider-sync.yml` (scheduled runs only) | Their own documented event and provider-link scopes | Each lane's in-run data checks, then the full suite as the required check |

A withheld merge — a red or missing check, a conflict, a rejected merge —
leaves the PR open for a human, comments the reason on it, and fails the run.
It is never forced, and it is never silent: a lane that cannot publish goes
red, which is how `automation-health.yml` sees it.

Writes to neither the repository nor `main`: the price-snapshot workflows
(`impact-marketplace-price-snapshots.yml`, `vividseats-price-snapshots.yml`)
write only to D1. `indexnow-ping.yml` writes to neither, submitting
already-public sitemap URLs to an external endpoint and asserting a clean
working tree at the end.

**Trigger asymmetry worth knowing:** `indexnow-ping.yml` fires on a push to
`main` made by a person. Anything the Actions token does — including a lane
squash-merging its own PR — raises no further workflow runs, so the automated
lanes still produce no ping and rely on the next human merge or a manual
dispatch. That same rule is why the lanes must dispatch their own validation
run: it is one of the two events the token is still allowed to raise.

## Provider snapshot operations

Scheduled snapshot workflows write approved exact-event observations to `provider_pricing_cache`; public traffic reads only D1.

- Vivid Seats has a dedicated scheduled snapshot workflow. Both numeric lanes run hourly (since 2026-09-08; two-hourly from 2026-07-30) with a 24-hour freshness constant; the interval must stay strictly below that constant, since the display gate hides any row past `expires_at`. The window is deliberately far wider than the cadence so a scheduling outage leaves the last known price on the card rather than blanking the board; prices older than 12h are labelled "last checked N hours ago". Each scheduled apply run ends with the 90-day history prune. SeatGeek snapshots may display when the partner API supplies usable numeric data, but the dispatch-only workflow currently produces no rows for this client; the absent feed is not evidence of a price or inventory.
- `impact-marketplace-price-snapshots.yml` schedules only providers whose feed has an approved numeric-price lane; providers without numeric price data remain manual and display-disabled.
- The cache/history tables are created by the idempotent migration `migrations/0007_bootstrap_provider_pricing_schema.sql` (`npx wrangler d1 execute <db> --remote --file migrations/0007_bootstrap_provider_pricing_schema.sql`), tracked in `migrations/README.md`. The one-off `bootstrap-provider-pricing-schema.yml` workflow that ran it was retired on 2026-10-16.
- A run summary must make `eligible`, `fetched`, `usable`, `written`, `skipped`, `stale`, and `failed` outcomes explicit.
- Failed or unusable observations must not overwrite a fresh cache row.

Treat workflow YAML and [OPERATIONS.md](OPERATIONS.md) as the current schedule/activation sources; do not copy run numbers or eligible-row counts into this stable runbook.

## D1 migrations

The applied/pending ledger, including the idempotent pricing-schema bootstrap migration, is [migrations/README.md](../migrations/README.md). Apply later migrations explicitly with `wrangler d1 execute`; do not assume `npm run demand:migrate` applies more than the base migration.

Before applying a migration:

1. confirm the target database and migration ledger;
2. back up/export affected data when appropriate;
3. run the exact migration once;
4. verify schema and dependent endpoints; and
5. update the ledger in the same change.

## Rollback

For a bad Git-integrated deploy, use Cloudflare Pages deployment rollback or revert the offending commit through a reviewed pull request. Do not reintroduce the retired Worker/Vercel paths as an ad hoc rollback mechanism.
