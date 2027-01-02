# SeatGeek CTA auto-add log

Generated: 2027-01-02T17:48:11.391Z

## Run summary

- Mode: apply-high-confidence
- SeatGeek client ID present: true
- SeatGeek client secret present: true
- API access with client ID only: HTTP 200
- Total events in data: 7252
- Enrichment-eligible events (Ticketmaster-verified, or machine_high_confidence with a Ticketmaster identity): 7241
- Events already carrying a valid SeatGeek URL: 4619
- Enrichment-eligible events already carrying a valid SeatGeek URL: 4610
- Enrichment-eligible events still missing a valid SeatGeek URL before this run: 2631
- Eligible (upcoming, resolvable local date) after pre-API filtering: 13
- Skipped before any API call: 0 (none)
- Events this run can check (window size): 25
- Rotation: window 1 of 1 (key 20820)
- Runs needed to check every eligible event once: 1
- Events selected/logged by this run: 13
- Events checked by this run: 13
- API calls made: 49
- Rate-limit responses: 0
- URLs added: 9
- Events skipped: 4
- no_candidates_returned: 4
- rate_limited_not_checked: 0
- Stopped early: no
- Next resume showId:
- Next recommended resume command:
- Accepted venue mismatches: 0
- Conflicts found: 0

## Skipped reasons

- no_candidates_returned: 4

## Interpretation

- `URLs added: 9` refers only to new links added by this run; it does not mean the data set has no SeatGeek links.
- 4619 event(s) already carried valid SeatGeek URLs before this run, including 4610 enrichment-eligible event(s).
- This run queried only the 2631 enrichment-eligible event(s) that were still missing a valid `seatgeek_url`.
- SeatGeek returned no API candidates for those remaining event/date/city searches, so no additional event-level URLs were safe to apply automatically.

## URLs added

This section lists only URLs newly added by this run. Events that already had valid SeatGeek URLs were retained in event data and were not re-listed here.

| showId | artist | date | city | SeatGeek URL |
| --- | --- | --- | --- | --- |
| tm-conjunto-primavera-2027-arlington-z7r9jz1aak4ao | Conjunto Primavera | 2027-01-17 | Arlington | https://seatgeek.com/conjunto-primavera-tickets/arlington-texas-rio-bravo-arlington-2027-01-17-10-pm/concert/18857801 |
| tm-conjunto-primavera-2027-ontario-vv1aazkfugkdnkx7x | Conjunto Primavera | 2027-02-05 | Ontario | https://seatgeek.com/conjunto-primavera-tickets/ontario-california-toyota-arena-ontario-2027-02-05-7-pm/concert/18617586 |
| tm-conjunto-primavera-2027-glendale-1av0z_3gkrqrnna | Conjunto Primavera | 2027-02-06 | Glendale | https://seatgeek.com/conjunto-primavera-tickets/glendale-arizona-desert-diamond-arena-2027-02-06-7-pm/concert/18590098 |
| tm-conjunto-primavera-2027-el-paso-vvg1yz_91lyujg | Conjunto Primavera | 2027-02-07 | El Paso | https://seatgeek.com/conjunto-primavera-tickets/el-paso-texas-abraham-chavez-theatre-2027-02-07-7-pm/concert/18793057 |
| tm-conjunto-primavera-2027-reno-1a9zk4zgkdd4mg2 | Conjunto Primavera | 2027-02-12 | Reno | https://seatgeek.com/conjunto-primavera-tickets/reno-nevada-reno-events-center-2027-02-12-7-pm/concert/18995957 |
| tm-conjunto-primavera-2027-inglewood-vvg1iz_4vcegci | Conjunto Primavera | 2027-02-19 | Inglewood | https://seatgeek.com/conjunto-primavera-tickets/inglewood-california-youtube-theater-2027-02-19-8-pm/concert/18739190 |
| tm-conjunto-primavera-2027-stockton-g5vyz_96q161x | Conjunto Primavera | 2027-02-21 | Stockton | https://seatgeek.com/conjunto-primavera-tickets/stockton-california-bob-hope-theatre-2027-02-21-8-pm/concert/18803363 |
| tm-conjunto-primavera-2027-laredo-g5diz_8cihfwu | Conjunto Primavera | 2027-06-19 | Laredo | https://seatgeek.com/conjunto-primavera-tickets/laredo-texas-sames-auto-arena-2027-06-19-8-pm/concert/18423929 |
| tm-conjunto-primavera-2027-rosemont-vv1a7zkpkgke02dk_ | Conjunto Primavera | 2027-09-11 | Rosemont | https://seatgeek.com/conjunto-primavera-tickets/rosemont-illinois-rosemont-theatre-2027-09-11-8-pm/concert/19038834 |

## Events skipped

Skipped rows are only the enrichment-eligible events that were still missing a valid `seatgeek_url` when this run started.

| showId | artist | date | city | reason | best candidate |
| --- | --- | --- | --- | --- | --- |
| tm-conjunto-primavera-2027-pasco-z7r9jz1aak4g9 | Conjunto Primavera | 2027-02-13 | Pasco | no_candidates_returned | - |
| tm-conjunto-primavera-2027-bellevue-z7r9jz1aak4a9 | Conjunto Primavera | 2027-02-14 | Bellevue | no_candidates_returned | - |
| tm-conjunto-primavera-2027-salt-lake-city-z7r9jz1aak4_y | Conjunto Primavera | 2027-02-20 | Salt Lake City | no_candidates_returned | - |
| tm-conjunto-primavera-2027-carpentersville-z7r9jz1aakbam | Conjunto Primavera | 2027-05-08 | Carpentersville | no_candidates_returned | - |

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
