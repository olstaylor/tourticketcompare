# SeatGeek CTA auto-add log

Generated: 2026-12-25T17:31:56.325Z

## Run summary

- Mode: apply-high-confidence
- SeatGeek client ID present: true
- SeatGeek client secret present: true
- API access with client ID only: HTTP 200
- Total events in data: 6737
- Enrichment-eligible events (Ticketmaster-verified, or machine_high_confidence with a Ticketmaster identity): 6735
- Events already carrying a valid SeatGeek URL: 4138
- Enrichment-eligible events already carrying a valid SeatGeek URL: 4138
- Enrichment-eligible events still missing a valid SeatGeek URL before this run: 2597
- Eligible (upcoming, resolvable local date) after pre-API filtering: 32
- Skipped before any API call: 0 (none)
- Events this run can check (window size): 25
- Rotation: window 1 of 2 (key 20812)
- Runs needed to check every eligible event once: 2
- Events selected/logged by this run: 11
- Events checked by this run: 10
- API calls made: 50
- Rate-limit responses: 0
- URLs added: 9
- Events skipped: 2
- no_candidates_returned: 0
- rate_limited_not_checked: 0
- Stopped early: api_call_limit_reached
- Next resume showId: tm-forrest-frank-2027-atlanta-vvg1zz_b3n3i8y
- Next recommended resume command: node scripts/enrich-seatgeek-events.mjs --apply-high-confidence --artist 'forrest-frank' --max-api-calls 50 --resume-from 'tm-forrest-frank-2027-atlanta-vvg1zz_b3n3i8y'
- Accepted venue mismatches: 0
- Conflicts found: 1

## Skipped reasons

- conflicting_same_date_city_candidates: 1
- api_call_limit_not_checked: 1

## Interpretation

- `URLs added: 9` refers only to new links added by this run; it does not mean the data set has no SeatGeek links.
- 4138 event(s) already carried valid SeatGeek URLs before this run, including 4138 enrichment-eligible event(s).
- This run queried only the 2597 enrichment-eligible event(s) that were still missing a valid `seatgeek_url`.
- SeatGeek returned no API candidates for those remaining event/date/city searches, so no additional event-level URLs were safe to apply automatically.

## URLs added

This section lists only URLs newly added by this run. Events that already had valid SeatGeek URLs were retained in event data and were not re-listed here.

| showId | artist | date | city | SeatGeek URL |
| --- | --- | --- | --- | --- |
| tm-forrest-frank-2027-raleigh-z7r9jz1aaazjf | Forrest Frank | 2027-06-09 | Raleigh | https://seatgeek.com/forrest-frank-tickets/raleigh-north-carolina-carter-finley-stadium-2027-06-09-7-pm/concert/19022706 |
| tm-forrest-frank-2027-philadelphia-vv1aezkpkgkdap_ax | Forrest Frank | 2027-06-11 | Philadelphia | https://seatgeek.com/forrest-frank-tickets/philadelphia-pennsylvania-citizens-bank-park-2027-06-11-7-pm/concert/19022707 |
| tm-forrest-frank-2027-pittsburgh-1kaovpxagag9ube | Forrest Frank | 2027-06-15 | Pittsburgh | https://seatgeek.com/forrest-frank-tickets/pittsburgh-pennsylvania-pnc-park-2027-06-15-7-pm/concert/19022703 |
| tm-forrest-frank-2027-washington-z7r9jz1aaavqi | Forrest Frank | 2027-06-18 | Washington | https://seatgeek.com/forrest-frank-tickets/washington-district-of-columbia-nationals-park-2027-06-18-7-pm/concert/19022700 |
| tm-forrest-frank-2027-louisville-1apzkp7gkdcl3nn | Forrest Frank | 2027-06-21 | Louisville | https://seatgeek.com/forrest-frank-tickets/louisville-kentucky-l-n-federal-credit-union-stadium-2027-06-21-7-pm/concert/19022702 |
| tm-forrest-frank-2027-detroit-vv1afzkpdgkd0kz_2 | Forrest Frank | 2027-06-23 | Detroit | https://seatgeek.com/forrest-frank-tickets/detroit-michigan-comerica-park-2027-06-23-7-pm/concert/19022701 |
| tm-forrest-frank-2027-birmingham-1aozkpdgkdmppoj | Forrest Frank | 2027-07-07 | Birmingham | https://seatgeek.com/forrest-frank-tickets/birmingham-alabama-protective-stadium-2027-07-07-7-pm/concert/19022709 |
| tm-forrest-frank-2027-tampa-vvg1vz_9dxoway | Forrest Frank | 2027-07-09 | Tampa | https://seatgeek.com/forrest-frank-tickets/tampa-florida-raymond-james-stadium-2027-07-09-7-pm/concert/19022708 |
| tm-forrest-frank-2027-miami-vvg1vz_bgl7bw- | Forrest Frank | 2027-07-11 | Miami | https://seatgeek.com/forrest-frank-tickets/miami-florida-loandepot-park-2027-07-11-7-pm/concert/19022710 |

## Events skipped

Skipped rows are only the enrichment-eligible events that were still missing a valid `seatgeek_url` when this run started.

| showId | artist | date | city | reason | best candidate |
| --- | --- | --- | --- | --- | --- |
| tm-forrest-frank-2027-nashville-z7r9jz1aaavqt | Forrest Frank | 2027-06-26 | Nashville | conflicting_same_date_city_candidates | https://seatgeek.com/forrest-frank-tickets/nashville-tennessee-nissan-stadium-2027-06-26-7-pm/concert/18998337 |
| tm-forrest-frank-2027-atlanta-vvg1zz_b3n3i8y | Forrest Frank | 2027-07-14 | Atlanta | api_call_limit_not_checked | - |

## Accepted venue mismatches

- None

## Conflicts found

- tm-forrest-frank-2027-nashville-z7r9jz1aaavqt (Forrest Frank, 2027-06-26, Nashville)
  - 100: https://seatgeek.com/forrest-frank-tickets/nashville-tennessee-nissan-stadium-1-titans-way-2027-06-26-7-pm/concert/18998888

## Rate-limited / not checked

- None

## API/environment failures

- None

## Skipped before any API call

Enrichment-eligible events missing a SeatGeek URL that this run deliberately did not query. Past events can never gain a useful CTA; an unresolvable venue-local date would make the SeatGeek date filter search the wrong night, so it is never guessed.

- None
