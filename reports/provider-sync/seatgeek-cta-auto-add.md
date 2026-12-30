# SeatGeek CTA auto-add log

Generated: 2026-12-30T21:51:39.765Z

## Run summary

- Mode: apply-high-confidence
- SeatGeek client ID present: true
- SeatGeek client secret present: true
- API access with client ID only: HTTP 200
- Total events in data: 7230
- Enrichment-eligible events (Ticketmaster-verified, or machine_high_confidence with a Ticketmaster identity): 7219
- Events already carrying a valid SeatGeek URL: 4566
- Enrichment-eligible events already carrying a valid SeatGeek URL: 4557
- Enrichment-eligible events still missing a valid SeatGeek URL before this run: 2662
- Eligible (upcoming, resolvable local date) after pre-API filtering: 27
- Skipped before any API call: 0 (none)
- Events this run can check (window size): 25
- Rotation: window 2 of 2 (key 20817)
- Runs needed to check every eligible event once: 2
- Events selected/logged by this run: 2
- Events checked by this run: 2
- API calls made: 10
- Rate-limit responses: 0
- URLs added: 2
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

- `URLs added: 2` refers only to new links added by this run; it does not mean the data set has no SeatGeek links.
- 4566 event(s) already carried valid SeatGeek URLs before this run, including 4557 enrichment-eligible event(s).
- This run queried only the 2662 enrichment-eligible event(s) that were still missing a valid `seatgeek_url`.
- SeatGeek returned no API candidates for those remaining event/date/city searches, so no additional event-level URLs were safe to apply automatically.

## URLs added

This section lists only URLs newly added by this run. Events that already had valid SeatGeek URLs were retained in event data and were not re-listed here.

| showId | artist | date | city | SeatGeek URL |
| --- | --- | --- | --- | --- |
| tm-for-king-country-2027-estero-vvg1vz_9e4qinj | For King & Country | 2027-05-22 | Estero | https://seatgeek.com/for-king-country-tickets/estero-florida-hertz-arena-2027-05-22-7-pm/concert/19052212 |
| tm-for-king-country-2027-west-palm-beach-vvg1vz_bccshqv | For King & Country | 2027-05-23 | West Palm Beach | https://seatgeek.com/for-king-country-tickets/west-palm-beach-florida-ithink-financial-amphitheatre-2027-05-23-7-pm/concert/19054440 |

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

Generated: 2026-12-30T21:49:51.714Z

## Run summary

- Mode: apply-high-confidence
- SeatGeek client ID present: true
- SeatGeek client secret present: true
- API access with client ID only: HTTP 200
- Total events in data: 7183
- Enrichment-eligible events (Ticketmaster-verified, or machine_high_confidence with a Ticketmaster identity): 7172
- Events already carrying a valid SeatGeek URL: 4536
- Enrichment-eligible events already carrying a valid SeatGeek URL: 4527
- Enrichment-eligible events still missing a valid SeatGeek URL before this run: 2645
- Eligible (upcoming, resolvable local date) after pre-API filtering: 20
- Skipped before any API call: 0 (none)
- Events this run can check (window size): 25
- Rotation: window 1 of 1 (key 20817)
- Runs needed to check every eligible event once: 1
- Events selected/logged by this run: 11
- Events checked by this run: 10
- API calls made: 50
- Rate-limit responses: 0
- URLs added: 10
- Events skipped: 1
- no_candidates_returned: 0
- rate_limited_not_checked: 0
- Stopped early: api_call_limit_reached
- Next resume showId: tm-judas-priest-2027-pikeville-1avbz_bgklnsdzv
- Next recommended resume command: node scripts/enrich-seatgeek-events.mjs --apply-high-confidence --artist 'judas-priest' --max-api-calls 50 --resume-from 'tm-judas-priest-2027-pikeville-1avbz_bgklnsdzv'
- Accepted venue mismatches: 0
- Conflicts found: 0

## Skipped reasons

- api_call_limit_not_checked: 1

## Interpretation

- `URLs added: 10` refers only to new links added by this run; it does not mean the data set has no SeatGeek links.
- 4536 event(s) already carried valid SeatGeek URLs before this run, including 4527 enrichment-eligible event(s).
- This run queried only the 2645 enrichment-eligible event(s) that were still missing a valid `seatgeek_url`.
- SeatGeek returned no API candidates for those remaining event/date/city searches, so no additional event-level URLs were safe to apply automatically.

## URLs added

This section lists only URLs newly added by this run. Events that already had valid SeatGeek URLs were retained in event data and were not re-listed here.

| showId | artist | date | city | SeatGeek URL |
| --- | --- | --- | --- | --- |
| tm-judas-priest-2027-boston-vv1avzkp7gkdnlvae | Judas Priest | 2027-04-29 | Boston | https://seatgeek.com/judas-priest-tickets/boston-massachusetts-mgm-music-hall-at-fenway-2027-04-29-7-30-pm/concert/19083242 |
| tm-judas-priest-2027-atlantic-city-vv17fz_bgkneffti | Judas Priest | 2027-04-30 | Atlantic City | https://seatgeek.com/judas-priest-tickets/atlantic-city-new-jersey-ovation-hall-at-ocean-resort-casino-2027-04-30-9-pm/concert/19083243 |
| tm-judas-priest-2027-uncasville-g5vvz_bnwbp4j | Judas Priest | 2027-05-02 | Uncasville | https://seatgeek.com/judas-priest-tickets/uncasville-connecticut-mohegan-sun-arena-2027-05-02-7-30-pm/concert/19083241 |
| tm-judas-priest-2027-youngstown-vv1aazkpfgkd_mqi6 | Judas Priest | 2027-05-04 | Youngstown | https://seatgeek.com/judas-priest-tickets/youngstown-ohio-covelli-centre-2027-05-04-7-30-pm/concert/19083244 |
| tm-judas-priest-2027-johnstown-1avbz_bgklqx3vf | Judas Priest | 2027-05-05 | Johnstown | https://seatgeek.com/judas-priest-tickets/johnstown-pennsylvania-1st-summit-arena-at-cambria-county-war-memorial-2027-05-05-7-30-pm/concert/19083245 |
| tm-judas-priest-2027-cherokee-g5evz_bemziok | Judas Priest | 2027-05-08 | Cherokee | https://seatgeek.com/judas-priest-tickets/cherokee-north-carolina-harrah-s-cherokee-resort-event-center-2027-05-08-7-30-pm/concert/19083249 |
| tm-judas-priest-2027-maryland-heights-vv17bz_bgkmn6rif | Judas Priest | 2027-05-10 | Maryland Heights | https://seatgeek.com/judas-priest-tickets/maryland-heights-missouri-saint-louis-music-park-2027-05-10-7-30-pm/concert/19083254 |
| tm-judas-priest-2027-cincinnati-1apzkpagkdagxgc | Judas Priest | 2027-05-11 | Cincinnati | https://seatgeek.com/judas-priest-tickets/cincinnati-ohio-pnc-pavilion-2027-05-11-7-30-pm/concert/19083255 |
| tm-judas-priest-2027-indianapolis-vv1kfz_bxbg7wvj9 | Judas Priest | 2027-05-13 | Indianapolis | https://seatgeek.com/judas-priest-tickets/indianapolis-indiana-everwise-amphitheater-at-white-river-state-park-2027-05-13-7-30-pm/concert/19083258 |
| tm-judas-priest-2027-charlotte-g5evz_b8twht- | Judas Priest | 2027-05-15 | Charlotte | https://seatgeek.com/judas-priest-tickets/charlotte-north-carolina-truliant-amphitheater-2027-05-15-6-45-pm/concert/19083260 |

## Events skipped

Skipped rows are only the enrichment-eligible events that were still missing a valid `seatgeek_url` when this run started.

| showId | artist | date | city | reason | best candidate |
| --- | --- | --- | --- | --- | --- |
| tm-judas-priest-2027-pikeville-1avbz_bgklnsdzv | Judas Priest | 2027-05-18 | Pikeville | api_call_limit_not_checked | - |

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

Generated: 2026-12-30T21:48:38.467Z

## Run summary

- Mode: apply-high-confidence
- SeatGeek client ID present: true
- SeatGeek client secret present: true
- API access with client ID only: HTTP 200
- Total events in data: 7163
- Enrichment-eligible events (Ticketmaster-verified, or machine_high_confidence with a Ticketmaster identity): 7152
- Events already carrying a valid SeatGeek URL: 4519
- Enrichment-eligible events already carrying a valid SeatGeek URL: 4510
- Enrichment-eligible events still missing a valid SeatGeek URL before this run: 2642
- Eligible (upcoming, resolvable local date) after pre-API filtering: 17
- Skipped before any API call: 0 (none)
- Events this run can check (window size): 25
- Rotation: window 1 of 1 (key 20817)
- Runs needed to check every eligible event once: 1
- Events selected/logged by this run: 11
- Events checked by this run: 10
- API calls made: 50
- Rate-limit responses: 0
- URLs added: 10
- Events skipped: 1
- no_candidates_returned: 0
- rate_limited_not_checked: 0
- Stopped early: api_call_limit_reached
- Next resume showId: tm-ricardo-arjona-2027-rosemont-vv1a7zk4ygkdakusx
- Next recommended resume command: node scripts/enrich-seatgeek-events.mjs --apply-high-confidence --artist 'ricardo-arjona' --max-api-calls 50 --resume-from 'tm-ricardo-arjona-2027-rosemont-vv1a7zk4ygkdakusx'
- Accepted venue mismatches: 0
- Conflicts found: 0

## Skipped reasons

- api_call_limit_not_checked: 1

## Interpretation

- `URLs added: 10` refers only to new links added by this run; it does not mean the data set has no SeatGeek links.
- 4519 event(s) already carried valid SeatGeek URLs before this run, including 4510 enrichment-eligible event(s).
- This run queried only the 2642 enrichment-eligible event(s) that were still missing a valid `seatgeek_url`.
- SeatGeek returned no API candidates for those remaining event/date/city searches, so no additional event-level URLs were safe to apply automatically.

## URLs added

This section lists only URLs newly added by this run. Events that already had valid SeatGeek URLs were retained in event data and were not re-listed here.

| showId | artist | date | city | SeatGeek URL |
| --- | --- | --- | --- | --- |
| tm-ricardo-arjona-2027-ontario-vv170z_9gkbvfjdw | Ricardo Arjona | 2027-02-25 | Ontario | https://seatgeek.com/ricardo-arjona-tickets/ontario-california-toyota-arena-ontario-2027-02-25-8-pm/concert/19000185 |
| tm-ricardo-arjona-2027-inglewood-vv1k0z_90kg7ywkl | Ricardo Arjona | 2027-02-26 | Inglewood | https://seatgeek.com/ricardo-arjona-tickets/inglewood-california-kia-forum-2027-02-26-8-pm/concert/18999550 |
| tm-ricardo-arjona-2027-san-jose-g5vyz_9n-d8bc | Ricardo Arjona | 2027-03-04 | San Jose | https://seatgeek.com/ricardo-arjona-tickets/san-jose-california-sap-center-at-san-jose-2027-03-04-8-pm/concert/18999494 |
| tm-ricardo-arjona-2027-las-vegas-z7r9jz1aaaipv | Ricardo Arjona | 2027-03-06 | Las Vegas | https://seatgeek.com/ricardo-arjona-tickets/las-vegas-nevada-michelob-ultra-arena-at-mandalay-bay-resort-casino-2027-03-06-8-pm/concert/19008690 |
| tm-ricardo-arjona-2027-west-valley-city-g5vzz_9nj1pxn | Ricardo Arjona | 2027-03-07 | West Valley City | https://seatgeek.com/ricardo-arjona-tickets/west-valley-city-utah-maverik-center-2027-03-07-8-pm/concert/18999528 |
| tm-ricardo-arjona-2027-tucson-1a_zk4ygkd17vwo | Ricardo Arjona | 2027-03-09 | Tucson | https://seatgeek.com/ricardo-arjona-tickets/tucson-arizona-tucson-arena-2027-03-09-8-pm/concert/18999489 |
| tm-ricardo-arjona-2027-fort-worth-vvg1yz_9l24pio | Ricardo Arjona | 2027-03-12 | Fort Worth | https://seatgeek.com/ricardo-arjona-tickets/fort-worth-texas-ariat-arena-2027-03-12-8-pm/concert/19005398 |
| tm-ricardo-arjona-2027-austin-g5diz_9e20qet | Ricardo Arjona | 2027-03-13 | Austin | https://seatgeek.com/ricardo-arjona-tickets/austin-texas-moody-center-atx-2027-03-13-8-pm/concert/19005910 |
| tm-ricardo-arjona-2027-miami-vvg1vz_pr4ppr- | Ricardo Arjona | 2027-03-20 | Miami | https://seatgeek.com/ricardo-arjona-tickets/miami-florida-miami-freedom-park-2027-03-20-8-pm/concert/18786248 |
| tm-ricardo-arjona-2027-newark-vv1aezk4zgkdgr_fo | Ricardo Arjona | 2027-03-25 | Newark | https://seatgeek.com/ricardo-arjona-tickets/newark-new-jersey-prudential-center-2027-03-25-8-pm/concert/18999530 |

## Events skipped

Skipped rows are only the enrichment-eligible events that were still missing a valid `seatgeek_url` when this run started.

| showId | artist | date | city | reason | best candidate |
| --- | --- | --- | --- | --- | --- |
| tm-ricardo-arjona-2027-rosemont-vv1a7zk4ygkdakusx | Ricardo Arjona | 2027-04-02 | Rosemont | api_call_limit_not_checked | - |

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

Generated: 2026-12-30T21:51:10.168Z

## Run summary

- Mode: apply-high-confidence
- SeatGeek client ID present: true
- SeatGeek client secret present: true
- API access with client ID only: HTTP 200
- Total events in data: 7203
- Enrichment-eligible events (Ticketmaster-verified, or machine_high_confidence with a Ticketmaster identity): 7192
- Events already carrying a valid SeatGeek URL: 4554
- Enrichment-eligible events already carrying a valid SeatGeek URL: 4545
- Enrichment-eligible events still missing a valid SeatGeek URL before this run: 2647
- Eligible (upcoming, resolvable local date) after pre-API filtering: 20
- Skipped before any API call: 0 (none)
- Events this run can check (window size): 25
- Rotation: window 1 of 1 (key 20817)
- Runs needed to check every eligible event once: 1
- Events selected/logged by this run: 11
- Events checked by this run: 10
- API calls made: 50
- Rate-limit responses: 0
- URLs added: 10
- Events skipped: 1
- no_candidates_returned: 0
- rate_limited_not_checked: 0
- Stopped early: api_call_limit_reached
- Next resume showId: tm-third-day-2027-springfield-z7r9jz1aaa8-s
- Next recommended resume command: node scripts/enrich-seatgeek-events.mjs --apply-high-confidence --artist 'third-day' --max-api-calls 50 --resume-from 'tm-third-day-2027-springfield-z7r9jz1aaa8-s'
- Accepted venue mismatches: 0
- Conflicts found: 0

## Skipped reasons

- api_call_limit_not_checked: 1

## Interpretation

- `URLs added: 10` refers only to new links added by this run; it does not mean the data set has no SeatGeek links.
- 4554 event(s) already carried valid SeatGeek URLs before this run, including 4545 enrichment-eligible event(s).
- This run queried only the 2647 enrichment-eligible event(s) that were still missing a valid `seatgeek_url`.
- SeatGeek returned no API candidates for those remaining event/date/city searches, so no additional event-level URLs were safe to apply automatically.

## URLs added

This section lists only URLs newly added by this run. Events that already had valid SeatGeek URLs were retained in event data and were not re-listed here.

| showId | artist | date | city | SeatGeek URL |
| --- | --- | --- | --- | --- |
| tm-third-day-2027-clarksville-g5viz_2bd5arp | Third Day | 2027-04-01 | Clarksville | https://seatgeek.com/third-day-tickets/clarksville-tennessee-f-m-bank-arena-2027-04-01-7-pm/concert/18416398 |
| tm-third-day-2027-corbin-17aov0g62ml0r5p | Third Day | 2027-04-02 | Corbin | https://seatgeek.com/third-day-tickets/corbin-kentucky-the-corbin-arena-2027-04-02-7-pm/concert/18415928 |
| tm-third-day-2027-fort-wayne-vvg1fz_2ustibp | Third Day | 2027-04-03 | Fort Wayne | https://seatgeek.com/third-day-tickets/fort-wayne-indiana-allen-county-war-memorial-coliseum-2027-04-03-7-pm/concert/18415880 |
| tm-third-day-2027-saginaw-vvg1oz_2gzyk1u | Third Day | 2027-04-04 | Saginaw | https://seatgeek.com/third-day-tickets/saginaw-michigan-the-dow-event-center-2027-04-04-7-pm/concert/18415879 |
| tm-third-day-2027-port-wentworth-vvg1zz_2duajww | Third Day | 2027-04-08 | Port Wentworth | https://seatgeek.com/third-day-tickets/port-wentworth-georgia-port-wentworth-amphitheater-2027-04-08-7-pm/concert/18416529 |
| tm-third-day-2027-tampa-vvg1vz_2bgzkqg | Third Day | 2027-04-09 | Tampa | https://seatgeek.com/third-day-tickets/tampa-florida-benchmark-international-arena-2027-04-09-7-pm/concert/18415853 |
| tm-third-day-2027-west-palm-beach-vvg1vz_2dk8iuu | Third Day | 2027-04-10 | West Palm Beach | https://seatgeek.com/third-day-tickets/west-palm-beach-florida-ithink-financial-amphitheatre-2027-04-10-7-pm/concert/18416005 |
| tm-third-day-2027-tallahassee-17fov0g62uqyw_5 | Third Day | 2027-04-11 | Tallahassee | https://seatgeek.com/third-day-tickets/tallahassee-florida-donald-l-tucker-civic-center-2027-04-11-7-pm/concert/18415901 |
| tm-third-day-2027-charleston-17aov0g62mcxgg_ | Third Day | 2027-04-15 | Charleston | https://seatgeek.com/third-day-tickets/charleston-west-virginia-charleston-coliseum-convention-center-2027-04-15-7-pm/concert/18415913 |
| tm-third-day-2027-pittsburgh-17aov0g62duuwtv | Third Day | 2027-04-16 | Pittsburgh | https://seatgeek.com/third-day-tickets/pittsburgh-pennsylvania-petersen-events-center-2027-04-16-7-pm/concert/18415925 |

## Events skipped

Skipped rows are only the enrichment-eligible events that were still missing a valid `seatgeek_url` when this run started.

| showId | artist | date | city | reason | best candidate |
| --- | --- | --- | --- | --- | --- |
| tm-third-day-2027-springfield-z7r9jz1aaa8-s | Third Day | 2027-04-17 | Springfield | api_call_limit_not_checked | - |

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
