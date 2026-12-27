# SeatGeek CTA auto-add log

Generated: 2026-12-27T17:13:57.927Z

## Run summary

- Mode: apply-high-confidence
- SeatGeek client ID present: true
- SeatGeek client secret present: true
- API access with client ID only: HTTP 200
- Total events in data: 6747
- Enrichment-eligible events (Ticketmaster-verified, or machine_high_confidence with a Ticketmaster identity): 6745
- Events already carrying a valid SeatGeek URL: 4151
- Enrichment-eligible events already carrying a valid SeatGeek URL: 4151
- Enrichment-eligible events still missing a valid SeatGeek URL before this run: 2594
- Eligible (upcoming, resolvable local date) after pre-API filtering: 2
- Skipped before any API call: 0 (none)
- Events this run can check (window size): 25
- Rotation: window 1 of 1 (key 20814)
- Runs needed to check every eligible event once: 1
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
- 4151 event(s) already carried valid SeatGeek URLs before this run, including 4151 enrichment-eligible event(s).
- This run queried only the 2594 enrichment-eligible event(s) that were still missing a valid `seatgeek_url`.
- SeatGeek returned no API candidates for those remaining event/date/city searches, so no additional event-level URLs were safe to apply automatically.

## URLs added

This section lists only URLs newly added by this run. Events that already had valid SeatGeek URLs were retained in event data and were not re-listed here.

| showId | artist | date | city | SeatGeek URL |
| --- | --- | --- | --- | --- |
| tm-alanis-morissette-2027-las-vegas-1a9zk4ogkdokyif | Alanis Morissette | 2027-01-01 | Las Vegas | https://seatgeek.com/alanis-morissette-tickets/las-vegas-nevada-fontainebleau-at-liv-las-vegas-2027-01-01-9-pm/concert/18705662 |
| tm-alanis-morissette-2027-atlantic-city-vv1aezk4bgkdkcau6 | Alanis Morissette | 2027-01-02 | Atlantic City | https://seatgeek.com/alanis-morissette-tickets/atlantic-city-new-jersey-hard-rock-live-at-etess-arena-2027-01-02-8-pm/concert/18725793 |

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
