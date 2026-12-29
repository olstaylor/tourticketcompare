# SeatGeek CTA auto-add log

Generated: 2026-12-29T15:08:30.356Z

## Run summary

- Mode: apply-high-confidence
- SeatGeek client ID present: true
- SeatGeek client secret present: true
- API access with client ID only: HTTP 200
- Total events in data: 6899
- Enrichment-eligible events (Ticketmaster-verified, or machine_high_confidence with a Ticketmaster identity): 6888
- Events already carrying a valid SeatGeek URL: 4220
- Enrichment-eligible events already carrying a valid SeatGeek URL: 4211
- Enrichment-eligible events still missing a valid SeatGeek URL before this run: 2677
- Eligible (upcoming, resolvable local date) after pre-API filtering: 32
- Skipped before any API call: 0 (none)
- Events this run can check (window size): 25
- Rotation: window 1 of 2 (key 20816)
- Runs needed to check every eligible event once: 2
- Events selected/logged by this run: 11
- Events checked by this run: 10
- API calls made: 50
- Rate-limit responses: 0
- URLs added: 10
- Events skipped: 1
- no_candidates_returned: 0
- rate_limited_not_checked: 0
- Stopped early: api_call_limit_reached
- Next resume showId: tm-all-time-low-2027-portland-z7r9jz1aaazea
- Next recommended resume command: node scripts/enrich-seatgeek-events.mjs --apply-high-confidence --artist 'all-time-low' --max-api-calls 50 --resume-from 'tm-all-time-low-2027-portland-z7r9jz1aaazea'
- Accepted venue mismatches: 0
- Conflicts found: 0

## Skipped reasons

- api_call_limit_not_checked: 1

## Interpretation

- `URLs added: 10` refers only to new links added by this run; it does not mean the data set has no SeatGeek links.
- 4220 event(s) already carried valid SeatGeek URLs before this run, including 4211 enrichment-eligible event(s).
- This run queried only the 2677 enrichment-eligible event(s) that were still missing a valid `seatgeek_url`.
- SeatGeek returned no API candidates for those remaining event/date/city searches, so no additional event-level URLs were safe to apply automatically.

## URLs added

This section lists only URLs newly added by this run. Events that already had valid SeatGeek URLs were retained in event data and were not re-listed here.

| showId | artist | date | city | SeatGeek URL |
| --- | --- | --- | --- | --- |
| tm-all-time-low-2027-new-york-g5dyz_knm2dr5 | All Time Low | 2027-02-19 | New York | https://seatgeek.com/all-time-low-tickets/new-york-new-york-radio-city-music-hall-2027-02-19-8-pm/concert/18622124 |
| tm-all-time-low-2027-new-york-g5dyz_knmksr2 | All Time Low | 2027-02-20 | New York | https://seatgeek.com/all-time-low-tickets/new-york-new-york-radio-city-music-hall-2027-02-20-8-pm/concert/18633991 |
| tm-all-time-low-2027-atlanta-vvg1zz_9njvhb1 | All Time Low | 2027-07-11 | Atlanta | https://seatgeek.com/all-time-low-tickets/atlanta-georgia-coca-cola-roxy-theatre-2027-07-11-7-pm/concert/19022791 |
| tm-all-time-low-2027-charlotte-g5evz_9rzwydu | All Time Low | 2027-07-13 | Charlotte | https://seatgeek.com/all-time-low-tickets/charlotte-north-carolina-skyla-credit-union-amphitheatre-2027-07-13-7-pm/concert/19022790 |
| tm-all-time-low-2027-nashville-g5viz_9dlb7ed | All Time Low | 2027-07-14 | Nashville | https://seatgeek.com/all-time-low-tickets/nashville-tennessee-the-truth-nashville-2027-07-14-7-pm/concert/19022792 |
| tm-all-time-low-2027-austin-z7r9jz1aaavoy | All Time Low | 2027-07-16 | Austin | https://seatgeek.com/all-time-low-tickets/central-east-austin-texas-united-heritage-hall-2027-07-16-7-pm/concert/19022793 |
| tm-all-time-low-2027-irving-vvg1yz_b59m6b5 | All Time Low | 2027-07-17 | Irving | https://seatgeek.com/all-time-low-tickets/irving-texas-the-pavilion-at-toyota-music-factory-2027-07-17-7-pm/concert/19022794 |
| tm-all-time-low-2027-phoenix-1fk8vpoxooz7gvg8 | All Time Low | 2027-07-19 | Phoenix | https://seatgeek.com/all-time-low-tickets/phoenix-arizona-arizona-financial-theatre-2027-07-19-7-pm/concert/19022795 |
| tm-all-time-low-2027-los-angeles-vv1aazkpegkey5tyw | All Time Low | 2027-07-20 | Los Angeles | https://seatgeek.com/all-time-low-tickets/los-angeles-california-the-greek-theatre-los-angeles-2027-07-20-7-pm/concert/19022802 |
| tm-all-time-low-2027-san-francisco-z7r9jz1aaamb9 | All Time Low | 2027-07-21 | San Francisco | https://seatgeek.com/all-time-low-tickets/san-francisco-california-the-midway-sf-2027-07-21-8-pm/concert/19022803 |

## Events skipped

Skipped rows are only the enrichment-eligible events that were still missing a valid `seatgeek_url` when this run started.

| showId | artist | date | city | reason | best candidate |
| --- | --- | --- | --- | --- | --- |
| tm-all-time-low-2027-portland-z7r9jz1aaazea | All Time Low | 2027-07-23 | Portland | api_call_limit_not_checked | - |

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

Generated: 2026-12-29T15:05:16.817Z

## Run summary

- Mode: apply-high-confidence
- SeatGeek client ID present: true
- SeatGeek client secret present: true
- API access with client ID only: HTTP 200
- Total events in data: 6806
- Enrichment-eligible events (Ticketmaster-verified, or machine_high_confidence with a Ticketmaster identity): 6795
- Events already carrying a valid SeatGeek URL: 4192
- Enrichment-eligible events already carrying a valid SeatGeek URL: 4183
- Enrichment-eligible events still missing a valid SeatGeek URL before this run: 2612
- Eligible (upcoming, resolvable local date) after pre-API filtering: 24
- Skipped before any API call: 0 (none)
- Events this run can check (window size): 25
- Rotation: window 1 of 1 (key 20816)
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
- Next resume showId: tm-boosie-badazz-2027-cincinnati-1apzkpkgkecafso
- Next recommended resume command: node scripts/enrich-seatgeek-events.mjs --apply-high-confidence --artist 'boosie-badazz' --max-api-calls 50 --resume-from 'tm-boosie-badazz-2027-cincinnati-1apzkpkgkecafso'
- Accepted venue mismatches: 0
- Conflicts found: 0

## Skipped reasons

- api_call_limit_not_checked: 1

## Interpretation

- `URLs added: 10` refers only to new links added by this run; it does not mean the data set has no SeatGeek links.
- 4192 event(s) already carried valid SeatGeek URLs before this run, including 4183 enrichment-eligible event(s).
- This run queried only the 2612 enrichment-eligible event(s) that were still missing a valid `seatgeek_url`.
- SeatGeek returned no API candidates for those remaining event/date/city searches, so no additional event-level URLs were safe to apply automatically.

## URLs added

This section lists only URLs newly added by this run. Events that already had valid SeatGeek URLs were retained in event data and were not re-listed here.

| showId | artist | date | city | SeatGeek URL |
| --- | --- | --- | --- | --- |
| tm-boosie-badazz-2027-little-rock-g5viz_49uj-dn | Boosie BadAzz | 2027-01-02 | Little Rock | https://seatgeek.com/boosie-badazz-tickets/little-rock-arkansas-robinson-center-little-rock-2027-01-02-8-pm/concert/18716138 |
| tm-boosie-badazz-2027-atlanta-vvg1zz_bl6cpl- | Boosie BadAzz | 2027-02-19 | Atlanta | https://seatgeek.com/boosie-badazz-tickets/atlanta-georgia-state-farm-arena-1-2027-02-19-7-30-pm/concert/19044565 |
| tm-boosie-badazz-2027-southaven-g5viz_b8d1cka | Boosie BadAzz | 2027-02-20 | Southaven | https://seatgeek.com/boosie-badazz-tickets/southaven-mississippi-landers-center-2027-02-20-7-30-pm/concert/19044563 |
| tm-boosie-badazz-2027-baltimore-1a4zk4pgke0ag2w | Boosie BadAzz | 2027-02-26 | Baltimore | https://seatgeek.com/boosie-badazz-tickets/baltimore-maryland-chesapeake-employers-insurance-arena-2027-02-26-7-pm/concert/18754869 |
| tm-boosie-badazz-2027-hampton-vv1avzkpfgkdx78rz | Boosie BadAzz | 2027-03-05 | Hampton | https://seatgeek.com/boosie-badazz-tickets/hampton-virginia-hampton-coliseum-2027-03-05-7-30-pm/concert/19044572 |
| tm-boosie-badazz-2027-greensboro-g5evz_bxgf4f- | Boosie BadAzz | 2027-03-06 | Greensboro | https://seatgeek.com/boosie-badazz-tickets/greensboro-north-carolina-first-horizon-coliseum-2027-03-06-7-30-pm/concert/19044573 |
| tm-boosie-badazz-2027-washington-1ka8vpovgau8ves | Boosie BadAzz | 2027-03-07 | Washington | https://seatgeek.com/boosie-badazz-tickets/washington-district-of-columbia-capital-one-arena-2027-03-07-7-pm/concert/19044576 |
| tm-boosie-badazz-2027-new-orleans-g5viz_br92uh0 | Boosie BadAzz | 2027-03-13 | New Orleans | https://seatgeek.com/boosie-badazz-tickets/new-orleans-louisiana-smoothie-king-center-2027-03-13-7-30-pm/concert/19044578 |
| tm-boosie-badazz-2027-dallas-vvg1yz_b_ua-re | Boosie BadAzz | 2027-03-14 | Dallas | https://seatgeek.com/boosie-badazz-tickets/dallas-texas-american-airlines-center-2027-03-14-7-pm/concert/19044581 |
| tm-boosie-badazz-2027-milwaukee-vv1a6zkp6gkdpf4xa | Boosie BadAzz | 2027-03-19 | Milwaukee | https://seatgeek.com/boosie-badazz-tickets/milwaukee-wisconsin-fiserv-forum-2027-03-19-7-30-pm/concert/19044582 |

## Events skipped

Skipped rows are only the enrichment-eligible events that were still missing a valid `seatgeek_url` when this run started.

| showId | artist | date | city | reason | best candidate |
| --- | --- | --- | --- | --- | --- |
| tm-boosie-badazz-2027-cincinnati-1apzkpkgkecafso | Boosie BadAzz | 2027-03-21 | Cincinnati | api_call_limit_not_checked | - |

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

Generated: 2026-12-29T15:07:25.958Z

## Run summary

- Mode: apply-high-confidence
- SeatGeek client ID present: true
- SeatGeek client secret present: true
- API access with client ID only: HTTP 200
- Total events in data: 6867
- Enrichment-eligible events (Ticketmaster-verified, or machine_high_confidence with a Ticketmaster identity): 6856
- Events already carrying a valid SeatGeek URL: 4210
- Enrichment-eligible events already carrying a valid SeatGeek URL: 4201
- Enrichment-eligible events still missing a valid SeatGeek URL before this run: 2655
- Eligible (upcoming, resolvable local date) after pre-API filtering: 37
- Skipped before any API call: 0 (none)
- Events this run can check (window size): 25
- Rotation: window 1 of 2 (key 20816)
- Runs needed to check every eligible event once: 2
- Events selected/logged by this run: 11
- Events checked by this run: 10
- API calls made: 50
- Rate-limit responses: 0
- URLs added: 8
- Events skipped: 3
- no_candidates_returned: 0
- rate_limited_not_checked: 0
- Stopped early: api_call_limit_reached
- Next resume showId: tm-creed-2027-san-bernardino-vv1f0z_bge17zd21u
- Next recommended resume command: node scripts/enrich-seatgeek-events.mjs --apply-high-confidence --artist 'creed' --max-api-calls 50 --resume-from 'tm-creed-2027-san-bernardino-vv1f0z_bge17zd21u'
- Accepted venue mismatches: 0
- Conflicts found: 0

## Skipped reasons

- city_or_metro_match_failed: 2
- api_call_limit_not_checked: 1

## Interpretation

- `URLs added: 8` refers only to new links added by this run; it does not mean the data set has no SeatGeek links.
- 4210 event(s) already carried valid SeatGeek URLs before this run, including 4201 enrichment-eligible event(s).
- This run queried only the 2655 enrichment-eligible event(s) that were still missing a valid `seatgeek_url`.
- SeatGeek returned no API candidates for those remaining event/date/city searches, so no additional event-level URLs were safe to apply automatically.

## URLs added

This section lists only URLs newly added by this run. Events that already had valid SeatGeek URLs were retained in event data and were not re-listed here.

| showId | artist | date | city | SeatGeek URL |
| --- | --- | --- | --- | --- |
| tm-creed-2027-louisville-1avbz_b39apzdcka | Creed | 2027-06-02 | Louisville | https://seatgeek.com/creed-tickets/louisville-kentucky-kfc-yum-center-2027-06-02-7-pm/concert/19030795 |
| tm-creed-2027-grand-rapids-vv1koz_b8kg7zq2g | Creed | 2027-06-04 | Grand Rapids | https://seatgeek.com/creed-tickets/grand-rapids-michigan-acrisure-amphitheater-2027-06-04-7-pm/concert/19030794 |
| tm-creed-2027-cuyahoga-falls-vv1aazkp7gkdjnrpw | Creed | 2027-06-05 | Cuyahoga Falls | https://seatgeek.com/creed-tickets/cuyahoga-falls-ohio-blossom-music-center-2027-06-05-7-pm/concert/19030796 |
| tm-creed-2027-maryland-heights-vv1kbz_b3pg7mmpt | Creed | 2027-06-08 | Maryland Heights | https://seatgeek.com/creed-tickets/maryland-heights-missouri-hollywood-casino-amphitheatre-mo-2027-06-08-7-pm/concert/19030798 |
| tm-creed-2027-englewood-z7r9jz1aaau3b | Creed | 2027-06-11 | Englewood | https://seatgeek.com/creed-tickets/englewood-colorado-fiddler-s-green-amphitheatre-2027-06-11-7-pm/concert/19031916 |
| tm-creed-2027-wheatland-g5vyz_buoasgw | Creed | 2027-06-15 | Wheatland | https://seatgeek.com/creed-tickets/wheatland-california-toyota-amphitheatre-2027-06-15-7-pm/concert/19030806 |
| tm-creed-2027-mountain-view-g5vyz_boorndw | Creed | 2027-06-16 | Mountain View | https://seatgeek.com/creed-tickets/mountain-view-california-shoreline-amphitheatre-2027-06-16-7-pm/concert/19030807 |
| tm-creed-2027-chula-vista-vvg1iz_bccs08u | Creed | 2027-06-18 | Chula Vista | https://seatgeek.com/creed-tickets/chula-vista-california-north-island-credit-union-amphitheatre-2027-06-18-7-pm/concert/19030808 |

## Events skipped

Skipped rows are only the enrichment-eligible events that were still missing a valid `seatgeek_url` when this run started.

| showId | artist | date | city | reason | best candidate |
| --- | --- | --- | --- | --- | --- |
| tm-creed-2027-kansas-city-1a-zkp7gkd7n-ot | Creed | 2027-06-09 | Kansas City | city_or_metro_match_failed | https://seatgeek.com/creed-tickets/riverside-missouri-morton-amphitheater-2027-06-09-7-pm/concert/19030799 |
| tm-creed-2027-west-valley-city-g5vzz_bg5irx4 | Creed | 2027-06-13 | West Valley City | city_or_metro_match_failed | https://seatgeek.com/creed-tickets/salt-lake-city-utah-utah-first-credit-union-amphitheatre-2027-06-13-7-pm/concert/19030797 |
| tm-creed-2027-san-bernardino-vv1f0z_bge17zd21u | Creed | 2027-06-19 | San Bernardino | api_call_limit_not_checked | - |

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

Generated: 2026-12-29T15:10:39.079Z

## Run summary

- Mode: apply-high-confidence
- SeatGeek client ID present: true
- SeatGeek client secret present: true
- API access with client ID only: HTTP 200
- Total events in data: 6949
- Enrichment-eligible events (Ticketmaster-verified, or machine_high_confidence with a Ticketmaster identity): 6938
- Events already carrying a valid SeatGeek URL: 4237
- Enrichment-eligible events already carrying a valid SeatGeek URL: 4228
- Enrichment-eligible events still missing a valid SeatGeek URL before this run: 2710
- Eligible (upcoming, resolvable local date) after pre-API filtering: 20
- Skipped before any API call: 0 (none)
- Events this run can check (window size): 25
- Rotation: window 1 of 1 (key 20816)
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
- Next resume showId: tm-lynyrd-skynyrd-2027-franklin-g5viz_b2mp9gt
- Next recommended resume command: node scripts/enrich-seatgeek-events.mjs --apply-high-confidence --artist 'lynyrd-skynyrd' --max-api-calls 50 --resume-from 'tm-lynyrd-skynyrd-2027-franklin-g5viz_b2mp9gt'
- Accepted venue mismatches: 0
- Conflicts found: 0

## Skipped reasons

- api_call_limit_not_checked: 1

## Interpretation

- `URLs added: 10` refers only to new links added by this run; it does not mean the data set has no SeatGeek links.
- 4237 event(s) already carried valid SeatGeek URLs before this run, including 4228 enrichment-eligible event(s).
- This run queried only the 2710 enrichment-eligible event(s) that were still missing a valid `seatgeek_url`.
- SeatGeek returned no API candidates for those remaining event/date/city searches, so no additional event-level URLs were safe to apply automatically.

## URLs added

This section lists only URLs newly added by this run. Events that already had valid SeatGeek URLs were retained in event data and were not re-listed here.

| showId | artist | date | city | SeatGeek URL |
| --- | --- | --- | --- | --- |
| tm-lynyrd-skynyrd-2027-atlantic-city-vv1aezkfzgkevdmtc | Lynyrd Skynyrd | 2027-02-19 | Atlantic City | https://seatgeek.com/lynyrd-skynyrd-tickets/atlantic-city-new-jersey-hard-rock-live-at-etess-arena-2027-02-19-8-pm/concert/18633885 |
| tm-lynyrd-skynyrd-2027-bethlehem-vv16ezkfzj3zag1vea | Lynyrd Skynyrd | 2027-02-20 | Bethlehem | https://seatgeek.com/lynyrd-skynyrd-tickets/bethlehem-pennsylvania-wind-creek-event-center-2027-02-20-8-pm/concert/18634154 |
| tm-lynyrd-skynyrd-2027-beaver-dam-z7r9jz1aaa0vj | Lynyrd Skynyrd | 2027-04-16 | Beaver Dam | https://seatgeek.com/lynyrd-skynyrd-tickets/beaver-dam-kentucky-beaver-dam-amphitheater-2027-04-16-7-pm/concert/18868889 |
| tm-lynyrd-skynyrd-2027-columbus-vv1kv8vpj0gacznwg | Lynyrd Skynyrd | 2027-07-28 | Columbus | https://seatgeek.com/lynyrd-skynyrd-tickets/columbus-ohio-ohio-expo-center-state-fair-celeste-center-2027-07-28-7-pm/concert/19000593 |
| tm-lynyrd-skynyrd-2027-syracuse-k7vgf_bkvuutv | Lynyrd Skynyrd | 2027-08-20 | Syracuse | https://seatgeek.com/lynyrd-skynyrd-tickets/syracuse-new-york-empower-fcu-amphitheater-at-lakeview-2027-08-20-6-30-pm/concert/19036350 |
| tm-lynyrd-skynyrd-2027-darien-center-k7vgf_bgcz-70 | Lynyrd Skynyrd | 2027-08-21 | Darien Center | https://seatgeek.com/lynyrd-skynyrd-tickets/darien-center-new-york-darien-lake-amphitheater-2027-08-21-6-30-pm/concert/19036351 |
| tm-lynyrd-skynyrd-2027-cuyahoga-falls-vv1aazkpdgkdvsxgc | Lynyrd Skynyrd | 2027-08-22 | Cuyahoga Falls | https://seatgeek.com/lynyrd-skynyrd-tickets/cuyahoga-falls-ohio-blossom-music-center-2027-08-22-6-30-pm/concert/19036355 |
| tm-lynyrd-skynyrd-2027-burgettstown-1apzkp7gkdg1xkn | Lynyrd Skynyrd | 2027-08-27 | Burgettstown | https://seatgeek.com/lynyrd-skynyrd-tickets/burgettstown-pennsylvania-the-pavilion-at-star-lake-2027-08-27-6-30-pm/concert/19036354 |
| tm-lynyrd-skynyrd-2027-virginia-beach-vv1avzkp7gkeg_h9b | Lynyrd Skynyrd | 2027-08-28 | Virginia Beach | https://seatgeek.com/lynyrd-skynyrd-tickets/virginia-beach-virginia-veterans-united-home-loans-amphitheater-at-virginia-beach-2027-08-28-6-30-pm/concert/19036352 |
| tm-lynyrd-skynyrd-2027-raleigh-g5evz_bkmmu9- | Lynyrd Skynyrd | 2027-08-29 | Raleigh | https://seatgeek.com/lynyrd-skynyrd-tickets/raleigh-north-carolina-coastal-credit-union-music-park-at-walnut-creek-2027-08-29-6-30-pm/concert/19036353 |

## Events skipped

Skipped rows are only the enrichment-eligible events that were still missing a valid `seatgeek_url` when this run started.

| showId | artist | date | city | reason | best candidate |
| --- | --- | --- | --- | --- | --- |
| tm-lynyrd-skynyrd-2027-franklin-g5viz_b2mp9gt | Lynyrd Skynyrd | 2027-09-03 | Franklin | api_call_limit_not_checked | - |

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

Generated: 2026-12-29T15:06:21.117Z

## Run summary

- Mode: apply-high-confidence
- SeatGeek client ID present: true
- SeatGeek client secret present: true
- API access with client ID only: HTTP 200
- Total events in data: 6830
- Enrichment-eligible events (Ticketmaster-verified, or machine_high_confidence with a Ticketmaster identity): 6819
- Events already carrying a valid SeatGeek URL: 4202
- Enrichment-eligible events already carrying a valid SeatGeek URL: 4193
- Enrichment-eligible events still missing a valid SeatGeek URL before this run: 2626
- Eligible (upcoming, resolvable local date) after pre-API filtering: 24
- Skipped before any API call: 0 (none)
- Events this run can check (window size): 25
- Rotation: window 1 of 1 (key 20816)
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
- Next resume showId: tm-skillet-2027-east-moline-z7r9jz1aaazz-
- Next recommended resume command: node scripts/enrich-seatgeek-events.mjs --apply-high-confidence --artist 'skillet' --max-api-calls 50 --resume-from 'tm-skillet-2027-east-moline-z7r9jz1aaazz-'
- Accepted venue mismatches: 0
- Conflicts found: 0

## Skipped reasons

- api_call_limit_not_checked: 1

## Interpretation

- `URLs added: 10` refers only to new links added by this run; it does not mean the data set has no SeatGeek links.
- 4202 event(s) already carried valid SeatGeek URLs before this run, including 4193 enrichment-eligible event(s).
- This run queried only the 2626 enrichment-eligible event(s) that were still missing a valid `seatgeek_url`.
- SeatGeek returned no API candidates for those remaining event/date/city searches, so no additional event-level URLs were safe to apply automatically.

## URLs added

This section lists only URLs newly added by this run. Events that already had valid SeatGeek URLs were retained in event data and were not re-listed here.

| showId | artist | date | city | SeatGeek URL |
| --- | --- | --- | --- | --- |
| tm-skillet-2027-shipshewana-z7r9jz1aaeeoo | Skillet | 2027-02-04 | Shipshewana | https://seatgeek.com/skillet-tickets/shipshewana-indiana-blue-gate-performing-arts-center-2027-02-04-7-30-pm/concert/18621735 |
| tm-skillet-2027-new-philadelphia-z7r9jz1aa7nan | Skillet | 2027-02-06 | New Philadelphia | https://seatgeek.com/skillet-tickets/new-philadelphia-ohio-performing-arts-center-at-kent-state-tuscarawas-2027-02-06-7-30-pm/concert/18744682 |
| tm-skillet-2027-louisville-1apzkpvgkdw0gfm | Skillet | 2027-03-11 | Louisville | https://seatgeek.com/skillet-tickets/louisville-kentucky-louisville-palace-2027-03-11-7-pm/concert/19039019 |
| tm-skillet-2027-chicago-z7r9jz1aaazz9 | Skillet | 2027-03-12 | Chicago | https://seatgeek.com/skillet-tickets/chicago-illinois-riviera-theatre-chicago-2027-03-12-7-pm/concert/19044678 |
| tm-skillet-2027-tulsa-z7r9jz1aaazzb | Skillet | 2027-03-14 | Tulsa | https://seatgeek.com/skillet-tickets/tulsa-oklahoma-tulsa-theater-2027-03-14-7-pm/concert/19037075 |
| tm-skillet-2027-park-city-vv1akzkpvgkdg95nk | Skillet | 2027-03-15 | Park City | https://seatgeek.com/skillet-tickets/park-city-kansas-heartland-credit-union-arena-2027-03-15-7-pm/concert/19038712 |
| tm-skillet-2027-west-des-moines-z7r9jz1aaazz_ | Skillet | 2027-03-17 | West Des Moines | https://seatgeek.com/skillet-tickets/west-des-moines-iowa-val-air-ballroom-2027-03-17-7-30-pm/concert/19044677 |
| tm-skillet-2027-mankato-vv1akzkpegkdd15li | Skillet | 2027-03-19 | Mankato | https://seatgeek.com/skillet-tickets/mankato-minnesota-mayo-clinic-health-system-event-center-2027-03-19-7-pm/concert/19040123 |
| tm-skillet-2027-la-crosse-vv17jz_9gkmwu7dh | Skillet | 2027-03-20 | La Crosse | https://seatgeek.com/skillet-tickets/la-crosse-wisconsin-la-crosse-center-2027-03-20-7-pm/concert/19038105 |
| tm-skillet-2027-green-bay-z7r9jz1aaazzo | Skillet | 2027-03-21 | Green Bay | https://seatgeek.com/skillet-tickets/green-bay-wisconsin-epic-event-center-green-bay-2027-03-21-7-pm/concert/19042834 |

## Events skipped

Skipped rows are only the enrichment-eligible events that were still missing a valid `seatgeek_url` when this run started.

| showId | artist | date | city | reason | best candidate |
| --- | --- | --- | --- | --- | --- |
| tm-skillet-2027-east-moline-z7r9jz1aaazz- | Skillet | 2027-03-24 | East Moline | api_call_limit_not_checked | - |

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

Generated: 2026-12-29T15:11:43.380Z

## Run summary

- Mode: apply-high-confidence
- SeatGeek client ID present: true
- SeatGeek client secret present: true
- API access with client ID only: HTTP 200
- Total events in data: 6987
- Enrichment-eligible events (Ticketmaster-verified, or machine_high_confidence with a Ticketmaster identity): 6976
- Events already carrying a valid SeatGeek URL: 4247
- Enrichment-eligible events already carrying a valid SeatGeek URL: 4238
- Enrichment-eligible events still missing a valid SeatGeek URL before this run: 2738
- Eligible (upcoming, resolvable local date) after pre-API filtering: 38
- Skipped before any API call: 0 (none)
- Events this run can check (window size): 25
- Rotation: window 1 of 2 (key 20816)
- Runs needed to check every eligible event once: 2
- Events selected/logged by this run: 11
- Events checked by this run: 10
- API calls made: 50
- Rate-limit responses: 0
- URLs added: 10
- Events skipped: 1
- no_candidates_returned: 0
- rate_limited_not_checked: 0
- Stopped early: api_call_limit_reached
- Next resume showId: tm-slayyyter-2027-toronto-1a8zk44gkezmb71
- Next recommended resume command: node scripts/enrich-seatgeek-events.mjs --apply-high-confidence --artist 'slayyyter' --max-api-calls 50 --resume-from 'tm-slayyyter-2027-toronto-1a8zk44gkezmb71'
- Accepted venue mismatches: 0
- Conflicts found: 0

## Skipped reasons

- api_call_limit_not_checked: 1

## Interpretation

- `URLs added: 10` refers only to new links added by this run; it does not mean the data set has no SeatGeek links.
- 4247 event(s) already carried valid SeatGeek URLs before this run, including 4238 enrichment-eligible event(s).
- This run queried only the 2738 enrichment-eligible event(s) that were still missing a valid `seatgeek_url`.
- SeatGeek returned no API candidates for those remaining event/date/city searches, so no additional event-level URLs were safe to apply automatically.

## URLs added

This section lists only URLs newly added by this run. Events that already had valid SeatGeek URLs were retained in event data and were not re-listed here.

| showId | artist | date | city | SeatGeek URL |
| --- | --- | --- | --- | --- |
| tm-slayyyter-2027-atlanta-vvg1zz_43p_vdi | Slayyyter | 2027-06-04 | Atlanta | https://seatgeek.com/slayyyter-tickets/atlanta-georgia-state-farm-arena-1-2027-06-04-8-pm/concert/19007323 |
| tm-slayyyter-2027-charlotte-g5evz_43mmxzf | Slayyyter | 2027-06-05 | Charlotte | https://seatgeek.com/slayyyter-tickets/charlotte-north-carolina-spectrum-center-charlotte-2027-06-05-8-pm/concert/19007324 |
| tm-slayyyter-2027-tampa-vvg1vz_4kcpxch | Slayyyter | 2027-06-08 | Tampa | https://seatgeek.com/slayyyter-tickets/tampa-florida-yuengling-center-2027-06-08-8-pm/concert/19007326 |
| tm-slayyyter-2027-orlando-16xzk4f08za5ecd8 | Slayyyter | 2027-06-09 | Orlando | https://seatgeek.com/slayyyter-tickets/orlando-florida-addition-financial-arena-2027-06-09-8-pm/concert/19007325 |
| tm-slayyyter-2027-washington-1a4zk4kgkdctfwi | Slayyyter | 2027-06-13 | Washington | https://seatgeek.com/slayyyter-tickets/washington-district-of-columbia-the-anthem-dc-2027-06-13-8-pm/concert/19007327 |
| tm-slayyyter-2027-philadelphia-1ayzk44gkdoy8dh | Slayyyter | 2027-06-15 | Philadelphia | https://seatgeek.com/slayyyter-tickets/philadelphia-pennsylvania-xfinity-mobile-arena-2027-06-15-8-pm/concert/19007328 |
| tm-slayyyter-2027-boston-vv1avzk4fgkewuh2z | Slayyyter | 2027-06-17 | Boston | https://seatgeek.com/slayyyter-tickets/boston-massachusetts-agganis-arena-2027-06-17-8-pm/concert/19007335 |
| tm-slayyyter-2027-boston-vv1avzk4fgkewcl24 | Slayyyter | 2027-06-18 | Boston | https://seatgeek.com/slayyyter-tickets/boston-massachusetts-agganis-arena-2027-06-18-8-pm/concert/19045375 |
| tm-slayyyter-2027-new-york-g5diz_femci2h | Slayyyter | 2027-06-21 | New York | https://seatgeek.com/slayyyter-tickets/new-york-new-york-madison-square-garden-2027-06-21-8-pm/concert/18674638 |
| tm-slayyyter-2027-new-york-g5diz_fem8i2e | Slayyyter | 2027-06-22 | New York | https://seatgeek.com/slayyyter-tickets/new-york-new-york-madison-square-garden-2027-06-22-8-pm/concert/19007336 |

## Events skipped

Skipped rows are only the enrichment-eligible events that were still missing a valid `seatgeek_url` when this run started.

| showId | artist | date | city | reason | best candidate |
| --- | --- | --- | --- | --- | --- |
| tm-slayyyter-2027-toronto-1a8zk44gkezmb71 | Slayyyter | 2027-06-25 | Toronto | api_call_limit_not_checked | - |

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

Generated: 2026-12-29T15:09:34.224Z

## Run summary

- Mode: apply-high-confidence
- SeatGeek client ID present: true
- SeatGeek client secret present: true
- API access with client ID only: HTTP 200
- Total events in data: 6929
- Enrichment-eligible events (Ticketmaster-verified, or machine_high_confidence with a Ticketmaster identity): 6918
- Events already carrying a valid SeatGeek URL: 4227
- Enrichment-eligible events already carrying a valid SeatGeek URL: 4218
- Enrichment-eligible events still missing a valid SeatGeek URL before this run: 2700
- Eligible (upcoming, resolvable local date) after pre-API filtering: 30
- Skipped before any API call: 0 (none)
- Events this run can check (window size): 25
- Rotation: window 1 of 2 (key 20816)
- Runs needed to check every eligible event once: 2
- Events selected/logged by this run: 11
- Events checked by this run: 10
- API calls made: 50
- Rate-limit responses: 0
- URLs added: 7
- Events skipped: 4
- no_candidates_returned: 0
- rate_limited_not_checked: 0
- Stopped early: api_call_limit_reached
- Next resume showId: tm-third-eye-blind-2027-shakopee-1a-zkpegkdo7s2z
- Next recommended resume command: node scripts/enrich-seatgeek-events.mjs --apply-high-confidence --artist 'third-eye-blind' --max-api-calls 50 --resume-from 'tm-third-eye-blind-2027-shakopee-1a-zkpegkdo7s2z'
- Accepted venue mismatches: 1
- Conflicts found: 0

## Skipped reasons

- city_or_metro_match_failed: 3
- api_call_limit_not_checked: 1

## Interpretation

- `URLs added: 7` refers only to new links added by this run; it does not mean the data set has no SeatGeek links.
- 4227 event(s) already carried valid SeatGeek URLs before this run, including 4218 enrichment-eligible event(s).
- This run queried only the 2700 enrichment-eligible event(s) that were still missing a valid `seatgeek_url`.
- SeatGeek returned no API candidates for those remaining event/date/city searches, so no additional event-level URLs were safe to apply automatically.

## URLs added

This section lists only URLs newly added by this run. Events that already had valid SeatGeek URLs were retained in event data and were not re-listed here.

| showId | artist | date | city | SeatGeek URL |
| --- | --- | --- | --- | --- |
| tm-third-eye-blind-2026-catoosa-z7r9jz1aav6pv | Third Eye Blind | 2026-12-29 | Catoosa | https://seatgeek.com/third-eye-blind-tickets/catoosa-oklahoma-hard-rock-live-tulsa-2026-12-29-8-pm/concert/18799122 |
| tm-third-eye-blind-2027-las-vegas-1avjz_3gkuu8ayz | Third Eye Blind | 2026-12-31 | Las Vegas | https://seatgeek.com/third-eye-blind-tickets/las-vegas-nevada-zouk-nightclub-2-2026-12-31-8-30-pm/concert/18594814 |
| tm-third-eye-blind-2027-mountain-view-g5vyz_backkon | Third Eye Blind | 2027-06-12 | Mountain View | https://seatgeek.com/third-eye-blind-tickets/mountain-view-california-shoreline-amphitheatre-2027-06-12-6-15-pm/concert/19030868 |
| tm-third-eye-blind-2027-wheatland-g5vyz_b1g0uzv | Third Eye Blind | 2027-06-13 | Wheatland | https://seatgeek.com/third-eye-blind-tickets/wheatland-california-toyota-amphitheatre-2027-06-13-6-15-pm/concert/19030870 |
| tm-third-eye-blind-2027-san-diego-vvg1iz_b50bqkd | Third Eye Blind | 2027-06-18 | San Diego | https://seatgeek.com/third-eye-blind-tickets/san-diego-california-the-rady-shell-at-jacobs-park-2027-06-18-6-15-pm/concert/19030867 |
| tm-third-eye-blind-2027-phoenix-1kk8vpotgacfkty | Third Eye Blind | 2027-06-22 | Phoenix | https://seatgeek.com/third-eye-blind-tickets/phoenix-arizona-talking-stick-resort-amphitheatre-2027-06-22-6-15-pm/concert/19030872 |
| tm-third-eye-blind-2027-morrison-z7r9jz1aaauu8 | Third Eye Blind | 2027-06-24 | Morrison | https://seatgeek.com/third-eye-blind-tickets/morrison-colorado-red-rocks-amphitheatre-2027-06-24-6-15-pm/concert/19030879 |

## Events skipped

Skipped rows are only the enrichment-eligible events that were still missing a valid `seatgeek_url` when this run started.

| showId | artist | date | city | reason | best candidate |
| --- | --- | --- | --- | --- | --- |
| tm-third-eye-blind-2027-hollywood-vvg1iz_b5o2kg0 | Third Eye Blind | 2027-06-15 | Hollywood | city_or_metro_match_failed | https://seatgeek.com/third-eye-blind-tickets/los-angeles-california-hollywood-bowl-2027-06-15-6-15-pm/concert/19030871 |
| tm-third-eye-blind-2027-west-valley-city-g5vzz_b2c4ti7 | Third Eye Blind | 2027-06-20 | West Valley City | city_or_metro_match_failed | https://seatgeek.com/third-eye-blind-tickets/salt-lake-city-utah-utah-first-credit-union-amphitheatre-2027-06-20-6-15-pm/concert/19030869 |
| tm-third-eye-blind-2027-kansas-city-1a-zkpegkdyjsbu | Third Eye Blind | 2027-06-26 | Kansas City | city_or_metro_match_failed | https://seatgeek.com/third-eye-blind-tickets/riverside-missouri-morton-amphitheater-2027-06-26-6-15-pm/concert/19030880 |
| tm-third-eye-blind-2027-shakopee-1a-zkpegkdo7s2z | Third Eye Blind | 2027-06-27 | Shakopee | api_call_limit_not_checked | - |

## Accepted venue mismatches

| showId | TTC venue | SeatGeek venue | URL |
| --- | --- | --- | --- |
| tm-third-eye-blind-2027-las-vegas-1avjz_3gkuu8ayz | The Stage at Zouk | Zouk Nightclub - Las Vegas | https://seatgeek.com/third-eye-blind-tickets/las-vegas-nevada-zouk-nightclub-2-2026-12-31-8-30-pm/concert/18594814 |

## Conflicts found

- None

## Rate-limited / not checked

- None

## API/environment failures

- None

## Skipped before any API call

Enrichment-eligible events missing a SeatGeek URL that this run deliberately did not query. Past events can never gain a useful CTA; an unresolvable venue-local date would make the SeatGeek date filter search the wrong night, so it is never guessed.

- None
