# SeatGeek CTA auto-add log

Generated: 2026-12-26T16:47:21.669Z

## Run summary

- Mode: apply-high-confidence
- SeatGeek client ID present: true
- SeatGeek client secret present: true
- API access with client ID only: HTTP 200
- Total events in data: 6745
- Enrichment-eligible events (Ticketmaster-verified, or machine_high_confidence with a Ticketmaster identity): 6743
- Events already carrying a valid SeatGeek URL: 4147
- Enrichment-eligible events already carrying a valid SeatGeek URL: 4147
- Enrichment-eligible events still missing a valid SeatGeek URL before this run: 2596
- Eligible (upcoming, resolvable local date) after pre-API filtering: 8
- Skipped before any API call: 0 (none)
- Events this run can check (window size): 25
- Rotation: window 1 of 1 (key 20813)
- Runs needed to check every eligible event once: 1
- Events selected/logged by this run: 8
- Events checked by this run: 8
- API calls made: 40
- Rate-limit responses: 0
- URLs added: 5
- Events skipped: 3
- no_candidates_returned: 0
- rate_limited_not_checked: 0
- Stopped early: no
- Next resume showId:
- Next recommended resume command:
- Accepted venue mismatches: 0
- Conflicts found: 3

## Skipped reasons

- conflicting_same_date_city_candidates: 3

## Interpretation

- `URLs added: 5` refers only to new links added by this run; it does not mean the data set has no SeatGeek links.
- 4147 event(s) already carried valid SeatGeek URLs before this run, including 4147 enrichment-eligible event(s).
- This run queried only the 2596 enrichment-eligible event(s) that were still missing a valid `seatgeek_url`.
- SeatGeek returned no API candidates for those remaining event/date/city searches, so no additional event-level URLs were safe to apply automatically.

## URLs added

This section lists only URLs newly added by this run. Events that already had valid SeatGeek URLs were retained in event data and were not re-listed here.

| showId | artist | date | city | SeatGeek URL |
| --- | --- | --- | --- | --- |
| tm-widespread-panic-2027-charlotte-g5evz_k6hpnaa | Widespread Panic | 2026-12-31 | Charlotte | https://seatgeek.com/widespread-panic-tickets/charlotte-north-carolina-bojangles-coliseum-2026-12-31-8-pm/concert/18609622 |
| tm-widespread-panic-2027-nashville-g5viz_pllexuf | Widespread Panic | 2027-02-12 | Nashville | https://seatgeek.com/widespread-panic-tickets/nashville-tennessee-the-truth-nashville-2027-02-12-8-pm/concert/18754927 |
| tm-widespread-panic-2027-nashville-g5viz_pllixui | Widespread Panic | 2027-02-13 | Nashville | https://seatgeek.com/widespread-panic-tickets/nashville-tennessee-the-truth-nashville-2027-02-13-8-pm/concert/18754929 |
| tm-widespread-panic-2027-saint-augustine-z7r9jz1aaaupj | Widespread Panic | 2027-03-20 | Saint Augustine | https://seatgeek.com/widespread-panic-tickets/saint-augustine-florida-st-augustine-amphitheatre-2027-03-20-7-pm/concert/19031858 |
| tm-widespread-panic-2027-saint-augustine-z7r9jz1aak7ak | Widespread Panic | 2027-03-21 | Saint Augustine | https://seatgeek.com/widespread-panic-tickets/saint-augustine-florida-st-augustine-amphitheatre-2027-03-21-6-30-pm/concert/19031857 |

## Events skipped

Skipped rows are only the enrichment-eligible events that were still missing a valid `seatgeek_url` when this run started.

| showId | artist | date | city | reason | best candidate |
| --- | --- | --- | --- | --- | --- |
| tm-widespread-panic-2026-charlotte-g5evz_k6h0bfs | Widespread Panic | 2026-12-30 | Charlotte | conflicting_same_date_city_candidates | https://seatgeek.com/widespread-panic-tickets/charlotte-north-carolina-bojangles-coliseum-2026-12-30-3-30-am/concert/18609624 |
| tm-widespread-panic-2027-nashville-g5viz_plljegq | Widespread Panic | 2027-02-11 | Nashville | conflicting_same_date_city_candidates | https://seatgeek.com/widespread-panic-tickets/nashville-tennessee-the-truth-nashville-2027-02-11-8-pm/concert/18754928 |
| tm-widespread-panic-2027-saint-augustine-z7r9jz1aak7ae | Widespread Panic | 2027-03-19 | Saint Augustine | conflicting_same_date_city_candidates | https://seatgeek.com/widespread-panic-tickets/saint-augustine-florida-st-augustine-amphitheatre-2027-03-19-7-pm/concert/19031859 |

## Accepted venue mismatches

- None

## Conflicts found

- tm-widespread-panic-2026-charlotte-g5evz_k6h0bfs (Widespread Panic, 2026-12-30, Charlotte)
  - 100: https://seatgeek.com/widespread-panic-tickets/charlotte-north-carolina-bojangles-coliseum-2026-12-30-8-pm/concert/18609623
- tm-widespread-panic-2027-nashville-g5viz_plljegq (Widespread Panic, 2027-02-11, Nashville)
  - 100: https://seatgeek.com/widespread-panic-tickets/nashville-tennessee-the-truth-nashville-2027-02-11-3-30-am/concert/18754931
- tm-widespread-panic-2027-saint-augustine-z7r9jz1aak7ae (Widespread Panic, 2027-03-19, Saint Augustine)
  - 100: https://seatgeek.com/widespread-panic-tickets/saint-augustine-florida-st-augustine-amphitheatre-2027-03-19-3-30-am/concert/19031860

## Rate-limited / not checked

- None

## API/environment failures

- None

## Skipped before any API call

Enrichment-eligible events missing a SeatGeek URL that this run deliberately did not query. Past events can never gain a useful CTA; an unresolvable venue-local date would make the SeatGeek date filter search the wrong night, so it is never guessed.

- None
