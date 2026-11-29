# SeatGeek CTA auto-add log

Generated: 2026-11-29T19:00:37.849Z

## Run summary

- Mode: apply-high-confidence
- SeatGeek client ID present: true
- SeatGeek client secret present: true
- API access with client ID only: not confirmed (no status)
- Total events in data: 6244
- Enrichment-eligible events (Ticketmaster-verified, or machine_high_confidence with a Ticketmaster identity): 6242
- Events already carrying a valid SeatGeek URL: 3840
- Enrichment-eligible events already carrying a valid SeatGeek URL: 3840
- Enrichment-eligible events still missing a valid SeatGeek URL before this run: 2402
- Eligible (upcoming, resolvable local date) after pre-API filtering: 16
- Skipped before any API call: 0 (none)
- Events this run can check (window size): 25
- Rotation: window 1 of 1 (key 20786)
- Runs needed to check every eligible event once: 1
- Events selected/logged by this run: 11
- Events checked by this run: 10
- API calls made: 50
- Rate-limit responses: 0
- URLs added: 8
- Events skipped: 3
- no_candidates_returned: 2
- rate_limited_not_checked: 0
- Stopped early: api_call_limit_reached
- Next resume showId: tm-fonseca-2027-orlando-1aefz_fgkush0fe
- Next recommended resume command: node scripts/enrich-seatgeek-events.mjs --apply-high-confidence --artist 'fonseca' --max-api-calls 50 --resume-from 'tm-fonseca-2027-orlando-1aefz_fgkush0fe'
- Accepted venue mismatches: 1
- Conflicts found: 0

## Skipped reasons

- no_candidates_returned: 2
- api_call_limit_not_checked: 1

## Interpretation

- `URLs added: 8` refers only to new links added by this run; it does not mean the data set has no SeatGeek links.
- 3840 event(s) already carried valid SeatGeek URLs before this run, including 3840 enrichment-eligible event(s).
- This run queried only the 2402 enrichment-eligible event(s) that were still missing a valid `seatgeek_url`.
- SeatGeek returned no API candidates for those remaining event/date/city searches, so no additional event-level URLs were safe to apply automatically.

## URLs added

This section lists only URLs newly added by this run. Events that already had valid SeatGeek URLs were retained in event data and were not re-listed here.

| showId | artist | date | city | SeatGeek URL |
| --- | --- | --- | --- | --- |
| tm-fonseca-2027-duluth-vvg1zz_fvaqqcc | Fonseca | 2027-03-19 | Duluth | https://seatgeek.com/fonseca-tickets/duluth-georgia-atlanta-coliseum-2027-03-19-9-pm/concert/18688857 |
| tm-fonseca-2027-durham-g5evz_fum0kyp | Fonseca | 2027-03-20 | Durham | https://seatgeek.com/fonseca-tickets/durham-north-carolina-dpac-durham-performing-arts-center-2027-03-20-8-pm/concert/18688855 |
| tm-fonseca-2027-washington-1avfz_fgkug4bc2 | Fonseca | 2027-03-21 | Washington | https://seatgeek.com/fonseca-tickets/washington-district-of-columbia-the-anthem-dc-2027-03-21-7-pm/concert/18688856 |
| tm-fonseca-2027-reading-vv17fz_fgkubvkic | Fonseca | 2027-03-24 | Reading | https://seatgeek.com/fonseca-tickets/reading-pennsylvania-santander-performing-arts-center-1-2027-03-24-8-pm/concert/18688860 |
| tm-fonseca-2027-new-york-g5dyz_fjroefm | Fonseca | 2027-03-25 | New York | https://seatgeek.com/fonseca-tickets/new-york-new-york-radio-city-music-hall-2027-03-25-8-pm/concert/18688859 |
| tm-fonseca-2027-san-antonio-g5diz_fwwalvd | Fonseca | 2027-03-31 | San Antonio | https://seatgeek.com/fonseca-tickets/san-antonio-texas-aztec-theatre-2027-03-31-8-pm/concert/18688858 |
| tm-fonseca-2027-grand-prairie-z7r9jz1aa74q_ | Fonseca | 2027-04-02 | Grand Prairie | https://seatgeek.com/fonseca-tickets/grand-prairie-texas-texas-trust-cu-theatre-2027-04-02-8-pm/concert/18692034 |
| tm-fonseca-2027-oklahoma-city-z7r9jz1aa7ffa | Fonseca | 2027-04-03 | Oklahoma City | https://seatgeek.com/fonseca-tickets/oklahoma-city-oklahoma-the-criterion-okc-2027-04-03-7-pm/concert/18692036 |

## Events skipped

Skipped rows are only the enrichment-eligible events that were still missing a valid `seatgeek_url` when this run started.

| showId | artist | date | city | reason | best candidate |
| --- | --- | --- | --- | --- | --- |
| tm-fonseca-2027-saint-louis-1ae7z_fgkzw6yfu | Fonseca | 2027-04-05 | Saint Louis | no_candidates_returned | - |
| tm-fonseca-2027-miami-vvg1vz_fse-9ok | Fonseca | 2027-04-10 | Miami | no_candidates_returned | - |
| tm-fonseca-2027-orlando-1aefz_fgkush0fe | Fonseca | 2027-04-11 | Orlando | api_call_limit_not_checked | - |

## Accepted venue mismatches

| showId | TTC venue | SeatGeek venue | URL |
| --- | --- | --- | --- |
| tm-fonseca-2027-oklahoma-city-z7r9jz1aa7ffa | Criterion Theater - Oklahoma City | The Criterion - OKC | https://seatgeek.com/fonseca-tickets/oklahoma-city-oklahoma-the-criterion-okc-2027-04-03-7-pm/concert/18692036 |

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

Generated: 2026-11-29T19:01:45.537Z

## Run summary

- Mode: apply-high-confidence
- SeatGeek client ID present: true
- SeatGeek client secret present: true
- API access with client ID only: HTTP 200
- Total events in data: 6255
- Enrichment-eligible events (Ticketmaster-verified, or machine_high_confidence with a Ticketmaster identity): 6253
- Events already carrying a valid SeatGeek URL: 3848
- Enrichment-eligible events already carrying a valid SeatGeek URL: 3848
- Enrichment-eligible events still missing a valid SeatGeek URL before this run: 2405
- Eligible (upcoming, resolvable local date) after pre-API filtering: 11
- Skipped before any API call: 0 (none)
- Events this run can check (window size): 25
- Rotation: window 1 of 1 (key 20786)
- Runs needed to check every eligible event once: 1
- Events selected/logged by this run: 11
- Events checked by this run: 10
- API calls made: 50
- Rate-limit responses: 0
- URLs added: 8
- Events skipped: 3
- no_candidates_returned: 2
- rate_limited_not_checked: 0
- Stopped early: api_call_limit_reached
- Next resume showId: tm-julieta-venegas-2027-mcallen-g5diz_kslbp81
- Next recommended resume command: node scripts/enrich-seatgeek-events.mjs --apply-high-confidence --artist 'julieta-venegas' --max-api-calls 50 --resume-from 'tm-julieta-venegas-2027-mcallen-g5diz_kslbp81'
- Accepted venue mismatches: 1
- Conflicts found: 0

## Skipped reasons

- no_candidates_returned: 2
- api_call_limit_not_checked: 1

## Interpretation

- `URLs added: 8` refers only to new links added by this run; it does not mean the data set has no SeatGeek links.
- 3848 event(s) already carried valid SeatGeek URLs before this run, including 3848 enrichment-eligible event(s).
- This run queried only the 2405 enrichment-eligible event(s) that were still missing a valid `seatgeek_url`.
- SeatGeek returned no API candidates for those remaining event/date/city searches, so no additional event-level URLs were safe to apply automatically.

## URLs added

This section lists only URLs newly added by this run. Events that already had valid SeatGeek URLs were retained in event data and were not re-listed here.

| showId | artist | date | city | SeatGeek URL |
| --- | --- | --- | --- | --- |
| tm-julieta-venegas-2027-denver-g5vzz_fhw9mqx | Julieta Venegas | 2027-03-11 | Denver | https://seatgeek.com/julieta-venegas-tickets/denver-colorado-paramount-theatre-co-2027-03-11-8-pm/concert/18673283 |
| tm-julieta-venegas-2027-tucson-1a_zk46gkdo5grh | Julieta Venegas | 2027-03-16 | Tucson | https://seatgeek.com/julieta-venegas-tickets/tucson-arizona-rialto-theatre-2027-03-16-8-pm/concert/18673359 |
| tm-julieta-venegas-2027-el-paso-vvg1yz_fnpvw9z | Julieta Venegas | 2027-03-17 | El Paso | https://seatgeek.com/julieta-venegas-tickets/el-paso-texas-the-plaza-theatre-performing-arts-center-2027-03-17-8-pm/concert/18673319 |
| tm-julieta-venegas-2027-san-antonio-g5diz_feynzig | Julieta Venegas | 2027-03-19 | San Antonio | https://seatgeek.com/julieta-venegas-tickets/san-antonio-texas-aztec-theatre-2027-03-19-8-pm/concert/18674198 |
| tm-julieta-venegas-2027-houston-g5diz_f6ohj0w | Julieta Venegas | 2027-03-20 | Houston | https://seatgeek.com/julieta-venegas-tickets/houston-texas-sarofim-hall-at-the-hobby-center-2027-03-20-8-pm/concert/18672659 |
| tm-julieta-venegas-2027-dallas-z7r9jz1aa7kav | Julieta Venegas | 2027-03-21 | Dallas | https://seatgeek.com/julieta-venegas-tickets/dallas-texas-the-bomb-factory-dallas-2027-03-21-8-pm/concert/18688795 |
| tm-julieta-venegas-2027-oklahoma-city-z7r9jz1aa7kfk | Julieta Venegas | 2027-03-23 | Oklahoma City | https://seatgeek.com/julieta-venegas-tickets/oklahoma-city-oklahoma-the-criterion-okc-2027-03-23-8-pm/concert/18688796 |
| tm-julieta-venegas-2027-austin-z7r9jz1aa7kfe | Julieta Venegas | 2027-03-26 | Austin | https://seatgeek.com/julieta-venegas-tickets/austin-texas-austin-city-limits-live-at-the-moody-theater-2027-03-26-8-pm/concert/18688793 |

## Events skipped

Skipped rows are only the enrichment-eligible events that were still missing a valid `seatgeek_url` when this run started.

| showId | artist | date | city | reason | best candidate |
| --- | --- | --- | --- | --- | --- |
| tm-julieta-venegas-2027-albuquerque-z7r9jz1aa7so8 | Julieta Venegas | 2027-03-12 | Albuquerque | no_candidates_returned | - |
| tm-julieta-venegas-2027-maricopa-16v0z_fjog7v4jh | Julieta Venegas | 2027-03-13 | Maricopa | no_candidates_returned | - |
| tm-julieta-venegas-2027-mcallen-g5diz_kslbp81 | Julieta Venegas | 2027-03-27 | McAllen | api_call_limit_not_checked | - |

## Accepted venue mismatches

| showId | TTC venue | SeatGeek venue | URL |
| --- | --- | --- | --- |
| tm-julieta-venegas-2027-oklahoma-city-z7r9jz1aa7kfk | Criterion Theater - Oklahoma City | The Criterion - OKC | https://seatgeek.com/julieta-venegas-tickets/oklahoma-city-oklahoma-the-criterion-okc-2027-03-23-8-pm/concert/18688796 |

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

Generated: 2026-11-29T19:02:48.511Z

## Run summary

- Mode: apply-high-confidence
- SeatGeek client ID present: true
- SeatGeek client secret present: true
- API access with client ID only: HTTP 200
- Total events in data: 6265
- Enrichment-eligible events (Ticketmaster-verified, or machine_high_confidence with a Ticketmaster identity): 6263
- Events already carrying a valid SeatGeek URL: 3857
- Enrichment-eligible events already carrying a valid SeatGeek URL: 3857
- Enrichment-eligible events still missing a valid SeatGeek URL before this run: 2406
- Eligible (upcoming, resolvable local date) after pre-API filtering: 10
- Skipped before any API call: 0 (none)
- Events this run can check (window size): 25
- Rotation: window 1 of 1 (key 20786)
- Runs needed to check every eligible event once: 1
- Events selected/logged by this run: 10
- Events checked by this run: 10
- API calls made: 46
- Rate-limit responses: 0
- URLs added: 9
- Events skipped: 1
- no_candidates_returned: 1
- rate_limited_not_checked: 0
- Stopped early: no
- Next resume showId:
- Next recommended resume command:
- Accepted venue mismatches: 0
- Conflicts found: 0

## Skipped reasons

- no_candidates_returned: 1

## Interpretation

- `URLs added: 9` refers only to new links added by this run; it does not mean the data set has no SeatGeek links.
- 3857 event(s) already carried valid SeatGeek URLs before this run, including 3857 enrichment-eligible event(s).
- This run queried only the 2406 enrichment-eligible event(s) that were still missing a valid `seatgeek_url`.
- SeatGeek returned no API candidates for those remaining event/date/city searches, so no additional event-level URLs were safe to apply automatically.

## URLs added

This section lists only URLs newly added by this run. Events that already had valid SeatGeek URLs were retained in event data and were not re-listed here.

| showId | artist | date | city | SeatGeek URL |
| --- | --- | --- | --- | --- |
| tm-yuri-2026-hidalgo-g5diz_23smn63 | Yuri | 2026-11-29 | Hidalgo | https://seatgeek.com/yuri-tickets/hidalgo-texas-payne-arena-2026-11-29-8-pm/concert/18426181 |
| tm-yuri-2027-san-jose-g5vyz_8rmvl2x | Yuri | 2027-04-15 | San Jose | https://seatgeek.com/yuri-tickets/san-jose-california-sap-center-at-san-jose-2027-04-15-8-pm/concert/18507208 |
| tm-yuri-2027-san-diego-vvg1iz_8yfewn5 | Yuri | 2027-04-18 | San Diego | https://seatgeek.com/yuri-tickets/san-diego-california-the-rady-shell-at-jacobs-park-2027-04-18-8-pm/concert/18507877 |
| tm-yuri-2027-ontario-vv170z_8gkdfgunc | Yuri | 2027-04-23 | Ontario | https://seatgeek.com/yuri-tickets/ontario-california-toyota-arena-ontario-2027-04-23-8-pm/concert/18507366 |
| tm-yuri-2027-glendale-1av0z_8gkby51ny | Yuri | 2027-04-24 | Glendale | https://seatgeek.com/yuri-tickets/glendale-arizona-desert-diamond-arena-2027-04-24-8-pm/concert/18507217 |
| tm-yuri-2027-el-paso-vvg1yz_8bft9nm | Yuri | 2027-04-25 | El Paso | https://seatgeek.com/yuri-tickets/el-paso-texas-don-haskins-center-2027-04-25-8-pm/concert/18507236 |
| tm-yuri-2027-rosemont-vv1a7zkfkgkebchia | Yuri | 2027-05-01 | Rosemont | https://seatgeek.com/yuri-tickets/rosemont-illinois-rosemont-theatre-2027-05-01-8-pm/concert/18507454 |
| tm-yuri-2027-fairfax-1avfz_8gksqrgxk | Yuri | 2027-05-08 | Fairfax | https://seatgeek.com/yuri-tickets/fairfax-virginia-eaglebank-arena-2027-05-08-8-pm/concert/18507332 |
| tm-yuri-2027-newark-vv17fz_8gkbyf1ne | Yuri | 2027-05-09 | Newark | https://seatgeek.com/yuri-tickets/newark-new-jersey-prudential-center-2027-05-09-8-pm/concert/18507223 |

## Events skipped

Skipped rows are only the enrichment-eligible events that were still missing a valid `seatgeek_url` when this run started.

| showId | artist | date | city | reason | best candidate |
| --- | --- | --- | --- | --- | --- |
| tm-yuri-2026-ciudad-de-mexico-g5dvz_8uhrj5f | Yuri | 2026-12-01 | Ciudad de México | no_candidates_returned | - |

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
