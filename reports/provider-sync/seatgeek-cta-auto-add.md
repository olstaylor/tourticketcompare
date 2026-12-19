# SeatGeek CTA auto-add log

Generated: 2026-12-19T15:44:34.675Z

## Run summary

- Mode: apply-high-confidence
- SeatGeek client ID present: true
- SeatGeek client secret present: true
- API access with client ID only: HTTP 200
- Total events in data: 6695
- Enrichment-eligible events (Ticketmaster-verified, or machine_high_confidence with a Ticketmaster identity): 6693
- Events already carrying a valid SeatGeek URL: 4114
- Enrichment-eligible events already carrying a valid SeatGeek URL: 4114
- Enrichment-eligible events still missing a valid SeatGeek URL before this run: 2579
- Eligible (upcoming, resolvable local date) after pre-API filtering: 16
- Skipped before any API call: 0 (none)
- Events this run can check (window size): 25
- Rotation: window 1 of 1 (key 20806)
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
- Next resume showId: tm-gilberto-santa-rosa-2027-boston-vv177z_bgkrln54j
- Next recommended resume command: node scripts/enrich-seatgeek-events.mjs --apply-high-confidence --artist 'gilberto-santa-rosa' --max-api-calls 50 --resume-from 'tm-gilberto-santa-rosa-2027-boston-vv177z_bgkrln54j'
- Accepted venue mismatches: 0
- Conflicts found: 0

## Skipped reasons

- api_call_limit_not_checked: 1

## Interpretation

- `URLs added: 10` refers only to new links added by this run; it does not mean the data set has no SeatGeek links.
- 4114 event(s) already carried valid SeatGeek URLs before this run, including 4114 enrichment-eligible event(s).
- This run queried only the 2579 enrichment-eligible event(s) that were still missing a valid `seatgeek_url`.
- SeatGeek returned no API candidates for those remaining event/date/city searches, so no additional event-level URLs were safe to apply automatically.

## URLs added

This section lists only URLs newly added by this run. Events that already had valid SeatGeek URLs were retained in event data and were not re-listed here.

| showId | artist | date | city | SeatGeek URL |
| --- | --- | --- | --- | --- |
| tm-gilberto-santa-rosa-2027-atlanta-vvg1zz_blpzmzx | Gilberto Santa Rosa | 2027-10-28 | Atlanta | https://seatgeek.com/gilberto-santa-rosa-tickets/atlanta-georgia-cobb-energy-performing-arts-centre-2027-10-28-8-pm/concert/19080666 |
| tm-gilberto-santa-rosa-2027-rosemont-vv1kvzvpxbga1gwmt | Gilberto Santa Rosa | 2027-10-29 | Rosemont | https://seatgeek.com/gilberto-santa-rosa-tickets/rosemont-illinois-rosemont-theatre-2027-10-29-8-pm/concert/19081009 |
| tm-gilberto-santa-rosa-2027-charlotte-g5evz_bjhxba7 | Gilberto Santa Rosa | 2027-10-31 | Charlotte | https://seatgeek.com/gilberto-santa-rosa-tickets/charlotte-north-carolina-ovens-auditorium-2027-10-31-7-pm/concert/19081075 |
| tm-gilberto-santa-rosa-2027-hollywood-vv1aazkpagkd_4vaf | Gilberto Santa Rosa | 2027-11-04 | Hollywood | https://seatgeek.com/gilberto-santa-rosa-tickets/hollywood-california-dolby-theatre-2027-11-04-8-pm/concert/19080811 |
| tm-gilberto-santa-rosa-2027-tucson-1av0z_bgknwx6z8 | Gilberto Santa Rosa | 2027-11-05 | Tucson | https://seatgeek.com/gilberto-santa-rosa-tickets/tucson-arizona-centennial-hall-az-2027-11-05-8-pm/concert/19081157 |
| tm-gilberto-santa-rosa-2027-las-vegas-z7r9jz1aakag7 | Gilberto Santa Rosa | 2027-11-06 | Las Vegas | https://seatgeek.com/gilberto-santa-rosa-tickets/las-vegas-nevada-the-theater-at-virgin-hotels-2027-11-06-8-pm/concert/19084378 |
| tm-gilberto-santa-rosa-2027-san-jose-g5vyz_bcn7szi | Gilberto Santa Rosa | 2027-11-07 | San Jose | https://seatgeek.com/gilberto-santa-rosa-tickets/san-jose-california-san-jose-center-for-the-performing-arts-2027-11-07-7-pm/concert/19080929 |
| tm-gilberto-santa-rosa-2027-grand-prairie-z7r9jz1aakaga | Gilberto Santa Rosa | 2027-11-18 | Grand Prairie | https://seatgeek.com/gilberto-santa-rosa-tickets/grand-prairie-texas-texas-trust-cu-theatre-2027-11-18-8-pm/concert/19084333 |
| tm-gilberto-santa-rosa-2027-sugar-land-z7r9jz1aak7_- | Gilberto Santa Rosa | 2027-11-19 | Sugar Land | https://seatgeek.com/gilberto-santa-rosa-tickets/sugar-land-texas-smart-financial-centre-2027-11-19-8-pm/concert/19081986 |
| tm-gilberto-santa-rosa-2027-salt-lake-city-z7r9jz1aak7fb | Gilberto Santa Rosa | 2027-11-21 | Salt Lake City | https://seatgeek.com/gilberto-santa-rosa-tickets/salt-lake-city-utah-eccles-theater-2027-11-21-7-pm/concert/19081965 |

## Events skipped

Skipped rows are only the enrichment-eligible events that were still missing a valid `seatgeek_url` when this run started.

| showId | artist | date | city | reason | best candidate |
| --- | --- | --- | --- | --- | --- |
| tm-gilberto-santa-rosa-2027-boston-vv177z_bgkrln54j | Gilberto Santa Rosa | 2027-12-10 | Boston | api_call_limit_not_checked | - |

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

Generated: 2026-12-19T15:44:49.011Z

## Run summary

- Mode: apply-high-confidence
- SeatGeek client ID present: true
- SeatGeek client secret present: true
- API access with client ID only: HTTP 200
- Total events in data: 6702
- Enrichment-eligible events (Ticketmaster-verified, or machine_high_confidence with a Ticketmaster identity): 6700
- Events already carrying a valid SeatGeek URL: 4114
- Enrichment-eligible events already carrying a valid SeatGeek URL: 4114
- Enrichment-eligible events still missing a valid SeatGeek URL before this run: 2586
- Eligible (upcoming, resolvable local date) after pre-API filtering: 7
- Skipped before any API call: 0 (none)
- Events this run can check (window size): 25
- Rotation: window 1 of 1 (key 20806)
- Runs needed to check every eligible event once: 1
- Events selected/logged by this run: 7
- Events checked by this run: 7
- API calls made: 7
- Rate-limit responses: 0
- URLs added: 0
- Events skipped: 7
- no_candidates_returned: 7
- rate_limited_not_checked: 0
- Stopped early: no
- Next resume showId:
- Next recommended resume command:
- Accepted venue mismatches: 0
- Conflicts found: 0

## Skipped reasons

- no_candidates_returned: 7

## Interpretation

- `URLs added: 0` refers only to new links added by this run; it does not mean the data set has no SeatGeek links.
- 4114 event(s) already carried valid SeatGeek URLs before this run, including 4114 enrichment-eligible event(s).
- This run queried only the 2586 enrichment-eligible event(s) that were still missing a valid `seatgeek_url`.
- SeatGeek returned no API candidates for those remaining event/date/city searches, so no additional event-level URLs were safe to apply automatically.

## URLs added

This section lists only URLs newly added by this run. Events that already had valid SeatGeek URLs were retained in event data and were not re-listed here.

- None

## Events skipped

Skipped rows are only the enrichment-eligible events that were still missing a valid `seatgeek_url` when this run started.

| showId | artist | date | city | reason | best candidate |
| --- | --- | --- | --- | --- | --- |
| tm-luis-miguel-2027-ciudad-de-mexico-1av8z_bgkxk23xr | Luis Miguel | 2027-06-14 | Ciudad de México | no_candidates_returned | - |
| tm-luis-miguel-2027-ciudad-de-mexico-1afzk4egkehpykn | Luis Miguel | 2027-06-03 | Ciudad de México | no_candidates_returned | - |
| tm-luis-miguel-2027-ciudad-de-mexico-1afzk4egkexlape | Luis Miguel | 2027-06-05 | Ciudad de México | no_candidates_returned | - |
| tm-luis-miguel-2027-ciudad-de-mexico-1afzk4egkexl_pr | Luis Miguel | 2027-06-06 | Ciudad de México | no_candidates_returned | - |
| tm-luis-miguel-2027-ciudad-de-mexico-1afzk4egkexra9u | Luis Miguel | 2027-06-09 | Ciudad de México | no_candidates_returned | - |
| tm-luis-miguel-2027-ciudad-de-mexico-1afzk4egkexrt94 | Luis Miguel | 2027-06-11 | Ciudad de México | no_candidates_returned | - |
| tm-luis-miguel-2027-ciudad-de-mexico-1afzk4egkexya9q | Luis Miguel | 2027-06-12 | Ciudad de México | no_candidates_returned | - |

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
