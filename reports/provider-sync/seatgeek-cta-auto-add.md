# SeatGeek CTA auto-add log

Generated: 2027-01-01T18:45:46.957Z

## Run summary

- Mode: apply-high-confidence
- SeatGeek client ID present: true
- SeatGeek client secret present: true
- API access with client ID only: HTTP 200
- Total events in data: 7239
- Enrichment-eligible events (Ticketmaster-verified, or machine_high_confidence with a Ticketmaster identity): 7228
- Events already carrying a valid SeatGeek URL: 4607
- Enrichment-eligible events already carrying a valid SeatGeek URL: 4598
- Enrichment-eligible events still missing a valid SeatGeek URL before this run: 2630
- Eligible (upcoming, resolvable local date) after pre-API filtering: 8
- Skipped before any API call: 0 (none)
- Events this run can check (window size): 25
- Rotation: window 1 of 1 (key 20819)
- Runs needed to check every eligible event once: 1
- Events selected/logged by this run: 8
- Events checked by this run: 8
- API calls made: 40
- Rate-limit responses: 0
- URLs added: 8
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

- `URLs added: 8` refers only to new links added by this run; it does not mean the data set has no SeatGeek links.
- 4607 event(s) already carried valid SeatGeek URLs before this run, including 4598 enrichment-eligible event(s).
- This run queried only the 2630 enrichment-eligible event(s) that were still missing a valid `seatgeek_url`.
- SeatGeek returned no API candidates for those remaining event/date/city searches, so no additional event-level URLs were safe to apply automatically.

## URLs added

This section lists only URLs newly added by this run. Events that already had valid SeatGeek URLs were retained in event data and were not re-listed here.

| showId | artist | date | city | SeatGeek URL |
| --- | --- | --- | --- | --- |
| tm-pablo-alboran-2027-miami-vvg1vz_8voxwm3 | Pablo Alboran | 2027-02-06 | Miami | https://seatgeek.com/pablo-alboran-tickets/miami-florida-kaseya-center-2027-02-06-8-pm/concert/18528091 |
| tm-pablo-alboran-2027-orlando-16efz_o19g7c-tb | Pablo Alboran | 2027-02-07 | Orlando | https://seatgeek.com/pablo-alboran-tickets/orlando-florida-kia-center-2027-02-07-7-pm/concert/18528090 |
| tm-pablo-alboran-2027-atlanta-vvg1zz_o9dnpzh | Pablo Alboran | 2027-02-09 | Atlanta | https://seatgeek.com/pablo-alboran-tickets/atlanta-georgia-coca-cola-roxy-theatre-2027-02-09-8-pm/concert/18528089 |
| tm-pablo-alboran-2027-new-york-g5dyz_8mcawto | Pablo Alboran | 2027-02-11 | New York | https://seatgeek.com/pablo-alboran-tickets/new-york-new-york-radio-city-music-hall-2027-02-11-8-pm/concert/18528092 |
| tm-pablo-alboran-2027-washington-1avfz_8gkdey1kj | Pablo Alboran | 2027-02-14 | Washington | https://seatgeek.com/pablo-alboran-tickets/washington-district-of-columbia-dar-constitution-hall-2027-02-14-8-pm/concert/18528088 |
| tm-pablo-alboran-2027-inglewood-vvg1iz_gldncuz | Pablo Alboran | 2027-02-18 | Inglewood | https://seatgeek.com/pablo-alboran-tickets/inglewood-california-youtube-theater-2027-02-18-8-pm/concert/18528087 |
| tm-pablo-alboran-2027-houston-g5diz_82l5mfb | Pablo Alboran | 2027-02-20 | Houston | https://seatgeek.com/pablo-alboran-tickets/houston-texas-713-music-hall-2027-02-20-8-pm/concert/18528099 |
| tm-pablo-alboran-2027-grand-prairie-z7r9jz1aav4fj | Pablo Alboran | 2027-02-21 | Grand Prairie | https://seatgeek.com/pablo-alboran-tickets/grand-prairie-texas-texas-trust-cu-theatre-2027-02-21-7-pm/concert/18528100 |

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
