# SeatGeek CTA auto-add log

Generated: 2026-12-18T16:37:41.228Z

## Run summary

- Mode: apply-high-confidence
- SeatGeek client ID present: true
- SeatGeek client secret present: true
- API access with client ID only: HTTP 200
- Total events in data: 6657
- Enrichment-eligible events (Ticketmaster-verified, or machine_high_confidence with a Ticketmaster identity): 6655
- Events already carrying a valid SeatGeek URL: 4095
- Enrichment-eligible events already carrying a valid SeatGeek URL: 4095
- Enrichment-eligible events still missing a valid SeatGeek URL before this run: 2560
- Eligible (upcoming, resolvable local date) after pre-API filtering: 1
- Skipped before any API call: 0 (none)
- Events this run can check (window size): 25
- Rotation: window 1 of 1 (key 20805)
- Runs needed to check every eligible event once: 1
- Events selected/logged by this run: 1
- Events checked by this run: 1
- API calls made: 5
- Rate-limit responses: 0
- URLs added: 1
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

- `URLs added: 1` refers only to new links added by this run; it does not mean the data set has no SeatGeek links.
- 4095 event(s) already carried valid SeatGeek URLs before this run, including 4095 enrichment-eligible event(s).
- This run queried only the 2560 enrichment-eligible event(s) that were still missing a valid `seatgeek_url`.
- SeatGeek returned no API candidates for those remaining event/date/city searches, so no additional event-level URLs were safe to apply automatically.

## URLs added

This section lists only URLs newly added by this run. Events that already had valid SeatGeek URLs were retained in event data and were not re-listed here.

| showId | artist | date | city | SeatGeek URL |
| --- | --- | --- | --- | --- |
| tm-anthony-santos-2027-newark-vv1aezk4sgkdqnkwj | Anthony Santos | 2027-05-29 | Newark | https://seatgeek.com/anthony-santos-tickets/newark-new-jersey-prudential-center-2027-05-29-8-pm/concert/18842282 |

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

Generated: 2026-12-18T16:37:49.452Z

## Run summary

- Mode: apply-high-confidence
- SeatGeek client ID present: true
- SeatGeek client secret present: true
- API access with client ID only: HTTP 200
- Total events in data: 6660
- Enrichment-eligible events (Ticketmaster-verified, or machine_high_confidence with a Ticketmaster identity): 6658
- Events already carrying a valid SeatGeek URL: 4095
- Enrichment-eligible events already carrying a valid SeatGeek URL: 4095
- Enrichment-eligible events still missing a valid SeatGeek URL before this run: 2563
- Eligible (upcoming, resolvable local date) after pre-API filtering: 3
- Skipped before any API call: 0 (none)
- Events this run can check (window size): 25
- Rotation: window 1 of 1 (key 20805)
- Runs needed to check every eligible event once: 1
- Events selected/logged by this run: 3
- Events checked by this run: 3
- API calls made: 3
- Rate-limit responses: 0
- URLs added: 0
- Events skipped: 3
- no_candidates_returned: 3
- rate_limited_not_checked: 0
- Stopped early: no
- Next resume showId:
- Next recommended resume command:
- Accepted venue mismatches: 0
- Conflicts found: 0

## Skipped reasons

- no_candidates_returned: 3

## Interpretation

- `URLs added: 0` refers only to new links added by this run; it does not mean the data set has no SeatGeek links.
- 4095 event(s) already carried valid SeatGeek URLs before this run, including 4095 enrichment-eligible event(s).
- This run queried only the 2563 enrichment-eligible event(s) that were still missing a valid `seatgeek_url`.
- SeatGeek returned no API candidates for those remaining event/date/city searches, so no additional event-level URLs were safe to apply automatically.

## URLs added

This section lists only URLs newly added by this run. Events that already had valid SeatGeek URLs were retained in event data and were not re-listed here.

- None

## Events skipped

Skipped rows are only the enrichment-eligible events that were still missing a valid `seatgeek_url` when this run started.

| showId | artist | date | city | reason | best candidate |
| --- | --- | --- | --- | --- | --- |
| tm-celine-dion-2027-london-1amzkp6gkdalvvl | Celine Dion | 2027-07-04 | London | no_candidates_returned | - |
| tm-celine-dion-2027-london-1amzkpegkemmz5v | Celine Dion | 2027-07-08 | London | no_candidates_returned | - |
| tm-celine-dion-2027-london-1amzkpegkddo_6i | Celine Dion | 2027-07-09 | London | no_candidates_returned | - |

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
