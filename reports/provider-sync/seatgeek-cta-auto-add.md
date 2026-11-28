# SeatGeek CTA auto-add log

Generated: 2026-11-28T18:38:53.586Z

## Run summary

- Mode: apply-high-confidence
- SeatGeek client ID present: true
- SeatGeek client secret present: true
- API access with client ID only: HTTP 200
- Total events in data: 6208
- Enrichment-eligible events (Ticketmaster-verified, or machine_high_confidence with a Ticketmaster identity): 6206
- Events already carrying a valid SeatGeek URL: 3823
- Enrichment-eligible events already carrying a valid SeatGeek URL: 3823
- Enrichment-eligible events still missing a valid SeatGeek URL before this run: 2383
- Eligible (upcoming, resolvable local date) after pre-API filtering: 10
- Skipped before any API call: 0 (none)
- Events this run can check (window size): 25
- Rotation: window 1 of 1 (key 20785)
- Runs needed to check every eligible event once: 1
- Events selected/logged by this run: 10
- Events checked by this run: 10
- API calls made: 50
- Rate-limit responses: 0
- URLs added: 10
- Events skipped: 0
- no_candidates_returned: 0
- rate_limited_not_checked: 0
- Stopped early: no
- Next resume showId:
- Next recommended resume command:
- Accepted venue mismatches: 0
- Conflicts found: 0

## Skipped reasons


## Interpretation

- `URLs added: 10` refers only to new links added by this run; it does not mean the data set has no SeatGeek links.
- 3823 event(s) already carried valid SeatGeek URLs before this run, including 3823 enrichment-eligible event(s).
- This run queried only the 2383 enrichment-eligible event(s) that were still missing a valid `seatgeek_url`.
- SeatGeek returned no API candidates for those remaining event/date/city searches, so no additional event-level URLs were safe to apply automatically.

## URLs added

This section lists only URLs newly added by this run. Events that already had valid SeatGeek URLs were retained in event data and were not re-listed here.

| showId | artist | date | city | SeatGeek URL |
| --- | --- | --- | --- | --- |
| tm-banda-ms-2027-rosemont-vv118z_638o0at | Banda MS | 2027-05-15 | Rosemont | https://seatgeek.com/banda-ms-tickets/rosemont-illinois-allstate-arena-2027-05-15-8-pm/concert/18138775 |
| tm-banda-ms-2027-highland-z7r9jz1a7o8ao | Banda MS | 2027-06-11 | Highland | https://seatgeek.com/banda-ms-tickets/highland-california-yaamava-theater-at-yaamava-resort-and-casino-2027-06-11-8-pm/concert/17978764 |
| tm-banda-ms-2027-indianapolis-vv1aazkojgkd9fows | Banda MS | 2027-06-18 | Indianapolis | https://seatgeek.com/banda-ms-tickets/indianapolis-indiana-gainbridge-fieldhouse-2027-06-18-8-pm/concert/18138770 |
| tm-banda-ms-2027-newark-vv1aezkovgkd6vxhc | Banda MS | 2027-06-25 | Newark | https://seatgeek.com/banda-ms-tickets/newark-new-jersey-prudential-center-2027-06-25-8-pm/concert/18138716 |
| tm-banda-ms-2027-hartford-z7r9jz1a7x7pf | Banda MS | 2027-06-26 | Hartford | https://seatgeek.com/banda-ms-tickets/hartford-connecticut-peoplesbank-arena-2027-06-26-8-pm/concert/18150293 |
| tm-banda-ms-2027-san-antonio-g5diz_6cvkgsu | Banda MS | 2027-08-21 | San Antonio | https://seatgeek.com/banda-ms-tickets/san-antonio-texas-freeman-coliseum-2027-08-21-8-pm/concert/18138815 |
| tm-banda-ms-2027-grand-prairie-z7r9jz1a7-zaf | Banda MS | 2027-08-27 | Grand Prairie | https://seatgeek.com/banda-ms-tickets/grand-prairie-texas-texas-trust-cu-theatre-2027-08-27-8-pm/concert/18140247 |
| tm-banda-ms-2027-reno-1a9zkoagkdookin | Banda MS | 2027-09-11 | Reno | https://seatgeek.com/banda-ms-tickets/reno-nevada-grand-sierra-resort-2027-09-11-8-pm/concert/18066031 |
| tm-banda-ms-2027-phoenix-1a_zkosgkderzs4 | Banda MS | 2027-09-18 | Phoenix | https://seatgeek.com/banda-ms-tickets/phoenix-arizona-mortgage-matchup-center-2027-09-18-8-pm/concert/18687445 |
| tm-banda-ms-2027-duluth-vvg1zz_kwxp_se | Banda MS | 2027-10-23 | Duluth | https://seatgeek.com/banda-ms-tickets/duluth-georgia-gas-south-arena-2027-10-23-8-pm/concert/18138730 |

## Events skipped

Skipped rows are only the enrichment-eligible events that were still missing a valid `seatgeek_url` when this run started.

- None

## Accepted venue mismatches

- None

## Conflicts found

- None

## Rate-limited / not checked

- None

## API/environment failures

- None

## Skipped before any API call

Enrichment-eligible events missing a SeatGeek URL that this run deliberately did not query. Past events can never gain a useful CTA; an unresolvable venue-local date would make the SeatGeek date filter search the wrong night, so it is never guessed.

- None
# SeatGeek CTA auto-add log

Generated: 2026-11-28T18:39:57.015Z

## Run summary

- Mode: apply-high-confidence
- SeatGeek client ID present: true
- SeatGeek client secret present: true
- API access with client ID only: HTTP 200
- Total events in data: 6228
- Enrichment-eligible events (Ticketmaster-verified, or machine_high_confidence with a Ticketmaster identity): 6226
- Events already carrying a valid SeatGeek URL: 3832
- Enrichment-eligible events already carrying a valid SeatGeek URL: 3832
- Enrichment-eligible events still missing a valid SeatGeek URL before this run: 2394
- Eligible (upcoming, resolvable local date) after pre-API filtering: 20
- Skipped before any API call: 0 (none)
- Events this run can check (window size): 25
- Rotation: window 1 of 1 (key 20785)
- Runs needed to check every eligible event once: 1
- Events selected/logged by this run: 12
- Events checked by this run: 11
- API calls made: 50
- Rate-limit responses: 0
- URLs added: 9
- Events skipped: 3
- no_candidates_returned: 2
- rate_limited_not_checked: 0
- Stopped early: api_call_limit_reached
- Next resume showId: tm-enjambre-2027-los-angeles-vv170z_4gkwak7c1
- Next recommended resume command: node scripts/enrich-seatgeek-events.mjs --apply-high-confidence --artist 'enjambre' --max-api-calls 50 --resume-from 'tm-enjambre-2027-los-angeles-vv170z_4gkwak7c1'
- Accepted venue mismatches: 0
- Conflicts found: 0

## Skipped reasons

- no_candidates_returned: 2
- api_call_limit_not_checked: 1

## Interpretation

- `URLs added: 9` refers only to new links added by this run; it does not mean the data set has no SeatGeek links.
- 3832 event(s) already carried valid SeatGeek URLs before this run, including 3832 enrichment-eligible event(s).
- This run queried only the 2394 enrichment-eligible event(s) that were still missing a valid `seatgeek_url`.
- SeatGeek returned no API candidates for those remaining event/date/city searches, so no additional event-level URLs were safe to apply automatically.

## URLs added

This section lists only URLs newly added by this run. Events that already had valid SeatGeek URLs were retained in event data and were not re-listed here.

| showId | artist | date | city | SeatGeek URL |
| --- | --- | --- | --- | --- |
| tm-enjambre-2027-atlanta-vvg1zz_4m2kuup | Enjambre | 2027-04-30 | Atlanta | https://seatgeek.com/enjambre-tickets/atlanta-georgia-the-masquerade-heaven-2027-04-30-7-pm/concert/18734745 |
| tm-enjambre-2027-charlotte-g5evz_4mxnmy7 | Enjambre | 2027-05-01 | Charlotte | https://seatgeek.com/enjambre-tickets/charlotte-north-carolina-the-underground-at-the-fillmore-charlotte-2027-05-01-8-pm/concert/18734729 |
| tm-enjambre-2027-washington-z7r9jz1aa7gc9 | Enjambre | 2027-05-02 | Washington | https://seatgeek.com/enjambre-tickets/washington-district-of-columbia-the-howard-theatre-2027-05-02-7-pm/concert/18736003 |
| tm-enjambre-2027-new-york-k7vgf_4ik88na | Enjambre | 2027-05-04 | New York | https://seatgeek.com/enjambre-tickets/new-york-new-york-irving-plaza-2027-05-04-7-pm/concert/18734284 |
| tm-enjambre-2027-toronto-z7r9jz1aa7gkp | Enjambre | 2027-05-08 | Toronto | https://seatgeek.com/enjambre-tickets/toronto-canada-phoenix-concert-theatre-2027-05-08-8-pm/concert/18735145 |
| tm-enjambre-2027-chicago-z7r9jz1aa7vq6 | Enjambre | 2027-05-09 | Chicago | https://seatgeek.com/enjambre-tickets/chicago-illinois-vic-theatre-chicago-2027-05-09-8-pm/concert/18741151 |
| tm-enjambre-2027-denver-z7r9jz1aaazve | Enjambre | 2027-05-12 | Denver | https://seatgeek.com/enjambre-tickets/denver-colorado-ogden-theatre-2027-05-12-8-pm/concert/18740452 |
| tm-enjambre-2027-seattle-vvg1hz_4mgjyd2 | Enjambre | 2027-05-15 | Seattle | https://seatgeek.com/enjambre-tickets/seattle-washington-neptune-theatre-wa-2027-05-15-8-pm/concert/18734479 |
| tm-enjambre-2027-san-francisco-z7r9jz1aa7gfv | Enjambre | 2027-05-18 | San Francisco | https://seatgeek.com/enjambre-tickets/san-francisco-california-the-regency-ballroom-2027-05-18-8-pm/concert/18740460 |

## Events skipped

Skipped rows are only the enrichment-eligible events that were still missing a valid `seatgeek_url` when this run started.

| showId | artist | date | city | reason | best candidate |
| --- | --- | --- | --- | --- | --- |
| tm-enjambre-2026-monterrey-17azv0g6uezlyqj | Enjambre | 2026-12-17 | Monterrey | no_candidates_returned | - |
| tm-enjambre-2026-zapopan-17azv0g6ucraauu | Enjambre | 2026-12-19 | Zapopan | no_candidates_returned | - |
| tm-enjambre-2027-los-angeles-vv170z_4gkwak7c1 | Enjambre | 2027-05-20 | Los Angeles | api_call_limit_not_checked | - |

## Accepted venue mismatches

- None

## Conflicts found

- None

## Rate-limited / not checked

- None

## API/environment failures

- None

## Skipped before any API call

Enrichment-eligible events missing a SeatGeek URL that this run deliberately did not query. Past events can never gain a useful CTA; an unresolvable venue-local date would make the SeatGeek date filter search the wrong night, so it is never guessed.

- None
# SeatGeek CTA auto-add log

Generated: 2026-11-28T18:37:49.507Z

## Run summary

- Mode: apply-high-confidence
- SeatGeek client ID present: true
- SeatGeek client secret present: true
- API access with client ID only: HTTP 200
- Total events in data: 6198
- Enrichment-eligible events (Ticketmaster-verified, or machine_high_confidence with a Ticketmaster identity): 6196
- Events already carrying a valid SeatGeek URL: 3813
- Enrichment-eligible events already carrying a valid SeatGeek URL: 3813
- Enrichment-eligible events still missing a valid SeatGeek URL before this run: 2383
- Eligible (upcoming, resolvable local date) after pre-API filtering: 24
- Skipped before any API call: 0 (none)
- Events this run can check (window size): 25
- Rotation: window 1 of 1 (key 20785)
- Runs needed to check every eligible event once: 1
- Events selected/logged by this run: 12
- Events checked by this run: 11
- API calls made: 50
- Rate-limit responses: 0
- URLs added: 9
- Events skipped: 3
- no_candidates_returned: 2
- rate_limited_not_checked: 0
- Stopped early: api_call_limit_reached
- Next resume showId: tm-jesse-joy-2027-phoenix-1a_zk49gkehwa5y
- Next recommended resume command: node scripts/enrich-seatgeek-events.mjs --apply-high-confidence --artist 'jesse-joy' --max-api-calls 50 --resume-from 'tm-jesse-joy-2027-phoenix-1a_zk49gkehwa5y'
- Accepted venue mismatches: 0
- Conflicts found: 0

## Skipped reasons

- no_candidates_returned: 2
- api_call_limit_not_checked: 1

## Interpretation

- `URLs added: 9` refers only to new links added by this run; it does not mean the data set has no SeatGeek links.
- 3813 event(s) already carried valid SeatGeek URLs before this run, including 3813 enrichment-eligible event(s).
- This run queried only the 2383 enrichment-eligible event(s) that were still missing a valid `seatgeek_url`.
- SeatGeek returned no API candidates for those remaining event/date/city searches, so no additional event-level URLs were safe to apply automatically.

## URLs added

This section lists only URLs newly added by this run. Events that already had valid SeatGeek URLs were retained in event data and were not re-listed here.

| showId | artist | date | city | SeatGeek URL |
| --- | --- | --- | --- | --- |
| tm-jesse-joy-2027-stockton-g5vyz_p1aka02 | Jesse & Joy | 2027-04-02 | Stockton | https://seatgeek.com/jesse-joy-tickets/stockton-california-bob-hope-theatre-2027-04-02-8-pm/concert/18745902 |
| tm-jesse-joy-2027-denver-z7r9jz1aa7ta9 | Jesse & Joy | 2027-04-09 | Denver | https://seatgeek.com/jesse-joy-tickets/denver-colorado-bellco-theatre-2027-04-09-8-pm/concert/18723862 |
| tm-jesse-joy-2027-salt-lake-city-g5vzz_4rglxt0 | Jesse & Joy | 2027-04-10 | Salt Lake City | https://seatgeek.com/jesse-joy-tickets/salt-lake-city-utah-the-union-event-center-salt-lake-city-2027-04-10-8-pm/concert/18723469 |
| tm-jesse-joy-2027-vancouver-1aozk4pgkdpvrxx | Jesse & Joy | 2027-04-12 | Vancouver | https://seatgeek.com/jesse-joy-tickets/vancouver-canada-queen-elizabeth-theatre-vancouver-2027-04-12-8-pm/concert/18723485 |
| tm-jesse-joy-2027-seattle-vvg1hz_4qh7qx2 | Jesse & Joy | 2027-04-13 | Seattle | https://seatgeek.com/jesse-joy-tickets/seattle-washington-paramount-theatre-wa-2027-04-13-8-pm/concert/18723473 |
| tm-jesse-joy-2027-portland-z7r9jz1aa7tax | Jesse & Joy | 2027-04-14 | Portland | https://seatgeek.com/jesse-joy-tickets/portland-oregon-keller-auditorium-2027-04-14-7-pm/concert/18723487 |
| tm-jesse-joy-2027-san-francisco-g5vyz_49awpki | Jesse & Joy | 2027-04-16 | San Francisco | https://seatgeek.com/jesse-joy-tickets/san-francisco-california-the-masonic-san-francisco-2027-04-16-8-pm/concert/18723470 |
| tm-jesse-joy-2027-inglewood-vvg1iz_4qj-hf6 | Jesse & Joy | 2027-04-17 | Inglewood | https://seatgeek.com/jesse-joy-tickets/inglewood-california-youtube-theater-2027-04-17-8-pm/concert/18723471 |
| tm-jesse-joy-2027-san-diego-vvg1iz_42__5-z | Jesse & Joy | 2027-04-18 | San Diego | https://seatgeek.com/jesse-joy-tickets/san-diego-california-petco-park-2027-04-18-7-pm/concert/18723474 |

## Events skipped

Skipped rows are only the enrichment-eligible events that were still missing a valid `seatgeek_url` when this run started.

| showId | artist | date | city | reason | best candidate |
| --- | --- | --- | --- | --- | --- |
| tm-jesse-joy-2026-ciudad-de-mexico-g5dvz_k3fnvkj | Jesse & Joy | 2026-12-06 | Ciudad de México | no_candidates_returned | - |
| tm-jesse-joy-2027-ciudad-de-mexico-g5dvz_4dfcdpk | Jesse & Joy | 2027-02-14 | Ciudad de México | no_candidates_returned | - |
| tm-jesse-joy-2027-phoenix-1a_zk49gkehwa5y | Jesse & Joy | 2027-04-23 | Phoenix | api_call_limit_not_checked | - |

## Accepted venue mismatches

- None

## Conflicts found

- None

## Rate-limited / not checked

- None

## API/environment failures

- None

## Skipped before any API call

Enrichment-eligible events missing a SeatGeek URL that this run deliberately did not query. Past events can never gain a useful CTA; an unresolvable venue-local date would make the SeatGeek date filter search the wrong night, so it is never guessed.

- None
